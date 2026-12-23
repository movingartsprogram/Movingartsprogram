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
   (setup also switches on the "you're live" emails and the morning test.)

   DAILY USE:
   - New sign-ups arrive as rows with Approved = "Pending". You get an
     email, and the artist gets a "we got your sign-up" email.
   - Check the row (open the photo and EPK links). To publish it, set
     Approved to "Yes": the artist is emailed that they are live.
     Only "Yes" rows show.
   - To refuse, first write your reason in "Note to artist" if you want one
     in the email (optional), then set "No". A polite email goes out the
     next morning, about 9 AM; "No email" shows the day. Changed your mind?
     Set it back to Pending or Yes before then and nothing is sent. Each
     artist gets it once. Not sent to spam, to artists who were live, or for a
     second copy of the same sign-up.
   - Set "Played at MAP" to "Yes" for bands that have played a MAP gig.
     They get a badge.
   - The website picks up changes within 5 minutes. To show them at
     once: menu "Artists Corner" -> "Update website now".
   - To take a band down, set Approved to "No" (no email goes out).
   - LAST CHECKED: put the date you last checked a listing. The artist's
     page shows "Checked by MAP · <month year>". Re-check once a year.
   - The booker fields (pitch, act type, originals/covers, events,
     languages) come from the sign-up form. You can fill or fix them for
     older listings by hand. Act type: Solo, Duo, Trio, Band or DJ.
     Originals / covers: Originals, Covers or Both. Events: any of
     Weddings, Corporate events, Cafés & bars, Private parties,
     Festivals & concerts, separated by commas.

   NOTHING GETS LOST (23 Dec 2026):
   - A sign-up is kept if EITHER the Sheet OR the email to MAP works. If the
     photo or press kit can't be saved in Drive, they come attached to
     MAP's email, and the email says what to do.
   - Every morning "daily" tests the Sheet, Drive and email. It writes to
     MAP only if something is broken. It also retries "you're live" emails
     that failed.
   - Sign-ups still "Pending" after 3 days: MAP gets a reminder.
   - Columns may be moved or added: the script finds them by their title in
     row 1. Don't rename or delete the titles.

   UPDATING: the Sheet holds a short loader that fetches this file from the
   website repo at a fixed commit. Change the loader, Save, Run "setup"
   (allow what Google asks; MAP gets a test report by email), then Deploy ->
   Manage deployments -> pencil -> Version: New version -> Deploy.
   ===================================================================== */

var TAB = "Artists";
var HEADERS = ["Submitted", "Approved", "Played at MAP", "Band", "Slug", "Based in", "Genre",
  "Contact name", "Phone", "Instagram", "YouTube 1", "YouTube 2", "YouTube 3", "About",
  "Photo", "EPK file", "EPK link", "Email", "Consent", "ID", "Live email sent",
  "Last checked", "One-line pitch", "Act type", "Originals / covers", "Events", "Languages",
  "Note to artist", "No email"];
var SITE = "https://movingartsprogram.com/artists/";
var MAP_EMAIL = "movingartsp@gmail.com";
var MAX_EPK_BYTES = 10 * 1024 * 1024;     // 10 MB
var MAX_PHOTO_BYTES = 2 * 1024 * 1024;    // the page shrinks photos before sending
var MAX_PER_DAY = 40;                     // spam brake
var MAIL_RESERVE = 15;                    // Google allows about 100 emails a day for the whole account: leave some for ticket bookings
var REMIND_DAYS = 3;                      // remind MAP of sign-ups still "Pending" after this many days
var GENRES = ["Rock", "Classic Rock", "Metal", "Blues", "Jazz", "Funk / Soul", "Folk", "Indie",
  "Pop", "Bollywood", "Electronic / DJ", "World / Fusion", "Classical", "Acoustic / Singer-songwriter",
  "Hip-hop", "Other"];
var ACTS = ["Solo", "Duo", "Trio", "Band", "DJ"];
var REPS = ["Originals", "Covers", "Both"];
var EVENTS = ["Weddings", "Corporate events", "Cafés & bars", "Private parties", "Festivals & concerts"];

