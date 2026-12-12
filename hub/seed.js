// Example people, devices, bills, tickets and messages for practice mode and for the tests. Never runs on the live hub.
// The example data tells one consistent story: every bill follows the rule in Settings (due the day it is sent, reminders on
// day 3, 7 and 12, pause on day 14), and every message in the outbox matches something in the history.
import { now, day, money, seal } from './core.js';
import { hashPassword } from './auth.js';
/** Every example person signs in with this password in practice mode (shown on the practice sign-in screen). Never used live. */
export const PRACTICE_PASSWORD = 'Practice-2026';
const ago = (days) => new Date(Date.now() - days * 86400000).toISOString();
const dayAgo = (days) => day(new Date(Date.now() - days * 86400000));
const usd = (cents) => money(cents); // the same money format the hub uses everywhere
/** A moment during the working day, that many days ago, on the business's own calendar (so dates never slip by one). */
const stamp = (days, hhmm) => new Date(`${dayAgo(days)}T${hhmm}:00Z`).toISOString(); // 13:00 to 22:00 UTC is daytime on Long Island all year

export async function seedPractice(db, c = {}) {
  if ((await db.get('SELECT COUNT(*) AS n FROM users')).n > 0) return false;
  const pw = await hashPassword(PRACTICE_PASSWORD); // one scramble for every example person: practice data only
  const name = c.name || 'Piets Technology Solutions'; const base = c.base || 'https://pietstechsolutions.com'; const tel = c.phone || '631-871-5957';
  const user = async (role, first, last, company, phone, email, town, extra = {}) => (await db.run(
    'INSERT INTO users (role, first_name, last_name, company, phone, email, town, status, paused_at, pause_reason, reminder_day, pw_hash, pw_at, verified_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [role, first, last, company, phone, email, town, extra.status || 'active', extra.paused_at || null, extra.pause_reason || '', extra.reminder_day || 0, pw, ago(extra.age || 60), ago(extra.age || 60), ago(extra.age || 60), now()])).id;
  const device = (uid, site, kind, maker, label, model, serial, cameras, status = 'ok', note = '', checked = 2.3, bad = '') => db.run(
    'INSERT INTO devices (user_id, site, kind, maker, label, model, serial, cameras, bad_cams, status, status_note, checked_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [uid, site, kind, maker, label, model, serial, cameras, bad, status, note, ago(checked), ago(40), now()]);
  const site = (uid, title, domain, status, plan) => db.run('INSERT INTO websites (user_id, name, domain, status, plan, owner, launched_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [uid, title, domain, status, plan, 'client', status === 'live' ? ago(25.4) : null, ago(35), now()]);
  // an invoice is due the day it is sent (the starting rule). lateDays 0 = due today.
  const invoice = async (uid, title, items, lateDays, hhmm, paid = null, paidAt = null) => {
    const total = items.reduce((s, x) => s + x.cents, 0); const sentAt = lateDays > 0 ? stamp(lateDays, hhmm) : ago(0.04);
    const id = (await db.run("INSERT INTO invoices (user_id, title, items, total_cents, status, due_date, sent_at, pay_ref, created_at, updated_at) VALUES (?, ?, ?, ?, 'open', ?, ?, ?, ?, ?)", [uid, title, JSON.stringify(items), total, dayAgo(lateDays), sentAt, `practice-ref-${uid}-${lateDays}-${total}`, sentAt, now()])).id;
    if (paid) await db.run('INSERT INTO payments (invoice_id, user_id, amount_cents, method, reference, created_at) VALUES (?, ?, ?, ?, ?, ?)', [id, uid, total, paid, 'example', paidAt]);
    return { id, total, sentAt };
  };

  const owner = await user('owner', 'Piets', 'Office', 'Piets Technology Solutions', '+16315550001', 'office@example.com', '');
  await user('tech', 'Field', 'Tech', '', '+16315550002', 'tech@example.com', '');

  // 1. A client in good standing, with one camera that needs a look
  const demo = await user('client', 'Demo', 'Customer', 'Example Deli', '+16315550100', 'demo@example.com', 'Smithtown');
  const shopCams = (await device(demo, 'Main Street shop', 'recorder', 'invid', 'Shop cameras', '16-channel recorder', 'EXAMPLE0000004417', 8, 'ok', '', 2.3)).id;
  // a saved login, the way the office keeps one: user name and QR code number in plain view, the password scrambled, the client's written OK on file
  await db.run('UPDATE devices SET login_user = ?, login_qr = ?, login_secret = ?, login_consent_at = ?, login_consent_note = ? WHERE id = ?',
    ['shopviewer', 'N00000004417', seal(c.vault ? c : { vault: 'practice-only-vault-key-never-used-live' }, 'Example-Cam-Pass-1', 'device:' + shopCams), ago(39), 'Signed device login form (example)', shopCams]);
  const shopNet = (await device(demo, 'Main Street shop', 'network', 'other', 'Shop Wi-Fi and network', '', '', 0, 'ok', '', 2.3)).id;
  // Wi-Fi details the way the office keeps them (example values; practice mode never reaches a real controller)
  const pv = c.vault ? c : { vault: 'practice-only-vault-key-never-used-live' };
  await db.run('UPDATE devices SET wifi_ssid = ?, wifi_secret = ?, wifi_security = ?, guest_ssid = ?, guest_secret = ?, guest_on = 1, net_brand = ?, net_conn = ?, net_allow = 1 WHERE id = ?',
    ['Example Deli WiFi', seal(pv, 'Example-WiFi-Pass-1', 'wifi:' + shopNet), 'WPA', 'Example Deli Guest', seal(pv, 'Guest-Pass-2026', 'guest:' + shopNet), 'omada',
      seal(pv, JSON.stringify({ base: 'https://example.invalid', omadacId: 'EXAMPLE', siteId: 'EXAMPLE', wlanId: 'EXAMPLE', ssidId: 'EXAMPLE' }), 'net:' + shopNet), shopNet]);
  await device(demo, 'Main Street shop', 'door', 'other', 'Back door keypad', '', '', 0, 'ok', '', 9.1);
  const homeCams = (await device(demo, 'Home', 'recorder', 'ens', 'Home cameras', '8-channel recorder', 'EXAMPLE0000008820', 4, 'look', 'Camera 3 went offline. Visit booked.', 1.2, '3')).id;
  await device(demo, 'Home', 'piet_box', 'other', 'Living room Piet Box', '', '', 0, 'ok', '', 6.4);
  const deli = (await site(demo, 'Example Deli website', 'example.com', 'live', 'Managed website')).id;
  const inv1 = await invoice(demo, 'Example: camera system install', [{ what: 'Example install, 4 cameras', cents: 180000 }, { what: 'Example cable runs', cents: 41300 }], 31, '15:31', 'Check', stamp(30, '18:22'));
  const inv2 = await invoice(demo, 'Example: service call', [{ what: 'Example service call: camera 3 offline', cents: 12500 }, { what: 'Example cable repair', cents: 9500 }], 0, '');
  const t1 = (await db.run("INSERT INTO tickets (user_id, device_id, about, urgent, subject, status, owner_name, created_at, updated_at) VALUES (?, ?, 'Cameras', 0, 'Camera 3 is black', 'working', 'Field Tech', ?, ?)", [demo, homeCams, stamp(2, '14:12'), stamp(1, '13:05')])).id;
  const msg = (tid, who, by, body, priv, d) => db.run('INSERT INTO ticket_msgs (ticket_id, who, name, body, private, created_at) VALUES (?, ?, ?, ?, ?, ?)', [tid, who, by, body, priv, d]);
  await msg(t1, 'client', 'Demo Customer', 'Camera 3 by the garage went black last night. The other three are fine.', 0, stamp(2, '14:12'));
  await msg(t1, 'piets', name, 'Thanks for telling us. We looked from here: the recorder is fine, so it is most likely the cable to that one camera. We booked a tech visit for you and will text you the morning we come.', 0, stamp(2, '16:38'));
  await msg(t1, 'piets', name, 'Bring a spare cable end and the tester.', 1, stamp(2, '16:41'));
  await msg(t1, 'client', 'Demo Customer', 'That works. Thank you!', 0, stamp(1, '13:05'));
  const t2 = (await db.run("INSERT INTO tickets (user_id, website_id, about, urgent, subject, status, created_at, updated_at, closed_at) VALUES (?, ?, 'Website', 0, 'Change our holiday hours', 'solved', ?, ?, ?)", [demo, deli, stamp(12, '15:20'), stamp(11, '19:48'), stamp(11, '19:48')])).id;
  await msg(t2, 'client', 'Demo Customer', 'Please show that we close at 3 on the 24th and are closed on the 25th.', 0, stamp(12, '15:20'));
  await msg(t2, 'piets', name, 'Done. The new hours are on the home page and the contact page.', 0, stamp(11, '19:48'));

  // 2. A client who is 9 days late: reminded on day 3 and day 7, pauses on day 14
  const sam = await user('client', 'Sam', 'Rivera', 'Example Auto Repair', '+16315550103', 'sam@example.com', 'Riverhead', { status: 'past_due', reminder_day: 7, age: 90 });
  await device(sam, 'Shop', 'recorder', 'invid', 'Shop cameras', '8-channel recorder', 'EXAMPLE0000001203', 6, 'ok', '', 14.2);
  const inv3 = await invoice(sam, 'Example: managed services, one month', [{ what: 'Example monthly managed services', cents: 12345 }], 9, '14:47');

  // 3. A client who is 21 days late: reminded on day 3, 7 and 12, paused on day 14
  const pat = await user('client', 'Pat', 'Kim', 'Example Corner Market', '+16315550104', 'pat@example.com', 'Patchogue', { status: 'paused', paused_at: stamp(7, '13:02'), pause_reason: 'non-payment', reminder_day: 12, age: 120 });
  await device(pat, 'Market', 'recorder', 'ens', 'Market cameras', '8-channel recorder', 'EXAMPLE0000007755', 6, 'ok', '', 20.5);
  await site(pat, 'Example Corner Market website', 'example.org', 'live', 'Managed website');
  const inv4 = await invoice(pat, 'Example: managed website, one month', [{ what: 'Example monthly managed website', cents: 12345 }], 21, '16:09');

  // what happened, oldest first, with the message that went out each time
  const sent = (u, phone, subject, body, kind, d) => db.run("INSERT INTO outbox (user_id, channel, dest, subject, body, kind, sent, error, created_at) VALUES (?, 'sms', ?, ?, ?, ?, 0, '', ?)", [u, phone, subject, body, kind, d]);
  const remind = (cents, late, left) => `${name}: friendly reminder, ${usd(cents)} is ${late} days past due. Pay here: ${base}/hub/billing Your account pauses in ${left} days if it stays unpaid. Questions? Call ${tel}.`;
  const bill = (id, cents) => `${name}: invoice INV-${1000 + id} for ${usd(cents)} is ready. Pay here: ${base}/hub/billing/${id}`;
  const story = [
    [inv1.sentAt, demo, 'invoice sent', `INV-${1000 + inv1.id}`, ['+16315550100', `Invoice INV-${1000 + inv1.id}`, bill(inv1.id, inv1.total), 'invoice']],
    [stamp(30, '18:22'), demo, 'payment received', `INV-${1000 + inv1.id}`, null],
    [inv4.sentAt, pat, 'invoice sent', `INV-${1000 + inv4.id}`, ['+16315550104', `Invoice INV-${1000 + inv4.id}`, bill(inv4.id, inv4.total), 'invoice']],
    [stamp(18, '13:02'), pat, 'payment reminder', 'day 3', ['+16315550104', 'Payment reminder', remind(inv4.total, 3, 11), 'reminder']],
    [stamp(14, '13:02'), pat, 'payment reminder', 'day 7', ['+16315550104', 'Payment reminder', remind(inv4.total, 7, 7), 'reminder']],
    [inv3.sentAt, sam, 'invoice sent', `INV-${1000 + inv3.id}`, ['+16315550103', `Invoice INV-${1000 + inv3.id}`, bill(inv3.id, inv3.total), 'invoice']],
    [stamp(9, '13:02'), pat, 'payment reminder', 'day 12', ['+16315550104', 'Payment reminder', remind(inv4.total, 12, 2), 'reminder']],
    [stamp(7, '13:02'), pat, 'account paused', 'non-payment', ['+16315550104', 'Your account is paused', `${name}: your account is paused for non-payment. Pay here and everything turns back on as soon as your payment is in: ${base}/hub/billing Questions? Call ${tel}.`, 'paused']],
    [stamp(6, '13:03'), sam, 'payment reminder', 'day 3', ['+16315550103', 'Payment reminder', remind(inv3.total, 3, 11), 'reminder']],
    [stamp(2, '14:12'), demo, 'ticket opened', `TKT-${1000 + t1}`, ['+16315550001', `${name} hub`, `Ticket TKT-${1000 + t1} from Demo Customer (631-555-0100): Cameras - Camera 3 is black. ${base}/hub/office/tickets/${t1}`, 'office', owner]],
    [stamp(2, '16:38'), demo, null, '', ['+16315550100', `Ticket TKT-${1000 + t1}`, `${name}: new reply on ticket TKT-${1000 + t1}. Read it: ${base}/hub/help/${t1}`, 'ticket']],
    [stamp(1, '13:05'), demo, 'wrote on ticket', `TKT-${1000 + t1}`, null],
    [stamp(2, '13:03'), sam, 'payment reminder', 'day 7', ['+16315550103', 'Payment reminder', remind(inv3.total, 7, 7), 'reminder']],
    [inv2.sentAt, demo, 'invoice sent', `INV-${1000 + inv2.id}`, ['+16315550100', `Invoice INV-${1000 + inv2.id}`, bill(inv2.id, inv2.total), 'invoice']]
  ];
  for (const [d, uid, what, detail, out] of story) {
    if (what) await db.run('INSERT INTO log (actor_id, user_id, what, detail, created_at) VALUES (?, ?, ?, ?, ?)', [uid, uid, what, detail, d]);
    if (out) await sent(out[4] || uid, out[0], out[1], out[2], out[3], d);
  }
  // Demo review: the example client has a demo open for a day, a few notes in, and a fixed page waiting for the owner's call.
  const hoursAhead = (h) => new Date(Date.now() + h * 3600000).toISOString();
  const d1 = (await db.run('INSERT INTO demos (user_id, title, html, next_html, next_note, next_at, open_until, sent_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [demo, 'Example Deli Website (Demo)', examplePage(false), examplePage(true), 'Headline now says what the deli is known for. Hours added under the menu. Order button is easier to see.', ago(0.05), hoursAhead(21), ago(0.1), ago(1), now()])).id;
  const note = (kind, what, sel, excerpt, body, state, x = 0, y = 0) => db.run('INSERT INTO demo_notes (demo_id, version, kind, what, spot, excerpt, body, state, created_at) VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?)',
    [d1, kind, what, sel ? JSON.stringify({ sel, x, y, tag: 'h1' }) : '', excerpt, body, state, ago(0.12)]);
  await note('spot', 'Text', '#hero-title', 'Fresh Food, Made Daily', 'Please say we are known for our hot heroes and catering. This line could be any deli.', 'approved', 300, 120);
  await note('spot', 'Color Or Background', '#order', 'Order For Pickup', 'This button is hard to see on my phone. Can it be brighter?', 'approved', 500, 260);
  await note('add', '', '', '', 'Add our catering menu as its own page.', 'new');
  await note('missing', '', '', '', 'Our hours are missing. We are open 6 AM to 4 PM, closed Sunday.', 'approved');
  await note('change', '', '', '', 'Put the phone number at the very top.', 'new');
  await db.run('INSERT INTO log (actor_id, user_id, what, detail, created_at) VALUES (?, ?, ?, ?, ?)', [demo, demo, 'demo notes sent', 'Example Deli Website (Demo): 5', ago(0.1)]);
  // a partner trade the owner sends clients to (example only)
  await db.run('INSERT INTO partners (name, trade, line, url, phone, deal, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)', ['Example Electric', 'Electrician', 'Panels, generators and EV chargers (example)', 'https://example.com/electric', '631-555-0400', 'Example deal: 10% of the job', ago(20), ago(20)]);
  return true;
}

/** A small made-up page for the example client, so the review screens have something to show. after = the fixed version. */
function examplePage(after) {
  const head = after ? 'Hot Heroes And Catering, Made Fresh Every Morning' : 'Fresh Food, Made Daily';
  const btn = after ? 'background:#ffd23f;color:#1a1300;box-shadow:0 6px 22px rgba(255,210,63,.45)' : 'background:#7a8aa0;color:#fff';
  const hours = after ? '<section id="hours" style="padding:34px 20px;text-align:center;background:#fff7e6"><h2 style="margin:0 0 6px;font-size:26px">Hours</h2><p style="margin:0;font-size:18px">Monday to Saturday, 6 AM to 4 PM. Closed Sunday.</p></section>' : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Example Deli (demo)</title>
<style>body{margin:0;font:17px/1.5 system-ui,-apple-system,Segoe UI,sans-serif;color:#1d2330;background:#fffdf8}h1,h2,h3{font-family:Georgia,serif;line-height:1.15}a{color:inherit}
.bar{display:flex;justify-content:space-between;align-items:center;padding:14px 20px;background:#1f3a2e;color:#fff}.bar b{font:700 20px Georgia,serif}
.hero{padding:64px 20px 56px;text-align:center;background:linear-gradient(160deg,#1f3a2e,#2f6b4f);color:#fff}.hero h1{margin:0 auto 12px;max-width:16ch;font-size:clamp(32px,6vw,58px)}.hero p{margin:0 auto 22px;max-width:46ch;opacity:.9}
.btn{display:inline-block;padding:14px 26px;border-radius:999px;font-weight:700;text-decoration:none}
.menu{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:16px;padding:40px 20px;max-width:980px;margin:0 auto}.card{padding:22px;border-radius:16px;background:#fff;box-shadow:0 8px 26px rgba(20,40,30,.1);text-align:center}.card h3{margin:0 0 6px;font-size:21px}.card p{margin:0;color:#56606f}
footer{padding:26px 20px;text-align:center;background:#16261e;color:#cfe3d7;font-size:15px}</style></head><body>
<div class="bar"><b>Example Deli</b><span id="top-phone">${after ? '631-555-0100' : 'Smithtown, NY'}</span></div>
<section class="hero"><h1 id="hero-title">${head}</h1><p id="hero-sub">Breakfast, heroes, salads and catering for the office. A made-up deli, here to show how a demo review works.</p><a class="btn" id="order" href="#menu" style="${btn}">Order For Pickup</a></section>
<section class="menu" id="menu"><div class="card"><h3>Breakfast</h3><p>Egg sandwiches, bagels and hot coffee from 6 AM.</p></div><div class="card"><h3>Hot Heroes</h3><p>Chicken cutlet, meatball and eggplant, made to order.</p></div><div class="card"><h3>Catering</h3><p>Trays for the office, the team or the family.</p></div></section>
${hours}<footer>Example Deli &middot; Smithtown, NY &middot; 631-555-0100<br><small>Example page. Not a real business.</small></footer></body></html>`;
}
