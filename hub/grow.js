// Piets Client Hub - job 2 (Dec 7 2026): clients see only what they bought, "More From Piets" with Ask About This,
// Refer a Friend with each client's own link, and the owner's partner list with tracked links. The hub never pays anyone by itself.
import crypto from 'node:crypto';
import { now, log, tellOffice, fullName, prettyPhone, safeUrl, settings, listDevices, listWebsites } from './core.js';

const text = (v, max) => String(v ?? '').trim().slice(0, max);
const STUCK = 'Stuck? Call or text 631-871-5957.';

/** What Piets does, in the site's own words and order (pietstechsolutions.com menu, Dec 2026). No prices. */
export const SERVICES = [
  { key: 'cameras', name: 'Security Cameras', line: 'New camera systems, and service and repair of the main brands.', page: '/security-cameras.html', ic: 'camera' },
  { key: 'wifi', name: 'Wi-Fi and Networking', line: 'Strong Wi-Fi in every room, guest Wi-Fi and network setup.', page: '/wifi-networking.html', ic: 'network' },
  { key: 'access', name: 'Access Control and Intercoms', line: 'Door keypads, smart locks, doorbells and intercoms.', page: '/access-control.html', ic: 'door' },
  { key: 'phones', name: 'Business Phones', line: 'Desk phones and phone service for your business.', page: '/business-phones.html', ic: 'phone' },
  { key: 'it', name: 'IT Support and Repair', line: 'Computers, printers and office tech, fixed and kept running.', page: '/it-support.html', ic: 'gear' },
  { key: 'remote', name: 'Remote Support', line: 'Help on your computer without waiting for a visit.', page: '/remote-support.html', ic: 'help' },
  { key: 'cabling', name: 'Structured Cabling', line: 'Clean network and camera cable runs, done right.', page: '/structured-cabling.html', ic: 'network' },
  { key: 'smart', name: 'Smart Home', line: 'Lights, locks, thermostats and more on one app.', page: '/smart-home.html', ic: 'home' },
  { key: 'lighting', name: 'Holiday and Permanent Lighting', line: 'Roofline lights you control from your phone, all year.', page: '/lighting.html', ic: 'clock' },
  { key: 'websites', name: 'Websites', line: 'A website built for your business, with a free demo first.', page: '/websites.html', ic: 'globe' },
  { key: 'menu', name: 'Digital Menu Boards', line: 'TV menu boards and screens with the Piet Box.', page: '/piet-box.html', ic: 'piet_box' },
  { key: 'pos', name: 'POS and Payments', line: 'Registers, card terminals and payment setup.', page: '/payments.html', ic: 'card' },
  { key: 'plans', name: 'Managed Services Plans', line: 'One monthly plan that keeps your tech looked after.', page: '/plans.html', ic: 'check' }
];
const BY_KIND = { recorder: 'cameras', camera: 'cameras', network: 'wifi', door: 'access', piet_box: 'menu' };

/** What this client has with Piets: the tabs they see, and the services they already bought. */
export async function owned(db, userId) {
  const devices = await listDevices(db, userId); const sites = await listWebsites(db, userId);
  const keys = new Set(devices.map((d) => BY_KIND[d.kind]).filter(Boolean)); if (sites.length) keys.add('websites');
  return { keys: [...keys], devices: devices.length, cameras: devices.some((d) => d.is_camera), websites: sites.length };
}

