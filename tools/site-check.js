/* Daily health check of the LIVE site. It uses what a visitor uses: the live pages and the
   script addresses written in them. Nothing is saved, booked or emailed.
     node tools/site-check.js      prints a report, writes site-check.md, exit code 1 if something is broken */
const fs = require("fs"), vm = require("vm"), path = require("path");
const SITE = process.env.SITE || "https://movingartsprogram.com";
const TRIES = 4, PAUSE = +(process.env.PAUSE || 15000);
const wait = ms => new Promise(r => setTimeout(r, ms));
const get = async (url, opt) => {
  const r = await fetch(url, Object.assign({ signal: AbortSignal.timeout(45000) }, opt));
  if (!r.ok) throw new Error("the address answered " + r.status);
  return r;
};
const text = async (u, o) => (await get(u, o)).text();
const must = (ok, why) => { if (!ok) throw new Error(why); };
const json = s => { try { return JSON.parse(s); } catch (e) { throw new Error("the script did not answer properly"); } };
const jsonp = s => { const m = s.match(/^\s*cb\(([\s\S]*)\);?\s*$/); must(m, "the script did not answer properly"); return json(m[1]); };
const address = async (page, name) => {
  const m = (await text(SITE + page)).match(new RegExp("\\b" + name + '\\s*=\\s*"(https://script\\.google\\.com/[^"]+)"'));
  must(m, "no script address on the page"); return m[1];
};

const checks = [
  ["Artists Corner sign-up form: can save to the Sheet, save files and send email", async () => {
    const h = json(await text(await address("/artists/join/", "SCRIPT_URL") + "?action=health"));
    must(h.ok && h.sheet && h.drive && h.mail, "not working: " + (["sheet", "drive", "mail"].filter(k => !h[k]).join(", ") || h.error || "unknown"));
  }],
  ["Artists Corner sign-up form: accepts and checks what is sent", async () => {
    /* a sign-up with a broken photo: it must be read and refused, so nothing is stored */
    const a = json(await text(await address("/artists/join/", "SCRIPT_URL"), { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ band: "Site check", city: "Goa", genres: ["Rock"], contact: "Site check", phone: "+919876543210", email: "check@example.com", consent: true, photo: "data:image/jpeg;base64,aGVsbG8=", videos: [] }) }));
    must(a.ok === false && a.field === "photo", "unexpected answer: " + (a.error || "none"));
  }],
  ["Artists Corner list", async () => {
    const a = json(await text(await address("/artists/", "SCRIPT_URL") + "?action=list"));
    must(a.ok && a.artists && a.artists.length, "no artists in the list");
  }],
  ["Ticket bookings: event, price and booking switch", async () => {
    const c = jsonp(await text(await address("/gig-bookings/", "SCRIPT_URL") + "?action=config&callback=cb")), e = c.event || {};
    must(c.ok && c.rzpKeyId && e.name, "the event did not load");
    must(e.status !== "OPEN" || (e.canBook && e.price > 0), "bookings are OPEN in the Sheet but the page can't take one");
    const day = Date.parse(String(e.date || "").replace(/^\w+\s+/, "") + " 23:59:59 GMT+0530");
    must(e.status !== "OPEN" || !(day < Date.now()), "bookings are still OPEN for a gig that is over: " + e.name);
    must(((await get(SITE + "/gig-bookings/current-event-poster.jpg?v=" + e.posterVersion)).headers.get("content-type") || "").startsWith("image/"), "the poster does not open");
  }],
  ["Deadhead Wall", async () => {
    must(jsonp(await text(await address("/grateful-dead/", "WALL_URL") + "?action=list&callback=cb")).ok, "the wall did not load");
  }],
  ["Table numbers for the gate scanner", async () => {
    const t = jsonp(await text(await address("/scan/", "TABLES_URL") + "?action=tables&callback=cb&pin=0&ev=check"));
    must(t.denied === true, "unexpected answer (a wrong PIN must be refused)");
  }],
  ["Gig list", async () => {
    const box = { window: {} }; vm.createContext(box); vm.runInContext(await text(SITE + "/gigs.js"), box);
    must((box.window.MAP_GIGS || []).length, "gigs.js is empty");
  }],
  ["Every page opens", async () => {
    const urls = [...(await text(SITE + "/sitemap.xml")).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].replace(/^https:\/\/movingartsprogram\.com/, SITE));
    must(urls.length > 5, "the sitemap is empty");
    const bad = [];
    for (const u of urls.concat(["/artists/join/", "/scan/", "/llms.txt", "/robots.txt"].map(p => SITE + p))) {
      try { const s = await text(u); if (/\/$/.test(u) && !/<\/html>\s*$/i.test(s)) bad.push(u + " (cut off)"); } catch (e) { bad.push(u + " (" + e.message + ")"); }
    }
    must(!bad.length, bad.join(", "));
  }]
];

(async () => {
  const res = await Promise.all(checks.map(async ([name, fn]) => {
    let why;
    for (let i = 0; i < TRIES; i++) {             // Google hiccups for a moment now and then: only a lasting fault counts
      if (i) await wait(PAUSE * i);
      try { await fn(); return { name, ok: true }; } catch (e) { why = e.name === "TimeoutError" ? "no answer within 45 seconds" : String(e.message || e); }
    }
    return { name, ok: false, why };
  }));
  const bad = res.filter(r => !r.ok);
  const md = (bad.length ? bad.length + " of " + res.length + " checks failed:" : "All " + res.length + " checks passed:") + "\n\n" +
    res.map(r => (r.ok ? "- ✅ " : "- ❌ ") + r.name + (r.ok ? "" : ": **" + r.why.replace(/https:\/\/script\.google\.com\S+/g, "the script").slice(0, 400) + "**")).join("\n") + "\n";
  fs.writeFileSync(path.join(process.cwd(), "site-check.md"), md);
  console.log(md);
  process.exit(bad.length ? 1 : 0);
})();
