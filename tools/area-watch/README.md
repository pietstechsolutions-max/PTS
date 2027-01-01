# Piet Area Watch: build and test notes

Saved Jan 1 2027 by Claude for Piets, so the next chat does not start blind.
Nothing in this folder is served on the website. Only `public/` is.

## The one page
- Link (private preview, opens only where Matt is signed in to Vercel): https://pts-git-area-watch-preview-pts12.vercel.app/area-watch
- File people open: `public/area-watch.html` (one file, no frameworks).
- It is made from `template.html` + `cams_county.json` by `build.py`.
- Branch: `area-watch-preview`. Never touch `master`. Go live only when Matt types "go live".
- The look: read `DESIGN.md` in this folder before changing anything a visitor sees (warm glass, tilted satellite map, detail panel).

## Build and test
```
python3 tools/area-watch/build.py        # writes public/area-watch.html
npm install --prefix tools/area-watch leaflet maplibre-gl@5.24.2
python3 tools/area-watch/test_mock.py    # every button, computer + phone size, detail panel, camera wall. Must end with: ERRORS: []
python3 tools/area-watch/test_phone.py   # 5 phone sizes with touch, sideways, tablet, wake-up, flat-map fallback. Must end with: PHONE ERRORS: []
xvfb-run -a -s "-screen 0 1500x1100x24" /usr/bin/python3.12 tools/area-watch/test_webkit.py   # Safari's engine family. Must end with: WEBKIT ERRORS: []
```
All three use a FAKE scanner server and fake map data (`mock_server.py`). Map pictures are small plain-colour squares and the brand fonts do not load in the test box, so its screenshots show a plain map.
The fake data is also hostile on purpose (wild camera directions, bad camera addresses, giant names): the page must shrug all of it off. See `SECURITY.md`.
Pipe the output through `tail` or `cut`: the 3D map library is loud when something is wrong.
- The 3D map needs 3D graphics. The Chrome tests turn on software 3D (`--use-angle=swiftshader --enable-unsafe-swiftshader`). `test_phone.py` also runs once with 3D switched off to prove the flat map takes over.
- `test_phone.py` is Chrome made to look like a phone (touch, phone sizes). It is not a real iPhone.
- `test_webkit.py` runs the page in WebKitGTK, the same engine family as Safari. It is not Apple's Safari: no touch, and sound and video use different parts. What it needs is at the top of the file.
None of them proves the real link works. For that, open the real link in a real browser and press Listen live.

## The v6 look (added Jan 1 2027, about 10 AM, after Matt's 9:07 AM note)
- Colors and glass: the Command Center warm glass. Details in `DESIGN.md`.
- Map: MapLibre GL JS 5.24.2 from jsDelivr (version 6 has no one-file build). Tilted satellite view that drifts slowly on computers. `initMap()`, `drift()`.
  If the 3D map cannot start, `init2D()` loads Leaflet 1.9.4 and draws the same dots flat. `PAW.engine` says `3d` or `flat`.
  The page also loads the map library by itself if the `<script>` tag in the head did not run (`boot()`), which is what lets a GitHub mirror show it.
- Detail panel (`#detail`): `openCam()`, `openLpr()`, `showDetail()`, `closeDetail()`, `mark()`, `showNear()`, `showRadio()`. Escape or the X closes it.
  Town and county come from OpenStreetMap's lookup (Nominatim); if that does not answer, from the US Census Bureau's public lookup (`census()`, no key). The Census answers only as a script, so since v9.1 it runs in a locked, empty frame and hands back plain data.
