# LI Weather v2: DESIGN.md (second design, Jan 1 2027, "South Shore glass")

Client: Long Island Weather & Storm Center (Nick). Built and hosted by Piets Technology Solutions, 631-871-5957.
The first v2 look (dark slate night map, orange accent, Big Shoulders type, moving camera) was rejected by Matt on Jan 1 2027 and is gone. Nothing of it may come back.

## The one idea
The real island is the picture, and the weather is told on it. The words start just below the ocean shore, wherever the island lands on that screen. Everything else is clear glass floating on the Atlantic.

## What Matt asked for (his words decide)
- "completely different design way better" than Islandwide Weather; "glossy menu and background"; "MAKE SURE THIS A REALISTIC BACKGROUND"; "NO FAKE BS"; not his colors; 1 of 1; weather niche; everything live; map seen at once; type a town or several.

## Picture
- Land: NASA HLS Sentinel-2, clear day 2026-09-08, GIBS tiles (Level12 set, zoom 9 to 11 by screen). Drawn ONCE into one canvas before it is shown. Deep water in that product is black: black becomes see-through.
- Sea: CSS, in real Atlantic colors: #1b84a0 (sunlit shallows) to #10648a, #0b4a6e, #07324f (deep). A light ripple texture at 55% soft-light. A pale shoal glow (#a8f3e2) hugs the coast.
- Always day-lit. Never the dark night grade. Never a black map with dots.
- Mild tilt only (24 degrees, 14 on phones). The picture never flies, sways or re-renders. The only things that move by themselves: the radar loop, the live camera video, the LIVE dot.

## Color
- Ink: white, 86% and 68% white for second and third level.
- One accent: highway-sign yellow #ffd84a with ink #13242e. Used for: the town pin, the main button, the active thing, the sun, alert signs.
- Live red #ff4a38 only for the LIVE dot. Rain blue #a6e0ff only for precipitation numbers.
- Temperature bars use the temperature scale (periwinkle, sky, mint, yellow, orange, coral).
- Banned here: Piets navy, cyan and purple; Area Watch amber and brown; the rejected slate and orange; Islandwide's navy, teal diamonds, lighthouse and mascot.

## Type
- Overpass (variable, self-hosted /li-weather/overpass.woff2). It is drawn from US highway signs: roads, cameras and storm travel are this product.
- Display 900, tight tracking (-0.015 to -0.04em). Data and labels 700 to 800. Body 500 to 600. Tabular numbers everywhere.
- Brand lockup in type only until Nick sends a logo: LONG ISLAND WEATHER (900, caps) over & STORM CENTER (700, caps, tracked, yellow).

## Glass
- Clear and glossy, never grey, never foggy, never khaki over land: ONE sea-teal tint rgba(6,76,92,.52) under a white sheen (20% to 5% to 9%), backdrop blur 26px + saturate 1.15 + brightness 0.94, 1px white edge at 28%, bright inner top edge, a diagonal sheen, a deep soft shadow. Inner wells: rgba(4,48,60,.45). The opened camera sheet is almost solid (rgba(6,62,76,.93)).
- Radius 26px for cards, full pills for bars, chips, buttons and the town box.

## Layout
- Website, wide: glossy pill menu bar (brand, 4 links, the town box) that slips away on the way down and pops back on the way up. Three columns under the island: "Right now" card (left, below the south shore), the centered headline block (LIVE pill + alert sign, giant temperature, 2 to 4 giant words, one small line), "Live near" card (right: live camera video, scanner, layer chips, radar). Full-width forecast deck at the bottom: hour by hour (12 at a time, a two-button pager to 24, temperature curve, rain chance, wind) and 7 days (day word, rain chance, high, range bar, low). A rain or snow picture shows only once the chance reaches the same mark the headline uses (45% by the hour, 35% by the day). Then the Piets credit and a glass footer on the same sea.
- Narrower: island on top, everything stacks under its shore. The town box moves under the headline.
- App: the same parts in a phone: glass top bar, island strip, now block, forecast, live card, facts, credit; glass tab bar (Weather, Radar live; News, Marine, More come next).
- Content is centered. Nothing covers the island except the menu bar.

## Always on the page
- Nick's name only. Piets credit on every screen: "Built by Piets Technology Solutions · 631-871-5957", the watermark on camera pictures, the footer credit and the short AI note. Never "sponsor", "ad" or "licensed".
- Sources line (NWS, NOAA, NASA, NY 511, OpenStreetMap). No sample data anywhere.

## Small rules that came out of the blind review (Jan 1 2027)
- A tag or pin that would sit under the menu bar hangs below its spot instead. Tags and pins step aside while the page is scrolled, so words never run over them.
- The featured camera is the clearest picture within 8 miles of the town; glare counts against a picture. The LIVE chip sits bottom left, off the camera's own caption. Once a camera is showing, the order never changes under it.
- Camera dots are thinned on a grid; at most 5 camera pins, never stacked.
- The big number always has clear space above it (the alert sign must never touch it).
- App: the scrolling content fades out under the top bar and the tab bar.
