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
      list.querySelectorAll(".cd").forEach(e => e.remove());          // "12 DAYS TO GO" goes stale: leave it out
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
      document.querySelectorAll("#past .tile").forEach(t => { t.className = "tile"; });
      return {html: document.getElementById("past").innerHTML.trim(), n: document.querySelectorAll("#past .tile").length};
    });
    if (!past.n) throw new Error("the Past Gigs page came out empty");
    const PF = path.join(ROOT, "past-gigs/index.html"); let ps = fs.readFileSync(PF, "utf8");
    const pi = ps.indexOf("<!-- PAST:START -->"), pj = ps.indexOf("<!-- PAST:END -->");
    if (pi < 0 || pj < pi) throw new Error("marker missing: PAST");
    fs.writeFileSync(PF, ps.slice(0, pi + 19) + "\n" + past.html + "\n" + ps.slice(pj));
    console.log("past-gigs/index.html: wrote " + past.n + " past gig(s) as plain HTML.");
    console.log("gigs/index.html: wrote " + out.n + " upcoming gig(s) as plain HTML + event data.");
  } finally { await browser.close(); server.close(); }
});
