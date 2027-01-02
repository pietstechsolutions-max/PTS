// Piets Client Hub - sign-in, the bank way (Dec 7 2026).
// What the client sees: an email or mobile number and a password. The first time on a phone or computer, one 6-digit code
// (text, call or email, their pick) and a "Remember This Device" box. One more code only for the few risky things.
// What the client never sees: passwords stored scrambled (scrypt), remembered devices kept as fingerprints, every code and
// risky look written to the log, 5 wrong passwords = 15 minutes locked.
import crypto from 'node:crypto';
import { now, log, tell, tellOffice, allow, findUser, isEmail, emailNorm, phoneE164, prettyPhone, settings, fullName, NEEDS, pilotBlocks } from './core.js';
import { referredBy } from './grow.js';
import { linkDemo, demoState, codeHash } from './review.js';

const MIN = 60000;
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const rand = () => crypto.randomBytes(32).toString('base64url');
const later = (ms) => new Date(Date.now() + ms).toISOString();
const text = (v, max) => String(v ?? '').trim().slice(0, max);
export const STUCK = 'Stuck? Call or text 631-871-5957.';
const no = (error, status = 400, more = {}) => ({ ok: false, error, status, ...more });
export const isOffice = (u) => u.role === 'owner' || u.role === 'tech';
/** Everyone who holds a key to other people's accounts: the office (every client) and a reseller (their own clients). They give a code at every sign-in. */
export const isStaff = (u) => isOffice(u) || u.role === 'reseller';

// ---------- passwords ----------
const COST = { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 }; // OWASP's scrypt setting (N=2^17, r=8, p=1)
const scrypt = (pw, salt, len, opt) => new Promise((ok, fail) => crypto.scrypt(pw, salt, len, opt, (e, k) => (e ? fail(e) : ok(k))));
export async function hashPassword(pw) {
  const salt = crypto.randomBytes(16); const key = await scrypt(String(pw).normalize('NFKC'), salt, 32, COST);
  return `s1$${COST.N}$${COST.r}$${COST.p}$${salt.toString('base64url')}$${key.toString('base64url')}`;
}
/** Always does the full work, even when there is no account, so the time it takes says nothing about who has one. */
export async function checkPassword(pw, stored) {
  const m = /^s1\$(\d+)\$(\d+)\$(\d+)\$([\w-]+)\$([\w-]+)$/.exec(stored || '');
  const salt = m ? Buffer.from(m[4], 'base64url') : Buffer.alloc(16); const want = m ? Buffer.from(m[5], 'base64url') : Buffer.alloc(32);
  const got = await scrypt(String(pw ?? '').normalize('NFKC'), salt, want.length, m ? { N: Number(m[1]), r: Number(m[2]), p: Number(m[3]), maxmem: COST.maxmem } : COST);
  return !!m && crypto.timingSafeEqual(got, want);
}
const EASY = new Set(['password', 'password1', 'password12', 'password123', 'passw0rd', '12345678', '123456789', '1234567890', '87654321', 'qwerty123', 'qwertyuiop', 'iloveyou', '11111111', '00000000', 'abc12345', 'abcd1234', 'letmein1', 'welcome1', 'welcome123', 'admin123', 'admin1234', 'piets123', 'pietstech', 'changeme']);
export function passwordProblem(pw) {
  const v = String(pw ?? '');
  if (v.length < 8) return 'Use 8 or more characters.';
  if (v.length > 128) return 'That is too long. Use 128 characters or fewer.';
  if (/^(.)\1+$/.test(v) || EASY.has(v.toLowerCase())) return 'That one is too easy to guess. Try a few words together, like BlueTruck9am.';
  return '';
}

