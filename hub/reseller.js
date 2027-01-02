// Piets Client Hub - the reseller (VAR) level (Jan 2 2027).
// The owner's words: "a reseller adds and manages only the clients they bring on (devices, Wi-Fi, demos, tickets). Their clients'
// tickets go to them first; I still see all of it and can step in, move a client or shut a reseller off. My private notes, prices and
// other resellers' clients never show to them. Piets keeps doing the billing; a reseller only sees paid or late. Reseller pay is not
// set: leave it blank, do not make up a number. No resellers under resellers yet."
//
// HOW IT IS KEPT TIGHT
// 1. Every address a reseller can use is in this one file, under /reseller/. api.js sends a reseller here and nowhere else: the office's
//    addresses (/office/...) and a client's own addresses answer "Not allowed" to a reseller before any of their code runs.
// 2. Every address starts from mine(): the client's row, only when THIS reseller brought that client on. A device, a ticket or a demo is
//    looked up first, then its client goes through mine() too. Someone else's thing and a thing that does not exist get the same "Not found".
// 3. What goes back is built from short lists of what a reseller may see (clientFace, deviceFace), never from the whole row: no money,
//    no prices, no private notes, no controller keys, no other reseller's name.
// 4. What comes in is cut down to short lists of what a reseller may set (DEVICE_SET, LOGIN_SET, WIFI_SET). The live view address, the
//    private notes, the controller link and the owner's OK for Wi-Fi changes are never a reseller's to touch.
import * as H from './core.js';
import * as A from './auth.js';
import * as R from './review.js';

const text = (v, max) => String(v ?? '').trim().slice(0, max);
const pick = (b, keys) => Object.fromEntries(keys.filter((k) => k in b).map((k) => [k, b[k]]));
const no = (error, status = 400) => ({ ok: false, error, status });
const CALL = A.STUCK; // every error ends the same way: "Stuck? Call or text 631-871-5957."
const TAKEN = `That mobile number or email is already in the hub, so Piets has to add this one. The office was told. ${CALL}`;
/** A reseller typed a number or email that somebody in the hub already has. They are not told whose it is. The office is told, every time,
 *  so the owner can move that client or call the reseller, and so nobody can quietly try numbers to learn who is in the hub (5 an hour, then it stops). */
async function clash(db, c, me, hit, what) {
  if (!(await H.allow(db, 'reseller-clash:' + me.id, 5, 60))) return no(`That is a lot of tries in one hour. ${CALL}`, 429);
  await H.log(db, me.id, hit.role === 'client' ? hit.id : null, 'reseller tried a taken sign-in', what);
  await H.tellOffice(db, c, `Reseller ${H.fullName(me)}${me.company ? ' (' + me.company + ')' : ''} tried to add ${what}. It is already on ${hit.role === 'client' ? 'the account of ' + H.fullName(hit) : 'a Piets or reseller sign-in'}, so nothing was added.${hit.role === 'client' ? ` ${c.base}/hub/office/clients/${hit.account_of || hit.id}` : ''}`);
  return no(TAKEN, 409);
}

/** Paid or Late: all a reseller ever learns about a client's bills. Never an amount, a bill, a date or a card. */
export async function standing(db, u) {
  const a = await H.accountState(db, u);
  const late = a.late_days > 0 || (a.paused && a.pause_reason === 'non-payment');
  return { label: late ? 'Late' : 'Paid', late, paused: !!a.paused };
}
/** A ticket about a bill is the office's alone: Piets does the billing, and what a client writes in it can hold amounts. */
export const BILLING = H.BILL_TICKET;

const clientFace = (u) => ({ id: u.id, first_name: u.first_name, last_name: u.last_name, name: H.fullName(u), company: u.company, phone: H.prettyPhone(u.phone), email: u.email, town: u.town, created_at: u.created_at });
const DEVICE_SHOW = ['id', 'site', 'kind', 'kind_name', 'maker', 'label', 'model', 'serial', 'cameras', 'bad_cams', 'status', 'status_name', 'status_note', 'checked_at', 'login_user', 'login_qr', 'login_consent_at', 'has_login',
  'wifi_ssid', 'wifi_security', 'guest_ssid', 'guest_on', 'net_brand', 'has_wifi_pass', 'has_guest_pass'];
