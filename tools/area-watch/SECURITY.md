# Piet Area Watch: security check of the page code

Piets Technology Solutions Inc | 631-871-5957
(Much of this was AI-generated. Matt does his best to keep it right. Spot a mistake? Tell Matt so he can fix it.)

Jan 1 2027. A read-only check of this page's own code (`template.html`, `build.py`, the built page). It is a code check, not legal advice.
Each finding started as the claim of one review agent and was checked by a second one. Both are models: read the code at the named place before relying on either.

## The short version
- Checked: v9 (commit 3312a45). Fixed in: v9.1 (the commit that added this file).
- Found in this page: 0 critical, 0 high, 2 medium, 3 low, 1 weak spot that needed another failure to matter.
- All 6 are fixed, and each fix has a test that fails on the old page.
- Nothing was found that lets outside text run as code in the page.

## What was found, and the fix
The page shows data from other people's computers: the radio server, New York's road camera feed, OpenStreetMap, the US Census. The question asked of every line was: what can each of them make this page do?

| # | How bad | What could happen (v9) | The fix (v9.1) | Test |
|---|---|---|---|---|
| 1 | Medium | Anyone with a free OpenStreetMap account could tag one plate reader with a direction like `0-1000000000`. The page then drew 125 million points and the tab froze or crashed, for every visitor, on every visit. | `dirs()` takes only plain compass numbers, 0 to 360, at most 6 for one camera. `wedge()` can never take more than 60 steps. `addOv()` takes at most 20,000 cameras in one answer. | `hostile()`: the fake map data always holds two wild directions. The v9 page crashed on it. |
| 2 | Medium, only if a later data pull went wrong | `build.py` wrote the built-in camera list straight into the page's script. A `<` in that list (from a map tag) could have closed the script and run as code. Today's list holds none. | `build.py` writes only the four known fields, in known shapes (numbers, digits `;` `-`, one maker letter), and a `<` can never appear. | The build prints the count; `check_build.mjs` still passes. |
| 3 | Low | The radio server could freeze the tab with one reply: a channel name 160,000 characters long took 8.4 seconds to clean, and audio could claim a size of gigabytes. | `cleanCfg()` trims the channel list (at most 400 systems, 5,000 channels each, names 160 characters, plain types). Messages over 40 million characters are not read (`MSGMAX`). `bytesOf()` refuses audio over 12 MB or in the wrong shape. | `hostile()`: bad lists, a non-list, giant names, giant audio. |
| 4 | Low | "Missed Something?" played any old call the server pushed, even after Stop. | Only the one call the visitor asked for plays (`hask`), and Stop also closes that line. | `hostile()`: a call nobody asked for. It played on the v9 page. |
| 5 | Low | Road camera picture and video addresses were used from any https address the feed named, this website's own address included. | `web()` + `homeNet()`: only plain https, never this website, never an address with a name and password in it, never a computer on the visitor's own network (their router, their cameras). Feed text is cut to length, places must be on the globe. | `hostile()`: 8 bad cameras in the fake feed, all dropped. |
| 6 | Weak spot | The US Census town lookup answers only as a script, and it ran inside the page. Whoever controls that answer could have run code in the page. | The script now runs in a locked, empty frame (`census()`): it cannot touch the page, its storage or the site. It hands back data, which is read as text. | Chrome test (plate-reader details) and Safari-engine test (`test_webkit.py`). |

## Checked and found fine
- Every name from a server or a feed is written as text. The page has no `innerHTML`, `eval` or `document.write`.
- Links are built from fixed text and numbers only.
- The map libraries and the video player are pinned to exact versions and fingerprint-checked.
- No key, password or token is in the code. `ESRI_KEY` is empty. (When set, it is a browser key that Esri locks to the website's address: it is meant to be seen.)
- The page has no form. It sends nothing about the visitor anywhere. Towns, the server box and settings stay in the visitor's own browser (`paw:*`).
- The page reads nothing from its own address, so a crafted link does nothing.
- The site build adds one line to this page (`/assets/js/fieldhq-intake.js`). The reviewer read it: it takes no outside input.

## Piets list
- Keys or passwords in the code: none.
- Where forms send: no forms.
- Outside scripts: MapLibre GL JS 5.24.2, Leaflet 1.9.4, hls.js 1.7.5 (jsDelivr, pinned and fingerprinted); the US Census lookup (locked frame).
- Outside data: the radio server (owner's OK still needed: `GO_LIVE.md`), New York's 511 camera feed, OpenStreetMap (plate readers, town names, street map), Esri (satellite pictures: key needed for a public page).
- Pictures and fonts: no stock photos. Fonts are Poppins and Inter (open licence). The share picture (`public/area-watch-og.jpg`) is a capture of the page, so it shows Esri's satellite picture and state camera pictures. NOT CONFIRMED that both may be used as a share picture on a public page: check before go-live, or swap it for a picture without them.
- Fake reviews or quotes: none. The word "licensed": not used. A form with no privacy line: no forms.
- Access for disabled users: see the design notes (`DESIGN.md`) and the latest report to Matt. Not part of this code check.

## Still open (none is a hole today)
- **A script policy for this page.** The page has no Content-Security-Policy. One can be added at go-live as a header for `/area-watch` in `vercel.json`. It must be tried on the preview link first: a wrong policy blanks the page, and this chat could not open the preview link.
- **The radio server stays a stranger's computer.** The limits above stop it from freezing the page. It still decides what is heard. That is one more reason for the owner's OK or Matt's own server (`GO_LIVE.md`).
- **Not run in this check:** a second full pass, the dependency advisory check (it sends package names out and needs Matt's OK), live tests against real servers.

## How it was run
Skill `security-audit`, unit review: 1 reviewer, a second check, a cross-file pass for the questions the reviewer could not answer, and a second check of what that pass found. 4 agents, read-only. No code of the page was run against real servers.
