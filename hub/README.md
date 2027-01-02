# Piets Client Hub (fresh build, December 2026)

One sign-in on pietstechsolutions.com for a client's cameras and devices, website, bills and support tickets,
plus an office side for the owner and techs. Built new. It does not use the old `server/` portal.

## What is in here

| Part | What it does |
|---|---|
| `hub/app/` | The screens (plain JavaScript, no framework, no new packages). Opens at `/hub`. |
| `hub/api.js` | Every hub address in one place (`/api/hub?__p=...`). Who may see what is decided here. |
| `hub/core.js` | The rules: late-payment steps, pause and restore, tickets, invoices, plans, the vault for saved device logins. |
| `hub/auth.js` | Sign-in, the bank way: passwords, codes, remembered devices, invites, the extra code for risky things. |
| `hub/review.js` | Demo review: a client looks at a demo page, points at things and leaves notes. The owner decides. |
| `hub/reseller.js` | The reseller level: every address a reseller can use, and the owner's reseller tools. |
| `hub/db.js` | The data. Practice and tests use Node's built-in SQLite. The live hub uses a hosted libSQL database over HTTPS. |
| `hub/seed.js` | Example people for practice mode only. Never runs on the live hub. |
| `api/hub.js`, `api/hub-daily.js` | The two website functions: the hub itself, and the daily check. |
| `hub/preview/` | Builds the click-through preview (recorded example answers, no server). |
| `hub/test/` | 27 tests. `npm run test:hub` |

## Try it on a computer

```
npm run hub        # http://127.0.0.1:8880/hub  (practice mode: example data, nothing is sent or charged)
npm run test:hub
```

In practice mode the sign-in code is shown on the screen, so no phone is needed. Example sign-ins, all with the password `Practice-2026`:
`631-555-0100` (client), `631-555-0103` (late), `631-555-0104` (paused), `office@example.com` (owner), `tech@example.com` (tech), `reseller@example.com` and `reseller2@example.com` (two resellers).

## Sign-in, the bank way (owner's ask, Dec 7 2026)

What the client sees:
- An email or mobile number and a password they pick (8 or more characters, a show and hide eye). The boxes are marked as user name and password, so the phone or computer offers to save it.
- First time on a phone or computer: one 6-digit code by text, call or email, their pick, and a Remember This Device box (90 days, set in Settings). A remembered device signs in with the password only.
- First Time or Forgot Password: type the number or email, get one code, pick a password, done. The answer looks the same whether an account exists or not.
- One more code only for the risky things: seeing a saved device password, changing their mobile number, email or password (Wi-Fi changes and the saved card use the same check when they are built). A code just typed counts for 5 minutes.
- 5 wrong passwords lock sign-in for 15 minutes. First Time or Forgot Password still works during the lock.
- A notice when someone signs in on a new device, and when the password or contact details change (sent to the old address).
- The office (owner and techs) and a reseller give a code every time. The owner's session lasts 12 hours.
- Lost everything: the owner opens Help a Client Sign In (Office > Clients), fixes their number or email if needed, and sends a setup link. The client picks their own password. Nobody else ever knows it.
- Every error says what to do next and ends with "Stuck? Call or text 631-871-5957."

Under the hood:
- Passwords are scrambled with scrypt (N=2^17, r=8, p=1, a salt per password). Codes are kept as fingerprints only. Codes by text and call are sent and checked by Twilio Verify.
- Remembered devices are a long random cookie; only its fingerprint is kept. Every session can be ended from Account or by the owner.
- Saved device logins: the user name and QR code number are plain; the password is scrambled with AES-256-GCM, tied to its own device row, the key only in `HUB_VAULT_KEY` on the website host. Factory passwords (admin, 123456 and the like) are refused, and the office must tick that the client agreed in writing. Every look is written to the log with who looked.
- A client sees only their own records: every address checks the record belongs to them. A tech sees clients, devices and tickets. Never money, billing or settings.
- Practice mode cannot run on top of a real database, and it stays shut on the website's host unless `HUB_PRACTICE=1` is set by name.
- The live hub refuses to start half set up. `/api/hub?__p=health` lists what is missing.
- No default office login exists. The owner is whoever holds `HUB_OWNER_EMAIL` or `HUB_OWNER_PHONE`, and makes their own password the first time with First Time or Forgot Password.
- Face ID or fingerprint (passkeys): NOT BUILT YET. Planned as an option in Account, off by default.

