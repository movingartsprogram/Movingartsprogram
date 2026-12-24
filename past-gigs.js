/* ══════════════════════════════════════════════════════════════════════
   MAP PAST GIGS: used only by the Past Gigs page (/past-gigs/).

   You normally don't touch this file. A gig in /gigs.js moves to the
   Past Gigs page BY ITSELF the day after it ends (India time).

   MAP_PAST        gigs from before /gigs.js existed, newest first.
                   Same fields as /gigs.js, without prices, plus:
                     watch      optional link to a video of the night
                     places     only for a gig at two venues: [{name, area}, …], for search engines
                     more       optional link to a page on this site; moreLabel its button text
                   Pictures: /past-gigs/img/<id>.jpg (240×300, about 20 KB) for the wall
                   and /past-gigs/img/<id>-l.jpg (larger, under 90 KB) for the details.
                   No picture? Add  noPic: true  and the page draws a small title card.
                   Never put phone numbers, prices or children's faces/ages in the pictures.

   MAP_PAST_EXTRA  optional extras for gigs that came from /gigs.js, by their id:
                     watch, more, moreLabel   as above
                     blurb      a new line about the night, in place of the "coming up" text
                     pic: true  use the /past-gigs/img/ pictures (both sizes)
                     large: true  use /past-gigs/img/<id>-l.jpg in the details only
                     name, endDay   a clearer name, or the last day of a longer event
                     hide: true   the gig was cancelled: leave it out
   ══════════════════════════════════════════════════════════════════════ */
