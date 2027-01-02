# Long Island Weather & Storm Center: the one look ("Weather Wall")

Client: Long Island Weather & Storm Center (Nick). Built by Piets Technology Solutions, 631-871-5957.
(Much of this was AI-generated. Matt does his best to keep it right. Spot a mistake? Tell Matt so he can fix it.)

This file is the look for BOTH the website and the app. Read it before changing anything. Written Jan 1 2027 by the chat
"40 Apps - LI Weather v2" (Fable 5.2). It replaces the first take (dark flying satellite map, orange buttons), which Matt rejected.

## Matt's words this look answers (Jan 1 2027)
- "i gave you a comparison which is island wide weather and asked you to do better"
- "you know the design i like with the glossy menu and background"
- "MAKE SURE THIS A REALISTIC BACKGROUND", "NO FAKE BS"
- "do not use my color schemes", "1 of 1", "to their niche"
- "the map is seen at once", "type in the town name or multiple and it shows everything"
- "super glitchy": never again. No flying camera. Nothing builds in pieces.

## The idea in one line
A TV weather wall you can touch: the real island fills the screen, live weather sits on it in wet glass, and every color that is not glass comes from live data.

## Layout
- Website first screen: three glass masses frame the open map. Left: town box, right now, the six numbers, "When does it start?".
  Under it: "Live near [town]" (2 live cameras + Listen live). Bottom right: the forecast deck (next 24 hours over the week).
  Top right stays open map: live temperatures, radar loop, cameras. Map buttons top right, radar clock bottom left.
