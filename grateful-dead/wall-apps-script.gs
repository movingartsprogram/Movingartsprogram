/* DEADHEAD-WALL-v2-1 (if you can find this word, you pasted the right version) ═════════════════════════════════════════════════════════════════════
   DEADHEAD WALL — backend for the community wall on /grateful-dead/
   Version 2 (6 Dec 2026): approval first, email alerts, music links,
   bad-word filter, flood brake.

   SETUP (once, about 5 minutes, on a laptop is easiest):
     1. Open your "Deadhead Wall" Google Sheet (or make a new one).
     2. Extensions → Apps Script. Delete what is there, paste this whole file, Save.
     3. Run the function  setup  once (Run ▶, allow the permissions, including
        "send email as you": that is for the alerts). It adds what is missing to
        the "Posts" and "Settings" tabs and sends you a test email.
     4. Deploy → New deployment → type "Web app"
          Execute as: Me      Who has access: Anyone
        Copy the Web app URL (ends in /exec) and send it to Claude.
        (Or, to keep the old URL: Deploy → Manage deployments → pencil →
         Version: New version → Deploy.)
     5. After any later change to this script: Manage deployments → pencil →
        New version → Deploy. (The URL stays the same.)

   EVERYDAY USE (works on the phone):
     • Every new post sends you an email with ✅ APPROVE and 🗑️ HIDE buttons.
     • Or in the Sheet, Posts tab, column "Show": Yes = on the wall, No = hidden.
     • Settings tab:
         Open                    No = nobody can post (old posts stay visible)
         Auto publish            No = every post waits for your OK (default)
         Alert email             where alerts go (empty = your own Gmail)
         Email alerts            No = stop the emails
         Posts per device per day
         Max posts per hour      flood brake for the whole wall
         Blocked words           comma list: posts with these wait for you
         Allowed link sites      comma list: only links to these sites are allowed,
                                 and a post with a link always waits for you
         Admin key               secret for the email buttons. Don't share it.
                                 Change it any time to cancel old email buttons.

   Nothing private is collected: only the name people type and their message.
   This file has no Sheet ID and no email address on purpose (it is in a public repo).
   ═══════════════════════════════════════════════════════════════════ */

var POSTS = "Posts", SETTINGS = "Settings";
var HEAD = ["ID", "Time", "Name", "Message", "Reply to", "Roses", "Show", "Device", "Note"];
var MAX_NAME = 40, MAX_MSG = 600, MAX_LIST = 300;
var DEFAULT_SITES = "youtube.com, youtu.be, spotify.com, music.apple.com, soundcloud.com, archive.org, relisten.net, bandcamp.com";
var DEFAULT_WORDS = "fuck, shit, bitch, bastard, cunt, dick, porn, sex, nude, casino, betting, crypto, bitcoin, loan, viagra, escort, " +
                    "chutiya, madarchod, behenchod, bhenchod, gandu, randi, bhosdi, lund, harami";

var SETTING_ROWS = [
  ["Open", "Yes", "No = nobody can post (old posts stay visible)"],
  ["Auto publish", "No", "No = every post waits until you approve it (email button or Yes in Show)"],
  ["Posts per device per day", 10, "Stops spam from one phone"],
  ["Alert email", "", "Where new-post emails go. Empty = your own Gmail"],
  ["Email alerts", "Yes", "No = stop the emails"],
  ["Max posts per hour", 20, "Flood brake: after this many posts in one hour, new posts are refused for a while"],
  ["Blocked words", DEFAULT_WORDS, "Comma list. Posts with these words always wait for you"],
  ["Allowed link sites", DEFAULT_SITES, "Comma list. Only links to these sites are allowed; posts with links always wait for you"],
  ["Admin key", "", "Secret for the email buttons. Don't share. Change it to cancel old buttons"]
];

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var p = ss.getSheetByName(POSTS) || ss.insertSheet(POSTS);
  if (p.getLastRow() === 0) { p.appendRow(HEAD); p.setFrozenRows(1); }
  else if (String(p.getRange(1, 9).getValue()) !== "Note") p.getRange(1, 9).setValue("Note");
  p.getRange("1:1").setFontWeight("bold");

  var s = ss.getSheetByName(SETTINGS) || ss.insertSheet(SETTINGS);
  if (s.getLastRow() === 0) { s.appendRow(["Setting", "Value", "What it does"]); s.getRange("1:1").setFontWeight("bold"); }
  var have = s.getDataRange().getValues().map(function (r) { return String(r[0]).trim().toLowerCase(); });
  SETTING_ROWS.forEach(function (row) {
    if (have.indexOf(row[0].toLowerCase()) === -1) s.appendRow(row);
  });
  /* Version 2 safety upgrade: switch an older wall to "approve first" once. */
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty("v2")) { setSetting_("Auto publish", "No"); props.setProperty("v2", "1"); }
  if (!String(setting_("Admin key", "")).trim()) setSetting_("Admin key", Utilities.getUuid().replace(/-/g, ""));

  MailApp.sendEmail({ to: alertTo_(), subject: "Deadhead Wall is set up 🌹",
    htmlBody: "<p>The Deadhead Wall will email you here for every new post, with buttons to approve or hide it.</p>" +
              "<p>Settings are in the <b>Settings</b> tab of your Sheet.</p>" });
}