- v7 (Jan 1 2027, about noon, after Matt's 11:27 AM note "display the map where you can click on a certain camera and get the live view"):
  - Live pictures on the map (`pinsDraw()`, `pinEl()`, `pinAdd()`): real camera pictures stand on the map at their cameras. Picked nearest the chosen towns first, then nearest the middle of the view. They never overlap and never sit under a panel. Up to 5 on a phone, 9 in the Scanner view, 16 in the Camera map view. The "Pictures on the map" chip turns them off. A click opens the live view.
  - Two views (`setMode()`, the `#mode` switch in the bar): **Scanner** (radio panel + camera strip) and **Camera map** (the whole screen is the map; `#camfind` finds a camera by road or place; the live view panel is bigger, up to 560px; a click keeps the cameras around it in view). The choice is remembered. Phones have no switch: the sheet handle already gives the full map.
  - Camera dots show their name on hover (`#tip`) and are a little bigger and easier to hit.
  - A camera whose feed is off sends a black "stream not available" picture. `pinEl()` loads each pin's picture in a way that lets the page read it (`blackPic()`); a black or missing picture is not pinned for 5 minutes and the next camera takes the spot. At night this also skips unlit roads, on purpose. If a picture host does not allow reading, pins show as before (`PICOK`). Tests: `pinpics()` in `test_mock.py`.
  - Test hooks: `PAW.pins`, `PAW.mode`, `PAW.setMode()`.
- Live camera strip (`#strip`, `stripDraw()`): real pictures of the nearest live road cameras, refreshed every minute. On tablets it sits inside the panel (`#strip2card`).
- Camera wall (`#wall`, `openWall()`): near your towns / Long Island / all of New York, with a search box. Shows the first 360 that match.
- Local live cams (`LOCAL`, `#localwrap`): 11 beach, harbor and village cams in Matt's towns run by Hamptons.com (they are links: each opens their page with their own live player). The list was read from hamptons.com/all-live-cameras on Jan 1 2027.
- Seeing the page with real data without Vercel: the GitHub repo is public, so `https://html-preview.github.io/?url=https://github.com/pietstechsolutions-max/PTS/blob/<commit>/public/area-watch.html` shows any commit. The cloud browser has no 3D graphics, so it shows the flat map there.

## The black map on Jan 1 2027, and the rule it left behind
- What happened: from v6 (10:37 AM) until 12:35 PM the real link showed a black map with dots. The site build (`scripts/build-blog.js`, `cleanUrls()`) runs over every page in `public/`, scripts included, and removes a "/" that ends an address right before a quote, `?` or `#`. It turned `".../ArcGIS/rest/services/"` into `".../ArcGIS/rest/services"`, so every satellite picture address was wrong. The un-built file (and the GitHub mirror, and every test here) was fine, so nothing caught it.
- The fix: no address in the page ends with "/" before a quote (`ESRI` has no trailing slash; the paths start with one).
- The rule: **the page must come out of the site build unchanged.** `node tools/area-watch/check_build.mjs` runs the site's own `cleanUrls()` and `noDashes()` over the page and fails if they would change anything. Run it before every push. The build also adds one line to the head (`/assets/js/fieldhq-intake.js`); that is expected.
- `test_mock.py` now checks every map picture address the page asks for (`TILE_OK`), and `AW_PAGE=/path/to/built/area-watch.html` runs any of the three test files against the page as the build leaves it.

## Radio areas (v8, Jan 1 2027, after Matt's 12:27 PM note)
- His words: "circle in different colors for the radio and where the radio covers ... search which ever area or click on what ever area and only listen to the coverage in that specific area".
- What is drawn (`areaList()`, `areasDraw()`): one circle for each of the 19 towns, at the town's centre, about 2.1 km around it. One colour for each police radio that covers it: Riverhead Town Police blue, Suffolk Police 7th Precinct lilac, Southampton Town Police green (`AREA`). A big dashed circle with a name tag shows each radio's whole area; it is the smallest circle around that radio's towns plus a margin. **These are not official borders**, and the page says so.
- What a click does (`pickArea()`, `areaAt()`): a click on a town circle leaves only that town on the scanner. A click on an area's name (on the map, or under the Listen button) leaves only that area's towns. "+ All my towns" brings them all back. Typing one of the 19 towns, or pressing its "+" chip, now narrows to it too (it used to be added next to "All my towns", which changed nothing).
- Towns added by search get a plain circle (no colour) where the map search found them.
- Not done yet: real borders (precinct and fire district shapes), the other 130 Suffolk places (they need coordinates), other counties.

## v9 (Jan 1 2027, about 1 PM): blind-review fixes and go-live readiness
Review fixes (fresh reviewer, round 1 on v7, verdict "fix", 7 items):
- Camera Map view: plate-reader dots are small and dim, camera dots bigger (`dotStyle()`). The hint says to click an orange dot or a picture.
- Pictures on the map are bigger (124px, 136px in the Camera Map view, 96px on a phone), names run on two lines, and where the first row is full a second row stands one picture higher on a longer stem (`pinsDraw()`, `--lift`). A stem never crosses another picture. Up to 10 in the Scanner view, 18 in the Camera Map view, 26 when zoomed in.
- The state's own caption strip (black boxes along the top of each camera picture) is cut off small pictures only (`.pin img`, `.tile img`). The big live view shows the whole picture.
- Live view: a "Full Screen" button (`bigBtn()`; iPhone: video only, a still opens in a new tab) and a line that says how fresh the picture is (`#dage`).
- Phone: with the sheet down (map showing) a one-line camera finder sits under the bar; the key hides while a camera is open; the sheets are see-through warm glass; area name tags show only with the sheet down.
- The empty map colour and the sky are warm dark now, not navy.

Go-live readiness:
- **Map pictures (Esri).** Esri's terms ask apps outside their own tools to use their keyed service (free developer account, 2,000,000 map pictures a month free; source: Esri's ArcGIS blog, "Open source developers: time to upgrade to the new ArcGIS basemap layer service"). Put the key in `ESRI_KEY` in `template.html`: the page then uses `ibasemaps-api.arcgis.com` (satellite) and the static basemap tiles service (labels) and shows "Powered by Esri" with the sources. Empty key = the open service, for the private preview only. **The keyed addresses are NOT CHECKED (no key yet).** USGS public-domain pictures were tried and rejected: white blocks over the ocean.
- **Outside code is pinned and fingerprinted.** MapLibre 5.24.2, Leaflet 1.9.4 and hls.js 1.7.5 load from jsDelivr with `integrity` + `crossorigin` (`LIB`, `SRI`, `lib()`). The fingerprints were computed from the npm packages; Leaflet's match the ones on leafletjs.com.
- **A map always shows.** No satellite picture in the 3D map after 12 seconds (since v9.1 also: the first eight all fail): the flat map takes over (`toFlat()`). None in the flat map either: the street map shows. Test: `fallbacks()` in `test_mock.py`.
- **Site rules** (skill `piets-website`): the logo goes to the home page; no personal name (the AI line says "Tell us at pietstechsolutions@gmail.com"); a brand line under the maker names; names of things in title case; share tags, canonical and the site's own icons in the head. `robots` stays `noindex,nofollow` until go-live.
- The plate-reader close-up is now put together from the map's own pictures (`aerial()`), so it works with or without the key.
- Go-live steps and what only Matt can do: `GO_LIVE.md` in this folder.

