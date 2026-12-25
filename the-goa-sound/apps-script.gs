/* =====================================================================
   THE GOA SOUND: the back end for the form on /the-goa-sound/.
   Its OWN Google Sheet + script. It never touches the gig booking or
   Artists Corner Sheets.

   - Each person who shares something gets a row in the "Material" tab and
     their own folder in Drive ("The Goa Sound - material from people").
   - Files stay PRIVATE in Drive. Nothing here is shown on the website.
   - MAP gets an email for each one; the person gets a thank-you email if
     they gave an address.
   - The row is saved first and the files follow one by one, so a dropped
     connection never loses the person's name and number.

   Set-up: paste the short loader in the Sheet (Extensions -> Apps Script),
   Save, Run "setup", allow, then Deploy -> New deployment -> Web app ->
   Execute as: Me, Who has access: Anyone.
   ===================================================================== */
var TAB = "Material";
var HEADERS = ["Submitted", "Status", "Name", "Phone", "Email", "What", "About", "Credit as", "Wants compensation",
  "Files expected", "Files saved", "Folder", "Link", "Permission", "ID", "Notes"];
var STATUSES = ["New", "Replied", "Permission signed", "Credited", "Not used"];
var KINDS = ["Photos", "Tapes or records", "Video", "Papers", "A story", "A contact"];
var FOLDER = "The Goa Sound - material from people";
var MAP_EMAIL = "movingartsp@gmail.com";
var PAGE = "https://movingartsprogram.com/the-goa-sound/";
var MAX_FILE = 20 * 1024 * 1024, MAX_FILES = 12;
var MAX_PER_DAY = 60, MAX_FILES_PER_DAY = 300;   // spam brakes
var KEEP_FREE = 1024 * 1024 * 1024;              // Drive and Gmail share the same space: always leave 1 GB
var MAIL_RESERVE = 15;                           // leave some of the day's emails for ticket bookings
var EXT = /\.(jpe?g|png|webp|gif|heic|heif|tiff?|bmp|mp3|m4a|aac|wav|ogg|oga|opus|flac|amr|aiff?|mp4|mov|m4v|3gp|webm|avi|mkv|mpe?g|pdf|docx?|odt|rtf|txt)$/i;

/* ---------- set-up: safe to run again ---------- */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = tab_(true), c = cols_(sh);
  sh.setFrozenRows(1);
  sh.getRange(2, c["Status"] + 1, Math.max(1, sh.getMaxRows() - 1), 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).build());
  var first = ss.getSheets()[0];
  if (first.getName() !== sh.getName() && first.getLastRow() === 0) ss.deleteSheet(first);
  var h = health_();
  CacheService.getScriptCache().remove("health");
  function line(n, v) { return n + ": " + (v === "ok" ? "working" : "BROKEN. " + v); }
  MailApp.sendEmail(MAP_EMAIL, h.ok ? "The Goa Sound form test: all working" : "The Goa Sound form test: NEEDS FIXING",
    [line("Saving to the Sheet", h.sheet), line("Saving files in Drive", h.drive), line("Sending emails", h.mail)].join("\n") +
    (h.ok ? "\n\nLast step: Deploy -> New deployment -> Web app -> Execute as: Me, Who has access: Anyone. Send the link that ends in /exec to Claude."
      : "\n\nCopy this email to Claude to get it fixed."));
}

function health_() {
  var h = { sheet: "ok", drive: "ok", mail: "ok" };
  try { cols_(tab_()); } catch (e) { h.sheet = String(e); }
  try {
    folder_().createFile(Utilities.newBlob("test", "text/plain", "map-test.txt")).setTrashed(true);
    if (!room_(0)) h.drive = "Google storage is nearly full. Free some space.";
  } catch (e2) { h.drive = String(e2); }
  try { if (MailApp.getRemainingDailyQuota() < 2) h.mail = "Today's Google email limit is used up. It comes back by itself within a day."; } catch (e3) { h.mail = String(e3); }
  h.ok = h.sheet === "ok" && h.drive === "ok" && h.mail === "ok";
  return h;
}

/* Only "is all well?" can be asked from outside. The list of people is never readable here. */
function doGet() {
  var cache = CacheService.getScriptCache(), seen = cache.get("health");
  if (seen) return json_(JSON.parse(seen));
  var h = health_(), pub = { ok: h.ok, sheet: h.sheet === "ok", drive: h.drive === "ok", mail: h.mail === "ok" };
  try { cache.put("health", JSON.stringify(pub), h.ok ? 21600 : 300); } catch (e) {}
  return json_(pub);
}

function doPost(e) {
  var d;
  try { d = JSON.parse(e.postData.contents) || {}; } catch (x) { return json_({ ok: false, code: "cut", error: "It arrived incomplete. Please send it again." }); }
  try { return json_(d.step === "file" ? file_(d) : share_(d)); }
  catch (err) {
    console.error(err);
    return json_({ ok: false, code: "server", error: "Something went wrong on our side." });
  }
}