/* ---------- small helpers ---------- */
function settingsSheet_() { return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SETTINGS); }
function setting_(name, dflt) {
  var s = settingsSheet_(); if (!s) return dflt;
  var v = s.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]).trim().toLowerCase() === name.toLowerCase()) return v[i][1];
  return dflt;
}
function setSetting_(name, value) {
  var s = settingsSheet_(), v = s.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]).trim().toLowerCase() === name.toLowerCase()) { s.getRange(i + 1, 2).setValue(value); return; }
}
function yes_(v) { return /^(y|yes|true|1)$/i.test(String(v).trim()); }
function list_csv_(v) { return String(v || "").split(",").map(function (x) { return x.trim().toLowerCase(); }).filter(String); }
function alertTo_() { return String(setting_("Alert email", "")).trim() || Session.getEffectiveUser().getEmail(); }
function esc_(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

function out_(obj, cb) {
  var body = JSON.stringify(obj);
  if (cb && /^[A-Za-z_$][\w$]*$/.test(cb)) {
    return ContentService.createTextOutput(cb + "(" + body + ");").setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
}
function clean_(s, max) {
  s = String(s || "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/\r\n?/g, "\n");
  s = s.replace(/\n{3,}/g, "\n\n").trim();
  return s.slice(0, max);
}

/* Links: find anything that looks like a web address and check its site. */
var LINK_RE = /(https?:\/\/[^\s]+|www\.[^\s]+|\b(?:[a-z0-9-]+\.)+(?:com|net|org|in|ru|xyz|io|be|fm|co|me|info|biz|app|link|ly|gl|tv|site|online|shop|top|cc|to|gg)\b[^\s]*)/gi;
function hostOf_(u) {
  var m = String(u).replace(/^https?:\/\//i, "").match(/^([^\/?#:\s]+)/);
  return m ? m[1].toLowerCase().replace(/^www\./, "").replace(/[.,;!)]+$/, "") : "";
}
function siteOk_(host, sites) {
  for (var i = 0; i < sites.length; i++) if (host === sites[i] || host.slice(-(sites[i].length + 1)) === "." + sites[i]) return true;
  return false;
}
function checkLinks_(text, sites) {         /* returns "none" | "ok" | "bad" */
  var found = String(text).match(LINK_RE);
  if (!found) return "none";
  for (var i = 0; i < found.length; i++) if (!siteOk_(hostOf_(found[i]), sites)) return "bad";
  return "ok";
}
function badWord_(text, words) {
  var t = " " + String(text).toLowerCase().replace(/[^a-z0-9ऀ-ॿ]+/g, " ") + " ";
  for (var i = 0; i < words.length; i++) if (words[i] && t.indexOf(" " + words[i] + " ") !== -1) return words[i];
  return "";
}

/* ---------- web app ---------- */
function doGet(e) {
  var p = (e && e.parameter) || {}, cb = p.callback;
  if (p.action === "mod") return mod_(p);                       /* email buttons (HTML page) */
  try {
    if (p.action === "post") return out_(post_(p), cb);
    if (p.action === "rose") return out_(rose_(p), cb);
    return out_(list_(), cb);
  } catch (err) {
    return out_({ ok: false, error: "server" }, cb);
  }
}

function list_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(POSTS);
  var v = sh ? sh.getDataRange().getValues() : [HEAD];
  var posts = [];
  for (var i = 1; i < v.length; i++) {
    var r = v[i];
    if (!r[0] || !yes_(r[6])) continue;
    posts.push({ id: String(r[0]), t: new Date(r[1]).getTime(), name: String(r[2]), msg: String(r[3]),
                 re: String(r[4] || ""), roses: Number(r[5]) || 0 });
  }
  posts.sort(function (a, b) { return b.t - a.t; });
  return { ok: true, open: yes_(setting_("Open", "Yes")), sites: list_csv_(setting_("Allowed link sites", DEFAULT_SITES)),
           posts: posts.slice(0, MAX_LIST) };
}

function post_(p) {
  if (!yes_(setting_("Open", "Yes"))) return { ok: false, error: "closed" };
  var name = clean_(p.name, MAX_NAME).replace(/\n/g, " "), msg = clean_(p.msg, MAX_MSG);
  var dev = clean_(p.dev, 40), re = clean_(p.re, 20);
  if (p.hp) return { ok: true, live: false };                       /* honeypot field: bots fill it */
  if (name.length < 2 || msg.length < 2) return { ok: false, error: "short" };
  var sites = list_csv_(setting_("Allowed link sites", DEFAULT_SITES));
  if (checkLinks_(name, []) !== "none") return { ok: false, error: "links" };   /* no links in names */
  var links = checkLinks_(msg, sites);
  if (links === "bad") return { ok: false, error: "links" };
  if (/(\+?\d[\d\s().-]{8,}\d)/.test((name + " " + msg).replace(LINK_RE, " "))) return { ok: false, error: "phone" };

  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  var row, note = [];
  try {
    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(POSTS);
    var v = sh.getDataRange().getValues(), now = new Date(), today = 0, lastT = 0, hour = 0;
    for (var i = 1; i < v.length; i++) {
      var t = new Date(v[i][1]).getTime();
      if (now - t < 3600000) hour++;
      if (!dev || String(v[i][7]) !== dev) continue;
      if (now - t < 86400000) today++;
      lastT = Math.max(lastT, t);
    }
    var maxHour = Number(setting_("Max posts per hour", 20)) || 20;
    if (hour >= maxHour) { brakeAlert_(hour); return { ok: false, error: "busy" }; }
    if (dev && now - lastT < 30000) return { ok: false, error: "slow" };
    if (dev && today >= Number(setting_("Posts per device per day", 10))) return { ok: false, error: "limit" };
    var replyTo = null;
    if (re) {
      for (var j = 1; j < v.length; j++) if (String(v[j][0]) === re) { replyTo = v[j]; break; }
      if (!replyTo) re = "";
    }
    var bad = badWord_(name + " " + msg, list_csv_(setting_("Blocked words", DEFAULT_WORDS)));
    if (bad) note.push("blocked word: " + bad);
    if (links === "ok") note.push("has a link");
    var live = yes_(setting_("Auto publish", "No")) && !note.length;
    var id = Utilities.getUuid().slice(0, 8);
    row = [id, now, "'" + name, "'" + msg, re, 0, live ? "Yes" : "No", dev, note.join(", ")];  /* leading ' keeps "=..." as text */
    sh.appendRow(row);
  } finally { lock.releaseLock(); }
  try { alert_(row, replyTo, live); } catch (err) {}                /* never let an email problem break posting */
  return { ok: true, id: row[0], live: live };
}

function rose_(p) {
  var id = clean_(p.id, 20);
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(POSTS);
    var v = sh.getRange(1, 1, sh.getLastRow(), 7).getValues();
    for (var i = 1; i < v.length; i++) if (String(v[i][0]) === id && yes_(v[i][6])) {
      var c = sh.getRange(i + 1, 6), n = (Number(c.getValue()) || 0) + 1; c.setValue(n);
      return { ok: true, roses: n };
    }
    return { ok: false };
  } finally { lock.releaseLock(); }
}

/* ---------- email alerts and their buttons ---------- */
function alert_(row, replyTo, live) {
  if (!yes_(setting_("Email alerts", "Yes"))) return;
  var key = String(setting_("Admin key", "")).trim(), url = ScriptApp.getService().getUrl();
  var btn = function (label, act, color) {
    return '<a href="' + url + "?action=mod&do=" + act + "&id=" + encodeURIComponent(row[0]) + "&key=" + encodeURIComponent(key) +
      '" style="display:inline-block;padding:12px 18px;margin:4px 6px 4px 0;border-radius:24px;background:' + color +
      ';color:#fff;font-weight:bold;text-decoration:none;font-family:Arial,sans-serif">' + label + "</a>";
  };
  var name = String(row[2]).replace(/^'/, ""), msg = String(row[3]).replace(/^'/, "");
  var html = '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.45">' +
    "<p><b>" + esc_(name) + "</b> " + (replyTo ? "replied to <b>" + esc_(String(replyTo[2]).replace(/^'/, "")) + "</b>" : "posted on the Deadhead Wall") + ":</p>" +
    '<blockquote style="margin:0 0 12px;padding:10px 14px;border-left:4px solid #ff2fb0;background:#f6f6f6;white-space:pre-wrap">' + esc_(msg) + "</blockquote>" +
    (row[8] ? '<p style="color:#b00">⚠ ' + esc_(row[8]) + "</p>" : "") +
    "<p>Status: <b>" + (live ? "already on the wall" : "waiting for your OK") + "</b></p>" +
    (key ? btn("✅ APPROVE", "approve", "#2e8b22") + btn("🗑️ HIDE", "hide", "#b0123c")
         : "<p>(Add an Admin key in Settings to get one-tap buttons.)</p>") +
    '<p style="color:#777;font-size:12px">You can also type Yes or No in the "Show" column of your Sheet.</p></div>';
  MailApp.sendEmail({ to: alertTo_(), subject: (live ? "🌹 New on the Deadhead Wall: " : "🌹 Waiting for you: ") + name, htmlBody: html });
}

function brakeAlert_(count) {
  var props = PropertiesService.getScriptProperties(), last = Number(props.getProperty("brakeMail") || 0);
  if (Date.now() - last < 3600000) return;
  props.setProperty("brakeMail", String(Date.now()));
  try {
    MailApp.sendEmail({ to: alertTo_(), subject: "⚠ Deadhead Wall: flood brake is on",
      htmlBody: "<p>" + count + " posts arrived in the last hour, so the wall is refusing new posts for now. " +
                "It opens again by itself as the hour passes.</p><p>If this looks like a bot, set <b>Open</b> to No in Settings.</p>" });
  } catch (err) {}
}

function mod_(p) {
  var key = String(setting_("Admin key", "")).trim(), msg;
  if (!key || String(p.key || "") !== key) msg = "That button has expired or is not valid.";
  else if (p["do"] === "approve" && p.confirm !== "1") {
    /* Approving takes a second tap, so an email scanner that opens links can never approve a post by itself. */
    msg = 'Put this post on the wall?<form method="get" action="' + esc_(ScriptApp.getService().getUrl()) + '" target="_top" style="margin-top:20px">' +
      '<input type="hidden" name="action" value="mod"><input type="hidden" name="do" value="approve">' +
      '<input type="hidden" name="id" value="' + esc_(p.id) + '"><input type="hidden" name="key" value="' + esc_(p.key) + '">' +
      '<input type="hidden" name="confirm" value="1">' +
      '<button type="submit" style="font-size:20px;padding:14px 26px;border:0;border-radius:30px;background:#2e8b22;color:#fff">✅ YES, APPROVE</button></form>';
  } else {
    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(POSTS), v = sh.getRange(1, 1, sh.getLastRow(), 1).getValues();
    msg = "Post not found (maybe it was deleted from the Sheet).";
    for (var i = 1; i < v.length; i++) if (String(v[i][0]) === String(p.id)) {
      var show = p["do"] === "approve" ? "Yes" : "No";
      sh.getRange(i + 1, 7).setValue(show);
      msg = show === "Yes" ? "✅ Approved. The post is on the wall now." : "🗑️ Hidden. Nobody can see this post now.";
      break;
    }
  }
  return HtmlService.createHtmlOutput('<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<div style="font-family:Arial,sans-serif;font-size:20px;padding:30px;text-align:center">' + msg +
    '<p style="font-size:14px;color:#777">You can close this page.</p></div>').setTitle("Deadhead Wall");
}