## v9.1 (Jan 1 2027, about 2:45 PM): security fixes, name tags that stay readable, a quicker fall-back
- **Security check of the page code** (skill `security-audit`, 4 read-only agents): 2 medium, 3 low and 1 weak spot in this page, all fixed, each with a test. What, why and where: `SECURITY.md`.
  In short: data from outside (map tags, the camera feed, the radio server, the Census) is size-checked and shape-checked before use (`dirs()`, `wedge()`, `addOv()`, `web()`, `homeNet()`, `cleanCfg()`, `MSGMAX`, `bytesOf()`), "Missed Something?" plays only the call that was asked for (`hask`), the Census script runs in a locked frame (`census()`), and `build.py` can no longer write a `<` into the page.
- **Zone name tags stay readable** (`zlabFit()`, `zfit()`, `zmove()`, `ZSPOT`): a radio area's name tag moves to the nearest free spot beside the panels, the bar, the key, the map's buttons, the camera pictures (and the line under each) and the other name tags. It hides only when there is no room near by or the top of its circle has left the screen. Checked about 8 times a second while the map moves and three times after every change. Test: `labels()` in `test_mock.py` (3 computer sizes, 2 phone sizes).
- **A quicker fall-back to the flat map**: when the first eight satellite pictures all fail (blocked), the flat map takes over at once (about 2 seconds) instead of after the full 12. Test: `fallbacks()`.
- In the Camera Map view the map's buttons move left of the open live view (they used to sit under it). The live view's box is titled "Radio for This Area".
- Share picture: `public/area-watch-og.jpg` (a capture of the page with real data).
- **A test mistake found and fixed**: the fake map tile in `test_mock.py` was a broken picture. The flat map did not care, but the 3D map could not read it, so 12 seconds into every test the page fell back to the flat map and the rest ran there. The tests now serve real pictures (`TILE`, `CLEAR`) and the 3D map stays up for the whole run. Nothing in the page was wrong, but "tested in 3D" before v9.1 was true only for the first 12 seconds of each test.
- `test_mock.py` starts Chrome with `--disable-features=IsolateSandboxedIframes`: the test tool cannot answer a request made from an isolated locked frame. A real browser isolates that frame even more. `test_webkit.py` serves a fake Census answer from the test box and checks the locked frame in Safari's engine too.
- New test hooks: `PAW.wedgeN(text)`, `PAW.bytesN(audio)`, `PAW.zfitNow()`.
- The real Census answer was read on Jan 1 2027 (cloud browser): it has the shape the page reads (`result.geographies["County Subdivisions"][0].BASENAME`, ...). NOT CHECKED: the real Census answer through the locked frame in one go in a real browser (each half was checked).

## v9.2 (Jan 1 2027, about 3:30 PM): pictures stay in their frames on the flat map, and the page works with the keyboard alone
- **Found with real data, fixed:** on the flat map (phones and computers with no 3D graphics) wide camera pictures spilled out of their frames and covered each other, and narrow ones left a dark band. The flat map's own style sheet sets every marker picture to its natural width, and that rule beat ours. The rule is now `#map .pin img{width:100%!important;height:100%!important}`: keep the `#map` and the `!important`. The 3D map never had it. Test: `flatpics()` in `test_mock.py` (wide and narrow pictures, both maps); it fails on the v9.1 page.
- **Design audit** (skill `impeccable`, audit; its own scan tool would not start here, so the checks were measured in the test browser): every control has a name, every picture an alt text, no sideways scroll at 320 to 1440 wide. Fixed from it:
  - Reading and Tab order now follow the screen: the bar, the panel, the camera finder, then the map (they sat after the map in the file). The town search is the 5th Tab stop; it was behind the map and every picture on it.
  - A panel that is out of sight is out of reach (`reach()`, `inert`): in the Camera Map view the Tab key used to walk through 16 hidden buttons.
  - A camera opened with the keyboard takes the keyboard to its close button, and Escape gives it back (`backTo`). Mouse and touch are unchanged.
  - One page heading for screen readers (`h1.sr`). The map shows a ring when it has the keyboard. Map markers lost the map library's empty "Map marker" label (`mkr()`).
  - Chips that are off were the whole chip at 45% (3.4 to 1): now dim text and a dim dot (8 to 1).
  - Bigger tap areas without a change in look: the logo (44px tall), the x on a town tag, the Full Screen pill.
  - `color-scheme: dark` so the browser's own parts (scroll bars, the x in a search box) are dark. The search icon is drawn, not a text character.
  - Pictures still waiting for their image cannot be reached with the Tab key.
  - Test: `keys()` in `test_mock.py`.
