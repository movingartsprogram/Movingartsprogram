/* Writes a plain-HTML copy of the upcoming gigs into /gigs/index.html (and of the finished
   ones into /past-gigs/index.html), so search engines
   and AI crawlers that don't run JavaScript still see every gig and its event data.
   Run from the repo root after every change to /gigs.js or /past-gigs.js:   node tools/prerender-gigs.js
   It serves the repo locally, opens /gigs/ in Chromium, copies what the page's own script
   builds (list + event data) and puts it between the GIGS / GIGS-LD markers. */
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, ".."), FILE = path.join(ROOT, "gigs/index.html");
const TYPES = {".html": "text/html", ".js": "text/javascript", ".jpg": "image/jpeg", ".png": "image/png", ".css": "text/css", ".webp": "image/webp"};

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]);
  if (p.endsWith("/")) p += "index.html";
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, {"Content-Type": TYPES[path.extname(f)] || "application/octet-stream"});
  fs.createReadStream(f).pipe(res);
}).listen(0, async () => {
  const port = server.address().port;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.route(/googletagmanager|fonts\.g/, r => r.abort());
    await page.goto(`http://127.0.0.1:${port}/gigs/`, {waitUntil: "load"});
    const out = await page.evaluate(() => {
      const list = document.getElementById("gigList").cloneNode(true);
      list.querySelectorAll(".cd").forEach(e => { e.textContent = ""; });   // "12 DAYS TO GO" goes stale: leave the words out, keep the space
      const ld = document.getElementById("gigsLd");
      return {html: list.innerHTML.trim(), ld: ld ? ld.textContent : "", n: list.querySelectorAll("article").length};
    });
    let s = fs.readFileSync(FILE, "utf8");
    const put = (a, b, v) => {
      const i = s.indexOf(a), j = s.indexOf(b);
      if (i < 0 || j < i) throw new Error("marker missing: " + a);
      s = s.slice(0, i + a.length) + v + s.slice(j);
    };
    put("<!-- GIGS:START -->", "<!-- GIGS:END -->", out.html ? "\n" + out.html + "\n" : "");
    put("<!-- GIGS-LD:START -->", "<!-- GIGS-LD:END -->",
        out.ld ? '\n<script type="application/ld+json" id="gigsLd">' + out.ld + "</script>\n" : "");
    fs.writeFileSync(FILE, s);
    /* the same for the poster wall of finished gigs */
    await page.goto(`http://127.0.0.1:${port}/past-gigs/`, {waitUntil: "load"});
    const past = await page.evaluate(() => {
      document.querySelectorAll("#past .tile").forEach(t => { t.classList.remove("l", "r"); });
      return {html: document.getElementById("past").innerHTML.trim(), n: document.querySelectorAll("#past .tile").length, gigs: window.MAP_GIGS_PAST()};
    });
    if (!past.n) throw new Error("the Past Gigs page came out empty");
    const PF = path.join(ROOT, "past-gigs/index.html"); let ps = fs.readFileSync(PF, "utf8");
    const pi = ps.indexOf("<!-- PAST:START -->"), pj = ps.indexOf("<!-- PAST:END -->");
    if (pi < 0 || pj < pi) throw new Error("marker missing: PAST");
    ps = ps.slice(0, pi + 19) + "\n" + past.html + "\n" + ps.slice(pj);
    /* event data for search engines and AI assistants: one MusicEvent per finished gig */
    const SITE = "https://movingartsprogram.com", abs = u => u[0] === "/" ? SITE + u.replace(/\?.*$/, "") : u;
    const events = past.gigs.map(g => {
      const at = g.places.map(p => ({"@type": "Place", "name": p.name, "address": {"@type": "PostalAddress",
        "addressLocality": p.area || undefined, "addressRegion": "Goa", "addressCountry": "IN"}}));
      return {
        "@type": "MusicEvent", "@id": SITE + "/past-gigs/#" + g.id, "name": g.name, "url": SITE + "/past-gigs/#" + g.id,
        "startDate": g.date + (g.time ? "T" + g.time + ":00+05:30" : ""), "endDate": g.last || undefined,
        "eventStatus": "https://schema.org/EventScheduled", "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
        "description": g.blurb || undefined, "image": g.large ? [abs(g.large)] : undefined,
        "location": at.length > 1 ? at : at[0],
        "performer": g.lineup.length ? g.lineup.map(m => ({"@type": "PerformingGroup", "name": m.name})) : undefined,
        "organizer": {"@id": SITE + "/#organization", "@type": "Organization", "name": "Moving Arts Program", "url": SITE + "/"},
        "subjectOf": g.watch ? {"@type": "CreativeWork", "name": "Video: " + g.name, "url": g.watch} : undefined
      };
    });
    const ld = JSON.stringify({"@context": "https://schema.org", "@type": "ItemList", "@id": SITE + "/past-gigs/#list",
      "name": "Past live music gigs in Goa by Moving Arts Program", "numberOfItems": events.length,
      "itemListElement": events.map((e, k) => ({"@type": "ListItem", "position": k + 1, "item": e}))}).replace(/</g, "\\u003c");
    const la = "<!-- PAST-LD:START (written by tools/prerender-gigs.js) -->", li = ps.indexOf(la), lj = ps.indexOf("<!-- PAST-LD:END -->");
    if (li < 0 || lj < li) throw new Error("marker missing: PAST-LD");
    fs.writeFileSync(PF, ps.slice(0, li + la.length) + '\n<script type="application/ld+json">' + ld + "</script>\n" + ps.slice(lj));
    /* the poster of every finished gig in sitemap.xml, for Google Images */
    const SF = path.join(ROOT, "sitemap.xml"); let sx = fs.readFileSync(SF, "utf8");
    const pics = [...new Set(past.gigs.filter(g => g.large).map(g => abs(g.large)))];
    const xa = "<!-- PAST-IMG:START (written by tools/prerender-gigs.js) -->", xi = sx.indexOf(xa), xj = sx.indexOf("<!-- PAST-IMG:END -->");
    if (xi < 0 || xj < xi) throw new Error("marker missing in sitemap.xml: PAST-IMG");
    fs.writeFileSync(SF, sx.slice(0, xi + xa.length) + "\n" + pics.map(u => "    <image:image><image:loc>" + u + "</image:loc></image:image>").join("\n") + "\n    " + sx.slice(xj));
    /* and a plain list in llms.txt, for AI assistants */
    const LF = path.join(ROOT, "llms.txt"); let ls = fs.readFileSync(LF, "utf8");
    const ma = "<!-- PAST:START (written by tools/prerender-gigs.js, do not edit by hand) -->", mi = ls.indexOf(ma), mj = ls.indexOf("<!-- PAST:END -->");
    if (mi < 0 || mj < mi) throw new Error("marker missing in llms.txt: PAST");
    fs.writeFileSync(LF, ls.slice(0, mi + ma.length) + "\n" + past.gigs.map(g =>
      "- [" + g.name + "](" + SITE + "/past-gigs/#" + g.id + "): " + g.when + ". " + g.place + (/Goa$/.test(g.place) ? "." : ", Goa.") +
      (g.lineup.length ? " " + g.lineup.map(m => m.name).join(", ") + "." : "")).join("\n") + "\n" + ls.slice(mj));
    console.log("past-gigs/index.html: wrote " + past.n + " past gig(s) as plain HTML.");
    console.log("gigs/index.html: wrote " + out.n + " upcoming gig(s) as plain HTML + event data.");
  } finally { await browser.close(); server.close(); }
});
