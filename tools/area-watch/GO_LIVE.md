# Piet Area Watch: go-live list

Piets Technology Solutions Inc | 631-871-5957
(Much of this was AI-generated. Matt does his best to keep it right. Spot a mistake? Tell Matt so he can fix it.)

Written Jan 1 2027. Nothing here has been done to the live site. `master` is untouched. Going live is Matt's word only: "go live".

## 1. Only Matt can clear these (both are needed before the page is public)
| # | What | Why | Default if he does nothing |
|---|---|---|---|
| 1 | **The radio source.** Get the OK of whoever runs suffolkscanner.com, or say "own server". | The page plays that person's server. Nobody agreed to it. A public page on a business site that re-uses it without asking can be cut off, or worse. | Stays a private preview. |
| 2 | **A free Esri key for the satellite map.** Sign up at developers.arcgis.com (free), make an API key with "Location services > Basemaps > Static basemap tiles", lock it to pietstechsolutions.com, give it to Claude. | Esri's terms ask for the keyed service in apps like this. Free up to 2,000,000 map pictures a month. | Stays a private preview. The keyless pictures work, but are not cleared for a public page. |

## 2. Matt's choices (each has a default)
| # | Choice | Default |
|---|---|---|
| 3 | Should Google find the page? | Yes at go-live (`robots` flips to `index,follow`, the page is added to the sitemap). |
| 4 | Link to it from the main site's menu or footer? | No link at first. Matt shares the address himself. |
| 5 | The page has its own look (warm glass, Poppins + Inter), not the main site's navy look and fonts. | Keep its own look (Matt rejected the earlier colours on Jan 1). |
| 6 | Plate-reader maker names (Flock, Axis, Genetec, Motorola) show as map data. The site rule says no single brand. | Keep them (they are what the map shows, not what Piets sells). The brand line is under them. |
| 7 | The GitHub repo is public. | Leave it. |

## 3. Ready now (done on the preview branch)
- The page comes out of the site build unchanged (`node tools/area-watch/check_build.mjs`). This is the check that would have caught the black map.
- Three test runs pass on the page as the build leaves it: desktop, phones and tablets, Safari's engine. Since v9.1 the 3D map stays up for the whole run, and the fake data is hostile on purpose.
- Outside code is pinned to exact versions and fingerprint-checked.
- A map always shows (3D, then flat, then street map).
- Logo goes home. Phone number, domain and the AI line are on the page. No personal name. Title case.
- Share tags and icons are in the head. The share picture is `public/area-watch-og.jpg`.
- Security review of the page code: done Jan 1 2027. 6 things found in this page (none critical or high), all fixed in v9.1, each with a test. See `SECURITY.md` in this folder.
- Works with the keyboard alone, and pictures stay in their frames on the flat map (v9.2). See `README.md`, "v9.2".

## 4. The go-live steps (when Matt says "go live")
1. Put the Esri key in `ESRI_KEY` (`tools/area-watch/template.html`), run `python3 tools/area-watch/build.py`, check the map on the preview link.
2. In `template.html`: `robots` to `index,follow` (choice 3), footer label "v9.5 preview" to the version number.
3. Add `/area-watch` to the sitemap list in `scripts/build-blog.js` (choice 3).
4. Run: `node tools/area-watch/check_build.mjs`, then the three tests with `AW_PAGE` set to the built page.
5. Push `area-watch-preview`. Open this compare page: github.com/pietstechsolutions-max/PTS/compare/master...area-watch-preview . Matt presses Create pull request, then Merge. Vercel puts it live.
6. Check the live page from outside, logged out: map, one camera, Listen Live, a phone.
7. Optional, after it is live and checked: a script policy (Content-Security-Policy) for `/area-watch` as a header in `vercel.json`. Try it on the preview link first: a wrong policy blanks the page. See `SECURITY.md`, "Still open".

## 5. NOT CHECKED
- Matt's exact preview link (it needs his Vercel sign-in). Checked instead: the real site build of each commit, and real data through a public copy of the same file.
- The 3D tilted map with real satellite pictures on a real graphics card.
- A real iPhone, Safari on a Mac, Firefox, a real Android phone.
- A real screen reader (VoiceOver, NVDA).
- The keyed Esri service (no key yet).
- The real US Census answer through the locked frame in a real browser, in one go. (The real answer's shape was read, and the locked frame passes in Chrome's and Safari's engines with a fake answer.)
- Whether the share picture may show Esri's satellite picture and state camera pictures on a public page (`SECURITY.md`, Piets list).

## 6. Known limits (true today)
- Live road cameras come from New York State's 511 map feed. It needs no key, but it is the state site's own feed and could change without notice. The official 511NY API needs a free key and a small server to keep the key private.
- The street map option uses OpenStreetMap's own picture server (fine for light use, no guarantee). Town names come from OpenStreetMap's lookup first, then the US Census.
- Plate-reader spots are public community data (OpenStreetMap / DeFlock). They can be incomplete.
- The 11 beach and village cams are links to Hamptons.com pages.
- Radio areas are circles around each town's centre, not official borders.
