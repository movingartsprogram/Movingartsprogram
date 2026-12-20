/* =====================================================================
   MAP ARTISTS CORNER: the back end for /artists/ and /artists/join/.

   It is its OWN Google Sheet + script. It never touches the gig booking
   Sheet or script.

   ONE-TIME SET-UP (laptop, signed in as movingartsp@gmail.com):
   1. Make a new blank Google Sheet. Name it "MAP Artists Corner".
   2. In that Sheet: Extensions -> Apps Script. Delete what's there,
      paste this whole file, press Save.
   3. Top bar: choose "setup", press Run, allow access.
      It makes the "Artists" tab and a Drive folder for the uploads.
   4. Deploy -> New deployment -> type "Web app".
      Execute as: Me.  Who has access: Anyone.  Deploy.
      Copy the Web app URL (ends in /exec) and send it to Claude.
   After changing this script later: Deploy -> Manage deployments ->
   pencil -> Version: New version -> Deploy (the URL stays the same).
   5. EMAILS TO ARTISTS (once): top bar, choose "setupEmails", press Run,
      allow access. From then on, setting Approved to "Yes" emails the
      artist that they are live (once per artist; see "Live email sent").

   DAILY USE:
   - New sign-ups arrive as rows with Approved = "Pending". You get an
     email, and the artist gets a "we got your sign-up" email.
   - Check the row (open the photo and EPK links). To publish it, set
     Approved to "Yes": the artist is emailed that they are live.
     To refuse, set "No". Only "Yes" rows show.
   - Set "Played at MAP" to "Yes" for bands that have played a MAP gig.
     They get a badge.
   - The website picks up changes within 5 minutes. To show them at
     once: menu "Artists Corner" -> "Update website now".
   - To take a band down, set Approved to "No".
   - FEATURED: set "Featured" to "Yes" and that artist opens the stage
     billboard when someone visits (several Featured artists take turns).
     The others still play on the stage after them (up to 12 artists).
   - LAST CHECKED: put the date you last checked a listing. The artist's
     page shows "Checked by MAP · <month year>". Re-check once a year.
   - The booker fields (pitch, act type, originals/covers, events,
     languages) come from the sign-up form. You can fill or fix them for
     older listings by hand. Act type: Solo, Duo, Trio, Band or DJ.
     Originals / covers: Originals, Covers or Both. Events: any of
     Weddings, Corporate events, Cafés & bars, Private parties,
     Festivals & concerts, separated by commas.

   UPDATING TO THIS VERSION (Dec 2026): paste this whole file, or (on a
   phone or DeX, where long pastes break) the short loader Claude gives
   you, which fetches this file from the website repo at a fixed commit.
   Save, Run "setup" once (it adds the new columns at the end and keeps
   every row; with the loader, Google also asks to "connect to an
   external service": allow it), then Deploy -> Manage deployments ->
   pencil -> Version: New version -> Deploy.
   ===================================================================== */

var TAB = "Artists";
var HEADERS = ["Submitted", "Approved", "Played at MAP", "Band", "Slug", "Based in", "Genre",
  "Contact name", "Phone", "Instagram", "YouTube 1", "YouTube 2", "YouTube 3", "About",
  "Photo", "EPK file", "EPK link", "Email", "Consent", "ID", "Live email sent",
  "Featured", "Last checked", "One-line pitch", "Act type", "Originals / covers", "Events", "Languages"];
var SITE = "https://movingartsprogram.com/artists/";
var MAP_EMAIL = "movingartsp@gmail.com";
var MAX_EPK_BYTES = 10 * 1024 * 1024;     // 10 MB
var MAX_PHOTO_BYTES = 2 * 1024 * 1024;    // the page shrinks photos before sending
var MAX_PER_DAY = 40;                     // spam brake
var GENRES = ["Rock", "Classic Rock", "Metal", "Blues", "Jazz", "Funk / Soul", "Folk", "Indie",
  "Pop", "Bollywood", "Electronic / DJ", "World / Fusion", "Classical", "Acoustic / Singer-songwriter",
  "Hip-hop", "Other"];
var ACTS = ["Solo", "Duo", "Trio", "Band", "DJ"];
var REPS = ["Originals", "Covers", "Both"];
var EVENTS = ["Weddings", "Corporate events", "Cafés & bars", "Private parties", "Festivals & concerts"];

