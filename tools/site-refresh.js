/* Keeps two files that search engines and AI assistants read in step with the site:

     llms.txt     the "Upcoming gigs" list between the UPCOMING:START / UPCOMING:END
                  markers is rewritten from /gigs.js (the one gig list for the site).
                  Past gigs drop off by themselves (India date).
     sitemap.xml  every <lastmod> is set to the date that page's file last changed
                  in git (or today, if it has changes not committed yet).

     artists      the live Artists Corner list (names, genre, place, one-liner; never phone
                  numbers or emails) goes into llms.txt and a <noscript> block on /artists/,
                  for AI assistants and search engines that don't run JavaScript.
                  If the list can't be read, both are left as they are.

   Run from the repo root:   node tools/site-refresh.js
   The "Site refresh" GitHub Action runs it after every change to main and once a day.
   It only rewrites a file when something actually changed, so running it twice is harmless. */
const fs = require("fs"), path = require("path"), vm = require("vm"), { execSync } = require("child_process");
const ROOT = path.resolve(__dirname, ".."), SITE = "https://movingartsprogram.com";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const write = (f, s) => fs.writeFileSync(path.join(ROOT, f), s);
const todayIndia = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
let changed = [];

/* ---------- 1. upcoming gigs into llms.txt ---------- */
const box = { window: {} };
vm.createContext(box);
vm.runInContext(read("gigs.js"), box, { filename: "gigs.js" });
const gigs = box.window.MAP_GIGS_UPCOMING ? box.window.MAP_GIGS_UPCOMING() : [];

const D = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function day(iso) { const d = new Date(iso + "T00:00:00Z"); return D[d.getUTCDay()] + " " + d.getUTCDate() + " " + M[d.getUTCMonth()] + " " + d.getUTCFullYear(); }
function clock(t) { if (!t) return ""; const h = +t.slice(0, 2), m = t.slice(3); return ((h % 12) || 12) + (m !== "00" ? "." + m : "") + (h < 12 ? " AM" : " PM"); }
function entry(g) {
  const when = g.endDay ? day(g.date) + " – " + day(g.endDay) : day(g.date) + (g.time ? ", " + clock(g.time) : "");
  const area = g.area ? ", " + g.area : "";
  const where = g.venue + area + (/goa/i.test(area) ? "" : ", Goa");
  const names = (g.lineup || []).map(m => m.name).filter(n => n && n !== g.name);
  const who = names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names[names.length - 1] : names.join("");
  const how = g.tickets === "free" ? "Free entry, no ticket needed."
            : g.tickets === "invite" ? "By invitation only."
            : g.tickets === "online" ? (g.price ? g.price.replace(/\.$/, "") : "Tickets online") + ". [Book tickets](" + SITE + "/gig-bookings/)."
            : (g.price || "Pay at the gate") + ".";
  const more = g.info ? " [" + (g.infoLabel ? "About " + g.name : "Gig info & FAQ") + "](" + SITE + g.info + ")." : "";
  return "- **" + g.name + "**: " + when + ". " + where + "." + (who ? " With " + who + "." : "") + (g.adults ? " Adults only." : "") +
         " " + how + " [Details](" + SITE + "/gigs/#" + g.id + ")." + more;
}
const list = gigs.length
  ? "Upcoming MAP gigs (from the site's gig list, oldest first):\n\n" + gigs.map(entry).join("\n")
  : "No upcoming MAP gigs are announced right now. Check " + SITE + "/gigs/ for new dates.";

let llms = read("llms.txt");
const A = llms.indexOf("<!-- UPCOMING:START"), B = llms.indexOf("<!-- UPCOMING:END -->");
if (A < 0 || B < A) throw new Error("llms.txt: UPCOMING markers missing");
const aEnd = llms.indexOf("-->", A) + 3;
const nextLlms = llms.slice(0, aEnd) + "\n" + list + "\n" + llms.slice(B);
if (nextLlms !== llms) { write("llms.txt", nextLlms); changed.push("llms.txt (" + gigs.length + " upcoming gigs)"); }

