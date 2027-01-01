# Piet Area Watch: the look (DESIGN.md)

Written Jan 1 2027 for the v6 preview. Read this before changing anything a visitor can see.
Status: **v6 preview, waiting for Matt's "go".** Nothing here is approved until he says so.
A blind review (Jan 1, round 2) still said "fix". Done after it, not re-reviewed: warmer glass, soft fade at the end of scroll areas, slim scrollbars with no arrows, "LIVE" said once, no repeated town. Still open: the phone's first look gives the map about a third of the screen (so Listen live stays in view), and the tilted 3D map has not been seen with real pictures.
Round 1 asked for 7 fixes; they are in: brighter first look, a key on the map, plain dot colour, upright tablets on the phone layout, no repeated facts, camera wall polish, two-line camera names.

## Why it looks like this (Matt, Jan 1 2027, 9:07 AM)
"make this a way better layout maybe more cinematic", "im just not too happy with it including the colors",
"give it more context or something especially when i do click on a camera or get details",
"includ all traffic cameras where i can get live views".

- Colors: the Command Center warm glass (his own tools), not the navy / cyan / purple website palette. He called that palette AI slop on Network Tools v8.
- Cinematic: the map is the picture. A real satellite view, tilted like a drone shot, drifting slowly. The glass floats on top of it.
- Context: tapping a camera opens a full detail panel, not a small pop-up.

## Never
- Navy, cyan or purple glows, gradient words, glowing orbs, pulsing buttons, emoji icons, icon-chip rows.
- Demo, sample or made-up data. No stock photos. No AI pictures.
- A flat one-color background. The map imagery is the background.
- Rebuilding from zero. Restyle screen by screen and keep the radio logic.

## Colors (CSS variables in `template.html`, `:root`)
| What | Value |
|---|---|
| Page behind the map | `#10141b` |
| Text | `#F4EEE8` |
| Soft text | `rgba(244,238,232,.7)` |
| Glass card (warm smoke) | `rgba(24,20,17,.56)` under `linear-gradient(180deg,rgba(255,255,255,.1),rgba(255,255,255,.02) 38%)` |
| Glass blur | `blur(22px) saturate(160%)` |
| Glass edge | `1px solid rgba(255,255,255,.24)`, inner lines `rgba(255,255,255,.14)` |
| Shadow | `0 22px 60px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.16)` |
| Amber (labels, links, the brand word) | `#FFB066` |
| Main button | `linear-gradient(135deg,#FFBE7A 0%,#F2923F 55%,#E0742A 100%)`, text `#2A1404` |
| Good / warn / bad | `#5BE49B` / `#FFC46B` / `#FF8F80` |
| Times | `#D8C4FF` (soft violet, small text only, never a glow) |
| Plate-reader dots | `#F1F3F6` with a dark ring `#14161c` (plain light, not violet: violet read as the banned purple) |
| Police / Fire / Ambulance / Other | `#7DB8FF` / `#FF8F80` / `#5BE49B` / `#CFC7BD` |

One gradient only: the main button (Listen live, Add, Street View). Stop is the same shape in coral.

## Type
- Headings and buttons: Poppins 600 / 700. Body: Inter 15px / 1.5.
- Small labels: 11px, uppercase, letter-spacing 1.6px, amber.
- Text boxes are 16px or more on phones (an iPhone zooms the page on smaller ones).

## Shapes and spacing
- Radius: panels 28px (phone sheets 24px on top only), cards 18 to 20px, buttons and chips are pills.
- Gaps: 12px from the screen edge, 10 to 12px between cards.
- Tap targets 44px or more (chips 34px).
- Scroll areas on a computer end in a soft fade (no hard cut); scrollbars are slim glass with no arrow buttons; the chip row fades at its right edge.

## Layout
Computer (1000px and wider)
- Top: one floating glass pill bar (52px): PIET Area Watch, "Live radio + live cameras", the on-air pill, the phone number.
- Left: the control panel (380px): search, towns, the live scanner card, missed calls, cameras, server.
- Bottom: the live camera strip (real pictures, nearest first, refreshed every minute). "Hide" shrinks it.
- Right: the detail panel (420px) slides in when a camera or plate reader is picked. The strip and map buttons move out of its way.
- "See every live camera" opens the camera wall: near your towns / Long Island / all of New York, with a search box.

Tablet held upright (up to 999px wide and taller than wide): the phone layout below; the camera detail is a 480px card at the bottom right.
Tablet or phone held sideways (701 to 999px wide): the computer layout, the camera strip moves inside the left panel, and the left panel hides while a camera is open so the map stays in view.

