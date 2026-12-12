# Piets Client Hub: DESIGN.md (the approved look)

Written Dec 7 2026 from the hub as it stands on the preview (artifact FKjcBeEMj2rKNeHekrMuzt), the look Matt said to keep: "I like the background and the layout. Do not change them." Every later change to the hub reads this first. New screens use these pieces; nothing here is reused on a client site.

## The world
- Every page sits on a real, sharp photo from the Piets website's own scenes (`/assets/cine/sc/*.webp`), picked per page in `app/field.js` (PICS): Home aerial, Cameras turret, Website lbiz, Billing fin_desk, Support mount, Account door, office pages office/apt/nf_cable/rack, signed out phone, Terms and Privacy office. A soft dark wash sits on top (`body::after`) so white text reads.
- Big hero per page: a small mono kicker with a short cyan-to-purple rule, then a huge white Bricolage headline (`.head h1`, up to 92 px, text shadow, no gradient text), one line under it. Everything centered.

## Colors (CSS variables in `app/hub.css`, second `:root`)
- Ink on glass `#f4f7ff`, muted `#aebde0`, links `#8fe3ff`.
- Buttons: `--btn-bg` 100deg `#0a8fe8` to `#016FD6` to `#7A3DFF` (Piets palette B), white text. Ghost buttons: white text, 40% white outline.
- Glass panels: `--glass` 160deg navy-blue to indigo to violet at about 60% with blur 18 to 24 px, 1 px white 16 to 20% border, inset top highlight. Solid fallback `--glass-solid` when blur is off (`.fx-lite`).
- States: good `#2EE59D`, warn `#ffd166`, bad `#ff8a93`, info `#8fe3ff`, each on a 13 to 16% tint.
- Bills and invoices (`.doc`, `.way`) are white paper with navy ink, on purpose: a bill reads like a bill.

## Type
- Display: Bricolage Grotesque 700/800. Body: Inter. Labels and numbers that people copy (codes, serials, Wi-Fi names, passwords): JetBrains Mono 500.

## Pieces
- Top bar: logo (goes home) left, glass pill with "24/7 631-871-5957" and the avatar right.
- Tabs: a glass pill of tabs under the top bar on computers (one row up to 6 tabs, tighter between 641 and 980 px); a glass bar fixed at the bottom on phones.
- Panels and device cards: rounded 20 to 24 px glass; content centered; side-by-side cards top-aligned (no stretched empty glass).
- Sheets (code check, pay box, Change Wi-Fi): a centered glass card on a blurred dark wash, pulse icon on top, one main button, a small Cancel.
- Footer: the logo mark, "Questions? We're Here 24/7.", the big phone, Call / Text / Email buttons, the company line, Terms and Privacy, the AI note, and the giant PIETS wordmark. No hard color band.

## Rules
- Centered everything. Phone numbers never split across lines (`.nb`).
- Plain words; every error ends with "Stuck? Call or text 631-871-5957."
- No new fonts, no stock icons (icons are the hub's own line SVGs in `app/ui.js`), no prices for Piets services.

## Glass (v23, rebuilt Dec 10 2026; the same recipe as the website's v21 bars in one.css)
Matt, Dec 8 2026: "all the boxes ... glassy, not the bright blue". This replaces the Buttons and Glass panels lines above.
- Sheen `--g-sheen`: linear-gradient(180deg, rgba(255,255,255,.16), rgba(255,255,255,.035)).
- Tint: rgba(6,16,48,.5) on panels; .62 on sheets.
- Edge `--g-edge` (1 px, border-box): linear-gradient(120deg, rgba(255,255,255,.55), rgba(255,255,255,.1) 36%, rgba(2,215,245,.42) 70%, rgba(255,255,255,.32)).
- Blur `--g-blur`: blur(20px) saturate(170%). Shadow `--g-shadow`: 0 18px 48px rgba(1,6,30,.42), inset top light rgba(255,255,255,.3).
- Buttons `--g-btn`: white sheen 20% to 4%, cyan tint rgba(2,150,210,.22) over rgba(4,12,40,.68), edge white 75% to cyan. Quiet (ghost) buttons: the same glass with a white edge. White words with a soft shadow.
- Selected pills, tabs and switches: lit glass `--g-lit`. Inputs: rgba(4,10,36,.55) with a 26% white edge, cyan on focus.
- No blur on slow screens (`.fx-lite`) or with Reduce Transparency: the tint goes to about .9.
- Bills (.doc, .way): glass with light words since v24 (Dec 11 2026, Matt: "everything glassy"). A printed bill still prints white with dark ink.
- Checked Dec 10: sign-in at 1440 and 390 only.
- v24, Dec 11 2026: every client and office screen opened in practice mode at 1440 and 390 (36 screens). Fixed: bill words unreadable on glass, white Ways To Pay cards, solid blue chat bubbles, dark red paused note, solid blue step numbers and avatar. Measured after: 0 solid white or bright blue boxes, 0 dark words on glass. "Coming Soon" on the card and bank price is now a Call 631-871-5957 button (paying in the hub stays off until Square is switched on). The four tiles above the sign-in box now take you to the sign-in box.