/* ---------- step 1: who and what ---------- */
function share_(d) {
  var name = clean_(d.name, 80), phone = clean_(d.phone, 30).replace(/[^\d+ ]/g, ""), about = clean_(d.about, 3000);
  var email = String(d.email || "").trim(), kinds = (Array.isArray(d.kinds) ? d.kinds : []).filter(function (k, i, a) { return KINDS.indexOf(k) >= 0 && a.indexOf(k) === i; });
  var link = /^https?:\/\/[^\s"'<>]{4,500}$/.test(String(d.link || "")) ? String(d.link) : "", n = Math.max(0, Math.min(MAX_FILES, Number(d.files) || 0));
  if (!/^[0-9a-f]{24}$/.test(String(d.sid || ""))) return no_("name", "Please reload the page and try again.");
  if (!kinds.length && !about && !link && !n) return no_("about", "Pick what you have, or tell us about it.");
  if (!name) return no_("name", "Please add your name.");
  if (phone.replace(/\D/g, "").length < 7 || phone.replace(/\D/g, "").length > 15) return no_("phone", "Please add a phone number we can reach you on.");
  if (email && (!/^[^\s@,;:<>"()]{1,64}@([a-z0-9-]+\.)+[a-z]{2,}$/i.test(email) || email.length > 200)) return no_("email", "This email doesn't look right.");
  if (!d.consent) return no_("consent", "Please tick the permission box.");
  if (d.website) return { ok: true };   // a robot filled the hidden box: nothing is saved

  var lock = LockService.getScriptLock(), row = [], dir = null, note = "";
  lock.waitLock(30000);
  try {
    var sh = tab_(), c = cols_(sh);
    if (find_(sh, c, d.sid)) return { ok: true, again: true };
    if (!count_("people", MAX_PER_DAY)) return { ok: false, code: "busy", error: "We've had a lot of messages today." };
    if (n) try { dir = folder_().createFolder(day_("yyyy-MM-dd") + " " + safe_(name)); }
      catch (e1) { note = "No Drive folder could be made: " + e1; }
    var v = { "Submitted": new Date(), "Status": "New", "Name": name, "Phone": phone, "Email": email, "What": kinds.join(", "), "About": about,
      "Credit as": clean_(d.credit, 120), "Wants compensation": d.pay ? "Yes" : "No", "Files expected": n, "Files saved": 0,
      "Folder": dir ? dir.getUrl() : "", "Link": link, "Permission": "Agreed to share " + day_("d MMM yyyy HH:mm"), "ID": d.sid, "Notes": note };
    for (var i = 0; i < sh.getLastColumn(); i++) row.push("");
    /* The ' keeps text as text, so "+91" or "=X" never turns into a formula. */
    Object.keys(v).forEach(function (h) { row[c[h]] = typeof v[h] === "string" && v[h] && h !== "Status" ? "'" + v[h] : v[h]; });
    sh.appendRow(row);
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }

  var spam = /https?:|www\./i.test(name + " " + d.credit), mailed = false;
  try {
    var m = { to: MAP_EMAIL, subject: (spam ? "Possible spam: " : "") + "The Goa Sound: " + name + " shared something",
      body: [["Name", name], ["Phone", phone], ["Email", email], ["What", kinds.join(", ")], ["About", about], ["Credit as", clean_(d.credit, 120)],
        ["Wants compensation", d.pay ? "YES: agree it with them before using anything" : ""], ["Link", link],
        ["Files on their way", n ? n + " (they arrive in the folder within a few minutes)" : ""], ["Folder", dir ? dir.getUrl() : ""], ["Please check", note], ["Sheet", url_()]]
        .filter(function (x) { return x[1]; }).map(function (x) { return x[0] + ": " + x[1]; }).join("\n") +
        "\n\nBefore anything is used in the film, get their written permission." };
    if (email) m.replyTo = email;
    MailApp.sendEmail(m);
  } catch (e2) { console.error(e2); }
  try {
    if (email && !spam && MailApp.getRemainingDailyQuota() > MAIL_RESERVE) {
      MailApp.sendEmail({ to: email, name: "Moving Arts Program", replyTo: MAP_EMAIL, subject: "Thank you for helping The Goa Sound",
        body: "Hi " + name + ",\n\nThank you. What you shared for the film The Goa Sound has reached us.\n\n" +
          "It is private for now. We will contact you before using anything, and nothing is used without your written permission.\n\n" +
          "To add something, or if you change your mind, just reply to this email.\n\nPrashant Kumar\nMoving Arts Program\n" + PAGE });
      mailed = true;
    }
  } catch (e3) { console.error(e3); }
  return { ok: true, mailed: mailed, canUpload: !!dir };
}

/* ---------- step 2: the files, one at a time ---------- */
function file_(d) {
  var sh = tab_(), c = cols_(sh), at = /^[0-9a-f]{24}$/.test(String(d.sid || "")) && find_(sh, c, d.sid), i = Number(d.i);
  if (!at) return { ok: false, code: "who", error: "We couldn't match this file." };
  if (!(i >= 1 && i <= MAX_FILES && i % 1 === 0)) return { ok: false, code: "many", error: "Too many files." };
  var name = safe_(d.name);
  if (!EXT.test(name)) return { ok: false, code: "type", error: "This kind of file can't be sent here." };
  if (String(d.data || "").length > MAX_FILE * 1.4) return { ok: false, code: "big", error: "This file is over 20 MB." };
  var link = String(sh.getRange(at, c["Folder"] + 1).getValue()), id = (link.match(/[-\w]{25,}/) || [])[0];
  if (!id) return { ok: false, code: "server", error: "No folder." };
  var dir = DriveApp.getFolderById(id), tag = (i < 10 ? "0" : "") + i + " - ", full = tag + name;
  if (dir.getFilesByName(full).hasNext()) return { ok: true, again: true };   // sent twice
  var bytes = Utilities.base64Decode(String(d.data || ""));
  if (!bytes.length || bytes.length > MAX_FILE) return { ok: false, code: "big", error: "This file is empty or over 20 MB." };
  if (!room_(bytes.length)) return { ok: false, code: "full", error: "Our storage is full." };
  if (!count_("files", MAX_FILES_PER_DAY)) return { ok: false, code: "busy", error: "We've had a lot of files today." };
  var type = /^(image|audio|video)\/(?!svg)[\w.+-]{1,60}$|^application\/pdf$/.test(String(d.type)) ? String(d.type) : "application/octet-stream";
  dir.createFile(Utilities.newBlob(bytes, type, full));
  var all = dir.getFiles(), n = 0;
  while (all.hasNext()) { all.next(); n++; }
  sh.getRange(at, c["Files saved"] + 1).setValue(n);
  return { ok: true };
}

/* ---------- helpers ---------- */
function no_(field, msg) { return { ok: false, code: "check", field: field, error: msg }; }
function day_(f) { return Utilities.formatDate(new Date(), "Asia/Kolkata", f); }
function room_(add) { var max = DriveApp.getStorageLimit(); return !(max > 0) || max - DriveApp.getStorageUsed() - add > KEEP_FREE; }
function count_(what, max) {
  var p = PropertiesService.getScriptProperties(), today = day_("yyyy-MM-dd"), v = String(p.getProperty("n_" + what) || "").split("|"), n = v[0] === today ? Number(v[1]) : 0;
  if (n >= max) return false;
  p.setProperty("n_" + what, today + "|" + (n + 1));
  return true;
}
function find_(sh, c, sid) {
  if (sh.getLastRow() < 2) return 0;
  var ids = sh.getRange(2, c["ID"] + 1, sh.getLastRow() - 1, 1).getValues();
  for (var i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]) === String(sid)) return i + 2;
  return 0;
}
function tab_(make) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(TAB);
  if (!sh && make) sh = ss.insertSheet(TAB);
  if (!sh) throw new Error("The \"" + TAB + "\" tab is missing");
  return sh;
}
/* Where each column is, by its title in row 1. Missing titles are added at the end. */
function cols_(sh) {
  var top = sh.getLastColumn() ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (x) { return String(x).trim(); }) : [];
  var add = HEADERS.filter(function (h) { return top.indexOf(h) < 0; }), c = {};
  if (sh.getLastRow() > 1 && add.indexOf("ID") >= 0) throw new Error("The titles in row 1 were changed");
  if (add.length) {
    var need = top.length + add.length;
    if (sh.getMaxColumns() < need) sh.insertColumnsAfter(sh.getMaxColumns(), need - sh.getMaxColumns());
    sh.getRange(1, top.length + 1, 1, add.length).setValues([add]).setFontWeight("bold");
    top = top.concat(add);
  }
  HEADERS.forEach(function (h) { c[h] = top.indexOf(h); });
  return c;
}
function folder_() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty("FOLDER_ID");
  if (id) try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {}
  var made = DriveApp.createFolder(FOLDER);
  p.setProperty("FOLDER_ID", made.getId());
  return made;
}
function url_() { try { return SpreadsheetApp.getActiveSpreadsheet().getUrl(); } catch (e) { return ""; } }
function clean_(s, max) { return String(s == null ? "" : s).replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max).replace(/[\uD800-\uDBFF]$/, ""); }
function safe_(s) { s = clean_(s, 300).replace(/[\\\/:*?"|\x00-\x1f]/g, "-"); return s.length > 90 ? s.slice(0, 70) + s.slice(-20) : s || "file"; }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