window.MAP_PAST = [
  {id: "solos-and-sundowners", name: "Solos & Sundowners", date: "2026-12-15", time: "17:30",
   venue: "People's Beach Shack", area: "Benaulim",
   lineup: [{name: "Elvis Lobo", role: "guitar & loopers"}, {name: "Peter", role: "flute & vocals"}],
   blurb: "A sunset gig on the beach: The Boss on guitar and loops, with Peter joining on flute and vocals.",
   watch: "https://youtu.be/Yh-ktECKObs"},
  {id: "bombay-rock-xchange", name: "Bombay Rock Xchange", date: "2026-11-21", endDay: "2026-11-22", time: "",
   venue: "Saltamontes, Anjuna (Sat) and Domingos Gazebo, Varca (Sun)", area: "",
   places: [{name: "Saltamontes", area: "Anjuna"}, {name: "Domingos Gazebo", area: "Varca"}],
   lineup: [{name: "Luke Kenny", role: "vocals"}, {name: "Ravi Iyer", role: "guitar"}, {name: "Saket Rao", role: "drums"}, {name: "Tejal Varadkar", role: "bass"},
            {name: "Kamikaze", role: "opening act"}, {name: "Cream π", role: "opening act"}],
   blurb: "Bombay came to Goa for two nights of rock, one up north and one down south.",
   watch: "https://youtu.be/XKdaeZGw8KY"},
  {id: "feni-trail-1", name: "The Feni Trail: 1st edition", date: "2026-10-17", endDay: "2026-10-18", time: "",
   venue: "Dudhsagar Plantation", area: "South Goa",
   lineup: [{name: "Elvis Lobo", role: "guitar"}],
   blurb: "The first invite-only weekend on the farm, with feni, frogs and Elvis Lobo's guitar.",
   watch: "https://youtu.be/O67BPItwlZs", more: "/the-feni-trail/1/", moreLabel: "SEE THE STORY"},
  {id: "sanjay-joseph", name: "Sanjay Joseph: Unaccompanied", date: "2026-09-10", time: "20:00",
   venue: "Saltamontes", area: "Anjuna",
   lineup: [{name: "Sanjay Joseph", role: ""}],
   blurb: "A music workshop at 6, then a solo gig at 8. No band, just Sanjay Joseph."},
  {id: "all-shook-up", name: "All Shook Up: 2nd Elvis Presley Tribute Festival", date: "2026-09-02", time: "20:00",
   venue: "Silva Heritage", area: "Benaulim",
   lineup: [{name: "Elvis Lobo", role: "guitar"}, {name: "Kartik Shirpurkar", role: "vocals & guitar"}],
   blurb: "Another night for Elvis, with a quiz in the middle. House full, sold out."},
  {id: "ukulelisten", name: "Ukulelisten: Chintan Kalra in Goa", date: "2026-06-07", time: "20:00",
   venue: "Silva Heritage", area: "Benaulim",
   lineup: [{name: "Chintan Kalra", role: "ukulele"}, {name: "Shayne Ballantyne", role: "guitars"}],
   blurb: "Ukulele and guitars, up close, for a room of thirty."},
  {id: "kuru-circus", name: "Kuru Circus with Elvis Lobo", date: "2026-06-05", time: "21:00",
   venue: "Saltamontes", area: "Anjuna",
   lineup: [{name: "Ari Jayaprakash", role: ""}, {name: "Chintan Kalra", role: "bass"}, {name: "Shayne Ballantyne", role: "guitar"}, {name: "Elvis Lobo", role: "guitar"}],
   blurb: "The circus your mommy warned you about: an audio-visual night, with Elvis Lobo joining the band.",
   watch: "https://youtu.be/FfwFTIyKxK0"},
  {id: "the-classics-four-masters", name: "The Classics: Four Masters Jam", date: "2026-05-29", time: "20:30",
   venue: "Saltamontes", area: "Anjuna",
   lineup: [{name: "Elvis Lobo", role: "nylon guitar"}, {name: "Alex Yurushkin", role: "saxophone"}, {name: "Tatyana Dichenko", role: "classical keys"}, {name: "Karim Ellaboudi", role: "keys"}, {name: "Cliffy", role: "drums"}],
   blurb: "An intimate session from The Classics series, with four masters jamming and Cliffy on drums.",
   watch: "https://youtu.be/1yQ4YYLpLRA"},
  {id: "soloist-summit", name: "Unaccompanied: The Soloist Summit", date: "2026-05-02", time: "18:00",
   venue: "Saltamontes", area: "Anjuna",
   lineup: [{name: "Mirabel", role: ""}, {name: "Asifa Hawk", role: ""}, {name: "Kalyani", role: ""}, {name: "Blinston Fernandes", role: ""}, {name: "Valerie De Silva", role: ""}, {name: "Elvis Lobo", role: ""}, {name: "Sanchal Malhar", role: ""}, {name: "Anirban", role: ""}],
   blurb: "One artist on stage at a time, playing original music. A celebration of going solo.",
   watch: "https://youtu.be/TJcY80PrdlE"},
  {id: "the-classics-two-masters", name: "The Classics: Elvis Lobo & Tatyana Dichenko", date: "2026-04-17", time: "20:30",
   venue: "Saltamontes", area: "Anjuna",
   lineup: [{name: "Elvis Lobo", role: "nylon guitar"}, {name: "Tatyana Dichenko", role: "classical keys"}],
   blurb: "Two masters of music in an intimate session: nylon guitar and classical piano.",
   watch: "https://youtu.be/eyu928pd124"},
  {id: "elvis-birthday-2026", name: "Elvis Lobo Birthday Bash", date: "2026-04-12", time: "",
   venue: "Guru Bar", area: "Anjuna",
   lineup: [{name: "Elvis Lobo", role: "guitar"}, {name: "Martin", role: ""}, {name: "Tintin", role: ""}, {name: "Shayne", role: ""}, {name: "Ranjit", role: ""}, {name: "Kalyani", role: ""}, {name: "Joe Ferrao", role: ""}],
   blurb: "Friends and guitars for The Boss on his birthday.",
   watch: "https://youtu.be/tsmKt7yXSAU"},
  {id: "karim-vs-tatiana", name: "Jazz Duet: Karim vs Tatiana", date: "2026-03-20", time: "20:00",
   venue: "Saltamontes", area: "Anjuna",
   lineup: [{name: "Karim Ellaboudi", role: "keys"}, {name: "Tatyana Dichenko", role: "keys"}],
   blurb: "A duel that is really a duet: two keyboards trading jazz. There is no fight in music, only love.",
   watch: "https://youtu.be/NqMJ0q7xTHg"},
  {id: "grateful-dead-2", name: "Grateful Dead Tribute Festival: 2nd edition", date: "2026-02-14", time: "17:00",
   venue: "Guru Bar", area: "Anjuna",
   lineup: [{name: "Dirty Class", role: "Delhi"}, {name: "Space & Co.", role: "Pune"}, {name: "Elvis Lobo", role: "guitar"}],
   blurb: "A Valentine's Day for Deadheads, with two bands and Elvis Lobo sitting in.",
   watch: "https://youtu.be/o2dRvRXOrGo", more: "/grateful-dead/", moreLabel: "ABOUT THE FESTIVAL"},
  {id: "muddy-marmalade-guru-bar", name: "The Muddy Marmalade", date: "2026-02-02", time: "",
   venue: "Guru Bar", area: "Anjuna",
   lineup: [{name: "Ajay", role: "vocals & bass"}, {name: "Akshay", role: "drums"}, {name: "Peter", role: "guitar"}, {name: "Soham", role: "keys"}],
   blurb: "A Monday night of grooves: the Delhi band kicked off February at Guru Bar.",
   noPic: true,
   watch: "https://www.instagram.com/reel/DUQw_SFgIci/"},
  {id: "rock-revival-4", name: "4th Rock Revival: Let There Be Rock", date: "2026-01-30", time: "19:00",
   venue: "Tiki Bab, Benaulim Beach", area: "Benaulim",
   lineup: [{name: "The Muddy Marmalade", role: "Delhi"}, {name: "Bleed The Freak", role: "Goa"}],
   blurb: "Two bands, Goa and Delhi: grunge, classic rock and hard rock by the sea.",
   watch: "https://youtu.be/5zVbsD7idto"},
  {id: "moves-and-grooves", name: "Moves & Grooves: Kathak meets Jazz", date: "2026-01-26", time: "20:00",
   venue: "Silva Heritage", area: "Benaulim",
   lineup: [{name: "Labonee Mohanta", role: "Kathak"}, {name: "Karim Ellaboudi", role: "keys"}, {name: "Mayank Bedekar", role: "tabla"}],
   blurb: "Kathak, tabla and jazz keys on one stage, on Republic Day.",
   watch: "https://youtu.be/d2DJCn9TzXE"},
  {id: "onda-latina", name: "Onda Latina", date: "2025-11-30", time: "20:00",
   venue: "Silva Heritage", area: "Benaulim",
   lineup: [{name: "Karim", role: "keys"}, {name: "Raul Sengupta", role: "drums"}, {name: "Alfonso Romeo", role: "bass"}],
   blurb: "Latin rhythm meets the soul of jazz.",
   watch: "https://youtu.be/jpVhJgOQQUA"},
  {id: "raga-to-rush", name: "Ravi Iyer Fusion Quartet: Raga to Rush", date: "2025-11-02", time: "17:30",
   venue: "Your Story Beach Shack", area: "Benaulim",
   lineup: [{name: "Ravi Iyer", role: "guitar"}, {name: "Krishnan Narayanan", role: "mridangam"}, {name: "Rupak Dhamankar", role: "tabla"}, {name: "Madhur Padwal", role: "bass"}],
   blurb: "Fusion on a lazy Sunday by the beach.",
   watch: "https://youtu.be/UvW1fiVfXSU"},
  {id: "this-is-jazz", name: "This Is Jazz!", date: "2025-10-19", time: "20:00",
   venue: "Silva Heritage", area: "Benaulim",
   lineup: [{name: "Elvis Lobo", role: "guitar"}, {name: "Darin D'gama", role: "bass"}, {name: "Raul Sengupta", role: "drums"}, {name: "Victor Nestov", role: "trumpet"}],
   blurb: "Four masters together: pure, up-tempo modern jazz, no frills.",
   watch: "https://youtu.be/F2bAsne_GqI"},
  {id: "let-there-be-rock-2", name: "Rock Revival: Let There Be Rock 2", date: "2025-10-17", time: "19:00",
   venue: "Your Story Beach Shack", area: "Benaulim",
   lineup: [{name: "Bleed The Freak", role: ""}, {name: "Rough Liips", role: ""}, {name: "R.A.M", role: ""}],
   blurb: "Three bands, eleven musicians, reviving rock on the beach.",
   watch: "https://www.instagram.com/reel/DP6mkYbiA_i/"},
  {id: "this-is-blues", name: "This Is Blues", date: "2025-09-21", time: "20:00",
   venue: "Silva Heritage", area: "Benaulim",
   lineup: [{name: "Herman Abreo", role: "guitar"}, {name: "Elvis Lobo", role: "guitar"}],
   blurb: "Herman Abreo and Elvis Lobo together for one night of blues.",
   watch: "https://www.instagram.com/reel/DO4xzFIEn85/"},
  {id: "let-there-be-rock-1", name: "Rock Revival: Let There Be Rock 1", date: "2025-08-31", time: "19:30",
   venue: "Your Story Beach Shack", area: "Benaulim",
   lineup: [{name: "The Muddy Marmalade", role: "Delhi"}, {name: "Scene 6", role: "Goa"}, {name: "Roar Engine", role: "opening act"}],
   blurb: "Where the Rock Revival programme began: three bands on the beach, and Elvis Lobo joining in.",
   watch: "https://www.instagram.com/reel/DOHCdhCEl2h/"},
  {id: "synesthesia", name: "Synesthesia: Strings with Strokes", date: "2025-08-17", time: "20:00",
   venue: "Silva Heritage", area: "Benaulim",
   lineup: [{name: "Elvis Lobo", role: "guitar"}, {name: "Alyse Pascoe", role: "live painting"}],
   blurb: "A duet of strings and strokes: Elvis Lobo built the soundscape while Alyse Pascoe painted it live on canvas.",
   watch: "https://www.instagram.com/reel/DNfQrQgpvKG/"},
  {id: "riff-apocalypse", name: "Riff Apocalypse", date: "2025-08-16", time: "18:00",
   venue: "Velonia's Wheels", area: "Benaulim",
   lineup: [{name: "Thunders Cave", role: "Meghalaya"}, {name: "Pralay", role: "Mumbai"}, {name: "Kodop", role: "Goa"}],
   blurb: "A night of heavy riffs, all the way from Meghalaya, Mumbai and Goa, with an Ozzy tribute by Kodop.",
   watch: "https://youtu.be/yv6mGMa7d90"},
  {id: "indo-jazz-junction", name: "Indo Jazz Junction", date: "2025-07-02", time: "20:00",
   venue: "Silva Heritage", area: "Benaulim",
   lineup: [{name: "Elvis Lobo", role: "guitar"}, {name: "Sourabh Goho", role: "tabla"}, {name: "Shouvik Mukherjee", role: "sitar"}, {name: "Labonee Mohanta", role: "Kathak"}],
   blurb: "Guitar, tabla, sitar and Kathak together on one stage.",
   watch: "https://www.instagram.com/reel/DLo2S-sJZVR/"},
  {id: "unapologetical", name: "Unapologetical", date: "2025-06-21", time: "20:00",
   venue: "Take 5", area: "Candolim",
   lineup: [{name: "Shayne Ballantyne", role: "guitar"}, {name: "Mitch Lobo", role: "vocals & guitar"}],
   blurb: "Classic rock and blues, two guitars, no apologies."},
  {id: "the-classics-joanne", name: "The Classics: Joanne Fernandes x Elvis Lobo", date: "2025-05-25", time: "20:00",
   venue: "Silva Heritage", area: "Benaulim",
   lineup: [{name: "Joanne Fernandes", role: "vocals"}, {name: "Elvis Lobo", role: "guitar"}],
   blurb: "Konkani and English pop, soul and blues, in one limited edition gig.",
   watch: "https://www.instagram.com/reel/DKFSbtboMPC/"},
  {id: "grateful-dead-1", name: "Grateful Dead Tribute Festival: 1st edition", date: "2025-04-20", time: "",
   venue: "Guru Bar", area: "Anjuna",
   lineup: [],
   blurb: "Where the long strange trip began: MAP's first Grateful Dead tribute festival.",
   more: "/grateful-dead/", moreLabel: "ABOUT THE FESTIVAL"},
  {id: "oh-funk-it", name: "Oh Funk It!", date: "2025-03-08", time: "20:00",
   venue: "Take 5", area: "Candolim",
   lineup: [{name: "Elvis Lobo", role: ""}, {name: "Satya", role: ""}, {name: "Joe", role: ""}, {name: "Sagar", role: ""}, {name: "Graeme Hamilton", role: ""}],
   blurb: "Five players and one plan: funk it."},
  {id: "elvis-graeme-cinnamon", name: "It's Hot: Elvis Lobo + Graeme Hamilton", date: "2025-02-23", time: "20:00",
   venue: "Cinnamon", area: "Benaulim",
   lineup: [{name: "Elvis Lobo", role: "guitar"}, {name: "Graeme Hamilton", role: "trumpet & vocals"}],
   blurb: "The Boss on guitar, Graeme Hamilton on trumpet and vocals. 8 PM sharp."},
  {id: "elvis-lobo-live-domnick", name: "Elvis Lobo Live", date: "2025-02-22", time: "20:00",
   venue: "Domnick Shack", area: "Benaulim",
   lineup: [{name: "Elvis Lobo", role: ""}, {name: "Joe Ferrao", role: ""}, {name: "Graeme Hamilton", role: ""}],
   blurb: "Funk, reggae and a lot of spicy stuff at the shack."},
  {id: "graeme-and-satya", name: "Reggae & Funk: Graeme Hamilton + Satya", date: "2025-02-15", time: "20:00",
   venue: "Domnick Shack", area: "Benaulim",
   lineup: [{name: "Graeme Hamilton", role: "trumpet & vocals"}, {name: "Satya", role: "guitar"}],
   blurb: "Reggae on one side, funk on the other, a trumpet and a guitar in between."},
  {id: "spirit-of-reggae", name: "Spirit of Reggae", date: "2025-01-11", time: "20:00",
   venue: "Cinnamon", area: "Benaulim",
   lineup: [{name: "Elvis Lobo", role: "guitar"}, {name: "Graeme Hamilton", role: "trumpet & vocals"}],
   blurb: "A reggae night in Benaulim: The Boss on guitar, with Graeme Hamilton, ex UB40, on trumpet and vocals.",
   watch: "https://www.instagram.com/reel/DEse9FsSARD/"},
  {id: "tizaan-alphonso", name: "Tizaan Alphonso Collective", date: "2024-10-27", time: "20:00",
   venue: "Take 5", area: "Candolim",
   lineup: [{name: "Tizaan Alphonso Collective", role: "eight piece jazz ensemble"}],
   blurb: "All the way from Holland: an eight piece jazz ensemble, with Jazz Goa."},
  {id: "elvis-valerie-cinnamon", name: "The Boss + Valerie: All Originals", date: "2024-10-25", time: "20:00",
   venue: "Cinnamon", area: "Benaulim",
   lineup: [{name: "Elvis Lobo", role: "guitar"}, {name: "Valerie De Silva", role: "vocals & guitar"}],
   blurb: "Show must go on: Elvis Lobo and Valerie in full power mode, all original music.",
   watch: "https://www.instagram.com/reel/DBjT99kSdCR/"},
  {id: "indigo-children", name: "Indigo Children: Gig of the Month", date: "2024-10-06", time: "20:00",
   venue: "The Beach House", area: "Betalbatim",
   lineup: [{name: "Sanchal Malhar", role: "vocals & guitar"}, {name: "Kate", role: "drums"}, {name: "Joe", role: "bass"}],
   blurb: "Indigo Children, back in South Goa after a year, with a night of their own songs.",
   watch: "https://www.instagram.com/reel/DAyZQi-N0k-/"},
  {id: "viom-xaanti", name: "Viom Xaanti: Launch Party", date: "2024-08-10", time: "21:00",
   venue: "Club el Camino, The Beach House", area: "Betalbatim",
   lineup: [{name: "Saaheel Bhatia", role: "violin & electronics"}, {name: "Roy", role: "bass & electric guitar"}],
   blurb: "Let's dance: an alternative electronic fusion project, with violin, bass and space.",
   watch: "https://www.instagram.com/reel/C-fudbYvcRE/"},
  {id: "satya-and-the-kools", name: "Satya & The Kools", date: "2024-07-27", time: "20:00",
   venue: "The Beach House", area: "Betalbatim",
   lineup: [{name: "Satya", role: "guitar"}, {name: "Xavier", role: "keys"}, {name: "Duggy", role: "bass"}, {name: "Sagar", role: "drums"}],
   blurb: "No frills, only thrills: progressive rock and funk in the middle of the monsoon.",
   watch: "https://www.instagram.com/reel/C9_1aJKN2Rs/"},
  {id: "the-lost-drives", name: "Elvis Lobo & Friends: The Lost Drives", date: "2024-03-23", time: "",
   venue: "Hungry Shark", area: "Cavelossim",
   lineup: [{name: "Elvis Lobo", role: "guitar"}, {name: "Xavier Peree", role: "keys"}, {name: "Darin", role: "bass"}, {name: "Cliffy", role: "drums & vocals"}, {name: "Alyse", role: "guest vocals"}],
   blurb: "Played in the memory of Tevis and the friends we have lost.",
   watch: "https://youtu.be/2XoLOAWaLzs"}
];

