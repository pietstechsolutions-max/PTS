# Piet Area Watch: the look (DESIGN.md)

Written Jan 1 2027 for the v6 preview. Read this before changing anything a visitor can see.
Status: **v6 preview, waiting for Matt's "go".** Nothing here is approved until he says so.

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
| Page behind the map | `#0b0d12` |
| Text | `#F4EEE8` |
| Soft text | `rgba(244,238,232,.7)` |
| Glass card | `rgba(14,16,22,.6)` under `linear-gradient(180deg,rgba(255,255,255,.1),rgba(255,255,255,.02) 38%)` |
| Glass blur | `blur(22px) saturate(160%)` |
| Glass edge | `1px solid rgba(255,255,255,.24)`, inner lines `rgba(255,255,255,.14)` |
| Shadow | `0 22px 60px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.16)` |
| Amber (labels, links, the brand word) | `#FFB066` |
| Main button | `linear-gradient(135deg,#FFBE7A 0%,#F2923F 55%,#E0742A 100%)`, text `#2A1404` |
| Good / warn / bad | `#5BE49B` / `#FFC46B` / `#FF8F80` |
| Times and plate readers | `#D8C4FF` (soft violet, dots only, never a glow) |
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

## Layout
Computer (1000px and wider)
- Top: one floating glass pill bar (52px): PIET Area Watch, "Live radio + live cameras", the on-air pill, the phone number.
- Left: the control panel (380px): search, towns, the live scanner card, missed calls, cameras, server.
- Bottom: the live camera strip (real pictures, nearest first, refreshed every minute). "Hide" shrinks it.
- Right: the detail panel (420px) slides in when a camera or plate reader is picked. The strip and map buttons move out of its way.
- "See every live camera" opens the camera wall: near your towns / Long Island / all of New York, with a search box.

Tablet (701 to 999px): same, but the camera strip moves inside the left panel.

Phone (700px and under)
- The control panel is a bottom sheet with 3 sizes (mini player, half, full).
- The detail panel is a bottom sheet too and takes the place of the main sheet while it is open.
- Map buttons sit side by side under the bar.

## The map
- 3D engine: MapLibre GL JS 5.24.2 (one-file build from jsDelivr). Satellite picture (Esri World Imagery) + place labels; "Street map" switches to OpenStreetMap.
- Tilt 48 degrees on a computer, 36 on a phone. A slow drift of the heading on computers only; it rests after any map gesture.
- Picking a camera flies in close and tilts to 58 degrees (45 on a phone).
- No 3D graphics on the device: the flat map (Leaflet 1.9.4) takes over with the same pictures, dots and taps.
- Dots: live road cameras are amber with a white ring. Plate readers are soft violet. The picked spot gets a ring.

## The detail panel (the "context")
Live road camera: live video (falls back to the newest still picture), name, town and county, road, who runs it, what you are seeing, the source, Street View / Directions / NY 511, a button to add that town's radio, and the closest other live cameras.
Plate reader: a real aerial close-up of the spot with the direction it points, maker, "Live video: None. Nobody publishes it.", what it does in plain words, Street View / Directions / OpenStreetMap, closest live road cameras.

## Footer
No separate band. The last lines of the left panel carry the 24/7 line, Piets Technology Solutions, 631-871-5957, the data credits and the small AI note.

## Screenshots of the look
Made by the tests into this folder (`shot_*.png`, fake data, not saved in git). Real-data views are checked through a public mirror of the GitHub file, because the Vercel preview link only opens where Matt is signed in.

Much of this was prepared with AI. Matt does his best to keep it right. Spot a mistake? Tell Matt (631-871-5957).