/* ---------- one-time set-up ---------- */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = fit_(ss.getSheetByName(TAB) || ss.insertSheet(TAB));
  if (sh.getMaxRows() < 1000) sh.insertRowsAfter(sh.getMaxRows(), 1000 - sh.getMaxRows());
  sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight("bold");
  sh.setFrozenRows(1);
  var yn = SpreadsheetApp.newDataValidation().requireValueInList(["Pending", "Yes", "No"], true).build();
  sh.getRange(2, 2, 999, 1).setDataValidation(yn);
  var played = SpreadsheetApp.newDataValidation().requireValueInList(["Yes", "No"], true).build();
  sh.getRange(2, 3, 999, 1).setDataValidation(played);
  sh.getRange(2, HEADERS.indexOf("Featured") + 1, 999, 1).setDataValidation(played);
  sh.getRange(2, HEADERS.indexOf("Last checked") + 1, 999, 1).setNumberFormat("d mmm yyyy");
  sh.getRange(2, HEADERS.indexOf("Act type") + 1, 999, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(ACTS, true).build());
  sh.getRange(2, HEADERS.indexOf("Originals / covers") + 1, 999, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(REPS, true).build());
  var first = ss.getSheets()[0];
  if (first.getName() !== TAB && first.getLastRow() === 0) ss.deleteSheet(first);

  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty("FOLDER_ID")) {
    var folder = DriveApp.createFolder("MAP Artists Corner uploads");
    props.setProperty("FOLDER_ID", folder.getId());
  }
  Logger.log("Done. Now Deploy -> New deployment -> Web app.");
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu("Artists Corner")
    .addItem("Update website now", "clearCache")
    .addToUi();
}

function clearCache() {
  CacheService.getScriptCache().remove("list_v2");
  try { SpreadsheetApp.getActiveSpreadsheet().toast("Website will show the changes now."); } catch (e) {}
}

