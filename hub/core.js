// Piets Client Hub - the rules (fresh build, Dec 2026). No web code in here: api.js calls these.
import crypto from 'node:crypto';
import { BRANDS } from './net.js';
import { dbUrl, dbToken } from './db.js';

const DAY = 86400000;
export const now = () => new Date().toISOString();
/** The calendar day where the business is (Long Island). Bills come due and go late by this calendar, not by a clock five hours away. */
const LOCAL_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
export const day = (d = new Date()) => (typeof d === 'string' ? d.slice(0, 10) : LOCAL_DAY.format(d));
const addDays = (n, from = new Date()) => new Date(from.getTime() + n * DAY);
const midnight = (dstr) => new Date(dstr + 'T00:00:00Z').getTime();
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');

// ---------- setup ----------
export function config(env = process.env) {
  const stripe = env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET ? { key: env.STRIPE_SECRET_KEY, hook: env.STRIPE_WEBHOOK_SECRET } : null;
  // texts that are not codes (notices, reminders) need a registered Twilio number; sign-in codes go through Twilio Verify, which needs no number
  const twilio = env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_PHONE_NUMBER ? { sid: env.TWILIO_ACCOUNT_SID, token: env.TWILIO_AUTH_TOKEN, from: env.TWILIO_PHONE_NUMBER } : null;
  const verify = env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_VERIFY_SID ? { sid: env.TWILIO_ACCOUNT_SID, token: env.TWILIO_AUTH_TOKEN, service: env.TWILIO_VERIFY_SID } : null;
  const smtp = env.SMTP_USER && env.SMTP_PASS ? { host: env.SMTP_HOST || 'smtp.gmail.com', port: Number(env.SMTP_PORT || 465), secure: String(env.SMTP_SECURE || 'true') !== 'false', user: env.SMTP_USER, pass: env.SMTP_PASS } : null;
  const practice = !dbUrl(env); // practice mode shows sign-in codes on screen, so it can never sit on top of a real database
  return {
    practice, stripe: practice ? null : stripe, twilio: practice ? null : twilio, verify: practice ? null : verify, smtp: practice ? null : smtp,
    vault: practice ? 'practice-only-vault-key-never-used-live' : env.HUB_VAULT_KEY || '',
    square: practice || !env.SQUARE_ACCESS_TOKEN ? null : { token: env.SQUARE_ACCESS_TOKEN, base: env.SQUARE_ENV === 'sandbox' ? 'https://connect.squareupsandbox.com' : 'https://connect.squareup.com', location: env.SQUARE_LOCATION_ID || '', app: env.SQUARE_APP_ID || '',
      // job 6: Square's own card box (Web Payments SDK) and its signed notices
      sdk: env.SQUARE_ENV === 'sandbox' ? 'https://sandbox.web.squarecdn.com/v1/square.js' : 'https://web.squarecdn.com/v1/square.js', sandbox: env.SQUARE_ENV === 'sandbox',
      hook: env.SQUARE_WEBHOOK_SIGNATURE_KEY || '', hookUrl: env.SQUARE_WEBHOOK_URL || (env.HUB_BASE_URL || 'https://pietstechsolutions.com').replace(/\/+$/, '') + '/api/hub?__p=square/webhook' },
    base: (env.HUB_BASE_URL || 'https://pietstechsolutions.com').replace(/\/+$/, ''),
    notifyEmail: env.HUB_NOTIFY_EMAIL || 'pietstechsolutions@gmail.com', // Dec 8 2026 (Matt): demo notes are emailed here; a text goes too only when a texting service is set up
    pepper: env.HUB_SECRET || 'practice-only-secret', cron: env.CRON_SECRET || '',
    ownerEmail: (env.HUB_OWNER_EMAIL || env.OWNER_EMAIL || 'pietstechsolutions@gmail.com').toLowerCase(), ownerPhone: phoneE164(env.HUB_OWNER_PHONE || ''),
    name: 'Piets Technology Solutions', phone: '631-871-5957', email: 'pietstechsolutions@gmail.com', site: 'pietstechsolutions.com'
  };
}
/** The live hub must never run on the practice secret. */
export function liveProblems(env = process.env) {
  const out = [];
  if (!dbUrl(env)) {
    // On the website's host, practice mode stays shut unless it is switched on by name: no example hub can appear on the real site by accident.
    if (env.VERCEL && env.HUB_PRACTICE !== '1') out.push('The hub is not switched on yet: no database is connected');
    return out;
  }
  if (!dbToken(env)) out.push('The database key is missing');
  // HUB_SECRET and HUB_VAULT_KEY are optional (Dec 7 2026): when the host has none, the hub makes its own long random keys once and keeps them in the database (table hub_keys, never in a backup)
  if (env.HUB_SECRET && env.HUB_SECRET.length < 32) out.push('HUB_SECRET must be a long random string (32+ characters)');
  if (env.HUB_VAULT_KEY && env.HUB_VAULT_KEY.length < 32) out.push('HUB_VAULT_KEY must be a long random string (32+ characters): it locks the saved device passwords');
  const codes = env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_VERIFY_SID; const mail = env.SMTP_USER && env.SMTP_PASS;
  if (!codes && !mail && env.VERCEL_ENV !== 'preview') out.push('No way to send sign-in codes: connect Twilio Verify (texts and calls) or email first, or nobody can sign in');
  return out;
}
/** The live keys: the host's own when set, otherwise the hub's own random ones, made once and kept in the database. */
export async function withKeys(db, c, env = process.env) {
  if (c.practice) return c;
  const own = async (k) => {
    const have = await db.get('SELECT v FROM hub_keys WHERE k = ?', [k]); if (have) return have.v;
    await db.run('INSERT OR IGNORE INTO hub_keys (k, v, created_at) VALUES (?, ?, ?)', [k, crypto.randomBytes(48).toString('base64url'), now()]);
    return (await db.get('SELECT v FROM hub_keys WHERE k = ?', [k])).v; // two first starts at once both end up with the same key
  };
  return { ...c, pepper: env.HUB_SECRET || await own('secret'), vault: env.HUB_VAULT_KEY || await own('vault') };
}

export const DEFAULTS = {
  remind_days: '3,7,12', pause_day: '14', lock_day: '30', due_days: '0', signup_open: '1', remember_days: '90', referral_reward: '', network_live: '0', square_pay: '0', pilot_on: '1', pilot_people: '',
  card_fee_percent: '4', ach_fee_percent: '2', ach_open: '1', // dual pricing, the owner's rule (Dec 6 2026): any card pays the cash price + 4%, a bank transfer + 2%
  invid_app: 'Paramont CMS', invid_cms: 'https://paramontcms.invidtech.com', invid_web: 'https://www.autonat.com', ens_app: 'ENS Ti', ens_web: 'https://www.autonat.com'
};
export async function settings(db) {
  const out = { ...DEFAULTS };
  for (const r of await db.all('SELECT k, v FROM settings')) if (r.k in DEFAULTS) out[r.k] = r.v;
  return out;
}
export async function saveSettings(db, body) {
  for (const k of Object.keys(DEFAULTS)) {
    if (!(k in body)) continue;
    let v = String(body[k] ?? '').trim().slice(0, k === 'pilot_people' ? 600 : 200);
    if (k === 'remind_days') v = v.split(',').map((x) => parseInt(x, 10)).filter((n) => n > 0 && n < 366).sort((a, b) => a - b).join(',');
    if (k === 'pause_day') v = String(Math.max(1, Math.min(365, parseInt(v, 10) || 14)));
    if (k === 'lock_day') v = String(Math.max(1, Math.min(365, parseInt(v, 10) || 30)));
    if (k === 'remember_days') v = String(Math.max(1, Math.min(365, parseInt(v, 10) || 90)));
    if (k === 'due_days') v = String(Math.max(0, Math.min(90, parseInt(v, 10) || 0)));
    if (k === 'card_fee_percent' || k === 'ach_fee_percent') v = String(Math.max(0, Math.min(10, Number(v) || 0)));
    if (k === 'pilot_people') v = v.split(/[\s,;]+/).map((x) => (isEmail(x) ? emailNorm(x) : phoneE164(x))).filter(Boolean).join(', ');
    if (k === 'signup_open' || k === 'ach_open' || k === 'network_live' || k === 'square_pay' || k === 'pilot_on') v = v === '1' || v === 'true' ? '1' : '0';
    if (k.endsWith('_web') || k === 'invid_cms') v = safeUrl(v);
    await db.run('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', [k, v]);
  }
  return settings(db);
}