## One sign-in for everybody, and the reseller level (owner's ask, Jan 2 2027)

- One page, `/hub`: email or mobile number plus password. No second page and no "I am a" picker. The account decides what opens: the client's hub, a reseller's pages (`/hub/reseller`), or the office (`/hub/office`) for a tech and the owner.
- Four levels: owner (sees and controls everything), tech (clients, devices and tickets; never money or settings), reseller (new), client.
- A reseller adds and manages only the clients they bring on: devices, saved device logins, Wi-Fi, demo websites and tickets. A client they add gets the usual setup link and picks their own password, and the office is told so their billing gets set up.
- Their clients' tickets go to the reseller first. The owner sees every one, with a chip that names the reseller, and can answer, add a private note, move the client or shut the reseller off. A ticket about Billing skips the reseller: it goes straight to the office, never shows on the reseller's pages, and never carries the chip. The chip also goes away while the reseller is shut off.
- A reseller never gets: bills, amounts, prices, plans, the saved card, the owner's private notes (on a client, a device or a ticket), live view addresses, controller links, other resellers' clients, Piets' own clients, or any office page. For money they see one word, Paid or Late, plus Paused when the account is paused.
- Demos: a reseller can share one, add time, close it and read the client's notes. Piets builds the demo, decides on every note and publishes the changes.
- Reseller pay is not set. The hub keeps no pay number and has no box for one.
- No resellers under resellers: a reseller cannot add a reseller or a tech.
- To the client, a reseller's reply reads as Piets Technology Solutions.
- The owner's side: Office, Settings, Resellers (add one, fix their details, See Their Clients, Shut Off or Turn Back On, send a setup link) and Managed By on a client's page (move the client to a reseller or back to Piets). Adding a reseller, changing a reseller's details, turning one back on and moving a client to a reseller ask the owner for a fresh code. Shut Off asks for no code, only a second tap, and signs them out everywhere at once; while they are off, their clients' tickets come to the owner. When a client is moved, the reseller who gains them is told, and the one who loses them is told too (not where the client went).
- Who looked at a saved password: Recent Activity and a client's History name the person who looked ("Riley Stone (reseller) looked at a saved device password for Jordan Lee"). The client is named only when the client looked. Same for the office, a tech and a second person on the account.
- A reseller can fix a client's mobile number or email only until that client has a password. After that it is the client's own to change.
- A mobile number or email that somebody in the hub already has is refused, without saying whose it is. The office is told every time, and it stops after 5 tries in an hour, so nobody can try numbers to learn who is in the hub.
- Preview: `?as=reseller` sits next to `?as=client` and `?as=office`, example data only.

How it is kept tight:
- Every reseller address lives under `/reseller/` in `hub/reseller.js`. A signed-in reseller is handed to that file before any office or client address is looked at, so those answer "Not allowed."
- Every reseller address starts from one question: is this client mine? Somebody else's thing and a thing that does not exist give the same "Not found.", so guessing numbers tells nothing.
- What goes out is built from short allow-lists (no money, no private notes). What comes in is cut to short allow-lists: a reseller cannot set a live view address, a controller link, a private note, a price, or who manages a client.
- The proof test reads every address pattern out of `api.js` and `reseller.js` and fails when a new one is not on its list. Then reseller A tries every client, office and reseller address with every id in the hub, reading and writing, and every table has to be the same before and after. With the gate broken on purpose the test fails (tried two ways, Jan 2 2027).

## Late payments (the owner can change the numbers in Settings)

Reminders on day 3, 7 and 12 after the due date. On day 14 the account pauses: camera, website and demo pages lock,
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