const deviceFace = (d) => ({ ...Object.fromEntries(DEVICE_SHOW.map((k) => [k, d[k]])), client_can_change: !!d.net_allow });
const DEVICE_SET = ['site', 'kind', 'maker', 'label', 'model', 'serial', 'cameras', 'status', 'status_note', 'bad_cams'];
const LOGIN_SET = ['login_user', 'login_pass', 'login_qr', 'login_clear', 'login_consent', 'login_consent_note'];
const WIFI_SET = ['wifi_ssid', 'wifi_pass', 'wifi_security', 'guest_ssid', 'guest_pass', 'guest_on', 'net_brand'];

/** The one gate: this client's row, only when this reseller brought them on. */
const mineRow = (db, me, id) => db.get("SELECT * FROM users WHERE id = ? AND role = 'client' AND archived = 0 AND account_of IS NULL AND reseller_id = ?", [Number(id), me.id]);

async function clientsOf(db, me) {
  const out = [];
  for (const u of await db.all("SELECT * FROM users WHERE role = 'client' AND archived = 0 AND account_of IS NULL AND reseller_id = ? ORDER BY first_name, last_name", [me.id])) {
    const d = await db.get("SELECT COUNT(*) AS n, COALESCE(SUM(CASE WHEN status IN ('look', 'down') THEN 1 ELSE 0 END), 0) AS bad FROM devices WHERE user_id = ? AND archived = 0", [u.id]);
    const t = await db.get("SELECT COUNT(*) AS n FROM tickets WHERE user_id = ? AND archived = 0 AND status != 'solved' AND about != ?", [u.id, BILLING]);
    out.push({ ...clientFace(u), standing: await standing(db, u), devices: d.n, devices_bad: Number(d.bad), tickets_open: t.n, has_password: !!u.pw_hash });
  }
  return out;
}
const ticketsOf = async (db, me, openOnly) => (await H.listTickets(db, { resellerId: me.id, openOnly })).filter((t) => t.about !== BILLING);
/** How many open tickets wait on this reseller (the number on their Tickets tab). */
export const openCount = async (db, me) => (await ticketsOf(db, me, true)).length;

