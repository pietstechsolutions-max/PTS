# LI Weather v2: the one look (app and website share it)
Client: Long Island Weather & Storm Center (Nick). Built by Piets Technology Solutions, 631-871-5957. Made with AI help.

- Background: ALWAYS the real island, never drawn. Day = NASA HLS satellite photo, clear day Sept 8 2026. Night (after sunset) = the same photo with NASA Black Marble's real city lights. Close up = USGS aerials. The page's scroll flies the camera. No painted sky, no drawn rain, no stock photos.
- Glass: clear and glossy, slate tint rgba(18,44,52,.52), white top edge, blur 16px.
- Colors: storm steel (from his Facebook cover photo), white, one hot accent #ff5a36, ice #a9ecdd for rain and snow. NEVER Piets navy/cyan/purple, Area Watch amber, v1 navy, a lighthouse or a mascot.
- Type: Big Shoulders (numbers and headlines), Hanken Grotesk (text). Self-hosted in public/li-weather.
- His Facebook profile picture is a stock image with a Dreamstime watermark: never use it as the logo. The split sun/ice/bolt mark is a stand-in until he sends or approves one.
- Piets mark: on every screen (app tab bar, website corner and footer, every camera picture).
- Everything is live. If a source fails the page says so; nothing is ever filled in.
- Client name, links and the scanner switch are settings in client.js.

Sources allowed for business use: NWS, NOAA radar (opengeo.ncep.noaa.gov), NASA GIBS, USGS. NOT allowed: RainViewer (personal use only), EOX Sentinel-2 cloudless (paid license), Open-Meteo free tier (non-commercial).
Build: python3 tools/li-weather/build.py, node tools/li-weather/check_build.mjs, python3 tools/li-weather/test_mock.py. Never end an address with "/" before a quote.