// ---------- Ask About This ----------
export async function ask(db, c, actor, acc, body) {
  const svc = SERVICES.find((s) => s.key === body.service);
  const about = svc ? svc.name : text(body.about, 120);
  if (!about) return { ok: false, error: `Pick what you want to ask about. ${STUCK}` };
  const note = text(body.note, 1000);
  const r = await db.run('INSERT INTO asks (user_id, by_id, service, about, note, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [acc.id, actor.id, svc ? svc.key : '', about, note, 'new', now()]);
  await log(db, actor.id, acc.id, 'asked about a service', about);
  await tellOffice(db, c, `Ask About This: ${fullName(actor)}${acc.company ? ' (' + acc.company + ')' : ''} wants to hear about ${about}.${note ? ' "' + note.slice(0, 140) + '"' : ''} ${prettyPhone(actor.phone) || actor.email}. ${c.base}/hub/office/clients/${acc.id}`, 'ask');
  return { ok: true, id: r.id };
}
export async function asks(db, { open = true } = {}) {
  return (await db.all(`SELECT a.*, u.first_name, u.last_name, u.company, u.phone, u.email FROM asks a JOIN users u ON u.id = a.user_id WHERE 1 = 1 ${open ? "AND a.status = 'new'" : ''} ORDER BY a.id DESC LIMIT 100`))
    .map((a) => ({ id: a.id, user_id: a.user_id, client: fullName(a), company: a.company, phone: prettyPhone(a.phone), email: a.email, about: a.about, note: a.note, status: a.status, created_at: a.created_at }));
}

// ---------- Refer a Friend ----------
const newCode = () => crypto.randomBytes(6).toString('base64url').replace(/[-_]/g, 'x').slice(0, 8);
/** Each client gets one link of their own. A new client who signs up with it is counted for them. */
export async function referral(db, c, acc) {
  let code = acc.ref_code;
  if (!code) { code = newCode(); await db.run('UPDATE users SET ref_code = ? WHERE id = ?', [code, acc.id]); }
  const rows = await db.all('SELECT r.*, u.first_name, u.last_name FROM referrals r JOIN users u ON u.id = r.referred_id WHERE r.referrer_id = ? ORDER BY r.id DESC', [acc.id]);
  const s = await settings(db);
  return { link: `${c.base}/hub/signup?ref=${code}`, reward: s.referral_reward || '', friends: await Promise.all(rows.map(async (r) => ({ name: r.first_name + (r.last_name ? ' ' + r.last_name[0] + '.' : ''), joined: r.created_at, paying: await paying(db, r.referred_id), rewarded: !!r.rewarded_at }))) };
}
const paying = async (db, userId) => !!(await db.get('SELECT id FROM payments WHERE user_id = ? LIMIT 1', [userId]));
export async function referredBy(db, c, code, newUser) {
  if (!/^[\w]{4,12}$/.test(String(code || ''))) return;
  const from = await db.get("SELECT * FROM users WHERE ref_code = ? AND role = 'client' AND archived = 0", [code]);
  if (!from || from.id === newUser.id) return;
  await db.run('INSERT INTO referrals (referrer_id, referred_id, created_at) VALUES (?, ?, ?)', [from.id, newUser.id, now()]);
  await log(db, newUser.id, from.id, 'referred a friend', fullName(newUser));
  await tellOffice(db, c, `Referral: ${fullName(newUser)} signed up with ${fullName(from)}'s link. A reward is due once they become a paying client (set it in Settings). ${c.base}/hub/office/growth`, 'referral');
}
/** The owner's list: who came from whom, and which rewards are due. The hub never pays anyone. */
export async function officeReferrals(db) {
  const rows = await db.all('SELECT r.*, a.first_name AS af, a.last_name AS al, a.company AS ac, b.first_name AS bf, b.last_name AS bl FROM referrals r JOIN users a ON a.id = r.referrer_id JOIN users b ON b.id = r.referred_id ORDER BY r.id DESC LIMIT 200');
  const s = await settings(db);
  return { reward: s.referral_reward || '', rows: await Promise.all(rows.map(async (r) => {
    const pay = await paying(db, r.referred_id);
    return { id: r.id, referrer_id: r.referrer_id, referrer: `${r.af} ${r.al}`.trim() + (r.ac ? ' (' + r.ac + ')' : ''), friend: `${r.bf} ${r.bl}`.trim(), friend_id: r.referred_id, joined: r.created_at, paying: pay, due: pay && !r.rewarded_at, rewarded_at: r.rewarded_at, reward_note: r.reward_note };
  })) };
}
export async function markRewarded(db, actor, id, note) {
  const r = await db.get('SELECT * FROM referrals WHERE id = ?', [Number(id)]); if (!r) return { ok: false, error: 'Not found.', status: 404 };
  await db.run('UPDATE referrals SET rewarded_at = ?, reward_note = ? WHERE id = ?', [now(), text(note, 200) || 'Reward given', r.id]);
  await log(db, actor.id, r.referrer_id, 'referral reward given', text(note, 120));
  return { ok: true };
}

// ---------- partners: trades the owner sends clients to, with a tracked link ----------
export async function partners(db, { forClient = true } = {}) {
  const rows = await db.all(`SELECT * FROM partners WHERE ${forClient ? 'active = 1 AND ' : ''}archived = 0 ORDER BY name`);
  if (forClient) return rows.map((p) => ({ id: p.id, name: p.name, trade: p.trade, line: p.line, phone: p.phone }));
  const month = now().slice(0, 7);
  return Promise.all(rows.map(async (p) => ({ ...p, clicks: (await db.get('SELECT COUNT(*) AS n FROM partner_clicks WHERE partner_id = ?', [p.id])).n, clicks_month: (await db.get('SELECT COUNT(*) AS n FROM partner_clicks WHERE partner_id = ? AND created_at >= ?', [p.id, month])).n })));
}
export async function savePartner(db, actor, id, b) {
  const f = [text(b.name, 80), text(b.trade, 80), text(b.line, 200), safeUrl(b.url), text(b.phone, 30), text(b.deal, 300), b.active === false || b.active === '0' ? 0 : 1];
  if (!f[0] || !f[3]) return { ok: false, error: 'Give the partner a name and a web address.' };
  if (id) { await db.run('UPDATE partners SET name = ?, trade = ?, line = ?, url = ?, phone = ?, deal = ?, active = ?, updated_at = ? WHERE id = ?', [...f, now(), Number(id)]); return { ok: true, id: Number(id) }; }
  const r = await db.run('INSERT INTO partners (name, trade, line, url, phone, deal, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [...f, now(), now()]);
  await log(db, actor.id, null, 'partner added', f[0]);
  return { ok: true, id: r.id };
}
/** The tracked link: counts the click (and who clicked, when signed in), then sends the person on to the partner. */
export async function partnerGo(db, id, userId = null) {
  const p = await db.get('SELECT * FROM partners WHERE id = ? AND active = 1 AND archived = 0', [Number(id)]);
  if (!p || !safeUrl(p.url)) return null;
  await db.run('INSERT INTO partner_clicks (partner_id, user_id, created_at) VALUES (?, ?, ?)', [p.id, userId, now()]);
  return safeUrl(p.url);
}