/* ---------- set-up: safe to run again at any time ---------- */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = tab_(true), c = cols_(sh);
  if (sh.getMaxRows() < 1000) sh.insertRowsAfter(sh.getMaxRows(), 1000 - sh.getMaxRows());
  sh.setFrozenRows(1);
  function list(h, vals) {
    sh.getRange(2, c[h] + 1, 999, 1).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(vals, true).build());
  }
  list("Approved", ["Pending", "Yes", "No"]);
  list("Played at MAP", ["Yes", "No"]);
  list("Act type", ACTS);
  list("Originals / covers", REPS);
  sh.getRange(2, c["Last checked"] + 1, 999, 1).setNumberFormat("d mmm yyyy");
  var first = ss.getSheets()[0];
  if (first.getName() !== sh.getName() && first.getLastRow() === 0) ss.deleteSheet(first);

  setupEmails();
  clearCache();
  var h = health_();
  CacheService.getScriptCache().remove("health");
  MailApp.sendEmail(MAP_EMAIL, h.ok ? "Artists Corner test: all working" : "Artists Corner test: NEEDS FIXING", report_(h) +
    (h.ok ? "\n\nLast step, if you haven't done it: Deploy -> Manage deployments -> pencil -> Version: New version -> Deploy." : ""));
  Logger.log(report_(h));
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

/* ---------- the website asks: the approved list, or "is all well?" ---------- */
function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || "list";
  var cache = CacheService.getScriptCache();
  try {
    if (action === "health") {
      var seen = cache.get("health");
      if (seen) return json_(JSON.parse(seen));
      var h = health_(), pub = { ok: h.ok, canSave: h.sheet === "ok" || h.mail === "ok",
        sheet: h.sheet === "ok", drive: h.drive === "ok", mail: h.mail === "ok" };
      try { cache.put("health", JSON.stringify(pub), h.ok ? 21600 : 300); } catch (e1) {}
      return json_(pub);
    }
    if (action !== "list") return json_({ ok: false, error: "unknown action" });
    var hit = cache.get("list_v2");
    if (hit) return ContentService.createTextOutput(hit).setMimeType(ContentService.MimeType.JSON);
    var body = JSON.stringify({ ok: true, artists: approved_() });
    try { cache.put("list_v2", body, 300); } catch (e2) {}
    return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return json_({ ok: false, error: "The list can't be read right now." });
  }
}

function approved_() {
  var sh = tab_(), col = cols_(sh);
  var rows = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues() : [];
  var out = [], used = {};
  rows.forEach(function (r) {
    function t(h) { return String(r[col[h]] == null ? "" : r[col[h]]).trim(); }
    function day(h) { return r[col[h]] instanceof Date ? Utilities.formatDate(r[col[h]], "Asia/Kolkata", "yyyy-MM-dd") : ""; }
    if (t("Approved").toLowerCase() !== "yes" || !t("Band")) return;
    /* Rows typed by hand work too: no slug, full links instead of IDs, a 10-digit phone. */
    var slug = t("Slug") || slug_(t("Band")), base = slug, n = 2;
    while (used[slug]) slug = base + "-" + (n++);
    used[slug] = 1;
    var photo = fileId_(t("Photo")), epk = fileId_(t("EPK file"));
    out.push({
      slug: slug, band: t("Band"), city: t("Based in"), genre: t("Genre"), about: t("About"),
      contact: t("Contact name"), phone: (t("ID") ? "" : phone_(t("Phone"))) || t("Phone").replace(/\D/g, ""), instagram: insta_(t("Instagram")),
      videos: [t("YouTube 1"), t("YouTube 2"), t("YouTube 3")].map(ytId_).filter(Boolean),
      photo: photo ? "https://drive.google.com/thumbnail?id=" + photo + "&sz=w800" : "",
      epk: epk ? "https://drive.google.com/uc?export=download&id=" + epk : t("EPK link"),
      played: t("Played at MAP").toLowerCase() === "yes",
      added: day("Submitted"), checked: day("Last checked"), pitch: t("One-line pitch"),
      act: pick_(t("Act type"), ACTS), rep: pick_(t("Originals / covers"), REPS),
      events: t("Events").split(/\s*,\s*/).map(function (x) { return pick_(x, EVENTS); }).filter(Boolean),
      languages: t("Languages")
    });
  });
  out.sort(function (a, b) { return (b.played - a.played) || a.band.localeCompare(b.band); });
  return out;
}