/* ---------- 2. Artists Corner in plain text ---------- */
const between = (s, a, b, v) => { const i = s.indexOf(a), j = s.indexOf(b); if (i < 0 || j < i) throw new Error("markers missing: " + a); return s.slice(0, i + a.length) + v + s.slice(j); };
const clean = (v, n) => String(Array.isArray(v) ? v.join(", ") : v == null ? "" : v).replace(/[\u0000-\u001f<>\[\]`*]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const esc = s => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
async function artists() {
  const url = (read("artists/index.html").match(/var SCRIPT_URL = "([^"]+)"/) || [])[1];
  let list;
  for (let i = 0; i < 3 && !list; i++) {
    try {
      const d = await (await fetch(url + "?action=list", { signal: AbortSignal.timeout(40000) })).json();
      if (d.ok && Array.isArray(d.artists)) list = d.artists;
    } catch (e) { await new Promise(r => setTimeout(r, 5000)); }
  }
  if (!list) { console.log("::warning::Artists Corner list could not be read; the plain-text copy was left as it is."); return; }
  const rows = list.filter(a => a.band && /^[a-z0-9-]+$/.test(a.slug)).sort((a, b) => a.slug < b.slug ? -1 : 1).map(a => ({
    name: clean(a.band, 80), url: SITE + "/artists/#" + a.slug,
    text: [clean(a.genre, 120), clean(a.city, 80), clean(a.pitch, 80)].filter(Boolean).join(". ") }));
  const html = rows.length ? "\n<noscript>\n<h2>Artists you can book</h2>\n<ul>\n" + rows.map(r => '<li><a href="' + r.url + '">' + esc(r.name) + "</a>: " + esc(r.text) + ".</li>").join("\n") + "\n</ul>\n</noscript>\n" : "\n";
  const md = rows.length ? "\nArtists listed now:\n\n" + rows.map(r => "- [" + r.name + "](" + r.url + "): " + r.text + ".").join("\n") + "\n" : "\n";
  const page = read("artists/index.html"), next = between(page, "<!-- ARTISTS:START -->", "<!-- ARTISTS:END -->", html);
  if (next !== page) { write("artists/index.html", next); changed.push("artists/index.html (" + rows.length + " artists)"); }
  const l = read("llms.txt"), l2 = between(l, "<!-- ARTISTS:START -->", "<!-- ARTISTS:END -->", md);
  if (l2 !== l) { write("llms.txt", l2); changed.push("llms.txt (" + rows.length + " artists)"); }
}

/* ---------- 3. sitemap <lastmod> from git ---------- */
function lastChange(file) {
  const rel = path.relative(ROOT, file);
  try {
    const dirty = execSync("git status --porcelain -- " + JSON.stringify(rel), { cwd: ROOT }).toString().trim();
    if (dirty) return todayIndia();
    const d = execSync("git log -1 --format=%cs -- " + JSON.stringify(rel), { cwd: ROOT }).toString().trim();
    return d || null;
  } catch (e) { return null; }
}
(async () => {
await artists().catch(e => console.log("::warning::" + e.message));
let sm = read("sitemap.xml"), updates = [];
/* each <url> block is read whole: some list <image:image> entries between <loc> and <lastmod> */
sm = sm.replace(/<url>([\s\S]*?)<\/url>/g, (block, inner) => {
  const loc = (inner.match(/<loc>([^<]+)<\/loc>/) || [])[1];
  const old = (inner.match(/<lastmod>([^<]+)<\/lastmod>/) || [])[1];
  if (!loc || !old) return block;
  const p = loc.replace(SITE, "");
  const file = path.join(ROOT, p.endsWith("/") ? p + "index.html" : p);
  if (!fs.existsSync(file)) return block;
  const d = lastChange(file);
  if (!d || d === old) return block;
  updates.push(p + " " + old + " -> " + d);
  return block.replace("<lastmod>" + old + "</lastmod>", "<lastmod>" + d + "</lastmod>");
});
if (updates.length) { write("sitemap.xml", sm); changed.push("sitemap.xml: " + updates.join(", ")); }

console.log(changed.length ? "Updated:\n  " + changed.join("\n  ") : "Nothing to update.");
})();
