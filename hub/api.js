// Piets Client Hub - the web doorway (fresh build, Dec 2026). One function serves every /api/hub/* address.
// handle({ method, path, query, headers, raw, ip }, env) -> { status, headers, body }
import { openDb } from './db.js';
import * as H from './core.js';
import { seedPractice } from './seed.js';
import * as R from './review.js';

const json = (status, body, headers = {}) => ({ status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers }, body: JSON.stringify(body) });
const bad = (error, status = 400) => json(status, { ok: false, error });
const cookieOf = (headers) => Object.fromEntries(String(headers.cookie || '').split(';').map((p) => p.trim().split('=')).filter((p) => p[0] && p[1]).map(([k, ...v]) => [k, v.join('=')]));
const OFFICE = ['owner', 'tech'];

let booted = null;
async function boot(env) {
  if (!booted) booted = (async () => {
    const db = await openDb(env); const c = H.config(env);
    if (c.practice) await seedPractice(db, c); else await H.ensureOwner(db, c);
    return db;
  })();
  booted.catch(() => { booted = null; });
  return booted;
}
export function resetForTests() { booted = null; }

export async function handle(req, env = process.env) {
  const c = H.config(env);
  const live = H.liveProblems(env);
  const path = req.path.replace(/\/+$/, '') || '/';
  if (path === '/health') {
    if (live.length) return json(503, { ok: false, problems: live });
    try { const db = await boot(env); const n = await db.get('SELECT COUNT(*) AS n FROM users'); return json(200, { ok: true, practice: c.practice, database: db.kind, people: n.n, cards: !!c.stripe, texts: !!c.twilio, email: !!c.smtp }); }
    catch (e) { return json(503, { ok: false, problems: ['database: ' + e.message] }); }
  }
  if (live.length) return bad('Client sign-in is not open yet. Call or text 631-871-5957 and we will help you right now.', 503);
  const db = await boot(env);
  const m = req.method.toUpperCase();
  const is = (method, re) => (m === method ? re.exec(path) : null);
  let x;

  // Card payment notices come straight from Stripe: signed, not a browser.
  if (is('POST', /^\/stripe\/webhook$/)) {
    if (!c.stripe) return bad('Cards are not connected.', 404);
    try { return json(200, { received: true, type: await H.stripeEvent(db, c, req.raw, req.headers['stripe-signature']) }); } catch (e) { return bad('Not a valid Stripe notice.', 400); }
  }
  // The daily check (reminders, pauses, monthly invoices). Vercel Cron calls it with the secret.
  if (is('GET', /^\/cron\/billing$/)) {
    if (!c.practice && (!c.cron || req.headers.authorization !== 'Bearer ' + c.cron)) return bad('Not allowed.', 401);
    return json(200, { ok: true, ...(await H.runDaily(db, c)) });
  }

  // A demo page for the review frame. It rides on a 30-minute pass, not on the sign-in cookie, and is boxed in by its own headers.
  if (is('GET', /^\/demo-page$/)) {
    const page = await R.pageFor(db, c, req.query.t);
    return page ? { status: 200, headers: R.PAGE_HEADERS, body: page } : { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }, body: 'This page is closed. Call or text 631-871-5957.' };
  }

  // Everything below comes from our own pages. Writes must carry our header and come from our own address.
  let body = {};
  if (m !== 'GET') {
    if (req.headers['x-hub'] !== '1') return bad('Not allowed.', 403);
    const origin = req.headers.origin;
    if (origin) { try { if (new URL(origin).host !== req.headers.host) return bad('Not allowed.', 403); } catch { return bad('Not allowed.', 403); } }
    const rawText = req.raw ? req.raw.toString('utf8') : '';
    const bigOk = /^\/office\/(clients\/\d+\/demos|demos\/\d+\/next)$/.test(path); // a demo page is one file, up to 3 MB
    if (rawText.length > (bigOk ? 3300000 : 65536)) return bad(bigOk ? 'That page is too big (3 MB at most).' : 'Too much text.', 413);
    if (rawText) { try { body = JSON.parse(rawText); } catch { return bad('Could not read that.'); } }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return bad('Could not read that.');
  }
  const token = cookieOf(req.headers).hub_s;
  const secure = c.base.startsWith('https') && !c.practice ? ' Secure;' : '';
  const setCookie = (value, age) => ({ 'set-cookie': `hub_s=${value}; Path=/; HttpOnly;${secure} SameSite=Lax; Max-Age=${age}` });

  if (is('GET', /^\/public$/)) { const s = await H.settings(db); return json(200, { ok: true, practice: c.practice, signup_open: s.signup_open === '1', needs: H.NEEDS, about: H.ABOUT, phone: c.phone, name: c.name, email: c.email, site: c.site }); }
  if (is('POST', /^\/auth\/start$/)) { const r = await H.startLogin(db, c, body.identifier, req.ip); return json(r.status || (r.ok ? 200 : 400), r); }
  if (is('POST', /^\/auth\/signup$/)) { const r = await H.signUp(db, c, body, req.ip); return json(r.status || (r.ok ? 200 : 400), r); }
  if (is('POST', /^\/auth\/verify$/)) {
    if (!(await H.allow(db, 'verify-ip:' + req.ip, 40, 15))) return bad('Too many tries. Wait 15 minutes, or call us.', 429);
    const r = await H.verifyLogin(db, c, body.identifier, body.code);
    if (!r) return bad('That code is not right, or it ran out. Ask for a new one.', 401);
    return json(200, { ok: true, office: OFFICE.includes(r.user.role) }, setCookie(r.token, 30 * 86400));
  }
  if (is('POST', /^\/auth\/signout$/)) { await H.signOut(db, c, token); return json(200, { ok: true }, setCookie('', 0)); }
  if ((x = /^\/practice\/pay\/([\w-]{10,60})$/.exec(path))) {
    if (!c.practice) return bad('Not found.', 404); // the practice checkout exists in practice mode only
    const row = await db.get('SELECT id FROM invoices WHERE pay_ref = ?', [x[1]]);
    const inv = row ? await H.getInvoice(db, row.id) : null;
    if (!inv) return bad('Not found.', 404);
    const pick = m === 'GET' ? req.query.method : body.method;
    const way = (await H.waysToPay(db, c, inv)).find((w) => w.method === (pick === 'ach' ? 'ach' : 'card'));
    if (!way) return bad('That way to pay is not offered.', 400);
    if (m === 'GET') return json(200, { ok: true, invoice: { number: inv.number, title: inv.title, left_cents: inv.left_cents, state: inv.state }, way });
    if (inv.left_cents > 0) await H.recordPayment(db, c, null, inv.id, { amount_cents: inv.left_cents, fee_cents: way.fee_cents, method: way.method === 'ach' ? 'Bank transfer (practice)' : 'Card (practice)', reference: 'practice checkout', provider_id: 'practice_' + x[1] + '_' + inv.paid_cents });
    return json(200, { ok: true, invoice_id: inv.id });
  }

  // ---- signed-in people only ----
  const me = await H.sessionUser(db, c, token);
  if (!me) return bad('Please sign in.', 401);
  const acct = me.role === 'client' ? await H.accountState(db, me) : null;
  const isOffice = OFFICE.includes(me.role); const isOwner = me.role === 'owner';

  if (is('GET', /^\/me$/)) {
    if (!c.practice) await H.dailyOnce(db, c).catch((e) => console.error('hub daily check', e)); // backup for the daily timer
    const open = me.role === 'client' ? (await db.get("SELECT COUNT(*) AS n FROM tickets WHERE user_id = ? AND archived = 0 AND status != 'solved'", [me.id])).n : (await db.get("SELECT COUNT(*) AS n FROM tickets WHERE archived = 0 AND status != 'solved'")).n;
    return json(200, { ok: true, user: H.publicUser(me), account: acct, tickets_open: open, office: isOffice, owner: isOwner, practice: c.practice });
  }

  if (me.role === 'client') {
    if (is('GET', /^\/home$/)) {
      const devices = await H.listDevices(db, me.id, { paused: acct.paused });
      const invoices = (await H.listInvoices(db, me.id)).filter((i) => i.state === 'open' || i.state === 'late');
      return json(200, { ok: true, account: acct, devices, websites: await H.listWebsites(db, me.id, { paused: acct.paused }), invoices, tickets: await H.listTickets(db, { userId: me.id, openOnly: true }), demos: await R.listDemos(db, me.id, true) });
    }
    if (is('GET', /^\/devices$/)) return json(200, { ok: true, locked: acct.paused, devices: await H.listDevices(db, me.id, { paused: acct.paused }) });
    if (is('GET', /^\/websites$/)) return json(200, { ok: true, locked: acct.paused, websites: await H.listWebsites(db, me.id, { paused: acct.paused }) });
    if (is('GET', /^\/invoices$/)) return json(200, { ok: true, account: acct, invoices: await H.listInvoices(db, me.id), rules: await H.rules(db) });
    if ((x = /^\/invoices\/(\d+)(\/pay)?$/.exec(path))) {
      const inv = await H.getInvoice(db, Number(x[1]));
      if (!inv || inv.user_id !== me.id || inv.state === 'draft' || inv.state === 'void') return bad('Not found.', 404);
      if (m === 'GET' && !x[2]) { const { pay_ref, ...safe } = inv; return json(200, { ok: true, invoice: await H.dualPriced(db, safe), ways: await H.waysToPay(db, c, inv) }); }
      if (m === 'POST' && x[2]) { if (inv.left_cents <= 0) return bad('This invoice is already paid.'); const link = await H.payLink(db, c, inv, me, body.method === 'ach' ? 'ach' : 'card'); if (link.ok === false) return bad(link.error, 400); await H.log(db, me.id, me.id, 'started paying online', inv.number); return json(200, { ok: true, ...link }); }
    }
    if (is('GET', /^\/tickets$/)) return json(200, { ok: true, tickets: await H.listTickets(db, { userId: me.id }) });
    if (is('POST', /^\/tickets$/)) { const r = await H.openTicket(db, c, me, me, body); return json(r.status || (r.ok ? 200 : 400), r); }
    if ((x = /^\/tickets\/(\d+)(\/reply)?$/.exec(path))) {
      const t = await H.getTicket(db, Number(x[1]));
      if (!t || t.user_id !== me.id) return bad('Not found.', 404);
      if (m === 'GET' && !x[2]) return json(200, { ok: true, ticket: t });
      if (m === 'POST' && x[2]) { const r = await H.replyTicket(db, c, me, t.id, { body: body.body, solved: body.solved }); return json(r.status || 200, r); }
    }
    if (is('POST', /^\/account$/)) { const r = await H.saveAccount(db, me, body); return json(r.ok ? 200 : 400, r); }
    // demo review: look at the demo, point at things, leave notes, send them to the office
    if (is('GET', /^\/demos$/)) return json(200, { ok: true, demos: await R.listDemos(db, me.id, true) });
    if ((x = /^\/demos\/(\d+)(\/notes(?:\/(\d+)\/remove)?|\/send)?$/.exec(path))) {
      const d = await R.getDemo(db, x[1]); if (!d || d.user_id !== me.id) return bad('Not found.', 404);
      if (m === 'GET' && !x[2]) return json(200, await R.clientView(db, c, d));
      if (m === 'POST' && x[2]) { const r = x[2] === '/send' ? await R.sendNotes(db, c, me, d) : x[3] ? await R.removeNote(db, d, x[3]) : await R.addNote(db, me, d, body); return json(r.status || (r.ok ? 200 : 400), r); }
    }
    return bad('Not found.', 404);
  }

  // ---- the office (owner and techs) ----
  if (!isOffice) return bad('Not allowed.', 403);
  const ownerOnly = () => (isOwner ? null : bad('Only the owner can do that.', 403));
  const client = async (id) => db.get("SELECT * FROM users WHERE id = ? AND role = 'client' AND archived = 0", [Number(id)]);

  // A tech sees who is paused, never what anyone owes.
  const noMoney = (u) => (isOwner ? u : { ...u, account: { paused: u.account.paused, status: u.account.status, late_days: 0, owes_cents: 0 } });
  if (is('GET', /^\/office\/summary$/)) { const s = await H.officeSummary(db); return json(200, { ok: true, ...s, late: isOwner ? s.late : [], paused: s.paused.map(noMoney), owed_cents: isOwner ? s.owed_cents : 0, activity: (await H.activity(db)).filter((a) => isOwner || !/payment|invoice/.test(a.text)), money: isOwner }); }
  // demo review, office side. A tech can look; only the owner opens, blocks and decides.
  if ((x = /^\/office\/clients\/(\d+)\/demos$/.exec(path))) {
    const u = await client(x[1]); if (!u) return bad('Not found.', 404);
    if (m === 'GET') return json(200, { ok: true, demos: await R.listDemos(db, u.id) });
    if (m === 'POST') { const no = ownerOnly(); if (no) return no; const r = await R.addDemo(db, me, u.id, body); return json(r.ok ? 200 : 400, r); }
  }
  if ((x = /^\/office\/demos\/(\d+)(\/open|\/block|\/next|\/decide)?$/.exec(path))) {
    const d = await R.getDemo(db, x[1]); if (!d) return bad('Not found.', 404);
    if (m === 'GET' && !x[2]) return json(200, await R.officeView(db, c, d));
    if (m === 'POST' && x[2]) {
      const no = ownerOnly(); if (no) return no;
      const r = x[2] === '/open' ? await R.openDemo(db, c, me, d, body.hours) : x[2] === '/block' ? await R.blockDemo(db, me, d, !!body.on) : x[2] === '/next' ? await R.proposeNext(db, me, d, body) : await R.decideNext(db, me, d, !!body.use);
      return json(r.status || (r.ok ? 200 : 400), r);
    }
  }
  if ((x = is('POST', /^\/office\/demo-notes\/(\d+)$/))) { const no = ownerOnly(); if (no) return no; const r = await R.decideNote(db, me, x[1], body.state); return json(r.status || (r.ok ? 200 : 400), r); }
  if (is('GET', /^\/office\/demos-waiting$/)) return json(200, { ok: true, demos: await R.demosWaiting(db) });
  if (is('GET', /^\/office\/clients$/)) return json(200, { ok: true, clients: (await H.officeClients(db)).map(noMoney), money: isOwner });
  if (is('POST', /^\/office\/clients$/)) {
    const phone = H.phoneE164(body.phone); const email = H.emailNorm(body.email);
    if (!String(body.first_name || '').trim()) return bad('Type a first name.');
    if (!phone && !H.isEmail(email)) return bad('Type a mobile number or an email. That is how they sign in.');
    if ((phone && await H.findUser(db, phone)) || (H.isEmail(email) && await H.findUser(db, email))) return bad('Someone with that number or email is already in the hub.');
    const r = await db.run("INSERT INTO users (role, first_name, last_name, company, phone, email, town, created_at, updated_at) VALUES ('client', ?, ?, ?, ?, ?, ?, ?, ?)", [String(body.first_name).trim().slice(0, 60), String(body.last_name || '').trim().slice(0, 60), String(body.company || '').trim().slice(0, 120), phone, H.isEmail(email) ? email : '', String(body.town || '').trim().slice(0, 80), H.now(), H.now()]);
    await H.log(db, me.id, r.id, 'client added by the office');
    return json(200, { ok: true, id: r.id });
  }
  if ((x = /^\/office\/clients\/(\d+)(?:\/(devices|websites|invoices|plans|tickets|pause|unpause|hold))?$/.exec(path))) {
    const u = await client(x[1]);
    if (!u) return bad('Not found.', 404);
    const part = x[2];
    if (m === 'GET' && !part) {
      return json(200, { ok: true, client: { ...H.publicUser(u), notes_private: u.notes_private, need: u.need, created_at: u.created_at, pause_reason: u.pause_reason }, account: noMoney({ account: await H.accountState(db, u) }).account,
        devices: await H.listDevices(db, u.id, { forClient: false }), websites: await H.listWebsites(db, u.id, { forClient: false }), invoices: isOwner ? await H.listInvoices(db, u.id, { drafts: true }) : [],
        plans: isOwner ? await db.all('SELECT id, name, amount_cents, bill_day, active FROM plans WHERE user_id = ? ORDER BY id', [u.id]) : [], tickets: await H.listTickets(db, { userId: u.id }), activity: await H.activity(db, { userId: u.id, limit: 15 }), money: isOwner });
    }
    if (m !== 'POST') return bad('Not found.', 404);
    if (!part) {
      const email = H.emailNorm(body.email); const phone = body.phone ? H.phoneE164(body.phone) : u.phone;
      if (body.email && !H.isEmail(email)) return bad('That email does not look right.');
      if (body.phone && !phone) return bad('That mobile number does not look right.');
      await db.run('UPDATE users SET first_name = ?, last_name = ?, company = ?, town = ?, phone = ?, email = ?, notes_private = ?, updated_at = ? WHERE id = ?', [String(body.first_name || u.first_name).trim().slice(0, 60), String(body.last_name ?? u.last_name).trim().slice(0, 60), String(body.company ?? u.company).trim().slice(0, 120), String(body.town ?? u.town).trim().slice(0, 80), phone, body.email ? email : u.email, String(body.notes_private ?? u.notes_private).slice(0, 4000), H.now(), u.id]);
      await H.log(db, me.id, u.id, 'client details changed by the office');
      return json(200, { ok: true });
    }
    if (part === 'devices') return json(200, { ok: true, id: await H.saveDevice(db, me, u.id, null, body) });
    if (part === 'websites') return json(200, { ok: true, id: await H.saveWebsite(db, me, u.id, null, body) });
    if (part === 'tickets') { const r = await H.openTicket(db, c, me, u, body); return json(r.status || (r.ok ? 200 : 400), r); }
    const no = ownerOnly(); if (no) return no;
    if (part === 'invoices') { const r = await H.createInvoice(db, me, u.id, body, c); return json(r.ok ? 200 : 400, r); }
    if (part === 'plans') {
      const cents = Math.round(Number(body.amount) * 100) || 0; const name = String(body.name || '').trim().slice(0, 80);
      if (!name || cents <= 0) return bad('Give the plan a name and a monthly amount.');
      const r = await db.run('INSERT INTO plans (user_id, name, amount_cents, bill_day, active, created_at, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?)', [u.id, name, cents, Math.max(1, Math.min(28, parseInt(body.bill_day, 10) || 1)), H.now(), H.now()]);
      await H.log(db, me.id, u.id, 'monthly plan added', name);
      return json(200, { ok: true, id: r.id });
    }
    if (part === 'pause') { await H.pauseUser(db, c, me, u.id, String(body.reason || 'non-payment')); return json(200, { ok: true }); }
    if (part === 'unpause') { await H.unpauseUser(db, c, me, u.id); return json(200, { ok: true }); }
    if (part === 'hold') {
      const days = Math.max(0, Math.min(90, parseInt(body.days, 10) || 0));
      const until = days ? H.day(new Date(Date.now() + days * 86400000)) : null;
      await db.run('UPDATE users SET hold_until = ?, updated_at = ? WHERE id = ?', [until, H.now(), u.id]);
      await H.log(db, me.id, u.id, until ? 'given more time' : 'extra time removed', until || '');
      if (until && u.status === 'paused' && u.pause_reason === 'non-payment') await H.unpauseUser(db, c, me, u.id);
      return json(200, { ok: true, hold_until: until });
    }
  }
  if ((x = /^\/office\/(devices|websites)\/(\d+)(\/archive)?$/.exec(path)) && m === 'POST') {
    const table = x[1]; const row = await db.get(`SELECT * FROM ${table} WHERE id = ?`, [Number(x[2])]);
    if (!row) return bad('Not found.', 404);
    if (x[3]) { await db.run(`UPDATE ${table} SET archived = ?, updated_at = ? WHERE id = ?`, [body.restore ? 0 : 1, H.now(), row.id]); await H.log(db, me.id, row.user_id, table === 'devices' ? 'device put away' : 'website put away'); return json(200, { ok: true }); }
    if (table === 'devices') await H.saveDevice(db, me, row.user_id, row.id, body); else await H.saveWebsite(db, me, row.user_id, row.id, body);
    return json(200, { ok: true });
  }
  if ((x = /^\/office\/invoices\/(\d+)\/(send|payment|void)$/.exec(path)) && m === 'POST') {
    const no = ownerOnly(); if (no) return no;
    const inv = await H.getInvoice(db, Number(x[1]));
    if (!inv) return bad('Not found.', 404);
    if (x[2] === 'send') { await H.sendInvoice(db, me, inv.id, c); return json(200, { ok: true }); }
    if (x[2] === 'void') { await db.run("UPDATE invoices SET status = 'void', updated_at = ? WHERE id = ?", [H.now(), inv.id]); await H.log(db, me.id, inv.user_id, 'invoice cancelled', inv.number); await H.settleAccount(db, c, inv.user_id); return json(200, { ok: true }); }
    const r = await H.recordPayment(db, c, me, inv.id, { amount_cents: Math.round(Number(body.amount) * 100), method: body.method, reference: body.reference });
    return json(r.ok ? 200 : 400, r);
  }
  if ((x = /^\/office\/plans\/(\d+)$/.exec(path)) && m === 'POST') {
    const no = ownerOnly(); if (no) return no;
    await db.run('UPDATE plans SET active = ?, updated_at = ? WHERE id = ?', [body.active ? 1 : 0, H.now(), Number(x[1])]);
    return json(200, { ok: true });
  }
  if (is('GET', /^\/office\/tickets$/)) return json(200, { ok: true, tickets: await H.listTickets(db, { openOnly: req.query.all !== '1' }) });
  if ((x = /^\/office\/tickets\/(\d+)(\/reply|\/archive)?$/.exec(path))) {
    const t = await H.getTicket(db, Number(x[1]), { withPrivate: true });
    if (!t) return bad('Not found.', 404);
    if (m === 'GET' && !x[2]) { const u = await db.get('SELECT * FROM users WHERE id = ?', [t.user_id]); return json(200, { ok: true, ticket: t, client: H.publicUser(u) }); }
    if (m === 'POST' && x[2] === '/reply') { const r = await H.replyTicket(db, c, me, t.id, body); return json(r.status || 200, r); }
    if (m === 'POST' && x[2] === '/archive') { await db.run('UPDATE tickets SET archived = 1, updated_at = ? WHERE id = ?', [H.now(), t.id]); await H.log(db, me.id, t.user_id, 'ticket put away', t.number); return json(200, { ok: true }); }
  }
  if (is('GET', /^\/office\/billing$/)) { const no = ownerOnly(); if (no) return no; const all = await H.officeClients(db); return json(200, { ok: true, rules: await H.rules(db), rows: all.filter((u) => u.account.owes_cents > 0 || u.account.paused).sort((a, b) => b.account.late_days - a.account.late_days) }); }
  if (is('POST', /^\/office\/billing\/run$/)) { const no = ownerOnly(); if (no) return no; return json(200, { ok: true, ...(await H.runBilling(db, c)) }); }
  if (/^\/office\/settings$/.test(path)) {
    const no = ownerOnly(); if (no) return no;
    if (m === 'POST') await H.saveSettings(db, body);
    const team = await db.all("SELECT id, role, first_name, last_name, phone, email FROM users WHERE role IN ('owner', 'tech') AND archived = 0 ORDER BY role, first_name");
    return json(200, { ok: true, settings: await H.settings(db), connected: { cards: !!c.stripe, texts: !!c.twilio, email: !!c.smtp, practice: c.practice }, team: team.map((t) => ({ ...t, phone: H.prettyPhone(t.phone) })) });
  }
  if (is('POST', /^\/office\/team$/)) {
    const no = ownerOnly(); if (no) return no;
    const phone = H.phoneE164(body.phone); const email = H.emailNorm(body.email);
    if (!String(body.first_name || '').trim() || (!phone && !H.isEmail(email))) return bad('Type a first name and a mobile number or email.');
    if ((phone && await H.findUser(db, phone)) || (H.isEmail(email) && await H.findUser(db, email))) return bad('Someone with that number or email is already in the hub.');
    await db.run("INSERT INTO users (role, first_name, last_name, phone, email, created_at, updated_at) VALUES ('tech', ?, ?, ?, ?, ?, ?)", [String(body.first_name).trim().slice(0, 60), String(body.last_name || '').trim().slice(0, 60), phone, H.isEmail(email) ? email : '', H.now(), H.now()]);
    return json(200, { ok: true });
  }
  if (is('GET', /^\/office\/outbox$/)) { const no = ownerOnly(); if (no) return no; return json(200, { ok: true, practice: c.practice, rows: await db.all('SELECT o.id, o.channel, o.dest, o.subject, o.body, o.kind, o.sent, o.error, o.created_at, u.first_name, u.last_name FROM outbox o LEFT JOIN users u ON u.id = o.user_id ORDER BY o.created_at DESC, o.id DESC LIMIT 60') }); }
  return bad('Not found.', 404);
}
