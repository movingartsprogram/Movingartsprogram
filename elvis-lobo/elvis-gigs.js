/* ══════════════════════════════════════════════════════════════════════
   ELVIS LOBO: UPCOMING MAP GIGS
   Picks Elvis's gigs out of /gigs.js (the one gig list for the site) and
   builds the "Upcoming MAP gigs" list and its event data for Google.

   Used in two places, so they always match:
     • the Elvis page itself, live in the browser (past gigs drop off at once)
     • tools/site-refresh.js, which writes a plain-HTML copy into
       /elvis-lobo/index.html for search engines and AI assistants
       that don't run JavaScript (every push to main, and nightly)

   Nothing to edit here: add or change gigs in /gigs.js. A gig shows here
   when "Elvis Lobo" is in its lineup (or its "who" line).
   ══════════════════════════════════════════════════════════════════════ */
(function (w) {
  "use strict";
  var SITE = "https://movingartsprogram.com";
  var ELVIS = SITE + "/#elvis-lobo";

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function clock(t) {
    if (!t) return "";
    var h = +t.slice(0, 2), m = t.slice(3);
    return (h % 12 || 12) + (m !== "00" ? ":" + m : "") + (h < 12 ? " AM" : " PM");
  }
  function isElvis(g) {
    return /elvis lobo/i.test((g.who || "") + " " + (g.lineup || []).map(function (m) { return m.name; }).join(" "));
  }

  w.MAP_ELVIS_GIGS = function () {
    var up = typeof w.MAP_GIGS_UPCOMING === "function" ? w.MAP_GIGS_UPCOMING() : [];
    return up.filter(isElvis);
  };

  /* The list as HTML: one row per gig, date block on the left. */
  w.MAP_ELVIS_GIGS_HTML = function (gigs) {
    return gigs.map(function (g) {
      var d = g.day.split(" ");                    // "WED 23 DEC"
      var with_ = (g.lineup || []).map(function (m) { return m.name; })
        .filter(function (n) { return n && !/elvis lobo/i.test(n) && n !== g.name; });
      var ticket = g.tickets === "free" ? "FREE ENTRY" : g.tickets === "invite" ? "BY INVITATION"
                 : g.tickets === "online" ? "TICKETS ONLINE" : "TICKETS AT THE GATE";
      var href = g.tickets === "online" ? "/gig-bookings/" : "/gigs/#" + g.id;
      return '<li class="eg"><a class="eg-a" href="' + esc(href) + '" data-ev="elvis_gig_click">' +
        '<span class="eg-date" aria-hidden="true"><span>' + esc(d[0]) + '</span><b>' + esc(d[1]) + '</b><span>' + esc(d[2]) + '</span></span>' +
        '<span class="eg-body"><span class="eg-name">' + esc(g.name) + '</span>' +
        '<span class="eg-when"><time datetime="' + esc(g.date + (g.time ? "T" + g.time + "+05:30" : "")) + '">' +
          esc(g.day.charAt(0) + g.day.slice(1, 3).toLowerCase() + " " + d[1] + " " + d[2].charAt(0) + d[2].slice(1).toLowerCase()) +
          (g.time ? ", " + esc(clock(g.time)) : "") + '</time> · ' + esc(g.venue) + (g.area ? ", " + esc(g.area) : "") + '</span>' +
        (with_.length ? '<span class="eg-with">with ' + esc(with_.join(", ")) + '</span>' : "") +
        '</span><span class="eg-tag">' + ticket + ' &rsaquo;</span></a></li>';
    }).join("\n");
  };

  /* Event data for Google, in the same shape as /gigs/, with Elvis linked to his profile. */
  w.MAP_ELVIS_GIGS_LD = function (gigs) {
    return {
      "@context": "https://schema.org",
      "@graph": !gigs.length ? [] : [{
        "@type": "ItemList",
        "name": "Upcoming Moving Arts Program gigs with Elvis Lobo",
        "itemListElement": gigs.map(function (g, k) {
          var ev = {
            "@type": g.type || "MusicEvent",
            "@id": SITE + "/gigs/#" + g.id,
            "name": g.name,
            "startDate": g.date + (g.time ? "T" + g.time + ":00+05:30" : ""),
            "eventStatus": "https://schema.org/EventScheduled",
            "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
            "description": g.blurb || g.name,
            "image": (g.images || []).map(function (s) { return SITE + s.replace(/\?.*$/, ""); }),
            "url": SITE + "/gigs/#" + g.id,
            "location": { "@type": "Place", "name": g.venue,
              "address": { "@type": "PostalAddress", "addressLocality": g.area || undefined, "addressRegion": "Goa", "addressCountry": "IN" } },
            "performer": (g.lineup || []).map(function (m) {
              return /elvis lobo/i.test(m.name) ? { "@type": "Person", "@id": ELVIS, "name": "Elvis Lobo" }
                                                : { "@type": "PerformingGroup", "name": m.name };
            }),
            "organizer": { "@type": "Organization", "name": "Moving Arts Program", "url": SITE + "/" },
            "isAccessibleForFree": g.tickets === "free"
          };
          if (g.end && g.time) ev.endDate = g.date + "T" + g.end + ":00+05:30";
          if (g.endDay) ev.endDate = g.endDay;
          if (g.tickets === "free") ev.offers = { "@type": "Offer", "url": SITE + "/gigs/#" + g.id, "availability": "https://schema.org/InStock", "price": 0, "priceCurrency": "INR", "validFrom": g.date + "T00:00:00+05:30" };
          if (g.lowPrice) ev.offers = { "@type": "AggregateOffer", "url": g.tickets === "online" ? SITE + "/gig-bookings/" : SITE + "/gigs/#" + g.id, "availability": "https://schema.org/InStock", "priceCurrency": "INR", "lowPrice": g.lowPrice, "highPrice": g.highPrice || g.lowPrice, "validFrom": (g.onSale || g.date) + "T00:00:00+05:30" };
          if (g.adults) ev.typicalAgeRange = "18-";
          return { "@type": "ListItem", "position": k + 1, "item": ev };
        })
      }]
    };
  };
})(typeof window !== "undefined" ? window : this);
