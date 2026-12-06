/* ═══════════════════════════════════════════════════════════════════
   DEADHEAD WALL — backend for the community wall on /grateful-dead/

   SETUP (once, about 5 minutes, on a laptop is easiest):
     1. Make a new Google Sheet, name it "Deadhead Wall".
     2. Extensions → Apps Script. Delete what is there, paste this whole file, Save.
     3. Run the function  setup  once (Run ▶, allow the permissions).
        It makes two tabs: "Posts" and "Settings".
     4. Deploy → New deployment → type "Web app"
          Execute as: Me      Who has access: Anyone
        Copy the Web app URL (ends in /exec) and send it to Claude / put it in
        WALL_URL in grateful-dead/index.html.
     5. After any change to this script: Deploy → Manage deployments → pencil →
        Version: New version → Deploy. (The URL stays the same.)

   EVERYDAY USE (works on the phone in the Google Sheets app):
     • Posts tab, column "Show": type No to hide a post (or a reply). Yes to bring it back.
     • Settings tab, "Auto publish": Yes = posts appear at once (default).
       No = new posts wait until you type Yes in their "Show" cell.
     • Settings tab, "Open": No closes the wall for new posts (old ones stay visible).

   Nothing private is collected: only the name people type and their message.
   This file has no Sheet ID on purpose (it is in a public repo).
   ═══════════════════════════════════════════════════════════════════ */

var POSTS = "Posts", SETTINGS = "Settings";
var HEAD = ["ID", "Time", "Name", "Message", "Reply to", "Roses", "Show", "Device"];
var MAX_NAME = 40, MAX_MSG = 600, MAX_LIST = 300;

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var p = ss.getSheetByName(POSTS) || ss.insertSheet(POSTS);
  if (p.getLastRow() === 0) { p.appendRow(HEAD); p.setFrozenRows(1); p.getRange("1:1").setFontWeight("bold"); }
  var s = ss.getSheetByName(SETTINGS) || ss.insertSheet(SETTINGS);
  if (s.getLastRow() === 0) {
    s.appendRow(["Setting", "Value", "What it does"]);
    s.appendRow(["Open", "Yes", "No = nobody can post (old posts stay visible)"]);
    s.appendRow(["Auto publish", "Yes", "No = new posts wait until you type Yes in Show"]);
    s.appendRow(["Posts per device per day", 10, "Stops spam"]);
    s.getRange("1:1").setFontWeight("bold");
  }
}

function setting_(name, dflt) {
  var s = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SETTINGS);
  if (!s) return dflt;
  var v = s.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]).trim().toLowerCase() === name.toLowerCase()) return v[i][1];
  return dflt;
}
function yes_(v) { return /^(y|yes|true|1)$/i.test(String(v).trim()); }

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

function doGet(e) {
  var p = (e && e.parameter) || {}, cb = p.callback;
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
  return { ok: true, open: yes_(setting_("Open", "Yes")), posts: posts.slice(0, MAX_LIST) };
}

function post_(p) {
  if (!yes_(setting_("Open", "Yes"))) return { ok: false, error: "closed" };
  var name = clean_(p.name, MAX_NAME).replace(/\n/g, " "), msg = clean_(p.msg, MAX_MSG);
  var dev = clean_(p.dev, 40), re = clean_(p.re, 20);
  if (p.hp) return { ok: true, held: true };                       // honeypot field: bots fill it
  if (name.length < 2 || msg.length < 2) return { ok: false, error: "short" };
  if (/https?:\/\/|www\.|\.(com|net|org|in|ru|xyz|io)\b/i.test(name + " " + msg)) return { ok: false, error: "links" };
  if (/(\+?\d[\d\s().-]{8,}\d)/.test(name + " " + msg)) return { ok: false, error: "phone" };   // keep phone numbers off a public page

  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(POSTS);
    var v = sh.getDataRange().getValues(), now = new Date(), today = 0, lastT = 0;
    for (var i = 1; i < v.length; i++) {
      if (String(v[i][7]) !== dev || !dev) continue;
      var t = new Date(v[i][1]).getTime();
      if (now - t < 86400000) today++;
      lastT = Math.max(lastT, t);
    }
    if (dev && now - lastT < 30000) return { ok: false, error: "slow" };
    if (dev && today >= Number(setting_("Posts per device per day", 10))) return { ok: false, error: "limit" };
    if (re) {
      var found = false;
      for (var j = 1; j < v.length; j++) if (String(v[j][0]) === re) { found = true; break; }
      if (!found) re = "";
    }
    var id = Utilities.getUuid().slice(0, 8);
    var show = yes_(setting_("Auto publish", "Yes")) ? "Yes" : "No";
    sh.appendRow([id, now, "'" + name, "'" + msg, re, 0, show, dev]);  // leading ' keeps "=..." as text
    return { ok: true, id: id, live: show === "Yes" };
  } finally { lock.releaseLock(); }
}

function rose_(p) {
  var id = clean_(p.id, 20);
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(POSTS);
    var ids = sh.getRange(1, 1, sh.getLastRow(), 1).getValues();
    for (var i = 1; i < ids.length; i++) if (String(ids[i][0]) === id) {
      var c = sh.getRange(i + 1, 6), n = (Number(c.getValue()) || 0) + 1; c.setValue(n);
      return { ok: true, roses: n };
    }
    return { ok: false };
  } finally { lock.releaseLock(); }
}
