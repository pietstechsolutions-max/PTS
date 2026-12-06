// Example people, devices, bills and tickets for practice mode and for the tests. Never runs on the live hub.
import { now } from './core.js';
const ago = (days) => new Date(Date.now() - days * 86400000).toISOString();
const dayAgo = (days) => ago(days).slice(0, 10);

export async function seedPractice(db) {
  if ((await db.get('SELECT COUNT(*) AS n FROM users')).n > 0) return false;
  const user = async (role, first, last, company, phone, email, town, extra = {}) => (await db.run(
    'INSERT INTO users (role, first_name, last_name, company, phone, email, town, status, paused_at, pause_reason, reminder_day, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [role, first, last, company, phone, email, town, extra.status || 'active', extra.paused_at || null, extra.pause_reason || '', extra.reminder_day || 0, ago(extra.age || 60), now()])).id;
  const device = (uid, site, kind, maker, label, model, serial, cameras, status = 'ok', note = '', checked = 2) => db.run(
    'INSERT INTO devices (user_id, site, kind, maker, label, model, serial, cameras, status, status_note, checked_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [uid, site, kind, maker, label, model, serial, cameras, status, note, ago(checked), ago(40), now()]);
  const site = (uid, name, domain, status, plan) => db.run('INSERT INTO websites (user_id, name, domain, status, plan, owner, launched_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [uid, name, domain, status, plan, 'client', status === 'live' ? ago(25) : null, ago(35), now()]);
  const invoice = async (uid, title, items, dueInDays, sentAgo, paid = null) => {
    const total = items.reduce((s, x) => s + x.cents, 0);
    const id = (await db.run("INSERT INTO invoices (user_id, title, items, total_cents, status, due_date, sent_at, pay_ref, created_at, updated_at) VALUES (?, ?, ?, ?, 'open', ?, ?, ?, ?, ?)", [uid, title, JSON.stringify(items), total, dayAgo(-dueInDays), ago(sentAgo), 'practice-ref-' + uid + '-' + Math.abs(dueInDays) + '-' + total, ago(sentAgo), now()])).id;
    if (paid) await db.run('INSERT INTO payments (invoice_id, user_id, amount_cents, method, reference, created_at) VALUES (?, ?, ?, ?, ?, ?)', [id, uid, total, paid, 'example', ago(sentAgo - 1)]);
    return id;
  };

  await user('owner', 'Piets', 'Office', 'Piets Technology Solutions', '+16315550001', 'office@example.com', '');
  await user('tech', 'Field', 'Tech', '', '+16315550002', 'tech@example.com', '');

  const demo = await user('client', 'Demo', 'Customer', 'Example Deli', '+16315550100', 'demo@example.com', 'Smithtown');
  await device(demo, 'Main Street shop', 'recorder', 'invid', 'Shop cameras', '16-channel recorder', 'EXAMPLE0000004417', 8);
  await device(demo, 'Main Street shop', 'network', 'other', 'Shop Wi-Fi and network', '', '', 0);
  await device(demo, 'Main Street shop', 'door', 'other', 'Back door keypad', '', '', 0, 'ok', '', 9);
  const homeCams = (await device(demo, 'Home', 'recorder', 'ens', 'Home cameras', '8-channel recorder', 'EXAMPLE0000008820', 4, 'look', 'Camera 3 went offline. Visit booked.', 1)).id;
  await device(demo, 'Home', 'piet_box', 'other', 'Living room Piet Box', '', '', 0, 'ok', '', 6);
  const deli = (await site(demo, 'Example Deli website', 'example.com', 'live', 'Managed website')).id;
  await invoice(demo, 'Camera system install', [{ what: 'Example install, 4 cameras', cents: 180000 }, { what: 'Example cable runs', cents: 41300 }], -30, 32, 'Check');
  await invoice(demo, 'Service call', [{ what: 'Example service call: camera 3 offline', cents: 12500 }, { what: 'Example cable repair', cents: 9500 }], 10, 3);
  const t1 = (await db.run("INSERT INTO tickets (user_id, device_id, about, urgent, subject, status, owner_name, created_at, updated_at) VALUES (?, ?, 'Cameras', 0, 'Camera 3 is black', 'working', 'Field Tech', ?, ?)", [demo, homeCams, ago(5), ago(1)])).id;
  const msg = (tid, who, name, body, priv, d) => db.run('INSERT INTO ticket_msgs (ticket_id, who, name, body, private, created_at) VALUES (?, ?, ?, ?, ?, ?)', [tid, who, name, body, priv, ago(d)]);
  await msg(t1, 'client', 'Demo Customer', 'Camera 3 by the garage went black last night. The other three are fine.', 0, 5);
  await msg(t1, 'piets', 'Piets Technology Solutions', 'Thanks for telling us. We looked from here: the recorder is fine, so it is most likely the cable to that one camera. A tech will stop by tomorrow between 10 and 12.', 0, 4.9);
  await msg(t1, 'piets', 'Piets Technology Solutions', 'Bring a spare cable end and the tester.', 1, 4.9);
  await msg(t1, 'client', 'Demo Customer', 'Tomorrow works. Thank you!', 0, 4);
  const t2 = (await db.run("INSERT INTO tickets (user_id, website_id, about, urgent, subject, status, created_at, updated_at, closed_at) VALUES (?, ?, 'Website', 0, 'Change our holiday hours', 'solved', ?, ?, ?)", [demo, deli, ago(12), ago(11), ago(11)])).id;
  await msg(t2, 'client', 'Demo Customer', 'Please show that we close at 3 on the 24th and are closed on the 25th.', 0, 12);
  await msg(t2, 'piets', 'Piets Technology Solutions', 'Done. The new hours are on the home page and the contact page.', 0, 11);

  const sam = await user('client', 'Sam', 'Rivera', 'Example Auto Repair', '+16315550103', 'sam@example.com', 'Riverhead', { status: 'past_due', reminder_day: 7, age: 90 });
  await device(sam, 'Shop', 'recorder', 'invid', 'Shop cameras', '8-channel recorder', 'EXAMPLE0000001203', 6, 'ok', '', 14);
  await invoice(sam, 'Managed services - example month', [{ what: 'Example monthly managed services', cents: 9900 }], -9, 9);

  const pat = await user('client', 'Pat', 'Kim', 'Example Corner Market', '+16315550104', 'pat@example.com', 'Patchogue', { status: 'paused', paused_at: ago(7), pause_reason: 'non-payment', reminder_day: 12, age: 120 });
  await device(pat, 'Market', 'recorder', 'ens', 'Market cameras', '8-channel recorder', 'EXAMPLE0000007755', 6, 'ok', '', 20);
  await site(pat, 'Example Corner Market website', 'example.org', 'live', 'Managed website');
  await invoice(pat, 'Managed website - example month', [{ what: 'Example monthly managed website', cents: 9900 }], -21, 21);

  for (const [uid, what, d] of [[demo, 'signed in', 0.2], [demo, 'ticket opened', 5], [sam, 'payment reminder', 2], [pat, 'account paused', 7], [demo, 'payment received', 31]]) {
    await db.run('INSERT INTO log (actor_id, user_id, what, detail, created_at) VALUES (?, ?, ?, ?, ?)', [uid, uid, what, '', ago(d)]);
  }
  return true;
}
