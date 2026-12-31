/* The ticket picture: one poster-style image per person, with the guest's name on top and their QR.
   NEW GIG: make the artwork (1080x1920, same boxes) and add a line to ART. A gig without a line
   keeps the plain QR card. Nothing here talks to the Sheet or changes a ticket. */
(function(){
  var ART = [
    {gig: /ROCK REVIVAL/i, date: /16 Jan 2027/i, img: "/gig-bookings/ticket-rock-revival-5.jpg"}
  ];
  var CREAM = "#ffe282", FONT = "MapAnton, Georgia, 'Noto Serif', 'DejaVu Serif', serif";
  var BOX = {name: {x: 100, y: 613, w: 880, h: 96}, qr: {x: 78, y: 717, w: 924, h: 850}, strip: 1567};   /* where the artwork leaves room */
  var loaded = {}, fontReady = null;

  function artFor(ev){
    for(var i = 0; i < ART.length; i++){
      if(ev && ART[i].gig.test(ev.name || "") && ART[i].date.test(ev.date || "")) return ART[i];
    }
    return null;
  }
  function getImg(src){
    if(!loaded[src]) loaded[src] = new Promise(function(ok, no){
      var im = new Image();
      im.onload = function(){ ok(im); };
      im.onerror = function(){ delete loaded[src]; no(new Error("art")); };
      im.src = src;
    });
    return loaded[src];
  }
  function getFont(){
    if(!fontReady) fontReady = (window.FontFace ? new FontFace("MapAnton", "url(/fonts/anton-latin.woff2)").load()
      .then(function(f){ document.fonts.add(f); }) : Promise.resolve()).catch(function(){});
    return fontReady;
  }
  /* Text centred in a box by its real ink, shrunk until it fits. Returns the size used. */
  function fit(c, text, x, y, w, h, size, colour){
    var m;
    c.textAlign = "left"; c.textBaseline = "alphabetic"; c.fillStyle = colour;
    for(; size > 12; size -= 2){
      c.font = size + "px " + FONT;
      m = c.measureText(text);
      if(m.width <= w && m.actualBoundingBoxAscent + m.actualBoundingBoxDescent <= h) break;
    }
    c.fillText(text, x + (w - m.width) / 2, y + (h + m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    return size;
  }
  /* Anton has no π, and phones swap in a small thin one. So draw our own, as tall as the capitals. */
  function drawPi(c, x, base, cap, colour){
    var w = cap * 0.92, t = cap * 0.2;
    c.fillStyle = colour;
    c.beginPath();
    c.moveTo(x, base - cap * 0.62); c.quadraticCurveTo(x + w * 0.04, base - cap, x + w * 0.3, base - cap);
    c.lineTo(x + w, base - cap); c.lineTo(x + w, base - cap + t); c.lineTo(x + w * 0.8, base - cap + t);
    c.lineTo(x + w * 0.8, base - cap * 0.3); c.quadraticCurveTo(x + w * 0.8, base - cap * 0.16, x + w, base - cap * 0.2);
    c.lineTo(x + w, base - cap * 0.02); c.quadraticCurveTo(x + w * 0.58, base + cap * 0.08, x + w * 0.58, base - cap * 0.24);
    c.lineTo(x + w * 0.58, base - cap + t); c.lineTo(x + w * 0.42, base - cap + t);
    c.lineTo(x + w * 0.36, base); c.lineTo(x + w * 0.13, base); c.lineTo(x + w * 0.21, base - cap + t);
    c.quadraticCurveTo(x + w * 0.12, base - cap + t, x + w * 0.1, base - cap * 0.62);
    c.closePath(); c.fill();
  }
  function fitPi(c, text, x, y, w, h, size, colour){
    var parts = text.split("\u03C0"), cap, total, i;
    c.textAlign = "left"; c.textBaseline = "alphabetic";
    for(; size > 12; size -= 2){
      c.font = size + "px " + FONT;
      cap = c.measureText("H").actualBoundingBoxAscent; total = (parts.length - 1) * cap * 0.92;
      for(i = 0; i < parts.length; i++) total += c.measureText(parts[i]).width;
      if(total <= w) break;
    }
    var at = x + (w - total) / 2, base = y + (h + cap) / 2;
    for(i = 0; i < parts.length; i++){
      c.fillStyle = colour; c.fillText(parts[i], at, base); at += c.measureText(parts[i]).width;
      if(i < parts.length - 1){ drawPi(c, at, base, cap, colour); at += cap * 0.92; }
    }
  }
  /* A long name goes on two lines instead of getting tiny. */
  function drawName(c, name){
    var x = BOX.name.x, y = BOX.name.y, w = BOX.name.w, h = BOX.name.h, words = name.split(" "), best = null;
    if(name.indexOf("\u03C0") >= 0){ fitPi(c, name, x, y, w, h, 84, CREAM); return; }
    c.font = "88px " + FONT;
    if(words.length > 1 && c.measureText(name).width > w * 1.5){
      for(var i = 1; i < words.length; i++){
        var a = words.slice(0, i).join(" "), b = words.slice(i).join(" ");
        var l = Math.max(c.measureText(a).width, c.measureText(b).width);
        if(!best || l < best.l) best = {l: l, a: a, b: b};
      }
      c.font = "48px " + FONT;
      var s = Math.min(44, Math.floor(48 * w / Math.max(c.measureText(best.a).width, c.measureText(best.b).width)));
      fit(c, best.a, x, y, w, 46, s, CREAM); fit(c, best.b, x, y + 50, w, 46, s, CREAM);
      return;
    }
    fit(c, name, x, y, w, h, 84, CREAM);
  }
  /* The QR is the hero: as big as the white box allows, with a full 4-square white margin for fast scanning. */
  function drawQrInto(c, text, b){
    var hold = document.createElement("div");
    var q = new QRCode(hold, {text: text, width: 64, height: 64, correctLevel: QRCode.CorrectLevel.M})._oQRCode;
    var n = q.getModuleCount(), cell = Math.floor(Math.min(b.w, b.h) / (n + 7.4)), x = b.x + Math.floor((b.w - cell * n) / 2), y = b.y + Math.floor((b.h - cell * n) / 2);
    c.fillStyle = "#fff"; c.fillRect(b.x, b.y, b.w, b.h);
    c.fillStyle = "#000";
    for(var r = 0; r < n; r++) for(var k = 0; k < n; k++) if(q.isDark(r, k)) c.fillRect(x + k * cell, y + r * cell, cell, cell);
  }
  /* tk: {t, no, of, name}. label: the words left of the number (default "ADMITS ONE"). */
  function make(ev, tk, link, label){
    var art = artFor(ev);
    if(!art || !window.Promise || typeof QRCode === "undefined") return Promise.reject(new Error("no art"));
    return Promise.all([getImg(art.img), getFont()]).then(function(r){
      var cv = document.createElement("canvas"); cv.width = 1080; cv.height = 1920;
      var c = cv.getContext("2d");
      c.drawImage(r[0], 0, 0, 1080, 1920);
      drawName(c, String(tk.name || "GUEST").replace(/\s+/g, " ").trim().toUpperCase().replace(/\u03A0/g, "\u03C0"));
      drawQrInto(c, link, BOX.qr);
      fit(c, label || "ADMITS ONE", 98, BOX.strip, 270, 76, 44, CREAM);
      fit(c, tk.no + " OF " + tk.of, 390, BOX.strip, 300, 76, 62, "#fff");
      fit(c, tk.t, 712, BOX.strip, 270, 76, 44, CREAM);
      return cv;
    });
  }
  window.MAP_TICKET_ART = {has: function(ev){ return !!artFor(ev); }, make: make};
})();