- The whole first screen fits without scrolling at 929 x 917 (Matt's Chrome window) and at 1440 x 900.
- "Radar" and "Cameras" in the menu open map mode: the glass slides away and the full live map is left. "Back to the weather" returns.
- Phone: the map is the top 46% of the screen, then the same blocks in one column. The week reads top to bottom.
- App: the live map is the WHOLE screen. Their name and mark sit at the top, then the town box, a map window with the radar clock,
  then glass cards that slide over the map. Five tabs (Weather, Radar, News, Marine, More). Nick's tab names.
  On a computer the same map also fills the space around the phone frame. Never an empty colored field.

## News (added Jan 1 2027, 11 PM, by the chat "40 Apps - LI Weather v2 finish")
- Matt's decision (Jan 1, 10:26 PM): every full story lives on the website and in the app's News tab. Facebook gets a short post with "Read the full story" and the link (Facebook flagged Nick before).
- Website: News is a MODE of the one page (`body.news`), like map mode. The stories sit in ONE sea-glass column on the left; the live map stays open beside it and the island is fitted into the open part (`pads()` in lw.js).
  A story opens in the same glass (`body.reading`) at its own address, /li-weather-news/<id>. The server writes the story and its share tags into this same page (api/li-story.js), so a pasted link shows its own card and a person who taps it lands on the full story.
- App: the News tab is its own scroll view (`#vnews`). A story opens in a sheet inside the phone.
- Type in a story: labels and section names are quiet ink. Green stays the ONE action color ("Read the full story", the buttons).
- The share picture (1200 x 630, api/li-share.js): the real island (one Sentinel-2 cloudless 2016 picture saved to api/_liw/island.jpg, its credit printed on the picture), their name and mark, the story's own headline, the time, "Read the full story", the Piets line.
- Today's stories are the National Weather Service's own bulletins for Nassau and Suffolk (public/li-weather/newsfmt.js). Every word is theirs; parts for other places are left out. Label: "Official bulletins. Not written by us."
  The client's own stories go on top ("From Long Island Weather & Storm Center") once their storage and sign-in are on. Until the first one is posted that heading is not shown: never an empty box.
- "Make the Facebook post" is the page owner's tool (`ownerTools` in client.js). It shows to everyone only on the private preview.
- Never make up a story, a quote or a number to fill the list.

## The app's Radar screen and the map's live layers (added Jan 2 2027, 12:20 AM, same chat)
- The Radar tab is the live map itself, full screen inside the phone, and it can be moved (`body.radarview`; lw.js `LW.radarScreen`). The Weather screen's map stays a picture.
  It opens on the whole island. Two buttons: whole island, my town. A town picked in the top bar flies there.
- Seven layers, one tap each, in a two-row glass panel (all visible, nothing to scroll): Radar, Alerts, Temps, Cameras / Radio, Plates, Reports. A last row with fewer buttons is stretched to the full width.
  It opens with Radar, Alerts, Temps and Cameras on. The choice is kept in `layApp` (the website keeps its own in `lay3`).
- Bottom, above the tabs: the key ("On the map"; it starts FOLDED so the map comes first, one tap opens it, it stays the way it was left), Listen live, then the radar bar (the one bar is MOVED between the Weather screen's map window and here). The bar's steps can be dragged to look back over the last hour.
- The (i) button opens "Where this comes from": every source and the credit lines that must stay.
- An opened sheet (camera, story, warning) covers the phone cleanly: the top bar, the tabs and the map controls step back while it is open. In the app's camera window the name sits above the video with the close button beside it (the button must never cover the camera's own time stamp), and "Radio here" has a Listen button.
- A tap on a warning area or a storm report shows a card above the radar bar (app) or a box on the map (website) with what it is, then "Read all of it" / "Read the story" in the same reader as News.
- Three new live layers (public/li-weather/layers.js), on the website map too:
  - Warnings: every active Weather Service alert for the 18 Long Island land and water zones, drawn over the zone shapes the Weather Service publishes, in its own colors. On by default.
    "Active" includes alerts that have not started yet: those say "from Sat 11 AM to Sun 6 AM", are drawn lighter with a DASHED edge, and the key says what the dashed edge means. Never "until" alone for one that has not started.
  - Storm reports: the spots from the News list's Local Storm Reports (last 7 days). Off by default.
  - Satellite: the newest GOES-East "GeoColor" picture from NASA GIBS, asked for by its exact time (the page steps back 10 minutes at a time until one exists).
    BUILT BUT HELD BACK: `satellite: false` in client.js hides its button. At night the picture is dark and blocky (the blind reviewer failed it, Jan 2). Look at it in daylight before switching it on.
- The radar picture is cleaned before it goes on the map (lw.js `radarFrame`): NOAA's faintest class (grey-lavender) is left out, the next one (blue) fades in, everything stronger is untouched, and cell edges are softened.
  Why: on a quiet night that class lay on the wide map like a lavender fog of hard squares. What strength that class is in dBZ: NOT CONFIRMED (the classes were read off the picture's own colors).
  The picture is asked for wider than the map's own limits, so its straight edge is never in view.
- Cameras show as single dots from the whole-island view in. Counts only when zoomed far out. The red "near your town" dots show from closer in. Plate reader counts draw above camera dots.
  Matt's pick, still open: single dots (now) or count bubbles at the whole-island view. Two blind reviewers disagreed (one failed temperature tags sitting on count bubbles, one wanted bubbles you can hit with a thumb).
- The key: one mark and one row per thing. Storm reports have their own orange target mark; each radio area is named by its color.
- With `radio: false` in client.js the Radio layer button and Listen live are not offered at all.
- NOT built: road closures. New York 511's closure feed is 22 MB for the whole state; it needs a small server step that trims it to Long Island.

## Background (always real, never drawn)
- Land, whole-island view: one evenly toned satellite picture (Sentinel-2 cloudless 2016 by EOX, CC BY 4.0). No state seams.
  Paint: saturation 0.7, contrast -0.3 (lifts the dark picture). From zoom 9.5 to 10.2 the sharper USGS aerials fade in, so town zoom is razor sharp.
- Sea: colored by its REAL depth. Open elevation tiles (Mapzen terrain on AWS, built from NOAA and USGS surveys) drawn with the
  map engine's color-relief layer. Table `DEPTH` in lw.js: bays bright sea-green (#5cc0b8), 18 m #1f8a9c, 80 m #146b84, deep #0e566c (never darker: the second review called a darker deep sea "still dark").
  Land (above 0) is left clear. Under it sits one base sea color (#2a8c9b) from the OpenStreetMap coastline.
  The depth tiles stop at zoom 8 and fade out as you zoom in (1 at zoom 8.9, 0.5 at 9.8, 0 at 11.4): sharper tiles turn into squares, and the coarse tint spills over the shore at town zoom.
- Roads and town names: OpenStreetMap through OpenFreeMap. Town names only around the island, so no half word at the screen edge.
- The map is hidden until every first tile is in, then it fades in once (1.1 s). No camera moves on its own.
- Scrolling the page over the map never dims or blurs it. The "hold a key to zoom" hint is one small pill.
- Nothing is blurred behind the camera window either: a light dim only (rgba(2,24,30,.3)).
- Phone and app: when the cards cover the map, its marks and words are put away (`body.covered`, `cover()` in lw.js), so nothing shows half-cut between cards.
- A soft light from the top right and a light shade at the very top sit over the map (class `grade`).

## Glass ("sea glass": light and glossy, the picture shows through)
- Fill rgba(4,34,42,.46) + blur 22px + saturate 190% + brightness 1.04. Teal-black, never navy.
- One bright top edge: inset 0 1.5px 0 rgba(255,255,255,.62). This is what makes it read as glass.
- A soft shine from the top left corner (`.glass::before`) and a faint shine along the bottom.
- Corner 26px for panels, full pill for bars and buttons. Hairlines rgba(255,255,255,.16).
- Small dark chips on the map (temperature tags, the key, the credit) use rgba(3,30,37,.62 to .78).

## Color
- Type is near white: ink #f6fbfb, 88% and 76% for quieter text. Small text must stay at 4.5 to 1 or better on the glass.
- One action color, Doppler green #3ee08d (light #8bf0b9, ink on it #04261a): the Get the app button, the live dot, the active menu line, rain bars.
- Everything else is DATA: temperature colors (the `RAMP` table in lw.js), NOAA's own radar colors, the Weather Service's own alert colors (`ALERTC`), red #ff4b4e for LIVE and On Air.
- NEVER: dark navy of any kind (the first review caught navy creeping in); Piets navy, cyan or purple; Area Watch amber or brown glass; the first take's slate and orange; Islandwide's navy and yellow; a lighthouse; a mascot.

## Type
- Instrument Sans, one variable file (weight 400 to 700, width 75 to 100), self-hosted in public/li-weather/fonts.
- Numbers and headlines use the narrow widths (76 to 92). Labels are small caps-style: 10.5 to 12px, 700, letter-spacing .09 to .11em.
- Tabular numbers everywhere a number can change.

## Weather pictures
- Drawn in code in lw.js (`icon()`), one family, light from the top left. No emoji, no stock icon set, no NWS photo icons.

## Motion
- The radar loop (real frames, about the last hour). The live dot. The scanner bars when it is on the air.
- Panels rise once when the first data lands. Menu bar: clear at the top, glass after 18px of scroll, hides going down, returns going up.
- `prefers-reduced-motion` turns all of it off.

## Names and marks
- Everything is under the client's name. Nick's logo file never came: the radar-sweep mark and his page name in type stand in until it does.
- Piets mark on every screen: the chip on the map ("Built by Piets Technology Solutions · 631-871-5957") and the last line of the footer.
  Never "sponsor", never "ad", never "licensed".

## Credit lines that must stay (licenses)
- Satellite picture: "Sentinel-2 cloudless - https://s2maps.eu by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 & 2017)", with the links, near the map (the map's credit line) and in the footer. Only the 2016 layer (`s2cloudless_3857`) may be used: the newer years are non-commercial.
- OpenStreetMap, USGS, NOAA and the National Weather Service are named in the footer.

## Live data rules
- No sample data, not even labeled. If a source does not answer, the page says so in plain words.
- Sources: api.weather.gov (forecast, hourly, alerts and the zone shapes, airport readings), gibs.earthdata.nasa.gov (the GOES-East satellite picture), opengeo.ncep.noaa.gov (radar), NY 511 (road cameras),
  basemap.nationalmap.gov (USGS), tiles.openfreemap.org (OpenStreetMap), nominatim.openstreetmap.org (finding a typed town; photon.komoot.io refused this site), NOAA tides.
- NOT CONFIRMED for a public client launch: NY 511's terms inside a client app; the radio owner's OK (suffolkscanner.com). OpenStreetMap's town search is for light use only: ship a built-in town list before launch.
- NOT CONFIRMED for a public client launch, added Jan 1 9:50 PM: the satellite picture and the sea depth tiles are loaded straight from EOX's and Amazon's public servers. EOX's free server is "best effort"; the 2016 picture itself is CC BY 4.0 (free to copy with credit). Before launch: copy the Long Island tiles into Matt's own hosting, and read both terms pages (s2maps.eu and the AWS "Terrain Tiles" open data page).

## Files
- public/li-weather-site.html, public/li-weather-app.html: the two pages (plain HTML, no build step).
- public/li-weather/lw.css, lw.js: the look and the live logic, shared by both pages. client.js: every client setting (one master, many copies).
- public/li-weather/radio.js: the scanner engine, copied from Area Watch. Never edit Area Watch itself.
- public/li-weather/layers.js: the warnings, storm reports and satellite layers, the tap card, the key, and the Radar screen's own buttons.
- public/li-weather/newsfmt.js: turns a Weather Service bulletin into a story (shared by the pages and the server). news.js: the News list, the story reader and the Facebook post tool.
- api/li-news.js (the list), api/li-story.js (one page per story), api/li-share.js (the share picture), api/_liw (what they share, the fonts, the island picture). vercel.json holds their two addresses.
- tools/li-weather/test_news.mjs + fixtures: the reader checked against real bulletins saved on Jan 1 2027. Run it before every push.
- tools/li-weather/check_build.mjs: proves the site build leaves the pages alone. Run it before every push.
- Never end a web address with "/" before a quote inside the .html files (the site build cuts it).

## Review history: the Radar screen (Jan 2 2027)
- Blind review 1 (12:34 AM), real-link pictures, Islandwide's radar page as the bar: "fix", 8 items. Beats the bar: pass overall. Fixed the same night: the lavender radar film, the key, the camera window, sheets that half-covered the screen, alert start times, a sources note, the key folded. Held back: the satellite layer. Not done: rain, mix and snow radar colors; count bubbles for cameras (Matt's pick).
- What the bar does better (reviewer 1): rain, mix and snow color key; a street map with road numbers and town names; step and drag radar controls (drag is now built); store apps.

## Review history (Jan 1 2027)
- Blind review 1 (9:27 PM): fix, 8 items. Blind review 2 (10:12 PM): fix, 8 items; it judged the first and last screens stronger than Islandwide's. Two passes is the limit.
- Open after review 2 (Matt's calls and later work): overlapping or unnamed radio rings; temperature tags on camera counts on small maps; cameras as dots or counts on a computer; a pale triangle in the depth data far east; no Piets line mid-page on the phone website; one-scale radar key.

## Traps (Jan 1 2027)
- The site build swaps the Piets menu bar and footer into any page with both a header tag and a footer tag: the pages use div role=banner and div role=contentinfo.
- A mask or filter on a parent switches off the backdrop blur of the glass inside it. Never mask a box that holds glass.
- Give every grid item an explicit column, or moving one item pushes another into a new column (map mode broke this way).
- Map markers get an inline opacity from the map engine: hide them with visibility, not opacity.
- Chrome's own video player fails on some state streams: the page falls back to hls.js, then to the newest still picture.
- The share picture maker (@vercel/og) counts width and height WITHOUT the padding, and it needs .ttf fonts (not .woff2).
- On a phone the page is one column: a glass block there must stretch. `align-self:start` let one wide table widen the whole page.
- `[hidden]` must win over buttons that set their own display (one rule at the top of the News styles).
- Never give a block the id that a menu link points at (`#news`): the browser jumps to it on its own.
- The map's own land picture is the layer named `sat`. The live weather satellite layer is `goes`. A second `sat` would hide the land.
- NEVER run `npm run build` inside the repo folder: it rewrites 59 tracked files in public/. Run only tools/li-weather/check_build.mjs.
- A map box must not use the map engine's close-on-click: the old close fires right after a new box opens on the second click. layers.js closes it itself.
- Opening the very same address again does not reload the page: add `?v=2` to see a new build, and check that the running page has it.
- A white "clouds" layer made from the infrared satellite picture was tried and dropped: on a cold clear night the ground reads as cloud (Jan 1, 11:55 PM: clear-sky stations read 147 to 175 on the grey scale, cloudy ones 155 to 191).
- A test in Matt's browser changes HIS saved towns and layer choices. Put them back (remove the added town, remove `liw2_layApp`).
- The preview opens only for a signed-in Vercel user. Making a public copy of the pages to get around that is not allowed. Ask Matt to sign in, or mark the real link NOT CHECKED.

## Anti "vibe coded" checks used (researched Jan 1 2027)
- Every choice above has a reason that is about THIS client. No Inter, no purple gradient, no three matching cards, no glow badges, no gradient words.
- The real product is on screen (live map, live numbers), not a picture of one.
