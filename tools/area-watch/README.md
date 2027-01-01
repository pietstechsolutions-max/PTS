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
python3 tools/area-watch/test_mock.py    # must end with: ERRORS: []
```
The test uses a FAKE scanner server and fake map data, at desktop (1280x860) and phone (390x844) size.
It does not prove the real link works. For that, open the real link in a real browser and press Listen live.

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
- Test hook: `window.PAW`.

## Checked on the real link (Matt's PC, Chrome, Jan 1 2027, 1:32 to 1:49 AM)
Loads, connects, 336 channels, live calls play, past calls list and play, town search (Patchogue, Commack, Montauk, Bellport, Lindenhurst, Southold), live road-camera video, plate readers re-checked live, a wrong server address shows a clear message.

## NOT CHECKED
- Other apps to compare (Matt: "compare to other apps"): the Rdio Scanner app, ThinLine Radio, OpenMHz, Broadcastify.
- A real phone, a Mac, Safari, Firefox.
- A second real Rdio Scanner server (only a fake one in the test). Lead, NOT CONFIRMED: a RadioReference forum post names public Rdio Scanner networks in Ohio (AlertPage, Homegrown Alerts).
- Servers that ask for an access code.

## Known limits
- An https page can only open `wss://` servers. A server on plain http (no https) cannot be reached from this page. It would need a small relay server. Whether Vercel can run one is NOT CONFIRMED (check vercel.com/docs for WebSocket support); host and price NOT CONFIRMED.
- Live Flock video is not public anywhere. Only camera locations are (OpenStreetMap / DeFlock). Do not chase it.
- The radio comes from someone else's server (suffolkscanner.com). Before a public launch, get the owner's OK or use Matt's own server.

Much of this was prepared with AI. Matt does his best to keep it right. Spot a mistake? Tell Matt (631-871-5957).