- Left from the audit, not done: the plate-reader dots can only be opened with a mouse or a finger (no list of them); the quick town chips are 30px tall on a phone (the rule asks for 24, best practice is 44); the page has 12 glass blur layers over a moving map (its speed on a real graphics card is NOT CHECKED); many one-off colours sit outside the colour list at the top of the style sheet.
- NOT CHECKED: a real screen reader (VoiceOver, NVDA), a real keyboard user.

## v9.3 (Jan 1 2027, about 4 PM): three quick fixes from the fresh review
Matt, 3:39 PM: "go ... make sure this is perfect and everything is up to date". The fresh review's list below is worked off one piece at a time. This is the quick piece.
- Truth fix (review item 6): a still picture's line said "Newest picture · updated h:mm:ss". That time is when the page fetched the picture, not the picture's age. It says "checked h:mm:ss" now.
- Phones (review item 7): the map key sat 3 to 4 px into the Street Map button at 360, 390 and 430 wide (since the key got its third entry in v8). It sits 10 px lower. `labels()` in `test_mock.py` now fails when the key touches the Street Map button, the map buttons, the camera finder or the bar, at first look and with the sheet down, at 360, 390 and 430 wide.
- Spelling: "colored" (was "coloured").
- Footer label: "v9.3 preview".
- Also on Jan 1 (3:39 PM): Matt wants Area Watch built into the LI Weather app. That is another chat's job ("40 Apps - LI Weather App v2", brief in the 40 Apps project doc "LI Weather App/V2_BRIEF"). This page stays his own and this folder is changed by the Area Watch chat only.

## v9.4 (Jan 1 2027, about 4:25 PM): names under the pictures, a live view whose button says what it does, a key for both kinds of circle, a map that fades in, phones framed below the key
More of the fresh review's list (items 1, 3, 4, 5, 6, 7, each in part), plus the parked idea.
- Names under the pictures (item 5): a small camera picture is never covered by its name. Pins: the picture, then the name under it (two lines; one line on a phone). Tiles (the strip, the close-by cameras, the wall): the same. `.pic` holds the picture, `.nm` the name. The pin height in `pinsDraw()` counts the name (36 px, 24 px on a phone). `flatpics()` fails when a name sits on its picture, sticks out of its card or is missing.
- Live view (item 6): the one amber button is the radio: "Hear <Town> Police, Fire and Ambulance". One press puts the town on the scanner and starts the radio (the press itself unlocks sound; the radio starts once the town is in). The line under it says what will happen: "Plays only Riverhead. Press + All My Towns to hear them all again." while All My Towns is on, "Adds <Town> to the towns you hear." otherwise. Street View, Directions and NY 511 are plain buttons with an arrow: they leave the page. A still picture's line ends "looks again every 20 seconds". Test: `hear()`.
- The key (item 3): two lines. Cameras: Live Camera, Plate Reader. Radio: Town on the Radio (a colored dot), Police Radio Area (a dashed ring). The panel's help line explains the dashed ring. Still open from item 3: a town name on each small circle.
- One leader per view (item 4, in part): in the Camera Map view the radio circles are drawn at 45% strength (`aK()`), so the cameras lead there.
- The map fades in (the parked idea, and Matt's "black with dots"): the map is out of sight, with "Loading the live map...", until its first real picture is in, then it fades in (0.6 s). `mapHide()`, `mapShow()`, `body.mapwait`, `PAW.shown`. It can never stay hidden: the fall-back chain still runs, and with no map pictures at all the flat map comes into sight after 8 seconds with a line that says the pictures are not loading. Test: `reveal()` (holds the map pictures back, checks, lets them through; then blocks every map picture).
- Phones (items 1 and 7, in part): the towns are framed below the key and the map buttons, never under them (`vis()`). When the sheet goes up or down, the map frames the towns again for the new free space (`sheet()`; not when the person has moved the map by hand since the last framing: `userAt` against `fitAt`) and the pictures are placed again. A picture never sits under the key or the map buttons (`pinsDraw()`).
- Footer label: "v9.4 preview".

## v9.5 (Jan 1 2027, about 4:36 PM): three fixes found by looking at v9.4 with real data
- The map hides at once and is hidden from the very first paint (`<body class="mapwait">`, and no transition while hidden). On v9.4 with real data the dots could be seen fading out on black for half a second before the "Loading" line took over.
- A camera picture never sits under the camera finder box either (seen with real data: one picture was half under it). `pinsDraw()` treats the key, the finder and the map buttons as taken.
- The live view's radio button named the wrong town for a camera that is in no hamlet: "Town of Brookhaven" was read as the hamlet of Brookhaven (miles away, on another police radio). Seen on the real camera "LIE at Edwards Ave (CR94) - Exit 71": the button said "Hear Brookhaven...". Now `radioTown()` picks the hamlet; with no hamlet name the nearest listed town within 4.5 km (that camera is 2.7 km from Calverton); a township's name only when it is one of the listed towns. Test in `hear()` (`PAW.radioTown`).
- Footer label: "v9.5 preview".

## v9.6 (Jan 1 2027, about 4:58 PM): the phone's first look, one warm glass, a cleaner live view
From the fresh review of v9.4 (next section).
- Phone first look (review items 1 and 2): the sheet ends just under the Listen Live button, so the map keeps about half of the screen (390x844: sheet top at 52%, was 38%). `halfFit()` measures it and sets `--half` on `#panel`; it runs when the sheet opens at half, when the towns row changes size, and on resize; never taller than 62% of the screen. In the first look the empty message line and the "19 towns: ..." line are not shown (they are in the full sheet). `labels()` fails when the sheet takes more than 55% of a tall phone (60% of a short one) or the Listen Live button is cut.
- One warm glass (item 5): panels took the colour of whatever was behind them (green over land, navy over water). The glass is one warm tint now (`--card: rgba(48,35,25,.66)`, less colour boost in `--blur`).
- Live view (item 6): live video has no second "Full Screen" pill (the player's own bar has one, and the pill sat on the feed's stamp); stills keep the pill. The panel's scrollbar is thin. In the Camera Map view the map credit sits left of the open live view, not under its corner. The amber button has ONE meaning: it plays only that town (the same as clicking the town's circle), and the line under it always says so.
- Tablets (item 7): picture cards are the computer size (124 px) with two-line names; one-line names are for phones under 600 px only.
- Footer label: "v9.6 preview".

