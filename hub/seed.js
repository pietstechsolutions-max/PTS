// Example people, devices, bills, tickets and messages for practice mode and for the tests. Never runs on the live hub.
// The example data tells one consistent story: every bill follows the rule in Settings (due the day it is sent, reminders on
// day 3, 7 and 12, pause on day 14), and every message in the outbox matches something in the history.
import { now, day, money } from './core.js';
const ago = (days) => new Date(Date.now() - days * 86400000).toISOString();
const dayAgo = (days) => day(new Date(Date.now() - days * 86400000));
const usd = (cents) => money(cents); // the same money format the hub uses everywhere
/** A moment during the working day, that many days ago, on the business's own calendar (so dates never slip by one). */
const stamp = (days, hhmm) => new Date(`${dayAgo(days)}T${hhmm}:00Z`).toISOString(); // 13:00 to 22:00 UTC is daytime on Long Island all year

export async function seedPractice(db, c = {}) {
  if ((await db.get('SELECT COUNT(*) AS n FROM users')).n > 0) return false;
  const name = c.name || 'Piets Technology Solutions'; const base = c.base || 'https://pietstechsolutions.com'; const tel = c.phone || '631-871-5957';
  const user = async (role, first, last, company, phone, email, town, extra = {}) => (await db.run(
    'INSERT INTO users (role, first_name, last_name, company, phone, email, town, status, paused_at, pause_reason, reminder_day, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [role, first, last, company, phone, email, town, extra.status || 'active', extra.paused_at || null, extra.pause_reason || '', extra.reminder_day || 0, ago(extra.age || 60), now()])).id;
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
  await device(demo, 'Main Street shop', 'recorder', 'invid', 'Shop cameras', '16-channel recorder', 'EXAMPLE0000004417', 8, 'ok', '', 2.3);
  await device(demo, 'Main Street shop', 'network', 'other', 'Shop Wi-Fi and network', '', '', 0, 'ok', '', 2.3);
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
  return true;
}