- Pin a Note: the client presses the button, taps any part of the page, picks what is wrong (Text, Picture, Color Or Background, Layout, Something Else) and says what should change. A numbered pin stays on that spot.
- Anything Else: notes that are not about one spot. Add This, Change This, This Is Missing.
- Submit Feedback: the office is told. Until then a note is a draft the client can still take back. After that it is the owner's call.
- The owner decides every note: Approve, Decline, later Mark Done. A tech can look and cannot decide. Nothing on the demo changes by itself.
- Before and after: a fixed page is added as After and waits beside Before. The client keeps seeing Before until the owner presses Publish New Version. Keep Current Version files the new page away. The page that loses is kept in `demo_old`, never deleted.
- Time and blocking: 24 hours by default, Add 24 Hours stretches it, Block Access shuts it at once. When the time is up or the demo is blocked, the page pass stops working the same second and the client sees a closed screen with the phone number.
- Safety: the demo runs in a boxed-in frame with its own empty origin (`sandbox allow-scripts`, no network except pictures and fonts, no forms, no pop-ups). It cannot read the hub's sign-in. The page is served by `/api/hub?__p=demo-page&t=<pass>`; a pass is good for 30 minutes and only for that one page.
- One file per demo for now. A demo made of many files needs its pictures and styles folded into the one file first.

## Demo review additions (Dec 8 2026, owner's asks)