## Fresh review of v9.4 (Jan 1 2027, 4:45 PM): `fix`. This is the newest list
A fresh reviewer looked at 16 pictures: v9.4 at 1440, 768 and 390 in the test box, v9.4 with real data (the Camera Map view, and a real camera opened with live video playing), v9.2, and suffolkscanner.com. Better than v9.2: yes on the computer and in the live view; not on the phone's first look (the map had become smaller: fixed in v9.6).
The last list's items: 1 partial, 2 unresolved, 3 partial, 4 partial, 5 resolved, 6 partial, 7 partial, 8 partial.
Its 8 fixes, and where each stands after v9.6:
1. Phone and tablet first look: the sheet took about 62% and the map about 16%. DONE in v9.6 (the sheet ends under Listen Live). The reviewer also wants the sheet warmer: the new glass tint is the answer; not re-judged yet.
2. Phone, sheet down: the land is a band with plain navy above and below. OPEN. Part of that is the test box; a phone on real data has still not been looked at (the cloud browser goes blank when made narrow).
3. Scanner view has no leader: pictures sit over the circles and the strip repeats the same cameras over the map's bottom quarter; plate dots are bright in the Scanner view and dim in the Camera Map view. OPEN (a choice for Matt: fold the strip, or no pictures on the Scanner map).
4. Police name tags read as key chips; no circle carries a town name. OPEN. With real data the satellite map's own place names sit inside the circles (seen: Rocky Point, Wading River, Ridge); the test box has no place names.
5. Glass takes the colour behind it. DONE in v9.6 (one warm tint); not re-judged yet.
6. Live view: the Full Screen pill covered the feed's stamp and doubled the player's own button (DONE), bare scrollbar (DONE), map credit under the panel corner (DONE for the Camera Map view), one amber button with two meanings (DONE: one meaning). OPEN: the stock player bar.
7. Cut or covered: "+ Ja" and "19 towns..." in the panel (OPEN on the computer), one-line names on tablets (DONE), a picture under the Find a Camera box (DONE in v9.5), pictures over place names on the flat map (OPEN), a tag over two dots and dots on the map buttons (OPEN), "Imagery (c) Esri" top left on phones (OPEN).
8. Still not shown in review pictures: a call playing, one area chosen, the Full Screen view, a phone on real data, the box for your own address and port, the footer.
Checks failed: real and finished (stock player bar, three greyed buttons under Listen Live), brand as shown (the footer with domain and AI line is scrolled out of every picture), simple (the computer panel stacks search, chips, player, filters and two notes), floor (item 7), beats the bar (no picture shows a call playing or the call list), the owner's standing complaints (dark phone, cut labels, things over content).
Keep (the reviewer's words): the real pictures pinned to real dots; the live panel's order (picture, "checked" line, one amber Hear button, exits with arrows); names under pictures; the Listen Live bar with the sheet down.

## Fresh review, round 2 (Jan 1 2027, 3:30 PM, on v9.2): `fix`. An older list (the newest is above)
A fresh reviewer looked at 10 pictures of v9.2 (9 from the test box at 1440, 768 and 390 wide, 1 with real data on the flat map), the v7 pictures and suffolkscanner.com. Two rounds are the limit, so nothing more was changed after it. Better than v7: yes.
Round-1 items: 1 (plate readers dim) resolved, 2 (bigger pictures, names) partial, 3 (one build) resolved, 4 (phone finder, key) resolved, 5 (phone glass, map colour) partial, 6 (Full Screen, freshness) partial, 7 (caption strips) resolved.
Open, most important first:
1. Phone and tablet: the map is a band in the middle with plain navy above and below. In the test box the aerial picture only covers part of the area, so some of that navy is the test box. But the East End really is a strip of land between two waters, and the first fit shows all 19 towns. NOT proven either way with real data at phone size (the cloud browser went blank when made narrow). Ideas: zoom in closer on phones, or turn the map so the island runs top to bottom.
2. Phone and tablet, first look: the sheet reads as a solid cold block (62% of the screen) and the map above it is about a fifth of the screen. Same doubt as 1 about what is behind it in the test box. A tablet's sheet sits on two camera stems.
3. The radio circles do not explain themselves: the key shows one blue ring for three colours and two kinds of circle (small filled, big dashed); no circle carries its town's name; the police name tags look like key chips and can land on another radio's circles; the first look on a phone shows no tags at all. Wanted: the three police names with their colours in the key, a town name on each small circle, and the dashed rings named or dropped.
4. Each view needs one leader: in the Camera Map view the circles are as strong as in the Scanner view and pictures sit on them; in the Scanner view the map has 8 pictures and the strip shows the same cameras again and covers the bottom quarter of the map; plate dots are dim in the Camera Map view but bright in the Scanner view.
5. Camera names cover about 40% of each small picture (two lines over the picture). Wanted: the name under the picture. Phone pictures are no bigger than in v7.
6. Live view: the only amber button is Street View, which leaves the page; "Add Riverhead Police, Fire and Ambulance" is dull and does not say listen; **"updated h:mm:ss" is the time the page fetched the picture, not the picture's age: say "checked"** (a truth fix, do it first); nothing shows a still refreshing; the glass takes the colour behind it (not warm); the map credit pokes out under the panel's corner.
7. Collisions and cut text: at 390 wide the key's right end runs into the Street Map button (since the key got its third entry in v8); "Imagery (c) Esri" sits top left like a control on phones; chips and lines are cut ("+ Ja", "19 towns: ...", the strip's sixth picture name, the last legend chip at the panel's bottom); on the flat map pictures cover some place names.
8. Never shown in the review pictures, so not judged: a call playing, one area chosen, the Full Screen view, a real camera opened on real data, a phone on real data, the box for your own address and port, the footer.
Also: the page says "coloured" (US spelling: "colored").
The reviewer asked to confirm "24/7": it is Matt's own statement (Oct 14 2026: support is 24/7 on every plan).
Idea parked (seen with real data): for a second the flat map shows dots on black before the satellite picture arrives. Hide the dots until the first picture is in.
Done since this list was written: v9.3 did item 6's "checked", item 7's key and Street Map button, and "colored". v9.4 did item 5 (names under pictures), item 6's buttons and refresh line, item 3's key (not the town names), item 4's quieter circles in the Camera Map view, the phone framing below the key (items 1 and 7, in part) and the parked idea (the map fades in with its first picture). Still open: town names on the small circles, the phone's first-look sheet (item 2), the strip that repeats the pins (item 4), the warm glass and the map credit (item 6), cut chips and lines (item 7), and everything in item 8.

## Where the live cameras come from (checked Jan 1 2027)
- Road cameras: New York State's own 511 map feed, `api-511x-nysdot.carsprogram.org/cameras/map-features` (2,902 cameras statewide, no key). NYSDOT ones play live video (HLS), NYC DOT ones send a fresh picture.
  The documented 511NY developer API (`511ny.org/api/getcameras?key=`) needs a free key. A key cannot sit in a public page, so using it would need a small server.
- How TV and weather channels get road cameras: the same DOT feeds. States share them with the public free (511 sites) and give the media a direct feed by agreement (FHWA report FHWA-HOP-19-037; NY Thruway's media camera page).
- Beach, harbor and village cams: run by local media and towns (Hamptons.com has 33 on YouTube; EarthCam has Port Jefferson Harbor; Stony Brook University runs weather cams). Linked, not copied.
- Windy's webcam list needs a key and its free picture links die after 10 minutes: not usable from a plain page.
- Other states: most 511 sites need a free developer key per state (same problem: needs the small server). That is the "rest of the US" step.

## Phone layout (added Jan 1 2027, about 8 AM)
- Under 700px wide the panel is a sheet at the bottom with 3 sizes: `peek` (mini player: what is playing + Listen live / Stop, most of the screen is map), `half` (first look), `full` (search). `sheet()` sets it, `PAW.sheet` reads it.
- The handle (`#grab`) says what a tap does. Tap: half <-> peek. Swipe up / down: bigger / smaller.
- Tapping the search box opens the sheet fully, so the town list fits above the phone keyboard. Picking a town goes back to half.
- Tapping a dot on the map opens the detail sheet (v6). It takes the place of the main sheet while it is open; the radio keeps playing.
- Map buttons are top right under the bar on every screen (side by side on a phone; zoom buttons are hidden on phones, pinch works).
- Text boxes are 16px or more on phones (an iPhone zooms the page on smaller ones). The search box had a broken font rule (`font:... inherit`), so it was showing in a small stock font: fixed.
- Map credit links open in a new tab and cannot be tapped on touch screens: a finger aimed at a dot used to be able to open a credit link and leave the page.
- Notch and home-bar safe areas (`viewport-fit=cover` + `env(safe-area-inset-*)`), `dvh` heights with `vh` fallbacks.
- Coming back to the page (phone unlock, app switch): if the server link died while away it reconnects at once. A link that looks alive gets one quick question (`["VER"]`); no answer in 4 seconds = replace it.
- Older Safari: `replaceChildren` fallback, no `inset` shorthand, a real 50 ms silent clip for the sound unlock.

## What Matt asked for (his words)
- "recreate suffolkscanner.com", "way better and way easier to use"
- "type in the town name or multiple and it shows everything"
- "A WEBSITE FIRST WITH THE SOURCE LIKE RDIO SCANNER": it takes a web address and a port number, like the Rdio Scanner app
- "PUT THE WEB AND THE PORT NUMBER IN FOR ANYWHERE IN THE US AND BEYOND"
- "everything is all live i do not want any demo BS"
- a real map (like Google or Apple Maps) of the public Flock / plate-reader cameras, glass look

## How the radio works (Rdio Scanner protocol, one WebSocket)
- Connect: `wss://host/` or `wss://host:port/`. Default: suffolkscanner.com, port 443 (Rdio Scanner v6.6.3).
- `["CFG"]` -> systems and talkgroups (336 on suffolkscanner.com, checked Jan 1 2027).
- `["LFM",{systemId:{talkgroupId:true}}]` -> live calls arrive as `["CAL",{...,audio:{type:"Buffer",data}}]`, audio/mp4.
- Past calls: ONE `["LCL",{limit:500,offset,sort:-1}]`, filtered in the page (per-channel asks take 1.4 to 2.2 s each).
- Replay one call: `["CAL",id,"p"]`.
- Sound: one `Audio` element, unlocked with a silent clip on the Listen tap (needed on phones).

## Where things are in the page script
- Matt's 19 towns: `GROUPS`, `TOWNS`, `allTag()`. FRES dispatch starts off: `OFF0`.
- All of Suffolk: `SUFF`, `PCT` (Suffolk PD's own precinct list), `TW`, `WEST`, `VPD`, `H`, `lookup()`, `nameMatch()`, `townIds()`.
- Player: `hold` (Only this one), Skip, Turn it off. Past calls: `loadHist()`.
- Server box: `cleanHost()`, `urls()`.
- Cameras: `loadRoad()` (NY 511 feed, live HLS video, every 10 min, retries if the feed does not answer), `liveCams()` and `moreCams()` (plate readers from OpenStreetMap through Overpass mirrors, every 30 min; `cams_county.json` is the built-in list, 401 points pulled Jan 1 2027).
- Phone sheet: `PH()` (phone layout?), `sheet()`, `#grab`, `#scroll` (the part that scrolls; `#panel` itself no longer scrolls).
- Test hook: `window.PAW` (`PAW.open('cam',id)`, `PAW.open('lpr',index)`, `PAW.xy(kind,id)`, `PAW.sel`, `PAW.engine`, `PAW.gl`).

## Checked on the real link (Matt's PC, Chrome, Jan 1 2027, 1:32 to 1:49 AM)
Loads, connects, 336 channels, live calls play, past calls list and play, town search (Patchogue, Commack, Montauk, Bellport, Lindenhurst, Southold), live road-camera video, plate readers re-checked live, a wrong server address shows a clear message.

## Checked with real data through the GitHub mirror (cloud browser, Jan 1 2027, about 10 AM)
The v6 page loads, the radio server connects (336 channels), 2,902 live road cameras load, the strip shows real pictures, two cameras opened with live video playing (the time stamp in the picture moved), the town line filled in ("Hampton Bays · Town of Southampton · Suffolk County"), the "Add Hampton Bays police, fire and ambulance" button showed, Street View / Directions links are right, close-by cameras show, the camera wall shows 504 Long Island cameras with real pictures. Seen with the flat map only: that browser has no 3D graphics.
A bug found this way and fixed: with hundreds of cameras the wall rows were squeezed flat (the test only had 2 cameras). `test_mock.py` now has a 400-camera wall test.

## Checked with real data through the GitHub mirror, v9.4 (cloud browser, Jan 1 2027, 4:33 PM)
The pushed commit 97693ba, opened through html-preview.github.io (flat map: that browser has no 3D). 2,902 live road cameras, 401 plate readers, radio "suffolkscanner.com:443 connected 336 channels", footer "v9.4 preview". "Loading the live map..." showed first, then the real satellite picture came in. Real camera names sit under their pictures. A real camera opened ("LIE at Edwards Ave (CR94) - Exit 71"): live video playing, "Live video - playing now", the amber Hear button, three plain links with arrows. Found there and fixed in v9.5: the three points above. NOT looked at with real data: a phone size (the cloud browser goes blank when made narrow), the 3D map.

## Checked with real data through the GitHub mirror, v9.6 (cloud browser, Jan 1 2027, 5:10 PM)
The pushed commit 2d14095 through html-preview.github.io (flat map). At 1.7 seconds: only "Loading the live map..." on the plain background, no dots. A few seconds later: the real satellite picture, 11 real camera pictures with their names under them, none under the Find a Camera box, one warm glass on every panel. "2,902 live road cameras", "786 plate readers - checked live", radio "suffolkscanner.com:443 connected 336 channels", footer "v9.6 preview". Vercel said success for 2d14095. NOT looked at: the Hear button on a real camera in this build (the town choice is covered by the `hear()` test with that camera's real position), a phone size, the 3D map.

## A second real Rdio Scanner server, tried on Jan 1 2027 (about 5:20 PM): it asks for an access code
Matt's work order, item 2. There is no public list of Rdio Scanner servers (RadioReference forum threads say the same). One public server was found on the web: Tri-State Scanner (Ohio Valley), whose own page tells people to add `https://listen.tristatescanner.org` to the Rdio Scanner app and leave the access code blank.
Tried from the public copy of v9.6 in the cloud browser: address `listen.tristatescanner.org`, port 443, Connect. Result: the page reached the server and the server answered, and the page showed "This server asks for an access code. Codes are not supported on this page yet." So the address-and-port box works against a second real server up to the access-code step, and no further. "Back to suffolkscanner.com" brought the page back (connected, 336 channels).
What this means: ACCESS CODES ARE THE NEXT PIECE for "anyone can put in their own address and port". NOT CONFIRMED: why a blank code works in the Rdio Scanner app (most likely the app sends an empty code and the server accepts it). Where to check before writing it: the Rdio Scanner source, `github.com/chuot/rdio-scanner` (the web app's service file and the server's client code), then test again on this server.
Two small bugs seen on the way: (1) after switching to a server that asks for a code, the box still says "All Channels on This Server (336)" (the old server's count); (2) the strip shows the state's black "STREAM NOT AVAILABLE" picture as a tile (pins already skip those).
Servers with no https (the second half of item 2): a page served over https may only open `wss://` (secure) connections; browsers block `ws://` from it. So a server on plain http needs either its owner to add https (free with a certificate tool such as Caddy or Let's Encrypt), or a small relay that Piets hosts. The relay's price is NOT CONFIRMED yet (to check: the current price pages of the host that would run it).

## NOT CHECKED
- THE REAL LINK after the Jan 1 changes (8 AM phone work, 10 AM v6 look). This chat could not open it (the cloud browser only gets the Vercel login page, and no Chrome was linked).
- The tilted 3D map with real satellite pictures. Seen only in the test box (software 3D, one real aerial picture laid in by hand) and in WebKitGTK with a blank map.
- A real iPhone and a real Mac in Safari: sound unlock on the Listen tap, live road-camera video (Safari plays it natively), the sheet with the real keyboard.
- Other apps to compare (Matt: "compare to other apps"): the Rdio Scanner app, ThinLine Radio, OpenMHz, Broadcastify.
- Firefox. An Android phone.
- A second real Rdio Scanner server (only a fake one in the test). Lead, NOT CONFIRMED: a RadioReference forum post names public Rdio Scanner networks in Ohio (AlertPage, Homegrown Alerts).
- Servers that ask for an access code.

## Known limits
- iPhone, screen locked or Safari in the background: iOS puts web pages to sleep, so the radio is expected to go quiet until the page is opened again (it then reconnects by itself). NOT CHECKED on a real iPhone. Idea for the "what other apps do better" step: keep a silent sound running between calls and add lock-screen controls (Media Session).
- Safari 14.0 to 14.4 (2020 to early 2021) has no spacing between the round buttons (flex gap). Newer versions are fine.
- An https page can only open `wss://` servers. A server on plain http (no https) cannot be reached from this page. It would need a small relay server. Whether Vercel can run one is NOT CONFIRMED (check vercel.com/docs for WebSocket support); host and price NOT CONFIRMED.
- Live Flock video is not public anywhere. Only camera locations are (OpenStreetMap / DeFlock). Do not chase it.
- Satellite pictures come from Esri World Imagery (free, credit shown on the map). Esri's rules for a busy public site are NOT CONFIRMED: read Esri's terms (or get their free developer key) before "go live".
- The town and county in the detail panel come from free public lookups (OpenStreetMap's Nominatim, then the US Census). Both can be slow or refuse for a while; the panel then shows the map position in numbers.
- The camera wall shows the first 360 cameras that match; the search box narrows it. Cameras that are not sending show an empty tile.
- The radio comes from someone else's server (suffolkscanner.com). Before a public launch, get the owner's OK or use Matt's own server.

Much of this was prepared with AI. Matt does his best to keep it right. Spot a mistake? Tell Matt (631-871-5957).