window.MAP_PAST_EXTRA = {
  "six-string-seance": {pic: true, watch: "https://www.instagram.com/reel/DeeA61utaNw/",
    blurb: "A modern-day baithak over music, vinyls, magic and stories, all of us sitting in one big circle: a pulp horror party on Halloween eve."},
  "roll-heads": {pic: true},
  "bikers-night": {large: true, watch: "https://youtu.be/hd8l83opw38",
    blurb: "One love. Guitar love. Bike love. Goa's own THE BOSS, Elvis Lobo, traded licks with Mumbai guitar icon Ravi Iyer, with Darin on bass and Cliffy on drums."},
  "the-feni-trail": {pic: true, name: "The Feni Trail: 2nd edition", endDay: "2026-11-30", watch: "https://youtu.be/9WmECYTNhm0", more: "/the-feni-trail/2/", moreLabel: "SEE THE STORY",
    blurb: "The second edition of our invite-only farm experience at Dudhsagar Plantation, with Ouro cashew feni."},
  "space-odyssey": {large: true,
    blurb: "A space-themed party: for the first time ever, Elvis Lobo joined forces with DJ Voyager, with DJ Lorenz on the decks."},
  "rock-revival-5": {blurb: "Only classic rock, one hour for each band."},
  "the-feni-trail-3": {name: "The Feni Trail: 3rd edition", blurb: "The third edition of our invite-only farm experience at Dudhsagar Plantation, with Ouro cashew feni."}
};

