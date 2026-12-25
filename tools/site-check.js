/* Daily health check of the LIVE site. It uses what a visitor uses: the live pages and the
   script addresses written in them. Nothing is saved, booked or emailed.
   With Playwright installed it also opens every page in an Android-type (Chrome) and an iPhone-type
   (Safari engine) browser, and fills in and sends the artist sign-up form. That one sign-up is caught
   on its way out and answered here, so it never reaches the Sheet.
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
  ["The Goa Sound upload form: can save to the Sheet, save files and send email", async () => {
    const h = json(await text(await address("/the-goa-sound/", "SCRIPT_URL")));
    must(h.ok && h.sheet && h.drive && h.mail, "not working: " + (["sheet", "drive", "mail"].filter(k => !h[k]).join(", ") || "unknown"));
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
  }],
  ["Pages work on a phone (opened in a real browser)", async () => {
    let chromium; try { ({ chromium } = require("playwright")); } catch (e) { throw new Error("the test browser is missing"); }
    const b = await chromium.launch(), bad = [];
    /* page, what must be visible, and optionally a tap and what it must show */
    const look = [
      ["/", "#waPlaylist > li"], ["/gigs/", "#gigList article"], ["/past-gigs/", "#past .tile", "#past .tile", "#box #dName"], ["/private-gigs/", 'a[href*="wa.me"]'],
      ["/artists/", "#grid .tile:not(.sk)"], ["/rock-revival/", 'a[href*="/gig-bookings/"]'], ["/grateful-dead/", "#wallForm"],
      ["/the-feni-trail/", 'a[href*="wa.me"]'], ["/elvis-lobo/", "text=/SEND A BOOKING ENQUIRY/i", "text=/SEND A BOOKING ENQUIRY/i", "#enqForm"],
      ["/gig-bookings/", "text=/BOOK & PAY SECURELY/i", "text=/BOOK & PAY SECURELY/i", "text=/Please enter your name/i"],
      ["/artists/join/", "#f", '#f button[type="submit"]', '#f [aria-invalid="true"]']
    ];
    try {
      await Promise.all(look.map(async ([p, sel, tap, then]) => {
        const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
        try {
          await c.route(/google-analytics|googletagmanager|doubleclick|facebook\.net/, r => r.abort());   // keeps the visitor numbers clean
          const g = await c.newPage(), err = []; g.setDefaultTimeout(40000);
          g.on("pageerror", e => err.push(e.message));
          await g.goto(SITE + p, { waitUntil: "load" });
          await g.locator(sel).first().waitFor({ state: "attached" });
          if (tap) { await g.waitForTimeout(3000); await g.locator(tap).first().click(); await g.locator(then).first().waitFor({ state: "visible" }); }   // empty forms: nothing is sent
          await g.waitForTimeout(1500);
          if (await g.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) err.push("wider than the screen");
          if (err.length) bad.push(p + " (" + err[0].slice(0, 120) + ")");
        } catch (e) { bad.push(p + " (" + String(e.message).split("\n")[0].slice(0, 120) + ")"); }
        await c.close();
      }));
    } finally { await b.close(); }
    must(!bad.length, bad.join(", "));
  }]
];