/* ---------- an artist signs up ---------- */
function doPost(e) {
  var d;
  try { d = JSON.parse(e.postData.contents) || {}; }
  catch (err) { return json_({ ok: false, code: "cut", error: "The sign-up arrived incomplete. Please send it again." }); }
  try { return json_(signUp_(d)); }
  catch (err2) {
    console.error(err2);
    /* Something nobody foresaw: MAP still gets the answers by email. */
    try {
      var told = mailMap_("Artists Corner: sign-up NOT in the Sheet: " + clean_(d.band, 80),
        "The script hit a problem, so this sign-up is only in this email. Show it to Claude.\n\nProblem: " + err2 + "\n\n" + plain_(d), [], d.email);
      if (told) return json_({ ok: true, mailed: false });
    } catch (err3) {}
    return json_({ ok: false, code: "server", error: "Something went wrong. Please try again, or email " + MAP_EMAIL + "." });
  }
}

function no_(field, msg) { return { ok: false, code: "check", field: field, error: msg }; }

function signUp_(d) {
  /* 1. Check the answers. Nothing is saved until they are all right. */
  var band = clean_(d.band, 80), city = clean_(d.city, 100), contact = clean_(d.contact, 60);
  var picked = (Array.isArray(d.genres) ? d.genres : [d.genre]).filter(function (g) { return GENRES.indexOf(g) >= 0; });
  picked = picked.filter(function (g, i) { return picked.indexOf(g) === i; }).slice(0, 3);
  var genre = picked.length ? picked.join(", ") : "Other";
  if (!band) return no_("band", "Please add your band or artist name.");
  if (!city) return no_("place", "Please add where you're based.");
  if (!contact) return no_("contact", "Please add a contact name.");
  var phone = phone_(d.phone);
  if (!phone) return no_("phone", "Please give a full phone number with country code (e.g. +91).");
  var email = String(d.email || "").trim();
  if (!/^[^\s@,;:<>"()]{1,64}@([a-z0-9-]+\.)+[a-z]{2,}$/i.test(email) || email.length > 200)
    return no_("email", "Please give your email: MAP sends your confirmation there.");
  if (!d.consent) return no_("consent", "Please tick the consent box.");
  var insta = insta_(d.instagram);
  var vids = (Array.isArray(d.videos) ? d.videos : []).slice(0, 3).map(ytId_).filter(Boolean);
  var epkLink = /^https:\/\/[^\s"'<>]{4,300}$/.test(String(d.epkLink || "")) ? String(d.epkLink) : "";
  if (!d.photo) return no_("photo", "Please add a photo: a live shot works best.");

  var slugBase = slug_(band);
  var id = /^[0-9a-f]{8}$/.test(String(d.sid || "")) ? String(d.sid) : Utilities.getUuid().slice(0, 8);
  var pb = bytes_(d.photo), eb = d.epk ? bytes_(d.epk) : null;
  if (!pb || !(pb[0] === -1 && pb[1] === -40)) return no_("photo", "Photo must be a JPEG. Please choose the photo again."); // FF D8
  if (pb.length > MAX_PHOTO_BYTES) return no_("photo", "Photo is too big. Please choose a smaller one.");
  if (d.epk) {
    if (!eb || Utilities.newBlob(eb.slice(0, 1024)).getDataAsString("ISO-8859-1").indexOf("%PDF-") < 0) return no_("epk", "EPK must be a PDF. Please choose it again, or paste a link.");
    if (eb.length > MAX_EPK_BYTES) return no_("epkLink", "EPK is over 10 MB. Paste a link to it instead.");
  }
  var photo = Utilities.newBlob(pb, "image/jpeg", slugBase + "-" + id + ".jpg");
  var epk = eb ? Utilities.newBlob(eb, "application/pdf", slugBase + "-EPK-" + id + ".pdf") : null;

  /* 2. Sent twice? The page puts one ID on each sign-up, so a resend never makes a second row. */
  var cache = CacheService.getScriptCache(), props = PropertiesService.getScriptProperties();
  var before = cache.get("s_" + id);
  if (before) return { ok: true, again: true, mailed: before === "told", ref: id };
  if (cache.get("p_" + phone + slugBase))
    return { ok: false, code: "dup", error: "We already have this sign-up from a few minutes ago, so there's no need to send it again. To change something, email " + MAP_EMAIL + "." };
  var countKey = "count_" + Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd");
  var sentToday = Number(props.getProperty(countKey) || 0);
  if (sentToday >= MAX_PER_DAY) return { ok: false, code: "busy", error: "We've had too many sign-ups today." };

  /* 3. Save the files. A Drive problem doesn't stop the sign-up. */
  var wrong = [], photoId = "", epkId = "", files = [];
  function keep(blob, what) {
    try {
      var f = folder_().createFile(blob);
      files.push(f);
      try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); }
      catch (e1) { wrong.push("The " + what + " is in Drive but not public. In the uploads folder, share \"" + blob.getName() + "\" with \"Anyone with the link\"."); }
      return f.getId();
    } catch (e2) {
      wrong.push("The " + what + " could not be saved in Drive (" + e2 + "). It is attached to this email: put it in Drive, share it with \"Anyone with the link\", and paste its link in the Sheet.");
      return "";
    }
  }
  photoId = keep(photo, "photo");
  if (epk) epkId = keep(epk, "press kit");

  /* 4. Write the row. */
  var act = pick_(d.act, ACTS), rep = pick_(d.rep, REPS), pitch = clean_(d.pitch, 60), langs = clean_(d.languages, 60);
  var evs = (Array.isArray(d.events) ? d.events : []).map(function (x) { return pick_(x, EVENTS); }).filter(Boolean);
  evs = evs.filter(function (x, i) { return evs.indexOf(x) === i; });
  /* A web address where a name should be: usually a robot using our email to reach strangers. */
  var spam = !!d.website || /https?:|www\.|\.(com|net|ru|xyz|top|info)\b\S*\//i.test(band + " " + contact + " " + city);
  var inSheet = false, repeat = "", lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
    var sh = tab_(), c = cols_(sh), last = sh.getLastRow();
    var old = last > 1 ? sh.getRange(2, 1, last - 1, sh.getLastColumn()).getValues() : [];
    function has(h, v) { return old.some(function (r) { return String(r[c[h]]) === v; }); }
    if (has("ID", id)) { lock.releaseLock(); trash_(files); return { ok: true, again: true, ref: id }; }
    if (has("Phone", phone)) repeat = "This phone number is already in the Sheet: it may be a second sign-up from the same artist.";
    var slug = slugBase, n = 2;
    while (has("Slug", slug)) slug = slugBase + "-" + (n++);
    var v = { "Submitted": new Date(), "Approved": "Pending", "Played at MAP": "No", "Band": band, "Slug": slug, "Based in": city,
      "Genre": genre, "Contact name": contact, "Phone": phone, "Instagram": insta, "YouTube 1": vids[0], "YouTube 2": vids[1],
      "YouTube 3": vids[2], "About": clean_(d.about, 400), "Photo": photoId, "EPK file": epkId, "EPK link": epkLink, "Email": email,
      "Consent": "Agreed " + Utilities.formatDate(new Date(), "Asia/Kolkata", "d MMM yyyy HH:mm"), "ID": id,
      "One-line pitch": pitch, "Act type": act, "Originals / covers": rep, "Events": evs.join(", "), "Languages": langs,
      "No email": spam ? "Not sent: possible spam" : "" };
    var row = [];
    for (var i = 0; i < sh.getLastColumn(); i++) row.push("");
    /* The ' keeps text as text: a name like "=X" or "+91" or "1975" must not turn into a formula or a number. */
    Object.keys(v).forEach(function (h) { row[c[h]] = typeof v[h] === "string" && v[h] ? "'" + v[h] : (v[h] || ""); });
    ["Approved", "Played at MAP", "Act type", "Originals / covers"].forEach(function (h) { row[c[h]] = v[h]; });   // dropdown cells
    sh.appendRow(row);
    SpreadsheetApp.flush();
    inSheet = true;
  } catch (e3) {
    wrong.push("It could NOT be written in the Sheet (" + e3 + "). Add it by hand from this email (leave Slug empty; Photo and EPK file take a Drive link), or show this email to Claude.");
  }
  try { lock.releaseLock(); } catch (e4) {}

  if (!epk && !epkLink) wrong.push("No press kit was sent with this sign-up.");   // the page decides if one is needed

  /* 5. Emails. MAP's copy carries whatever couldn't be saved. */
  var shut = epkLink && !epk ? isPrivate_(epkLink) : false;
  if (shut) wrong.push("The press kit link looks private: people can't open it. The artist has been told how to fix it.");
  function tellMap(artistTold) {
    return mailMap_((inSheet ? "Artists Corner: new sign-up from " : "Artists Corner: sign-up NOT in the Sheet: ") + band,
      (spam ? "POSSIBLE SPAM: check it before you approve it.\n\n" : "") +
      (wrong.length ? "PLEASE CHECK:\n- " + wrong.join("\n- ") + "\n\n" : "") + (repeat ? repeat + "\n\n" : "") +
      plain_({ band: band, pitch: pitch, city: city, genres: picked, act: act, rep: rep, events: evs, languages: langs, contact: contact,
        phone: phone, email: email, instagram: insta, videos: vids, epkLink: epkLink, about: d.about }) +
      (photoId ? "\nPhoto: https://drive.google.com/file/d/" + photoId + "/view" : "") +
      (epkId ? "\nPress kit: https://drive.google.com/file/d/" + epkId + "/view" : "") +
      (artistTold ? "" : "\n\nThe artist did NOT get a confirmation email.") +
      (inSheet ? "\n\nCheck it and set Approved to Yes or No:\n" + url_() : ""),
      (photoId ? [] : [photo]).concat(epk && !epkId ? [epk] : []), email);
  }
  function tellArtist() {
    if (spam) return false;
    try {
      if (MailApp.getRemainingDailyQuota() <= MAIL_RESERVE) return false;
      mailArtist_(email, "We got your Artists Corner sign-up: " + band,
        "Hi " + contact + ",\n\n" +
        "Thanks for signing up " + band + " on the MAP Artists Corner.\n\n" +
        "What happens next: MAP checks every listing, usually within a few days. " +
        "We'll email you the moment " + band + " is live.\n\n" +
        "You sent: " + genre + " · " + city + " · +" + phone + "\n" +
        (shut ? "\nOne thing to fix: your press kit link looks private, so venues can't open it. In Google Drive tap Share, " +
          "then General access, and choose \"Anyone with the link\".\n" : "") +
        "\nListing on the Artists Corner is free, and MAP takes no cut of your gigs: " +
        "venues reach you directly on WhatsApp or by phone.\n\n" +
        "Questions or changes? Just reply to this email.\n\n" +
        "Moving Arts Program\n" + SITE);
      return true;
    } catch (e5) { return false; }
  }
  var artistTold = false, mapTold = false;
  if (inSheet) { artistTold = tellArtist(); mapTold = tellMap(artistTold); }
  else { mapTold = tellMap(true); if (mapTold) artistTold = tellArtist(); }

  if (!inSheet && !mapTold) {
    trash_(files);
    return { ok: false, code: "server", error: "Something went wrong. Please try again, or email " + MAP_EMAIL + "." };
  }
  try {
    cache.put("s_" + id, artistTold ? "told" : "kept", 21600);
    cache.put("p_" + phone + slugBase, "1", 600);
    props.setProperty(countKey, String(sentToday + 1));
  } catch (e6) {}
  return { ok: true, mailed: artistTold, epkPrivate: shut, ref: id };
}