/* ── no need to edit below ── */
/* Every finished gig, newest first: the list above plus whatever has finished in /gigs.js.
   One gig = one thumbnail: an id is never listed twice, and a picture is never used twice
   (a second gig with the same picture gets a title card). No prices are passed on. */
window.MAP_GIGS_PAST = function(){
  var today = window.MAP_GIGS_TODAY(), X = window.MAP_PAST_EXTRA || {}, seen = {}, pics = {}, out = [];
  var D = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"], M = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  function dt(s){ return new Date(Date.parse(s + "T00:00:00Z")); }
  function add(g, x, own){
    if(!g || !g.date || seen[g.id] || x.hide) return;
    var last = x.endDay || g.endDay || "";
    if((last || g.date) >= today) return;
    seen[g.id] = 1;
    var a = dt(g.date), b = last ? dt(last) : null, dir = "/past-gigs/img/" + g.id;
    var pic = (own && !g.noPic) || x.pic ? dir + ".jpg" : (!own && g.images && g.images[0]) || "";
    out.push({
      id: g.id, name: x.name || g.name, date: g.date, time: g.time || "", last: last, places: g.places || [{name: g.venue, area: g.area}], year: g.date.slice(0, 4),
      short: a.getUTCDate() + (b ? "–" + b.getUTCDate() + (b.getUTCMonth() !== a.getUTCMonth() ? " " + M[b.getUTCMonth()] : "") : "") + " " + M[a.getUTCMonth()],
      when: D[a.getUTCDay()] + " " + a.getUTCDate() + " " + M[a.getUTCMonth()] + (b ? " – " + D[b.getUTCDay()] + " " + b.getUTCDate() + " " + M[b.getUTCMonth()] : "") + " " + g.date.slice(0, 4) +
        (g.time ? ", " + g.time.replace(/^(\d+):(\d\d)$/, function(m, h, mm){ h = +h; return (h % 12 || 12) + (mm === "00" ? "" : ":" + mm) + (h < 12 ? " AM" : " PM"); }) : ""),
      place: g.venue + (g.area && g.venue.indexOf(g.area) < 0 ? ", " + g.area : ""),
      lineup: (g.lineup || []).filter(function(m){ return m.name !== g.name || m.role; }),
      blurb: x.blurb || g.blurb || "", watch: x.watch || g.watch || "",
      more: x.more || g.more || g.info || "", moreLabel: x.moreLabel || g.moreLabel || g.infoLabel || "MORE ABOUT IT",
      pic: pic, large: (own && !g.noPic) || x.pic || x.large ? dir + "-l.jpg" : pic
    });
  }
  (window.MAP_GIGS || []).forEach(function(g){ add(g, X[g.id] || {}, false); });
  (window.MAP_PAST || []).forEach(function(g){ add(g, {}, true); });
  out.sort(function(a, b){ return a.date < b.date ? 1 : (a.date > b.date ? -1 : 0); });
  out.slice().reverse().forEach(function(g){ if(!g.pic) return; if(pics[g.pic]){ g.large = g.pic = ""; } else pics[g.pic] = 1; });
  return out;
};
