# Piets Client Hub (fresh build, December 2026)

One sign-in on pietstechsolutions.com for a client's cameras and devices, website, bills and support tickets,
plus an office side for the owner and techs. Built new. It does not use the old `server/` portal.

## What is in here

| Part | What it does |
|---|---|
| `hub/app/` | The screens (plain JavaScript, no framework, no new packages). Opens at `/hub`. |
| `hub/api.js` | Every hub address in one place (`/api/hub?__p=...`). Who may see what is decided here. |
| `hub/core.js` | The rules: sign-in codes, late-payment steps, pause and restore, tickets, invoices, plans. |
| `hub/db.js` | The data. Practice and tests use Node's built-in SQLite. The live hub uses a hosted libSQL database over HTTPS. |
| `hub/seed.js` | Example people for practice mode only. Never runs on the live hub. |
| `api/hub.js`, `api/hub-daily.js` | The two website functions: the hub itself, and the daily check. |
| `hub/preview/` | Builds the click-through preview (recorded example answers, no server). |
| `hub/test/` | 9 tests. `npm run test:hub` |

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

## Fees by way of paying (owner's rule, Dec 6 2026; the numbers live in Settings)

- Card: 4%. Bank transfer (ACH): a smaller fee, starting value 1% (NOT CONFIRMED). Cash, check, wire, Zelle, Venmo, Cash App: no fee.
- Every bill shows the full price in dollars for each way to pay, before anyone pays. Nothing is added at checkout. That is how New York's card-fee law (General Business Law 518) wants it shown.
- The fee is stored apart from the bill amount (`payments.fee_cents`), so a bill is always paid in full by its own amount.
- Open before cards go live: New York says a card fee may not be more than the card company charges the business, Visa caps a credit card fee at 3% and allows none on debit or prepaid cards, and the hub cannot tell debit from credit yet. Not legal advice. Ask the card processor.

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
- ENS has no confirmed web sign-in page, so ENS clients get app steps. Live view inside the hub needs a Piet Box streamer at the site. That part is not built.