/* ---------- the website asks for the approved list ---------- */
function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || "list";
  if (action !== "list") return json_({ ok: false, error: "unknown action" });
  var cache = CacheService.getScriptCache();
  var hit = cache.get("list_v2");
  if (hit) return ContentService.createTextOutput(hit).setMimeType(ContentService.MimeType.JSON);

  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TAB);
  var w = Math.min(HEADERS.length, sh.getMaxColumns());
  var rows = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, w).getValues() : [];
  var col = {};
  HEADERS.forEach(function (h, i) { col[h] = i; });
  var out = [];
  rows.forEach(function (r) {
    if (String(r[col["Approved"]]).trim().toLowerCase() !== "yes") return;
    var photo = String(r[col["Photo"]] || "");
    var epk = String(r[col["EPK file"]] || "");
    out.push({
      slug: String(r[col["Slug"]]),
      band: String(r[col["Band"]]),
      city: String(r[col["Based in"]]),
      genre: String(r[col["Genre"]]),
      about: String(r[col["About"]]),
      contact: String(r[col["Contact name"]]),
      phone: String(r[col["Phone"]]).replace(/\D/g, ""),
      instagram: String(r[col["Instagram"]] || ""),
      videos: [r[col["YouTube 1"]], r[col["YouTube 2"]], r[col["YouTube 3"]]]
        .map(String).filter(function (v) { return /^[A-Za-z0-9_-]{11}$/.test(v); }),
      photo: photo ? "https://drive.google.com/thumbnail?id=" + photo + "&sz=w800" : "",
      epk: epk ? "https://drive.google.com/uc?export=download&id=" + epk : String(r[col["EPK link"]] || ""),
      played: String(r[col["Played at MAP"]]).trim().toLowerCase() === "yes",
      added: r[col["Submitted"]] instanceof Date ? Utilities.formatDate(r[col["Submitted"]], "Asia/Kolkata", "yyyy-MM-dd") : "",
      featured: String(r[col["Featured"]] || "").trim().toLowerCase() === "yes",
      checked: r[col["Last checked"]] instanceof Date ? Utilities.formatDate(r[col["Last checked"]], "Asia/Kolkata", "yyyy-MM-dd") : "",
      pitch: String(r[col["One-line pitch"]] || "").trim(),
      act: pick_(r[col["Act type"]], ACTS),
      rep: pick_(r[col["Originals / covers"]], REPS),
      events: String(r[col["Events"]] || "").split(/\s*,\s*/).map(function (x) { return pick_(x, EVENTS); }).filter(Boolean),
      languages: String(r[col["Languages"]] || "").trim()
    });
  });
  out.sort(function (a, b) { return (b.played - a.played) || a.band.localeCompare(b.band); });
  var body = JSON.stringify({ ok: true, artists: out });
  try { cache.put("list_v2", body, 300); } catch (err) {}
  return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- an artist signs up ---------- */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var d = JSON.parse(e.postData.contents);
    if (d.website) return json_({ ok: true });                       // honeypot: bots fill it

    var band = clean_(d.band, 80), city = clean_(d.city, 60), contact = clean_(d.contact, 60);
    var picked = (Array.isArray(d.genres) ? d.genres : [d.genre]).filter(function (g) { return GENRES.indexOf(g) >= 0; });
    picked = picked.filter(function (g, i) { return picked.indexOf(g) === i; }).slice(0, 3);
    var genre = picked.length ? picked.join(", ") : "Other";
    var about = clean_(d.about, 400);
    var phone = String(d.phone || "").replace(/\D/g, "");
    if (phone.length === 10) phone = "91" + phone;
    if (!band || !city || !contact) return json_({ ok: false, error: "Please fill band name, city and contact name." });
    if (phone.length < 11 || phone.length > 15) return json_({ ok: false, error: "Please give a full phone number with country code." });
    if (!d.consent) return json_({ ok: false, error: "Please tick the consent box." });
    var email = String(d.email || "").trim();
    if (!/^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 200)
      return json_({ ok: false, error: "Please give your email: MAP sends your confirmation there." });
    var insta = String(d.instagram || "").replace(/^.*instagram\.com\//i, "").replace(/[\/?#].*$/, "").replace(/^@/, "");
    insta = /^[A-Za-z0-9._]{1,30}$/.test(insta) ? insta : "";
    var vids = (d.videos || []).slice(0, 3).map(ytId_).filter(Boolean);
    var epkLink = /^https:\/\/[^\s"'<>]{4,300}$/.test(String(d.epkLink || "")) ? String(d.epkLink) : "";
    if (!d.epk && !epkLink) return json_({ ok: false, error: "Please upload your EPK as a PDF, or paste a link to it." });
    if (!d.photo) return json_({ ok: false, error: "Please add a photo: a live shot works best." });
    var pitch = clean_(d.pitch, 60);
    var act = pick_(d.act, ACTS), rep = pick_(d.rep, REPS);
    var evs = (Array.isArray(d.events) ? d.events : []).map(function (x) { return pick_(x, EVENTS); }).filter(Boolean);
    evs = evs.filter(function (x, i) { return evs.indexOf(x) === i; });
    var langs = clean_(d.languages, 60);

    /* spam brake: one sign-up per phone number every 10 minutes, MAX_PER_DAY a day */
    var cache = CacheService.getScriptCache();
    if (cache.get("p_" + phone)) return json_({ ok: false, error: "We already have this sign-up. Give us a few days to check it." });
    var props = PropertiesService.getScriptProperties();
    var today = Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd");
    var countKey = "count_" + today;
    if (Number(props.getProperty(countKey) || 0) >= MAX_PER_DAY) return json_({ ok: false, error: "Too many sign-ups today. Please try again tomorrow." });

    var folder = DriveApp.getFolderById(props.getProperty("FOLDER_ID"));
    var slugBase = band.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "artist";
    var id = Utilities.getUuid().slice(0, 8);

    var photoId = "";
    if (d.photo) {
      var pb = Utilities.base64Decode(String(d.photo).replace(/^data:[^,]*,/, ""));
      if (pb.length > MAX_PHOTO_BYTES) return json_({ ok: false, error: "Photo is too big." });
      if (!(pb[0] === -1 && pb[1] === -40)) return json_({ ok: false, error: "Photo must be a JPEG." }); // FF D8
      var pf = folder.createFile(Utilities.newBlob(pb, "image/jpeg", slugBase + "-" + id + ".jpg"));
      pf.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      photoId = pf.getId();
    }
    var epkId = "";
    if (d.epk) {
      var eb = Utilities.base64Decode(String(d.epk).replace(/^data:[^,]*,/, ""));
      if (eb.length > MAX_EPK_BYTES) return json_({ ok: false, error: "EPK is over 10 MB. Paste a link to it instead." });
      if (Utilities.newBlob(eb.slice(0, 5)).getDataAsString() !== "%PDF-") return json_({ ok: false, error: "EPK must be a PDF." });
      var ef = folder.createFile(Utilities.newBlob(eb, "application/pdf", slugBase + "-EPK-" + id + ".pdf"));
      ef.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      epkId = ef.getId();
    }

    lock.waitLock(20000);
    var sh = fit_(SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TAB));
    var slugs = sh.getLastRow() > 1 ? sh.getRange(2, 5, sh.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
    var slug = slugBase, n = 2;
    while (slugs.indexOf(slug) >= 0) slug = slugBase + "-" + (n++);
    sh.appendRow([new Date(), "Pending", "No", band, slug, city, genre, contact, "'" + phone, insta,
      vids[0] || "", vids[1] || "", vids[2] || "", about, photoId, epkId, epkLink, email,
      "Agreed " + Utilities.formatDate(new Date(), "Asia/Kolkata", "d MMM yyyy HH:mm"), id,
      "", "No", "", pitch, act, rep, evs.join(", "), langs]);
    lock.releaseLock();

    cache.put("p_" + phone, "1", 600);
    props.setProperty(countKey, String(Number(props.getProperty(countKey) || 0) + 1));

    try {
      MailApp.sendEmail(Session.getEffectiveUser().getEmail(),
        "Artists Corner: new sign-up from " + band,
        band + " (" + genre + ", " + city + ")\n" + (pitch ? "\"" + pitch + "\"\n" : "") +
        [act, rep, evs.join(", "), langs].filter(Boolean).join(" · ") + "\nContact: " + contact + ", +" + phone +
        "\n\nCheck it and set Approved to Yes or No:\n" + SpreadsheetApp.getActiveSpreadsheet().getUrl());
    } catch (mailErr) {}

    try { mailArtist_(email, "We got your Artists Corner sign-up: " + band,
      "Hi " + contact + ",\n\n" +
      "Thanks for signing up " + band + " on the MAP Artists Corner.\n\n" +
      "What happens next: MAP checks every listing, usually within a few days. " +
      "We'll email you the moment " + band + " is live.\n\n" +
      "You sent: " + genre + " · " + city + "\n\n" +
      "Listing on the Artists Corner is free, and MAP takes no cut of your gigs: " +
      "venues reach you directly on WhatsApp or by phone.\n\n" +
      "Questions or changes? Just reply to this email.\n\n" +
      "Moving Arts Program\n" + SITE);
    } catch (mailErr2) {}

    return json_({ ok: true });
  } catch (err) {
    try { lock.releaseLock(); } catch (e2) {}
    return json_({ ok: false, error: "Something went wrong. Please try again, or email " + MAP_EMAIL + "." });
  }
}