// ---------- small helpers ----------
export function phoneE164(raw) {
  const d = String(raw || '').replace(/\D/g, '');
  if (d.length === 10) return '+1' + d;
  if (d.length === 11 && d[0] === '1') return '+' + d;
  return '';
}
export const prettyPhone = (p) => { const m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(p || ''); return m ? `${m[1]}-${m[2]}-${m[3]}` : (p || ''); };
export const emailNorm = (raw) => String(raw || '').trim().toLowerCase();
export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || ''));
export function safeUrl(raw) {
  const v = String(raw || '').trim();
  if (!v) return '';
  try { const u = new URL(/^https?:\/\//i.test(v) ? v : 'https://' + v); return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : ''; } catch { return ''; }
}
export const money = (cents) => '$' + (Math.round(cents) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const text = (v, max) => String(v ?? '').trim().slice(0, max);
const fullName = (u) => [u.first_name, u.last_name].filter(Boolean).join(' ') || 'Client';
export async function log(db, actorId, userId, what, detail = '') {
  await db.run('INSERT INTO log (actor_id, user_id, what, detail, created_at) VALUES (?, ?, ?, ?, ?)', [actorId || null, userId || null, what, String(detail).slice(0, 300), now()]);
}
/** Counts tries in the database, because a serverless site has no memory between requests. True = allowed. */
export async function allow(db, key, max, minutes) {
  const k = sha(key).slice(0, 40); const t = now();
  const row = await db.get('SELECT n, until FROM limits WHERE k = ?', [k]);
  if (!row || row.until < t) { await db.run('INSERT INTO limits (k, n, until) VALUES (?, 1, ?) ON CONFLICT(k) DO UPDATE SET n = 1, until = excluded.until', [k, addDays(minutes / 1440).toISOString()]); return true; }
  if (row.n >= max) return false;
  await db.run('UPDATE limits SET n = n + 1 WHERE k = ?', [k]);
  return true;
}

// ---------- telling people things (text first, email second; practice mode only writes it down) ----------
async function deliver(c, channel, dest, subject, body) {
  if (channel === 'sms') {
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${c.twilio.sid}/Messages.json`, {
      method: 'POST', headers: { authorization: 'Basic ' + Buffer.from(c.twilio.sid + ':' + c.twilio.token).toString('base64'), 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ To: dest, From: c.twilio.from, Body: body }).toString()
    });
    if (!r.ok) throw new Error('Text service answered ' + r.status);
  } else {
    const nodemailer = (await import('nodemailer')).default;
    const t = nodemailer.createTransport({ host: c.smtp.host, port: c.smtp.port, secure: c.smtp.secure, auth: { user: c.smtp.user, pass: c.smtp.pass } });
    await t.sendMail({ from: `"${c.name}" <${c.smtp.user}>`, to: dest, subject, text: body });
  }
}
/** Job 9, the pilot (the owner's rule: no text or email to a real client until he says so). While it is on, a client gets no message and no
 *  code unless their phone or email (or their account holder's) is on the pilot list. Piets staff are never held. Practice mode is never held. */
export async function pilotBlocks(db, c, user) {
  if (c.practice || !user || user.role !== 'client') return false;
  const s = await settings(db); if (s.pilot_on !== '1') return false;
  const list = new Set(String(s.pilot_people || '').split(/[\s,;]+/).filter(Boolean));
  const holder = user.account_of ? await db.get('SELECT phone, email FROM users WHERE id = ?', [user.account_of]) : null;
  return ![user.phone, user.email, holder?.phone, holder?.email].some((x) => x && list.has(x));
}
export async function tell(db, c, user, subject, body, kind = '', force = false, keep = null) {
  const stored = keep === null ? body : keep; // what is kept on file (a sign-in code is never kept)
  if (user.id && await pilotBlocks(db, c, user)) { await db.run('INSERT INTO outbox (user_id, channel, dest, subject, body, kind, sent, error, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)', [user.id, 'held', '', subject, stored, kind, 'held: the pilot is on, and this person is not on the pilot list', now()]); return false; }
  const viaText = user.phone && (user.text_ok || force) && (c.practice || c.twilio);
  const channel = viaText ? 'sms' : user.email && (c.practice || c.smtp) ? 'email' : user.phone && (c.practice || c.twilio) ? 'sms' : '';
  const dest = channel === 'sms' ? user.phone : user.email;
  if (!channel) { await db.run('INSERT INTO outbox (user_id, channel, dest, subject, body, kind, sent, error, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)', [user.id || null, 'none', '', subject, stored, kind, 'no way to reach this person is connected', now()]); return false; }
  let sent = 0; let error = '';
  if (!c.practice) { try { await deliver(c, channel, dest, subject, body); sent = 1; } catch (e) { error = String(e.message || e).slice(0, 200); } }
  await db.run('INSERT INTO outbox (user_id, channel, dest, subject, body, kind, sent, error, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [user.id || null, channel, dest, subject, stored, kind, sent, error, now()]);
  return !!sent || c.practice;
}
/** Dec 8 2026 (Matt: "email to pietstechsolutions@gmail.com; text only if a texting service is already connected"). Kept in the outbox either way. */
export async function notifyOwner(db, c, subject, body, short = body) {
  const sends = [['email', c.notifyEmail, body]];
  if (c.twilio) for (const o of await db.all("SELECT phone FROM users WHERE role = 'owner' AND archived = 0 AND phone != ''")) sends.push(['sms', o.phone, short]);
  for (const [channel, dest, text] of sends) {
    let sent = 0; let error = '';
    if (!c.practice) { if (channel === 'email' && !c.smtp) error = 'no email account set up (SMTP_USER, SMTP_PASS)'; else { try { await deliver(c, channel, dest, subject, text); sent = 1; } catch (e) { error = String(e.message || e).slice(0, 200); } } }
    await db.run('INSERT INTO outbox (user_id, channel, dest, subject, body, kind, sent, error, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [null, channel, dest, subject, text, 'demo', sent, error, now()]);
  }
}
export async function tellOffice(db, c, body, kind = 'office') {
  const owners = await db.all("SELECT * FROM users WHERE role = 'owner' AND archived = 0");
  for (const o of owners) await tell(db, c, o, `${c.name} hub`, body, kind, true);
}
/** The reseller (VAR) level, Jan 2 2027. A client belongs to the reseller who brought them on (users.reseller_id) or, when that is empty, to Piets.
 *  A reseller the owner shut off (status 'off') counts as no reseller: their clients' notices go to the office until he turns them back on. */
export const activeReseller = async (db, id) => (id ? db.get("SELECT * FROM users WHERE id = ? AND role = 'reseller' AND archived = 0 AND status != 'off'", [Number(id)]) : null);
/** Who hears first about a client's ticket (the owner's rule: "Their clients' tickets go to them first; I still see all of it and can step in"):
 *  the client's reseller while that reseller is switched on, otherwise the office. Every ticket stays in the owner's own list either way. */
export const BILL_TICKET = 'Billing'; // a ticket about a bill is always the office's: Piets does the billing, and a reseller never sees amounts
export async function tellFirst(db, c, client, body, path, officeOnly = false) {
  const r = officeOnly ? null : await activeReseller(db, client && client.reseller_id);
  if (r) return tell(db, c, r, `${c.name} hub`, `${body} ${c.base}/hub/reseller${path}`, 'office', true);
  return tellOffice(db, c, `${body} ${c.base}/hub/office${path}`);
}

// ---------- people and sign-in ----------
export async function findUser(db, identifier) {
  const raw = String(identifier || '').trim();
  if (isEmail(raw)) return db.get('SELECT * FROM users WHERE email = ? AND archived = 0 ORDER BY id LIMIT 1', [emailNorm(raw)]);
  const p = phoneE164(raw);
  return p ? db.get('SELECT * FROM users WHERE phone = ? AND archived = 0 ORDER BY id LIMIT 1', [p]) : null;
}
/** The owner is whoever holds the owner email or phone from the site settings. No default login exists. */
export async function ensureOwner(db, c) {
  if (!c.ownerEmail && !c.ownerPhone) return;
  let u = (c.ownerEmail && await db.get('SELECT * FROM users WHERE email = ? AND archived = 0', [c.ownerEmail])) || (c.ownerPhone && await db.get('SELECT * FROM users WHERE phone = ? AND archived = 0', [c.ownerPhone]));
  if (!u) await db.run("INSERT INTO users (role, first_name, company, phone, email, created_at, updated_at) VALUES ('owner', 'Piets', ?, ?, ?, ?, ?)", [c.name, c.ownerPhone, c.ownerEmail, now(), now()]);
  else if (u.role !== 'owner') await db.run("UPDATE users SET role = 'owner', updated_at = ? WHERE id = ?", [now(), u.id]);
}
export async function sessionUser(db, c, token) {
  if (!token) return null;
  const s = await db.get('SELECT * FROM sessions WHERE token_hash = ? AND expires_at > ?', [sha(token + c.pepper), now()]);
  if (!s) return null;
  const u = await db.get('SELECT * FROM users WHERE id = ? AND archived = 0', [s.user_id]);
  return u ? Object.defineProperty(u, 'session', { value: s, enumerable: false }) : null;
}
export async function signOut(db, c, token) { if (token) await db.run('DELETE FROM sessions WHERE token_hash = ?', [sha(token + c.pepper)]); }

export const NEEDS = ['Security cameras', 'Wi-Fi and network', 'Website', 'Computer and IT support', 'Door access', 'Something else'];
/** Name, business, town and texts. The mobile number and email are sign-in details: they change in Sign-In and Security, behind a code. */
export async function saveAccount(db, user, body) {
  await db.run('UPDATE users SET first_name = ?, last_name = ?, company = ?, town = ?, text_ok = ?, updated_at = ? WHERE id = ?',
    [text(body.first_name, 60) || user.first_name, text(body.last_name, 60), text(body.company, 120), text(body.town, 80), body.text_ok ? 1 : 0, now(), user.id]);
  await log(db, user.id, user.id, 'updated their details');
  return { ok: true };
}

// ---------- the vault: saved device logins ----------
const vaultKey = (c) => crypto.createHash('sha256').update('piets-hub-vault:' + c.vault).digest();
/** Scrambles a value before it is saved. `place` ties it to its own row, so a copied value does not open on another device. */
export function seal(c, value, place) {
  const iv = crypto.randomBytes(12); const ci = crypto.createCipheriv('aes-256-gcm', vaultKey(c), iv); ci.setAAD(Buffer.from(place));
  const ct = Buffer.concat([ci.update(String(value), 'utf8'), ci.final()]);
  return ['v1', iv.toString('base64url'), ci.getAuthTag().toString('base64url'), ct.toString('base64url')].join('.');
}
export function unseal(c, blob, place) {
  const [v, iv, tag, ct] = String(blob || '').split('.');
  if (v !== 'v1' || !ct) return null;
  try { const d = crypto.createDecipheriv('aes-256-gcm', vaultKey(c), Buffer.from(iv, 'base64url')); d.setAAD(Buffer.from(place)); d.setAuthTag(Buffer.from(tag, 'base64url')); return Buffer.concat([d.update(Buffer.from(ct, 'base64url')), d.final()]).toString('utf8'); } catch { return null; }
}
/** Factory passwords never go in the vault: the maker's own pages list them (InVid: admin / 123456). */
const FACTORY = new Set(['', 'admin', '123456', '12345', '1234', '12345678', '123456789', 'password', 'admin123', 'admin1234', '888888', '666666', '111111', '000000', 'user', 'guest', 'default', 'root', 'pass', 'abc123']);
export const factoryPassword = (pw, user = '') => FACTORY.has(String(pw).toLowerCase()) || String(pw) === String(user);

// ---------- cameras and devices ----------
export const KINDS = { recorder: 'Camera recorder', camera: 'Camera', network: 'Wi-Fi and network', door: 'Door access', piet_box: 'Piet Box', other: 'Other device' };
export const DEVICE_STATES = { ok: 'Working', look: 'Needs a look', down: 'Offline', new: 'Not checked yet' };
export function makers(s) {
  // job 8: "View My Cameras" opens the maker's own viewer in a new tab. InVid: the Paramont CMS portal (the client's app account), with the
  // QR code page (autonat.com, InVid's own help page) as the other way in. ENS: its help page names autonat.com with the QR code number.
  return { invid: { name: 'InVid Tech Paramont', app: s.invid_app, web: safeUrl(s.invid_cms) || safeUrl(s.invid_web), qr_web: safeUrl(s.invid_web), account: !!safeUrl(s.invid_cms) },
    ens: { name: 'ENS Titanium', app: s.ens_app, web: safeUrl(s.ens_web), qr_web: safeUrl(s.ens_web), account: false }, other: { name: '', app: '', web: '', qr_web: '', account: false } };
}
/** Which camera numbers have a problem, as a clean list: "3, 5" on an 8-camera recorder -> [3, 5]. */
export const badCams = (text, cameras) => [...new Set(String(text || '').split(/[^0-9]+/).map(Number).filter((n) => n >= 1 && n <= (cameras || 0)))].sort((a, b) => a - b);
/** What a client may see of a device: never the full serial, never private notes. */
function clientDevice(d, s, paused) {
  const m = makers(s)[d.maker] || makers(s).other; const cam = d.kind === 'recorder' || d.kind === 'camera';
  return { id: d.id, site: d.site || 'Main location', kind: d.kind, kind_name: KINDS[d.kind] || KINDS.other, maker: m.name, label: d.label || KINDS[d.kind], model: d.model,
    serial_end: d.serial ? d.serial.slice(-4) : '', cameras: d.cameras, bad: badCams(d.bad_cams, d.cameras), status: d.status, status_name: DEVICE_STATES[d.status] || DEVICE_STATES.new, status_note: d.status_note, checked_at: d.checked_at,
    is_camera: cam, live: cam && !paused && !!safeUrl(d.live_url), live_url: cam && !paused ? safeUrl(d.live_url) : '', app: cam ? m.app : '', web: cam && !paused ? m.web : '', qr_web: cam && !paused && m.qr_web !== m.web ? m.qr_web : '', account_web: cam && !paused && !!m.account,
    // the saved login: user name and QR code number show; the password itself only after a fresh code (api.js /devices/:id/reveal)
    has_login: !!d.login_secret, login_user: paused ? '' : d.login_user, login_qr: paused ? '' : d.login_qr,
    // Wi-Fi: the names show; the passwords and the join code only after one more code. Changes only where the maker has an official way and the owner allowed it.
    ...(d.kind === 'network' ? { wifi_ssid: paused ? '' : d.wifi_ssid, guest_ssid: paused ? '' : d.guest_ssid, guest_on: !!d.guest_on, has_wifi: !!(d.wifi_ssid && d.wifi_secret), brand: (BRANDS[d.net_brand] || BRANDS.other).name,
      portal: paused ? '' : safeUrl(d.portal_url) || (BRANDS[d.net_brand] || BRANDS.other).portal, can_change: !paused && !!d.net_allow && !!(BRANDS[d.net_brand] || {}).api } : {}) };
}
export async function listDevices(db, userId, { forClient = true, paused = false } = {}) {
  const rows = await db.all('SELECT * FROM devices WHERE user_id = ? AND archived = 0 ORDER BY site, kind, id', [userId]);
  if (!forClient) return rows.map(({ login_secret, wifi_secret, guest_secret, net_conn, ...d }) => ({ ...d, has_login: !!login_secret, has_wifi_pass: !!wifi_secret, has_guest_pass: !!guest_secret, has_conn: !!net_conn, kind_name: KINDS[d.kind] || KINDS.other, status_name: DEVICE_STATES[d.status] || DEVICE_STATES.new }));
  const s = await settings(db);
  return rows.map((d) => clientDevice(d, s, paused));
}
/** Saves the user name, QR code number and (scrambled) password of a device. A password needs the client's written OK first. */
export async function saveLogin(db, c, actor, userId, id, b) {
  if (!('login_user' in b) && !('login_pass' in b) && !('login_qr' in b)) return { ok: true };
  const row = await db.get('SELECT * FROM devices WHERE id = ? AND user_id = ?', [id, userId]);
  if (!row) return { ok: false, error: 'Device not found.' };
  const user = text(b.login_user, 80); const qr = text(b.login_qr, 40).replace(/\s+/g, ''); const pass = String(b.login_pass ?? '');
  if (pass.length > 120) return { ok: false, error: 'That password is too long.' };
  let secret = row.login_secret; let consentAt = row.login_consent_at; let note = row.login_consent_note;
  if (b.login_clear) secret = '';
  else if (pass) {
    if (factoryPassword(pass, user)) return { ok: false, error: 'That is a factory password. Change it on the device first, then save the new one here.' };
    if (!b.login_consent && !row.login_consent_at) return { ok: false, error: 'Get the client to agree in writing first, then tick the box that says they did.' };
    secret = seal(c, pass, 'device:' + id);
    if (b.login_consent) { consentAt = consentAt || now(); note = text(b.login_consent_note, 200) || note || 'Client agreed in writing'; }
  }
  await db.run('UPDATE devices SET login_user = ?, login_qr = ?, login_secret = ?, login_consent_at = ?, login_consent_note = ?, updated_at = ? WHERE id = ?', [user, qr, secret, consentAt, note, now(), id]);
  if (pass || b.login_clear) await log(db, actor.id, userId, b.login_clear ? 'device password removed' : 'device password saved', row.label);
  return { ok: true };
}
/** Wi-Fi details and the controller link the office keeps for a network device. Passwords and keys are scrambled; empty keeps the saved one. */
const CONN_KEYS = ['base', 'omadacId', 'clientId', 'clientSecret', 'siteId', 'wlanId', 'ssidId', 'guestSsidId', 'deviceMac', 'apiKey', 'wifiId', 'guestId', 'deviceId'];
const CONN_SECRET = ['clientSecret', 'apiKey'];
export async function saveNetwork(db, c, actor, userId, id, b, owner, keepLink = false) {
  if (!['wifi_ssid', 'wifi_pass', 'guest_ssid', 'net_brand', 'conn_base'].some((k) => k in b)) return { ok: true };
  const row = await db.get('SELECT * FROM devices WHERE id = ? AND user_id = ?', [id, userId]); if (!row) return { ok: false, error: 'Device not found.' };
  const ssid = text(b.wifi_ssid, 32); const guest = text(b.guest_ssid, 32);
  const wp = String(b.wifi_pass ?? ''); const gp = String(b.guest_pass ?? '');
  for (const p of [wp, gp]) if (p && (p.length < 8 || p.length > 63)) return { ok: false, error: 'Wi-Fi passwords are 8 to 63 characters.' };
  const brand = BRANDS[b.net_brand] ? b.net_brand : row.net_brand || 'other';
  if (keepLink) { // a reseller (Jan 2 2027): the Wi-Fi names and passwords only. The controller link, its keys, the maker portal link and the owner's OK stay exactly as they are.
    await db.run('UPDATE devices SET wifi_ssid = ?, wifi_secret = ?, wifi_security = ?, guest_ssid = ?, guest_secret = ?, guest_on = ?, net_brand = ?, updated_at = ? WHERE id = ?',
      [ssid, wp ? seal(c, wp, 'wifi:' + id) : row.wifi_secret, ['WPA', 'WEP', 'nopass'].includes(b.wifi_security) ? b.wifi_security : row.wifi_security || 'WPA', guest, gp ? seal(c, gp, 'guest:' + id) : row.guest_secret,
        b.guest_on ? 1 : 0, row.net_conn ? row.net_brand : brand, now(), id]);
    if (wp || gp) await log(db, actor.id, userId, 'wifi details saved', row.label);
    return { ok: true };
  }
  let conn = {}; if (row.net_conn) { try { conn = JSON.parse(unseal(c, row.net_conn, 'net:' + id) || '{}'); } catch { conn = {}; } }
  for (const k of CONN_KEYS) { const v = text(b['conn_' + k], 300); if (v || !CONN_SECRET.includes(k)) conn[k] = CONN_SECRET.includes(k) ? v || conn[k] || '' : v; }
  conn.base = safeUrl(conn.base).replace(/\/+$/, '');
  const hasConn = BRANDS[brand]?.api && conn.base;
  await db.run('UPDATE devices SET wifi_ssid = ?, wifi_secret = ?, wifi_security = ?, guest_ssid = ?, guest_secret = ?, guest_on = ?, net_brand = ?, portal_url = ?, net_conn = ?, net_allow = ?, updated_at = ? WHERE id = ?',
    [ssid, wp ? seal(c, wp, 'wifi:' + id) : row.wifi_secret, ['WPA', 'WEP', 'nopass'].includes(b.wifi_security) ? b.wifi_security : row.wifi_security || 'WPA', guest, gp ? seal(c, gp, 'guest:' + id) : row.guest_secret,
      b.guest_on ? 1 : 0, brand, safeUrl(b.portal_url), hasConn ? seal(c, JSON.stringify(conn), 'net:' + id) : '', owner && hasConn ? (b.net_allow ? 1 : 0) : row.net_allow && hasConn ? 1 : 0, now(), id]);
  if (wp || gp) await log(db, actor.id, userId, 'wifi details saved', row.label);
  return { ok: true };
}
export function wifiOf(c, d) {
  return { ssid: d.wifi_ssid, password: unseal(c, d.wifi_secret, 'wifi:' + d.id) || '', security: d.wifi_security || 'WPA', guest_ssid: d.guest_ssid, guest_password: unseal(c, d.guest_secret, 'guest:' + d.id) || '', guest_on: !!d.guest_on };
}
export function connOf(c, d) { try { return JSON.parse(unseal(c, d.net_conn, 'net:' + d.id) || '{}'); } catch { return {}; } }
/** The one place a saved device password is ever unscrambled. Every look is written to the log, with who looked. */
export async function revealLogin(db, c, actor, device) {
  const pass = unseal(c, device.login_secret, 'device:' + device.id);
  if (pass === null) return { ok: false, error: 'This password cannot be opened. Ask Piets to save it again.' };
  await log(db, actor.id, device.user_id, 'saw a device password', device.label || KINDS[device.kind]);
  return { ok: true, login_user: device.login_user, login_qr: device.login_qr, password: pass, serial: device.serial };
}
export async function saveDevice(db, actor, userId, id, b) {
  const f = [text(b.site, 80), KINDS[b.kind] ? b.kind : 'other', ['invid', 'ens', 'other'].includes(b.maker) ? b.maker : 'other', text(b.label, 120), text(b.model, 80), text(b.serial, 80),
    Math.max(0, Math.min(512, parseInt(b.cameras, 10) || 0)), DEVICE_STATES[b.status] ? b.status : 'new', text(b.status_note, 240), safeUrl(b.live_url), text(b.notes_private, 2000)];
  const bad = f[7] === 'look' || f[7] === 'down' ? badCams(b.bad_cams, f[6]).join(',') : ''; // a working device has no problem cameras
  if (id) { await db.run('UPDATE devices SET site = ?, kind = ?, maker = ?, label = ?, model = ?, serial = ?, cameras = ?, status = ?, status_note = ?, live_url = ?, notes_private = ?, bad_cams = ?, checked_at = ?, updated_at = ? WHERE id = ?', [...f, bad, now(), now(), id]); await log(db, actor.id, userId, 'device updated', f[3]); return id; }
  const r = await db.run('INSERT INTO devices (user_id, site, kind, maker, label, model, serial, cameras, status, status_note, live_url, notes_private, bad_cams, checked_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [userId, ...f, bad, now(), now(), now()]);
  await log(db, actor.id, userId, 'device added', f[3]);
  return r.id;
}

// ---------- websites ----------
export const SITE_STATES = { building: 'Being built', live: 'Live', off: 'Turned off' };
export async function listWebsites(db, userId, { paused = false, forClient = true } = {}) {
  const rows = await db.all('SELECT * FROM websites WHERE user_id = ? AND archived = 0 ORDER BY id', [userId]);
  return rows.map((w) => {
    const state = paused && w.status !== 'off' ? 'paused' : w.status;
    const out = { id: w.id, name: w.name || w.domain || 'Website', domain: w.domain, status: state, status_name: state === 'paused' ? 'Paused' : SITE_STATES[w.status] || w.status, plan: w.plan, owner: w.owner, launched_at: w.launched_at,
      url: state === 'live' && w.domain ? safeUrl(w.domain) : '', preview: state === 'paused' ? '' : safeUrl(w.preview_url) };
    return forClient ? out : { ...out, raw_status: w.status, preview_url: w.preview_url, notes_private: w.notes_private };
  });
}
export async function saveWebsite(db, actor, userId, id, b) {
  const status = SITE_STATES[b.status] ? b.status : 'building';
  const f = [text(b.name, 120), text(b.domain, 120).replace(/^https?:\/\//i, '').replace(/\/+$/, ''), status, text(b.plan, 80), b.owner === 'piets' ? 'piets' : 'client', safeUrl(b.preview_url), text(b.notes_private, 2000)];
  if (id) { await db.run("UPDATE websites SET name = ?, domain = ?, status = ?, plan = ?, owner = ?, preview_url = ?, notes_private = ?, launched_at = CASE WHEN ? = 'live' AND launched_at IS NULL THEN ? ELSE launched_at END, updated_at = ? WHERE id = ?", [...f, status, now(), now(), id]); await log(db, actor.id, userId, 'website updated', f[0]); return id; }
  const r = await db.run('INSERT INTO websites (user_id, name, domain, status, plan, owner, preview_url, notes_private, launched_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [userId, ...f, status === 'live' ? now() : null, now(), now()]);
  await log(db, actor.id, userId, 'website added', f[0]);
  return r.id;
}

// ---------- money ----------
export const invNo = (id) => 'INV-' + (1000 + Number(id));
async function paidMap(db, ids) {
  if (!ids.length) return {};
  const rows = await db.all(`SELECT invoice_id, SUM(amount_cents) AS paid FROM payments WHERE invoice_id IN (${ids.map(() => '?').join(',')}) GROUP BY invoice_id`, ids);
  return Object.fromEntries(rows.map((r) => [r.invoice_id, Number(r.paid)]));
}
function shapeInvoice(i, paid, today = day()) {
  const left = Math.max(0, i.total_cents - paid);
  const late = i.status === 'open' && left > 0 && i.due_date ? Math.max(0, Math.floor((midnight(today) - midnight(i.due_date)) / DAY)) : 0;
  const state = i.status === 'draft' ? 'draft' : i.status === 'void' ? 'void' : left <= 0 && i.total_cents > 0 ? 'paid' : late > 0 ? 'late' : 'open';
  return { id: i.id, number: invNo(i.id), user_id: i.user_id, title: i.title, items: JSON.parse(i.items || '[]'), total_cents: i.total_cents, paid_cents: paid, left_cents: left, due_date: i.due_date, sent_at: i.sent_at, state, late_days: late, monthly: !!i.plan_id, created_at: i.created_at };
}
export async function listInvoices(db, userId, { drafts = false, today } = {}) {
  const rows = await db.all(`SELECT * FROM invoices WHERE user_id = ? ${drafts ? '' : "AND status != 'draft'"} AND status != 'void' ORDER BY id DESC`, [userId]);
  const paid = await paidMap(db, rows.map((r) => r.id));
  return rows.map((r) => shapeInvoice(r, paid[r.id] || 0, today));
}
export async function getInvoice(db, id, today) {
  const i = await db.get('SELECT * FROM invoices WHERE id = ?', [id]);
  if (!i) return null;
  const pays = await db.all('SELECT id, amount_cents, fee_cents, method, reference, created_at FROM payments WHERE invoice_id = ? ORDER BY id', [id]);
  return { ...shapeInvoice(i, pays.reduce((s, p) => s + p.amount_cents, 0), today), payments: pays, pay_ref: i.pay_ref };
}
export async function createInvoice(db, actor, userId, b, c) {
  const items = (Array.isArray(b.items) ? b.items : []).map((x) => ({ what: text(x.what, 160), cents: Math.round(Number(x.amount) * 100) || 0 })).filter((x) => x.what && x.cents > 0).slice(0, 30);
  if (!items.length) return { ok: false, error: 'Add at least one line with an amount.' };
  const total = items.reduce((s, x) => s + x.cents, 0);
  const s = await settings(db);
  const due = /^\d{4}-\d{2}-\d{2}$/.test(b.due_date || '') ? b.due_date : day(addDays(parseInt(s.due_days, 10) || 0));
  const r = await db.run("INSERT INTO invoices (user_id, title, items, total_cents, status, due_date, plan_id, plan_month, pay_ref, created_at, updated_at) VALUES (?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?)",
    [userId, text(b.title, 140) || items[0].what, JSON.stringify(items), total, due, b.plan_id || null, b.plan_month || null, crypto.randomBytes(18).toString('base64url'), now(), now()]);
  await log(db, actor?.id, userId, 'invoice made', invNo(r.id));
  if (b.send) await sendInvoice(db, actor, r.id, c);
  return { ok: true, id: r.id };
}
export async function sendInvoice(db, actor, id, c) {
  const inv = await getInvoice(db, id);
  if (!inv || inv.state === 'void') return false;
  await db.run("UPDATE invoices SET status = 'open', sent_at = COALESCE(sent_at, ?), updated_at = ? WHERE id = ?", [now(), now(), id]);
  const user = await db.get('SELECT * FROM users WHERE id = ?', [inv.user_id]);
  await tell(db, c, user, `Invoice ${inv.number}`, `${c.name}: invoice ${inv.number} for ${money(inv.left_cents)} is ready. Pay here: ${c.base}/hub/billing/${id}`, 'invoice');
  await log(db, actor?.id, inv.user_id, 'invoice sent', inv.number);
  return true;
}
/** Every payment lands here: card, or one the office types in. A paid-up client is switched back on at once. */
export async function recordPayment(db, c, actor, invoiceId, { amount_cents, method, reference = '', provider_id = null, fee_cents = 0 }) {
  const inv = await getInvoice(db, invoiceId);
  if (!inv) return { ok: false, error: 'Invoice not found.' };
  const amount = Math.round(Number(amount_cents));
  if (!(amount > 0)) return { ok: false, error: 'Type the amount that was paid.' };
  if (provider_id && await db.get('SELECT id FROM payments WHERE provider_id = ?', [provider_id])) return { ok: true, again: true };
  await db.run('INSERT INTO payments (invoice_id, user_id, amount_cents, method, reference, provider_id, fee_cents, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [invoiceId, inv.user_id, amount, text(method, 40) || 'Other', text(reference, 120), provider_id, Math.max(0, Math.round(Number(fee_cents)) || 0), now()]);
  await log(db, actor?.id, inv.user_id, 'payment received', `${inv.number} ${money(amount)} ${method}`);
  await settleAccount(db, c, inv.user_id);
  return { ok: true };
}
/**
 * DUAL PRICING (the owner's rule, Dec 6 2026). One bill, three prices, every one in dollars and shown before anyone pays:
 * the card price (the regular price, the same for any debit or credit card), the bank transfer price and the cash discount price.
 * Never worded as a fee and never added at checkout. That is how New York's General Business Law 518 wants a card price shown
 * (card price next to cash price), and how the card brands tell a cash discount from a surcharge.
 * `fee_cents` is only the hub's own name for "how much this price is above the cash price"; no client ever sees that word.
 */
const above = (cents, pct) => cents + Math.round(cents * Math.max(0, Number(pct) || 0) / 100);
/** The card price of every line and of the whole bill. The lines always add up to the card total, to the cent. */
export function cardPrices(inv, pct) {
  const items = (inv.items || []).map((x) => ({ ...x, card_cents: above(x.cents, pct) }));
  const total = above(inv.total_cents, pct); const drift = total - items.reduce((n, x) => n + x.card_cents, 0);
  if (drift && items.length) items.reduce((big, x) => (x.cents > big.cents ? x : big), items[0]).card_cents += drift;
  return { ...inv, items, total_card_cents: total, left_card_cents: above(inv.left_cents, pct) };
}
export async function dualPriced(db, inv) { return cardPrices(inv, (await settings(db)).card_fee_percent); }
export async function waysToPay(db, c, inv) {
  const s = await settings(db); const left = inv.left_cents; const online = !!payWay(c, s);
  const card = above(left, s.card_fee_percent); const ach = above(left, s.ach_fee_percent);
  const way = (method, name, total, on) => ({ method, name, fee_cents: total - left, total_cents: total, save_cents: Math.max(0, card - total), online: on });
  return [
    way('offline', 'Cash, Check, Wire Or Zelle', left, false),
    ...(s.ach_open === '1' ? [way('ach', 'Bank Transfer (ACH)', ach, online)] : []),
    way('card', 'Card', card, online)
  ];
}
const PAID_WITH = { card: 'Card', ach: 'Bank transfer (ACH)' };
export async function payLink(db, c, inv, user, method = 'card') {
  const way = (await waysToPay(db, c, inv)).find((w) => w.method === method && w.method !== 'offline');
  if (!way) return { ok: false, error: 'Pick card or bank transfer.' };
  const pw = payWay(c, await settings(db)); const saved = way.method === 'card' ? savedCard(user) : null;
  if (c.practice) return { url: `${c.base}/hub/practice-pay/${inv.pay_ref}?method=${way.method}`, practice: true, box: 'practice', method: way.method, fee_cents: way.fee_cents, total_cents: way.total_cents, saved, consent: CARD_CONSENT, holder: fullName(user) };
  // Square first (the owner's rule): the client pays in Square's own card box on the bill. Card numbers never touch the hub.
  if (pw === 'square') return { box: 'square', sdk: c.square.sdk, app_id: c.square.app, location_id: c.square.location, method: way.method, fee_cents: way.fee_cents, total_cents: way.total_cents, saved, consent: CARD_CONSENT, holder: fullName(user), redirect: `${c.base}/hub/billing/${inv.id}` };
  if (!c.stripe) return { ok: false, error: `Paying online is not switched on yet. Please call or text ${c.phone} to pay this bill.` };
  const Stripe = (await import('stripe')).default; const stripe = new Stripe(c.stripe.key);
  // ONE line at this way's own price. Never a second "fee" line: a line added at checkout is what turns a cash discount into a surcharge.
  const lines = [{ price_data: { currency: 'usd', unit_amount: way.total_cents, product_data: { name: `Invoice ${inv.number}: ${inv.title}`.slice(0, 96) + (way.method === 'ach' ? ' (bank transfer price)' : ' (card price)') } }, quantity: 1 }];
  // one kind of payment per checkout, so the price they were shown is the price they pay
  const session = await stripe.checkout.sessions.create({ mode: 'payment', payment_method_types: [way.method === 'ach' ? 'us_bank_account' : 'card'], line_items: lines, customer_email: user.email || undefined, client_reference_id: String(inv.id),
    metadata: { invoice_id: String(inv.id), fee_cents: String(way.fee_cents), method: way.method }, success_url: `${c.base}/hub/billing/${inv.id}?paid=1`, cancel_url: `${c.base}/hub/billing/${inv.id}` });
  return { url: session.url, practice: false, method: way.method, fee_cents: way.fee_cents, total_cents: way.total_cents };
}
// ---------- Square: bills paid in Square's own card box, and the saved card (job 6, Dec 7 2026) ----------
// The owner's rule: Square first. Card and bank numbers are typed only into Square's box; the hub gets a one-time token.
// Saving a card needs the client's tick on these exact words (Square: "You must have written authorization from your customer").
export const CARD_CONSENT = 'I agree that Piets Technology Solutions Inc may save this card with Square and charge it when I pay a bill with it. I can remove it any time in my account or by calling 631-871-5957.';
/** Which way bills are paid online: practice, Square (only once the owner switches it on in Settings), the old Stripe code, or none yet. */
export function payWay(c, s) {
  if (c.practice) return 'practice';
  if (c.square && c.square.app && c.square.location && s.square_pay === '1') return 'square';
  return c.stripe ? 'stripe' : '';
}
export const savedCard = (u) => (u && u.card_last4 ? { brand: cardName(u.card_brand), last4: u.card_last4, exp: u.card_exp, since: u.card_consent_at } : null);
const cardName = (b) => ({ VISA: 'Visa', MASTERCARD: 'Mastercard', AMERICAN_EXPRESS: 'American Express', DISCOVER: 'Discover', DISCOVER_DINERS: 'Diners Club', JCB: 'JCB', CHINA_UNIONPAY: 'UnionPay', SQUARE_GIFT_CARD: 'Square gift card' }[b] || 'Card');
async function sq(c, method, path, body) {
  try {
    const r = await fetch(c.square.base + path, { method, headers: { authorization: 'Bearer ' + c.square.token, 'content-type': 'application/json', accept: 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({})); if (r.ok) return { ok: true, ...j };
    const e = (j.errors || [])[0] || {}; return { ok: false, status: r.status, code: e.code || '', detail: String(e.detail || '').slice(0, 200) };
  } catch (e) { return { ok: false, status: 0, code: 'NETWORK', detail: String(e.message || e).slice(0, 120) }; }
}
// Square's answer, in plain words. Nothing was charged when any of these comes back.
const DECLINE = { CARD_DECLINED: 'Your bank said no to this card.', GENERIC_DECLINE: 'Your bank said no to this card.', INSUFFICIENT_FUNDS: 'Your bank said there is not enough money on this card.',
  CVV_FAILURE: 'The 3-digit security code did not match.', ADDRESS_VERIFICATION_FAILURE: 'The ZIP code did not match the card.', INVALID_EXPIRATION: 'The expiry date did not match.',
  EXPIRATION_FAILURE: 'This card has expired.', CARD_EXPIRED: 'This card has expired.', INVALID_CARD: 'This card number is not valid.', CARD_NOT_SUPPORTED: 'This kind of card cannot be used here.',
  VERIFY_CVV_FAILURE: 'The 3-digit security code did not match.', VERIFY_AVS_FAILURE: 'The ZIP code did not match the card.', CARD_DECLINED_VERIFICATION_REQUIRED: 'Your bank wants to check it is you. Try again and follow your bank\'s steps.' };
const said = (r) => `${DECLINE[r.code] || 'Square did not take that payment.'} Nothing was charged. Try again, or use another way to pay.`;
const tokenOk = (t) => typeof t === 'string' && /^[\w:.\-]{8,512}$/.test(t);
/** A Square customer for this account: the one picked from the owner's Square list, or a new one made the first time a card is saved. */
async function squareCustomer(db, c, acc) {
  if (acc.square_id) return acc.square_id;
  const r = await sq(c, 'POST', '/v2/customers', { idempotency_key: 'hub-customer-' + acc.id, given_name: acc.first_name || undefined, family_name: acc.last_name || undefined, company_name: acc.company || undefined,
    email_address: acc.email || undefined, phone_number: acc.phone || undefined, reference_id: 'hub-' + acc.id, note: 'Added by the Piets Client Hub when they saved a card.' });
  if (!r.ok || !r.customer?.id) return '';
  await db.run('UPDATE users SET square_id = ?, updated_at = ? WHERE id = ?', [r.customer.id, now(), acc.id]); acc.square_id = r.customer.id;
  return r.customer.id;
}
async function keepCard(db, c, me, acc, card, words) {
  await db.run('UPDATE users SET card_id = ?, card_brand = ?, card_last4 = ?, card_exp = ?, card_consent_at = ?, card_consent_words = ?, updated_at = ? WHERE id = ?',
    [card.id, card.card_brand || '', String(card.last_4 || '').slice(-4), card.exp_month ? `${String(card.exp_month).padStart(2, '0')}/${card.exp_year}` : '', now(), words, now(), acc.id]);
  const shown = `${cardName(card.card_brand)} ending ${String(card.last_4 || '').slice(-4)}`;
  await log(db, me.id, acc.id, 'saved a card', shown);
  await tell(db, c, acc, 'A card was saved', `${c.name}: ${shown} was saved to your account by ${fullName(me)}. Not you? Call ${c.phone}.`, 'security', true);
  await tellOffice(db, c, `${fullName(acc)}${acc.company ? ' (' + acc.company + ')' : ''} saved a card in their hub: ${shown}. They agreed to the card-on-file words.`);
  return shown;
}
/** Pay a bill: with the one-time token from Square's box, or with the saved card. A bank transfer waits for Square's notice. */
export async function payNow(db, c, me, acc, inv, b = {}) {
  const method = b.method === 'ach' ? 'ach' : 'card';
  const way = (await waysToPay(db, c, inv)).find((w) => w.method === method && w.online);
  if (!way) return { ok: false, error: 'That way to pay is not open. Call or text 631-871-5957 to pay this bill.' };
  if (inv.left_cents <= 0) return { ok: false, error: 'This invoice is already paid.' };
  const useSaved = method === 'card' && !!b.use_saved; const save = method === 'card' && !useSaved && !!b.save_card;
  if (useSaved && !acc.card_id) return { ok: false, error: 'There is no saved card. Type the card in the box instead.' };
  if (save && b.consent !== true) return { ok: false, error: 'Tick the box to agree before we save the card.' };
  if (!useSaved && !tokenOk(b.token)) return { ok: false, error: 'The card box did not finish. Try again.' };
  const pw = payWay(c, await settings(db));
  if (pw === 'practice') {
    const pid = 'practice_' + inv.pay_ref + '_' + inv.paid_cents;
    if (save) await keepCard(db, c, me, acc, { id: 'practice-card', card_brand: 'VISA', last_4: '1111', exp_month: 12, exp_year: 2030 }, CARD_CONSENT);
    await recordPayment(db, c, null, inv.id, { amount_cents: inv.left_cents, fee_cents: way.fee_cents, method: method === 'ach' ? 'Bank transfer (practice)' : 'Card (practice)', reference: useSaved ? 'saved card (practice)' : 'practice card box', provider_id: pid });
    return { ok: true, paid: true, practice: true, saved: save ? savedCard(await db.get('SELECT * FROM users WHERE id = ?', [acc.id])) : null };
  }
  if (pw !== 'square') return { ok: false, error: 'Paying in the hub is not switched on yet. Call or text 631-871-5957 to pay this bill.' };
  const source = useSaved ? acc.card_id : b.token;
  const key = 'h' + inv.id + '-' + inv.paid_cents + '-' + method[0] + '-' + crypto.createHash('sha256').update(source).digest('hex').slice(0, 20);
  const r = await sq(c, 'POST', '/v2/payments', { source_id: source, idempotency_key: key, amount_money: { amount: way.total_cents, currency: 'USD' }, location_id: c.square.location,
    customer_id: acc.square_id || undefined, reference_id: 'hub-invoice-' + inv.id, autocomplete: true,
    // ONE amount at this way's own price, the same one the bill showed. Never a second line added at checkout.
    note: `${inv.number}: ${inv.title}`.slice(0, 450) + (method === 'ach' ? ' (bank transfer price)' : ' (card price)'), verification_token: tokenOk(b.verification) ? b.verification : undefined, buyer_email_address: acc.email || undefined });
  if (!r.ok || !r.payment) { await log(db, me.id, acc.id, 'payment refused', `${inv.number}: ${r.code || r.status}`); return { ok: false, error: said(r) }; }
  const p = r.payment;
  if (p.status === 'COMPLETED' || p.status === 'APPROVED') {
    await recordPayment(db, c, null, inv.id, { amount_cents: inv.left_cents, fee_cents: way.fee_cents, method: method === 'ach' ? 'Bank transfer (ACH)' : useSaved ? 'Card (saved)' : 'Card', reference: 'paid in the hub (Square)', provider_id: p.id });
    let saved = null;
    if (save) { // the payment itself becomes the saved card (Square takes a payment ID as the source for a saved card)
      const cust = await squareCustomer(db, c, acc);
      const cr = cust ? await sq(c, 'POST', '/v2/cards', { idempotency_key: 'card-' + p.id.slice(0, 40), source_id: p.id, card: { customer_id: cust, reference_id: 'hub-' + acc.id } }) : { ok: false };
      if (cr.ok && cr.card) { if (acc.card_id && acc.card_id !== cr.card.id) await sq(c, 'POST', `/v2/cards/${encodeURIComponent(acc.card_id)}/disable`); await keepCard(db, c, me, acc, cr.card, CARD_CONSENT); saved = savedCard(await db.get('SELECT * FROM users WHERE id = ?', [acc.id])); }
      else await log(db, me.id, acc.id, 'card not saved', cr.code || 'no customer');
    }
    return { ok: true, paid: true, saved, card_saved_failed: save && !saved };
  }
  if (p.status === 'PENDING') { // a bank transfer: counts as paid when Square says the bank confirmed it
    await db.run('INSERT INTO pay_pending (provider_id, invoice_id, user_id, method, total_cents, fee_cents, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(provider_id) DO NOTHING',
      [p.id, inv.id, acc.id, method, way.total_cents, way.fee_cents, 'pending', now(), now()]);
    await log(db, me.id, acc.id, 'bank payment started', inv.number);
    await tellOffice(db, c, `${fullName(acc)} started a bank transfer for ${inv.number} (${money(way.total_cents)}). It counts as paid when Square confirms it, in a few business days.`);
    return { ok: true, pending: true };
  }
  await log(db, me.id, acc.id, 'payment refused', `${inv.number}: ${p.status}`);
  return { ok: false, error: said({ code: (p.card_details?.errors || [])[0]?.code || '' }) };
}
/** Save or change the card on file. Asked for a code first (the route checks); typed only into Square's box; the exact consent words are kept. */
export async function saveCard(db, c, me, acc, b = {}) {
  if (b.consent !== true) return { ok: false, error: 'Tick the box to agree before we save the card.' };
  if (!tokenOk(b.token)) return { ok: false, error: 'The card box did not finish. Try again.' };
  const pw = payWay(c, await settings(db));
  if (pw === 'practice') { await keepCard(db, c, me, acc, { id: 'practice-card', card_brand: 'VISA', last_4: '1111', exp_month: 12, exp_year: 2030 }, CARD_CONSENT); return { ok: true, practice: true, saved: savedCard(await db.get('SELECT * FROM users WHERE id = ?', [acc.id])) }; }
  if (pw !== 'square') return { ok: false, error: 'Saving a card is not switched on yet. Call or text 631-871-5957.' };
  const cust = await squareCustomer(db, c, acc); if (!cust) return { ok: false, error: 'Square did not take that. Nothing was saved. Try again.' };
  const r = await sq(c, 'POST', '/v2/cards', { idempotency_key: 'card-' + crypto.createHash('sha256').update(b.token).digest('hex').slice(0, 38), source_id: b.token, verification_token: tokenOk(b.verification) ? b.verification : undefined,
    card: { customer_id: cust, reference_id: 'hub-' + acc.id, cardholder_name: String(b.name || fullName(acc)).slice(0, 80) } });
  if (!r.ok || !r.card) return { ok: false, error: `${DECLINE[r.code] || 'Square did not take that card.'} Nothing was saved. Try again.` };
  if (acc.card_id && acc.card_id !== r.card.id) await sq(c, 'POST', `/v2/cards/${encodeURIComponent(acc.card_id)}/disable`); // the old card stops working in Square
  await keepCard(db, c, me, acc, r.card, CARD_CONSENT);
  return { ok: true, saved: savedCard(await db.get('SELECT * FROM users WHERE id = ?', [acc.id])) };
}
export async function removeCard(db, c, me, acc) {
  if (!acc.card_id) return { ok: true };
  if (payWay(c, await settings(db)) === 'square' && acc.card_id !== 'practice-card') { const r = await sq(c, 'POST', `/v2/cards/${encodeURIComponent(acc.card_id)}/disable`); if (!r.ok && r.status !== 404) return { ok: false, error: 'Square did not answer. The card is still saved. Try again, or call 631-871-5957.' }; }
  const shown = `${cardName(acc.card_brand)} ending ${acc.card_last4}`;
  await db.run("UPDATE users SET card_id = '', card_brand = '', card_last4 = '', card_exp = '', updated_at = ? WHERE id = ?", [now(), acc.id]); // the consent date and words stay on file as the record
  await log(db, me.id, acc.id, 'removed the saved card', shown);
  await tell(db, c, acc, 'Your saved card was removed', `${c.name}: ${shown} was removed from your account by ${fullName(me)}. Not you? Call ${c.phone}.`, 'security', true);
  return { ok: true };
}
/** Square's signed notice. Checked the way Square's own SDK checks it: HMAC-SHA256 of the notice address plus the raw body, base64. */
export function squareSigned(c, rawBody, signature) {
  if (!c.square?.hook || !signature) return false;
  const want = crypto.createHmac('sha256', c.square.hook).update(c.square.hookUrl + (Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody ?? ''))).digest('base64');
  const a = Buffer.from(want); const b = Buffer.from(String(signature));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
export async function squareEvent(db, c, rawBody, signature) {
  if (!squareSigned(c, rawBody, signature)) throw new Error('not signed by Square');
  const ev = JSON.parse(Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody)); const p = ev?.data?.object?.payment;
  if (!/^payment\./.test(ev.type || '') || !p?.id) return ev.type || 'other';
  const row = await db.get('SELECT * FROM pay_pending WHERE provider_id = ?', [p.id]); if (!row || row.status !== 'pending') return ev.type;
  if (p.status === 'COMPLETED') {
    const inv = await getInvoice(db, row.invoice_id);
    await recordPayment(db, c, null, row.invoice_id, { amount_cents: row.total_cents - row.fee_cents, fee_cents: row.fee_cents, method: 'Bank transfer (ACH)', reference: 'paid in the hub (Square)', provider_id: p.id });
    await db.run("UPDATE pay_pending SET status = 'paid', updated_at = ? WHERE id = ?", [now(), row.id]);
    if (inv) await tellOffice(db, c, `Bank transfer went through for ${inv.number} (${money(row.total_cents)}).`);
  } else if (p.status === 'FAILED' || p.status === 'CANCELED') {
    await db.run('UPDATE pay_pending SET status = ?, updated_at = ? WHERE id = ?', [p.status.toLowerCase(), now(), row.id]);
    const inv = await getInvoice(db, row.invoice_id); const u = await db.get('SELECT * FROM users WHERE id = ?', [row.user_id]);
    await log(db, null, row.user_id, 'bank payment failed', inv?.number || '');
    await tellOffice(db, c, `Bank transfer did NOT go through for ${inv?.number || 'an invoice'}. Nothing was paid. ${c.base}/hub/office/clients/${row.user_id}`);
    if (u) await tell(db, c, u, 'Your bank transfer did not go through', `${c.name}: your bank transfer for ${inv?.number || 'your bill'} did not go through. Nothing was taken. Pay another way in your hub: ${c.base}/hub/billing`, 'billing', true);
  }
  return ev.type;
}
export async function stripeEvent(db, c, rawBody, signature) {
  const Stripe = (await import('stripe')).default; const stripe = new Stripe(c.stripe.key);
  const event = stripe.webhooks.constructEvent(rawBody, signature, c.stripe.hook); // throws when the signature is not Stripe's
  const o = event.data.object; const invoiceId = Number(o?.metadata?.invoice_id) || 0;
  // a card is paid at once; a bank transfer says "paid" a few days later, in its own notice
  const paid = (event.type === 'checkout.session.completed' && o.payment_status === 'paid') || event.type === 'checkout.session.async_payment_succeeded';
  if (paid && invoiceId) {
    const fee = Number(o.metadata.fee_cents) || 0;
    await recordPayment(db, c, null, invoiceId, { amount_cents: Number(o.amount_total) - fee, fee_cents: fee, method: PAID_WITH[o.metadata.method] || 'Card', reference: 'paid online', provider_id: o.id });
  }
  if (event.type === 'checkout.session.async_payment_failed' && invoiceId) {
    const inv = await getInvoice(db, invoiceId);
    if (inv) { await log(db, null, inv.user_id, 'bank payment failed', inv.number); await tellOffice(db, c, `Bank payment did NOT go through for ${inv.number}. Nothing was paid. ${c.base}/hub/office/clients/${inv.user_id}`); }
  }
  return event.type;
}

// ---------- the health page: is Square really connected? (Jan 2 2027) ----------
// Never a key, a token or an ID: only which settings are there, and whether Square itself says yes to them. Square is asked one
// read-only question (does this access token know this location?), at most once every 10 minutes per server, with a 5 second limit,
// so the public health page can neither hang nor be used to hammer Square.
export const SQUARE_NEEDS = ['SQUARE_ACCESS_TOKEN', 'SQUARE_APP_ID', 'SQUARE_LOCATION_ID'];
let squareAsked = { key: '', until: 0, answer: null };
async function askSquare(c) {
  try {
    const r = await fetch(`${c.square.base}/v2/locations/${encodeURIComponent(c.square.location)}`, { headers: { authorization: 'Bearer ' + c.square.token, accept: 'application/json' }, signal: AbortSignal.timeout(5000) });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.location) return { connected: true, state: 'connected: Square accepts the access token and knows the location', cards: (j.location.capabilities || []).includes('CREDIT_CARD_PROCESSING'), location_active: j.location.status === 'ACTIVE' };
    if (r.status === 401) return { connected: false, state: 'Square said no to the access token (wrong, replaced, or a test token on the live setting)' };
    if (r.status === 403 || r.status === 404 || r.status === 400) return { connected: false, state: 'Square does not know this location for this access token (check SQUARE_LOCATION_ID)' };
    return { connected: false, state: 'Square answered ' + r.status + ', try again in a minute', retry: true };
  } catch { return { connected: false, state: 'Square did not answer in time, try again in a minute', retry: true }; }
}
export async function squareHealth(db, c, env = process.env) {
  const s = await settings(db); const missing = SQUARE_NEEDS.filter((k) => !env[k]);
  const out = { connected: false, state: '', missing, mode: env.SQUARE_ENV === 'sandbox' ? 'sandbox (test)' : 'live', bank_notices: !!env.SQUARE_WEBHOOK_SIGNATURE_KEY, pay_switch: s.square_pay === '1', taking_payments: false };
  if (c.practice) return { ...out, missing: [], state: 'practice mode: example data, Square is not used and nothing is charged' };
  if (missing.length === SQUARE_NEEDS.length) return { ...out, state: 'not set up: no Square settings on the website host' };
  if (missing.length || !c.square) return { ...out, state: 'not finished: ' + (missing.join(', ') || 'SQUARE_ACCESS_TOKEN') + ' missing' };
  const key = sha([c.square.base, c.square.token, c.square.location].join('|')); // a fingerprint only, to notice a changed setting
  if (squareAsked.key !== key || squareAsked.until < Date.now()) { const answer = await askSquare(c); squareAsked = { key, until: Date.now() + (answer.retry ? 60000 : 600000), answer }; }
  const { retry, ...answer } = squareAsked.answer;
  return { ...out, ...answer, taking_payments: answer.connected && payWay(c, s) === 'square' };
}
export function squareHealthForget() { squareAsked = { key: '', until: 0, answer: null }; } // tests only

// ---------- late payments: remind, pause, switch back on ----------
export async function rules(db) {
  const s = await settings(db); const pauseDay = Math.max(1, parseInt(s.pause_day, 10) || 14);
  const lockDay = Math.max(pauseDay + 1, parseInt(s.lock_day, 10) || 30); // the full lock always comes after the pause
  return { pauseDay, lockDay, reminders: s.remind_days.split(',').map((n) => parseInt(n, 10)).filter((n) => n > 0 && n < pauseDay).sort((a, b) => a - b) };
}
export async function accountState(db, user, today = day()) {
  const invs = (await listInvoices(db, user.id, { today })).filter((i) => i.state === 'open' || i.state === 'late');
  const late = invs.reduce((m, i) => Math.max(m, i.late_days), 0); const r = await rules(db);
  const hold = !!(user.hold_until && user.hold_until >= today);
  const paused = user.status === 'paused';
  return { status: user.status, paused, locked: paused && !!user.locked_at, pause_reason: user.pause_reason, late_days: late, owes_cents: invs.reduce((s, i) => s + i.left_cents, 0), open_invoices: invs.length,
    pause_day: r.pauseDay, lock_day: r.lockDay, days_left: late > 0 ? Math.max(0, r.pauseDay - late) : null, days_to_lock: late > 0 && !user.locked_at ? Math.max(0, r.lockDay - late) : null, hold, hold_until: hold ? user.hold_until : null };
}
export async function pauseUser(db, c, actor, userId, reason = 'non-payment') {
  const u = await db.get('SELECT * FROM users WHERE id = ?', [userId]);
  if (!u || u.status === 'paused' || u.role !== 'client') return false;
  await db.run("UPDATE users SET status = 'paused', paused_at = ?, pause_reason = ?, updated_at = ? WHERE id = ?", [now(), text(reason, 80) || 'non-payment', now(), userId]);
  await log(db, actor?.id, userId, 'account paused', reason);
  await tell(db, c, u, 'Your account is paused', `${c.name}: your account is paused for ${reason}. Pay here and everything turns back on as soon as your payment is in: ${c.base}/hub/billing Questions? Call ${c.phone}.`, 'paused', true);
  await tellOffice(db, c, `Account PAUSED (${reason}): ${fullName(u)}${u.company ? ', ' + u.company : ''}. ${c.base}/hub/office/clients/${userId}`);
  return true;
}
export async function unpauseUser(db, c, actor, userId) {
  const u = await db.get('SELECT * FROM users WHERE id = ?', [userId]);
  if (!u || u.status !== 'paused') return false;
  await db.run("UPDATE users SET status = 'active', paused_at = NULL, locked_at = NULL, pause_reason = '', reminder_day = 0, updated_at = ? WHERE id = ?", [now(), userId]);
  await log(db, actor?.id, userId, 'account back on');
  await tell(db, c, u, 'Your account is back on', `${c.name}: thank you. Your account is back on. ${c.base}/hub`, 'restored', true);
  await tellOffice(db, c, `Account back ON: ${fullName(u)}.`);
  return true;
}
/**
 * The second step after the pause: the full lock. It locks the hub pages and the things Piets hosts. Billing and Support never lock,
 * so a late client can always pay or call. Equipment the client owns is never touched: the office gets a list of what Piets hosts,
 * to switch off by hand if the owner chooses.
 */
export async function lockUser(db, c, actor, userId) {
  const u = await db.get('SELECT * FROM users WHERE id = ?', [userId]);
  if (!u || u.role !== 'client' || u.status !== 'paused' || u.locked_at) return false;
  await db.run('UPDATE users SET locked_at = ?, updated_at = ? WHERE id = ?', [now(), now(), userId]);
  await log(db, actor?.id, userId, 'account locked');
  await tell(db, c, u, 'Your account is locked', `${c.name}: your account is now locked for non-payment. Billing and support stay open. Pay here and everything turns back on as soon as your payment is in: ${c.base}/hub/billing Questions? Call ${c.phone}.`, 'locked', true);
  const hosted = (await db.all("SELECT name, domain FROM websites WHERE user_id = ? AND archived = 0 AND owner = 'piets' AND status != 'off'", [userId])).map((w) => w.name || w.domain);
  await tellOffice(db, c, `Account LOCKED (non-payment): ${fullName(u)}${u.company ? ', ' + u.company : ''}. Hub pages are locked; billing and support stay open. ${hosted.length ? 'Things Piets hosts for them, to switch off by hand if you choose: ' + hosted.join(', ') + '.' : 'Piets hosts nothing for them.'} Equipment they own is never touched. ${c.base}/hub/office/clients/${userId}`);
  return true;
}
/** Called after any payment and by the daily check: put one account in the state its bills say it should be in. */
export async function settleAccount(db, c, userId, today = day()) {
  const u = await db.get('SELECT * FROM users WHERE id = ?', [userId]);
  if (!u || u.role !== 'client') return 'skip';
  const st = await accountState(db, u, today); const r = await rules(db);
  if (st.late_days <= 0) {
    if (u.status === 'paused' && u.pause_reason === 'non-payment') { await unpauseUser(db, c, null, u.id); return 'restored'; }
    if (u.status === 'past_due' || u.reminder_day) await db.run("UPDATE users SET status = CASE WHEN status = 'past_due' THEN 'active' ELSE status END, reminder_day = 0, updated_at = ? WHERE id = ?", [now(), u.id]);
    return 'ok';
  }
  if (u.status === 'paused') {
    if (u.pause_reason === 'non-payment' && !u.locked_at && st.late_days >= r.lockDay && !st.hold) { await lockUser(db, c, null, u.id); return 'locked-now'; }
    return 'paused';
  }
  if (u.status === 'active') await db.run("UPDATE users SET status = 'past_due', updated_at = ? WHERE id = ?", [now(), u.id]);
  if (st.late_days >= r.pauseDay && !st.hold) { await pauseUser(db, c, null, u.id, 'non-payment'); return 'paused-now'; }
  const step = r.reminders.filter((d) => st.late_days >= d).pop();
  if (step && step > (u.reminder_day || 0)) {
    await db.run('UPDATE users SET reminder_day = ? WHERE id = ?', [step, u.id]);
    await tell(db, c, u, 'Payment reminder', `${c.name}: friendly reminder, ${money(st.owes_cents)} is ${st.late_days} day${st.late_days === 1 ? '' : 's'} past due. Pay here: ${c.base}/hub/billing ${st.hold ? '' : `Your account pauses in ${st.days_left} day${st.days_left === 1 ? '' : 's'} if it stays unpaid. `}Questions? Call ${c.phone}.`, 'reminder', true);
    await log(db, null, u.id, 'payment reminder', 'day ' + step);
    return 'reminded';
  }
  return 'late';
}
export async function runBilling(db, c, today = day()) {
  const out = { reminded: 0, paused: 0, locked: 0, restored: 0, invoices_made: 0 };
  // monthly plans first: one invoice per plan per month, made on its bill day
  const month = today.slice(0, 7); const dom = Number(today.slice(8, 10));
  for (const p of await db.all("SELECT p.* FROM plans p JOIN users u ON u.id = p.user_id WHERE p.active = 1 AND p.amount_cents > 0 AND u.archived = 0")) {
    if (dom < p.bill_day) continue;
    if (await db.get('SELECT id FROM invoices WHERE plan_id = ? AND plan_month = ?', [p.id, month])) continue;
    const r = await createInvoice(db, null, p.user_id, { title: `${p.name} - ${month}`, items: [{ what: `${p.name} (monthly)`, amount: p.amount_cents / 100 }], due_date: today, plan_id: p.id, plan_month: month, send: true }, c);
    if (r.ok) out.invoices_made++;
  }
  const ids = await db.all("SELECT id FROM users WHERE role = 'client' AND archived = 0 AND (status != 'active' OR id IN (SELECT user_id FROM invoices WHERE status = 'open'))");
  for (const { id } of ids) {
    const r = await settleAccount(db, c, id, today);
    if (r === 'reminded') out.reminded++; else if (r === 'paused-now') out.paused++; else if (r === 'locked-now') out.locked++; else if (r === 'restored') out.restored++;
  }
  return out;
}
/** The daily check, remembered by day. The timer calls runDaily; the first owner or client visit of a new day calls dailyOnce as a backup. */
export async function runDaily(db, c, today = day()) {
  await db.run("INSERT INTO settings (k, v) VALUES ('last_check_day', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v", [today]);
  return runBilling(db, c, today);
}
export async function dailyOnce(db, c, today = day()) {
  const row = await db.get("SELECT v FROM settings WHERE k = 'last_check_day'");
  return row && row.v >= today ? null : runDaily(db, c, today);
}

// ---------- Square: the owner's customer list (read only) ----------
const EXAMPLE_SQUARE = [
  { id: 'EXAMPLE-SQ-1', given_name: 'Maria', family_name: 'Lopez', company_name: 'Example Pizza Shop', phone_number: '+16315550301', email_address: 'maria@example.com' },
  { id: 'EXAMPLE-SQ-2', given_name: 'Tom', family_name: 'Baker', company_name: '', phone_number: '+16315550302', email_address: 'tom@example.com' },
  { id: 'EXAMPLE-SQ-3', given_name: 'Demo', family_name: 'Customer', company_name: 'Example Deli', phone_number: '+16315550100', email_address: 'demo@example.com' }
];
/** Finds people in the owner's Square customer list by name, business, number or email. Reading only: nothing in Square changes. */
export async function squareCustomers(db, c, q = '') {
  let rows;
  if (c.practice) rows = EXAMPLE_SQUARE;
  else if (!c.square) return { ok: false, error: 'Square is not connected to the hub yet. Add the client by hand for now.' };
  else {
    rows = []; let cursor = '';
    for (let page = 0; page < 10; page++) { // up to 1,000 customers, newest first
      const r = await fetch(`${c.square.base}/v2/customers?limit=100&sort_field=CREATED_AT&sort_order=DESC${cursor ? '&cursor=' + encodeURIComponent(cursor) : ''}`, { headers: { authorization: 'Bearer ' + c.square.token, accept: 'application/json' } });
      if (!r.ok) return { ok: false, error: 'Square answered ' + r.status + '. Add the client by hand for now.' };
      const j = await r.json(); rows.push(...(j.customers || [])); cursor = j.cursor || ''; if (!cursor) break;
    }
  }
  const words = String(q || '').toLowerCase().trim().split(/\s+/).filter(Boolean);
  const inHub = new Set((await db.all("SELECT phone, email, square_id FROM users WHERE archived = 0")).flatMap((u) => [u.phone, u.email, u.square_id].filter(Boolean)));
  const out = rows.map((x) => ({ square_id: x.id, first_name: x.given_name || '', last_name: x.family_name || '', company: x.company_name || '', phone: phoneE164(x.phone_number || ''), email: emailNorm(x.email_address || '') }))
    .filter((x) => words.every((w) => [x.first_name, x.last_name, x.company, x.phone, x.email].join(' ').toLowerCase().includes(w)))
    .slice(0, 25).map((x) => ({ ...x, phone: prettyPhone(x.phone), in_hub: inHub.has(x.square_id) || inHub.has(phoneE164(x.phone)) || inHub.has(x.email) }));
  return { ok: true, customers: out };
}

// ---------- tickets ----------
export const ABOUT = ['Cameras', 'Wi-Fi and network', 'Website', 'Billing', 'Sign-in and account', 'Door access', 'Computers and IT', 'Other'];
// job 7: a client's ticket starts from one of their own things; these two are always theirs
const ALWAYS_OURS = ['Billing', 'Sign-in and account'];
const KIND_ABOUT = { recorder: 'Cameras', camera: 'Cameras', network: 'Wi-Fi and network', door: 'Door access', piet_box: 'Other', other: 'Other' };
const plural2 = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
export const TICKET_STATES = { open: 'Open', working: 'Being worked on', waiting: 'Waiting on you', solved: 'Solved' };
export const tktNo = (id) => 'TKT-' + (1000 + Number(id));
const shapeTicket = (t) => ({ id: t.id, number: tktNo(t.id), user_id: t.user_id, about: t.about, urgent: !!t.urgent, subject: t.subject, status: t.status, status_name: TICKET_STATES[t.status] || t.status, owner_name: t.owner_name, device_id: t.device_id, website_id: t.website_id, created_at: t.created_at, updated_at: t.updated_at, closed_at: t.closed_at });
/** resellerId: only the tickets of that reseller's own clients. withReseller: the office also sees which reseller a ticket is with (a client never does). */
export async function listTickets(db, { userId = null, openOnly = false, resellerId = null, withReseller = false } = {}) {
  const rows = await db.all(`SELECT t.*, u.first_name, u.last_name, u.company, r.first_name AS r_first, r.last_name AS r_last, (SELECT COUNT(*) FROM ticket_msgs m WHERE m.ticket_id = t.id AND m.private = 0) AS msgs
    FROM tickets t JOIN users u ON u.id = t.user_id LEFT JOIN users r ON r.id = u.reseller_id AND r.role = 'reseller' AND r.archived = 0 AND r.status != 'off'
    WHERE t.archived = 0 ${userId ? 'AND t.user_id = ?' : ''} ${resellerId ? "AND u.reseller_id = ? AND u.role = 'client' AND u.archived = 0" : ''} ${openOnly ? "AND t.status != 'solved'" : ''} ORDER BY CASE t.status WHEN 'solved' THEN 1 ELSE 0 END, t.urgent DESC, t.updated_at DESC`, [...(userId ? [userId] : []), ...(resellerId ? [Number(resellerId)] : [])]);
  return rows.map((t) => ({ ...shapeTicket(t), msgs: t.msgs, client: fullName(t), company: t.company, // a ticket is "with" a reseller only while that reseller is on, and never a bill question: those are the office's from the start
    ...(withReseller ? { reseller: t.about !== BILL_TICKET && (t.r_first || t.r_last) ? [t.r_first, t.r_last].filter(Boolean).join(' ') : '' } : {}) }));
}
/** authors: who wrote each message (id, role, name), for the office and a reseller only. A client's copy never carries it: to a client every reply is from Piets. */
export async function getTicket(db, id, { withPrivate = false, authors = false } = {}) {
  const t = await db.get('SELECT * FROM tickets WHERE id = ? AND archived = 0', [id]);
  if (!t) return null;
  const msgs = (await db.all(`SELECT m.id, m.who, m.name, m.body, m.private, m.created_at, m.by_id, b.role AS by_role, b.first_name AS by_first, b.last_name AS by_last FROM ticket_msgs m LEFT JOIN users b ON b.id = m.by_id
    WHERE m.ticket_id = ? ${withPrivate ? '' : 'AND m.private = 0'} ORDER BY m.id`, [id]))
    .map(({ by_id, by_role, by_first, by_last, ...m }) => (authors ? { ...m, by_id: by_id || null, by_role: by_role || '', by_name: [by_first, by_last].filter(Boolean).join(' ') } : m));
  const dev = t.device_id ? await db.get('SELECT id, label, site, kind FROM devices WHERE id = ?', [t.device_id]) : null;
  const site = t.website_id ? await db.get('SELECT id, name, domain FROM websites WHERE id = ?', [t.website_id]) : null;
  const photos = await db.all('SELECT id, who, data, created_at FROM ticket_photos WHERE ticket_id = ? ORDER BY id', [id]);
  return { ...shapeTicket(t), photos, messages: msgs.map((m) => ({ ...m, private: !!m.private })), device: dev ? { id: dev.id, label: dev.label || KINDS[dev.kind], site: dev.site } : null, website: site ? { id: site.id, name: site.name || site.domain } : null };
}
/** Photos sent with a ticket: real JPEG, PNG or WebP pictures only, about 1.5 MB at most each, 3 at a time. */
export function photoProblem(list) {
  if (list == null) return '';
  if (!Array.isArray(list) || list.length > 3) return 'Send 3 photos at most.';
  for (const d of list) {
    const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(d || ''));
    if (!m) return 'That photo could not be read. Try another one.';
    const buf = Buffer.from(m[2].slice(0, 24), 'base64'); const size = Math.floor(m[2].length * 3 / 4);
    const real = m[1] === 'jpeg' ? buf[0] === 0xff && buf[1] === 0xd8 : m[1] === 'png' ? buf.toString('hex', 0, 4) === '89504e47' : buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP';
    if (!real) return 'That photo could not be read. Try another one.';
    if (size > 1600000) return 'That photo is too big. Try a smaller one.';
  }
  return '';
}
async function keepPhotos(db, ticketId, actor, list, byClient) {
  for (const d of list || []) await db.run('INSERT INTO ticket_photos (ticket_id, user_id, who, data, created_at) VALUES (?, ?, ?, ?, ?)', [ticketId, actor.id, byClient ? 'client' : 'piets', d, now()]);
}
export async function openTicket(db, c, actor, user, b) {
  const subject = text(b.subject, 140); const body = text(b.body, 4000);
  if (!subject && !body) return { ok: false, error: 'Tell us what is going on so we can help.' };
  const byClient = actor.role === 'client';
  const pp = photoProblem(b.photos); if (pp) return { ok: false, error: pp };
  if (byClient && !(await allow(db, 'tickets:' + user.id, 10, 60))) return { ok: false, error: `That is a lot of tickets in one hour. Please call ${c.phone} so we can help right now.`, status: 429 };
  const dev = b.device_id ? await db.get('SELECT id FROM devices WHERE id = ? AND user_id = ?', [Number(b.device_id), user.id]) : null;
  const site = b.website_id ? await db.get('SELECT id FROM websites WHERE id = ? AND user_id = ?', [Number(b.website_id), user.id]) : null;
  // job 7: a client opens a ticket only for something Piets installed or runs; anything else is an Ask About This
  if (byClient && !dev && !site && !ALWAYS_OURS.includes(b.about)) return { ok: false, not_ours: true, error: 'Pick one of your own systems from Piets first. For anything else, use Ask Piets About It.' };
  const about = dev ? KIND_ABOUT[(await db.get('SELECT kind FROM devices WHERE id = ?', [dev.id])).kind] || 'Other' : site ? 'Website' : ABOUT.includes(b.about) ? b.about : 'Other';
  const r = await db.run("INSERT INTO tickets (user_id, device_id, website_id, about, urgent, subject, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'open', ?, ?)", [user.id, dev?.id || null, site?.id || null, about, b.urgent ? 1 : 0, subject || about + ' help', now(), now()]);
  if (body) await db.run('INSERT INTO ticket_msgs (ticket_id, who, name, body, private, by_id, created_at) VALUES (?, ?, ?, ?, 0, ?, ?)', [r.id, byClient ? 'client' : 'piets', byClient ? fullName(actor) : c.name, body, actor.id, now()]);
  await keepPhotos(db, r.id, actor, b.photos, byClient);
  await log(db, actor.id, user.id, 'ticket opened', tktNo(r.id));
  // a reseller's client: the reseller hears first; everyone else: the office (Jan 2 2027)
  if (byClient) await tellFirst(db, c, user, `${b.urgent ? 'URGENT ' : ''}Ticket ${tktNo(r.id)} from ${fullName(actor)} (${prettyPhone(actor.phone) || actor.email}): ${about} - ${subject}.${(b.photos || []).length ? ` ${plural2(b.photos.length, 'photo')} attached.` : ''}`, `/tickets/${r.id}`, about === BILL_TICKET);
  return { ok: true, id: r.id };
}
export async function replyTicket(db, c, actor, id, b) {
  const t = await db.get('SELECT * FROM tickets WHERE id = ? AND archived = 0', [id]);
  if (!t) return { ok: false, error: 'Ticket not found.', status: 404 };
  const byClient = actor.role === 'client'; const body = text(b.body, 4000);
  const priv = (actor.role === 'owner' || actor.role === 'tech') && !!b.private; // private notes are the office's own: a reseller never writes one and never reads one
  const pp = photoProblem(b.photos); if (pp) return { ok: false, error: pp };
  await keepPhotos(db, id, actor, b.photos, byClient);
  if (body) await db.run('INSERT INTO ticket_msgs (ticket_id, who, name, body, private, by_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [id, byClient ? 'client' : 'piets', byClient ? fullName(actor) : c.name, body, priv ? 1 : 0, actor.id, now()]);
  let next = t.status;
  if (byClient) next = b.solved ? 'solved' : body && (t.status === 'solved' || t.status === 'waiting') ? 'open' : t.status;
  else if (TICKET_STATES[b.status]) next = b.status; else if (body && !priv && t.status === 'open') next = 'working';
  if (!byClient && 'owner_name' in b) await db.run('UPDATE tickets SET owner_name = ? WHERE id = ?', [text(b.owner_name, 60), id]);
  if (!byClient && 'urgent' in b) await db.run('UPDATE tickets SET urgent = ? WHERE id = ?', [b.urgent ? 1 : 0, id]);
  await db.run("UPDATE tickets SET status = ?, closed_at = CASE WHEN ? = 'solved' THEN COALESCE(closed_at, ?) ELSE NULL END, updated_at = ? WHERE id = ?", [next, next, now(), now(), id]);
  await log(db, actor.id, t.user_id, priv ? 'private note on ticket' : 'wrote on ticket', tktNo(id));
  if (!priv && (body || next !== t.status || (b.photos || []).length)) {
    if (byClient) await tellFirst(db, c, await db.get('SELECT * FROM users WHERE id = ?', [t.user_id]), `Reply on ${tktNo(id)} from ${fullName(actor)}: "${body.slice(0, 120)}"`, `/tickets/${id}`, t.about === BILL_TICKET);
    else { const u = await db.get('SELECT * FROM users WHERE id = ?', [t.user_id]); await tell(db, c, u, `Ticket ${tktNo(id)}`, next === 'solved' && !body ? `${c.name}: ticket ${tktNo(id)} is marked solved. Still a problem? Write back: ${c.base}/hub/help/${id}`
      : next !== t.status ? `${c.name}: ticket ${tktNo(id)} is now "${TICKET_STATES[next]}".${body ? ' There is a new reply too.' : ''} ${c.base}/hub/help/${id}` : `${c.name}: new reply on ticket ${tktNo(id)}. Read it: ${c.base}/hub/help/${id}`, 'ticket'); }
  }
  return { ok: true };
}

// ---------- job 9: a backup of all client data, and a restore that proves it works ----------
// Left out on purpose: sign-in sessions, codes, half-finished sign-ins and rate counters. They expire on their own and are no use after a restore.
const NOT_BACKED_UP = new Set(['sessions', 'login_codes', 'pending_auth', 'limits', 'sqlite_sequence', 'hub_keys']);
export async function backupTables(db) { return (await db.all("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")).map((r) => r.name).filter((n) => !NOT_BACKED_UP.has(n)); }
export async function backup(db) {
  const tables = {};
  for (const t of await backupTables(db)) tables[t] = await db.all(`SELECT * FROM "${t}" ORDER BY rowid`);
  const body = JSON.stringify(tables);
  return { kind: 'piets-hub-backup', version: 1, made_at: now(), rows: Object.values(tables).reduce((n, r) => n + r.length, 0), sha256: crypto.createHash('sha256').update(body).digest('hex'), tables };
}
/** Puts a backup into an EMPTY hub database (a new one after a disaster). Refuses a backup that was changed, and a database that has people in it. */
export async function restore(db, data) {
  if (!data || data.kind !== 'piets-hub-backup' || !data.tables) return { ok: false, error: 'This is not a hub backup.' };
  if (crypto.createHash('sha256').update(JSON.stringify(data.tables)).digest('hex') !== data.sha256) return { ok: false, error: 'This backup was changed or is not complete. Nothing was restored.' };
  if ((await db.get('SELECT COUNT(*) AS n FROM users')).n > 0) return { ok: false, error: 'This database already has people in it. Restore only into a new, empty database.' };
  const have = new Set(await backupTables(db)); let rows = 0;
  for (const [t, list] of Object.entries(data.tables)) {
    if (!have.has(t) || !/^[a-z_]+$/.test(t)) continue;
    const cols = new Set((await db.all(`PRAGMA table_info("${t}")`)).map((c) => c.name));
    await db.run(`DELETE FROM "${t}"`); // the seed's starting settings make way for the saved ones
    for (const r of list) { const k = Object.keys(r).filter((x) => cols.has(x)); await db.run(`INSERT INTO "${t}" (${k.map((x) => `"${x}"`).join(', ')}) VALUES (${k.map(() => '?').join(', ')})`, k.map((x) => r[x])); rows++; }
  }
  return { ok: true, rows };
}

// ---------- office views ----------
const publicUser = (u) => ({ id: u.id, role: u.role, first_name: u.first_name, last_name: u.last_name, name: fullName(u), company: u.company, phone: prettyPhone(u.phone), email: u.email, town: u.town, text_ok: !!u.text_ok, status: u.status });
export { publicUser, fullName };
export async function officeClients(db, today = day()) {
  const users = await db.all("SELECT * FROM users WHERE role = 'client' AND archived = 0 AND account_of IS NULL ORDER BY first_name, last_name");
  const resellers = Object.fromEntries((await db.all("SELECT id, first_name, last_name FROM users WHERE role = 'reseller' AND archived = 0")).map((r) => [r.id, fullName(r)])); // who manages each client (empty = Piets)
  const out = [];
  for (const u of users) {
    const st = await accountState(db, u, today);
    const d = await db.get('SELECT COUNT(*) AS n, COALESCE(SUM(CASE WHEN status IN (\'look\', \'down\') THEN 1 ELSE 0 END), 0) AS bad FROM devices WHERE user_id = ? AND archived = 0', [u.id]);
    const t = await db.get("SELECT COUNT(*) AS n FROM tickets WHERE user_id = ? AND archived = 0 AND status != 'solved'", [u.id]);
    out.push({ ...publicUser(u), account: st, devices: d.n, devices_bad: Number(d.bad), tickets_open: t.n, created_at: u.created_at, reseller_id: resellers[u.reseller_id] ? u.reseller_id : null, reseller: resellers[u.reseller_id] || '' });
  }
  return out;
}
export async function officeSummary(db, today = day()) {
  const clients = await officeClients(db, today);
  const tickets = await listTickets(db, { openOnly: true, withReseller: true });
  const dev = await db.all("SELECT d.id, d.label, d.kind, d.status, d.status_note, d.site, u.id AS user_id, u.first_name, u.last_name FROM devices d JOIN users u ON u.id = d.user_id WHERE d.archived = 0 AND u.archived = 0 AND d.status IN ('look', 'down') ORDER BY d.status");
  return { clients: clients.length, late: clients.filter((c) => c.account.late_days > 0 && !c.account.paused), paused: clients.filter((c) => c.account.paused), owed_cents: clients.reduce((s, c) => s + c.account.owes_cents, 0),
    tickets, urgent: tickets.filter((t) => t.urgent).length, devices_bad: dev.map((d) => ({ id: d.id, label: d.label || KINDS[d.kind], status_name: DEVICE_STATES[d.status], status_note: d.status_note, site: d.site, user_id: d.user_id, client: fullName(d) })) };
}
const WORDS = { 'saved a card': 'saved a card in Square', 'removed the saved card': 'removed the saved card', 'payment refused': 'had a payment turned down (nothing charged)', 'bank payment started': 'started a bank transfer', 'saw the wifi password': 'looked at the Wi-Fi password', 'wifi changed': 'changed the Wi-Fi from the hub', 'wifi details saved': 'had Wi-Fi details saved', 'agreed to saved logins': 'agreed that Piets may keep device logins', 'asked about a service': 'asked about a service', 'referred a friend': 'referred a friend', 'referral reward given': 'was given a referral reward', 'account locked': 'account was locked', 'added a person': 'added a person to their account', 'removed a person': 'removed a person from their account', 'saw a device password': 'looked at a saved device password', 'device password saved': 'had a device password saved', 'device password removed': 'had a device password removed', 'set a new password': 'set a new password', 'changed their password': 'changed their password', 'locked after wrong passwords': 'was locked for 15 minutes after 5 wrong passwords', 'signed in on a new device': 'signed in on a new device', 'invite sent': 'was sent a sign-up invite', 'unlocked by the office': 'was unlocked by the office', 'devices forgotten': 'had their remembered devices forgotten', 'changed their contact details': 'changed their mobile or email', 'made an account': 'made an account', 'ticket opened': 'opened a ticket', 'wrote on ticket': 'wrote on a ticket', 'payment received': 'payment received', 'account paused': 'account was paused', 'account back on': 'account is back on', 'payment reminder': 'was sent a payment reminder', 'invoice sent': 'was sent an invoice', 'updated their details': 'updated their details', 'device added': 'got a new device', 'website added': 'got a website', 'given more time': 'was given more time to pay' };
/** Recent activity in plain words, with names. Sign-in codes and system noise never show.
 *  When somebody else looked at a client's saved password (the office, a tech, a reseller, a second person on the account), the line names who looked, never the client. */
const LOOKED = new Set(['saw a device password', 'saw the wifi password']);
export async function activity(db, { userId = null, limit = 12 } = {}) {
  const rows = await db.all(`SELECT l.*, u.first_name, u.last_name, a.first_name AS a_first, a.last_name AS a_last, a.role AS a_role FROM log l LEFT JOIN users u ON u.id = l.user_id LEFT JOIN users a ON a.id = l.actor_id WHERE l.what IN (${Object.keys(WORDS).map(() => '?').join(',')}) ${userId ? 'AND l.user_id = ?' : ''} ORDER BY l.created_at DESC, l.id DESC LIMIT ?`, [...Object.keys(WORDS), ...(userId ? [userId] : []), limit]);
  return rows.map((r) => {
    const other = LOOKED.has(r.what) && r.user_id && r.actor_id && r.actor_id !== r.user_id && (r.a_first || r.a_last);
    const who = other ? fullName({ first_name: r.a_first, last_name: r.a_last }) + (r.a_role === 'reseller' ? ' (reseller)' : '') : r.user_id ? fullName(r) : 'Someone';
    return { at: r.created_at, user_id: r.user_id, text: `${who} ${WORDS[r.what]}${other ? ' for ' + fullName(r) : ''}${r.detail && /^(INV|TKT)-/.test(r.detail) ? ' (' + r.detail.split(' ')[0] + ')' : ''}` };
  });
}