/* ---------- "you're live" email when you set Approved to Yes ---------- */
function setupEmails() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (["onApprove", "daily"].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger("onApprove").forSpreadsheet(ss).onEdit().create();
  ScriptApp.newTrigger("daily").timeBased().everyDays(1).atHour(9).create();
}

function onApprove(e) {
  var sh = e.range.getSheet();
  if (sh.getName() !== tab_().getName()) return;
  var at = cols_(sh)["Approved"] + 1;
  if (e.range.getColumn() > at || e.range.getLastColumn() < at) return;
  for (var row = Math.max(2, e.range.getRow()); row <= e.range.getLastRow(); row++) { live_(sh, row); sorry_(sh, row); }
  CacheService.getScriptCache().remove("list_v2");   // show the change on the website at once
}

/* Tell the artist they're live, once. If it can't be sent, say so in the "Live email sent" cell's note. */
function live_(sh, row) {
  var c = cols_(sh), r = sh.getRange(row, 1, 1, sh.getLastColumn()).getValues()[0];
  if (String(r[c["Approved"]]).trim().toLowerCase() !== "yes" || r[c["Live email sent"]]) return;
  var band = String(r[c["Band"]]), contact = String(r[c["Contact name"]]), email = String(r[c["Email"]] || "").trim();
  if (!band) return;
  var cell = sh.getRange(row, c["Live email sent"] + 1);
  if (!/@/.test(email)) { cell.setNote("No email address, so the artist was not told."); return; }
  try {
    mailArtist_(email, band + " is LIVE on the MAP Artists Corner",
      "Hi " + contact + ",\n\n" +
      "Good news: " + band + " is now live on the MAP Artists Corner.\n\n" +
      "Your listing: " + SITE + "#" + (String(r[c["Slug"]]).trim() || slug_(band)) + "\n\n" +
      "Venues, shacks and party hosts can now watch your videos, download your press kit " +
      "and reach you directly on WhatsApp or by phone. MAP takes no cut: your gig, your fee.\n\n" +
      "Get more bookings: share your listing link on your Instagram and in your WhatsApp groups.\n\n" +
      "To change anything or take the listing down, just reply to this email.\n\n" +
      "Moving Arts Program\n" + SITE);
    cell.setValue(new Date());
    cell.clearNote();
  } catch (err) { cell.setNote("The email could not be sent (" + err + "). It is tried again every morning."); }
}