// ---------- where a code can go ----------
const maskPhone = (p) => (p ? '•••-•••-' + p.slice(-4) : '');
const maskEmail = (e) => { const [a, d] = String(e || '').split('@'); return a && d ? a[0] + '•••@' + d : ''; };
/** The ways this person can get a code, with the address hidden except the end. */
export function waysFor(c, u) {
  const out = [];
  if (u.phone && (c.practice || c.verify)) out.push({ channel: 'sms', name: 'Text Me', to: maskPhone(u.phone) }, { channel: 'call', name: 'Call Me', to: maskPhone(u.phone) });
  if (u.email && (c.practice || c.smtp)) out.push({ channel: 'email', name: 'Email Me', to: maskEmail(u.email) });
  return out;
}
async function verifyApi(c, part, form) { // Twilio Verify: texts and calls the code, and checks it. No sending number or carrier sign-up needed.
  const r = await fetch(`https://verify.twilio.com/v2/Services/${c.verify.service}/${part}`, {
    method: 'POST', headers: { authorization: 'Basic ' + Buffer.from(c.verify.sid + ':' + c.verify.token).toString('base64'), 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(form).toString()
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error('Code service answered ' + r.status + (j.code ? ' (' + j.code + ')' : '')), { status: r.status });
  return j;
}
const PURPOSE = { signin: 'sign-in', setpw: 'password', step: 'security', review: 'demo review' };
/** Sends one 6-digit code for one purpose. Older unused codes for that purpose stop working. */
export async function sendCode(db, c, u, channel, purpose) {
  const ways = waysFor(c, u); const way = ways.find((w) => w.channel === channel) || ways[0];
  if (!way) return no(`We have no way to send you a code yet. ${STUCK}`);
  // practice mode skips this so the tests can sign the same person in many times (live: 6 codes per 15 minutes)
  if (!c.practice && !(await allow(db, `code:${u.id}:${purpose}`, 6, 15))) return no(`That is a lot of codes. Wait 15 minutes, then try again. ${STUCK}`, 429);
  // job 9: while the pilot is on, only the pilot people and Piets staff get codes (the owner's rule: no text or email to a real client until he says so)
  if (await pilotBlocks(db, c, u)) return no(`The client hub opens soon. ${STUCK}`, 403);
  await db.run('UPDATE login_codes SET used_at = ? WHERE user_id = ? AND purpose = ? AND used_at IS NULL', [now(), u.id, purpose]);
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0'); let hash = sha(code + c.pepper);
  const dest = way.channel === 'email' ? u.email : u.phone;
  const msg = `${c.name} ${PURPOSE[purpose]} code: ${code}. It works for 10 minutes. Piets will never call or text to ask you for it.`;
  const kept = msg.replace(code, '••••••');
  if (c.practice) {
    await db.run('INSERT INTO outbox (user_id, channel, dest, subject, body, kind, sent, error, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)', [u.id, way.channel, dest, 'Your code', kept, 'code', '', now()]);
  } else if (way.channel === 'email') {
    if (!(await tell(db, c, { ...u, phone: '' }, `Your ${c.name} code`, msg, 'code', true, kept))) return no(`The email did not go out. Try a text instead. ${STUCK}`, 502);
  } else {
    try { await verifyApi(c, 'Verifications', { To: u.phone, Channel: way.channel }); hash = 'verify'; } catch (e) { await log(db, null, u.id, 'code service error', e.message); return no(`The ${way.channel === 'call' ? 'call' : 'text'} did not go out. Try email instead. ${STUCK}`, 502); }
    await db.run('INSERT INTO outbox (user_id, channel, dest, subject, body, kind, sent, error, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)', [u.id, way.channel, dest, 'Your code', `${c.name} ${PURPOSE[purpose]} code (sent and checked by Twilio Verify)`, 'code', '', now()]);
  }
  await db.run('INSERT INTO login_codes (user_id, code_hash, channel, dest, purpose, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [u.id, hash, way.channel, dest, purpose, later(10 * MIN), now()]);
  return { ok: true, channel: way.channel, sent_to: way.to, ...(c.practice ? { practice_code: code } : {}) };
}
/** True once, for the newest unused code of that purpose. Five wrong tries and the code is dead. */
export async function checkCode(db, c, u, purpose, code) {
  const clean = String(code || '').replace(/\D/g, '');
  if (!u || clean.length !== 6) return false;
  const row = await db.get('SELECT * FROM login_codes WHERE user_id = ? AND purpose = ? AND used_at IS NULL AND expires_at > ? ORDER BY id DESC LIMIT 1', [u.id, purpose, now()]);
  if (!row) return false;
  if (row.attempts >= 5) { await db.run('UPDATE login_codes SET used_at = ? WHERE id = ?', [now(), row.id]); return false; }
  let good = false;
  if (row.code_hash === 'verify') { try { good = (await verifyApi(c, 'VerificationCheck', { To: row.dest, Code: clean })).status === 'approved'; } catch { good = false; } }
  else good = crypto.timingSafeEqual(Buffer.from(row.code_hash), Buffer.from(sha(clean + c.pepper)));
  if (!good) { await db.run('UPDATE login_codes SET attempts = attempts + 1 WHERE id = ?', [row.id]); await log(db, null, u.id, 'wrong code', purpose); return false; }
  await db.run('UPDATE login_codes SET used_at = ? WHERE id = ?', [now(), row.id]);
  return true;
}

// ---------- a sign-in that is half done (kept in its own short cookie, never in the page) ----------
async function makePending(db, c, userId, purpose, extra = '') {
  const t = rand(); await db.run('INSERT INTO pending_auth (token_hash, user_id, purpose, extra, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)', [sha(t + c.pepper), userId || 0, purpose, extra, later(15 * MIN), now()]);
  return t;
}
async function readPending(db, c, t, purposes) {
  if (!t) return null;
  const row = await db.get('SELECT * FROM pending_auth WHERE token_hash = ? AND expires_at > ?', [sha(t + c.pepper), now()]);
  if (!row || !purposes.includes(row.purpose)) return null;
  return { row, user: row.user_id ? await db.get('SELECT * FROM users WHERE id = ? AND archived = 0', [row.user_id]) : null };
}
const dropPending = (db, c, t) => db.run('DELETE FROM pending_auth WHERE token_hash = ?', [sha(t + c.pepper)]);

// ---------- remembered devices ----------
/** "Chrome on Mac", "Safari on iPhone": what the client sees in their list of remembered devices. */
export function deviceName(ua = '') {
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'Chromebook' : /Linux/.test(ua) ? 'Linux' : 'a device';
  const br = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'A browser';
  return `${br} on ${os}`;
}
async function trustedRow(db, c, u, device) {
  if (!device) return null;
  return db.get('SELECT * FROM trusted_devices WHERE user_id = ? AND token_hash = ? AND revoked_at IS NULL AND expires_at > ?', [u.id, sha(device + c.pepper), now()]);
}
export async function remembered(db, c, u, currentDevice = '') {
  const rows = await db.all('SELECT id, token_hash, label, created_at, last_seen, expires_at FROM trusted_devices WHERE user_id = ? AND revoked_at IS NULL AND expires_at > ? ORDER BY last_seen DESC', [u.id, now()]);
  const mine = currentDevice ? sha(currentDevice + c.pepper) : '';
  return rows.map(({ token_hash, ...r }) => ({ ...r, this_device: token_hash === mine }));
}
export async function forgetDevices(db, c, actor, u, id = null) {
  await db.run(`UPDATE trusted_devices SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL${id ? ' AND id = ?' : ''}`, id ? [now(), u.id, Number(id)] : [now(), u.id]);
  await log(db, actor.id, u.id, 'devices forgotten', id ? 'one device' : 'all devices');
}

// ---------- sessions ----------
/** Starts a signed-in session. The owner's master key lasts 12 hours; everyone else 30 days. A code just typed counts as the risky-step code for 5 minutes. */
export async function startSession(db, c, u, { device = '', ua = '', trust = false, viaCode = false, notice = true, scope = '' } = {}) {
  const token = rand(); const label = deviceName(ua); const knownBefore = await trustedRow(db, c, u, device);
  await db.run('INSERT INTO sessions (token_hash, user_id, created_at, expires_at, last_seen, stepup_until, label, scope) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [sha(token + c.pepper), u.id, now(), later((scope ? 24 * 60 : u.role === 'owner' ? 12 * 60 : 30 * 1440) * MIN), now(), viaCode && !scope ? later(5 * MIN) : null, label, scope]);
  if (scope) { await log(db, u.id, u.id, 'opened a demo with a code', scope); return { token, device: '' }; } // a review pass: one demo, nothing else, no remembered device
  await db.run('UPDATE users SET last_signin = ?, verified_at = COALESCE(verified_at, ?), updated_at = ? WHERE id = ?', [now(), viaCode ? now() : null, now(), u.id]);
  let keep = '';
  if (knownBefore) await db.run('UPDATE trusted_devices SET last_seen = ? WHERE id = ?', [now(), knownBefore.id]);
  else if (trust) {
    keep = device || rand(); const days = Math.max(1, parseInt((await settings(db)).remember_days, 10) || 90);
    await db.run('INSERT INTO trusted_devices (user_id, token_hash, label, created_at, last_seen, expires_at) VALUES (?, ?, ?, ?, ?, ?)', [u.id, sha(keep + c.pepper), label, now(), now(), later(days * 1440 * MIN)]);
  }
  await log(db, u.id, u.id, knownBefore ? 'signed in' : 'signed in on a new device', label);
  if (notice && !knownBefore && u.role === 'client' && u.verified_at) { // the first sign-in right after making the account is not news
    const when = new Date().toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    await tell(db, c, u, 'New sign-in to your Piets account', `${c.name}: new sign-in to your account on ${label}, ${when}. Not you? Reset your password at ${c.base}/hub and call ${c.phone}.`, 'security', true);
  }
  return { token, device: keep };
}
export async function stepped(u) { return !!(u?.session?.stepup_until && u.session.stepup_until > now()); }

// ---------- the doors ----------
const lockedText = (u) => { const left = Math.max(1, Math.ceil((new Date(u.locked_until).getTime() - Date.now()) / MIN)); return `Too many wrong tries. Sign-in is locked for ${left} more minute${left === 1 ? '' : 's'}. You can reset your password right now with First Time or Forgot Password. ${STUCK}`; };
const WRONG = `That number, email or password is not right. First time here, or forgot it? Tap First Time or Forgot Password. ${STUCK}`;
/** Step 1: who you are and your password. Answers: signed in, a code is needed, or one plain error. */
export async function login(db, c, { identifier, password, device, ip = '', ua = '' }) {
  const raw = text(identifier, 120);
  if (!isEmail(raw) && !phoneE164(raw)) return no(`Type the mobile number or email you use with Piets. ${STUCK}`);
  if (!password) return no(`Type your password. ${STUCK}`);
  // practice mode (tests, the preview recording) signs many people in from one address, so the per-address limit is live only
  if (!c.practice && !(await allow(db, 'login-ip:' + ip, 120, 15))) return no(`Too many tries from here. Wait 15 minutes. ${STUCK}`, 429);
  const u = await findUser(db, raw);
  if (u && u.locked_until && u.locked_until > now()) return no(lockedText(u), 423);
  const good = await checkPassword(password, u?.pw_hash || '');
  if (!u || !good) {
    if (u) {
      const fails = (u.fails || 0) + 1;
      if (fails >= 5) {
        await db.run('UPDATE users SET fails = 0, locked_until = ?, updated_at = ? WHERE id = ?', [later(15 * MIN), now(), u.id]);
        await log(db, null, u.id, 'locked after wrong passwords', ip);
        return no(lockedText({ locked_until: later(15 * MIN) }), 423);
      }
      await db.run('UPDATE users SET fails = ? WHERE id = ?', [fails, u.id]);
    }
    return no(WRONG, 401);
  }
  await db.run('UPDATE users SET fails = 0, locked_until = NULL WHERE id = ?', [u.id]);
  // a reseller the owner shut off: the password is right, and the door stays shut (Jan 2 2027)
  if (u.role === 'reseller' && u.status === 'off') return no(`This reseller sign-in is switched off. ${STUCK}`, 403);
  // ONE sign-in for everybody (Jan 2 2027): the account decides what opens. The office (the master key to every client) and a reseller (the key to
  // their own clients) give a code every time; a client only on a device they have not told us to remember
  if (!isStaff(u) && u.verified_at && await trustedRow(db, c, u, device)) return { ok: true, ...(await startSession(db, c, u, { device, ua })), user: u };
  return { ok: true, need_code: true, pending: await makePending(db, c, u.id, 'signin'), ways: waysFor(c, u), office: isOffice(u), every: isStaff(u), user: null };
}
/** Send (or send again) the code for a sign-in or a password that is half done. */
export async function codeSend(db, c, pendingToken, channel) {
  const p = await readPending(db, c, pendingToken, ['signin', 'setpw']);
  if (!p) return no(`That took too long. Start again. ${STUCK}`, 401);
  if (!p.user) return { ok: true, channel, sent_to: '' }; // a reset for someone who has no account: the same calm answer, nothing sent
  return sendCode(db, c, p.user, channel, p.row.purpose);
}
/** Step 2 of sign-in: the code. Ticking Remember This Device skips the code on this device next time. */
export async function codeCheck(db, c, { pending, code, remember, device, ua }) {
  const p = await readPending(db, c, pending, ['signin']);
  if (!p || !p.user) return no(`That took too long. Start again. ${STUCK}`, 401);
  if (!(await checkCode(db, c, p.user, 'signin', code))) return no(`That code is not right, or it ran out. Ask for a new one. ${STUCK}`, 401);
  await dropPending(db, c, pending);
  const fresh = await db.get('SELECT * FROM users WHERE id = ?', [p.user.id]);
  return { ok: true, ...(await startSession(db, c, fresh, { device, ua, trust: !!remember, viaCode: true })), user: fresh };
}
/** First time, or forgot the password: send a code to the number or email they type. The answer is the same whether an account exists or not. */
export async function resetStart(db, c, { identifier, channel, ip = '' }) {
  const raw = text(identifier, 120);
  if (!isEmail(raw) && !phoneE164(raw)) return no(`Type the mobile number or email you use with Piets. ${STUCK}`);
  if (!(await allow(db, 'reset:' + raw.toLowerCase(), 5, 15)) || !(await allow(db, 'reset-ip:' + ip, 30, 15))) return no(`Too many tries. Wait 15 minutes. ${STUCK}`, 429);
  const u = await findUser(db, raw);
  const typedPhone = !isEmail(raw); const ch = ['sms', 'call', 'email'].includes(channel) ? channel : typedPhone ? 'sms' : 'email';
  const shown = ch === 'email' ? (typedPhone ? 'the email on your account' : maskEmail(emailNorm(raw))) : (typedPhone ? maskPhone(phoneE164(raw)) : 'the mobile number on your account');
  const pending = await makePending(db, c, u?.id || 0, 'setpw');
  if (!u) return { ok: true, pending, sent_to: shown };
  const r = await sendCode(db, c, u, ch, 'setpw');
  if (!r.ok) return { ...r, pending };
  return { ok: true, pending, sent_to: r.channel === ch ? shown : r.sent_to, ...(r.practice_code ? { practice_code: r.practice_code } : {}) };
}
/** The code plus the new password. Signs out every other session, then signs them in here. */
export async function resetFinish(db, c, { pending, code, password, remember, device, ua }) {
  const p = await readPending(db, c, pending, ['setpw']);
  if (!p) return no(`That took too long. Start again. ${STUCK}`, 401);
  const problem = passwordProblem(password); if (problem) return no(`${problem} ${STUCK}`);
  if (!p.user || !(await checkCode(db, c, p.user, 'setpw', code))) return no(`That code is not right, or it ran out. Ask for a new one. ${STUCK}`, 401);
  const first = !p.user.pw_hash;
  await db.run('UPDATE users SET pw_hash = ?, pw_at = ?, fails = 0, locked_until = NULL, verified_at = COALESCE(verified_at, ?), updated_at = ? WHERE id = ?', [await hashPassword(password), now(), now(), now(), p.user.id]);
  await db.run('DELETE FROM sessions WHERE user_id = ?', [p.user.id]);
  await db.run('UPDATE trusted_devices SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL', [now(), p.user.id]);
  if (p.row.extra) await db.run('UPDATE invites SET used_at = COALESCE(used_at, ?) WHERE id = ?', [now(), Number(p.row.extra)]);
  await dropPending(db, c, pending);
  await log(db, p.user.id, p.user.id, 'set a new password', first ? 'first time' : 'reset');
  const fresh = await db.get('SELECT * FROM users WHERE id = ?', [p.user.id]);
  if (!first) await tell(db, c, fresh, 'Your Piets password was changed', `${c.name}: your password was just changed and every other device was signed out. Not you? Call ${c.phone} right away.`, 'security', true);
  return { ok: true, ...(await startSession(db, c, fresh, { device, ua, trust: !!remember, viaCode: true, notice: false })), user: fresh }; // they just heard about the password change
}

// ---------- new accounts ----------
export async function signUp(db, c, body, ip = '') {
  const s = await settings(db);
  if (s.signup_open !== '1') return no(`Sign-up is closed right now. ${STUCK}`);
  const v = { first_name: text(body.first_name, 60), last_name: text(body.last_name, 60), company: text(body.company, 120), phone: phoneE164(body.phone), email: emailNorm(body.email).slice(0, 120), town: text(body.town, 80), need: NEEDS.includes(body.need) ? body.need : '', note: text(body.note, 1000) };
  if (!v.first_name) return no(`Please tell us your first name. ${STUCK}`);
  if (body.email && !isEmail(v.email)) return no(`That email does not look right. ${STUCK}`);
  if (body.phone && !v.phone) return no(`That mobile number does not look right. Use 10 digits, like 631-555-0100. ${STUCK}`);
  if (!v.phone && !v.email) return no(`Give a mobile number or an email. That is how you sign in. ${STUCK}`);
  const problem = passwordProblem(body.password); if (problem) return no(`${problem} ${STUCK}`);
  if (!body.agree) return no(`Please tick the box so we may send you codes and account notices. ${STUCK}`);
  if (await pilotBlocks(db, c, { role: 'client', phone: v.phone, email: v.email })) return no(`Sign-up opens soon. ${STUCK}`); // job 9: the pilot
  if (text(body.website, 50)) return { ok: true, pending: rand(), sent_to: v.phone ? maskPhone(v.phone) : maskEmail(v.email) }; // hidden field: only robots fill it. Same answer, nothing saved.
  if (!(await allow(db, 'signup-ip:' + ip, 10, 60))) return no(`Too many tries. ${STUCK}`, 429);
  if ((v.phone && await findUser(db, v.phone)) || (v.email && await findUser(db, v.email))) return no(`You already have an account with that number or email. Sign in, or tap First Time or Forgot Password. ${STUCK}`, 409);
  const r = await db.run('INSERT INTO users (role, first_name, last_name, company, phone, email, town, need, pw_hash, pw_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', ['client', v.first_name, v.last_name, v.company, v.phone, v.email, v.town, v.need, await hashPassword(body.password), now(), now(), now()]);
  const u = await db.get('SELECT * FROM users WHERE id = ?', [r.id]);
  await log(db, u.id, u.id, 'made an account', v.need);
  if (v.note) await db.run('UPDATE users SET notes_private = ? WHERE id = ?', ['From sign-up: ' + v.note, u.id]);
  await tellOffice(db, c, `New hub account: ${fullName(u)}${v.company ? ' (' + v.company + ')' : ''}, ${prettyPhone(v.phone) || v.email}. Wants: ${v.need || 'not said'}. ${c.base}/hub/office/clients/${u.id}`);
  if (body.ref) await referredBy(db, c, String(body.ref), u); // they came from a client's Refer a Friend link
  const pending = await makePending(db, c, u.id, 'signin');
  const sent = await sendCode(db, c, u, body.channel || (v.phone ? 'sms' : 'email'), 'signin');
  return { ...sent, ok: sent.ok, pending, ways: waysFor(c, u) };
}

// ---------- invites: the office adds a client, the client gets one link ----------
export async function makeInvite(db, c, actor, u, send = true) {
  const t = crypto.randomBytes(18).toString('base64url');
  await db.run('UPDATE invites SET used_at = COALESCE(used_at, ?) WHERE user_id = ? AND used_at IS NULL', [now(), u.id]); // one live invite at a time
  await db.run('INSERT INTO invites (user_id, token_hash, created_by, created_at, expires_at) VALUES (?, ?, ?, ?, ?)', [u.id, sha(t + c.pepper), actor?.id || null, now(), later(7 * 1440 * MIN)]);
  const link = `${c.base}/hub/welcome/${t}`;
  if (send) await tell(db, c, u, `Your ${c.name} account is ready`, `${c.name}: hi ${u.first_name}, your account is ready. Tap to finish setting it up (about a minute): ${link} Questions? Call or text ${c.phone}.`, 'invite', true);
  await log(db, actor?.id, u.id, 'invite sent', send ? 'sent' : 'link copied');
  return { ok: true, link, expires_at: later(7 * 1440 * MIN) };
}
async function readInvite(db, c, t) {
  if (!/^[\w-]{20,40}$/.test(String(t || ''))) return null;
  const row = await db.get('SELECT * FROM invites WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?', [sha(t + c.pepper), now()]);
  const u = row ? await db.get('SELECT * FROM users WHERE id = ? AND archived = 0', [row.user_id]) : null;
  return u ? { row, user: u } : null;
}
export async function inviteInfo(db, c, t) {
  const i = await readInvite(db, c, t);
  return i ? { ok: true, first_name: i.user.first_name, ways: waysFor(c, i.user) } : no(`This link is used up or too old. Tap First Time or Forgot Password instead. ${STUCK}`, 404);
}
export async function inviteSend(db, c, t, channel) {
  const i = await readInvite(db, c, t);
  if (!i) return no(`This link is used up or too old. Tap First Time or Forgot Password instead. ${STUCK}`, 404);
  const pending = await makePending(db, c, i.user.id, 'setpw', String(i.row.id));
  const r = await sendCode(db, c, i.user, channel, 'setpw');
  return { ...r, pending };
}

// ---------- a demo shared by link: one code, then that demo and nothing else. No password. ----------
const REVIEW_GONE = `This demo link is closed or used up. ${STUCK}`;
// A paused account shuts its demos the same second it pauses (the owner's rule, Jan 2 2027). The link and code do nothing until the bill is paid.
const REVIEW_PAUSED = `This demo is paused until the bill on this account is paid. Sign in to your Client Hub to pay. ${STUCK}`;
const linkPaused = (L) => L.u.status === 'paused';
export async function reviewInfo(db, c, t) {
  const L = await linkDemo(db, c, t); if (!L) return no(REVIEW_GONE, 404);
  return { ok: true, title: L.d.title, first_name: L.u.first_name, open: demoState(L.d) === 'open' && !linkPaused(L), paused: linkPaused(L), code: !!L.row.code_hash, ways: waysFor(c, L.u) };
}
export async function reviewSend(db, c, t, channel) {
  const L = await linkDemo(db, c, t); if (!L) return no(REVIEW_GONE, 404);
  if (linkPaused(L)) return no(REVIEW_PAUSED, 403);
  if (demoState(L.d) !== 'open') return no(`This demo is not open right now. ${STUCK}`, 403);
  const pending = await makePending(db, c, L.u.id, 'review', String(L.d.id));
  return { ...(await sendCode(db, c, L.u, channel, 'review')), pending };
}
/** Dec 7 2026: the owner sends the link and a 6-digit code himself. Five wrong tries and that link stops working (the office makes a new one). */
export async function reviewCode(db, c, { t, code, ua }) {
  const L = await linkDemo(db, c, t); if (!L || !L.row.code_hash) return no(REVIEW_GONE, 404);
  if (linkPaused(L)) return no(REVIEW_PAUSED, 403);
  if (demoState(L.d) !== 'open') return no(`This demo is not open right now. ${STUCK}`, 403);
  if (L.row.code_tries >= 5) return no(`Too many wrong codes. Ask Piets for a new link and code. ${STUCK}`, 429);
  const typed = String(code || '').replace(/\D/g, '');
  const ok = typed.length === 6 && crypto.timingSafeEqual(Buffer.from(codeHash(c, typed)), Buffer.from(L.row.code_hash));
  if (!ok) {
    await db.run('UPDATE demo_links SET code_tries = code_tries + 1 WHERE id = ?', [L.row.id]);
    const left = 4 - L.row.code_tries;
    return no(left > 0 ? `That code is not right. ${left} ${left === 1 ? 'try' : 'tries'} left. ${STUCK}` : `Too many wrong codes. Ask Piets for a new link and code. ${STUCK}`, 401);
  }
  await db.run('UPDATE demo_links SET code_tries = 0 WHERE id = ?', [L.row.id]);
  return { ok: true, ...(await startSession(db, c, L.u, { ua, viaCode: true, scope: 'demo:' + L.d.id })), demo_id: L.d.id };
}
export async function reviewCheck(db, c, { pending, code, ua }) {
  const p = await readPending(db, c, pending, ['review']);
  if (!p || !p.user) return no(`That took too long. Open the link again. ${STUCK}`, 401);
  if (!(await checkCode(db, c, p.user, 'review', code))) return no(`That code is not right, or it ran out. Ask for a new one. ${STUCK}`, 401);
  await dropPending(db, c, pending);
  return { ok: true, ...(await startSession(db, c, p.user, { ua, viaCode: true, scope: 'demo:' + p.row.extra })), user: p.user, demo_id: Number(p.row.extra) };
}

// ---------- the office helps a client who is stuck ----------
export async function signinInfo(db, c, u) {
  const inv = await db.get('SELECT created_at, expires_at, used_at FROM invites WHERE user_id = ? ORDER BY id DESC LIMIT 1', [u.id]);
  return { has_password: !!u.pw_hash, locked: !!(u.locked_until && u.locked_until > now()), locked_until: u.locked_until && u.locked_until > now() ? u.locked_until : null, last_signin: u.last_signin, verified: !!u.verified_at,
    devices: await remembered(db, c, u), invite: inv ? { sent_at: inv.created_at, expires_at: inv.expires_at, used: !!inv.used_at, live: !inv.used_at && inv.expires_at > now() } : null, ways: waysFor(c, u) };
}
export async function unlock(db, actor, u) { await db.run('UPDATE users SET fails = 0, locked_until = NULL, updated_at = ? WHERE id = ?', [now(), u.id]); await log(db, actor.id, u.id, 'unlocked by the office'); }

// ---------- the client's own account ----------
export async function changePassword(db, c, me, password) {
  const problem = passwordProblem(password); if (problem) return no(`${problem} ${STUCK}`);
  await db.run('UPDATE users SET pw_hash = ?, pw_at = ?, updated_at = ? WHERE id = ?', [await hashPassword(password), now(), now(), me.id]);
  await db.run('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?', [me.id, me.session.token_hash]); // every other device is signed out
  await log(db, me.id, me.id, 'changed their password');
  await tell(db, c, me, 'Your Piets password was changed', `${c.name}: your password was just changed and your other devices were signed out. Not you? Call ${c.phone} right away.`, 'security', true);
  return { ok: true };
}
export async function changeContact(db, c, me, body) {
  const phone = body.phone ? phoneE164(body.phone) : ''; const email = body.email ? emailNorm(body.email) : '';
  if (body.phone && !phone) return no(`That mobile number does not look right. ${STUCK}`);
  if (body.email && !isEmail(email)) return no(`That email does not look right. ${STUCK}`);
  if (!phone && !email) return no(`Keep a mobile number or an email. That is how you sign in. ${STUCK}`);
  const clash = (phone && phone !== me.phone && await findUser(db, phone)) || (email && email !== me.email && await findUser(db, email));
  if (clash) return no(`That number or email is already on another account. ${STUCK}`, 409);
  if (phone === me.phone && email === me.email) return { ok: true };
  await db.run('UPDATE users SET phone = ?, email = ?, updated_at = ? WHERE id = ?', [phone, email, now(), me.id]);
  await log(db, me.id, me.id, 'changed their contact details');
  // the old address hears about it, so a stranger cannot quietly move the account
  await tell(db, c, me, 'Your Piets contact details changed', `${c.name}: the mobile number or email on your account was just changed. Not you? Call ${c.phone} right away.`, 'security', true);
  return { ok: true };
}
