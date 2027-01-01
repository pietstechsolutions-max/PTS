# Piet Area Watch: build and test notes

Saved Jan 1 2027 by Claude for Piets, so the next chat does not start blind.
Nothing in this folder is served on the website. Only `public/` is.

## The one page
- Link (private preview, opens only where Matt is signed in to Vercel): https://pts-git-area-watch-preview-pts12.vercel.app/area-watch
- File people open: `public/area-watch.html` (one file, no frameworks).
- It is made from `template.html` + `cams_county.json` by `build.py`.
- Branch: `area-watch-preview`. Never touch `master`. Go live only when Matt types "go live".

## Build and test
```
python3 tools/area-watch/build.py        # writes public/area-watch.html
npm install --prefix tools/area-watch leaflet
python3 tools/area-watch/test_mock.py    # every button, computer + phone size.      Must end with: ERRORS: []
python3 tools/area-watch/test_phone.py   # 5 phone sizes with touch, sideways, tablet. Must end with: PHONE ERRORS: []
xvfb-run -a -s "-screen 0 1500x1100x24" /usr/bin/python3.12 tools/area-watch/test_webkit.py   # Safari's engine family. Must end with: WEBKIT ERRORS: []
```
All three use a FAKE scanner server and fake map data (`mock_server.py`). Map pictures and the brand fonts do not load in the test box, so its screenshots show a blank map.
- `test_phone.py` is Chrome made to look like a phone (touch, phone sizes). It is not a real iPhone.
- `test_webkit.py` runs the page in WebKitGTK, the same engine family as Safari. It is not Apple's Safari: no touch, and sound and video use different parts. What it needs is at the top of the file.
None of them proves the real link works. For that, open the real link in a real browser and press Listen live.

## Phone layout (added Jan 1 2027, about 8 AM)
- Under 700px wide the panel is a sheet at the bottom with 3 sizes: `peek` (mini player: what is playing + Listen live / Stop, most of the screen is map), `half` (first look), `full` (search). `sheet()` sets it, `PAW.sheet` reads it.
- The handle (`#grab`) says what a tap does. Tap: half <-> peek. Swipe up / down: bigger / smaller.
- Tapping the search box opens the sheet fully, so the town list fits above the phone keyboard. Picking a town goes back to half.
- Tapping a dot on the map shrinks the sheet to the mini player so the pop-up (camera video) has room. Corner map buttons hide while a pop-up is open.
- Map buttons (zoom, satellite / street) are top right under the bar on every screen. On a computer they used to sit hidden behind the color key.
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
- Cameras: `loadRoad()` (NY 511 feed, live HLS video, every 10 min), `liveCams()` and `moreCams()` (plate readers from OpenStreetMap through Overpass mirrors, every 30 min; `cams_county.json` is the built-in list, 401 points pulled Jan 1 2027).
- Phone sheet: `PH()` (phone layout?), `sheet()`, `#grab`, `#scroll` (the part that scrolls; `#panel` itself no longer scrolls).
- Test hook: `window.PAW`.

## Checked on the real link (Matt's PC, Chrome, Jan 1 2027, 1:32 to 1:49 AM)
Loads, connects, 336 channels, live calls play, past calls list and play, town search (Patchogue, Commack, Montauk, Bellport, Lindenhurst, Southold), live road-camera video, plate readers re-checked live, a wrong server address shows a clear message.

## NOT CHECKED
- THE REAL LINK after the Jan 1 8 AM phone and Safari changes. This chat could not open it (the cloud browser only gets the Vercel login page, and no Chrome was linked). Checked only with the fake server: Chrome at computer and phone sizes, and WebKit.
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
- The radio comes from someone else's server (suffolkscanner.com). Before a public launch, get the owner's OK or use Matt's own server.

Much of this was prepared with AI. Matt does his best to keep it right. Spot a mistake? Tell Matt (631-871-5957).