/* The polite "not right now" email. The "No email" cell keeps the state: empty, "Goes out <day>", then "Sent" or "Not sent".
   It is planned for the next day, so a "No" set by mistake can be undone. */
function sorry_(sh, row) {
  var c = cols_(sh), r = sh.getRange(row, 1, 1, sh.getLastColumn()).getValues()[0];
  function t(h) { return String(r[c[h]] == null ? "" : r[c[h]]).trim(); }
  function day(ms) { return Utilities.formatDate(new Date(ms), "Asia/Kolkata", "yyyy-MM-dd"); }
  var state = t("No email"), now = new Date().getTime(), cell = sh.getRange(row, c["No email"] + 1);
  if (/^(Sent|Not sent)/.test(state)) return;
  if (t("Approved").toLowerCase() !== "no" || t("Live email sent")) { if (state) { cell.setValue(""); cell.clearNote(); } return; }
  if (!t("Band")) return;
  if (!/@/.test(t("Email"))) { cell.setValue("Not sent: no email address"); return; }
  var due = (state.match(/\d{4}-\d\d-\d\d/) || [""])[0];
  if (!due) { cell.setValue("Goes out " + day(now + 864e5) + ", about 9 AM"); return; }
  if (day(now) < due || MailApp.getRemainingDailyQuota() <= MAIL_RESERVE) return;
  /* The same act signed up twice: no "no" while the other row is live or waiting, and never two on one day. */
  var twin = sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues().some(function (o, i) {
    function u(h) { return String(o[c[h]] == null ? "" : o[c[h]]).trim().toLowerCase(); }
    return i + 2 !== row && u("Band") === t("Band").toLowerCase() && (u("Email") === t("Email").toLowerCase() || (u("Phone") && u("Phone") === t("Phone").toLowerCase())) &&
      (u("Approved") === "yes" || u("Approved") === "pending" || u("No email") === "sent " + day(now));
  });
  if (twin) { cell.setValue("Not sent: this artist has another sign-up"); return; }
  var note = t("Note to artist");
  cell.setValue("Sent " + day(now));           // written first, so it can never go twice
  SpreadsheetApp.flush();
  try {
    mailArtist_(t("Email"), "Your Artists Corner sign-up: " + t("Band"),
      "Hi" + (t("Contact name") ? " " + t("Contact name") : "") + ",\n\n" +
      "Thank you for sending us " + t("Band") + ", and for the time you put into it.\n\n" +
      "We've gone through your sign-up, and we're not able to put it up on the Artists Corner right now.\n\n" +
      (note ? note + "\n\n" : "") +
      "This isn't a closed door. If you have a sharper photo, a better live video or an updated press kit, please sign up again any time. We'd be happy to take a fresh look:\n" +
      SITE + "join/\n\n" +
      "Any questions, just reply to this email.\n\n" +
      "Keep playing,\nMoving Arts Program");
    cell.clearNote();
  } catch (err) { cell.setValue(state); cell.setNote("The email could not be sent (" + err + "). It is tried again every morning."); }
}