async function addClient(db, c, me, b) {
  const phone = H.phoneE164(b.phone); const email = H.emailNorm(b.email); const first = text(b.first_name, 60);
  if (!first) return no('Type a first name.');
  if (b.phone && !phone) return no('That mobile number does not look right. Use 10 digits, like 631-555-0100.');
  if (b.email && !H.isEmail(email)) return no('That email does not look right.');
  if (!phone && !H.isEmail(email)) return no('Type a mobile number or an email. That is how they sign in.');
  if (!(await H.allow(db, 'reseller-add:' + me.id, 30, 60))) return no(`That is a lot of new clients in one hour. ${CALL}`, 429);
  const hit = (phone && await H.findUser(db, phone)) || (H.isEmail(email) && await H.findUser(db, email));
  if (hit) return clash(db, c, me, hit, `${first}${b.last_name ? ' ' + text(b.last_name, 60) : ''} with ${[H.prettyPhone(phone), H.isEmail(email) ? email : ''].filter(Boolean).join(' and ')}`);
  const r = await db.run("INSERT INTO users (role, first_name, last_name, company, phone, email, town, reseller_id, created_at, updated_at) VALUES ('client', ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [first, text(b.last_name, 60), text(b.company, 120), phone, H.isEmail(email) ? email : '', text(b.town, 80), me.id, H.now(), H.now()]);
  const added = await db.get('SELECT * FROM users WHERE id = ?', [r.id]);
  await H.log(db, me.id, r.id, 'client added by a reseller', H.fullName(me));
  await A.makeInvite(db, c, me, added, true); // one link to the client; they type the code we send and pick their own password. The reseller never sees a password.
  // Piets does the billing, so the office hears about every new client the same minute
  await H.tellOffice(db, c, `Reseller ${H.fullName(me)}${me.company ? ' (' + me.company + ')' : ''} added a client: ${H.fullName(added)}${added.company ? ', ' + added.company : ''}, ${H.prettyPhone(phone) || email}. ${c.base}/hub/office/clients/${r.id}`);
  return { ok: true, id: r.id };
}

/** Name, business and town any time. The mobile number and email (how the client signs in) only until the client has picked a password:
 *  after that they are the client's own to change, behind a code, so nobody can move a client's sign-in to another phone. */
async function saveClient(db, c, me, u, b) {
  const first = text(b.first_name, 60) || u.first_name;
  const np = 'phone' in b ? (b.phone ? H.phoneE164(b.phone) : '') : u.phone; const ne = 'email' in b ? H.emailNorm(b.email) : u.email;
  if ('phone' in b && b.phone && !np) return no('That mobile number does not look right.');
  if ('email' in b && b.email && !H.isEmail(ne)) return no('That email does not look right.');
  if (np !== u.phone || ne !== u.email) {
    if (u.pw_hash || u.last_signin) return no(`They already signed in, so only they can change their mobile number or email now, on their own Account page. ${CALL}`, 403);
    if (!np && !ne) return no('Keep a mobile number or an email. That is how they sign in.');
    for (const v of [np !== u.phone ? np : '', ne !== u.email ? ne : '']) { const hit = v ? await H.findUser(db, v) : null; if (hit && hit.id !== u.id) return clash(db, c, me, hit, `${v} as the sign-in of ${H.fullName(u)}`); }
  }
  await db.run('UPDATE users SET first_name = ?, last_name = ?, company = ?, town = ?, phone = ?, email = ?, updated_at = ? WHERE id = ?',
    [first, text(b.last_name ?? u.last_name, 60), text(b.company ?? u.company, 120), text(b.town ?? u.town, 80), np, ne, H.now(), u.id]);
  await H.log(db, me.id, u.id, 'client details changed by their reseller');
  return { ok: true };
}

async function clientPage(db, c, me, u) {
  const inv = await db.get('SELECT created_at, expires_at, used_at FROM invites WHERE user_id = ? ORDER BY id DESC LIMIT 1', [u.id]);
  return { ok: true, client: { ...clientFace(u), has_password: !!u.pw_hash, signed_in: !!u.last_signin, can_fix_contact: !u.pw_hash && !u.last_signin, vault_consent_at: u.vault_consent_at || null,
      invite: inv ? { sent_at: inv.created_at, expires_at: inv.expires_at, live: !inv.used_at && inv.expires_at > H.now() } : null },
    standing: await standing(db, u), devices: (await H.listDevices(db, u.id, { forClient: false })).map(deviceFace),
    tickets: (await H.listTickets(db, { userId: u.id })).filter((t) => t.about !== BILLING),
    demos: (await R.listDemos(db, u.id)).map(R.forReseller), demos_off: !!u.demos_off };
}

/** Add or change a device of their own client. Same order as the office: the saved login first, so nothing half-saves. */
async function saveDevice(db, c, me, u, row, b) {
  // the live view address and the private notes stay exactly as the office left them
  const dev = { ...pick(b, DEVICE_SET), live_url: row ? row.live_url : '', notes_private: row ? row.notes_private : '' };
  const login = { ...pick(b, LOGIN_SET), login_consent: !!b.login_consent || !!u.vault_consent_at };
  const wifi = pick(b, WIFI_SET);
  if (row) {
    const l = await H.saveLogin(db, c, me, u.id, row.id, login); if (!l.ok) return no(l.error);
    const n = await H.saveNetwork(db, c, me, u.id, row.id, wifi, false, true); if (!n.ok) return no(n.error);
    await H.saveDevice(db, me, u.id, row.id, dev);
    return { ok: true, id: row.id };
  }
  if (!text(b.label, 120)) return no('Give the device a name the client will know, like Shop cameras.');
  const id = await H.saveDevice(db, me, u.id, null, dev);
  const l = await H.saveLogin(db, c, me, u.id, id, login); const n = await H.saveNetwork(db, c, me, u.id, id, wifi, false, true);
  return { ok: true, id, login_error: l.ok ? (n.ok ? '' : n.error) : l.error };
}

/** A ticket as a reseller reads it: never a private note (getTicket leaves them out), and a reply from the Piets office reads as Piets, not as "You". */
const ticketFace = (t, me) => ({ ...t, messages: t.messages.map(({ by_id, by_role, by_name, ...msg }) => (msg.who === 'piets' && by_id !== me.id ? { ...msg, by: 'Piets office', office: true } : msg)) });

/** Every address a reseller has. Anything else: Not allowed. */
export async function routes({ db, c, me, m, path, body, query, json, bad, needCode }) {
  if (me.role !== 'reseller' || !path.startsWith('/reseller/')) return bad('Not allowed.', 403);
  const is = (method, re) => (m === method ? re.exec(path) : null);
  const mine = (id) => mineRow(db, me, id);
  const out = (r) => json(r.status || (r.ok ? 200 : 400), r);
  const gone = () => bad('Not found.', 404);
  let x;

  // ---- their clients ----
  if (is('GET', /^\/reseller\/clients$/)) {
    const tickets = await ticketsOf(db, me, true);
    const dev = await db.all("SELECT d.id, d.label, d.kind, d.status, d.status_note, d.site, u.id AS user_id, u.first_name, u.last_name FROM devices d JOIN users u ON u.id = d.user_id WHERE d.archived = 0 AND u.archived = 0 AND u.role = 'client' AND u.account_of IS NULL AND u.reseller_id = ? AND d.status IN ('look', 'down') ORDER BY d.status", [me.id]);
    return json(200, { ok: true, clients: await clientsOf(db, me), tickets, urgent: tickets.filter((t) => t.urgent).length,
      devices_bad: dev.map((d) => ({ id: d.id, label: d.label || H.KINDS[d.kind], status_name: H.DEVICE_STATES[d.status], status_note: d.status_note, site: d.site, user_id: d.user_id, client: H.fullName(d) })) });
  }
  if (is('POST', /^\/reseller\/clients$/)) return out(await addClient(db, c, me, body));
  if ((x = /^\/reseller\/clients\/(\d+)(?:\/(invite|devices|tickets))?$/.exec(path))) {
    const u = await mine(x[1]); if (!u) return gone();
    const part = x[2];
    if (m === 'GET' && !part) return json(200, await clientPage(db, c, me, u));
    if (m !== 'POST') return gone();
    if (!part) return out(await saveClient(db, c, me, u, body));
    if (part === 'invite') { // the setup link again, to the client's own phone or email. The reseller never gets the link or a code.
      if (u.pw_hash) return bad(`They already have a password. Forgot it? They tap First Time or Forgot Password on the sign-in page.`, 400);
      if (!(await H.allow(db, 'reseller-invite:' + u.id, 3, 60))) return bad(`A setup link just went out. Wait a bit, then try again. ${CALL}`, 429);
      await A.makeInvite(db, c, me, u, true); return json(200, { ok: true });
    }
    if (part === 'devices') return out(await saveDevice(db, c, me, u, null, body));
    if (part === 'tickets') { // a ticket they open for their own client. A bill question is never theirs: it goes in as Other.
      const b = pick(body, ['subject', 'body', 'about', 'urgent', 'device_id']); if (b.about === BILLING) b.about = 'Other';
      return out(await H.openTicket(db, c, me, u, b));
    }
  }

  // ---- devices and Wi-Fi of their clients ----
  if ((x = is('POST', /^\/reseller\/devices\/(\d+)(?:\/(archive|reveal|wifi))?$/))) {
    const d = await db.get('SELECT * FROM devices WHERE id = ? AND archived = 0', [Number(x[1])]); const u = d ? await mine(d.user_id) : null; if (!u) return gone();
    const part = x[2];
    if (!part) return out(await saveDevice(db, c, me, u, d, body));
    if (part === 'archive') { await db.run('UPDATE devices SET archived = 1, updated_at = ? WHERE id = ?', [H.now(), d.id]); await H.log(db, me.id, u.id, 'device put away', d.label); return json(200, { ok: true }); }
    if (part === 'reveal') {
      if (!d.login_secret) return gone();
      const nc = await needCode(); if (nc) return nc;
      const r = await H.revealLogin(db, c, me, d); return json(r.ok ? 200 : 400, r);
    }
    if (d.kind !== 'network') return gone();
    const nc = await needCode(); if (nc) return nc;
    await H.log(db, me.id, u.id, 'saw the wifi password', d.label); return json(200, { ok: true, ...H.wifiOf(c, d) });
  }

  // ---- tickets of their clients (never a bill question, never a private note) ----
  if (is('GET', /^\/reseller\/tickets$/)) return json(200, { ok: true, tickets: await ticketsOf(db, me, query.all !== '1') });
  if ((x = /^\/reseller\/tickets\/(\d+)(\/reply)?$/.exec(path))) {
    const t = await H.getTicket(db, Number(x[1]), { authors: true }); const u = t && t.about !== BILLING ? await mine(t.user_id) : null; if (!u) return gone();
    if (m === 'GET' && !x[2]) return json(200, { ok: true, ticket: ticketFace(t, me), client: clientFace(u) });
    if (m === 'POST' && x[2]) {
      const b = { body: body.body }; if (H.TICKET_STATES[body.status]) b.status = body.status; if ('urgent' in body) b.urgent = !!body.urgent;
      const r = await H.replyTicket(db, c, me, t.id, b); return json(r.status || 200, r);
    }
    return gone();
  }

  // ---- demo websites of their clients: look, share, close. Piets builds them and decides on every note. ----
  if ((x = /^\/reseller\/demos\/(\d+)(\/open|\/block|\/code)?$/.exec(path))) {
    const d = await R.getDemo(db, x[1]); const u = d ? await mine(d.user_id) : null; if (!u) return gone();
    if (m === 'GET' && !x[2]) return json(200, await R.resellerView(db, c, d));
    if (m !== 'POST' || !x[2]) return gone();
    // the owner's one switch for all of a client's demos is the owner's alone: a reseller cannot open around it
    if (u.demos_off && !(x[2] === '/block' && body.on)) return bad(`Piets switched this client's demos off. ${CALL}`, 403);
    const r = x[2] === '/code' ? { ok: true, ...(await R.newCode(db, c, me, d)) } : x[2] === '/open' ? await R.openDemo(db, c, me, d, body.hours) : await R.blockDemo(db, me, d, !!body.on);
    return out(r);
  }
  return gone();
}

// ---------- the owner's side: add a reseller, see them all, move a client, shut one off ----------
const resellerRow = (db, id) => db.get("SELECT * FROM users WHERE id = ? AND role = 'reseller' AND archived = 0", [Number(id)]);
const clientCount = async (db, id) => (await db.get("SELECT COUNT(*) AS n FROM users WHERE role = 'client' AND archived = 0 AND account_of IS NULL AND reseller_id = ?", [id])).n;
export async function ownerList(db) {
  const out = [];
  for (const r of await db.all("SELECT * FROM users WHERE role = 'reseller' AND archived = 0 ORDER BY first_name, last_name")) {
    out.push({ id: r.id, name: H.fullName(r), first_name: r.first_name, last_name: r.last_name, company: r.company, town: r.town, phone: H.prettyPhone(r.phone), email: r.email, on: r.status !== 'off',
      has_password: !!r.pw_hash, last_signin: r.last_signin, created_at: r.created_at, clients: await clientCount(db, r.id),
      pay: '' }); // reseller pay is not set (the owner, Jan 2 2027: "leave it blank, do not make up a number"). The hub keeps no pay number anywhere.
  }
  return out;
}
/** The short list for the "Managed by" box on a client's page. */
export const ownerPick = async (db) => (await db.all("SELECT id, first_name, last_name, company, status FROM users WHERE role = 'reseller' AND archived = 0 ORDER BY first_name, last_name")).map((r) => ({ id: r.id, name: H.fullName(r), company: r.company, on: r.status !== 'off' }));
export async function ownerAdd(db, c, me, b) {
  const phone = H.phoneE164(b.phone); const email = H.emailNorm(b.email); const first = text(b.first_name, 60);
  if (!first) return no('Type a first name.');
  if (b.phone && !phone) return no('That mobile number does not look right.');
  if (b.email && !H.isEmail(email)) return no('That email does not look right.');
  if (!phone && !H.isEmail(email)) return no('Type a mobile number or an email. That is how they sign in.');
  if ((phone && await H.findUser(db, phone)) || (H.isEmail(email) && await H.findUser(db, email))) return no('Someone with that number or email is already in the hub.', 409);
  const r = await db.run("INSERT INTO users (role, first_name, last_name, company, phone, email, town, created_at, updated_at) VALUES ('reseller', ?, ?, ?, ?, ?, ?, ?, ?)",
    [first, text(b.last_name, 60), text(b.company, 120), phone, H.isEmail(email) ? email : '', text(b.town, 80), H.now(), H.now()]);
  await H.log(db, me.id, r.id, 'reseller added');
  const inv = await A.makeInvite(db, c, me, await db.get('SELECT * FROM users WHERE id = ?', [r.id]), true); // they pick their own password; nobody else ever knows it
  return { ok: true, id: r.id, invite: inv.link };
}
/** Shut a reseller off or turn them back on; or fix their name, business, mobile number or email. */
export async function ownerSave(db, c, me, id, b) {
  const r = await resellerRow(db, id); if (!r) return no('Not found.', 404);
  if ('on' in b) {
    const on = !!b.on;
    await db.run('UPDATE users SET status = ?, updated_at = ? WHERE id = ?', [on ? 'active' : 'off', H.now(), r.id]);
    if (!on) await db.run('DELETE FROM sessions WHERE user_id = ?', [r.id]); // every phone and computer of theirs is signed out the same second
    await H.log(db, me.id, r.id, on ? 'reseller switched on' : 'reseller shut off');
    return { ok: true, on, clients: await clientCount(db, r.id) };
  }
  const np = 'phone' in b ? (b.phone ? H.phoneE164(b.phone) : '') : r.phone; const ne = 'email' in b ? H.emailNorm(b.email) : r.email;
  if ('phone' in b && b.phone && !np) return no('That mobile number does not look right.');
  if ('email' in b && b.email && !H.isEmail(ne)) return no('That email does not look right.');
  if (!np && !ne) return no('Keep a mobile number or an email. That is how they sign in.');
  for (const v of [np !== r.phone ? np : '', ne !== r.email ? ne : '']) { const hit = v ? await H.findUser(db, v) : null; if (hit && hit.id !== r.id) return no('Someone with that number or email is already in the hub.', 409); }
  await db.run('UPDATE users SET first_name = ?, last_name = ?, company = ?, town = ?, phone = ?, email = ?, updated_at = ? WHERE id = ?', [text(b.first_name, 60) || r.first_name, text(b.last_name ?? r.last_name, 60), text(b.company ?? r.company, 120), text(b.town ?? r.town, 80), np, ne, H.now(), r.id]);
  await H.log(db, me.id, r.id, 'reseller details changed');
  return { ok: true };
}
export async function ownerInvite(db, c, me, id) {
  const r = await resellerRow(db, id); if (!r) return no('Not found.', 404);
  const inv = await A.makeInvite(db, c, me, r, true);
  return { ok: true, link: inv.link };
}
/** Move a client to a reseller, or back to Piets (resellerId 0). The reseller who had them loses them the same second. */
export async function ownerMove(db, c, me, u, resellerId) {
  const rid = Number(resellerId) || 0; const to = rid ? await resellerRow(db, rid) : null;
  if (rid && !to) return no('Pick a reseller from the list.', 404);
  if ((u.reseller_id || 0) === (to ? to.id : 0)) return { ok: true, same: true };
  const from = u.reseller_id ? await resellerRow(db, u.reseller_id) : null;
  await db.run('UPDATE users SET reseller_id = ?, updated_at = ? WHERE id = ?', [to ? to.id : null, H.now(), u.id]);
  await H.log(db, me.id, u.id, 'client moved', to ? `to reseller ${H.fullName(to)}` : 'to Piets');
  const who = `${H.fullName(u)}${u.company ? ' (' + u.company + ')' : ''}`;
  if (to && to.status !== 'off') await H.tell(db, c, to, `${c.name} hub`, `${c.name}: ${who} is now one of your clients in the hub. ${c.base}/hub/reseller/clients/${u.id}`, 'office', true);
  // the reseller who had the client is told too, so the client does not just vanish from their list. Not where the client went: that is not theirs to know.
  if (from && from.status !== 'off') await H.tell(db, c, from, `${c.name} hub`, `${c.name}: ${who} is no longer on your client list in the hub. Questions? Call or text 631-871-5957.`, 'office', true);
  return { ok: true, to: to ? H.fullName(to) : '', told: !!(to && to.status !== 'off'), from: from && from.status !== 'off' ? H.fullName(from) : '' };
}
