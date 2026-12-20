/* Keeps three files that search engines and AI assistants read in step with the site:

     llms.txt     the "Upcoming gigs" list between the UPCOMING:START / UPCOMING:END
                  markers is rewritten from /gigs.js (the one gig list for the site).
                  Past gigs drop off by themselves (India date).
     sitemap.xml  every <lastmod> is set to the date that page's file last changed
                  in git (or today, if it has changes not committed yet).
     elvis-lobo/index.html  the "Upcoming MAP gigs" list and its event data, between the
                  ELVIS-GIGS and ELVIS-GIGS-LD markers, built by /elvis-lobo/elvis-gigs.js
                  (the same code the page runs live), so crawlers without JavaScript see it.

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

/* ---------- 2. Elvis Lobo's upcoming MAP gigs into elvis-lobo/index.html ---------- */
vm.runInContext(read("elvis-lobo/elvis-gigs.js"), box, { filename: "elvis-gigs.js" });
const eg = box.window.MAP_ELVIS_GIGS();
function between(html, start, end, inner, file) {
  const a = html.indexOf(start), b = html.indexOf(end);
  if (a < 0 || b < a) throw new Error(file + ": " + start + " markers missing");
  return html.slice(0, a + start.length) + "\n" + inner + "\n" + html.slice(b);
}
let elvis = read("elvis-lobo/index.html");
const section =
  '    <section class="egigs" id="gigs" aria-labelledby="gigsTitle"' + (eg.length ? "" : " hidden") + '>\n' +
  '      <h2 id="gigsTitle">UPCOMING MAP GIGS</h2>\n' +
  '      <ul class="eg-list" id="egList">\n' + box.window.MAP_ELVIS_GIGS_HTML(eg) + '\n      </ul>\n' +
  '      <p class="eg-foot"><a href="/gigs/">All upcoming gigs in Goa &rsaquo;</a></p>\n' +
  '    </section>';
let nextElvis = between(elvis, "<!-- ELVIS-GIGS:START -->", "<!-- ELVIS-GIGS:END -->", section, "elvis-lobo/index.html");
nextElvis = between(nextElvis, "<!-- ELVIS-GIGS-LD:START -->", "<!-- ELVIS-GIGS-LD:END -->",
  '<script type="application/ld+json" id="elvisGigsLd">\n' + JSON.stringify(box.window.MAP_ELVIS_GIGS_LD(eg), null, 1) + '\n</script>',
  "elvis-lobo/index.html");
if (nextElvis !== elvis) { write("elvis-lobo/index.html", nextElvis); changed.push("elvis-lobo/index.html (" + eg.length + " upcoming Elvis gigs)"); }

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