/* ---------- every morning: test everything, write only if something is broken ---------- */
function daily() {
  var h = health_();
  CacheService.getScriptCache().remove("health");
  if (!h.ok) mailMap_("Artists Corner: NEEDS FIXING", report_(h), []);
  try {
    var sh = tab_();
    for (var row = 2; row <= sh.getLastRow(); row++) {
      try { live_(sh, row); } catch (e3) { console.error(e3); }
      try { sorry_(sh, row); } catch (e4) { console.error(e4); }
    }
  } catch (e) {}
  try { remind_(); } catch (e1) {}
  try {
    var props = PropertiesService.getScriptProperties(), today = "count_" + Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd");
    props.getKeys().forEach(function (k) { if (/^count_/.test(k) && k !== today) props.deleteProperty(k); });
  } catch (e2) {}
}

/* Artists are promised an answer "within a few days": remind MAP of waiting sign-ups, at most every REMIND_DAYS days. */
function remind_() {
  var props = PropertiesService.getScriptProperties(), now = new Date().getTime(), gap = REMIND_DAYS * 864e5;
  if (now - Number(props.getProperty("reminded") || 0) < gap - 36e5) return;
  var sh = tab_(), c = cols_(sh), last = sh.getLastRow();
  var wait = (last > 1 ? sh.getRange(2, 1, last - 1, sh.getLastColumn()).getValues() : []).filter(function (r) {
    return String(r[c["Approved"]]).trim().toLowerCase() === "pending" && r[c["Band"]] && r[c["Submitted"]] instanceof Date && now - r[c["Submitted"]].getTime() > gap;
  }).map(function (r) { return "- " + r[c["Band"]] + ", since " + Utilities.formatDate(r[c["Submitted"]], "Asia/Kolkata", "d MMM"); });
  if (!wait.length) return;
  if (mailMap_("Artists Corner: " + wait.length + (wait.length === 1 ? " artist is" : " artists are") + " waiting for your check",
    wait.join("\n") + "\n\nSet Approved to Yes or No:\n" + url_(), [])) props.setProperty("reminded", String(now));
}

