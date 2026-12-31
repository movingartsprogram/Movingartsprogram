/* ══════════════════════════════════════════════════════════════════════
   MAP GIGS — the ONE list of upcoming gigs for the whole website.

   Change a gig here and it updates, by itself:
     • the billboard in the home page LCD            (/)
     • "Other gigs coming up" on the booking page    (/gig-bookings/)
     • the Live Music in Goa page                    (/gigs/)
       which also tells Google about each gig (MusicEvent data).

   A gig disappears everywhere the day after its date (India time), so
   nothing needs removing after a gig. Keep the list in date order.

   Fields
     id        short-name-with-dashes, unique (used in links: /gigs/#id)
     name      gig title
     date      "YYYY-MM-DD" (India date)
     time      "HH:MM" 24h start time, or "" if not announced
     end       optional "HH:MM" 24h end time (same night), for Google
     venue     venue name;  area: town/village if known, else ""
     who       short line-up for the billboard (keep it under ~20 letters)
     lineup    [{name, role}] full line-up
     blurb     one or two sentences about the night
     adults    true if 18+ only
     tickets   "online" (booked on /gig-bookings/), "gate" (pay at the gate)
               or "invite" (by invitation only, e.g. The Feni Trail: no price shown)
               or "free" (free entry, no ticket needed: shows "FREE ENTRY" everywhere)
     type      optional Google event type, default "MusicEvent" (use "Event" for non-gigs)
     price     optional text, e.g. "₹499 early bird · ₹799 · ₹1000 at the gate"
     lowPrice, highPrice   numbers in ₹, for Google (online and gate gigs)
     onSale    optional "YYYY-MM-DD" tickets went on sale (free gigs: the day it was announced), for Google
               (gate and free gigs default to the gig date)
     star      true for the headline gig (glow + "GIG OF THE YEAR")
     images    1 or 2 pictures in /gigs/img/, 240×300 (4:5), about 15–25 KB each.
               Two pictures take turns. (They show small, so bigger files only slow phones.)
               Name a new picture for Google Images: gig, artist, venue, area, goa, date,
               e.g. "atmasphere-elvis-lobo-dgazebo-benaulim-goa-2026-12-23.jpg".
     info      optional link to a gig info / FAQ page
     infoLabel optional button text for that link (default "GIG INFO & FAQ")
     board     optional short place for the home billboard (default: venue)
   ══════════════════════════════════════════════════════════════════════ */
