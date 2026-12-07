# Piets Client Hub (fresh build, December 2026)

One sign-in on pietstechsolutions.com for a client's cameras and devices, website, bills and support tickets,
plus an office side for the owner and techs. Built new. It does not use the old `server/` portal.

## What is in here

| Part | What it does |
|---|---|
| `hub/app/` | The screens (plain JavaScript, no framework, no new packages). Opens at `/hub`. |
| `hub/api.js` | Every hub address in one place (`/api/hub?__p=...`). Who may see what is decided here. |
| `hub/core.js` | The rules: sign-in codes, late-payment steps, pause and restore, tickets, invoices, plans. |
| `hub/review.js` | Demo review: a client looks at a demo page, points at things and leaves notes. The owner decides. |
| `hub/db.js` | The data. Practice and tests use Node's built-in SQLite. The live hub uses a hosted libSQL database over HTTPS. |
| `hub/seed.js` | Example people for practice mode only. Never runs on the live hub. |
| `api/hub.js`, `api/hub-daily.js` | The two website functions: the hub itself, and the daily check. |
| `hub/preview/` | Builds the click-through preview (recorded example answers, no server). |
| `hub/test/` | 10 tests. `npm run test:hub` |

## Try it on a computer

```
npm run hub        # http://127.0.0.1:8880/hub  (practice mode: example data, nothing is sent or charged)
npm run test:hub
```

In practice mode the sign-in code is shown on the screen, so no phone is needed. Example sign-ins:
`631-555-0100` (client), `631-555-0103` (late), `631-555-0104` (paused), `office@example.com` (owner), `tech@example.com` (tech).

## How it keeps people safe

- No passwords. A 6-digit code by text or email, good for 10 minutes, 5 tries. Only a fingerprint of the code is stored.
- Camera passwords are never stored. There is no place in the data to put one. Clients open their cameras on the maker's own page or app.
- A client sees the last 4 of a serial number, never the whole thing, and never the office's private notes.
- A tech sees clients, devices and tickets. Never money, billing or settings.
- Practice mode cannot run on top of a real database, and it stays shut on the website's host unless `HUB_PRACTICE=1` is set by name.
- The live hub refuses to start half set up. `/api/hub?__p=health` lists what is missing.
- No default office login exists. The owner is whoever holds `HUB_OWNER_EMAIL` or `HUB_OWNER_PHONE`.

## Late payments (the owner can change the numbers in Settings)

Reminders on day 3, 7 and 12 after the due date. On day 14 the account pauses: camera and website pages lock,
billing and help stay open. The moment the bill is paid (card, or a check the owner records) everything turns back on by itself.
"Give more time" holds the pause back. Monthly plans make their own invoice once a month.

## Dual pricing (owner's rule, Dec 6 2026; the two numbers live in Settings)

- One bill, three prices. Card: the cash price + 4%, the same for any debit or credit card. Bank transfer (ACH): the cash price + 2%. Cash, check, wire, Zelle, Venmo, Cash App: the cash discount price.
- The card price is the regular price. The lower prices are discounts off it. No client screen, message or checkout line uses the word fee.
- Every bill lists the card price next to the cash price for each line and for the total, in dollars, before anyone pays. The three totals sit side by side with a button each. Nothing is added at checkout: the checkout has ONE line, at that way's own price.
- The prices show on the bill only, when someone goes to pay. The home and billing screens show the amount owed at the cash price.
- Why: New York General Business Law 518 wants the total card price posted in dollars before the sale and allows a card price posted next to a cash price. The card brands treat "card price posted, discount for cash" as a cash discount, and "cash price posted, percent added at checkout" as a surcharge (3% cap, credit cards only). Not legal advice.
- Inside the hub the difference is stored apart (`payments.fee_cents`, the hub's own name for "how much this price was above the cash price"), so a bill is always paid in full by its own amount.
- Not checked by a lawyer: whether New York's "no more than your card cost" limit can reach a cash discount. The card processor must be told the business runs dual pricing.

## Demo review (owner's ask, Dec 6 2026)

The office adds a demo page to a client (one `.html` file, 3 MB at most) and opens it for 24 hours. The client is told, signs in,
and sees the demo with a notes panel beside it.

- Point At Something: the client presses the button, taps any part of the page, picks what is wrong (Text, Picture, Color Or Background, Layout, Something Else) and says what should change. A numbered pin stays on that spot.
- Anything Else: notes that are not about one spot. Add This, Change This, This Is Missing.
- Send My Notes To Piets: the office is told. Until then a note is a draft the client can still take back. After that it is the owner's call.
- The owner decides every note: Approve, Decline, later Mark Done. A tech can look and cannot decide. Nothing on the demo changes by itself.
- Before and after: a fixed page is added as After and waits beside Before. The client keeps seeing Before until the owner presses Use The New Version. Keep The Old One files the new page away. The page that loses is kept in `demo_old`, never deleted.
- Time and blocking: 24 hours by default, Add 24 Hours stretches it, Block Access Now shuts it at once. When the time is up or the demo is blocked, the page pass stops working the same second and the client sees a closed screen with the phone number.
- Safety: the demo runs in a boxed-in frame with its own empty origin (`sandbox allow-scripts`, no network except pictures and fonts, no forms, no pop-ups). It cannot read the hub's sign-in. The page is served by `/api/hub?__p=demo-page&t=<pass>`; a pass is good for 30 minutes and only for that one page.
- One file per demo for now. A demo made of many files needs its pictures and styles folded into the one file first.

## Switching it on for real clients (settings on the website host, typed by the owner, never stored in this repo)

| Setting | What it is |
|---|---|
| `HUB_DB_URL`, `HUB_DB_TOKEN` | The hosted libSQL database |
| `HUB_SECRET` | A long random string, 32 characters or more |
| `HUB_OWNER_EMAIL` or `HUB_OWNER_PHONE` | Who the owner is |
| `HUB_BASE_URL` | `https://pietstechsolutions.com` |
| `SMTP_USER`, `SMTP_PASS` and/or `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER` | How sign-in codes and alerts go out |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Card payments, straight to the owner's own account. Webhook address: `/api/hub?__p=stripe/webhook` |
| `CRON_SECRET` | Lets the daily check run |

Without the card settings, clients still see their bills and the owner records checks and cash. Nothing can be charged.

## Not proven yet (say so, do not guess)

- Never run against a real hosted database, a real card account, real texts or real email. The test stands a look-alike database in their place.
- Never deployed to the website host. The deep-link rule (`/hub/...` opens the app) and the daily timer in `vercel.json` are untried there.
- Demo review was driven in a headless browser against the practice hub and in the click-through preview. It has never run on the website host; the frame rule in `vercel.json` (`frame-src 'self'`) is untried there.
- ENS has no confirmed web sign-in page, so ENS clients get app steps. Live view inside the hub needs a Piet Box streamer at the site. That part is not built.