function health_() {
  var h = { sheet: "ok", drive: "ok", mail: "ok" };
  try { cols_(tab_()); } catch (e) { h.sheet = String(e); }
  try {
    var f = folder_().createFile(Utilities.newBlob("test", "text/plain", "map-test.txt"));
    try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } finally { f.setTrashed(true); }
  } catch (e2) { h.drive = String(e2); }
  try { if (MailApp.getRemainingDailyQuota() < 2) h.mail = "Today's Google email limit is used up. It comes back by itself within a day."; } catch (e3) { h.mail = String(e3); }
  h.ok = h.sheet === "ok" && h.drive === "ok" && h.mail === "ok";
  return h;
}

function report_(h) {
  function line(name, v) { return name + ": " + (v === "ok" ? "working" : "BROKEN. " + v); }
  return "Artists Corner sign-up form\n\n" + line("Saving to the Sheet", h.sheet) + "\n" + line("Saving photos and press kits", h.drive) + "\n" +
    line("Sending emails", h.mail) + (h.ok ? "" : "\n\nCopy this email to Claude to get it fixed.");
}

function mailArtist_(to, subject, body) {
  MailApp.sendEmail({ to: to, subject: subject, body: body, name: "Moving Arts Program", replyTo: MAP_EMAIL });
}
function mailMap_(subject, body, attachments, replyTo) {
  var m = { to: MAP_EMAIL, subject: subject, body: body };
  if (attachments && attachments.length) m.attachments = attachments;
  if (/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(String(replyTo || ""))) m.replyTo = String(replyTo);
  try { MailApp.sendEmail(m); return true; } catch (e) { console.error(e); }
  if (!m.attachments && !m.replyTo) return false;
  /* Maybe an attachment or the reply address was refused: the details still go. */
  try { MailApp.sendEmail({ to: MAP_EMAIL, subject: subject, body: body + (m.attachments ? "\n\nThe attached files could not be sent. Ask the artist to email them." : "") }); return true; }
  catch (e2) { console.error(e2); return false; }
}