/* ---------- "you're live" email when you set Approved to Yes ---------- */
function setupEmails() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === "onApprove") ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger("onApprove").forSpreadsheet(ss).onEdit().create();
  var sh = fit_(ss.getSheetByName(TAB));
  sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight("bold");
  MailApp.getRemainingDailyQuota();   // asks for the email permission now
  Logger.log("Done. Setting Approved to Yes now emails the artist.");
}

function onApprove(e) {
  var sh = e.range.getSheet();
  if (sh.getName() !== TAB) return;
  var colApproved = HEADERS.indexOf("Approved") + 1;
  if (e.range.getColumn() > colApproved || e.range.getLastColumn() < colApproved) return;
  var col = {};
  HEADERS.forEach(function (h, i) { col[h] = i; });
  for (var row = Math.max(2, e.range.getRow()); row <= e.range.getLastRow(); row++) {
    var r = sh.getRange(row, 1, 1, Math.min(HEADERS.length, sh.getMaxColumns())).getValues()[0];
    if (String(r[col["Approved"]]).trim().toLowerCase() !== "yes") continue;
    if (r[col["Live email sent"]]) continue;                      // only once per artist
    var email = String(r[col["Email"]] || "").trim();
    if (!/@/.test(email)) continue;
    var band = String(r[col["Band"]]), contact = String(r[col["Contact name"]]);
    var link = SITE + "#" + String(r[col["Slug"]]);
    try {
      mailArtist_(email, band + " is LIVE on the MAP Artists Corner",
        "Hi " + contact + ",\n\n" +
        "Good news: " + band + " is now live on the MAP Artists Corner.\n\n" +
        "Your listing: " + link + "\n\n" +
        "Venues, shacks and party hosts can now watch your videos, download your press kit " +
        "and reach you directly on WhatsApp or by phone. MAP takes no cut: your gig, your fee.\n\n" +
        "Get more bookings: share your listing link on your Instagram and in your WhatsApp groups.\n\n" +
        "To change anything or take the listing down, just reply to this email.\n\n" +
        "Moving Arts Program\n" + SITE);
      sh.getRange(row, col["Live email sent"] + 1).setValue(new Date());
    } catch (err) {}
  }
  CacheService.getScriptCache().remove("list_v2");   // show the approval on the website at once
}

function mailArtist_(to, subject, body) {
  MailApp.sendEmail({ to: to, subject: subject, body: body, name: "Moving Arts Program", replyTo: MAP_EMAIL });
}

/* ---------- helpers ---------- */
/* Every header needs its own column; a new Google Sheet has only 26 (A to Z). */
function fit_(sh) {
  var have = sh.getMaxColumns();
  if (have < HEADERS.length) sh.insertColumnsAfter(have, HEADERS.length - have);
  return sh;
}
function clean_(s, max) {
  return String(s || "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
}
function ytId_(u) {
  var m = String(u || "").match(/(?:youtu\.be\/|v=|shorts\/|embed\/|live\/)([A-Za-z0-9_-]{11})/);
  if (m) return m[1];
  return /^[A-Za-z0-9_-]{11}$/.test(String(u || "").trim()) ? String(u).trim() : "";
}
/* Keep only values from the fixed list (any letter case), spelled the list's way. */
function pick_(v, list) {
  var t = String(v || "").trim().toLowerCase();
  for (var i = 0; i < list.length; i++) if (list[i].toLowerCase() === t) return list[i];
  return "";
}
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