Phone (700px and under)
- The control panel is a bottom sheet with 3 sizes (mini player, half, full).
- The detail panel is a bottom sheet too and takes the place of the main sheet while it is open.
- Map buttons sit side by side under the bar.

## The map
- 3D engine: MapLibre GL JS 5.24.2 (one-file build from jsDelivr). Satellite picture (Esri World Imagery) + place labels; "Street map" switches to OpenStreetMap.
- Tilt 48 degrees on a computer, 36 on a phone. A slow drift of the heading on computers only; it rests after any map gesture.
- Picking a camera flies in close and tilts to 58 degrees (45 on a phone).
- No 3D graphics on the device: the flat map (Leaflet 1.9.4) takes over with the same pictures, dots and taps.
- Dots: live road cameras are amber with a white ring. Plate readers are plain light dots with a dark ring. The picked spot gets a ring. A small two-item key sits on the map.
- Live pictures on the map (v7): small glass cards (112px, 92px on a phone) with the camera's real picture, its name, a red live dot and a short stem down to the camera. Never more than 16, never overlapping, never under a panel. No fake or placeholder pictures: a camera with no picture gets no card.
- Two views: Scanner (panel + strip) and Camera map (full map, a small "Find a camera" glass box top left, live view panel up to 560px wide on the right). The switch is one pill in the bar; the chosen side uses the amber fill.
- v9: pictures on the map are 124px (136px in the Camera Map view, 96px on a phone) with two-line names; a second row stands higher on a longer stem. Small pictures have the state's caption strip cropped off. The live view has a small "Full Screen" glass pill, top right. Names of things are in title case (site rule); sentences stay sentences.
- Radio areas (v8): see-through coloured circles under the dots, one colour for each police radio (blue `#5BB8FF`, lilac `#D5A6FF`, green `#62D992`); picked towns are stronger (fill 0.28, line 2.4px), the rest light (fill 0.1). Each radio's whole area is a big dashed circle with a small glass name tag. These three are data colours for the map only, never used for buttons or panels.
- v9.1: a radio area's name tag is always whole and readable. It never sits under a panel, the bar, the key, a map button, a camera picture (or the line under it) or another name tag, and never half off the screen: it moves to the nearest free spot, sideways before up or down, and hides only when there is no room near by. In the Camera Map view the map's buttons sit left of the open live view.
- v9.2: a camera picture always fills its own frame and never leaves it, on both maps. A chip that is off is dim text with a dim dot (still easy to read), never the whole chip faded. The keyboard's ring is the amber outline, on the map too.
- v9.3: a time on the page says what it measures: "checked" is when the page last fetched a picture, never the picture's age. The phone key never touches a map button.
- v9.4: a name never sits on a picture: it goes under it, inside the card. One amber button per panel, and it is the thing to do there (the live view: hear this town's radio); links that leave the page are plain and carry an arrow. The key shows every mark on the map with the mark itself, cameras on one line and the radio on the next. The map is shown only once it has a real picture (fade in, 0.6 s). On a phone nothing on the map sits under the key or the map buttons, and the map frames the towns again when the sheet moves.
- v9.6: the glass is ONE warm tint everywhere (`--card: rgba(48,35,25,.66)`): it may show a hint of what is behind it, never take its colour. On a phone the first look is half map, half sheet: the sheet ends just under the Listen Live button. One control per job: no second full-screen button on a video that has its own. An amber button has one meaning.
- Not too dark: the satellite picture is lifted a little (brightness floor 0.11, saturation +0.14; the flat map uses brightness 1.22) so water is not near-black, and the edge shading is light.

## The detail panel (the "context")
Live road camera: live video (falls back to the newest still picture), name, town and county, the road only when the name does not already say it, who runs it, Street View / Directions / NY 511, a button to add that town's radio, and the closest other live cameras. No fact box may repeat the title, the town line or the LIVE badge.
Plate reader: a real aerial close-up of the spot with the direction it points, maker, "Live video: None. Nobody publishes it.", what it does in plain words, Street View / Directions / OpenStreetMap, closest live road cameras.

## Footer
No separate band. The last lines of the left panel carry the 24/7 line, Piets Technology Solutions, 631-871-5957, the data credits and the small AI note.

## Screenshots of the look
Made by the tests into this folder (`shot_*.png`, fake data, not saved in git). Real-data views are checked through a public mirror of the GitHub file, because the Vercel preview link only opens where Matt is signed in.

Much of this was prepared with AI. Matt does his best to keep it right. Spot a mistake? Tell Matt (631-871-5957).