/* ---------- helpers ---------- */
/* The artists' tab, even if someone renamed it. */
function tab_(make) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(TAB);
  if (sh) return sh;
  var other = ss.getSheets().filter(function (x) {
    if (!x.getLastColumn()) return false;
    var top = x.getRange(1, 1, 1, x.getLastColumn()).getValues()[0];
    return top.indexOf("Band") >= 0 && top.indexOf("Approved") >= 0;
  })[0];
  if (other) return other;
  if (make) return ss.insertSheet(TAB);
  throw new Error("The \"" + TAB + "\" tab is missing");
}
/* Where each column is, by its title in row 1. Missing titles are added at the end. */
function cols_(sh) {
  var top = sh.getLastColumn() ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (x) { return String(x).trim(); }) : [];
  if (sh.getLastRow() > 1 && (top.indexOf("Band") < 0 || top.indexOf("Approved") < 0)) throw new Error("The titles in row 1 were changed");
  var add = HEADERS.filter(function (h) { return top.indexOf(h) < 0; });
  if (add.length) {
    var need = top.length + add.length;
    if (sh.getMaxColumns() < need) sh.insertColumnsAfter(sh.getMaxColumns(), need - sh.getMaxColumns());
    sh.getRange(1, top.length + 1, 1, add.length).setValues([add]).setFontWeight("bold");
    top = top.concat(add);
  }
  var c = {};
  HEADERS.forEach(function (h) { c[h] = top.indexOf(h); });
  return c;
}
/* The uploads folder; a new one if it was deleted. */
function folder_() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty("FOLDER_ID");
  if (id) { try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  var made = DriveApp.createFolder("MAP Artists Corner uploads");
  props.setProperty("FOLDER_ID", made.getId());
  return made;
}
function trash_(files) { files.forEach(function (f) { try { f.setTrashed(true); } catch (e) {} }); }
function url_() { try { return SpreadsheetApp.getActiveSpreadsheet().getUrl(); } catch (e) { return ""; } }
function bytes_(dataUrl) { try { return Utilities.base64Decode(String(dataUrl).replace(/^data:[^,]*,/, "")); } catch (e) { return null; } }
/* A Google Drive or Docs link that sends visitors to the sign-in page is private. */
function isPrivate_(u) {
  if (!/^https:\/\/(drive|docs)\.google\.com\//.test(u)) return false;
  try {
    var r = UrlFetchApp.fetch(u, { followRedirects: false, muteHttpExceptions: true }), h = r.getHeaders(), code = r.getResponseCode();
    return code === 401 || code === 403 || /accounts\.google\.com/.test(String(h.Location || h.location || ""));
  } catch (e) { return false; }
}
function slug_(band) { return String(band).toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 50).replace(/^-|-$/g, "") || "artist"; }
/* A Drive file ID, from the ID itself or a pasted Drive link. */
function fileId_(v) { var m = v.match(/(?:\/d\/|[?&]id=)([\w-]{20,})/) || v.match(/^([\w-]{20,})$/); return m ? m[1] : ""; }
function insta_(v) {
  var h = String(v || "").trim().replace(/^.*instagr(?:am\.com|\.am)\//i, "").replace(/[\/?#].*$/, "").replace(/^@\s*/, "");
  return /^[A-Za-z0-9._]{1,30}$/.test(h) ? h : "";
}
/* Full number, digits only, or "" if it isn't one. Same rules as the page. */
function phone_(raw) {
  var s = String(raw || "").trim().replace(/\(0\)/g, ""), intl = /^(\+|00)/.test(s), n = s.replace(/\D/g, "").replace(/^00/, "");
  if (!intl && /^0?[6-9]\d{9}$/.test(n)) n = "91" + n.slice(-10);
  if (/^910[6-9]\d{9}$/.test(n)) n = "91" + n.slice(-10);
  if (/^440\d{10}$/.test(n)) n = "44" + n.slice(3);
  if (/^0/.test(n) || n.length < 7 || n.length > 15 || (!intl && n.length < 11) || (/^91/.test(n) && n.length !== 12)) return "";
  return n;
}
function plain_(d) {
  function l(x) { return Array.isArray(x) ? x.join(", ") : String(x || ""); }
  return [["Artist", d.band], ["One line", d.pitch], ["Based in", d.city], ["Genre", l(d.genres)], ["Act", d.act], ["Originals / covers", d.rep],
    ["Events", l(d.events)], ["Languages", d.languages], ["Contact", d.contact], ["Phone", d.phone ? "+" + String(d.phone).replace(/^\+/, "") : ""], ["Email", d.email],
    ["Instagram", d.instagram], ["Videos", (Array.isArray(d.videos) ? d.videos : []).map(function (v) { return ytId_(v) ? "https://youtu.be/" + ytId_(v) : ""; }).join(" ")],
    ["Press kit link", d.epkLink], ["About", d.about]]
    .filter(function (x) { return String(x[1] || "").trim(); }).map(function (x) { return x[0] + ": " + clean_(x[1], 500); }).join("\n");
}
function clean_(s, max) {
  return String(s == null ? "" : s).replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max).replace(/[\uD800-\uDBFF]$/, "");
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
