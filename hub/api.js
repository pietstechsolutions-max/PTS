// Piets Client Hub - the web doorway (fresh build, Dec 2026). One function serves every /api/hub/* address.
// handle({ method, path, query, headers, raw, ip }, env) -> { status, headers, body }
import { openDb } from './db.js';
import * as H from './core.js';
import { seedPractice, PRACTICE_PASSWORD } from './seed.js';
import * as R from './review.js';
import * as A from './auth.js';
import * as G from './grow.js';
import * as NET from './net.js';
import * as RS from './reseller.js';
import { demoAllowed, hostOf } from './demo.js';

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

let seeded = false; // the ready-made demos are checked once per server start
export async function handle(req, env = process.env) {
  let c = H.config(env);
  const live = H.liveProblems(env);
  const path = req.path.replace(/\/+$/, '') || '/';
  if (path === '/health') {
    if (live.length) return json(503, { ok: false, problems: live });
    try { const db = await boot(env); const n = await db.get('SELECT COUNT(*) AS n FROM users'); return json(200, { ok: true, practice: c.practice, database: db.kind, people: n.n, cards: !!c.stripe, square: await H.squareHealth(db, c, env), texts: !!c.twilio, email: !!c.smtp }); }
    catch (e) { return json(503, { ok: false, problems: ['database: ' + e.message] }); }
  }
  if (live.length) return bad('Client sign-in is not open yet. Call or text 631-871-5957 and we will help you right now.', 503);
  const db = await boot(env);
  c = await H.withKeys(db, c, env); // live: the host's keys, or the hub's own random ones kept in the database
  await R.loadSites(db);
  if (!c.practice && env.VERCEL && !seeded) { seeded = true; await R.seedSiteDemos(db, c).catch((e) => console.error('hub demo seed', e)); }
  const m = req.method.toUpperCase();
  const is = (method, re) => (m === method ? re.exec(path) : null);
  let x;

  // Square's notices (a bank transfer went through or failed): signed by Square, never a browser
  if (is('POST', /^\/square\/webhook$/)) {
    if (!c.square || !c.square.hook) return bad('Square notices are not connected.', 404);
    try { return json(200, { received: true, type: await H.squareEvent(db, c, req.raw, req.headers['x-square-hmacsha256-signature']) }); } catch (e) { return bad('Not a valid Square notice.', 400); }
  }
  // Card payment notices come straight from Stripe: signed, not a browser.
  if (is('POST', /^\/stripe\/webhook$/)) {
    if (!c.stripe) return bad('Cards are not connected.', 404);
    try { return json(200, { received: true, type: await H.stripeEvent(db, c, req.raw, req.headers['stripe-signature']) }); } catch (e) { return bad('Not a valid Stripe notice.', 400); }
  }
  // The daily check (reminders, pauses, monthly invoices). Vercel Cron calls it with the secret.
  if (is('GET', /^\/cron\/billing$/)) {
    if (!c.practice && (!c.cron || req.headers.authorization !== 'Bearer ' + c.cron)) return bad('Not allowed.', 401);
    return json(200, { ok: true, ...(await H.runDaily(db, c)), demos_reminded: await R.remindDemos(db, c) });
  }

  // A demo page for the review frame. It rides on a 30-minute pass, not on the sign-in cookie, and is boxed in by its own headers.
  if (is('GET', /^\/demo-page$/)) {
    const page = await R.pageFor(db, c, req.query.t);
    return page ? { status: 200, headers: R.PAGE_HEADERS, body: page } : { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }, body: 'This page is closed. Call or text 631-871-5957.' };
  }

  // A page of a demo site (Dec 7 2026): rides on a signed pass in its own address, boxed in by its own headers like a single demo page.
  if ((x = is('GET', /^\/site\/([0-9a-z.]+)\/([\w.-]+\.html)$/))) {
    const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() || (c.practice || /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(String(req.headers.host)) ? 'http' : 'https'); // the host (Vercel) always says https
    const page = await R.sitePage(db, c, x[1], x[2], `${proto}://${req.headers.host}`);
    return page ? { status: 200, headers: page.headers, body: page.body } : { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }, body: 'This page is closed. Call or text 631-871-5957.' };
  }

  // A picture, font, style or script of a demo website the owner uploaded (never a page: those need the signed pass)
  if ((x = is('GET', /^\/sitefile\/([a-z0-9-]{8,80})\/(.+)$/))) {
    const f = await R.siteFile(db, x[1], x[2], req.headers.range);
    if (!f) return { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }, body: 'Not found.' };
    const h = { 'content-type': f.mime, 'accept-ranges': 'bytes', 'access-control-allow-origin': '*', 'x-robots-tag': 'noindex', 'x-content-type-options': 'nosniff', ...R.FILE_BOX };
    if (f.status === 416) return { status: 416, headers: { ...h, 'content-range': `bytes */${f.total}`, 'cache-control': 'no-store' }, body: '' };
    if (f.status === 206) return { status: 206, headers: { ...h, 'content-range': `bytes ${f.start}-${f.end}/${f.total}`, 'cache-control': 'private, max-age=86400' }, body: f.body };
    return { status: 200, headers: { ...h, 'cache-control': 'public, max-age=31536000, s-maxage=31536000, immutable' }, body: f.body };
  }

  // Everything below comes from our own pages. Writes must carry our header and come from our own address.
  let body = {};
  if (m !== 'GET') {
    if (req.headers['x-hub'] !== '1') return bad('Not allowed.', 403);
    const origin = req.headers.origin;
    if (origin) { try { if (new URL(origin).host !== req.headers.host) return bad('Not allowed.', 403); } catch { return bad('Not allowed.', 403); } }
    const rawText = req.raw ? req.raw.toString('utf8') : '';
    const bigOk = /^\/office\/(clients\/\d+\/demos|demos\/\d+\/next|site-uploads\/[a-z0-9-]{8,80}\/file)$/.test(path) || /^\/demos\/\d+\/(notes|suggest)$/.test(path) || /^\/(office\/)?tickets(\/\d+\/reply)?$/.test(path); // a demo page is one file, up to 3 MB; a ticket can carry 3 photos
    if (rawText.length > (bigOk ? 3300000 : 65536)) return bad(bigOk ? 'That is too big (3 MB at most). Try fewer or smaller photos.' : 'Too much text.', 413);
    if (rawText) { try { body = JSON.parse(rawText); } catch { return bad('Could not read that.'); } }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return bad('Could not read that.');
  }
  const jar = cookieOf(req.headers); const token = jar.hub_s; const ua = String(req.headers['user-agent'] || '').slice(0, 300);
  const secure = c.base.startsWith('https') && !c.practice ? ' Secure;' : '';
  const cookie = (name, value, age, same = 'Lax') => `${name}=${value}; Path=/; HttpOnly;${secure} SameSite=${same}; Max-Age=${age}`;
  const setCookie = (value, age) => ({ 'set-cookie': cookie('hub_s', value, age) });
  const rememberAge = async () => Math.max(1, parseInt((await H.settings(db)).remember_days, 10) || 90) * 86400;
  /** A finished sign-in: the session cookie, the half-done cookie cleared, and the remembered-device cookie when they ticked the box. */
  const signedIn = async (r) => json(200, { ok: true, office: A.isOffice(r.user), reseller: r.user.role === 'reseller' }, { 'set-cookie': [cookie('hub_s', r.token, r.user.role === 'owner' ? 12 * 3600 : 30 * 86400), cookie('hub_p', '', 0, 'Strict'), ...(r.device ? [cookie('hub_d', r.device, await rememberAge())] : [])] });
  const halfway = (r, extra = {}) => json(r.status || (r.ok ? 200 : 400), { ...r, pending: undefined, user: undefined, ...extra }, r.pending ? { 'set-cookie': cookie('hub_p', r.pending, 15 * 60, 'Strict') } : {});

  // ---- demo login (preview only): straight in as the example client or the example office, no email, code or password ----
  const demo = env.HUB_DEMO === '1' && c.practice && demoAllowed(env, hostOf(req.headers));
  if (is('POST', /^\/demo\/enter$/)) {
    if (!demo) return bad('Not found.', 404);
    const u = await db.get("SELECT * FROM users WHERE email = ? AND archived = 0", [body.as === 'office' ? 'office@example.com' : body.as === 'reseller' ? 'reseller@example.com' : 'demo@example.com']);
    if (!u) return bad('The demo is not ready. Reload the page.', 503);
    const r = await A.startSession(db, c, u, { ua, notice: false });
    return json(200, { ok: true, office: A.isOffice(u), reseller: u.role === 'reseller' }, { 'set-cookie': [cookie('hub_s', r.token, 12 * 3600), cookie('hub_p', '', 0, 'Strict')] });
  }
  if (is('GET', /^\/public$/)) { const s = await H.settings(db); return json(200, { ok: true, practice: c.practice, demo, signup_open: s.signup_open === '1' && (c.practice || s.pilot_on !== '1'), remember_days: Number(s.remember_days) || 90,
    // the numbers the Terms page quotes (job 9): always the ones in Settings
    terms: { pause_day: (await H.rules(db)).pauseDay, lock_day: (await H.rules(db)).lockDay, reminders: (await H.rules(db)).reminders, card_pct: Number(s.card_fee_percent) || 0, ach_pct: Number(s.ach_fee_percent) || 0, ach_open: s.ach_open === '1', consent: H.CARD_CONSENT }, needs: H.NEEDS, about: H.ABOUT, phone: c.phone, name: c.name, email: c.email, site: c.site, ...(c.practice ? { practice_password: PRACTICE_PASSWORD } : {}) }); }
  // ---- signing in (bank style: password, then a code only on a device we do not know yet) ----
  if (is('POST', /^\/auth\/login$/)) {
    const r = await A.login(db, c, { identifier: body.identifier, password: body.password, device: jar.hub_d, ip: req.ip, ua });
    if (!r.ok) return json(r.status || 400, r);
    return r.need_code ? halfway(r) : signedIn(r);
  }
  if (is('POST', /^\/auth\/code\/send$/)) { const r = await A.codeSend(db, c, jar.hub_p, body.channel); return json(r.status || (r.ok ? 200 : 400), r); }
  if (is('POST', /^\/auth\/code\/check$/)) {
    if (!c.practice && !(await H.allow(db, 'verify-ip:' + req.ip, 40, 15))) return bad(`Too many tries. Wait 15 minutes. ${A.STUCK}`, 429);
    const r = await A.codeCheck(db, c, { pending: jar.hub_p, code: body.code, remember: body.remember, device: jar.hub_d, ua });
    return r.ok ? signedIn(r) : json(r.status || 400, r);
  }
  if (is('POST', /^\/auth\/reset\/start$/)) return halfway(await A.resetStart(db, c, { identifier: body.identifier, channel: body.channel, ip: req.ip }));
  if (is('POST', /^\/auth\/reset\/finish$/)) {
    if (!c.practice && !(await H.allow(db, 'verify-ip:' + req.ip, 40, 15))) return bad(`Too many tries. Wait 15 minutes. ${A.STUCK}`, 429);
    const r = await A.resetFinish(db, c, { pending: jar.hub_p, code: body.code, password: body.password, remember: body.remember, device: jar.hub_d, ua });
    return r.ok ? signedIn(r) : json(r.status || 400, r);
  }
  if (is('POST', /^\/auth\/signup$/)) return halfway(await A.signUp(db, c, body, req.ip));
  // a demo shared by link: one code, then that one demo
  if (is('GET', /^\/auth\/review$/)) { const r = await A.reviewInfo(db, c, req.query.t); return json(r.status || 200, r); }
  if (is('POST', /^\/auth\/review$/)) return halfway(await A.reviewSend(db, c, body.t, body.channel));
  if (is('POST', /^\/auth\/review\/code$/)) { // the code the owner sent himself
    if (!c.practice && !(await H.allow(db, 'demo-code-ip:' + req.ip, 30, 15))) return bad(`Too many tries. Wait 15 minutes. ${A.STUCK}`, 429);
    const r = await A.reviewCode(db, c, { t: body.t, code: body.code, ua });
    return r.ok ? json(200, { ok: true, demo_id: r.demo_id }, { 'set-cookie': [cookie('hub_s', r.token, 24 * 3600)] }) : json(r.status || 400, r);
  }
  if (is('POST', /^\/auth\/review\/check$/)) {
    if (!c.practice && !(await H.allow(db, 'verify-ip:' + req.ip, 40, 15))) return bad(`Too many tries. Wait 15 minutes. ${A.STUCK}`, 429);
    const r = await A.reviewCheck(db, c, { pending: jar.hub_p, code: body.code, ua });
    return r.ok ? json(200, { ok: true, demo_id: r.demo_id }, { 'set-cookie': [cookie('hub_s', r.token, 24 * 3600), cookie('hub_p', '', 0, 'Strict')] }) : json(r.status || 400, r);
  }
  if (is('GET', /^\/auth\/invite$/)) { const r = await A.inviteInfo(db, c, req.query.t); return json(r.status || 200, r); }
  if (is('POST', /^\/auth\/invite$/)) return halfway(await A.inviteSend(db, c, body.t, body.channel));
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

  // a partner's tracked link: count the click, then send the person on (works signed in or not)
  if ((x = is('GET', /^\/go\/(\d+)$/))) {
    const who = await H.sessionUser(db, c, token);
    const to = await G.partnerGo(db, x[1], who ? who.account_of || who.id : null);
    return to ? { status: 302, headers: { location: to, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' }, body: '' } : bad('That link is not active.', 404);
  }

  // ---- signed-in people only ----
  const me = await H.sessionUser(db, c, token);
  if (!me) return bad('Please sign in.', 401);
  if (me.role === 'reseller' && me.status === 'off') return bad('Please sign in.', 401); // a reseller the owner shut off: every session of theirs is dead at once
  // a review pass (opened with one code from a demo link) reaches that one demo and nothing else
  const scope = me.session.scope || '';
  if (scope.startsWith('demo:')) {
    const did = Number(scope.slice(5));
    if (is('GET', /^\/me$/)) return json(200, { ok: true, user: { first_name: me.first_name, name: H.fullName(me) }, review_demo: did, account: null, tickets_open: 0, office: false, owner: false, practice: c.practice });
    const ok = new RegExp('^/demos/' + did + '(/notes(/\\d+/remove)?|/send|/suggest)?$').test(path);
    if (!ok) return bad(`This sign-in only opens your demo. ${A.STUCK}`, 403);
  }
  // the few risky things (seeing a saved password, changing Wi-Fi, the card, the phone, email or password) need one more code
  const needCode = async () => (await A.stepped(me) ? null : json(428, { ok: false, need_code: true, error: 'For your safety, enter a quick code first.', ways: A.waysFor(c, me) }));
  if (is('POST', /^\/step\/send$/)) { const r = await A.sendCode(db, c, me, body.channel, 'step'); return json(r.status || (r.ok ? 200 : 400), r); }
  if (is('POST', /^\/step\/check$/)) {
    if (!(await A.checkCode(db, c, me, 'step', body.code))) return bad(`That code is not right, or it ran out. Ask for a new one. ${A.STUCK}`, 401);
    await db.run('UPDATE sessions SET stepup_until = ? WHERE token_hash = ?', [new Date(Date.now() + 5 * 60000).toISOString(), me.session.token_hash]);
    return json(200, { ok: true });
  }
  if (is('POST', /^\/step\/ready$/)) { const no = await needCode(); return no || json(200, { ok: true }); } // ask the code before a box opens
  if (is('GET', /^\/account\/security$/)) return json(200, { ok: true, devices: await A.remembered(db, c, me, jar.hub_d), remember_days: Number((await H.settings(db)).remember_days), has_password: !!me.pw_hash, pw_at: me.pw_at, last_signin: me.last_signin, ways: A.waysFor(c, me), vault_consent_at: me.vault_consent_at || null, holder: !me.account_of });
  if (is('POST', /^\/account\/password$/)) { const no = await needCode(); if (no) return no; const r = await A.changePassword(db, c, me, body.password); return json(r.status || (r.ok ? 200 : 400), r); }
  if (is('POST', /^\/account\/contact$/)) { const no = await needCode(); if (no) return no; const r = await A.changeContact(db, c, me, body); return json(r.status || (r.ok ? 200 : 400), r); }
  if (is('POST', /^\/account\/forget$/)) { await A.forgetDevices(db, c, me, me, body.id || null); return json(200, { ok: true }); }
  if (is('POST', /^\/account\/signout-all$/)) { await db.run('DELETE FROM sessions WHERE user_id = ?', [me.id]); await A.forgetDevices(db, c, me, me); return json(200, { ok: true }, { 'set-cookie': [cookie('hub_s', '', 0), cookie('hub_d', '', 0)] }); }
  // one more person on an account (a manager or a spouse) sees the account holder's things, as themselves
  const acc = me.role === 'client' && me.account_of ? await db.get("SELECT * FROM users WHERE id = ? AND role = 'client' AND archived = 0", [me.account_of]) : me;
  if (!acc) return bad(`This account is closed. ${A.STUCK}`, 403);
  const acct = me.role === 'client' ? await H.accountState(db, acc) : null;
  const isOffice = OFFICE.includes(me.role); const isOwner = me.role === 'owner'; const isReseller = me.role === 'reseller';

  if (is('GET', /^\/me$/)) {
    if (!c.practice) await R.remindDemos(db, c).catch((e) => console.error('hub demo reminders', e)); // one look for demos closing within 3 hours, on any visit
    if (!c.practice) await H.dailyOnce(db, c).catch((e) => console.error('hub daily check', e)); // backup for the daily timer
    const open = me.role === 'client' ? (await db.get("SELECT COUNT(*) AS n FROM tickets WHERE user_id = ? AND archived = 0 AND status != 'solved'", [acc.id])).n
      : isReseller ? await RS.openCount(db, me) : (await db.get("SELECT COUNT(*) AS n FROM tickets WHERE archived = 0 AND status != 'solved'")).n;
    return json(200, { ok: true, user: H.publicUser(me), account: acct, tickets_open: open, office: isOffice, owner: isOwner, reseller: isReseller, practice: c.practice, holder: acc.id !== me.id ? H.fullName(acc) : '', has: me.role === 'client' ? await G.owned(db, acc.id) : null });
  }

  if (me.role === 'client') {
    const lockedOut = () => json(200, { ok: true, locked: true, full_lock: true, devices: [], websites: [], demos: [] }); // the full lock: only Billing and Support stay open
    if (is('GET', /^\/home$/)) {
      const invoices = (await H.listInvoices(db, acc.id)).filter((i) => i.state === 'open' || i.state === 'late'); const tickets = await H.listTickets(db, { userId: acc.id, openOnly: true });
      if (acct.locked) return json(200, { ok: true, account: acct, devices: [], websites: [], invoices, tickets, demos: [] });
      return json(200, { ok: true, account: acct, devices: await H.listDevices(db, acc.id, { paused: acct.paused }), websites: await H.listWebsites(db, acc.id, { paused: acct.paused }), invoices, tickets, demos: await R.listDemos(db, acc.id, true, acct.paused) });
    }
    if (is('GET', /^\/devices$/)) return acct.locked ? lockedOut() : json(200, { ok: true, locked: acct.paused, devices: await H.listDevices(db, acc.id, { paused: acct.paused }) });
    if ((x = is('POST', /^\/devices\/(\d+)\/reveal$/))) {
      const d = await db.get('SELECT * FROM devices WHERE id = ? AND user_id = ? AND archived = 0', [Number(x[1]), acc.id]);
      if (!d || !d.login_secret) return bad('Not found.', 404);
      if (acct.paused) return bad(`Your account is paused. Pay what is due and this opens again. ${A.STUCK}`, 403);
      const no = await needCode(); if (no) return no;
      const r = await H.revealLogin(db, c, me, d); return json(r.ok ? 200 : 400, r);
    }
    // Wi-Fi: see the password and the join code (one more code first); change name, password, guest Wi-Fi or restart where allowed
    if ((x = is('POST', /^\/devices\/(\d+)\/wifi(\/change)?$/))) {
      const d = await db.get("SELECT * FROM devices WHERE id = ? AND user_id = ? AND archived = 0 AND kind = 'network'", [Number(x[1]), acc.id]);
      if (!d) return bad('Not found.', 404);
      if (acct.paused) return bad(`Your account is paused. Pay what is due and this opens again. ${A.STUCK}`, 403);
      const no = await needCode(); if (no) return no;
      if (!x[2]) { await H.log(db, me.id, acc.id, 'saw the wifi password', d.label); return json(200, { ok: true, ...H.wifiOf(c, d) }); }
      const what = ['name', 'password', 'guest', 'restart'].includes(body.what) ? body.what : '';
      if (!what) return bad(`Pick what to change. ${A.STUCK}`);
      if (!d.net_allow || !NET.BRANDS[d.net_brand]?.api) return bad(`This one is changed by Piets, in the maker's own app. Call or text 631-871-5957.`, 403);
      if (!c.practice && (await H.settings(db)).network_live !== '1') return bad(`Changes from the hub are not switched on yet. Call or text 631-871-5957 and we change it for you.`, 403);
      const v = what === 'name' ? String(body.value || '').trim() : what === 'password' ? String(body.value || '') : what === 'guest' ? !!body.value : null;
      const prob = what === 'name' ? NET.ssidProblem(v) : what === 'password' ? NET.passProblem(v) : ''; if (prob) return bad(`${prob} ${A.STUCK}`);
      if (!c.practice && !(await H.allow(db, 'wifi:' + d.id, 6, 60))) return bad(`That is a lot of changes in one hour. Wait a bit, or call 631-871-5957.`, 429);
      const r = await NET.change(d.net_brand, H.connOf(c, d), what, v, { practice: c.practice });
      if (!r.ok) { await H.log(db, me.id, acc.id, 'wifi change failed', `${d.label}: ${what}: ${r.error}`); await H.tellOffice(db, c, `Wi-Fi change FAILED for ${H.fullName(acc)} (${d.label}, ${what}): ${r.error}`); return bad(`That did not go through. Nothing was changed. ${A.STUCK}`, 502); }
      if (what === 'name') await db.run('UPDATE devices SET wifi_ssid = ?, updated_at = ? WHERE id = ?', [v, H.now(), d.id]);
      if (what === 'password') await db.run('UPDATE devices SET wifi_secret = ?, updated_at = ? WHERE id = ?', [H.seal(c, v, 'wifi:' + d.id), H.now(), d.id]);
      if (what === 'guest') await db.run('UPDATE devices SET guest_on = ?, updated_at = ? WHERE id = ?', [v ? 1 : 0, H.now(), d.id]);
      const said = { name: `Wi-Fi name changed to "${v}"`, password: 'Wi-Fi password changed', guest: `guest Wi-Fi turned ${v ? 'on' : 'off'}`, restart: 'network restarted' }[what];
      await H.log(db, me.id, acc.id, 'wifi changed', `${d.label}: ${said}${r.practice ? ' (practice)' : ''}`);
      await H.tell(db, c, acc, 'Your Wi-Fi was changed', `${c.name}: ${said} at ${d.site || 'your place'}, by ${H.fullName(me)}. Devices may need to join again. Not you? Call ${c.phone}.`, 'security', true);
      await H.tellOffice(db, c, `Wi-Fi change by ${H.fullName(me)} (${H.fullName(acc)}${acc.company ? ', ' + acc.company : ''}): ${said} on ${d.label}.${r.practice ? ' Practice mode: no device was touched.' : ''}`);
      return json(200, { ok: true, practice: !!r.practice, said });
    }
    if (is('POST', /^\/account\/vault-consent$/)) {
      if (me.id !== acc.id) return bad(`Only the account holder can agree to this. ${A.STUCK}`, 403);
      await db.run('UPDATE users SET vault_consent_at = ? WHERE id = ?', [body.agree ? H.now() : null, me.id]);
      if (body.agree) await H.log(db, me.id, me.id, 'agreed to saved logins'); return json(200, { ok: true });
    }
    if (is('GET', /^\/websites$/)) return acct.locked ? lockedOut() : json(200, { ok: true, locked: acct.paused, websites: await H.listWebsites(db, acc.id, { paused: acct.paused }) });
    if (is('GET', /^\/invoices$/)) return json(200, { ok: true, account: acct, invoices: await H.listInvoices(db, acc.id), rules: await H.rules(db) });
    if ((x = is('POST', /^\/invoices\/(\d+)\/pay\/now$/))) { // the token from Square's own box, or the saved card
      const inv = await H.getInvoice(db, Number(x[1]));
      if (!inv || inv.user_id !== acc.id || inv.state === 'draft' || inv.state === 'void') return bad('Not found.', 404);
      if (body.save_card && me.id !== acc.id) return bad(`Only the account holder can save a card. You can still pay. ${A.STUCK}`, 403);
      if (!(await H.allow(db, 'pay:' + acc.id, c.practice ? 100 : 8, 60))) return bad(`That is a lot of tries. Wait an hour, or call 631-871-5957.`, 429);
      const r = await H.payNow(db, c, me, acc, inv, body); if (!r.ok) return bad(`${r.error} ${A.STUCK}`); return json(200, r);
    }
    // the saved card: seeing it is plain; saving, changing or removing it takes one more code (the owner's rule), and only the account holder
    if (is('GET', /^\/account\/card$/)) {
      const s = await H.settings(db); const pw = H.payWay(c, s);
      return json(200, { ok: true, saved: H.savedCard(acc), holder: me.id === acc.id, consent: H.CARD_CONSENT, open: pw === 'practice' || pw === 'square',
        box: pw === 'square' ? { kind: 'square', sdk: c.square.sdk, app_id: c.square.app, location_id: c.square.location } : pw === 'practice' ? { kind: 'practice' } : null });
    }
    if ((x = is('POST', /^\/account\/card(\/remove)?$/))) {
      if (me.id !== acc.id) return bad(`Only the account holder can change the saved card. ${A.STUCK}`, 403);
      const no = await needCode(); if (no) return no;
      const r = x[1] ? await H.removeCard(db, c, me, acc) : await H.saveCard(db, c, me, acc, body);
      return r.ok ? json(200, r) : bad(`${r.error} ${A.STUCK}`);
    }
    if ((x = /^\/invoices\/(\d+)(\/pay)?$/.exec(path))) {
      const inv = await H.getInvoice(db, Number(x[1]));
      if (!inv || inv.user_id !== acc.id || inv.state === 'draft' || inv.state === 'void') return bad('Not found.', 404);
      if (m === 'GET' && !x[2]) { const { pay_ref, ...safe } = inv; return json(200, { ok: true, invoice: await H.dualPriced(db, safe), ways: await H.waysToPay(db, c, inv) }); }
      if (m === 'POST' && x[2]) { if (inv.left_cents <= 0) return bad('This invoice is already paid.'); const link = await H.payLink(db, c, inv, acc, body.method === 'ach' ? 'ach' : 'card'); if (link.ok === false) return bad(link.error, 400); await H.log(db, me.id, acc.id, 'started paying online', inv.number); return json(200, { ok: true, ...link, can_save: me.id === acc.id }); }
    }
    if (is('GET', /^\/tickets$/)) return json(200, { ok: true, tickets: await H.listTickets(db, { userId: acc.id }) });
    if (is('POST', /^\/tickets$/)) { const r = await H.openTicket(db, c, me, acc, body); return json(r.status || (r.ok ? 200 : 400), r); }
    if ((x = /^\/tickets\/(\d+)(\/reply)?$/.exec(path))) {
      const t = await H.getTicket(db, Number(x[1]));
      if (!t || t.user_id !== acc.id) return bad('Not found.', 404);
      if (m === 'GET' && !x[2]) return json(200, { ok: true, ticket: t });
      if (m === 'POST' && x[2]) { const r = await H.replyTicket(db, c, me, t.id, { body: body.body, solved: body.solved, photos: body.photos }); return json(r.status || 200, r); }
    }
    if (is('POST', /^\/account$/)) { const r = await H.saveAccount(db, me, body); return json(r.ok ? 200 : 400, r); }
    // one more person on the account: the account holder adds them; the office is told; they pick their own password from an invite
    if (is('GET', /^\/account\/people$/)) {
      const rows = await db.all("SELECT * FROM users WHERE account_of = ? AND archived = 0 ORDER BY id", [acc.id]);
      return json(200, { ok: true, can_add: me.id === acc.id && rows.length < 1, holder: me.id === acc.id, people: rows.map((u) => ({ id: u.id, name: H.fullName(u), phone: H.prettyPhone(u.phone), email: u.email, signed_in: !!u.last_signin })) });
    }
    if (is('POST', /^\/account\/people$/)) {
      if (me.id !== acc.id) return bad(`Only the account holder can add someone. ${A.STUCK}`, 403);
      if ((await db.get('SELECT COUNT(*) AS n FROM users WHERE account_of = ? AND archived = 0', [acc.id])).n >= 1) return bad(`One more person is the limit. Remove them first to add someone else. ${A.STUCK}`);
      const phone = H.phoneE164(body.phone); const email = H.emailNorm(body.email); const first = String(body.first_name || '').trim().slice(0, 60);
      if (!first) return bad(`Type their first name. ${A.STUCK}`);
      if (body.phone && !phone) return bad(`That mobile number does not look right. ${A.STUCK}`);
      if (body.email && !H.isEmail(email)) return bad(`That email does not look right. ${A.STUCK}`);
      if (!phone && !H.isEmail(email)) return bad(`Type their mobile number or email. That is how they sign in. ${A.STUCK}`);
      if ((phone && await H.findUser(db, phone)) || (H.isEmail(email) && await H.findUser(db, email))) return bad(`That number or email already has an account. ${A.STUCK}`, 409);
      const r = await db.run("INSERT INTO users (role, first_name, last_name, phone, email, account_of, created_at, updated_at) VALUES ('client', ?, ?, ?, ?, ?, ?, ?)", [first, String(body.last_name || '').trim().slice(0, 60), phone, H.isEmail(email) ? email : '', acc.id, H.now(), H.now()]);
      const added = await db.get('SELECT * FROM users WHERE id = ?', [r.id]);
      await A.makeInvite(db, c, me, added, true);
      await H.log(db, me.id, acc.id, 'added a person', H.fullName(added));
      await H.tellOffice(db, c, `${H.fullName(acc)} added ${H.fullName(added)} (${H.prettyPhone(phone) || email}) to their account. ${c.base}/hub/office/clients/${acc.id}`);
      return json(200, { ok: true, id: r.id });
    }
    if ((x = is('POST', /^\/account\/people\/(\d+)\/remove$/))) {
      if (me.id !== acc.id) return bad(`Only the account holder can remove someone. ${A.STUCK}`, 403);
      const u = await db.get('SELECT * FROM users WHERE id = ? AND account_of = ? AND archived = 0', [Number(x[1]), acc.id]); if (!u) return bad('Not found.', 404);
      await db.run('UPDATE users SET archived = 1, updated_at = ? WHERE id = ?', [H.now(), u.id]); await db.run('DELETE FROM sessions WHERE user_id = ?', [u.id]);
      await H.log(db, me.id, acc.id, 'removed a person', H.fullName(u));
      return json(200, { ok: true });
    }
    // More From Piets: what else Piets does (minus what they have), Ask About This, the owner's partners. Refer a Friend.
    if (is('GET', /^\/more$/)) { const own = await G.owned(db, acc.id); return json(200, { ok: true, services: G.SERVICES.filter((s) => !own.keys.includes(s.key)), owned: G.SERVICES.filter((s) => own.keys.includes(s.key)).map((s) => s.name), partners: await G.partners(db) }); }
    if (is('POST', /^\/asks$/)) { if (!(await H.allow(db, 'asks:' + me.id, 10, 60))) return bad(`That is a lot of asks in one hour. Please call 631-871-5957.`, 429); const r = await G.ask(db, c, me, acc, body); return json(r.ok ? 200 : 400, r); }
    if (is('GET', /^\/refer$/)) return json(200, { ok: true, ...(await G.referral(db, c, acc)) });
    // demo review: look at the demo, point at things, leave notes, send them to the office
    // The owner's rule (Jan 2 2027): demos shut at the pause (day 14), not at the full lock (day 30). Billing and Support stay open.
    if (is('GET', /^\/demos$/)) return json(200, { ok: true, demos: acct.locked ? [] : await R.listDemos(db, acc.id, true, acct.paused) });
    if ((x = /^\/demos\/(\d+)(\/notes(?:\/(\d+)\/remove)?|\/send|\/suggest)?$/.exec(path))) {
      const d = await R.getDemo(db, x[1]); if (!d || d.user_id !== acc.id) return bad('Not found.', 404);
      if (acct.locked) return bad(`Your account is locked. Pay what is due and this opens again. ${A.STUCK}`, 403);
      if (m === 'GET' && !x[2]) return json(200, await R.clientView(db, c, d, acct.paused));
      if (m === 'POST' && x[2] && acct.paused) return bad(`Your account is paused. Pay what is due and your demo opens again. ${A.STUCK}`, 403);
      if (m === 'POST' && x[2]) { const r = x[2] === '/send' ? await R.sendNotes(db, c, me, d) : x[2] === '/suggest' ? await R.suggest(db, c, me, d, body) : x[3] ? await R.removeNote(db, d, x[3]) : await R.addNote(db, me, d, body); return json(r.status || (r.ok ? 200 : 400), r); }
    }
    return bad('Not found.', 404);
  }

  // ---- a reseller (Jan 2 2027): only the clients they brought on. Every address of theirs is in hub/reseller.js; none of the office's is. ----
  if (isReseller) return RS.routes({ db, c, me, m, path, body, query: req.query, json, bad, needCode });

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
    if (m === 'GET') return json(200, { ok: true, demos: await R.listDemos(db, u.id), demos_off: !!u.demos_off, account_paused: u.status === 'paused' });
    if (m === 'POST') {
      const no = ownerOnly(); if (no) return no; const r = await R.addDemo(db, me, u.id, body); if (!r.ok) return json(400, r);
      if (body.share === false) return json(200, r); // one step: add it and share it (the client gets one link; a reminder goes before the time runs out)
      const o = await R.openDemo(db, c, me, await R.getDemo(db, r.id), body.hours); return json(200, { ...r, ...o });
    }
  }
  if ((x = /^\/office\/demos\/(\d+)(\/open|\/block|\/next|\/decide|\/code)?$/.exec(path))) {
    const d = await R.getDemo(db, x[1]); if (!d) return bad('Not found.', 404);
    if (m === 'GET' && !x[2]) return json(200, await R.officeView(db, c, d));
    if (m === 'POST' && x[2]) {
      const no = ownerOnly(); if (no) return no;
      const r = x[2] === '/code' ? { ok: true, ...(await R.newCode(db, c, me, d)) } : x[2] === '/open' ? await R.openDemo(db, c, me, d, body.hours) : x[2] === '/block' ? await R.blockDemo(db, me, d, !!body.on) : x[2] === '/next' ? await R.proposeNext(db, me, d, body) : await R.decideNext(db, me, d, !!body.use);
      return json(r.status || (r.ok ? 200 : 400), r);
    }
  }
  if ((x = is('POST', /^\/office\/demos\/(\d+)\/suggestions\/(\d+)$/))) {
    const no = ownerOnly(); if (no) return no; const d = await R.getDemo(db, x[1]); if (!d) return bad('Not found.', 404);
    const r = await R.decideSuggestion(db, me, d, x[2], !!body.use); return json(r.status || (r.ok ? 200 : 400), r);
  }
  if ((x = is('POST', /^\/office\/demo-notes\/(\d+)$/))) { const no = ownerOnly(); if (no) return no; const r = await R.decideNote(db, me, x[1], body.state); return json(r.status || (r.ok ? 200 : 400), r); }
  if (is('POST', /^\/office\/site-uploads$/)) { const no = ownerOnly(); if (no) return no; const r = await R.uploadStart(db, me, body); return json(r.ok ? 200 : 400, r); }
  if ((x = is('POST', /^\/office\/site-uploads\/([a-z0-9-]{8,80})\/(file|done)$/))) {
    const no = ownerOnly(); if (no) return no;
    const r = x[2] === 'file' ? await R.uploadFile(db, x[1], body) : await R.uploadDone(db, me, x[1]);
    return json(r.status || (r.ok ? 200 : 400), r);
  }
  if (is('GET', /^\/office\/sites$/)) return json(200, { ok: true, sites: R.listSites().filter((x) => !x.state || x.state === 'ready').map((x) => ({ key: x.key, title: x.title, pages: (x.pages || []).length })) }); // archived and older versions are not offered for new demos
  // Manage Demo Sites (Dec 8 2026): the list, rename, archive (never delete); a newer upload goes through site-uploads with replaces
  if (is('GET', /^\/office\/demo-sites$/)) return json(200, { ok: true, sites: await R.manageSites(db) });
  if ((x = is('POST', /^\/office\/demo-sites\/([a-z0-9-]{8,80})$/))) {
    const no = ownerOnly(); if (no) return no;
    const r = 'archive' in body ? await R.archiveSite(db, me, x[1], !!body.archive) : await R.renameSite(db, me, x[1], body.title);
    return json(r.status || (r.ok ? 200 : 400), r);
  }
  if ((x = is('POST', /^\/office\/clients\/(\d+)\/demos-onoff$/))) {
    const no = ownerOnly(); if (no) return no; const u = await client(x[1]); if (!u) return bad('Not found.', 404);
    return json(200, await R.clientDemosOnOff(db, me, u.id, !!body.on));
  }
  if (is('GET', /^\/office\/demos-waiting$/)) return json(200, { ok: true, demos: await R.demosWaiting(db) });
  // Resellers (Jan 2 2027). The owner adds them, sees them all, moves a client and shuts one off. A tech does none of it.
  // A new reseller, a reseller turned back on and a client moved to a reseller each hand a key to someone: one more code first.
  if (is('GET', /^\/office\/resellers$/)) { const no = ownerOnly(); if (no) return no; return json(200, { ok: true, resellers: await RS.ownerList(db) }); }
  if (is('POST', /^\/office\/resellers$/)) { const no = ownerOnly(); if (no) return no; const nc = await needCode(); if (nc) return nc; const r = await RS.ownerAdd(db, c, me, body); return json(r.status || (r.ok ? 200 : 400), r); }
  if ((x = is('POST', /^\/office\/resellers\/(\d+)(\/invite)?$/))) {
    const no = ownerOnly(); if (no) return no;
    if (!x[2] && (!('on' in body) || body.on)) { const nc = await needCode(); if (nc) return nc; } // shutting one off needs no code; everything else does
    const r = x[2] ? await RS.ownerInvite(db, c, me, x[1]) : await RS.ownerSave(db, c, me, x[1], body); return json(r.status || (r.ok ? 200 : 400), r);
  }
  if ((x = is('POST', /^\/office\/clients\/(\d+)\/reseller$/))) {
    const no = ownerOnly(); if (no) return no; const u = await client(x[1]); if (!u) return bad('Not found.', 404);
    if (Number(body.reseller_id)) { const nc = await needCode(); if (nc) return nc; } // back to Piets needs no code
    const r = await RS.ownerMove(db, c, me, u, body.reseller_id); return json(r.status || (r.ok ? 200 : 400), r);
  }
  if (is('GET', /^\/office\/clients$/)) return json(200, { ok: true, clients: (await H.officeClients(db)).map(noMoney), money: isOwner });
  // Asks, referrals and partners (the owner's money side)
  if (is('GET', /^\/office\/growth$/)) { const no = ownerOnly(); if (no) return no; return json(200, { ok: true, asks: await G.asks(db, { open: req.query.all !== '1' }), referrals: await G.officeReferrals(db), partners: await G.partners(db, { forClient: false }) }); }
  if ((x = is('POST', /^\/office\/asks\/(\d+)$/))) { await db.run('UPDATE asks SET status = ?, done_at = ? WHERE id = ?', [body.status === 'new' ? 'new' : 'done', H.now(), Number(x[1])]); return json(200, { ok: true }); }
  if ((x = is('POST', /^\/office\/referrals\/(\d+)$/))) { const no = ownerOnly(); if (no) return no; const r = await G.markRewarded(db, me, x[1], body.note); return json(r.status || (r.ok ? 200 : 400), r); }
  if ((x = is('POST', /^\/office\/partners(?:\/(\d+))?$/))) { const no = ownerOnly(); if (no) return no; if (x[1] && body.archive) { await db.run('UPDATE partners SET archived = 1, updated_at = ? WHERE id = ?', [H.now(), Number(x[1])]); return json(200, { ok: true }); } const r = await G.savePartner(db, me, x[1], body); return json(r.ok ? 200 : 400, r); }
  // job 9: a backup of all client data, downloaded by the owner after one more code. Logged, and the owner is told.
  if (is('POST', /^\/office\/backup$/)) {
    const no = ownerOnly(); if (no) return no; const nc = await needCode(); if (nc) return nc;
    const b = await H.backup(db); await H.log(db, me.id, null, 'downloaded a backup', `${b.rows} rows`);
    await H.tellOffice(db, c, `A backup of the whole hub (${b.rows} rows) was downloaded by ${H.fullName(me)}. Not you? Change your password now.`, 'security');
    return json(200, { ok: true, backup: b });
  }
  if (is('GET', /^\/office\/square\/customers$/)) { const no = ownerOnly(); if (no) return no; const r = await H.squareCustomers(db, c, req.query.q); return json(r.ok ? 200 : 400, r); }
  if (is('POST', /^\/office\/clients$/)) {
    const phone = H.phoneE164(body.phone); const email = H.emailNorm(body.email);
    if (!String(body.first_name || '').trim()) return bad('Type a first name.');
    if (!phone && !H.isEmail(email)) return bad('Type a mobile number or an email. That is how they sign in.');
    if ((phone && await H.findUser(db, phone)) || (H.isEmail(email) && await H.findUser(db, email))) return bad('Someone with that number or email is already in the hub.');
    const r = await db.run("INSERT INTO users (role, first_name, last_name, company, phone, email, town, square_id, created_at, updated_at) VALUES ('client', ?, ?, ?, ?, ?, ?, ?, ?, ?)", [String(body.first_name).trim().slice(0, 60), String(body.last_name || '').trim().slice(0, 60), String(body.company || '').trim().slice(0, 120), phone, H.isEmail(email) ? email : '', String(body.town || '').trim().slice(0, 80), String(body.square_id || '').replace(/[^\w-]/g, '').slice(0, 64), H.now(), H.now()]);
    await H.log(db, me.id, r.id, 'client added by the office');
    const added = await db.get('SELECT * FROM users WHERE id = ?', [r.id]);
    const inv = body.invite === false ? null : await A.makeInvite(db, c, me, added, true);
    return json(200, { ok: true, id: r.id, invite: inv ? inv.link : '' });
  }
  // Help a Client Sign In: the owner unlocks, forgets their devices, or sends a fresh setup link. The client then picks their own password.
  if ((x = /^\/office\/clients\/(\d+)\/signin$/.exec(path))) {
    const no = ownerOnly(); if (no) return no;
    const u = await client(x[1]); if (!u) return bad('Not found.', 404);
    if (m === 'POST') {
      if (body.do === 'unlock') await A.unlock(db, me, u);
      else if (body.do === 'forget') { await A.forgetDevices(db, c, me, u); await db.run('DELETE FROM sessions WHERE user_id = ?', [u.id]); }
      else if (body.do === 'invite' || body.do === 'link') { const inv = await A.makeInvite(db, c, me, u, body.do === 'invite'); return json(200, { ok: true, link: inv.link, info: await A.signinInfo(db, c, await client(u.id)) }); }
      else return bad('Pick unlock, forget or invite.');
    }
    return json(200, { ok: true, info: await A.signinInfo(db, c, await client(u.id)) });
  }
  if (is('GET', /^\/office\/signin-help$/)) {
    const no = ownerOnly(); if (no) return no;
    const rows = await db.all("SELECT * FROM users WHERE role = 'client' AND archived = 0 ORDER BY first_name, last_name");
    const t = H.now();
    const names = Object.fromEntries(rows.map((u) => [u.id, H.fullName(u)]));
    return json(200, { ok: true, clients: rows.map((u) => ({ id: u.account_of || u.id, name: H.fullName(u) + (u.account_of ? ` (on ${names[u.account_of] || 'another'}'s account)` : ''), company: u.company, phone: H.prettyPhone(u.phone), email: u.email, has_password: !!u.pw_hash, locked: !!(u.locked_until && u.locked_until > t), last_signin: u.last_signin })) });
  }
  if ((x = is('POST', /^\/office\/devices\/(\d+)\/reveal$/))) {
    const d = await db.get('SELECT * FROM devices WHERE id = ? AND archived = 0', [Number(x[1])]);
    if (!d || !d.login_secret) return bad('Not found.', 404);
    const no = await needCode(); if (no) return no;
    const r = await H.revealLogin(db, c, me, d); return json(r.ok ? 200 : 400, r);
  }
  if ((x = is('POST', /^\/office\/devices\/(\d+)\/wifi$/))) {
    const d = await db.get("SELECT * FROM devices WHERE id = ? AND archived = 0 AND kind = 'network'", [Number(x[1])]); if (!d) return bad('Not found.', 404);
    const no = await needCode(); if (no) return no;
    await H.log(db, me.id, d.user_id, 'saw the wifi password', d.label); return json(200, { ok: true, ...H.wifiOf(c, d) });
  }
  if ((x = /^\/office\/clients\/(\d+)(?:\/(devices|websites|invoices|plans|tickets|pause|unpause|hold))?$/.exec(path))) {
    const u = await client(x[1]);
    if (!u) return bad('Not found.', 404);
    const part = x[2];
    if (m === 'GET' && !part) {
      return json(200, { ok: true, client: { ...H.publicUser(u), notes_private: u.notes_private, need: u.need, created_at: u.created_at, pause_reason: u.pause_reason }, account: noMoney({ account: await H.accountState(db, u) }).account,
        devices: await Promise.all((await H.listDevices(db, u.id, { forClient: false })).map(async (d) => (d.kind !== 'network' ? d : { ...d, conn: Object.fromEntries(Object.entries(H.connOf(c, await db.get('SELECT * FROM devices WHERE id = ?', [d.id]))).filter(([k]) => !['clientSecret', 'apiKey'].includes(k))) }))), vault_consent_at: u.vault_consent_at, saved_card: H.savedCard(u), card_consent_at: u.card_consent_at, card_consent_words: u.card_consent_words, websites: await H.listWebsites(db, u.id, { forClient: false }), invoices: isOwner ? await H.listInvoices(db, u.id, { drafts: true }) : [],
        plans: isOwner ? await db.all('SELECT id, name, amount_cents, bill_day, active FROM plans WHERE user_id = ? ORDER BY id', [u.id]) : [], tickets: await H.listTickets(db, { userId: u.id }), activity: await H.activity(db, { userId: u.id, limit: 15 }), money: isOwner,
        people: (await db.all('SELECT * FROM users WHERE account_of = ? AND archived = 0 ORDER BY id', [u.id])).map((p) => ({ id: p.id, name: H.fullName(p), phone: H.prettyPhone(p.phone), email: p.email, has_password: !!p.pw_hash })), square_id: u.square_id,
        // who manages this client: a reseller, or Piets (Jan 2 2027). Only the owner gets the list to move them.
        reseller: (await RS.ownerPick(db)).find((r) => r.id === u.reseller_id) || null, resellers: isOwner ? await RS.ownerPick(db) : [] });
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
    if (part === 'devices') { const id = await H.saveDevice(db, me, u.id, null, body); const l = await H.saveLogin(db, c, me, u.id, id, { ...body, login_consent: body.login_consent || !!u.vault_consent_at }); const n = await H.saveNetwork(db, c, me, u.id, id, body, isOwner); return json(200, { ok: true, id, login_error: l.ok ? (n.ok ? '' : n.error) : l.error }); }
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
    if (table === 'devices') {
      const holder = await db.get('SELECT vault_consent_at FROM users WHERE id = ?', [row.user_id]);
      const l = await H.saveLogin(db, c, me, row.user_id, row.id, { ...body, login_consent: body.login_consent || !!holder?.vault_consent_at }); if (!l.ok) return bad(l.error); // check the password first, so nothing half-saves
      const n = await H.saveNetwork(db, c, me, row.user_id, row.id, body, isOwner); if (!n.ok) return bad(n.error);
      await H.saveDevice(db, me, row.user_id, row.id, body);
    } else await H.saveWebsite(db, me, row.user_id, row.id, body);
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
  if (is('GET', /^\/office\/tickets$/)) return json(200, { ok: true, tickets: await H.listTickets(db, { openOnly: req.query.all !== '1', withReseller: true }) });
  if ((x = /^\/office\/tickets\/(\d+)(\/reply|\/archive)?$/.exec(path))) {
    const t = await H.getTicket(db, Number(x[1]), { withPrivate: true, authors: true });
    if (!t) return bad('Not found.', 404);
    if (m === 'GET' && !x[2]) {
      const u = await db.get('SELECT * FROM users WHERE id = ?', [t.user_id]); const rs = await H.activeReseller(db, u && u.reseller_id);
      // a reply a reseller wrote carries their name, so the owner can tell it from his own
      const messages = t.messages.map(({ by_id, by_role, by_name, ...msg }) => (by_role === 'reseller' ? { ...msg, by: `${by_name || 'A reseller'}, reseller` } : msg));
      return json(200, { ok: true, ticket: { ...t, messages }, client: H.publicUser(u), reseller: rs && t.about !== RS.BILLING ? H.fullName(rs) : '' });
    }
    if (m === 'POST' && x[2] === '/reply') { const r = await H.replyTicket(db, c, me, t.id, body); return json(r.status || 200, r); }
    if (m === 'POST' && x[2] === '/archive') { await db.run('UPDATE tickets SET archived = 1, updated_at = ? WHERE id = ?', [H.now(), t.id]); await H.log(db, me.id, t.user_id, 'ticket put away', t.number); return json(200, { ok: true }); }
  }
  if (is('GET', /^\/office\/billing$/)) { const no = ownerOnly(); if (no) return no; const all = await H.officeClients(db); return json(200, { ok: true, rules: await H.rules(db), rows: all.filter((u) => u.account.owes_cents > 0 || u.account.paused).sort((a, b) => b.account.late_days - a.account.late_days) }); }
  if (is('POST', /^\/office\/billing\/run$/)) { const no = ownerOnly(); if (no) return no; return json(200, { ok: true, ...(await H.runBilling(db, c)) }); }
  if (/^\/office\/settings$/.test(path)) {
    const no = ownerOnly(); if (no) return no;
    if (m === 'POST') await H.saveSettings(db, body);
    const team = await db.all("SELECT id, role, first_name, last_name, phone, email FROM users WHERE role IN ('owner', 'tech') AND archived = 0 ORDER BY role, first_name");
    return json(200, { ok: true, settings: await H.settings(db), connected: { cards: !!c.stripe, square: !!(c.square && c.square.app && c.square.location), square_notices: !!c.square?.hook, codes: !!c.verify, texts: !!c.twilio, email: !!c.smtp, practice: c.practice }, team: team.map((t) => ({ ...t, phone: H.prettyPhone(t.phone) })) });
  }
  if (is('POST', /^\/office\/team$/)) {
    const no = ownerOnly(); if (no) return no;
    const phone = H.phoneE164(body.phone); const email = H.emailNorm(body.email);
    if (!String(body.first_name || '').trim() || (!phone && !H.isEmail(email))) return bad('Type a first name and a mobile number or email.');
    if ((phone && await H.findUser(db, phone)) || (H.isEmail(email) && await H.findUser(db, email))) return bad('Someone with that number or email is already in the hub.');
    const r = await db.run("INSERT INTO users (role, first_name, last_name, phone, email, created_at, updated_at) VALUES ('tech', ?, ?, ?, ?, ?, ?)", [String(body.first_name).trim().slice(0, 60), String(body.last_name || '').trim().slice(0, 60), phone, H.isEmail(email) ? email : '', H.now(), H.now()]);
    const inv = await A.makeInvite(db, c, me, await db.get('SELECT * FROM users WHERE id = ?', [r.id]), true); // they pick their own password; nobody else ever knows it
    return json(200, { ok: true, invite: inv.link });
  }
  if (is('GET', /^\/office\/outbox$/)) { const no = ownerOnly(); if (no) return no; return json(200, { ok: true, practice: c.practice, rows: await db.all('SELECT o.id, o.channel, o.dest, o.subject, o.body, o.kind, o.sent, o.error, o.created_at, u.first_name, u.last_name FROM outbox o LEFT JOIN users u ON u.id = o.user_id ORDER BY o.created_at DESC, o.id DESC LIMIT 60') }); }
  return bad('Not found.', 404);
}