/* ---------- the same visit in real browsers ---------- */
let pw = null; try { pw = require("playwright"); } catch (e) {}
const PAGES = ["/", "/gig-bookings/", "/gigs/", "/past-gigs/", "/private-gigs/", "/artists/", "/artists/join/", "/rock-revival/", "/grateful-dead/", "/the-feni-trail/", "/the-feni-trail/1/", "/the-feni-trail/2/", "/elvis-lobo/", "/the-goa-sound/", "/policies/", "/scan/"];
async function visit(kind, device, fn) {
  const b = await pw[kind].launch();
  try {
    const c = await b.newContext(pw.devices[device]);
    await c.route(/google-analytics|googletagmanager|doubleclick|googleadservices/, x => x.abort());   // keeps the visitor numbers clean
    return await fn(c);
  } finally { await b.close(); }
}
const looks = (kind, device) => () => visit(kind, device, async c => {
  const bad = [];
  for (const p of PAGES) {
    const g = await c.newPage(), errs = [];
    g.on("pageerror", e => errs.push(String(e.message).slice(0, 90)));
    try {
      await g.goto(SITE + p, { waitUntil: "load", timeout: 45000 }); await g.waitForTimeout(2500);
      const o = await g.evaluate(() => ({
        over: document.documentElement.scrollWidth - document.documentElement.clientWidth, text: document.body.innerText.trim().length,
        pics: [...document.images].filter(i => i.src && i.src.startsWith(location.origin) && i.complete && !i.naturalWidth && i.getBoundingClientRect().height > 2).map(i => i.src) }));
      if (errs.length) bad.push(p + " script error: " + errs[0]);
      if (o.over > 1) bad.push(p + " slides sideways");
      if (o.text < 40) bad.push(p + " is empty");
      if (o.pics.length) bad.push(p + " picture missing: " + o.pics[0]);
      if (p === "/artists/" && !(await g.locator("#grid a, #grid button").count())) bad.push(p + " shows no artists");
      if (p === "/gig-bookings/" && !(await g.locator("form button, button").filter({ hasText: /book/i }).count())) bad.push(p + " has no booking button");
    } catch (e) { bad.push(p + " " + String(e.message).split("\n")[0].slice(0, 90)); }
    await g.close();
  }
  must(!bad.length, bad.join("; "));
});
const form = (kind, device) => () => visit(kind, device, async c => {
  const g = await c.newPage(), sent = [], errs = [];
  g.on("pageerror", e => errs.push(e.message));
  await g.route(u => /script\.google\.com/.test(u.href), async x => {
    if (x.request().method() !== "POST") return x.continue();
    sent.push(x.request().postData() || "");
    await x.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify({ ok: true, ref: "sitechek", mailed: true }) });
  });
  await g.goto(SITE + "/artists/join/", { waitUntil: "load", timeout: 45000 }); await g.waitForTimeout(1500);
  const F = (n, v) => g.fill("[name=" + n + "]", v), tick = n => g.locator("input[name=" + n + "]").first().check({ force: true });
  await F("band", "Site check"); await F("pitch", "Nightly test"); await g.selectOption("[name=country]", "DE"); await F("city", "Berlin");
  await tick("genre"); await tick("act"); await tick("rep");
  await F("contact", "Site check"); await F("phone", "0151 23456789"); await F("email", "check@example.com");
  const pic = await g.evaluate(() => {
    const k = document.createElement("canvas"); k.width = 1200; k.height = 800;
    const t = k.getContext("2d"); t.fillStyle = "#264"; t.fillRect(0, 0, 1200, 800); t.fillStyle = "#fc3"; t.fillRect(300, 200, 500, 300);
    return k.toDataURL("image/jpeg", .9).split(",")[1];
  });
  await g.setInputFiles("[name=photo]", { name: "check.jpg", mimeType: "image/jpeg", buffer: Buffer.from(pic, "base64") });
  await g.locator("[name=consent]").check({ force: true }); await g.waitForTimeout(1500);
  await g.locator("#go").click();
  await g.waitForFunction(() => !document.querySelector("#done").hidden || !document.querySelector("#err").hidden, null, { timeout: 30000 });
  must(!(await g.locator("#done").evaluate(e => e.hidden)), "the form refused a good sign-up: " + (await g.locator("#err").innerText()).slice(0, 160));
  must(sent.length === 1, "the sign-up was sent " + sent.length + " times");
  const d = json(sent[0]);
  must(d.band === "Site check" && /^\+49/.test(d.phone) && /^data:image\/jpeg/.test(d.photo || ""), "the sign-up left the page incomplete");
  must(!errs.length, "script error: " + errs[0]);
});
if (pw) for (const [k, d, n] of [["chromium", "Pixel 7", "Android phone"], ["webkit", "iPhone 14", "iPhone"]]) {
  if (process.env.ONLY && process.env.ONLY !== k) continue;
  checks.push(["Every page looks right on an " + n, looks(k, d)], ["Artist sign-up form filled in and sent on an " + n, form(k, d)]);
}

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
