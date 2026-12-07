// Tests for the fresh Piets Client Hub. Runs the real API on a random port in practice mode (example data, nothing sent or charged).
//   node --test hub/test/
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

delete process.env.HUB_DB_URL;
process.env.HUB_BASE_URL = 'http://hub.test';
const { createServer } = await import('../dev-server.js');
const { openDb, closeDb } = await import('../db.js');
const H = await import('../core.js');

let server; let base; let db;
before(async () => {
  server = createServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
  db = await openDb();
  await fetch(base + '/api/hub/health'); // boots the hub and loads the example data
});
after(async () => { await new Promise((r) => server.close(r)); await closeDb(); });

function person() {
  let cookie = '';
  const call = async (method, path, body, headers = {}) => {
    const h = { ...headers }; if (cookie) h.cookie = cookie;
    if (method !== 'GET') { h['content-type'] = 'application/json'; if (!('x-hub' in headers)) h['x-hub'] = '1'; }
    for (const k of Object.keys(h)) if (h[k] === null) delete h[k];
    const r = await fetch(base + '/api/hub' + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    const sc = r.headers.getSetCookie?.()[0]; if (sc) cookie = sc.split(';')[0];
    let j = null; try { j = await r.json(); } catch { /* not json */ }
    return { status: r.status, j };
  };
  return { get: (p) => call('GET', p), post: (p, b = {}, h) => call('POST', p, b, h), signIn: async (id) => { const s = await call('POST', '/auth/start', { identifier: id }); assert.ok(s.j.practice_code, 'practice mode shows the code'); const v = await call('POST', '/auth/verify', { identifier: id, code: s.j.practice_code }); assert.equal(v.status, 200); return v.j; } };
}
const daysAgo = (n) => H.day(new Date(Date.now() - n * 86400000)); // the business's own calendar day

test('health and public facts; the hub starts in practice mode with example people', async () => {
  const r = await (await fetch(base + '/api/hub/health')).json();
  assert.deepEqual({ ok: r.ok, practice: r.practice, database: r.database, cards: r.cards, texts: r.texts, email: r.email }, { ok: true, practice: true, database: 'local', cards: false, texts: false, email: false });
  const p = await person().get('/public');
  assert.equal(p.j.phone, '631-871-5957');
  assert.equal(p.j.signup_open, true);
});

test('sign-in: a code, no password; wrong codes lock it; strangers learn nothing; forged requests are refused', async () => {
  const a = person();
  assert.equal((await a.get('/me')).status, 401);
  // unknown number: same friendly answer, no code made
  const ghost = await a.post('/auth/start', { identifier: '631-555-0999' });
  assert.equal(ghost.status, 200); assert.equal(ghost.j.practice_code, undefined);
  assert.equal((await a.post('/auth/start', { identifier: 'not a phone' })).status, 400);
  // five wrong tries kill the code
  let s = await a.post('/auth/start', { identifier: '631-555-0100' });
  const code = s.j.practice_code; const wrong = code === '111111' ? '222222' : '111111';
  for (let i = 0; i < 5; i++) assert.equal((await a.post('/auth/verify', { identifier: '631-555-0100', code: wrong })).status, 401);
  assert.equal((await a.post('/auth/verify', { identifier: '631-555-0100', code })).status, 401, 'right code is dead after five wrong ones');
  // a fresh code works, by phone or by email
  const me = await a.signIn('demo@example.com');
  assert.equal(me.office, false);
  const who = await a.get('/me');
  assert.equal(who.j.user.name, 'Demo Customer'); assert.equal(who.j.account.paused, false);
  // the code itself is never kept on file
  const kept = await db.all("SELECT body FROM outbox WHERE kind = 'code'");
  assert.ok(kept.length >= 2); for (const k of kept) assert.doesNotMatch(k.body, /\d{6}/);
  assert.equal((await db.all('SELECT code_hash FROM login_codes')).every((r) => /^[0-9a-f]{64}$/.test(r.code_hash)), true);
  // writes need our own header and our own address
  assert.equal((await a.post('/account', { first_name: 'X' }, { 'x-hub': null })).status, 403);
  assert.equal((await a.post('/account', { first_name: 'X' }, { origin: 'https://evil.example' })).status, 403);
  // sign out really ends it
  await a.post('/auth/signout');
  assert.equal((await a.get('/me')).status, 401);
});

test('sign-up: a new person makes an account, the office is told, robots and bad input are turned away', async () => {
  const a = person();
  assert.equal((await a.post('/auth/signup', { first_name: 'Nina', agree: true })).status, 400);
  assert.equal((await a.post('/auth/signup', { first_name: 'Nina', phone: '631-555-0211' })).status, 400, 'must agree to get codes');
  const bot = await a.post('/auth/signup', { first_name: 'Bot', phone: '631-555-0666', agree: true, website: 'http://spam.example' });
  assert.equal(bot.status, 200); assert.equal(await db.get("SELECT id FROM users WHERE phone = '+16315550666'"), null);
  const before = (await db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'office'")).n;
  const r = await a.post('/auth/signup', { first_name: 'Nina', last_name: 'Park', company: 'Example Bakery', phone: '631-555-0211', email: 'nina@example.com', town: 'Sayville', need: 'Website', agree: true });
  assert.equal(r.status, 200); assert.ok(r.j.practice_code);
  const u = await db.get("SELECT * FROM users WHERE phone = '+16315550211'");
  assert.deepEqual([u.role, u.company, u.email, u.need, u.status], ['client', 'Example Bakery', 'nina@example.com', 'Website', 'active']);
  assert.equal((await db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'office'")).n, before + 1, 'office gets one notice');
  assert.equal((await a.post('/auth/verify', { identifier: '631-555-0211', code: r.j.practice_code })).status, 200);
  const home = await a.get('/home');
  assert.deepEqual([home.j.devices.length, home.j.websites.length, home.j.invoices.length, home.j.tickets.length], [0, 0, 0, 0]);
  await person().post('/auth/signup', { first_name: 'Nina', phone: '6315550211', agree: true });
  assert.equal((await db.get("SELECT COUNT(*) AS n FROM users WHERE phone = '+16315550211'")).n, 1, 'same number never makes a second account');
});

test('cameras: both makers, own sign-in, masked serials, live view only where a streamer is set, no password stored anywhere', async () => {
  const a = person(); await a.signIn('631-555-0100');
  const d = (await a.get('/devices')).j.devices;
  const shop = d.find((x) => x.label === 'Shop cameras'); const home = d.find((x) => x.label === 'Home cameras');
  assert.deepEqual([shop.maker, shop.app, shop.web, shop.serial_end, shop.cameras, shop.live], ['InVid Tech Paramont', 'Paramont CMS', 'https://www.autonat.com/', '4417', 8, false]);
  assert.deepEqual([home.maker, home.app, home.web, home.status_name], ['ENS Titanium', 'ENS Ti', '', 'Needs a look']);
  assert.doesNotMatch(JSON.stringify(d), /EXAMPLE0000004417|notes_private|Paramount/);
  // the office adds a streamer address: the client now gets live view inside the hub
  const office = person(); await office.signIn('office@example.com');
  const full = (await office.get('/office/clients/' + (await db.get("SELECT id FROM users WHERE email = 'demo@example.com'")).id)).j.devices.find((x) => x.label === 'Shop cameras');
  assert.equal(full.serial, 'EXAMPLE0000004417', 'the office sees the full serial');
  assert.deepEqual(home.bad, [3], 'the client sees which camera has the problem');
  await office.post('/office/devices/' + full.id, { ...full, status: 'look', bad_cams: '5, 2, 99, x, 2' });
  assert.deepEqual((await a.get('/devices')).j.devices.find((x) => x.label === 'Shop cameras').bad, [2, 5]);
  await office.post('/office/devices/' + full.id, { ...full, live_url: 'https://stream.example.com/shop', status: 'ok' });
  assert.deepEqual((await a.get('/devices')).j.devices.find((x) => x.label === 'Shop cameras').bad, [], 'a working device lists no problem cameras');
  const again = (await a.get('/devices')).j.devices.find((x) => x.label === 'Shop cameras');
  assert.deepEqual([again.live, again.live_url], [true, 'https://stream.example.com/shop']);
  await office.post('/office/devices/' + full.id, { ...full, live_url: 'javascript:alert(1)' });
  assert.equal((await a.get('/devices')).j.devices.find((x) => x.label === 'Shop cameras').live, false, 'unsafe address is dropped');
  // no table has a column that could hold a camera password
  const cols = (await db.all("SELECT name FROM pragma_table_info('devices')")).map((r) => r.name).join(',');
  assert.doesNotMatch(cols, /pass|secret|credential/i);
  // another client sees only their own
  const sam = person(); await sam.signIn('631-555-0103');
  assert.deepEqual((await sam.get('/devices')).j.devices.map((x) => x.site), ['Shop']);
});

test('tickets: client opens, office is told, office replies, client is told, private notes stay private, others are locked out, floods are capped', async () => {
  const a = person(); await a.signIn('631-555-0100');
  const office = person(); await office.signIn('office@example.com');
  assert.equal((await a.post('/tickets', { about: 'Cameras', subject: '', body: '' })).status, 400);
  const dev = (await a.get('/devices')).j.devices.find((x) => x.label === 'Shop cameras');
  const foreign = await db.get("SELECT id FROM devices WHERE user_id = (SELECT id FROM users WHERE email = 'sam@example.com')");
  const n0 = (await db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'office'")).n;
  const made = await a.post('/tickets', { about: 'Cameras', subject: 'Front door camera is blurry', body: 'It got blurry after the storm.', device_id: dev.id, urgent: true });
  assert.equal(made.status, 200);
  const note = await db.get("SELECT body FROM outbox WHERE kind = 'office' ORDER BY id DESC LIMIT 1");
  assert.equal((await db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'office'")).n, n0 + 1); assert.match(note.body, /URGENT/); assert.match(note.body, /TKT-\d{4}/);
  const sneaky = await a.post('/tickets', { about: 'Cameras', subject: 'Sneaky', body: 'x', device_id: foreign.id });
  assert.equal((await db.get('SELECT device_id FROM tickets WHERE id = ?', [sneaky.j.id])).device_id, null, 'cannot attach someone else\'s device');
  // office queue: urgent first
  const q = (await office.get('/office/tickets')).j.tickets;
  assert.equal(q[0].subject, 'Front door camera is blurry'); assert.equal(q[0].client, 'Demo Customer');
  await office.post(`/office/tickets/${made.j.id}/reply`, { body: 'Check the cable behind the recorder first.', private: true });
  const told0 = (await db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'ticket'")).n;
  await office.post(`/office/tickets/${made.j.id}/reply`, { body: 'We cleaned the lens cover from here. Please look again.', status: 'waiting', owner_name: 'Field Tech' });
  assert.equal((await db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'ticket'")).n, told0 + 1, 'client told once; the private note sent nothing');
  const seen = (await a.get('/tickets/' + made.j.id)).j.ticket;
  assert.equal(seen.status, 'waiting'); assert.equal(seen.messages.length, 2); assert.doesNotMatch(JSON.stringify(seen), /Check the cable/);
  assert.equal((await office.get('/office/tickets/' + made.j.id)).j.ticket.messages.length, 3);
  await a.post(`/tickets/${made.j.id}/reply`, { body: 'Looks sharp now.' });
  assert.equal((await a.get('/tickets/' + made.j.id)).j.ticket.status, 'open');
  await a.post(`/tickets/${made.j.id}/reply`, { solved: true });
  const done = (await a.get('/tickets/' + made.j.id)).j.ticket; assert.equal(done.status, 'solved'); assert.ok(done.closed_at);
  const sam = person(); await sam.signIn('631-555-0103');
  assert.equal((await sam.get('/tickets/' + made.j.id)).status, 404);
  assert.equal((await sam.post(`/tickets/${made.j.id}/reply`, { body: 'not mine' })).status, 404);
  for (let i = 0; i < 10; i++) assert.equal((await sam.post('/tickets', { about: 'Other', subject: 'Flood ' + i, body: 'x' })).status, 200);
  assert.equal((await sam.post('/tickets', { about: 'Other', subject: 'Flood 11', body: 'x' })).status, 429);
});

test('late payments: reminders once per step, pause on the set day, paused client can still pay and get help, paying turns it back on at once', async () => {
  const office = person(); await office.signIn('office@example.com');
  const made = await office.post('/office/clients', { first_name: 'Lee', last_name: 'Brooks', phone: '631-555-0222', email: 'lee@example.com' });
  const id = made.j.id;
  assert.equal((await office.post('/office/clients', { first_name: 'Dup', phone: '631-555-0222' })).status, 400);
  await office.post(`/office/clients/${id}/devices`, { label: 'Office cameras', site: 'Office', kind: 'recorder', maker: 'invid', cameras: 4, status: 'ok' });
  await office.post(`/office/clients/${id}/websites`, { name: 'Lee site', domain: 'https://lee.example/', status: 'live', owner: 'client' });
  assert.equal((await office.post(`/office/clients/${id}/invoices`, { title: 'Nothing', items: [] })).status, 400);
  const inv = await office.post(`/office/clients/${id}/invoices`, { title: 'Monthly managed services', items: [{ what: 'Managed services', amount: 99 }], send: true });
  const invId = inv.j.id;
  const age = async (n) => { await db.run('UPDATE invoices SET due_date = ? WHERE id = ?', [daysAgo(n), invId]); return (await (await fetch(base + '/api/hub/cron/billing')).json()); };
  const reminders = async () => (await db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'reminder' AND user_id = ?", [id])).n;
  const status = async () => (await db.get('SELECT status FROM users WHERE id = ?', [id])).status;
  const lee = person(); await lee.signIn('631-555-0222');

  await age(0); assert.equal(await status(), 'active'); assert.equal(await reminders(), 0);
  await age(2); assert.equal(await status(), 'past_due'); assert.equal(await reminders(), 0, 'no reminder before day 3');
  await age(3); assert.equal(await reminders(), 1);
  await age(3); await age(4); assert.equal(await reminders(), 1, 'same step never sent twice');
  await age(8); assert.equal(await reminders(), 2);
  await age(13); assert.equal(await reminders(), 3); assert.equal(await status(), 'past_due');
  let home = (await lee.get('/home')).j;
  assert.deepEqual([home.account.late_days, home.account.days_left, home.account.paused, home.devices[0].web], [13, 1, false, 'https://www.autonat.com/']);
  // extra time holds the shut-off back
  await office.post(`/office/clients/${id}/hold`, { days: 7 });
  assert.equal((await age(15)).paused, 0); assert.equal(await status(), 'past_due');
  await office.post(`/office/clients/${id}/hold`, { days: 0 });
  const r = await age(15); assert.equal(r.paused, 1); assert.equal(await status(), 'paused');
  assert.equal((await age(16)).paused, 0, 'never paused twice');
  assert.equal((await db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'paused' AND user_id = ?", [id])).n, 1, 'client is told');
  // paused: cameras and website are locked, billing and help stay open
  const locked = (await lee.get('/devices')).j;
  assert.deepEqual([locked.locked, locked.devices[0].web, locked.devices[0].live], [true, '', false]);
  assert.equal((await lee.get('/websites')).j.websites[0].status, 'paused');
  assert.equal((await lee.get('/invoices')).status, 200);
  assert.equal((await lee.post('/tickets', { about: 'Billing', subject: 'Can I pay Friday?', body: 'Short this week.' })).status, 200);
  const board = (await office.get('/office/billing')).j;
  assert.equal(board.rows[0].name === 'Lee Brooks' || board.rows.some((x) => x.name === 'Lee Brooks' && x.account.paused), true);
  assert.deepEqual(board.rules, { pauseDay: 14, reminders: [3, 7, 12] });
  // pay by card (practice checkout): back on at once
  // dual pricing: one bill, three full prices. Cash price, bank transfer +2%, card +4% (any card). Discounts are counted off the card price.
  const bill = (await lee.get('/invoices/' + invId)).j; const ways = bill.ways;
  assert.deepEqual(ways.map((w) => [w.method, w.fee_cents, w.total_cents, w.save_cents, w.online]), [['offline', 0, 9900, 396, false], ['ach', 198, 10098, 198, true], ['card', 396, 10296, 0, true]]);
  assert.deepEqual([bill.invoice.total_cents, bill.invoice.total_card_cents, bill.invoice.left_card_cents, bill.invoice.items.reduce((n, x) => n + x.card_cents, 0)], [9900, 10296, 10296, 10296], 'the bill lists the card price next to the cash price, line by line');
  const odd = H.cardPrices({ items: [{ what: 'a', cents: 333 }, { what: 'b', cents: 333 }, { what: 'c', cents: 334 }], total_cents: 1000, left_cents: 1000 }, '4');
  assert.deepEqual([odd.total_card_cents, odd.items.map((x) => x.card_cents)], [1040, [346, 346, 348]], 'card prices of the lines always add up to the card total');
  const link = (await lee.post(`/invoices/${invId}/pay`, { method: 'card' })).j;
  assert.deepEqual([link.practice, link.method, link.fee_cents, link.total_cents], [true, 'card', 396, 10296]);
  const ref = new URL(link.url).pathname.split('/').pop(); assert.equal(new URL(link.url).searchParams.get('method'), 'card');
  const page = (await person().get('/practice/pay/' + ref + '?method=card')).j;
  assert.deepEqual([page.invoice.left_cents, page.way.total_cents], [9900, 10296]);
  assert.equal((await person().get('/practice/pay/' + ref + '?method=ach')).j.way.total_cents, 10098);
  assert.equal((await person().post('/practice/pay/' + ref, { method: 'card' })).status, 200);
  assert.equal(await status(), 'active', 'paying turns the account back on straight away');
  const after = (await lee.get('/home')).j;
  assert.deepEqual([after.account.paused, after.account.late_days, after.websites[0].status, after.devices[0].web], [false, 0, 'live', 'https://www.autonat.com/']);
  assert.equal((await lee.get('/invoices/' + invId)).j.invoice.state, 'paid');
  await person().post('/practice/pay/' + ref, { method: 'card' });
  assert.equal((await db.get('SELECT COUNT(*) AS n FROM payments WHERE invoice_id = ?', [invId])).n, 1, 'paying twice does not double count');
  assert.deepEqual(await db.get('SELECT amount_cents, fee_cents, method FROM payments WHERE invoice_id = ?', [invId]), { amount_cents: 9900, fee_cents: 396, method: 'Card (practice)' }, 'the bill is paid in full and the price difference is kept apart');
  assert.equal((await lee.get('/invoices/' + invId)).j.invoice.payments[0].fee_cents, 396);
  // a pause for another reason is not undone by the daily check
  await office.post(`/office/clients/${id}/pause`, { reason: 'contract ended' });
  await fetch(base + '/api/hub/cron/billing'); assert.equal(await status(), 'paused');
  await office.post(`/office/clients/${id}/unpause`); assert.equal(await status(), 'active');
  // a payment typed in by the office counts the same way
  const inv2 = (await office.post(`/office/clients/${id}/invoices`, { title: 'Cable repair', items: [{ what: 'Repair', amount: 50 }], send: true })).j.id;
  await db.run('UPDATE invoices SET due_date = ? WHERE id = ?', [daysAgo(20), inv2]); await fetch(base + '/api/hub/cron/billing'); assert.equal(await status(), 'paused');
  await office.post(`/office/invoices/${inv2}/payment`, { amount: 50, method: 'Check', reference: '1042' }); assert.equal(await status(), 'active');
  assert.equal((await db.get('SELECT fee_cents FROM payments WHERE invoice_id = ?', [inv2])).fee_cents, 0, 'a check is the cash price');
  // bank transfer: its own price (+2%); the owner can stop offering it
  const inv3 = (await office.post(`/office/clients/${id}/invoices`, { title: 'Bank test', items: [{ what: 'Visit', amount: 200 }], send: true })).j.id;
  const bank = (await lee.post(`/invoices/${inv3}/pay`, { method: 'ach' })).j;
  assert.deepEqual([bank.method, bank.fee_cents, bank.total_cents], ['ach', 400, 20400]);
  await person().post('/practice/pay/' + new URL(bank.url).pathname.split('/').pop(), { method: 'ach' });
  assert.deepEqual(await db.get('SELECT amount_cents, fee_cents, method FROM payments WHERE invoice_id = ?', [inv3]), { amount_cents: 20000, fee_cents: 400, method: 'Bank transfer (practice)' });
  const inv4 = (await office.post(`/office/clients/${id}/invoices`, { title: 'No bank', items: [{ what: 'Visit', amount: 10 }], send: true })).j.id;
  await office.post('/office/settings', { ach_open: false });
  assert.deepEqual((await lee.get('/invoices/' + inv4)).j.ways.map((w) => w.method), ['offline', 'card']);
  assert.equal((await lee.post(`/invoices/${inv4}/pay`, { method: 'ach' })).status, 400, 'a way that is switched off cannot be used');
  await office.post('/office/settings', { ach_open: true }); await office.post(`/office/invoices/${inv4}/void`);
});

test('monthly plans make one invoice a month; settings hold the rules; roles keep money and settings to the owner', async () => {
  const office = person(); await office.signIn('office@example.com');
  const lee = await db.get("SELECT id FROM users WHERE email = 'lee@example.com'");
  await office.post(`/office/clients/${lee.id}/plans`, { name: 'Managed website', amount: 49, bill_day: 1 });
  const n0 = (await db.get('SELECT COUNT(*) AS n FROM invoices WHERE user_id = ?', [lee.id])).n;
  const r1 = await (await fetch(base + '/api/hub/cron/billing')).json(); const r2 = await (await fetch(base + '/api/hub/cron/billing')).json();
  assert.deepEqual([r1.invoices_made, r2.invoices_made], [1, 0]);
  assert.equal((await db.get('SELECT COUNT(*) AS n FROM invoices WHERE user_id = ?', [lee.id])).n, n0 + 1);
  const s = await office.post('/office/settings', { pause_day: '10', remind_days: '5, 2, x, 30', ens_web: 'ens.example.com/login', card_fee_percent: '99', ach_fee_percent: '-3' });
  assert.deepEqual([s.j.settings.pause_day, s.j.settings.remind_days, s.j.settings.ens_web, s.j.settings.card_fee_percent, s.j.settings.ach_fee_percent], ['10', '2,5,30', 'https://ens.example.com/login', '10', '0']);
  assert.deepEqual(await H.rules(db), { pauseDay: 10, reminders: [2, 5] });
  await office.post('/office/settings', { pause_day: '14', remind_days: '3,7,12', ens_web: '', card_fee_percent: '4', ach_fee_percent: '2' });
  assert.deepEqual(s.j.connected, { cards: false, texts: false, email: false, practice: true });
  // a tech: sees clients, devices and tickets; never money, billing or settings
  const tech = person(); const me = await tech.signIn('tech@example.com'); assert.equal(me.office, true);
  const list = (await tech.get('/office/clients')).j;
  assert.equal(list.money, false); assert.equal(list.clients.every((c) => c.account.owes_cents === 0), true);
  assert.equal((await tech.get('/office/billing')).status, 403); assert.equal((await tech.get('/office/settings')).status, 403);
  assert.equal((await tech.post(`/office/clients/${lee.id}/invoices`, { items: [{ what: 'x', amount: 1 }] })).status, 403);
  assert.equal((await tech.post(`/office/clients/${lee.id}/pause`)).status, 403);
  assert.equal((await tech.get('/office/clients/' + lee.id)).j.invoices.length, 0);
  assert.equal((await tech.post(`/office/clients/${lee.id}/devices`, { label: 'New switch', kind: 'network' })).status, 200);
  // a client can never reach the office
  const a = person(); await a.signIn('631-555-0100');
  for (const p of ['/office/summary', '/office/clients', '/office/tickets', '/office/billing', '/office/settings', '/office/outbox']) assert.equal((await a.get(p)).status, 404, p);
  assert.equal((await a.post(`/office/clients/${lee.id}/pause`)).status, 404);
  // the owner adds a tech; that person can then sign in
  assert.equal((await office.post('/office/team', { first_name: 'Alex', phone: '631-555-0303' })).status, 200);
  assert.equal((await person().signIn('631-555-0303')).office, true);
});

test('the live hub refuses to run half set up, and the daily check needs its secret', async () => {
  assert.deepEqual(H.liveProblems({}), []);
  assert.equal(H.liveProblems({ HUB_DB_URL: 'libsql://x' }).length, 4);
  assert.equal(H.liveProblems({ HUB_DB_URL: 'libsql://x', HUB_DB_TOKEN: 't', HUB_SECRET: 'x'.repeat(40), HUB_OWNER_EMAIL: 'o@example.com' }).length, 1, 'a live hub needs a way to send sign-in codes');
  assert.deepEqual(H.liveProblems({ HUB_DB_URL: 'libsql://x', HUB_DB_TOKEN: 't', HUB_SECRET: 'x'.repeat(40), HUB_OWNER_EMAIL: 'o@example.com', SMTP_USER: 'u', SMTP_PASS: 'p' }), []);
  const { handle } = await import('../api.js');
  const res = await handle({ method: 'GET', path: '/me', query: {}, headers: {}, raw: null, ip: '' }, { HUB_DB_URL: 'libsql://x' });
  assert.equal(res.status, 503);
  const c = H.config({ HUB_DB_URL: 'libsql://x', HUB_DB_TOKEN: 't', HUB_SECRET: 'x'.repeat(40), CRON_SECRET: 'abc', STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_WEBHOOK_SECRET: 'whsec_x' });
  assert.deepEqual([c.practice, !!c.stripe, c.cron], [false, true, 'abc']);
  assert.equal(H.config({}).practice, true);
  assert.equal(H.phoneE164('(631) 555-0100'), '+16315550100'); assert.equal(H.phoneE164('555-0100'), '');
  assert.equal(H.safeUrl('javascript:alert(1)'), ''); assert.equal(H.safeUrl('example.com/x'), 'https://example.com/x');
  // no example hub can show up on the website's host by accident, and practice mode can never sit on a real database
  assert.equal(H.liveProblems({ VERCEL: '1' }).length, 1); assert.deepEqual(H.liveProblems({ VERCEL: '1', HUB_PRACTICE: '1' }), []);
  assert.equal((await handle({ method: 'GET', path: '/public', query: {}, headers: {}, raw: null, ip: '' }, { VERCEL: '1' })).status, 503);
  assert.equal(H.config({ HUB_DB_URL: 'libsql://x', HUB_PRACTICE: '1' }).practice, false);
  // the backup daily check runs once per day, never twice
  const first = await H.dailyOnce(db, H.config({}), '2031-01-05'); const second = await H.dailyOnce(db, H.config({}), '2031-01-05');
  assert.ok(first && typeof first.paused === 'number'); assert.equal(second, null);
  assert.equal((await H.settings(db)).last_check_day, undefined, 'the day marker is not an office setting');
});

test('demo review: 24 hours, point-and-note, send, the owner decides, block shuts it at once, before and after', async () => {
  const owner = person(); await owner.signIn('office@example.com');
  const tech = person(); await tech.signIn('tech@example.com');
  const late = person(); await late.signIn('631-555-0103'); // another client, with no demo
  const nina = (await db.get("SELECT id FROM users WHERE email = 'sam@example.com'")).id;
  const page = '<!doctype html><html><head><title>t</title></head><body><h1 id="t">Old Headline</h1><a href="other.html">x</a></body></html>';

  // the office adds a demo: owner only, one page, not a stray file
  assert.equal((await tech.post(`/office/clients/${nina}/demos`, { title: 'First Look', html: page })).status, 403);
  assert.equal((await owner.post(`/office/clients/${nina}/demos`, { title: 'First Look', html: 'just words' })).status, 400);
  const made = await owner.post(`/office/clients/${nina}/demos`, { title: 'First Look', html: page });
  assert.equal(made.status, 200); const id = made.j.id;

  // not opened yet: the client sees it listed but closed, and cannot add notes
  let mine = await late.get('/demos'); assert.equal(mine.j.demos.length, 1); assert.equal(mine.j.demos[0].state, 'closed');
  assert.equal('has_next' in mine.j.demos[0], false, 'the client never learns about a waiting version');
  let view = await late.get('/demos/' + id); assert.equal(view.j.closed, true); assert.equal(view.j.page, '');
  assert.equal((await late.post(`/demos/${id}/notes`, { kind: 'change', body: 'Make it blue please' })).status, 403);

  // open for 24 hours: the client is told, and the time is about a day away
  const opened = await owner.post(`/office/demos/${id}/open`, { hours: 24 });
  const left = new Date(opened.j.open_until).getTime() - Date.now(); assert.ok(left > 23.9 * 3600000 && left <= 24 * 3600000);
  assert.ok(await db.get("SELECT id FROM outbox WHERE kind = 'demo' AND user_id = ?", [nina]), 'the client got a message with the link');

  // the page rides on a pass, boxed in, with the pointing helper; a bad pass gets nothing
  view = await late.get('/demos/' + id); assert.equal(view.j.closed, false); assert.ok(view.j.page);
  const pg = await fetch(`${base}/api/hub/demo-page?t=${encodeURIComponent(view.j.page)}`);
  const html = await pg.text(); assert.equal(pg.status, 200);
  assert.match(pg.headers.get('content-security-policy'), /^sandbox allow-scripts;/); assert.ok(html.includes('Old Headline') && html.includes('piets-rv'));
  assert.equal((await fetch(`${base}/api/hub/demo-page?t=${encodeURIComponent(view.j.page.replace(/.$/, '0'))}x`)).status, 404);

  // notes: on the page and general; too short is refused; another client cannot see or touch this demo
  assert.equal((await late.post(`/demos/${id}/notes`, { kind: 'spot', what: 'Text', spot: { sel: '#t', x: 100, y: 50, tag: 'h1' }, excerpt: 'Old Headline', body: 'Say what we do best' })).status, 200);
  assert.equal((await late.post(`/demos/${id}/notes`, { kind: 'missing', body: 'Our hours are missing' })).status, 200);
  const extra = await late.post(`/demos/${id}/notes`, { kind: 'add', body: 'Add a map' });
  assert.equal((await late.post(`/demos/${id}/notes`, { kind: 'add', body: 'x' })).status, 400);
  assert.equal((await late.post(`/demos/${id}/notes/${extra.j.id}/remove`)).status, 200);
  const other = person(); await other.signIn('631-555-0100');
  assert.equal((await other.get('/demos/' + id)).status, 404); assert.equal((await other.post(`/demos/${id}/notes`, { kind: 'add', body: 'not mine' })).status, 404);

  // send: the office is told; the notes wait as New for the owner's call
  const before = (await db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'demo'")).n;
  assert.equal((await late.post(`/demos/${id}/send`)).j.count, 2);
  assert.ok((await db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'demo'")).n > before);
  let off = await owner.get('/office/demos/' + id);
  assert.deepEqual(off.j.notes.map((n) => n.state), ['new', 'new']); assert.equal(off.j.notes.length, 2, 'the removed note is not shown');
  assert.ok((await owner.get('/office/demos-waiting')).j.demos.some((d) => d.id === id));
  // once sent, a note is the owner's call: the client cannot take it back; a note added later is a draft until the next Send
  assert.equal((await late.post(`/demos/${id}/notes/${off.j.notes[0].id}/remove`)).status, 404);
  assert.ok(off.j.notes.every((n) => n.sent));
  await new Promise((r) => setTimeout(r, 5));
  const draft = await late.post(`/demos/${id}/notes`, { kind: 'change', body: 'One more thought' });
  const mid = await owner.get('/office/demos/' + id);
  assert.equal(mid.j.notes.find((n) => n.id === draft.j.id).sent, false);
  assert.equal((await owner.get('/office/demos-waiting')).j.demos.find((d) => d.id === id).notes_new, 2, 'a draft does not count as waiting');
  assert.equal((await late.get('/demos/' + id)).j.notes.find((n) => n.id === draft.j.id).status, 'Not Sent Yet');
  assert.equal((await late.post(`/demos/${id}/notes/${draft.j.id}/remove`)).status, 200);

  // the owner decides each note; a tech can look but not decide
  assert.equal((await tech.get('/office/demos/' + id)).status, 200);
  assert.equal((await tech.post(`/office/demo-notes/${off.j.notes[0].id}`, { state: 'approved' })).status, 403);
  assert.equal((await owner.post(`/office/demo-notes/${off.j.notes[0].id}`, { state: 'approved' })).status, 200);
  assert.equal((await owner.post(`/office/demo-notes/${off.j.notes[1].id}`, { state: 'declined' })).status, 200);

  // before and after: the fixed page waits; the client still gets the old page until the owner says so
  const fixed = page.replace('Old Headline', 'New Headline');
  assert.equal((await owner.post(`/office/demos/${id}/next`, { html: fixed, note: 'New headline' })).status, 200);
  off = await owner.get('/office/demos/' + id); assert.ok(off.j.demo.has_next && off.j.next_page);
  assert.ok((await (await fetch(`${base}/api/hub/demo-page?t=${encodeURIComponent(off.j.next_page)}`)).text()).includes('New Headline'));
  view = await late.get('/demos/' + id);
  assert.ok((await (await fetch(`${base}/api/hub/demo-page?t=${encodeURIComponent(view.j.page)}`)).text()).includes('Old Headline'));
  assert.equal((await owner.post(`/office/demos/${id}/decide`, { use: true })).status, 200);
  view = await late.get('/demos/' + id); assert.equal(view.j.demo.version, 2);
  assert.ok((await (await fetch(`${base}/api/hub/demo-page?t=${encodeURIComponent(view.j.page)}`)).text()).includes('New Headline'));
  assert.equal((await db.get('SELECT COUNT(*) AS n FROM demo_old WHERE demo_id = ?', [id])).n, 1, 'the old page is kept, not thrown away');
  assert.equal((await owner.get('/office/demos/' + id)).j.notes[0].state, 'done');

  // block: the pass the client already holds stops working at once, and so does everything else; allow again brings it back
  const pass = view.j.page;
  assert.equal((await owner.post(`/office/demos/${id}/block`, { on: true })).status, 200);
  assert.equal((await fetch(`${base}/api/hub/demo-page?t=${encodeURIComponent(pass)}`)).status, 404);
  view = await late.get('/demos/' + id); assert.equal(view.j.closed, true); assert.equal(view.j.demo.state, 'blocked');
  assert.equal((await late.post(`/demos/${id}/notes`, { kind: 'add', body: 'Let me back in' })).status, 403);
  assert.equal((await owner.post(`/office/demos/${id}/block`, { on: false })).status, 200);
  assert.equal((await late.get('/demos/' + id)).j.closed, false);

  // the 24 hours run out: closed without anyone doing anything
  await db.run('UPDATE demos SET open_until = ? WHERE id = ?', [new Date(Date.now() - 60000).toISOString(), id]);
  view = await late.get('/demos/' + id); assert.equal(view.j.closed, true); assert.equal(view.j.demo.state, 'ended');
  assert.equal((await fetch(`${base}/api/hub/demo-page?t=${encodeURIComponent(pass)}`)).status, 404);
});