window.MAP_GIGS = [
  {
    id: "six-string-seance",
    name: "Six String Séance",
    date: "2026-10-29", time: "",
    venue: "Saltamontes", area: "Anjuna",
    who: "Elvis Lobo & Bobby",
    lineup: [{name: "Elvis Lobo", role: "six strings"}, {name: "Bobby", role: "vinyls"}],
    blurb: "A modern-day baithak over music, vinyls, magic and stories (dirty or laundry-clean), all of us sitting in one big circle. It's Halloween eve, so expect horror: avant-garde, B-grade, a tribute to pulp horror. A pulp horror theme party.",
    adults: true,
    tickets: "gate",
    price: "₹300 at the gate",
    lowPrice: 300, highPrice: 300,
    images: ["/gigs/img/six-string-seance.jpg"]
  },
  {
    id: "roll-heads",
    name: "Roll Heads",
    date: "2026-11-01", time: "",
    venue: "Guru Bar", area: "Anjuna",
    who: "From Gangtok, Sikkim",
    lineup: [{name: "Roll Heads", role: "band from Gangtok, Sikkim"}],
    blurb: "All the way from Gangtok, Sikkim, live in Goa.",
    tickets: "gate",
    price: "₹299 at the gate",
    lowPrice: 299, highPrice: 299,
    images: ["/gigs/img/roll-heads.jpg"]
  },
  {
    id: "bikers-night",
    name: "Bikers Night 2026: Let There Be Guitar",
    date: "2026-11-27", time: "20:00", end: "23:00",
    venue: "Guru Bar", area: "Anjuna",
    who: "Elvis Lobo & Ravi Iyer",
    lineup: [{name: "Elvis Lobo", role: "guitar"}, {name: "Ravi Iyer", role: "guitar"},
             {name: "Darin", role: "bass"}, {name: "Cliffy", role: "drums"}],
    blurb: "One love. Guitar love. Bike love. The most iconic guitar jam of the year: Goa's own THE BOSS, Elvis Lobo, trades licks with Mumbai guitar icon Ravi Iyer, with Darin on bass and Cliffy on drums. Leather, chrome and six strings. Ride in. Turn it up. Let there be guitar.",
    tickets: "free",
    price: "Free entry · 8 PM to 11 PM",
    images: ["/gigs/img/bikers-night.jpg"]
  },
  {
    id: "the-feni-trail",
    name: "The Feni Trail",
    date: "2026-11-29", time: "",
    venue: "Dudhsagar Plantation", area: "South Goa", board: "Dudhsagar",
    who: "2nd edition",
    lineup: [],
    blurb: "The second edition of our invite-only farm experience at Dudhsagar Plantation, with Ouro cashew feni. A selected few. One farm.",
    tickets: "invite",
    type: "Event",
    images: ["/gigs/img/the-feni-trail.jpg"],
    info: "/the-feni-trail/", infoLabel: "ABOUT THE FENI TRAIL"
  },
  {
    id: "space-odyssey",
    name: "Space Odyssey",
    date: "2026-12-03", time: "20:00",
    venue: "Saltamontes", area: "Anjuna",
    who: "Elvis Lobo & DJs",
    lineup: [{name: "Elvis Lobo", role: "guitar"}, {name: "DJ Voyager", role: "decks"}, {name: "DJ Lorenz", role: "decks"}],
    blurb: "A space-themed party. For the first time ever, Elvis Lobo joins forces with DJ Voyager to take you beyond the stars, with DJ Lorenz on the decks. Fuelled by Ouro, premium spiced cashew feni.",
    tickets: "gate",
    price: "₹300 at the gate",
    lowPrice: 300, highPrice: 300,
    images: ["/gigs/img/space-odyssey.jpg", "/gigs/img/elvis-lobo-guitar.jpg"]
  },
  {
    id: "atmasphere",
    name: "AtmaSphere",
    date: "2026-12-23", time: "20:00",
    venue: "D'Gazebo by The Blue Lagoon", area: "Benaulim", board: "Benaulim",
    who: "Raul & Elvis Lobo",
    lineup: [{name: "Raul Sengupta", role: "electronica, drums & percussion"}, {name: "Elvis Lobo", role: "guitar"}],
    blurb: "A music and dance fusion project of artistic cultures and influences, unified in the common purpose of an internationally renowned duo: Raul Sengupta (tabla, congas, darbukka, drums and electronics) and Elvis Lobo (guitar), embracing a one-world view outside the traditional paradigms. At the all-new D'Gazebo by The Blue Lagoon, by the swimming pool, Benaulim. Curated with WHOLE LOTTA LOVE by Moving Arts Program. Powered by Ouro.",
    tickets: "free",
    price: "Free entry · 8 PM onwards",
    images: ["/gigs/img/atmasphere.jpg"]
  },
  {
    id: "rock-revival-5",
    name: "5th Rock Revival",
    date: "2027-01-16", time: "19:00", end: "23:00",
    venue: "Domingos Gazebo", area: "Varca", board: "Varca",
    who: "W. Express Highway",
    lineup: [{name: "Western Express Highway", role: "headliner"}, {name: "Gory", role: "band"}, {name: "Cream π", role: "band"}],
    blurb: "Back after being postponed in August. Three bands, one hour each, only classic rock: Western Express Highway, Gory and Cream π. Tie up your seat belts: Ooh let me get it back, let me get it back... Curated with WHOLE LOTTA LOVE by Moving Arts Program. Booking 2 or more? You get a table.",
    tickets: "online",
    price: "Early bird ₹399 (first 75, till 31 Dec) · ₹599 (1–15 Jan) · ₹800 on the day",
    lowPrice: 399, highPrice: 800, onSale: "2026-12-16",
    images: ["/gigs/img/rock-revival.jpg"],
    info: "/rock-revival/"
  },
  {
    id: "the-conversations",
    name: "The Conversations",
    date: "2027-01-28", time: "17:30",
    venue: "People's Beach Shack", area: "Benaulim", board: "Benaulim",
    who: "Elvis & Peter Tegner",
    lineup: [{name: "Elvis Lobo", role: "guitar, Goa"}, {name: "Peter Tegner", role: "guitar, Sweden"}],
    blurb: "The most iconic gig ever in Goa. Two masters, first time together: Elvis Lobo from Goa and Peter Tegner from Sweden, two guitars in conversation as the sun goes down. A sundowner at People's Beach Shack, Waadi / Trinity Beach, Benaulim.",
    tickets: "free",
    price: "Free entry · 5:30 PM onwards", onSale: "2026-12-27",
    images: ["/gigs/img/the-conversations-elvis-lobo-peter-tegner-peoples-beach-shack-benaulim-goa-2027-01-28.jpg"]
  },
  {
    id: "the-feni-trail-3",
    name: "The Feni Trail",
    date: "2027-02-06", time: "", endDay: "2027-02-07",
    venue: "Dudhsagar Plantation", area: "South Goa", board: "Dudhsagar",
    who: "3rd edition",
    lineup: [],
    blurb: "The third edition of our invite-only farm experience at Dudhsagar Plantation, with Ouro cashew feni: Saturday 6 and Sunday 7 February. A selected few. One farm.",
    tickets: "invite",
    type: "Event",
    images: ["/gigs/img/the-feni-trail.jpg"],
    info: "/the-feni-trail/", infoLabel: "ABOUT THE FENI TRAIL"
  }
];

/* ── helpers shared by the pages (no need to edit below) ── */
window.MAP_GIGS_TODAY = function(){
  try{ return new Date().toLocaleDateString("en-CA", {timeZone: "Asia/Kolkata"}); }
  catch(e){ return new Date(Date.now() + 19800000).toISOString().slice(0, 10); }
};
/* Upcoming gigs only (today included), each with .days to go and .day label like "THU 29 OCT". */
window.MAP_GIGS_UPCOMING = function(){
  var today = window.MAP_GIGS_TODAY(), out = [];
  var D = ["SUN","MON","TUE","WED","THU","FRI","SAT"], M = ["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
  (window.MAP_GIGS || []).forEach(function(g){
    if(!g || !g.date || g.date < today) return;
    var t = Date.parse(g.date + "T00:00:00Z"), dt = new Date(t);
    var copy = {}; for(var k in g) copy[k] = g[k];
    copy.days = Math.round((t - Date.parse(today + "T00:00:00Z")) / 86400000);
    copy.day = D[dt.getUTCDay()] + " " + dt.getUTCDate() + " " + M[dt.getUTCMonth()];
    copy.countdown = copy.days > 1 ? copy.days + " DAYS" : (copy.days === 1 ? "TOMORROW" : "TONIGHT!");
    out.push(copy);
  });
  out.sort(function(a, b){ return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });
  return out;
};