- On and off: Block Access per demo, and Turn All Off / Turn All On per client (Office > Clients > the client > Demo Review). A new demo for a client whose demos are off starts blocked.
- "+24 Hours" in one tap on each demo row, and Extend 24 Hours on the demo page.
- Manage Demo Sites (Office > Clients > a client > Manage Demo Sites, or `/hub/office/demo-sites`): every uploaded demo website, its size and pages, which client has it, when they last looked, when notes were sent. Rename. Replace With a Newer Upload (every demo on it moves to the new upload; the old one is kept as an older version). Archive (kept, not offered for new demos; demos already on it keep working). Nothing is deleted.
- Highlight: the pin keeps its spot inside the element (selector plus offset), so it stays put on any screen size. Each note keeps the page, the screen size and phone or computer, and a picture of the spot (html-to-image, MIT, `app/hti.js`, loaded inside the demo frame only when Highlight is on). A scene drawn in 3D (WebGL) shows dark in that picture.
- Phone / Computer switch above the demo, client and office.
- The client sees each note's status: Not Sent Yet, New, Doing (approved), Done, Not Doing (declined).
- Send: an email to `HUB_NOTIFY_EMAIL` (default pietstechsolutions@gmail.com) with every note listed. A text goes too only when a texting service is set up (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`). Both are kept in Office > Settings > Sent Messages.

## Demos shut at the pause (owner's rule, Jan 2 2027)

- A paused account (day 14 late, or paused by the office for any reason) shuts every demo of theirs the same second. Before this, demos stayed open until the full lock on day 30.
- What the client sees: Home lists the demo as Paused with no way in; the demo screen says "Your Demo Is Paused" with Pay Now and Support; notes, Send and Edit It Myself are refused.
- A page pass handed out before the pause stops working at once (single pages and whole demo sites). A demo link and its 6-digit code do nothing while paused, and a refused try is not counted as a wrong code.
- Billing and Support always stay open. Paying (card, or a check the owner records) opens the demos again where time is left.
- The office still sees the demo as it is, with a line that says the client cannot open it while the account is paused. No "closes soon" reminder goes to a paused account.

## Demo site files are never pages (Jan 2 2027)

- Pictures, fonts, styles and scripts of a demo site are parts of its pages. Every one of them is sent with `Content-Security-Policy: sandbox`, so a file opened by its own address runs nothing and gets an empty origin. Files loaded by a page are not affected.
- Uploaded sites (`/hub-files/<key>/...`): the hub sets the header (`FILE_BOX` in `review.js`). Built-in sites (`/hub-sites/<key>/...`): the website host sets it, by the rule in `vercel.json`. A test checks both, and that the demo pages keep their own box.

## Is Square connected? (Jan 2 2027)

- `/api/hub?__p=health` now has a `square` part: `connected` (true only when the three settings are there AND Square itself accepts the access token for that location), `state` in plain words, `missing` (the names of settings not there yet), `mode` (live or sandbox), `bank_notices` (the webhook signature key is set), `pay_switch` (the owner's "Paying in the Hub" switch) and `taking_payments` (all of it together).
- It never shows a key, a token or an ID. Square is asked one read-only question, at most once every 10 minutes per server, with a 5 second limit.

## Wi-Fi and device logins (job 4, Dec 7 2026)

- Clients see the Wi-Fi name and guest name. The passwords and the join codes (QR codes a phone camera reads) show only after one quick code, for two minutes. Every look is logged.
- Print makes a plain sign: the guest or main join code, the name, the password, and a small Piets line. Nothing else from the hub prints.
- The QR maker is written here (`app/qr.js`), no outside package. Checked by reading its codes back with OpenCV.
- Simple changes from the client's hub: Wi-Fi name, Wi-Fi password, guest Wi-Fi on or off, restart. Only for TP-Link Omada (Open API) and Ubiquiti UniFi (Network API key), only on a device the owner ticked, and only once the owner switches on "Wi-Fi changes from the hub" in Settings. Each change takes a code, shows the drop-off warning, is logged, and is sent to the owner and the client. Other makers get the saved details and a button to the maker's own app.
- The account holder can say yes to saved device logins on their Account page. That yes counts as written consent for the office; the date is kept.

## Bills and the saved card, through Square (job 6, Dec 7 2026)

- Square first, as the owner asked. A client taps Pay on a bill and types the card into Square's own secure box (Web Payments SDK) on that page. The hub gets a one-time token, never a card number.
- One amount at that way's own price (card price or bank transfer price), the same number the bill showed. Nothing is added at checkout.
- A bank transfer starts in Square's box (Square shows the bank's own approval words) and counts as paid when Square's signed notice says it went through.
- Save a card: tick the box with the exact consent words (kept on file with the date), after one quick code, account holder only. The first saved card makes the client a Square customer. Change and Remove also take a code. Removing switches the card off in Square; the consent record stays.
- The owner turns paying in the hub on in Settings ("Paying in the Hub"). Off by default.
- The old Stripe code is kept as a record. It only runs when Square is not set up and Stripe keys are.

## Tickets only for what Piets provided (job 7, Dec 7 2026)

- A new ticket starts by picking one of the client's own things: a device, a website, a bill, or their hub sign-in. Then what is wrong (one tap on a common problem fills it in), then a photo if they have one.
- "Something Piets Did Not Set Up" turns into an Ask About This, not a ticket. The server refuses a client ticket that is not about something of theirs.
- Photos are made smaller on the phone (1600 pixels at most), 3 at a time, real JPEG, PNG or WebP only. Office and client both see them.
- The client gets a notice when the status changes, in plain words ("is now Waiting on you").

## View My Cameras (Jan 2 2027; replaces job 8 of Dec 7 2026)

- The button opens the one Piets Cameras page in a new tab, for every maker: log in by email, phone or serial number. That page was built in the camera chat, on its own branch (`cameras-demo`) and its own address, apart from the hub, so nothing that runs there can reach the hub. This hub only links to it (`CAMERAS` in `app/hub.js`).
- A recorder with a saved serial number opens with the serial and user name filled in. They ride after the `#` of the link, so they are never sent to a server. The password is typed there; the saved one shows in the hub after one more code, with Copy.
- The address in `CAMERAS` is a Vercel preview address. Before go live the camera page needs its own public address (owner's OK first).
- Terms and Privacy say it in plain words: the sign-in and the video behind that page are run by the camera maker's own server.
- NOT CHECKED: live video, phone login, serial login from the hub, iPhone, Safari.
- History (Dec 7 2026): the button used to open the maker's own viewer (paramontcms.invidtech.com, autonat.com). Those addresses stay in Settings, on file; a camera shows the button as long as its maker has one.

## Before any real client (job 9, Dec 7 2026)

- Terms and Privacy pages, in plain words, linked from every page and from the sign-up box. The numbers on them (pause day, lock day, prices, the card consent words) come from Settings. DRAFT: the owner's lawyer reads them first. Not legal advice.
- Written consent: saved cards (the exact words, ticked, kept with the date) and saved device logins (the Account page yes, or the office's note of a signed form).
- Backup: Office, Settings, Download a Backup (owner only, one more code, the owner is told). Restore into a new, empty database with `node hub/restore.mjs file.json`. The tests restore a backup into a fresh database on every run and compare every table row for row; a changed backup is refused.
- The cutoff line for the service agreement is in Office, Settings, ready to copy.
- The pilot is ON by default in live mode: only Piets staff and the people on the pilot list get texts, emails and codes, and sign-up stays closed. Everything else waits in the outbox, marked held. Default pilot: the owner's own client account only.
- A one-page sign-in guide with pictures (PDF), made from the real hub screens.

## Switching it on for real clients (settings on the website host, typed by the owner, never stored in this repo)

| Setting | What it is |
|---|---|
| `HUB_DB_URL`, `HUB_DB_TOKEN` | The hosted libSQL database |
| `HUB_SECRET` | A long random string, 32 characters or more |
| `HUB_VAULT_KEY` | Another long random string, 32 characters or more. It locks the saved device passwords. Losing it means saving them again. |
| `HUB_OWNER_EMAIL` or `HUB_OWNER_PHONE` | Who the owner is |
| `HUB_BASE_URL` | `https://pietstechsolutions.com` |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SID` | Sign-in codes by text and call (Twilio Verify: no sending number or carrier sign-up needed) |
| `SMTP_USER`, `SMTP_PASS` | Codes and notices by email (Gmail with an app password works) |
| `TWILIO_PHONE_NUMBER` | Optional. Notices by text need a registered number; without it notices go by email |
| `SQUARE_ACCESS_TOKEN`, `SQUARE_LOCATION_ID`, `SQUARE_APP_ID` | Square: bills paid in Square's own box, saved cards, the customer list. `SQUARE_ENV=sandbox` for a test run |
| `SQUARE_WEBHOOK_SIGNATURE_KEY` | Square's notices (bank transfer went through or failed). Notice address: `https://pietstechsolutions.com/api/hub?__p=square/webhook`, or set `SQUARE_WEBHOOK_URL` to the exact address saved in Square |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Card payments, straight to the owner's own account. Webhook address: `/api/hub?__p=stripe/webhook` |
| `CRON_SECRET` | Lets the daily check run |

Without the card settings, clients still see their bills and the owner records checks and cash. Nothing can be charged.

## Not proven yet (say so, do not guess)

- Never run against a real hosted database, a real card account, real texts or real email. The test stands a look-alike database in their place.
- Never deployed to the website host. The deep-link rule (`/hub/...` opens the app) and the daily timer in `vercel.json` are untried there.
- Demo review was driven in a headless browser against the practice hub and in the click-through preview. It has never run on the website host; the frame rule in `vercel.json` (`frame-src 'self'`) is untried there.
- The new sign-in has never sent a real text, call or email, and has never run on the website host. Twilio Verify and Gmail sending are written to their published formats only.
- Wi-Fi changes have never run against a real Omada or UniFi controller. `net.js` is written to the published API formats only, and practice mode touches nothing. Try one change on the owner's own site before switching it on.
- The printed Wi-Fi sign was checked in a headless browser's print view only, not on a real printer.
- Square payments have never run against a real or sandbox Square account. The calls are written to the shapes Square's own API lists (read through the Square connector, Dec 7 2026) and tested against a stand-in Square on this computer. The notice check is written the way Square's own SDK does it (HMAC-SHA256 of the notice address plus the body, base64); NOT CONFIRMED on a real notice.
- The Square line on the health page was tested against a stand-in Square only. On the live site it answers for real once the Square settings are typed into the website host.
- Whether Square allows dual pricing (card price posted, cash price as a discount): NOT CONFIRMED. Ask Square support in writing before the first real card bill.
- The extra page rules (CSP) for Plaid (bank sign-in) and Cardinal (bank card checks) are not in Square's list; added so the box does not break. Check them in a sandbox run.
- The backup download and the restore script were tested here only. Never run against the hosted database. Turso's own backups (by plan): NOT CONFIRMED.
- The one sign-in and the reseller level were run in the tests and in a headless Chrome against the practice hub on one computer only. Never on the website host, never by a real reseller, and not on a real iPhone, Safari or Firefox.
- ENS has no confirmed web sign-in page, so ENS clients get app steps. Live view inside the hub needs a Piet Box streamer at the site. That part is not built.
