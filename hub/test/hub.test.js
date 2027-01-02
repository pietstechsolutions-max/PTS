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

const PW = 'Practice-2026'; // the example people's practice password (hub/seed.js)
function person() {
  const jar = {};
  const call = async (method, path, body, headers = {}) => {
    const h = { ...headers }; const ck = Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '); if (ck) h.cookie = ck;
    if (method !== 'GET') { h['content-type'] = 'application/json'; if (!('x-hub' in headers)) h['x-hub'] = '1'; }
    for (const k of Object.keys(h)) if (h[k] === null) delete h[k];
    const r = await fetch(base + '/api/hub' + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    for (const sc of r.headers.getSetCookie?.() || []) { const [kv] = sc.split(';'); const i = kv.indexOf('='); const k = kv.slice(0, i); const v = kv.slice(i + 1); if (!v || /Max-Age=0/.test(sc)) delete jar[k]; else jar[k] = v; }
    let j = null; try { j = await r.json(); } catch { /* not json */ }
    return { status: r.status, j };
  };
  const signIn = async (id, { remember = false, password = PW } = {}) => {
    const l = await call('POST', '/auth/login', { identifier: id, password });
    assert.equal(l.status, 200, JSON.stringify(l.j));
    if (!l.j.need_code) return l.j;
    const s = await call('POST', '/auth/code/send', { channel: 'sms' }); assert.ok(s.j.practice_code, 'practice mode shows the code');
    const v = await call('POST', '/auth/code/check', { code: s.j.practice_code, remember }); assert.equal(v.status, 200, JSON.stringify(v.j)); return v.j;
  };
  /** An office invite, the way a client takes it: open the link, get a code, pick a password. */
  const acceptInvite = async (link, password = 'Fresh-Client-Pass-1') => {
    const t = link.split('/').pop(); const s = await call('POST', '/auth/invite', { t, channel: 'sms' }); assert.ok(s.j.practice_code, JSON.stringify(s.j));
    const f = await call('POST', '/auth/reset/finish', { code: s.j.practice_code, password }); assert.equal(f.status, 200, JSON.stringify(f.j)); return f.j;
  };
  return { jar, get: (p) => call('GET', p), post: (p, b = {}, h) => call('POST', p, b, h), signIn, acceptInvite };
}
const daysAgo = (n) => H.day(new Date(Date.now() - n * 86400000)); // the business's own calendar day
// Jan 2 2027: demos shut at the pause. Earlier tests leave the example clients late or paused on purpose, so a demo test first puts its client in good standing.
const goodStanding = (email) => db.run("UPDATE users SET status = 'active', paused_at = NULL, locked_at = NULL, pause_reason = '', hold_until = '2099-12-31' WHERE email = ?", [email]);

test('health and public facts; the hub starts in practice mode with example people', async () => {
  const r = await (await fetch(base + '/api/hub/health')).json();
  assert.deepEqual({ ok: r.ok, practice: r.practice, database: r.database, cards: r.cards, texts: r.texts, email: r.email }, { ok: true, practice: true, database: 'local', cards: false, texts: false, email: false });
  const p = await person().get('/public');
  assert.equal(p.j.phone, '631-871-5957');
  assert.equal(p.j.signup_open, true);
});

test('sign-in, the bank way: password, one code on a new device, remember the device, owner gives a code every time, plain errors', async () => {
  const a = person();
  assert.equal((await a.get('/me')).status, 401);
  assert.equal((await a.post('/auth/login', { identifier: 'not a phone', password: PW })).status, 400);
  // a stranger and a wrong password get the same answer, and every error says what to do next
  const ghost = await a.post('/auth/login', { identifier: '631-555-0999', password: PW });
  const wrong = await a.post('/auth/login', { identifier: '631-555-0100', password: 'Not-The-One-1' });
  assert.deepEqual([ghost.status, wrong.status], [401, 401]); assert.equal(ghost.j.error, wrong.j.error);
  assert.match(wrong.j.error, /First Time or Forgot Password/); assert.match(wrong.j.error, /Stuck\? Call or text 631-871-5957\.$/);
  // right password, new device: one code, their pick of text, call or email, addresses hidden but the end
  const l = await a.post('/auth/login', { identifier: '631-555-0100', password: PW });
  assert.equal(l.j.need_code, true); assert.equal(l.j.pending, undefined, 'the half-done sign-in rides in a cookie, never in the page');
  assert.deepEqual(l.j.ways.map((w) => [w.channel, w.to]), [['sms', '•••-•••-0100'], ['call', '•••-•••-0100'], ['email', 'd•••@example.com']]);
  assert.equal((await a.get('/me')).status, 401, 'not signed in until the code');
  const s1 = await a.post('/auth/code/send', { channel: 'call' }); assert.equal(s1.j.channel, 'call'); assert.ok(s1.j.practice_code);
  const bad = s1.j.practice_code === '111111' ? '222222' : '111111';
  for (let i = 0; i < 5; i++) assert.equal((await a.post('/auth/code/check', { code: bad })).status, 401);
  assert.equal((await a.post('/auth/code/check', { code: s1.j.practice_code })).status, 401, 'right code is dead after five wrong ones');
  const s2 = await a.post('/auth/code/send', { channel: 'sms' });
  const v = await a.post('/auth/code/check', { code: s2.j.practice_code, remember: true });
  assert.equal(v.status, 200); assert.equal(v.j.office, false); assert.ok(a.jar.hub_d, 'Remember This Device leaves a device cookie');
  assert.equal((await a.get('/me')).j.user.name, 'Demo Customer');
  // the same device next time: password only, no code
  const again = person(); again.jar.hub_d = a.jar.hub_d;
  const quick = await again.post('/auth/login', { identifier: 'demo@example.com', password: PW });
  assert.equal(quick.status, 200); assert.equal(quick.j.need_code, undefined); assert.equal((await again.get('/me')).status, 200);
  // a different device asks for a code, and the client hears about the new sign-in
  const before = (await db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'security'")).n;
  const other = person(); await other.signIn('demo@example.com');
  assert.equal((await db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'security'")).n, before + 1, 'a notice about the new device');
  assert.match((await db.get("SELECT body FROM outbox WHERE kind = 'security' ORDER BY id DESC LIMIT 1")).body, /new sign-in to your account on/);
  // the owner's sign-in is the master key: a code every time, even on a remembered device
  const o = person(); await o.signIn('office@example.com', { remember: true });
  const o2 = person(); o2.jar.hub_d = o.jar.hub_d || 'none';
  assert.equal((await o2.post('/auth/login', { identifier: 'office@example.com', password: PW })).j.need_code, true);
  // nothing secret is kept in plain words: not the codes, not the passwords
  for (const k of await db.all("SELECT body FROM outbox WHERE kind = 'code'")) assert.doesNotMatch(k.body, /\d{6}/);
  assert.equal((await db.all('SELECT code_hash FROM login_codes')).every((r) => /^[0-9a-f]{64}$/.test(r.code_hash)), true);
  for (const u of await db.all("SELECT pw_hash FROM users WHERE pw_hash != ''")) { assert.match(u.pw_hash, /^s1\$131072\$8\$1\$/); assert.doesNotMatch(u.pw_hash, /Practice/); }
  // writes need our own header and our own address
  assert.equal((await a.post('/account', { first_name: 'X' }, { 'x-hub': null })).status, 403);
  assert.equal((await a.post('/account', { first_name: 'X' }, { origin: 'https://evil.example' })).status, 403);
  await a.post('/auth/signout');
  assert.equal((await a.get('/me')).status, 401);
});

test('5 wrong passwords lock it for 15 minutes; forgot password unlocks it with one code; strangers learn nothing', async () => {
  const p = person();
  for (let i = 0; i < 4; i++) assert.equal((await p.post('/auth/login', { identifier: 'pat@example.com', password: 'Wrong-Guess-' + i })).status, 401);
  const fifth = await p.post('/auth/login', { identifier: 'pat@example.com', password: 'Wrong-Guess-5' });
  assert.equal(fifth.status, 423); assert.match(fifth.j.error, /locked for 15 more minutes/);
  assert.equal((await p.post('/auth/login', { identifier: 'pat@example.com', password: PW })).status, 423, 'even the right password waits');
  // forgot password: same calm answer for a number nobody has
  const ghost = await person().post('/auth/reset/start', { identifier: '631-555-0999', channel: 'sms' });
  assert.equal(ghost.status, 200); assert.equal(ghost.j.practice_code, undefined); assert.equal(ghost.j.sent_to, '•••-•••-0999');
  const r = await p.post('/auth/reset/start', { identifier: '631-555-0104', channel: 'sms' });
  assert.equal(r.j.sent_to, '•••-•••-0104'); assert.ok(r.j.practice_code);
  assert.equal((await p.post('/auth/reset/finish', { code: r.j.practice_code, password: 'short' })).status, 400, '8 or more characters');
  assert.equal((await p.post('/auth/reset/finish', { code: r.j.practice_code, password: 'password123' })).status, 400, 'too easy');
  const done = await p.post('/auth/reset/finish', { code: r.j.practice_code, password: 'Corner-Market-77', remember: true });
  assert.equal(done.status, 200); assert.equal((await p.get('/me')).j.user.first_name, 'Pat');
  assert.equal((await person().post('/auth/login', { identifier: 'pat@example.com', password: PW })).status, 401, 'old password is gone');
  assert.equal((await db.get("SELECT locked_until FROM users WHERE email = 'pat@example.com'")).locked_until, null);
  assert.match((await db.get("SELECT body FROM outbox WHERE kind = 'security' ORDER BY id DESC LIMIT 1")).body, /password was just changed/);
  // put the example password back for the rest of the tests
  const back = await p.post('/auth/reset/start', { identifier: 'pat@example.com', channel: 'email' });
  assert.equal(back.j.sent_to, 'p•••@example.com');
  assert.equal((await p.post('/auth/reset/finish', { code: back.j.practice_code, password: PW })).status, 200);
});

test('sign-up and invites: a new client is in within one form and one code; an office invite is one link, one code, one password', async () => {
  const a = person();
  assert.equal((await a.post('/auth/signup', { first_name: 'Nina', phone: '631-555-0211', agree: true })).status, 400, 'needs a password');
  assert.equal((await a.post('/auth/signup', { first_name: 'Nina', phone: '631-555-0211', password: 'Bakery-Sayville-1' })).status, 400, 'must agree to get codes');
  assert.equal((await a.post('/auth/signup', { first_name: 'Nina', agree: true, password: 'Bakery-Sayville-1' })).status, 400);
  const bot = await a.post('/auth/signup', { first_name: 'Bot', phone: '631-555-0666', agree: true, password: 'Spam-Spam-Spam-1', website: 'http://spam.example' });
  assert.equal(bot.status, 200); assert.equal(await db.get("SELECT id FROM users WHERE phone = '+16315550666'"), null);
  const before = (await db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'office'")).n;
  const r = await a.post('/auth/signup', { first_name: 'Nina', last_name: 'Park', company: 'Example Bakery', phone: '631-555-0211', email: 'nina@example.com', town: 'Sayville', need: 'Website', password: 'Bakery-Sayville-1', agree: true });
  assert.equal(r.status, 200); assert.ok(r.j.practice_code); assert.equal(r.j.channel, 'sms');
  const u = await db.get("SELECT * FROM users WHERE phone = '+16315550211'");
  assert.deepEqual([u.role, u.company, u.email, u.need, u.status, !!u.verified_at], ['client', 'Example Bakery', 'nina@example.com', 'Website', 'active', false]);
  assert.equal((await db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'office'")).n, before + 1, 'office gets one notice');
  assert.equal((await a.post('/auth/code/check', { code: r.j.practice_code, remember: true })).status, 200);
  const home = await a.get('/home');
  assert.deepEqual([home.j.devices.length, home.j.websites.length, home.j.invoices.length, home.j.tickets.length], [0, 0, 0, 0]);
  const dup = await person().post('/auth/signup', { first_name: 'Nina', phone: '6315550211', agree: true, password: 'Another-One-22' });
  assert.equal(dup.status, 409); assert.equal((await db.get("SELECT COUNT(*) AS n FROM users WHERE phone = '+16315550211'")).n, 1, 'same number never makes a second account');
  // the office adds a client; the client gets one link, picks text or email, types the code and a password, and is in
  const office = person(); await office.signIn('office@example.com');
  const add = await office.post('/office/clients', { first_name: 'Kim', last_name: 'Lopez', phone: '631-555-0233', email: 'kim@example.com' });
  assert.equal(add.status, 200); assert.match(add.j.invite, /\/hub\/welcome\/[\w-]{20,}$/);
  assert.match((await db.get("SELECT body FROM outbox WHERE kind = 'invite' ORDER BY id DESC LIMIT 1")).body, /account is ready\. Tap to finish setting it up/);
  const t = add.j.invite.split('/').pop(); const lee = person();
  assert.equal((await lee.post('/auth/login', { identifier: '631-555-0233', password: 'Anything-At-All' })).status, 401, 'no password yet');
  const info = await lee.get('/auth/invite?t=' + t); assert.equal(info.j.first_name, 'Kim'); assert.equal(info.j.ways.length, 3);
  const sent = await lee.post('/auth/invite', { t, channel: 'email' }); assert.ok(sent.j.practice_code); assert.equal(sent.j.channel, 'email');
  assert.equal((await lee.post('/auth/reset/finish', { code: sent.j.practice_code, password: 'Kim-Lopez-Home-9', remember: true })).status, 200);
  assert.equal((await lee.get('/me')).j.user.name, 'Kim Lopez');
  assert.equal((await person().get('/auth/invite?t=' + t)).status, 404, 'an invite works once');
  // help a client sign in: the owner sees where they stand and can unlock, forget devices, or send a fresh link
  const help = await office.get(`/office/clients/${add.j.id}/signin`);
  assert.deepEqual([help.j.info.has_password, help.j.info.locked, help.j.info.devices.length], [true, false, 1]);
  const fresh = await office.post(`/office/clients/${add.j.id}/signin`, { do: 'link' }); assert.match(fresh.j.link, /\/hub\/welcome\//);
  await office.post(`/office/clients/${add.j.id}/signin`, { do: 'forget' });
  assert.equal((await office.get(`/office/clients/${add.j.id}/signin`)).j.info.devices.length, 0);
  assert.equal((await lee.get('/me')).status, 401, 'forgetting their devices signs them out too');
  const tech = person(); await tech.signIn('tech@example.com');
  assert.equal((await tech.get(`/office/clients/${add.j.id}/signin`)).status, 403, 'only the owner resets people');
  assert.ok((await office.get('/office/signin-help')).j.clients.some((x) => x.name === 'Kim Lopez' && x.has_password));
});

test('the risky things need one more code; saved device logins are scrambled, logged, and only ever shown to their own client', async () => {
  const a = person(); await a.signIn('631-555-0100', { remember: true });
  const quiet = person(); quiet.jar.hub_d = a.jar.hub_d; await quiet.signIn('631-555-0100'); // remembered device: no code, so no fresh-code window either
  const devs = (await quiet.get('/devices')).j.devices; const cams = devs.find((d) => d.has_login);
  assert.deepEqual([cams.label, cams.login_user, cams.login_qr], ['Shop cameras', 'shopviewer', 'N00000004417']);
  assert.doesNotMatch(JSON.stringify(devs), /Example-Cam-Pass-1|login_secret|password/);
  const blocked = await quiet.post(`/devices/${cams.id}/reveal`);
  assert.equal(blocked.status, 428); assert.equal(blocked.j.need_code, true); assert.equal(blocked.j.ways.length, 3);
  const sc = await quiet.post('/step/send', { channel: 'sms' }); assert.ok(sc.j.practice_code);
  assert.equal((await quiet.post('/step/check', { code: '000000' === sc.j.practice_code ? '111111' : '000000' })).status, 401);
  assert.equal((await quiet.post('/step/check', { code: sc.j.practice_code })).status, 200);
  const seen = await quiet.post(`/devices/${cams.id}/reveal`);
  assert.equal(seen.status, 200); assert.equal(seen.j.password, 'Example-Cam-Pass-1');
  const look = await db.get("SELECT actor_id, detail FROM log WHERE what = 'saw a device password' ORDER BY id DESC LIMIT 1");
  assert.equal(look.detail, 'Shop cameras'); assert.ok(look.actor_id);
  // the office's activity list says who looked: the client, when it was the client
  assert.ok((await H.activity(db, { limit: 40 })).some((x) => x.text === 'Demo Customer looked at a saved device password'), 'a client who looks at their own saved password is named');
  // in the database the password is scrambled, and tied to its own row
  const row = await db.get('SELECT * FROM devices WHERE id = ?', [cams.id]);
  assert.doesNotMatch(row.login_secret, /Example-Cam/); assert.match(row.login_secret, /^v1\./);
  const c = H.config(process.env);
  assert.equal(H.unseal(c, row.login_secret, 'device:' + cams.id), 'Example-Cam-Pass-1'); assert.equal(H.unseal(c, row.login_secret, 'device:' + (cams.id + 1)), null);
  // client B never reaches client A's things
  const sam = person(); await sam.signIn('631-555-0103');
  assert.equal((await sam.post('/step/send', { channel: 'sms' })).status, 200);
  assert.equal((await sam.post(`/devices/${cams.id}/reveal`)).status, 404);
  assert.equal((await sam.get('/devices')).j.devices.some((d) => d.id === cams.id), false);
  // changing the password needs the code too, and signs out every other device
  const pw = await quiet.post('/account/password', { password: 'New-Deli-Pass-55' }); assert.equal(pw.status, 200, 'fresh code window still open');
  assert.equal((await a.get('/me')).status, 401, 'other devices are signed out');
  await quiet.post('/account/password', { password: PW });
  // the office keeps the logins: factory passwords and missing consent are refused
  const owner = person(); await owner.signIn('office@example.com');
  const recId = devs.find((d) => d.label === 'Home cameras').id;
  assert.match((await owner.post(`/office/devices/${recId}`, { label: 'Home cameras', kind: 'recorder', login_user: 'admin', login_pass: '123456', login_consent: true })).j.error, /factory password/);
  assert.match((await owner.post(`/office/devices/${recId}`, { label: 'Home cameras', kind: 'recorder', login_user: 'homeviewer', login_pass: 'Home-Cam-Pass-2' })).j.error, /agree in writing/);
  assert.equal((await owner.post(`/office/devices/${recId}`, { label: 'Home cameras', kind: 'recorder', maker: 'ens', cameras: 4, status: 'look', bad_cams: '3', login_user: 'homeviewer', login_pass: 'Home-Cam-Pass-2', login_qr: 'N00000008820', login_consent: true })).status, 200);
  assert.equal((await owner.post(`/office/devices/${recId}/reveal`)).j.password, 'Home-Cam-Pass-2', 'the owner just gave a code at sign-in');
  assert.equal((await owner.get(`/office/clients/${(await quiet.get('/me')).j.user.id}`)).j.devices.some((d) => 'login_secret' in d), false, 'the office list never carries the scrambled value either');
});

test('cameras: both makers, own sign-in, masked serials, live view only where a streamer is set, no password stored anywhere', async () => {
  const a = person(); await a.signIn('631-555-0100');
  const d = (await a.get('/devices')).j.devices;
  const shop = d.find((x) => x.label === 'Shop cameras'); const home = d.find((x) => x.label === 'Home cameras');
  // job 8: View My Cameras opens the maker's own page: InVid's Paramont CMS portal (the QR code page as the other way in); ENS's QR code page
  assert.deepEqual([shop.maker, shop.app, shop.web, shop.qr_web, shop.account_web, shop.serial_end, shop.cameras, shop.live], ['InVid Tech Paramont', 'Paramont CMS', 'https://paramontcms.invidtech.com/', 'https://www.autonat.com/', true, '4417', 8, false]);
  assert.deepEqual([home.maker, home.app, home.web, home.qr_web, home.account_web, home.status_name], ['ENS Titanium', 'ENS Ti', 'https://www.autonat.com/', '', false, 'Needs a look']);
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
  // a saved camera password never rides along with the device list (the vault test covers how it is kept)
  assert.doesNotMatch(JSON.stringify((await a.get('/devices')).j), /login_secret|v1\.[\w-]{10,}/);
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
  assert.equal(sneaky.j.not_ours, true, 'cannot open a ticket on someone else\'s device (job 7: it is not theirs, so it is not a ticket)');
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
  for (let i = 0; i < 10; i++) assert.equal((await sam.post('/tickets', { about: 'Billing', subject: 'Flood ' + i, body: 'x' })).status, 200);
  assert.equal((await sam.post('/tickets', { about: 'Billing', subject: 'Flood 11', body: 'x' })).status, 429);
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
  const lee = person(); await lee.acceptInvite(made.j.invite, 'Lee-Brooks-Shop-4');

  await age(0); assert.equal(await status(), 'active'); assert.equal(await reminders(), 0);
  await age(2); assert.equal(await status(), 'past_due'); assert.equal(await reminders(), 0, 'no reminder before day 3');
  await age(3); assert.equal(await reminders(), 1);
  await age(3); await age(4); assert.equal(await reminders(), 1, 'same step never sent twice');
  await age(8); assert.equal(await reminders(), 2);
  await age(13); assert.equal(await reminders(), 3); assert.equal(await status(), 'past_due');
  let home = (await lee.get('/home')).j;
  assert.deepEqual([home.account.late_days, home.account.days_left, home.account.paused, home.devices[0].web], [13, 1, false, 'https://paramontcms.invidtech.com/']);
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
  assert.deepEqual(board.rules, { pauseDay: 14, lockDay: 30, reminders: [3, 7, 12] });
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
  assert.deepEqual([after.account.paused, after.account.late_days, after.websites[0].status, after.devices[0].web], [false, 0, 'live', 'https://paramontcms.invidtech.com/']);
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

test('job 1: the full lock on day 30 keeps Billing and Support open; one more person per account; pick a client from Square', async () => {
  const office = person(); await office.signIn('office@example.com');
  // Square: the owner's customer list, read only (example people in practice mode)
  const sq = await office.get('/office/square/customers?q=maria');
  assert.equal(sq.status, 200); assert.deepEqual(sq.j.customers.map((x) => [x.first_name, x.company, x.in_hub]), [['Maria', 'Example Pizza Shop', false]]);
  assert.equal((await office.get('/office/square/customers?q=deli')).j.customers[0].in_hub, true, 'someone already in the hub is marked');
  const tech = person(); await tech.signIn('tech@example.com'); assert.equal((await tech.get('/office/square/customers?q=a')).status, 403);
  const made = await office.post('/office/clients', { first_name: 'Maria', last_name: 'Lopez', company: 'Example Pizza Shop', phone: '631-555-0301', email: 'maria@example.com', square_id: 'EXAMPLE-SQ-1' });
  assert.equal(made.status, 200); const id = made.j.id;
  assert.equal((await db.get('SELECT square_id FROM users WHERE id = ?', [id])).square_id, 'EXAMPLE-SQ-1');
  // the settings hold both numbers; the lock always comes after the pause
  const set = await office.post('/office/settings', { pause_day: '14', lock_day: '30' }); assert.deepEqual([set.j.settings.pause_day, set.j.settings.lock_day], ['14', '30']);
  await office.post(`/office/clients/${id}/devices`, { label: 'Shop cameras', kind: 'recorder', maker: 'invid', cameras: 4, status: 'ok' });
  await office.post(`/office/clients/${id}/websites`, { name: 'Pizza site', domain: 'pizza.example', status: 'live', owner: 'piets' });
  const maria = person(); await maria.acceptInvite(made.j.invite, 'Pizza-Shop-Oven-8');
  // one more person: the account holder adds a manager; Piets is told; the manager sees the same account
  const before = (await db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'office' AND body LIKE '%added%'")).n;
  const add = await maria.post('/account/people', { first_name: 'Joe', last_name: 'Lopez', phone: '631-555-0302' });
  assert.equal(add.status, 200); assert.equal((await db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'office' AND body LIKE '%added%'")).n, before + 1);
  assert.match((await maria.post('/account/people', { first_name: 'Ann', phone: '631-555-0303' })).j.error, /One more person is the limit/);
  const link = (await db.get("SELECT body FROM outbox WHERE kind = 'invite' AND user_id = ? ORDER BY id DESC LIMIT 1", [add.j.id])).body.match(/\/hub\/welcome\/[\w-]+/)[0];
  const joe = person(); await joe.acceptInvite(link, 'Joe-Manager-Pass-3');
  assert.deepEqual((await joe.get('/devices')).j.devices.map((d) => d.label), ['Shop cameras']);
  assert.equal((await joe.get('/me')).j.holder, 'Maria Lopez');
  assert.equal((await joe.post('/account/people', { first_name: 'Zed', phone: '631-555-0304' })).status, 403, 'only the account holder adds people');
  assert.equal((await office.get('/office/clients')).j.clients.some((x) => x.name === 'Joe Lopez'), false, 'the extra person is not a separate client');
  // the bill goes unpaid: pause on day 14, full lock on day 30
  const inv = await office.post(`/office/clients/${id}/invoices`, { title: 'Monthly service', items: [{ what: 'Monthly service', amount: 150 }], send: true });
  const age = async (n) => { await db.run('UPDATE invoices SET due_date = ? WHERE id = ?', [daysAgo(n), inv.j.id]); return (await (await fetch(base + '/api/hub/cron/billing')).json()); };
  await age(14); assert.equal((await maria.get('/me')).j.account.paused, true); assert.equal((await maria.get('/me')).j.account.days_to_lock, 16);
  assert.equal((await maria.get('/devices')).j.devices.length, 1, 'paused: devices still listed, greyed out');
  const run = await age(30); assert.equal(run.locked, 1);
  const me = (await maria.get('/me')).j.account; assert.deepEqual([me.paused, me.locked], [true, true]);
  for (const p of ['/devices', '/websites']) assert.equal((await maria.get(p)).j.full_lock, true, p + ' is locked');
  assert.deepEqual((await maria.get('/home')).j.devices, []);
  assert.equal((await joe.get('/devices')).j.full_lock, true, 'the extra person is locked too');
  assert.equal((await maria.get('/invoices')).status, 200, 'Billing never locks');
  assert.equal((await maria.post('/tickets', { about: 'Billing', subject: 'Paying Friday', body: 'Check is in the mail.' })).status, 200, 'Support never locks');
  const alert = (await db.get("SELECT body FROM outbox WHERE kind = 'office' AND body LIKE 'Account LOCKED%' ORDER BY id DESC LIMIT 1")).body;
  assert.match(alert, /Pizza site/); assert.match(alert, /Equipment they own is never touched/);
  assert.match((await db.get("SELECT body FROM outbox WHERE kind = 'locked' ORDER BY id DESC LIMIT 1")).body, /Billing and support stay open/);
  // paying turns everything back on at once
  await office.post(`/office/invoices/${inv.j.id}/payment`, { amount: 150, method: 'Check', reference: '501' });
  const back = (await maria.get('/me')).j.account; assert.deepEqual([back.paused, back.locked], [false, false]);
  assert.equal((await maria.get('/devices')).j.full_lock, undefined);
  // the account holder removes the extra person: they are signed out
  assert.equal((await maria.post(`/account/people/${add.j.id}/remove`)).status, 200); assert.equal((await joe.get('/me')).status, 401);
});

test('job 2: only what they bought, More From Piets with Ask About This, Refer a Friend, tracked partner links', async () => {
  const a = person(); await a.signIn('631-555-0100');
  const me = (await a.get('/me')).j;
  assert.deepEqual([me.has.cameras, me.has.devices > 0, me.has.websites], [true, true, 1]);
  const more = (await a.get('/more')).j;
  assert.ok(more.owned.includes('Security Cameras') && more.owned.includes('Websites'), 'what they have is named');
  assert.equal(more.services.some((x) => x.key === 'cameras' || x.key === 'websites' || x.key === 'wifi' || x.key === 'access' || x.key === 'menu'), false, 'what they bought is not offered again');
  assert.ok(more.services.some((x) => x.key === 'lighting'));
  assert.doesNotMatch(JSON.stringify(more), /\$\d|deal|10%/, 'no prices, and the owner\'s private partner deal never reaches a client');
  const before = (await db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'ask'")).n;
  const ask = await a.post('/asks', { service: 'lighting', note: 'Roofline for the shop' });
  assert.equal(ask.status, 200); assert.equal((await db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'ask'")).n, before + 1, 'Piets is told');
  // a brand-new client with nothing yet sees no Cameras and no Website tab
  const pat = person(); await pat.signIn('631-555-0104');
  // refer a friend: their own link, a sign-up through it is counted, the owner sees the reward due once they pay
  const ref = (await a.get('/refer')).j; assert.match(ref.link, /\/hub\/signup\?ref=\w{4,12}$/);
  const code = ref.link.split('ref=')[1];
  const f = person(); const su = await f.post('/auth/signup', { first_name: 'Rita', last_name: 'Gomez', phone: '631-555-0501', password: 'Rita-Bakery-Pass-6', agree: true, ref: code });
  assert.equal(su.status, 200); await f.post('/auth/code/check', { code: su.j.practice_code });
  assert.deepEqual((await a.get('/refer')).j.friends.map((x) => [x.name, x.paying]), [['Rita G.', false]]);
  const office = person(); await office.signIn('office@example.com');
  let g = (await office.get('/office/growth')).j;
  assert.ok(g.asks.some((x) => x.about === 'Holiday and Permanent Lighting' && x.client === 'Demo Customer'));
  const row = g.referrals.rows.find((x) => x.friend === 'Rita Gomez'); assert.deepEqual([row.paying, row.due], [false, false]);
  const rita = (await db.get("SELECT id FROM users WHERE phone = '+16315550501'")).id;
  const inv = await office.post(`/office/clients/${rita}/invoices`, { title: 'Setup', items: [{ what: 'Setup', amount: 80 }], send: true });
  await office.post(`/office/invoices/${inv.j.id}/payment`, { amount: 80, method: 'Cash' });
  g = (await office.get('/office/growth')).j; assert.equal(g.referrals.rows.find((x) => x.friend === 'Rita Gomez').due, true, 'reward due once the friend pays');
  assert.equal((await office.post('/office/referrals/' + row.id, { note: '$50 credit' })).status, 200);
  assert.equal((await office.get('/office/growth')).j.referrals.rows.find((x) => x.friend === 'Rita Gomez').due, false);
  assert.equal((await db.get("SELECT COUNT(*) AS n FROM payments WHERE method LIKE '%reward%'")).n, 0, 'the hub never pays anyone by itself');
  // partners: the owner keeps the list; a client's Visit goes through the tracked link
  const pid = (await a.get('/more')).j.partners[0].id;
  const go = await fetch(base + '/api/hub/go/' + pid, { redirect: 'manual', headers: { cookie: Object.entries(a.jar).map(([k, v]) => `${k}=${v}`).join('; ') } });
  assert.equal(go.status, 302); assert.equal(go.headers.get('location'), 'https://example.com/electric');
  const p1 = (await office.get('/office/growth')).j.partners.find((x) => x.id === pid); assert.equal(p1.clicks, 1);
  assert.equal((await db.get('SELECT user_id FROM partner_clicks ORDER BY id DESC LIMIT 1')).user_id, me.user.id, 'the click is counted for that client');
  assert.equal((await office.post('/office/partners', { name: 'Bad', url: 'javascript:alert(1)' })).status, 400, 'only real web addresses');
  const tech = person(); await tech.signIn('tech@example.com'); assert.equal((await tech.get('/office/growth')).status, 403, 'money side is the owner\'s');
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
  assert.deepEqual(await H.rules(db), { pauseDay: 10, lockDay: 30, reminders: [2, 5] });
  await office.post('/office/settings', { pause_day: '14', remind_days: '3,7,12', ens_web: '', card_fee_percent: '4', ach_fee_percent: '2' });
  assert.deepEqual(s.j.connected, { cards: false, square: false, square_notices: false, codes: false, texts: false, email: false, practice: true });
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
  const alex = await office.post('/office/team', { first_name: 'Alex', phone: '631-555-0303' });
  assert.equal(alex.status, 200); assert.equal((await person().acceptInvite(alex.j.invite)).office, true);
});

test('the live hub refuses to run half set up, and the daily check needs its secret', async () => {
  assert.deepEqual(H.liveProblems({}), []);
  assert.equal(H.liveProblems({ HUB_DB_URL: 'libsql://x' }).length, 2, 'a database key and a way to send codes; the hub makes its own secret keys');
  const set = { HUB_DB_URL: 'libsql://x', HUB_DB_TOKEN: 't', HUB_SECRET: 'x'.repeat(40), HUB_OWNER_EMAIL: 'o@example.com', HUB_VAULT_KEY: 'v'.repeat(40) };
  assert.equal(H.liveProblems(set).length, 1, 'a live hub needs a way to send sign-in codes');
  assert.match(H.liveProblems({ ...set, HUB_VAULT_KEY: 'short' })[0], /HUB_VAULT_KEY/, 'saved device passwords need their own long key');
  assert.deepEqual(H.liveProblems({ ...set, SMTP_USER: 'u', SMTP_PASS: 'p' }), []);
  assert.deepEqual(H.liveProblems({ ...set, TWILIO_ACCOUNT_SID: 'AC1', TWILIO_AUTH_TOKEN: 't', TWILIO_VERIFY_SID: 'VA1' }), [], 'Twilio Verify alone is enough for texts and calls');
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
  await goodStanding('sam@example.com');
  const late = person(); await late.signIn('631-555-0103'); // another client, with no demo
  const nina = (await db.get("SELECT id FROM users WHERE email = 'sam@example.com'")).id;
  const page = '<!doctype html><html><head><title>t</title></head><body><h1 id="t">Old Headline</h1><a href="other.html">x</a></body></html>';

  // the office adds a demo: owner only, one page, not a stray file
  assert.equal((await tech.post(`/office/clients/${nina}/demos`, { title: 'First Look', html: page })).status, 403);
  assert.equal((await owner.post(`/office/clients/${nina}/demos`, { title: 'First Look', html: 'just words' })).status, 400);
  const made = await owner.post(`/office/clients/${nina}/demos`, { title: 'First Look', html: page, share: false }); // added, not shared yet
  assert.equal(made.status, 200); const id = made.j.id;

  // not opened yet: the client sees it listed but closed, and cannot add notes
  let mine = await late.get('/demos'); assert.equal(mine.j.demos.length, 1); assert.equal(mine.j.demos[0].state, 'closed');
  assert.equal('has_next' in mine.j.demos[0], false, 'the client never learns about a waiting version');
  let view = await late.get('/demos/' + id); assert.equal(view.j.closed, true); assert.equal(view.j.page, '');
  assert.equal((await late.post(`/demos/${id}/notes`, { kind: 'change', body: 'Make it blue please' })).status, 403);

  // open for 24 hours: the client is told, and the time is about a day away
  const opened = await owner.post(`/office/demos/${id}/open`, { hours: 24 });
  const left = new Date(opened.j.open_until).getTime() - Date.now(); assert.ok(left > 23.9 * 3600000 && left <= 24 * 3600000);
  assert.match(opened.j.link, /\/hub\/review\/[\w-]{20,}$/); assert.match(opened.j.code, /^\d{6}$/, 'the owner gets the link and a 6-digit code to send himself');
  assert.ok(!(await db.get("SELECT id FROM outbox WHERE kind = 'demo' AND user_id = ?", [nina])), 'nothing is texted or emailed to the client');
  assert.equal((await owner.post(`/office/demos/${id}/open`, { hours: 24 })).j.code, undefined, 'opening again keeps the same link and code');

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
  assert.equal((await late.get('/demos/' + id)).j.notes.find((n) => n.id === draft.j.id).status, 'Draft');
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

test('jobs 3 and 5: one step to add and share a demo; the link opens that demo with one code and nothing else; Edit It Myself waits for the owner', async () => {
  const owner = person(); await owner.signIn('office@example.com');
  await goodStanding('demo@example.com');
  const pat = (await db.get("SELECT id FROM users WHERE email = 'demo@example.com'")).id; // a client in good standing
  const page = '<!doctype html><html><head><title>Shop</title></head><body><h1 id="h">Corner Market</h1><img id="logo" src="data:image/png;base64,iVBORw0KGgo=" alt="logo"><p>Open daily</p></body></html>';
  const made = await owner.post(`/office/clients/${pat}/demos`, { title: 'Market Site', html: page, hours: 24 });
  assert.equal(made.status, 200); assert.match(made.j.link, /\/hub\/review\/[\w-]{20,}$/, 'one step: added and shared'); assert.match(made.j.code, /^\d{6}$/);
  // the reviewer: link, the 6-digit code the owner sent, no password, then only that demo
  const t = made.j.link.split('/').pop(); const v = person();
  const info = await v.get('/auth/review?t=' + t); assert.deepEqual([info.j.title, info.j.first_name, info.j.open, info.j.code], ['Market Site', 'Demo', true, true]);
  const ok = await v.post('/auth/review/code', { t, code: made.j.code }); assert.equal(ok.status, 200); assert.equal(ok.j.demo_id, made.j.id);
  assert.equal((await v.get('/me')).j.review_demo, made.j.id);
  assert.equal((await v.get('/demos/' + made.j.id)).status, 200);
  for (const p of ['/home', '/devices', '/invoices', '/tickets', '/account/security', '/demos']) assert.equal((await v.get(p)).status, 403, p + ' is out of reach on a review pass');
  assert.equal((await v.post('/devices/1/reveal')).status, 403);
  assert.equal((await person().get('/auth/review?t=' + 'x'.repeat(24))).status, 404, 'a made-up link opens nothing');
  // Edit It Myself: the client's own version is kept as a suggestion; the demo does not change
  const edited = page.replace('Corner Market', 'Demo\'s Corner Market').replace('Open daily', 'Open 7 days, 6am to 10pm');
  const sug = await v.post(`/demos/${made.j.id}/suggest`, { html: edited }); assert.equal(sug.status, 200);
  assert.equal((await db.get('SELECT html FROM demos WHERE id = ?', [made.j.id])).html, page, 'nothing changes until the owner approves');
  assert.match((await db.get("SELECT body FROM outbox WHERE kind = 'demo' ORDER BY id DESC LIMIT 1")).body, /made their own changes/);
  assert.equal((await v.post(`/demos/${made.j.id}/suggest`, { html: 'not a page' })).status, 400);
  const ov = (await owner.get('/office/demos/' + made.j.id)).j; assert.equal(ov.suggestions.length, 1);
  const shown = await (await fetch(base + '/api/hub/demo-page?t=' + encodeURIComponent(ov.suggestions[0].page))).text(); assert.match(shown, /Open 7 days/);
  // the owner uses it: it becomes the waiting After version; the client still sees Before until Publish
  assert.equal((await owner.post(`/office/demos/${made.j.id}/suggestions/${ov.suggestions[0].id}`, { use: true })).status, 200);
  const d = await db.get('SELECT * FROM demos WHERE id = ?', [made.j.id]); assert.match(d.next_html, /Open 7 days/); assert.equal(d.html, page);
  // the framed page carries our helpers marked, so an edited page comes back clean
  const R = await import('../review.js'); const f = R.framed(page);
  assert.equal((f.match(/<script data-piets>/g) || []).length, 3); assert.match(f, /piets-ed/);
  // a reminder goes out once when 3 hours or less are left
  await db.run('UPDATE demos SET open_until = ?, reminded_at = NULL WHERE id = ?', [new Date(Date.now() + 2 * 3600000).toISOString(), made.j.id]);
  const c = H.config(process.env); assert.equal(await R.remindDemos(db, c), 1); assert.equal(await R.remindDemos(db, c), 0, 'only once');
  assert.match((await db.get("SELECT body FROM outbox WHERE kind = 'demo' ORDER BY id DESC LIMIT 1")).body, /closes in about 2 hours/);
});

test('job 4: Wi-Fi names show, passwords and join codes only after a code; changes are gated, warned, logged and told to both sides', async () => {
  // earlier tests may have paused the example client; start from an account in good standing (unpaid bills set aside on hold)
  await db.run("UPDATE users SET status = 'active', paused_at = NULL, locked_at = NULL, pause_reason = '', hold_until = '2099-12-31' WHERE phone = '+16315550100'");
  const a = person(); await a.signIn('631-555-0100', { remember: true });
  const quiet = person(); quiet.jar.hub_d = a.jar.hub_d; await quiet.signIn('631-555-0100');
  const net = (await quiet.get('/devices')).j.devices.find((d) => d.kind === 'network');
  assert.deepEqual([net.wifi_ssid, net.guest_ssid, net.guest_on, net.has_wifi, net.brand, net.can_change], ['Example Deli WiFi', 'Example Deli Guest', true, true, 'TP-Link Omada', true]);
  assert.doesNotMatch(JSON.stringify(net), /Example-WiFi-Pass-1|Guest-Pass-2026|wifi_secret|net_conn|example\.invalid/);
  assert.equal((await quiet.post(`/devices/${net.id}/wifi`)).status, 428, 'a code first');
  const sc = await quiet.post('/step/send', { channel: 'sms' }); await quiet.post('/step/check', { code: sc.j.practice_code });
  const w = await quiet.post(`/devices/${net.id}/wifi`);
  assert.deepEqual([w.j.ssid, w.j.password, w.j.guest_password, w.j.security], ['Example Deli WiFi', 'Example-WiFi-Pass-1', 'Guest-Pass-2026', 'WPA']);
  assert.ok(await db.get("SELECT 1 FROM log WHERE what = 'saw the wifi password' AND detail = 'Shop Wi-Fi and network'"));
  // changes: plain errors, then practice mode touches nothing and tells both sides
  assert.match((await quiet.post(`/devices/${net.id}/wifi/change`, { what: 'password', value: 'short' })).j.error, /8 or more/);
  assert.match((await quiet.post(`/devices/${net.id}/wifi/change`, { what: 'name', value: 'x'.repeat(33) })).j.error, /32 characters/);
  assert.match((await quiet.post(`/devices/${net.id}/wifi/change`, { what: 'delete-everything' })).j.error, /Pick what to change/);
  const before = (await db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'office'")).n;
  const ch = await quiet.post(`/devices/${net.id}/wifi/change`, { what: 'password', value: 'New-Deli-WiFi-9' });
  assert.equal(ch.status, 200); assert.equal(ch.j.practice, true); assert.equal(ch.j.said, 'Wi-Fi password changed');
  assert.equal((await quiet.post(`/devices/${net.id}/wifi`)).j.password, 'New-Deli-WiFi-9');
  assert.equal((await quiet.post(`/devices/${net.id}/wifi/change`, { what: 'guest', value: false })).j.said, 'guest Wi-Fi turned off');
  assert.equal((await quiet.get('/devices')).j.devices.find((d) => d.id === net.id).guest_on, false);
  assert.ok((await db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'office'")).n >= before + 2, 'Piets hears about every change');
  assert.match((await db.get("SELECT body FROM outbox WHERE kind = 'security' ORDER BY id DESC LIMIT 1")).body, /guest Wi-Fi turned off/);
  assert.match((await db.get("SELECT detail FROM log WHERE what = 'wifi changed' ORDER BY id DESC LIMIT 1")).detail, /\(practice\)/);
  // another client never reaches it; a device Piets has not allowed says so
  const sam = person(); await sam.signIn('631-555-0103'); await sam.post('/step/send', { channel: 'sms' });
  assert.equal((await sam.post(`/devices/${net.id}/wifi`)).status, 404);
  await db.run('UPDATE devices SET net_allow = 0 WHERE id = ?', [net.id]);
  const no = await quiet.post(`/devices/${net.id}/wifi/change`, { what: 'restart' }); assert.equal(no.status, 403); assert.match(no.j.error, /631-871-5957/);
  assert.equal((await quiet.get('/devices')).j.devices.find((d) => d.id === net.id).can_change, false);
  // the office: saving keeps the secrets scrambled; only the owner can allow changes; consent given in the hub covers saved logins
  const owner = person(); await owner.signIn('office@example.com');
  const me = (await quiet.get('/me')).j.user.id;
  assert.equal((await owner.post(`/office/devices/${net.id}`, { label: 'Shop Wi-Fi and network', kind: 'network', wifi_ssid: 'Example Deli WiFi', wifi_pass: '', guest_ssid: 'Example Deli Guest', net_brand: 'unifi', conn_base: 'https://unifi.example.invalid/proxy/network/integration', conn_siteId: 'site-1', conn_wifiId: 'w-1', conn_apiKey: 'Example-Api-Key-123', net_allow: true })).status, 200);
  const row = await db.get('SELECT * FROM devices WHERE id = ?', [net.id]);
  assert.equal(row.net_allow, 1); assert.equal(row.net_brand, 'unifi'); assert.doesNotMatch(row.net_conn, /Example-Api-Key/);
  assert.equal(H.unseal(H.config(process.env), row.wifi_secret, 'wifi:' + net.id), 'New-Deli-WiFi-9', 'an empty password box keeps the saved one');
  const office = (await owner.get(`/office/clients/${me}`)).j; const od = office.devices.find((d) => d.id === net.id);
  assert.equal(od.conn.siteId, 'site-1'); assert.equal('apiKey' in od.conn, false); assert.equal('wifi_secret' in od, false);
  const tech = person(); await tech.signIn('tech@example.com');
  await tech.post(`/office/devices/${net.id}`, { label: 'Shop Wi-Fi and network', kind: 'network', wifi_ssid: 'Example Deli WiFi', net_brand: 'unifi', conn_base: 'https://unifi.example.invalid', net_allow: false });
  assert.equal((await db.get('SELECT net_allow FROM devices WHERE id = ?', [net.id])).net_allow, 1, 'a tech cannot switch it off or on; only the owner');
  assert.equal((await quiet.post('/account/vault-consent', { agree: true })).status, 200);
  const home = (await quiet.get('/devices')).j.devices.find((d) => d.label === 'Home cameras');
  assert.equal((await owner.post(`/office/devices/${home.id}`, { label: 'Home cameras', kind: 'recorder', login_user: 'homeviewer', login_pass: 'Home-Cam-Pass-3' })).status, 200, 'the hub yes covers it');
  // the join code the phone reads
  const Q = await import('../app/qr.js');
  assert.equal(Q.wifiText('Cafe; "Guest"', 'p:a,ss'), 'WIFI:T:WPA;S:Cafe\\; \\"Guest\\";P:p\\:a\\,ss;;');
  assert.equal(Q.wifiText('Open Net', ''), 'WIFI:T:nopass;S:Open Net;;');
  assert.match(Q.qrSvg('WIFI:T:WPA;S:x;P:12345678;;'), /^<svg class="qr"/);
  const N = await import('../net.js'); assert.equal(N.ssidProblem(''), 'Type a Wi-Fi name.'); assert.equal(N.passProblem('ok-pass-1'), '');
  assert.equal((await N.change('netgear', {}, 'restart')).ok, false, 'no official way: nothing is tried');
});

test('job 6: pay in the card box, save a card only with the exact consent words and a code, holder only; Square path against a stand-in Square', async () => {
  await db.run("UPDATE users SET status = 'active', paused_at = NULL, locked_at = NULL, pause_reason = '', hold_until = '2099-12-31' WHERE phone = '+16315550100'");
  const a = person(); await a.signIn('631-555-0100', { remember: true });
  const quiet = person(); quiet.jar.hub_d = a.jar.hub_d; await quiet.signIn('631-555-0100');
  const card0 = (await quiet.get('/account/card')).j;
  assert.deepEqual([card0.open, card0.holder, card0.box.kind, card0.saved], [true, true, 'practice', null]);
  assert.match(card0.consent, /may save this card with Square/);
  // a fresh bill to pay
  const owner = person(); await owner.signIn('office@example.com');
  const me = (await quiet.get('/me')).j.user.id;
  const made = await owner.post(`/office/clients/${me}/invoices`, { title: 'Router swap', items: [{ what: 'Router swap', amount: 200 }], send: true });
  const id = made.j.id;
  const start = (await quiet.post(`/invoices/${id}/pay`, { method: 'card' })).j;
  assert.deepEqual([start.box, start.total_cents, start.fee_cents, start.can_save, start.saved], ['practice', 20800, 800, true, null]);
  assert.match((await quiet.post(`/invoices/${id}/pay/now`, { method: 'card', token: 'practice-token-card', save_card: true })).j.error, /Tick the box/);
  assert.match((await quiet.post(`/invoices/${id}/pay/now`, { method: 'card' })).j.error, /card box did not finish/);
  const paid = await quiet.post(`/invoices/${id}/pay/now`, { method: 'card', token: 'practice-token-card', save_card: true, consent: true });
  assert.equal(paid.status, 200); assert.equal(paid.j.paid, true); assert.equal(paid.j.saved.last4, '1111');
  assert.deepEqual(await db.get('SELECT amount_cents, fee_cents FROM payments WHERE invoice_id = ?', [id]), { amount_cents: 20000, fee_cents: 800 });
  const u = await db.get('SELECT * FROM users WHERE id = ?', [me]); assert.equal(u.card_consent_words, H.CARD_CONSENT); assert.ok(u.card_consent_at);
  assert.match((await db.get("SELECT body FROM outbox WHERE kind = 'security' ORDER BY id DESC LIMIT 1")).body, /Visa ending 1111 was saved/);
  // the saved card pays the next bill in one tap
  const id2 = (await owner.post(`/office/clients/${me}/invoices`, { title: 'Cable run', items: [{ what: 'Cable run', amount: 50 }], send: true })).j.id;
  assert.equal((await quiet.post(`/invoices/${id2}/pay`, { method: 'card' })).j.saved.last4, '1111');
  assert.equal((await quiet.post(`/invoices/${id2}/pay/now`, { method: 'card', use_saved: true })).j.paid, true);
  // changing or removing it takes a code; the consent stays on file after removal; the office sees it
  assert.equal((await quiet.post('/account/card/remove')).status, 428);
  const sc = await quiet.post('/step/send', { channel: 'sms' }); await quiet.post('/step/check', { code: sc.j.practice_code });
  assert.equal((await quiet.post('/step/ready')).status, 200);
  assert.match((await quiet.post('/account/card', { token: 'practice-token-card' })).j.error, /Tick the box/);
  assert.equal((await quiet.post('/account/card', { token: 'practice-token-card', consent: true })).j.saved.brand, 'Visa');
  assert.equal((await owner.get(`/office/clients/${me}`)).j.saved_card.last4, '1111');
  assert.equal((await quiet.post('/account/card/remove')).status, 200);
  assert.equal((await quiet.get('/account/card')).j.saved, null); assert.ok((await db.get('SELECT card_consent_at FROM users WHERE id = ?', [me])).card_consent_at);
  // a second person on the account can pay but never saves or changes the card
  const sam = person(); await sam.signIn('631-555-0103');
  assert.equal((await sam.get('/account/card')).j.holder, true, 'Sam holds his own account');
  // ---- the Square path, against a stand-in Square on this computer (no real account is touched) ----
  const http = await import('node:http'); const seen = [];
  const fake = http.createServer(async (req, res) => {
    const ch = []; for await (const x of req) ch.push(x); const b = ch.length ? JSON.parse(Buffer.concat(ch).toString()) : {}; seen.push({ path: req.url, auth: req.headers.authorization, b });
    const send = (code, j) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(j)); };
    if (req.url === '/v2/payments') return b.source_id === 'cnon:decline' ? send(402, { errors: [{ code: 'CARD_DECLINED', detail: 'no' }] })
      : send(200, { payment: { id: 'pay_' + seen.length, status: b.source_id.startsWith('bauth:') ? 'PENDING' : 'COMPLETED', amount_money: b.amount_money } });
    if (req.url === '/v2/customers') return send(200, { customer: { id: 'CUST_1' } });
    if (req.url === '/v2/cards') return send(200, { card: { id: 'ccof:new', card_brand: 'MASTERCARD', last_4: '4444', exp_month: 3, exp_year: 2031 } });
    if (/^\/v2\/cards\/.+\/disable$/.test(req.url)) return send(200, { card: { enabled: false } });
    send(404, { errors: [{ code: 'NOT_FOUND' }] });
  });
  await new Promise((r) => fake.listen(0, '127.0.0.1', r));
  const c = { ...H.config(process.env), practice: false, square: { token: 'sq-test', base: `http://127.0.0.1:${fake.address().port}`, location: 'LOC1', app: 'sq0idp-test', sdk: 'x', hook: 'hook-key', hookUrl: 'https://hub.example/api/hub?__p=square/webhook' } };
  try {
    await H.saveSettings(db, { square_pay: '0', ach_open: '1' });
    const acc = await db.get('SELECT * FROM users WHERE id = ?', [me]);
    const inv3 = await H.getInvoice(db, (await owner.post(`/office/clients/${me}/invoices`, { title: 'Camera fix', items: [{ what: 'Camera fix', amount: 100 }], send: true })).j.id);
    assert.equal(H.payWay(c, await H.settings(db)), '', 'Square stays off until the owner switches it on');
    assert.match((await H.payNow(db, c, acc, acc, inv3, { method: 'card', token: 'cnon:card-ok' })).error, /not open/);
    await H.saveSettings(db, { square_pay: '1' });
    assert.equal(H.payWay(c, await H.settings(db)), 'square');
    const link = await H.payLink(db, c, inv3, acc, 'card'); assert.deepEqual([link.box, link.app_id, link.location_id, link.total_cents], ['square', 'sq0idp-test', 'LOC1', 10400]);
    const no = await H.payNow(db, c, acc, acc, inv3, { method: 'card', token: 'cnon:decline' });
    assert.match(no.error, /bank said no.*Nothing was charged/); assert.equal((await db.get('SELECT COUNT(*) AS n FROM payments WHERE invoice_id = ?', [inv3.id])).n, 0);
    const ok = await H.payNow(db, c, acc, acc, inv3, { method: 'card', token: 'cnon:card-ok', save_card: true, consent: true });
    assert.equal(ok.paid, true, JSON.stringify(ok)); assert.equal(ok.saved.last4, '4444');
    const pay = seen.find((x) => x.path === '/v2/payments' && x.b.source_id === 'cnon:card-ok').b;
    assert.deepEqual([pay.amount_money, pay.location_id, pay.autocomplete], [{ amount: 10400, currency: 'USD' }, 'LOC1', true], 'one amount at the card price, nothing added');
    assert.match(pay.note, /\(card price\)$/); assert.ok(pay.idempotency_key.length <= 45);
    assert.equal(seen.every((x) => x.auth === 'Bearer sq-test'), true);
    assert.match(seen.find((x) => x.path === '/v2/cards').b.source_id, /^pay_\d+$/, 'the paid payment becomes the saved card');
    assert.equal((await db.get('SELECT square_id FROM users WHERE id = ?', [me])).square_id, 'CUST_1', 'a Square customer is made the first time a card is saved');
    // a bank transfer waits for Square's signed notice
    const inv4 = await H.getInvoice(db, (await owner.post(`/office/clients/${me}/invoices`, { title: 'Wi-Fi visit', items: [{ what: 'Wi-Fi visit', amount: 100 }], send: true })).j.id);
    const acc2 = await db.get('SELECT * FROM users WHERE id = ?', [me]);
    const bank = await H.payNow(db, c, acc2, acc2, inv4, { method: 'ach', token: 'bauth:ok' });
    assert.equal(bank.ok, true, JSON.stringify(bank)); {
      assert.equal(bank.pending, true); assert.equal((await H.getInvoice(db, inv4.id)).left_cents, 10000, 'not paid until the bank confirms');
      const pid = (await db.get('SELECT provider_id FROM pay_pending WHERE invoice_id = ?', [inv4.id])).provider_id;
      const raw = JSON.stringify({ type: 'payment.updated', data: { object: { payment: { id: pid, status: 'COMPLETED' } } } });
      const sig = (await import('node:crypto')).createHmac('sha256', 'hook-key').update(c.square.hookUrl + raw).digest('base64');
      await assert.rejects(H.squareEvent(db, c, raw, 'bad' + sig.slice(3)));
      assert.equal(await H.squareEvent(db, c, Buffer.from(raw), sig), 'payment.updated');
      assert.equal((await H.getInvoice(db, inv4.id)).left_cents, 0); assert.equal((await db.get('SELECT fee_cents FROM payments WHERE provider_id = ?', [pid])).fee_cents, 200);
      await H.squareEvent(db, c, raw, sig); assert.equal((await db.get('SELECT COUNT(*) AS n FROM payments WHERE provider_id = ?', [pid])).n, 1, 'a repeated notice counts once');
    }
    // removing the saved card switches it off in Square too
    const acc3 = await db.get('SELECT * FROM users WHERE id = ?', [me]);
    assert.equal((await H.removeCard(db, c, acc3, acc3)).ok, true); assert.ok(seen.some((x) => x.path === '/v2/cards/ccof%3Anew/disable'));
  } finally { fake.close(); await H.saveSettings(db, { square_pay: '0' }); }
});

test('job 7: a ticket starts from their own system; anything else is an Ask; photos are real pictures, 3 at most; status changes are told', async () => {
  await db.run("UPDATE users SET status = 'active', paused_at = NULL, locked_at = NULL, pause_reason = '', hold_until = '2099-12-31' WHERE phone = '+16315550100'");
  const a = person(); await a.signIn('631-555-0100');
  const devs = (await a.get('/devices')).j.devices; const cams = devs.find((d) => d.label === 'Shop cameras'); const net = devs.find((d) => d.kind === 'network');
  // nothing picked, or someone else's device: not a ticket
  const loose = await a.post('/tickets', { about: 'Cameras', subject: 'My own printer is jammed' });
  assert.equal(loose.status, 400); assert.equal(loose.j.not_ours, true); assert.match(loose.j.error, /Ask Piets About It/);
  const samDev = (await db.get("SELECT d.id FROM devices d JOIN users u ON u.id = d.user_id WHERE u.phone = '+16315550103' LIMIT 1"));
  if (samDev) assert.equal((await a.post('/tickets', { device_id: samDev.id, subject: 'Not mine' })).j.not_ours, true);
  // their own device: the topic comes from the device itself
  const jpg = 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(300, 7)]).toString('base64');
  const t = await a.post('/tickets', { device_id: net.id, about: 'Billing', subject: 'Wi-Fi is slow or down', body: 'Since this morning.', photos: [jpg] });
  assert.equal(t.status, 200);
  const got = (await a.get('/tickets/' + t.j.id)).j.ticket;
  assert.deepEqual([got.about, got.device.label, got.photos.length, got.photos[0].who], ['Wi-Fi and network', 'Shop Wi-Fi and network', 1, 'client']);
  assert.match((await db.get("SELECT body FROM outbox WHERE kind = 'office' ORDER BY id DESC LIMIT 1")).body, /1 photo attached/);
  // a bill and the sign-in are always theirs
  assert.equal((await a.post('/tickets', { about: 'Billing', subject: 'Question about a bill' })).status, 200);
  assert.equal((await a.post('/tickets', { about: 'Sign-in and account', subject: 'Add or remove a person' })).status, 200);
  // photos: fakes and too many are refused with plain words
  const fake = 'data:image/jpeg;base64,' + Buffer.from('<script>alert(1)</script>').toString('base64');
  assert.match((await a.post('/tickets', { device_id: cams.id, subject: 'x', photos: [fake] })).j.error, /could not be read/);
  assert.match((await a.post('/tickets', { device_id: cams.id, subject: 'x', photos: [jpg, jpg, jpg, jpg] })).j.error, /3 photos at most/);
  assert.match((await a.post('/tickets', { device_id: cams.id, subject: 'x', photos: ['data:image/svg+xml;base64,PHN2Zz4='] })).j.error, /could not be read/);
  // a photo in a reply; the office sees photos; a status change is told in plain words
  assert.equal((await a.post(`/tickets/${t.j.id}/reply`, { body: '', photos: [jpg] })).status, 200);
  const owner = person(); await owner.signIn('office@example.com');
  assert.equal((await owner.get('/office/tickets/' + t.j.id)).j.ticket.photos.length, 2);
  await owner.post(`/office/tickets/${t.j.id}/reply`, { body: '', status: 'waiting' });
  assert.match((await db.get("SELECT body FROM outbox WHERE kind = 'ticket' ORDER BY id DESC LIMIT 1")).body, /is now "Waiting on you"/);
  // something Piets did not set up becomes an Ask About This
  const ask = await a.post('/asks', { about: 'Help with something Piets did not set up: my own printer', note: 'It jams.' });
  assert.equal(ask.status, 200); assert.match((await db.get('SELECT about FROM asks ORDER BY id DESC LIMIT 1')).about, /my own printer/);
});

test('job 9: a backup restores into a new database row for row; a changed backup is refused; the pilot holds messages; terms quote the settings', async () => {
  const { openFresh } = await import('../db.js');
  const b = await H.backup(db);
  assert.equal(b.kind, 'piets-hub-backup'); assert.ok(b.rows > 50);
  for (const t of ['users', 'devices', 'invoices', 'payments', 'tickets', 'settings', 'ticket_photos']) assert.ok(t in b.tables, t + ' is in the backup');
  for (const t of ['sessions', 'login_codes', 'pending_auth', 'limits']) assert.equal(t in b.tables, false, t + ' is left out');
  assert.doesNotMatch(JSON.stringify(b.tables.devices), /Example-Cam-Pass-1|Example-WiFi-Pass-1/, 'saved passwords stay scrambled in the backup');
  // restore into a brand-new database: every table comes back the same, row for row
  const fresh = await openFresh({});
  const r = await H.restore(fresh, JSON.parse(JSON.stringify(b)));
  assert.equal(r.ok, true); assert.equal(r.rows, b.rows);
  for (const t of Object.keys(b.tables)) assert.deepEqual(await fresh.all(`SELECT * FROM "${t}" ORDER BY rowid`), b.tables[t], t + ' matches');
  const c = H.config(process.env); const shop = b.tables.devices.find((d) => d.login_secret);
  assert.equal(H.unseal(c, shop.login_secret, 'device:' + shop.id), 'Example-Cam-Pass-1', 'with the same vault key, saved logins still open after a restore');
  assert.match((await H.restore(fresh, b)).error, /already has people/);
  const bad = JSON.parse(JSON.stringify(b)); bad.tables.users[0].first_name = 'Changed';
  assert.match((await H.restore(await openFresh({}), bad)).error, /changed or is not complete/);
  await fresh.close();
  // the owner downloads it after a code; a tech cannot
  const tech = person(); await tech.signIn('tech@example.com'); assert.equal((await tech.post('/office/backup')).status, 403);
  const owner = person(); await owner.signIn('office@example.com');
  const dl = await owner.post('/office/backup'); assert.equal(dl.status, 200); assert.equal(dl.j.backup.kind, 'piets-hub-backup');
  assert.match((await db.get("SELECT body FROM outbox WHERE kind = 'security' ORDER BY id DESC LIMIT 1")).body, /backup of the whole hub/);
  // the pilot (live mode only): clients not on the list get nothing; staff always do; the account holder's listing covers their extra person
  const live = { ...c, practice: false };
  const demo = await db.get("SELECT * FROM users WHERE phone = '+16315550100'"); const office = await db.get("SELECT * FROM users WHERE role = 'owner'");
  assert.equal(await H.pilotBlocks(db, c, demo), false, 'practice mode never holds anything');
  assert.equal(await H.pilotBlocks(db, live, demo), true); assert.equal(await H.pilotBlocks(db, live, office), false);
  assert.equal(await H.tell(db, live, demo, 'Test', 'Hello', 'test', true), false);
  assert.deepEqual(await db.get("SELECT channel, sent FROM outbox WHERE kind = 'test' ORDER BY id DESC LIMIT 1"), { channel: 'held', sent: 0 });
  await H.saveSettings(db, { pilot_people: '631-555-0100' }); assert.equal((await H.settings(db)).pilot_people, '+16315550100');
  assert.equal(await H.pilotBlocks(db, live, demo), false);
  const extra = await db.get('SELECT * FROM users WHERE account_of = ?', [demo.id]); if (extra) assert.equal(await H.pilotBlocks(db, live, extra), false);
  await H.saveSettings(db, { pilot_people: '' });
  // the Terms page quotes the numbers in Settings
  const pub = (await person().get('/public')).j;
  assert.deepEqual([pub.terms.pause_day, pub.terms.lock_day, pub.terms.card_pct, pub.terms.ach_pct], [14, 30, 4, 2]); assert.equal(pub.terms.consent, H.CARD_CONSENT);
});

test('demo sites (Dec 7): a whole site, every page, one link and a 6-digit code from the owner, 5 wrong codes lock the link, a block shuts every page at once', async () => {
  const R = await import('../review.js');
  const site = R.listSites()[0]; assert.ok(site, 'a demo site is installed'); assert.ok(site.pages.length >= 2);
  const owner = person(); await owner.signIn('office@example.com');
  await goodStanding('sam@example.com');
  const sam = (await db.get("SELECT id FROM users WHERE email = 'sam@example.com'")).id;
  assert.ok((await owner.get('/office/sites')).j.sites.some((x) => x.key === site.key), 'the office can pick it from a list');
  assert.equal((await owner.post(`/office/clients/${sam}/demos`, { site: 'no-such-site-here' })).status, 400);
  const made = await owner.post(`/office/clients/${sam}/demos`, { site: site.key, hours: 24 }); assert.equal(made.status, 200, JSON.stringify(made.j));
  const id = made.j.id; const t = made.j.link.split('/').pop();
  assert.equal((await db.get('SELECT code_hash FROM demo_links WHERE demo_id = ? AND revoked = 0', [id])).code_hash.includes(made.j.code), false, 'the code is never kept as typed');
  // wrong codes count down, then the link locks; a new link and code from the owner works and the old link is dead
  const guess = person();
  for (let i = 0; i < 5; i++) assert.equal((await guess.post('/auth/review/code', { t, code: made.j.code === '000000' ? '111111' : '000000' })).status, 401);
  assert.equal((await guess.post('/auth/review/code', { t, code: made.j.code })).status, 429, 'five wrong codes lock that link, even for the right code');
  const fresh = await owner.post(`/office/demos/${id}/code`); assert.match(fresh.j.code, /^\d{6}$/);
  assert.equal((await person().post('/auth/review/code', { t, code: made.j.code })).status, 404, 'the old link stops working');
  const v = person(); const t2 = fresh.j.link.split('/').pop();
  const ok = await v.post('/auth/review/code', { t: t2, code: fresh.j.code }); assert.equal(ok.status, 200); assert.equal(ok.j.demo_id, id);
  for (const p of ['/home', '/devices', '/invoices', '/demos']) assert.equal((await v.get(p)).status, 403, p + ' stays out of reach');
  // every page of the site comes through the pass, with the pointing helper; nothing outside the site's own pages does
  const view = await v.get('/demos/' + id); assert.ok(view.j.site_url); assert.equal(view.j.site_pages.length, site.pages.length);
  const gate = base + view.j.site_url.replace('/api/hub?__p=', '/api/hub/');
  for (const pg of site.pages) {
    const r = await fetch(gate + pg.file); const html = await r.text();
    assert.equal(r.status, 200, pg.file); assert.match(r.headers.get('content-security-policy'), /^sandbox allow-scripts;/);
    assert.ok(html.includes(`<base href="/hub-sites/${site.key}/">`) && html.includes('piets-rv'), pg.file + ' carries the helper and finds its own pictures');
  }
  assert.equal((await fetch(gate + 'secret.html')).status, 404); const up = await fetch(gate + '..%2Fsites.json'); assert.notEqual(up.status, 200); assert.ok(!(await up.text()).includes(site.key), 'no way up out of the site');
  assert.equal((await fetch(gate.replace(/\.[0-9a-f]{40}\//, '.' + '0'.repeat(40) + '/') + 'index.html')).status, 404, 'a forged pass opens nothing');
  // a note on page two keeps its page; Send reaches the office
  assert.equal((await v.post(`/demos/${id}/notes`, { kind: 'spot', what: 'Text', spot: { sel: 'h1', x: 50, y: 50, tag: 'h1', page: site.pages[1].file }, excerpt: 'x', body: 'Change this headline please' })).status, 200);
  assert.equal((await v.post(`/demos/${id}/notes`, { kind: 'missing', body: 'Our office hours are missing' })).status, 200);
  assert.equal((await v.post(`/demos/${id}/send`)).j.count, 2);
  const off = (await owner.get('/office/demos/' + id)).j; assert.equal(off.notes.length, 2); assert.equal(off.notes.find((n) => n.kind === 'spot').spot.page, site.pages[1].file);
  assert.ok(off.site_url, 'the office sees the same site'); assert.equal((await fetch(base + off.site_url.replace('/api/hub?__p=', '/api/hub/') + 'index.html')).status, 200, 'the office pass opens the site too');
  // block: every page and the notes stop at once
  assert.equal((await owner.post(`/office/demos/${id}/block`, { on: true })).status, 200);
  assert.equal((await fetch(gate + 'index.html')).status, 404); assert.equal((await v.post(`/demos/${id}/notes`, { kind: 'add', body: 'Let me back in' })).status, 403);
  assert.equal((await person().post('/auth/review/code', { t: t2, code: fresh.j.code })).status, 403, 'the link and code do nothing while blocked');
  assert.equal((await db.get('SELECT html FROM demos WHERE id = ?', [id])).html, '', 'the site files themselves are never changed by the hub');
});

test('upload any demo site (Dec 7): owner only, pages only through the pass, files by piece, videos play in pieces, bad names refused', async () => {
  const owner = person(); await owner.signIn('office@example.com');
  const sam = (await db.get("SELECT id FROM users WHERE email = 'sam@example.com'")).id;
  await goodStanding('sam@example.com');
  const client = person(); await client.signIn('sam@example.com');
  assert.ok([403, 404].includes((await client.post('/office/site-uploads', { title: 'Nope' })).status), 'a client cannot upload'); assert.equal((await db.get("SELECT COUNT(*) n FROM hub_sites WHERE title = 'Nope'")).n, 0);
  assert.equal((await owner.post('/office/site-uploads', { title: '' })).status, 400, 'it needs a name');
  const st = await owner.post('/office/site-uploads', { title: 'Test Bakery' }); assert.equal(st.status, 200); const key = st.j.key;
  const put = (path, text, seq = 0) => owner.post(`/office/site-uploads/${key}/file`, { path, seq, data: Buffer.from(text).toString('base64') });
  assert.equal((await put('index.html', '<html><head><title>Test Bakery | Home</title></head><body><h1>Fresh Bread</h1><img src="img/a.svg"></body></html>')).status, 200);
  assert.equal((await put('menu.html', '<html><head><title>Menu | Test Bakery</title></head><body><h1>Menu</h1></body></html>')).status, 200);
  assert.equal((await put('img/a.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>')).status, 200);
  for (const bad of ['../x.png', 'a/../../x.png', 'a//b.png', 'ok/<x>.png', '']) assert.equal((await put(bad, 'x')).status, 400, 'refused: ' + bad);
  const vid = Buffer.alloc(1200000, 7); // a 1.2 MB "video" in three pieces
  for (let i = 0; i < 3; i++) assert.equal((await owner.post(`/office/site-uploads/${key}/file`, { path: 'film/clip.mp4', seq: i, data: vid.subarray(i * 500000, (i + 1) * 500000).toString('base64') })).status, 200);
  assert.equal((await owner.post(`/office/site-uploads/${key}/file`, { path: 'big.png', seq: 9, data: 'AA==' })).status, 400, 'a picture over 4 MB is refused');
  assert.equal((await fetch(base + `/api/hub/sitefile/${key}/img/a.svg`)).status, 404, 'nothing is served until the upload is finished');
  const done = await owner.post(`/office/site-uploads/${key}/done`); assert.equal(done.status, 200, JSON.stringify(done.j)); assert.equal(done.j.pages, 2);
  const sites = (await owner.get('/office/sites')).j.sites; assert.ok(sites.some((x) => x.key === key && x.title === 'Test Bakery' && x.pages === 2), 'it shows in the office list');
  const svg = await fetch(base + `/api/hub/sitefile/${key}/img/a.svg`); assert.equal(svg.status, 200); assert.match(svg.headers.get('content-type'), /svg/);
  assert.equal((await fetch(base + `/api/hub/sitefile/${key}/index.html`)).status, 404, 'a page never comes as a plain file');
  assert.equal((await fetch(base + `/api/hub/sitefile/${key}/..%2F..%2Fpackage.json`)).status, 404);
  const whole = await fetch(base + `/api/hub/sitefile/${key}/film/clip.mp4`); assert.equal(whole.status, 200); assert.equal((await whole.arrayBuffer()).byteLength, 1200000);
  const part = await fetch(base + `/api/hub/sitefile/${key}/film/clip.mp4`, { headers: { range: 'bytes=600000-' } });
  assert.equal(part.status, 206); assert.equal(part.headers.get('content-range'), 'bytes 600000-1199999/1200000'); assert.equal((await part.arrayBuffer()).byteLength, 600000);
  assert.equal((await fetch(base + `/api/hub/sitefile/${key}/film/clip.mp4`, { headers: { range: 'bytes=5000000-' } })).status, 416);
  // add it as a demo: every page through the pass, pictures from the uploaded files
  const made = await owner.post(`/office/clients/${sam}/demos`, { site: key, hours: 24 }); assert.equal(made.status, 200, JSON.stringify(made.j));
  const v = person(); const ok = await v.post('/auth/review/code', { t: made.j.link.split('/').pop(), code: made.j.code }); assert.equal(ok.status, 200);
  const view = (await v.get('/demos/' + made.j.id)).j; assert.equal(view.site_pages.length, 2);
  const gate = base + view.site_url.replace('/api/hub?__p=', '/api/hub/');
  const home = await (await fetch(gate + 'index.html')).text(); assert.ok(home.includes(`<base href="/hub-files/${key}/">`) && home.includes('Fresh Bread') && home.includes('piets-rv'));
  assert.equal((await fetch(gate + 'menu.html')).status, 200); assert.equal((await fetch(gate + 'nope.html')).status, 404);
  assert.equal((await owner.post(`/office/site-uploads/${key}/file`, { path: 'late.png', data: 'AA==' })).status, 404, 'a finished site takes no more files');
});

test('Jan 2 2027: demos shut at the pause (day 14), not at the full lock (day 30): list, page, notes, passes already held, link and code; Billing and Support stay open; paying opens them again', async () => {
  const R = await import('../review.js');
  const owner = person(); await owner.signIn('office@example.com');
  const made = await owner.post('/office/clients', { first_name: 'Dana', last_name: 'Reed', company: 'Example Bakery', phone: '631-555-0411', email: 'dana@example.com' });
  assert.equal(made.status, 200, JSON.stringify(made.j)); const id = made.j.id;
  const dana = person(); await dana.acceptInvite(made.j.invite, 'Dana-Reed-Bakery-7');
  const page = '<!doctype html><html><head><title>Bakery</title></head><body><h1 id="h">Fresh Every Morning</h1></body></html>';
  const one = await owner.post(`/office/clients/${id}/demos`, { title: 'Bakery Page', html: page, hours: 24 }); assert.equal(one.status, 200, JSON.stringify(one.j));
  const site = R.listSites().find((x) => !x.uploaded); assert.ok(site, 'the built-in demo site is there');
  const whole = await owner.post(`/office/clients/${id}/demos`, { site: site.key, hours: 24 }); assert.equal(whole.status, 200, JSON.stringify(whole.j));
  const t = one.j.link.split('/').pop();
  const pageOf = (pass) => fetch(`${base}/api/hub/demo-page?t=${encodeURIComponent(pass)}`);
  const gateOf = (url) => base + url.replace('/api/hub?__p=', '/api/hub/');

  // in good standing: both demos open, by sign-in and by link and code
  let v1 = (await dana.get('/demos/' + one.j.id)).j; assert.deepEqual([v1.closed, v1.paused, v1.demo.state], [false, false, 'open']); assert.ok(v1.page);
  let v2 = (await dana.get('/demos/' + whole.j.id)).j; assert.ok(v2.site_url);
  const pass = v1.page; const gate = gateOf(v2.site_url);
  assert.equal((await pageOf(pass)).status, 200); assert.equal((await fetch(gate + 'index.html')).status, 200);
  const visitor = person(); assert.equal((await visitor.post('/auth/review/code', { t, code: one.j.code })).status, 200);
  assert.equal((await visitor.get('/demos/' + one.j.id)).j.closed, false);
  assert.equal((await dana.post(`/demos/${one.j.id}/notes`, { kind: 'missing', body: 'Please add our hours' })).status, 200);

  // a bill goes unpaid. Day 13: late, still open. Day 14: paused, and every demo shuts the same second
  const inv = await owner.post(`/office/clients/${id}/invoices`, { title: 'Website deposit', items: [{ what: 'Website deposit', amount: 300 }], send: true });
  const age = async (n) => { await db.run('UPDATE invoices SET due_date = ? WHERE id = ?', [daysAgo(n), inv.j.id]); return (await (await fetch(base + '/api/hub/cron/billing')).json()); };
  await age(13);
  assert.deepEqual((await dana.get('/home')).j.demos.map((d) => d.state), ['open', 'open'], 'late but not paused: demos stay open');
  assert.equal((await pageOf(pass)).status, 200);
  assert.equal((await age(14)).paused, 1);
  const acct = (await dana.get('/me')).j.account; assert.deepEqual([acct.paused, acct.locked, acct.days_to_lock], [true, false, 16], 'paused on day 14, the full lock is still 16 days away');

  const home = (await dana.get('/home')).j;
  assert.deepEqual(home.demos.map((d) => [d.state, d.state_name]), [['paused', 'Paused'], ['paused', 'Paused']], 'Home shows the demos as Paused, with no way in');
  assert.deepEqual((await dana.get('/demos')).j.demos.map((d) => d.state), ['paused', 'paused']);
  v1 = (await dana.get('/demos/' + one.j.id)).j;
  assert.deepEqual([v1.ok, v1.closed, v1.paused, v1.demo.state, v1.page, v1.notes.length], [true, true, true, 'paused', '', 0], 'the demo screen is closed: no page pass, no notes');
  v2 = (await dana.get('/demos/' + whole.j.id)).j; assert.deepEqual([v2.closed, v2.paused, v2.site_url], [true, true, undefined], 'a whole demo site is closed too');
  for (const [p, b] of [['notes', { kind: 'add', body: 'Let me back in' }], ['send', {}], ['suggest', { html: page }]]) {
    const r = await dana.post(`/demos/${one.j.id}/${p}`, b); assert.equal(r.status, 403, p); assert.match(r.j.error, /paused/);
  }
  assert.equal((await pageOf(pass)).status, 404, 'the page pass handed out before the pause stops working');
  assert.equal((await fetch(gate + 'index.html')).status, 404, 'so does the 6-hour pass of a whole demo site');
  // the link and code: the sign-in made before the pause sees the closed screen; the link and code do nothing until the bill is paid
  const seen = (await visitor.get('/demos/' + one.j.id)).j; assert.deepEqual([seen.closed, seen.paused], [true, true]);
  assert.equal((await visitor.post(`/demos/${one.j.id}/notes`, { kind: 'add', body: 'Still here' })).status, 403);
  const info = (await person().get('/auth/review?t=' + t)).j; assert.deepEqual([info.open, info.paused], [false, true]);
  const shut = await person().post('/auth/review/code', { t, code: one.j.code }); assert.equal(shut.status, 403); assert.match(shut.j.error, /paused until the bill/);
  assert.equal((await db.get('SELECT code_tries FROM demo_links WHERE demo_id = ? AND revoked = 0', [one.j.id])).code_tries, 0, 'a refused try while paused is not counted as a wrong code');
  // Billing and Support always stay open
  assert.equal((await dana.get('/invoices')).status, 200); assert.equal((await dana.get('/invoices/' + inv.j.id)).status, 200);
  assert.equal((await dana.post('/tickets', { about: 'Billing', subject: 'Paying Monday', body: 'Can you hold the demo?' })).status, 200); assert.equal((await dana.get('/tickets')).status, 200);
  // the office still sees the demo as it is, and is told why the client cannot get in
  const off = (await owner.get('/office/demos/' + one.j.id)).j; assert.deepEqual([off.demo.state, off.client_paused], ['open', true]);
  assert.equal((await pageOf(off.page)).status, 200, 'the office pass still opens the page');
  assert.equal((await owner.get(`/office/clients/${id}/demos`)).j.account_paused, true);
  // no "closes soon" message for a demo the client cannot open
  const c = H.config(process.env);
  await db.run('UPDATE demos SET open_until = ?, reminded_at = NULL WHERE id = ?', [new Date(Date.now() + 2 * 3600000).toISOString(), one.j.id]);
  await R.remindDemos(db, c); assert.equal((await db.get('SELECT reminded_at FROM demos WHERE id = ?', [one.j.id])).reminded_at, null);

  // paying turns the demos back on at once, where time is left
  await owner.post(`/office/invoices/${inv.j.id}/payment`, { amount: 300, method: 'Check', reference: '2201' });
  assert.equal((await dana.get('/me')).j.account.paused, false);
  v1 = (await dana.get('/demos/' + one.j.id)).j; assert.deepEqual([v1.closed, v1.paused, v1.demo.state], [false, false, 'open']); assert.equal((await pageOf(v1.page)).status, 200);
  assert.equal((await pageOf(pass)).status, 200, 'the earlier pass works again while its own 30 minutes last');
  assert.equal((await person().post('/auth/review/code', { t, code: one.j.code })).status, 200, 'the link and code open the demo again');
  await R.remindDemos(db, c); assert.ok((await db.get('SELECT reminded_at FROM demos WHERE id = ?', [one.j.id])).reminded_at, 'the reminder goes out once they are back on');
  // a pause by the office (any reason) shuts demos the same way
  await owner.post(`/office/clients/${id}/pause`, { reason: 'contract ended' });
  assert.deepEqual([(await dana.get('/demos/' + one.j.id)).j.closed, (await pageOf(v1.page)).status], [true, 404]);
  await owner.post(`/office/clients/${id}/unpause`); assert.equal((await dana.get('/demos/' + one.j.id)).j.closed, false);
});

test('Jan 2 2027 security: demo site files never open as live pages on the website address: /hub-files/ and /hub-sites/ carry the one header; demo pages keep their own box', async () => {
  const fs = await import('node:fs'); const R = await import('../review.js');
  const owner = person(); await owner.signIn('office@example.com');
  const st = await owner.post('/office/site-uploads', { title: 'Header Check' }); assert.equal(st.status, 200); const key = st.j.key;
  const put = (path, text, seq = 0) => owner.post(`/office/site-uploads/${key}/file`, { path, seq, data: Buffer.from(text).toString('base64') });
  assert.equal((await put('index.html', '<html><head><title>Header Check</title></head><body><img src="img/logo.svg"></body></html>')).status, 200);
  assert.equal((await put('img/logo.svg', '<svg xmlns="http://www.w3.org/2000/svg"><script>fetch("/api/hub/office/clients")</script></svg>')).status, 200);
  assert.equal((await put('data/feed.xml', '<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml"><script>1</script></html>')).status, 200);
  assert.equal((await put('css/site.css', 'body{margin:0}')).status, 200);
  const clip = Buffer.alloc(900000, 3); for (let i = 0; i < 2; i++) assert.equal((await owner.post(`/office/site-uploads/${key}/file`, { path: 'film/clip.mp4', seq: i, data: clip.subarray(i * 450000, (i + 1) * 450000).toString('base64') })).status, 200);
  assert.equal((await owner.post(`/office/site-uploads/${key}/done`)).status, 200);
  // every file of an uploaded demo site, by the hub's own address and by the public /hub-files/ address, whole or in pieces
  for (const f of ['img/logo.svg', 'data/feed.xml', 'css/site.css', 'film/clip.mp4']) {
    for (const url of [`/api/hub/sitefile/${key}/${f}`, `/hub-files/${key}/${f}`]) {
      const r = await fetch(base + url); assert.equal(r.status, 200, url);
      assert.equal(r.headers.get('content-security-policy'), 'sandbox', url + ' is boxed in');
      assert.equal(r.headers.get('x-content-type-options'), 'nosniff', url);
    }
  }
  assert.match((await fetch(base + `/hub-files/${key}/img/logo.svg`)).headers.get('content-type'), /svg/, 'a picture is still a picture for the pages that use it');
  const part = await fetch(base + `/hub-files/${key}/film/clip.mp4`, { headers: { range: 'bytes=100-199' } }); assert.equal(part.status, 206); assert.equal(part.headers.get('content-security-policy'), 'sandbox');
  const past = await fetch(base + `/hub-files/${key}/film/clip.mp4`, { headers: { range: 'bytes=5000000-' } }); assert.equal(past.status, 416); assert.equal(past.headers.get('content-security-policy'), 'sandbox');
  assert.equal((await fetch(base + `/hub-files/${key}/index.html`)).status, 404, 'a page still never comes as a plain file');
  // the built-in demo sites: the website host serves them, by the rule in vercel.json (this computer's server follows the same rule)
  const site = R.listSites().find((x) => !x.uploaded);
  const logo = await fetch(base + `/hub-sites/${site.key}/img/piets-logo.svg`); assert.equal(logo.status, 200);
  assert.equal(logo.headers.get('content-security-policy'), 'sandbox'); assert.match(logo.headers.get('content-type'), /svg/); assert.equal(logo.headers.get('access-control-allow-origin'), '*');
  const rules = JSON.parse(fs.readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8')).headers;
  for (const source of ['/hub-sites/(.*)', '/hub-files/(.*)']) {
    const rule = rules.find((x) => x.source === source); assert.ok(rule, source + ' has a header rule on the website host');
    assert.deepEqual(rule.headers.filter((h) => h.key.toLowerCase() === 'content-security-policy').map((h) => h.value), ['sandbox'], source);
  }
  assert.deepEqual(R.FILE_BOX, { 'content-security-policy': 'sandbox' });
  // the pages themselves keep their own, stronger box (scripts run, but in an empty origin that cannot reach the hub)
  await goodStanding('demo@example.com');
  const made = await owner.post(`/office/clients/${(await db.get("SELECT id FROM users WHERE email = 'demo@example.com'")).id}/demos`, { site: key, hours: 24 });
  const v = person(); await v.post('/auth/review/code', { t: made.j.link.split('/').pop(), code: made.j.code });
  const view = (await v.get('/demos/' + made.j.id)).j; const pg = await fetch(base + view.site_url.replace('/api/hub?__p=', '/api/hub/') + 'index.html');
  assert.equal(pg.status, 200); assert.match(pg.headers.get('content-security-policy'), /^sandbox allow-scripts; default-src 'none'/);
});

test('Jan 2 2027: the health page says if Square is connected: which settings are missing, whether Square itself accepts them, never a key or an ID', async () => {
  // practice mode (this test run, and every preview): Square is not used
  const r = await (await fetch(base + '/api/hub/health')).json();
  assert.deepEqual([r.ok, r.square.connected, r.square.taking_payments, r.square.missing], [true, false, false, []]); assert.match(r.square.state, /practice mode/);
  // live mode, against a stand-in Square on this computer (no real account is touched)
  const http = await import('node:http'); let calls = 0; let answer = 200;
  const fake = http.createServer((req, res) => {
    calls++; const send = (code, j) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(j)); };
    if (req.headers.authorization !== 'Bearer sq-secret-token') return send(401, { errors: [{ category: 'AUTHENTICATION_ERROR', code: 'UNAUTHORIZED' }] });
    if (req.url !== '/v2/locations/LOC-SECRET-1' || answer === 404) return send(404, { errors: [{ code: 'NOT_FOUND' }] });
    if (answer === 500) return send(500, {});
    send(200, { location: { id: 'LOC-SECRET-1', name: 'Piets', status: 'ACTIVE', capabilities: ['CREDIT_CARD_PROCESSING', 'AUTOMATIC_TRANSFERS'], merchant_id: 'MERCHANT-SECRET' } });
  });
  await new Promise((ok) => fake.listen(0, '127.0.0.1', ok));
  const env = { SQUARE_ACCESS_TOKEN: 'sq-secret-token', SQUARE_APP_ID: 'sq0idp-secret-app', SQUARE_LOCATION_ID: 'LOC-SECRET-1', SQUARE_WEBHOOK_SIGNATURE_KEY: 'hook-secret' };
  const live = (over = {}) => ({ ...H.config(process.env), practice: false, square: { token: 'sq-secret-token', base: `http://127.0.0.1:${fake.address().port}`, location: 'LOC-SECRET-1', app: 'sq0idp-secret-app', sdk: 'x', hook: 'hook-secret', hookUrl: 'x', ...over } });
  try {
    await H.saveSettings(db, { square_pay: '0' }); H.squareHealthForget();
    // nothing set, then half set: it names the settings that are missing and never asks Square
    let s = await H.squareHealth(db, { ...H.config(process.env), practice: false, square: null }, {});
    assert.deepEqual([s.connected, s.missing, s.mode], [false, ['SQUARE_ACCESS_TOKEN', 'SQUARE_APP_ID', 'SQUARE_LOCATION_ID'], 'live']); assert.match(s.state, /^not set up/);
    s = await H.squareHealth(db, live({ app: '', location: '' }), { SQUARE_ACCESS_TOKEN: 'sq-secret-token' });
    assert.deepEqual([s.connected, s.missing], [false, ['SQUARE_APP_ID', 'SQUARE_LOCATION_ID']]); assert.match(s.state, /^not finished: SQUARE_APP_ID, SQUARE_LOCATION_ID missing/); assert.equal(calls, 0);
    // all three set and Square says yes: connected; payments are taken only once the owner's switch is on
    s = await H.squareHealth(db, live(), env);
    assert.deepEqual([s.connected, s.cards, s.location_active, s.bank_notices, s.pay_switch, s.taking_payments, s.missing], [true, true, true, true, false, false, []]); assert.match(s.state, /^connected/); assert.equal(calls, 1);
    await H.saveSettings(db, { square_pay: '1' });
    s = await H.squareHealth(db, live(), env); assert.deepEqual([s.connected, s.pay_switch, s.taking_payments], [true, true, true]);
    assert.equal(calls, 1, 'Square is asked once, then the answer is kept for 10 minutes: the public page cannot be used to hammer Square');
    const shown = JSON.stringify(s); for (const secret of ['sq-secret-token', 'sq0idp-secret-app', 'LOC-SECRET-1', 'hook-secret', 'MERCHANT-SECRET']) assert.equal(shown.includes(secret), false, 'the health page never shows ' + secret);
    assert.equal('retry' in s, false);
    // a wrong access token, a wrong location, Square down: not connected, in plain words
    H.squareHealthForget(); s = await H.squareHealth(db, live({ token: 'sq-old-token' }), env); assert.deepEqual([s.connected, s.taking_payments], [false, false]); assert.match(s.state, /said no to the access token/);
    H.squareHealthForget(); s = await H.squareHealth(db, live({ location: 'LOC-OTHER' }), env); assert.equal(s.connected, false); assert.match(s.state, /does not know this location/);
    H.squareHealthForget(); answer = 500; s = await H.squareHealth(db, live(), env); assert.equal(s.connected, false); assert.match(s.state, /try again in a minute/);
    H.squareHealthForget(); s = await H.squareHealth(db, live({ base: 'http://127.0.0.1:9' }), env); assert.equal(s.connected, false); assert.match(s.state, /did not answer in time/);
    assert.equal((await H.squareHealth(db, live(), { ...env, SQUARE_ENV: 'sandbox' })).mode, 'sandbox (test)');
  } finally { fake.close(); H.squareHealthForget(); await H.saveSettings(db, { square_pay: '0' }); }
});

// ---------- Jan 2 2027: ONE sign-in for everybody, and the reseller (VAR) level ----------
const uid = async (email) => (await db.get('SELECT id FROM users WHERE email = ?', [email])).id;
const inviteLink = async (userId) => /https?:\/\/\S+\/hub\/welcome\/[\w-]+/.exec((await db.get("SELECT body FROM outbox WHERE user_id = ? AND kind = 'invite' ORDER BY id DESC LIMIT 1", [userId])).body)[0];
const stepExpire = (userId) => db.run('UPDATE sessions SET stepup_until = NULL WHERE user_id = ?', [userId]); // the 5 minutes after a sign-in code are over
const stepUp = async (p) => { const s = await p.post('/step/send', { channel: 'sms' }); assert.ok(s.j.practice_code); assert.equal((await p.post('/step/check', { code: s.j.practice_code })).status, 200); };
// what a reseller must never be sent: money, bills, prices, private notes, keys
const MONEY_KEYS = /"(owes_cents|total_cents|left_cents|paid_cents|amount_cents|open_invoices|late_days|days_left|days_to_lock|hold_until|invoices|plans|payments|saved_card|card_brand|card_last4|card_consent_at|square_id|pause_reason|notes_private|need|live_url|portal_url|net_conn|conn|login_secret|wifi_secret|guest_secret|pw_hash)"\s*:/;
const OWNER_ONLY_WORDS = /Example private note|opening rate|spare recorder|cable run on the next visit|9900|99\.00|123\.45|INV-\d/;
const clean = (label, j) => { const t = JSON.stringify(j); assert.doesNotMatch(t, MONEY_KEYS, label + ': no money, bills, private notes or keys'); assert.doesNotMatch(t, OWNER_ONLY_WORDS, label + ': nothing the owner keeps to himself'); };

test('Jan 2 2027: ONE sign-in for everybody: the account decides what opens (client, reseller, tech, owner); a reseller gives a code every time; a reseller the owner shut off is out at once', async () => {
  await goodStanding('demo@example.com');
  // the same address and the same two boxes for all four kinds of account; nobody says what they are
  for (const [id, want] of [['631-555-0100', { office: false, owner: false, reseller: false }], ['631-555-0110', { office: false, owner: false, reseller: true }], ['reseller@example.com', { office: false, owner: false, reseller: true }],
    ['tech@example.com', { office: true, owner: false, reseller: false }], ['office@example.com', { office: true, owner: true, reseller: false }]]) {
    const p = person(); const done = await p.signIn(id); const me = (await p.get('/me')).j;
    assert.deepEqual({ office: me.office, owner: me.owner, reseller: me.reseller }, want, id);
    assert.deepEqual({ office: !!done.office, reseller: !!done.reseller }, { office: want.office, reseller: want.reseller }, 'the finished sign-in says where to go: ' + id);
  }
  // a reseller holds the key to their clients: a code at every sign-in, also on a device they ticked Remember on
  const r = person(); const first = await r.post('/auth/login', { identifier: 'reseller@example.com', password: PW });
  assert.deepEqual([first.j.need_code, first.j.every, first.j.office], [true, true, false]);
  const s = await r.post('/auth/code/send', { channel: 'sms' }); const v = await r.post('/auth/code/check', { code: s.j.practice_code, remember: true }); assert.equal(v.status, 200); assert.equal(v.j.reseller, true);
  assert.equal((await r.get('/me')).j.user.name, 'Riley Stone');
  await r.post('/auth/signout'); assert.equal((await r.get('/me')).status, 401);
  assert.equal((await r.post('/auth/login', { identifier: 'reseller@example.com', password: PW })).j.need_code, true, 'a remembered device does not skip the code for a reseller');
  // a wrong password reads the same for a reseller as for anyone
  assert.equal((await person().post('/auth/login', { identifier: 'reseller@example.com', password: 'Not-The-One-1' })).status, 401);
  await db.run('UPDATE users SET fails = 0, locked_until = NULL WHERE email = ?', ['reseller@example.com']);

  // the owner shuts a reseller off: every session of theirs dies the same second, and the right password opens nothing
  const owner = person(); await owner.signIn('office@example.com'); const riley = await uid('reseller@example.com');
  const live = person(); await live.signIn('reseller@example.com'); assert.equal((await live.get('/reseller/clients')).status, 200);
  const tech = person(); await tech.signIn('tech@example.com');
  assert.equal((await tech.post(`/office/resellers/${riley}`, { on: false })).status, 403, 'a tech cannot shut a reseller off');
  const off = await owner.post(`/office/resellers/${riley}`, { on: false }); assert.equal(off.status, 200); assert.equal(off.j.on, false);
  assert.equal((await live.get('/reseller/clients')).status, 401); assert.equal((await live.get('/me')).status, 401);
  const shut = await person().post('/auth/login', { identifier: 'reseller@example.com', password: PW }); assert.equal(shut.status, 403); assert.match(shut.j.error, /switched off/); assert.match(shut.j.error, /631-871-5957/);
  // even a session made some other way is dead while they are off
  const C = H.config(process.env); const sneak = await (await import('../auth.js')).startSession(db, C, await db.get('SELECT * FROM users WHERE id = ?', [riley]), {});
  const ghost = person(); ghost.jar.hub_s = sneak.token; assert.equal((await ghost.get('/reseller/clients')).status, 401);
  // turning one back on hands a key back: it asks the owner for one more code
  await stepExpire(await uid('office@example.com'));
  const asks = await owner.post(`/office/resellers/${riley}`, { on: true }); assert.equal(asks.status, 428); assert.equal(asks.j.need_code, true);
  assert.equal((await db.get('SELECT status FROM users WHERE id = ?', [riley])).status, 'off');
  await stepUp(owner); assert.equal((await owner.post(`/office/resellers/${riley}`, { on: true })).j.on, true);
  const back = person(); await back.signIn('reseller@example.com'); assert.equal((await back.get('/reseller/clients')).status, 200);
});

test('Jan 2 2027: the reseller level: a reseller adds and manages only their own clients (devices, Wi-Fi, demos, tickets); tickets go to them first; paid or late only; the owner sees all, steps in, moves a client', async () => {
  const owner = person(); await owner.signIn('office@example.com'); const ownerId = await uid('office@example.com');
  const riley = person(); await riley.signIn('reseller@example.com'); const rileyId = await uid('reseller@example.com');
  const morgan = person(); await morgan.signIn('reseller2@example.com'); const morganId = await uid('reseller2@example.com');
  const jordanId = await uid('jordan@example.com'); const caseyId = await uid('casey@example.com'); const averyId = await uid('avery@example.com');
  const officeNotes = async () => (await db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'office' AND user_id = ?", [ownerId])).n;
  const rileyNotes = async () => (await db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'office' AND user_id = ?", [rileyId])).n;

  // their own clients, and nobody else's: paid or late, never an amount
  const list = (await riley.get('/reseller/clients')).j; clean('the list', list);
  assert.deepEqual(list.clients.map((x) => x.name).sort(), ['Casey Diaz', 'Jordan Lee']);
  assert.deepEqual(list.clients.map((x) => [x.name, x.standing.label]).sort(), [['Casey Diaz', 'Late'], ['Jordan Lee', 'Paid']]);
  assert.deepEqual((await morgan.get('/reseller/clients')).j.clients.map((x) => x.name), ['Avery Chen']);
  assert.equal((await riley.get('/me')).j.tickets_open, 1, 'the bill question does not count for the reseller');
  // one client, up close: devices, tickets and demos; no bills, no owner notes, no bill question, no waiting new version
  const page = (await riley.get('/reseller/clients/' + jordanId)).j; clean('the client page', page);
  assert.deepEqual(page.devices.map((d) => d.label).sort(), ['Bakery Wi-Fi', 'Bakery cameras']); assert.equal(page.devices.find((d) => d.kind === 'recorder').serial, 'EXAMPLE0000002210');
  assert.deepEqual(page.tickets.map((t) => t.about), ['Wi-Fi and network']); assert.equal(page.demos.length, 1); assert.equal(page.standing.label, 'Paid');
  // a ticket: the private office note is not there, and a bill question is not theirs to open
  const tk = page.tickets[0].id; const thread = (await riley.get('/reseller/tickets/' + tk)).j; clean('the ticket', thread);
  assert.deepEqual(thread.ticket.messages.map((m) => m.who), ['client', 'piets']); assert.equal(thread.ticket.messages.every((m) => !m.private), true);
  const billQ = (await db.get("SELECT id FROM tickets WHERE user_id = ? AND about = 'Billing'", [jordanId])).id;
  assert.equal((await riley.get('/reseller/tickets/' + billQ)).status, 404); assert.equal((await riley.post(`/reseller/tickets/${billQ}/reply`, { body: 'hi' })).status, 404);
  assert.equal((await riley.get('/reseller/tickets?all=1')).j.tickets.some((t) => t.id === billQ), false);
  assert.equal((await owner.get('/office/tickets/' + billQ)).status, 200, 'the office has it');

  // a reseller adds a client: the client gets one setup link, the office is told (Piets does the billing), and the reseller never sees a link, a code or a password
  const o0 = await officeNotes();
  const add = await riley.post('/reseller/clients', { first_name: 'Robin', last_name: 'Park', company: 'Example Cafe', phone: '631-555-0113', town: 'Cutchogue', reseller_id: morganId, role: 'owner', notes_private: 'x' });
  assert.equal(add.status, 200); assert.deepEqual(Object.keys(add.j).sort(), ['id', 'ok'], 'no link comes back');
  const robin = await db.get('SELECT * FROM users WHERE id = ?', [add.j.id]); assert.deepEqual([robin.role, robin.reseller_id, robin.notes_private], ['client', rileyId, '']);
  assert.equal(await officeNotes(), o0 + 1); assert.match((await db.get("SELECT body FROM outbox WHERE kind = 'office' AND user_id = ? ORDER BY id DESC LIMIT 1", [ownerId])).body, /Reseller Riley Stone \(Example Install Co\) added a client: Robin Park, Example Cafe/);
  const o9 = await officeNotes(); const dup = await riley.post('/reseller/clients', { first_name: 'Dup', phone: '631-555-0100' });
  assert.equal(dup.status, 409, 'a number already on an account cannot be used'); assert.match(dup.j.error, /already in the hub, so Piets has to add this one\. The office was told\. Stuck\? Call or text 631-871-5957\.$/);
  assert.doesNotMatch(JSON.stringify(dup.j), /Demo Customer|Example Deli/, 'the reseller is never told whose number it is');
  assert.equal(await officeNotes(), o9 + 1); assert.match((await db.get("SELECT body FROM outbox WHERE kind = 'office' AND user_id = ? ORDER BY id DESC LIMIT 1", [ownerId])).body, /Reseller Riley Stone \(Example Install Co\) tried to add Dup with 631-555-0100\. It is already on the account of Demo Customer, so nothing was added\./);
  for (let i = 0; i < 4; i++) assert.equal((await riley.post('/reseller/clients', { first_name: 'Dup', email: 'demo@example.com' })).status, 409);
  assert.equal((await riley.post('/reseller/clients', { first_name: 'Dup', phone: '631-555-0103' })).status, 429, 'trying numbers to see who is in the hub stops after 5 in an hour');
  await db.run('DELETE FROM limits WHERE k = ?', [(await import('node:crypto')).createHash('sha256').update('reseller-clash:' + rileyId).digest('hex').slice(0, 40)]); // the hour is over
  assert.equal((await riley.post('/reseller/clients', { first_name: 'No Way In' })).status, 400);
  // before the client first signs in, the reseller can fix a typo in the number; after, it is the client's own
  assert.equal((await riley.post('/reseller/clients/' + robin.id, { first_name: 'Robin', last_name: 'Park', company: 'Example Cafe', town: 'Cutchogue', phone: '631-555-0114', email: '' })).status, 200);
  assert.equal((await riley.post('/reseller/clients/' + robin.id, { first_name: 'Robin', phone: '631-555-0100' })).status, 409);
  assert.equal((await riley.post(`/reseller/clients/${robin.id}/invite`)).status, 200);
  const cafe = person(); await cafe.acceptInvite(await inviteLink(robin.id), 'Cafe-Owner-Pass-1');
  assert.equal((await cafe.get('/me')).j.user.name, 'Robin Park'); assert.equal((await cafe.get('/home')).status, 200);
  const moved = await riley.post('/reseller/clients/' + robin.id, { first_name: 'Robin', phone: '631-555-0115' }); assert.equal(moved.status, 403); assert.match(moved.j.error, /only they can change/);
  assert.equal((await db.get('SELECT phone FROM users WHERE id = ?', [robin.id])).phone, '+16315550114', 'a client who signed in keeps their own sign-in number');
  assert.equal((await riley.post('/reseller/clients/' + robin.id, { first_name: 'Robin', last_name: 'Park-Lee', company: 'Example Cafe', town: 'Cutchogue' })).status, 200, 'name, business and town any time');
  assert.equal((await riley.post(`/reseller/clients/${robin.id}/invite`)).status, 400, 'no setup link for someone who has a password');

  // devices: what a reseller sets is saved; the live view address, private notes, the controller link and the owner's OK are never theirs to set
  const dev = await riley.post(`/reseller/clients/${robin.id}/devices`, { label: 'Cafe cameras', site: 'Main Road cafe', kind: 'recorder', maker: 'invid', serial: 'EXAMPLE0000009001', cameras: 4, status: 'ok', login_user: 'cafeview', login_qr: 'N00000009001',
    login_pass: 'Cafe-Cam-Pass-9', login_consent: true, live_url: 'https://evil.example/frame', notes_private: 'reseller note', portal_url: 'https://evil.example/portal', conn_base: 'https://evil.example', conn_apiKey: 'k', net_allow: true, user_id: averyId });
  assert.equal(dev.status, 200); assert.equal(dev.j.login_error, '');
  let row = await db.get('SELECT * FROM devices WHERE id = ?', [dev.j.id]);
  assert.deepEqual([row.user_id, row.label, row.serial, row.login_user, row.live_url, row.notes_private, row.portal_url, row.net_conn, row.net_allow], [robin.id, 'Cafe cameras', 'EXAMPLE0000009001', 'cafeview', '', '', '', '', 0]);
  assert.ok(row.login_secret && !row.login_secret.includes('Cafe-Cam-Pass-9'), 'the password is scrambled');
  // the saved password: one more code first, then shown, and the look is logged with who looked
  await stepExpire(rileyId); const need = await riley.post(`/reseller/devices/${dev.j.id}/reveal`); assert.equal(need.status, 428);
  await stepUp(riley); const shown = await riley.post(`/reseller/devices/${dev.j.id}/reveal`); assert.equal(shown.j.password, 'Cafe-Cam-Pass-9');
  assert.ok(await db.get("SELECT id FROM log WHERE actor_id = ? AND user_id = ? AND what = 'saw a device password'", [rileyId, robin.id]));
  // and the owner's activity list names the reseller who looked, never the client
  { const lines = (await H.activity(db, { userId: robin.id, limit: 40 })).map((x) => x.text);
    assert.ok(lines.includes('Riley Stone (reseller) looked at a saved device password for Robin Park-Lee'), lines.join(' | ')); assert.ok(!lines.includes('Robin Park-Lee looked at a saved device password'), 'the client did not look'); }
  // Wi-Fi: the owner linked a controller and allowed changes on a network of Riley's client; Riley saves a new Wi-Fi name and password and the link, its key and the OK stay exactly as they were
  const net = (await db.get("SELECT id FROM devices WHERE user_id = ? AND kind = 'network'", [jordanId])).id;
  assert.equal((await owner.post('/office/devices/' + net, { label: 'Bakery Wi-Fi', site: 'Love Lane bakery', kind: 'network', wifi_ssid: 'Example Bakery WiFi', net_brand: 'unifi', conn_base: 'https://controller.example', conn_siteId: 'SITE1', conn_apiKey: 'owner-api-key-1', net_allow: true, portal_url: 'https://unifi.ui.com', notes_private: 'owner device note' })).status, 200);
  const before = await db.get('SELECT net_conn, net_allow, portal_url, notes_private, net_brand FROM devices WHERE id = ?', [net]); assert.equal(before.net_allow, 1); assert.ok(before.net_conn);
  const save = await riley.post('/reseller/devices/' + net, { label: 'Bakery Wi-Fi', site: 'Love Lane bakery', kind: 'network', wifi_ssid: 'Bakery Guests Welcome', wifi_pass: 'New-WiFi-Pass-77', net_brand: 'omada', conn_base: 'https://evil.example', conn_apiKey: 'stolen', net_allow: false, portal_url: 'https://evil.example', notes_private: 'wiped?' });
  assert.equal(save.status, 200);
  const after = await db.get('SELECT net_conn, net_allow, portal_url, notes_private, net_brand, wifi_ssid FROM devices WHERE id = ?', [net]);
  assert.deepEqual([after.net_conn, after.net_allow, after.portal_url, after.notes_private, after.net_brand, after.wifi_ssid], [before.net_conn, 1, before.portal_url, 'owner device note', 'unifi', 'Bakery Guests Welcome']);
  assert.equal(H.connOf(H.config(process.env), await db.get('SELECT * FROM devices WHERE id = ?', [net])).base, 'https://controller.example');
  const wifi = await riley.post(`/reseller/devices/${net}/wifi`); assert.equal(wifi.j.password, 'New-WiFi-Pass-77');
  clean('the client page after the owner added notes and a controller', (await riley.get('/reseller/clients/' + jordanId)).j);

  // tickets go to the reseller first: the reseller is told, the office is not; the owner still sees the ticket, with who it is with
  const o1 = await officeNotes(); const r1 = await rileyNotes();
  const made = await cafe.post('/tickets', { subject: 'Camera 2 is dark', body: 'Since this morning.', urgent: true, device_id: dev.j.id });
  assert.equal(made.status, 200); assert.equal(await rileyNotes(), r1 + 1); assert.equal(await officeNotes(), o1, 'the office gets no text for a reseller\'s ticket');
  const told = (await db.get("SELECT body FROM outbox WHERE kind = 'office' AND user_id = ? ORDER BY id DESC LIMIT 1", [rileyId])).body; assert.match(told, /URGENT Ticket TKT-\d+ from Robin Park-Lee/); assert.match(told, new RegExp(`/hub/reseller/tickets/${made.j.id}$`));
  assert.equal((await owner.get('/office/tickets')).j.tickets.find((t) => t.id === made.j.id).reseller, 'Riley Stone');
  const bills = (await owner.get('/office/tickets')).j.tickets.filter((t) => t.about === 'Billing'); assert.ok(bills.some((t) => t.client === 'Jordan Lee'), 'there is a bill question from a reseller\'s client');
  assert.equal(bills.every((t) => t.reseller === ''), true, 'a bill question is never shown as being with a reseller: it is the office\'s from the start');
  assert.equal((await cafe.get('/tickets')).j.tickets.some((t) => 'reseller' in t), false, 'a client is never told who the reseller is');
  // a bill question from the same client goes to the office, not the reseller
  const bill = await cafe.post('/tickets', { subject: 'My bill looks high', body: 'Why $500?', about: 'Billing' }); assert.equal(bill.status, 200);
  assert.equal(await officeNotes(), o1 + 1); assert.equal(await rileyNotes(), r1 + 1); assert.equal((await riley.get('/reseller/tickets/' + bill.j.id)).status, 404);
  // the reseller answers: never a private note, the client is told, and to the client it reads as Piets
  const told0 = (await db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'ticket' AND user_id = ?", [robin.id])).n;
  assert.equal((await riley.post(`/reseller/tickets/${made.j.id}/reply`, { body: 'I will stop by at 2.', private: true, status: 'working', owner_name: 'x' })).status, 200);
  assert.equal((await db.get("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'ticket' AND user_id = ?", [robin.id])).n, told0 + 1);
  const seen = (await cafe.get('/tickets/' + made.j.id)).j.ticket; assert.equal(seen.status, 'working'); assert.deepEqual(seen.messages.map((m) => [m.who, m.name]), [['client', 'Robin Park-Lee'], ['piets', 'Piets Technology Solutions']]);
  assert.equal(seen.messages.some((m) => 'by_id' in m || 'by_name' in m || 'by' in m), false, 'a client never sees who at Piets or which reseller wrote');
  // the owner sees who wrote it, adds a private note and steps in; the reseller sees the owner's reply as Piets and never the private note
  const ov = (await owner.get('/office/tickets/' + made.j.id)).j; assert.equal(ov.reseller, 'Riley Stone'); assert.equal(ov.ticket.messages[1].by, 'Riley Stone, reseller');
  assert.equal((await owner.post(`/office/tickets/${made.j.id}/reply`, { body: 'Riley missed the last visit.', private: true })).status, 200);
  assert.equal((await owner.post(`/office/tickets/${made.j.id}/reply`, { body: 'Piets here: a new camera is on its way to Riley.' })).status, 200);
  const rv = (await riley.get('/reseller/tickets/' + made.j.id)).j; assert.deepEqual(rv.ticket.messages.map((m) => [m.who, m.by || '']), [['client', ''], ['piets', ''], ['piets', 'Piets office']], 'the office\'s reply sits on the Piets side, named Piets office, never by a person\'s name'); assert.doesNotMatch(JSON.stringify(rv), /missed the last visit/);
  // a ticket the reseller opens for their client cannot point at someone else's device, and cannot be a bill question
  const forThem = await riley.post(`/reseller/clients/${robin.id}/tickets`, { subject: 'Yearly check', about: 'Billing', device_id: (await db.get('SELECT id FROM devices WHERE user_id = ?', [averyId])).id });
  assert.equal(forThem.status, 200); const ft = await db.get('SELECT * FROM tickets WHERE id = ?', [forThem.j.id]); assert.deepEqual([ft.user_id, ft.device_id, ft.about], [robin.id, null, 'Other']);

  // demos: look, share and close; never the new version waiting for the owner, never around the owner's switch
  const demo = page.demos[0].id;
  assert.equal((await owner.post(`/office/demos/${demo}/next`, { html: '<html><body><h1>Secret next version</h1></body></html>', note: 'owner only: new headline' })).status, 200);
  const dv = (await riley.get('/reseller/demos/' + demo)).j; assert.equal(dv.demo.has_next, false); assert.equal(dv.next_page, ''); assert.deepEqual(dv.suggestions, []); assert.equal(dv.notes.length, 2);
  assert.doesNotMatch(JSON.stringify(dv), /owner only|next_note|Secret next version/); assert.ok(dv.page, 'a pass for the page the client sees');
  assert.match((await (await fetch(`${base}/api/hub/demo-page?t=${encodeURIComponent(dv.page)}`)).text()), /Example Bakery/);
  const nextPass = dv.page.replace('.o.now.', '.o.next.'); assert.equal((await fetch(`${base}/api/hub/demo-page?t=${encodeURIComponent(nextPass)}`)).status, 404, 'the pass cannot be turned into a pass for the waiting version');
  assert.equal((await riley.post(`/reseller/demos/${demo}/decide`, { use: true })).status, 404); assert.equal((await riley.post(`/reseller/demos/${demo}/next`, { html: '<html><body>x</body></html>' })).status, 404);
  const opened = await riley.post(`/reseller/demos/${demo}/open`, { hours: 24 }); assert.equal(opened.status, 200); assert.match(opened.j.link, /\/hub\/review\//); assert.match(opened.j.code, /^\d{6}$/);
  assert.equal((await riley.post(`/reseller/demos/${demo}/block`, { on: true })).status, 200); assert.equal((await db.get('SELECT blocked FROM demos WHERE id = ?', [demo])).blocked, 1);
  assert.equal((await riley.post(`/reseller/demos/${demo}/block`, { on: false })).status, 200);
  assert.equal((await owner.post(`/office/clients/${jordanId}/demos-onoff`, { on: false })).status, 200);
  for (const [path, body] of [[`/reseller/demos/${demo}/open`, { hours: 24 }], [`/reseller/demos/${demo}/block`, { on: false }], [`/reseller/demos/${demo}/code`, {}]]) { const no = await riley.post(path, body); assert.equal(no.status, 403, path); assert.match(no.j.error, /Piets switched this client's demos off/); }
  assert.equal((await db.get('SELECT blocked FROM demos WHERE id = ?', [demo])).blocked, 1, 'the owner\'s switch stays off');
  await owner.post(`/office/clients/${jordanId}/demos-onoff`, { on: true });

  // paid or late: a pause for another reason still reads Paid, with the pause shown; amounts never
  await owner.post(`/office/clients/${jordanId}/pause`, { reason: 'moving' });
  const st = (await riley.get('/reseller/clients/' + jordanId)).j.standing; assert.deepEqual(st, { label: 'Paid', late: false, paused: true });
  await owner.post(`/office/clients/${jordanId}/unpause`);
  const cs = (await riley.get('/reseller/clients/' + caseyId)).j.standing; assert.deepEqual([cs.label, cs.late], ['Late', true]); // an earlier test's billing run may have paused this late example client

  // the owner sees every reseller and every client, and can move a client; a tech sees the clients but manages no reseller
  const all = (await owner.get('/office/resellers')).j.resellers; assert.deepEqual(all.map((x) => [x.name, x.clients, x.on, x.pay]), [['Morgan Vale', 1, true, ''], ['Riley Stone', 3, true, '']]);
  const oc = (await owner.get('/office/clients')).j.clients; assert.equal(oc.find((x) => x.id === robin.id).reseller, 'Riley Stone'); assert.equal(oc.find((x) => x.email === 'demo@example.com').reseller, '');
  const op = (await owner.get('/office/clients/' + robin.id)).j; assert.equal(op.reseller.name, 'Riley Stone'); assert.equal(op.resellers.length, 2);
  const tech = person(); await tech.signIn('tech@example.com');
  assert.equal((await tech.get('/office/resellers')).status, 403); assert.equal((await tech.post('/office/resellers', { first_name: 'X', phone: '631-555-0177' })).status, 403);
  assert.equal((await tech.post(`/office/clients/${robin.id}/reseller`, { reseller_id: morganId })).status, 403); assert.deepEqual((await tech.get('/office/clients/' + robin.id)).j.resellers, []);
  // moving a client to a reseller hands out a key: one more code. Back to Piets needs none.
  await stepExpire(ownerId); assert.equal((await owner.post(`/office/clients/${robin.id}/reseller`, { reseller_id: morganId })).status, 428);
  await stepUp(owner); assert.equal((await owner.post(`/office/clients/${robin.id}/reseller`, { reseller_id: 999999 })).status, 404);
  assert.equal((await owner.post(`/office/clients/${robin.id}/reseller`, { reseller_id: morganId })).status, 200);
  assert.equal((await riley.get('/reseller/clients/' + robin.id)).status, 404, 'the reseller who had them loses them the same second');
  assert.equal((await riley.post('/reseller/devices/' + dev.j.id, { label: 'x' })).status, 404); assert.equal((await riley.get('/reseller/tickets/' + made.j.id)).status, 404);
  assert.equal((await morgan.get('/reseller/clients/' + robin.id)).status, 200); assert.match((await db.get("SELECT body FROM outbox WHERE kind = 'office' AND user_id = ? ORDER BY id DESC LIMIT 1", [morganId])).body, /Robin Park-Lee \(Example Cafe\) is now one of your clients/);
  const lost = (await db.get("SELECT body FROM outbox WHERE kind = 'office' AND user_id = ? ORDER BY id DESC LIMIT 1", [rileyId])).body; assert.match(lost, /Robin Park-Lee \(Example Cafe\) is no longer on your client list/); assert.doesNotMatch(lost, /Morgan|Example Security/, 'the one who loses a client is not told where they went');
  await stepExpire(ownerId); assert.equal((await owner.post(`/office/clients/${robin.id}/reseller`, { reseller_id: 0 })).status, 200);
  assert.equal((await morgan.get('/reseller/clients/' + robin.id)).status, 404); assert.equal((await db.get('SELECT reseller_id FROM users WHERE id = ?', [robin.id])).reseller_id, null);
  // a reseller who is shut off: their clients' tickets go to the office until they are back on
  await owner.post(`/office/clients/${robin.id}/reseller`, { reseller_id: 0 }); await stepUp(owner); await owner.post(`/office/clients/${robin.id}/reseller`, { reseller_id: rileyId });
  await owner.post(`/office/resellers/${rileyId}`, { on: false }); const o2 = await officeNotes(); const r2 = await rileyNotes();
  assert.equal((await cafe.post(`/tickets/${made.j.id}/reply`, { body: 'Any news?' })).status, 200); assert.equal(await officeNotes(), o2 + 1); assert.equal(await rileyNotes(), r2);
  assert.equal((await owner.get('/office/tickets?all=1')).j.tickets.find((t) => t.id === made.j.id).reseller, '', 'while the reseller is off the ticket is the office\'s, and the list says so');
  await stepUp(owner); await owner.post(`/office/resellers/${rileyId}`, { on: true });

  // the owner adds a reseller: a setup link, their own password, and an empty list. No resellers under resellers, no pay number anywhere.
  await stepExpire(ownerId); assert.equal((await owner.post('/office/resellers', { first_name: 'Quinn', last_name: 'Ash', company: 'Example Alarm Co', email: 'quinn@example.com' })).status, 428);
  await stepUp(owner); const q = await owner.post('/office/resellers', { first_name: 'Quinn', last_name: 'Ash', company: 'Example Alarm Co', email: 'quinn@example.com' }); assert.equal(q.status, 200);
  assert.equal((await owner.post('/office/resellers', { first_name: 'Again', email: 'quinn@example.com' })).status, 409);
  const quinn = person(); await quinn.acceptInvite(q.j.invite, 'Quinn-Reseller-Pass-1'); const qm = (await quinn.get('/me')).j; assert.deepEqual([qm.reseller, qm.office, qm.owner], [true, false, false]);
  assert.deepEqual((await quinn.get('/reseller/clients')).j.clients, []);
  for (const p of ['/office/resellers', '/office/team', '/reseller/resellers', '/reseller/team']) assert.ok([403, 404].includes((await quinn.post(p, { first_name: 'Sub', email: 'sub@example.com' })).status), p);
  assert.equal(await db.get("SELECT id FROM users WHERE email = 'sub@example.com'"), null, 'no resellers under resellers');
  assert.doesNotMatch(JSON.stringify((await owner.get('/office/resellers')).j), /"pay":"[^"]/, 'reseller pay is blank: the hub holds no pay number');
});

test('Jan 2 2027 PROOF: on every address of the hub, reseller A cannot open, guess or change anything of reseller B or of Piets\' own clients', async (t) => {
  const fs = await import('node:fs'); const here = new URL('..', import.meta.url);
  // Every address the hub answers, with what kind it is and a way to write it out. A new address in hub/api.js or hub/reseller.js that is
  // not listed here FAILS this test, so nothing can be added without going through this proof.
  //   public: no sign-in, the same for everyone.  self: the signed-in person's own account.  client / office / reseller: that kind of account only.
  //   skip: not an address (a size check or a host check).
  const K = 'abcdefgh-0123';
  const ADDRESSES = [
    [/^\/square\/webhook$/, 'public'], [/^\/stripe\/webhook$/, 'public'], [/^\/cron\/billing$/, 'public'], [/^\/demo-page$/, 'public'], [/^\/site\/([0-9a-z.]+)\/([\w.-]+\.html)$/, 'public'],
    [/^(localhost|127\.0\.0\.1)(:\d+)?$/, 'skip'], [/^\/sitefile\/([a-z0-9-]{8,80})\/(.+)$/, 'public'],
    [/^\/office\/(clients\/\d+\/demos|demos\/\d+\/next|site-uploads\/[a-z0-9-]{8,80}\/file)$/, 'skip'], [/^\/demos\/\d+\/(notes|suggest)$/, 'skip'], [/^\/(office\/)?tickets(\/\d+\/reply)?$/, 'skip'],
    [/^\/demo\/enter$/, 'public'], [/^\/public$/, 'public'], [/^\/auth\/login$/, 'public'], [/^\/auth\/code\/send$/, 'public'], [/^\/auth\/code\/check$/, 'public'], [/^\/auth\/reset\/start$/, 'public'],
    [/^\/auth\/reset\/finish$/, 'public'], [/^\/auth\/signup$/, 'public'], [/^\/auth\/review$/, 'public'], [/^\/auth\/review\/code$/, 'public'], [/^\/auth\/review\/check$/, 'public'], [/^\/auth\/invite$/, 'public'],
    [/^\/auth\/signout$/, 'public'], [/^\/practice\/pay\/([\w-]{10,60})$/, 'public'], [/^\/go\/(\d+)$/, 'public'],
    [/^\/me$/, 'self'], [/^\/step\/send$/, 'self'], [/^\/step\/check$/, 'self'], [/^\/step\/ready$/, 'self'], [/^\/account\/security$/, 'self'], [/^\/account\/password$/, 'self'], [/^\/account\/contact$/, 'self'],
    [/^\/account\/forget$/, 'self'], [/^\/account\/signout-all$/, 'self'],
    [/^\/home$/, 'client', ['/home']], [/^\/devices$/, 'client', ['/devices']], [/^\/devices\/(\d+)\/reveal$/, 'client', ['/devices/ID/reveal']], [/^\/devices\/(\d+)\/wifi(\/change)?$/, 'client', ['/devices/ID/wifi', '/devices/ID/wifi/change']],
    [/^\/account\/vault-consent$/, 'client', ['/account/vault-consent']], [/^\/websites$/, 'client', ['/websites']], [/^\/invoices$/, 'client', ['/invoices']], [/^\/invoices\/(\d+)\/pay\/now$/, 'client', ['/invoices/ID/pay/now']],
    [/^\/account\/card$/, 'client', ['/account/card']], [/^\/account\/card(\/remove)?$/, 'client', ['/account/card', '/account/card/remove']], [/^\/invoices\/(\d+)(\/pay)?$/, 'client', ['/invoices/ID', '/invoices/ID/pay']],
    [/^\/tickets$/, 'client', ['/tickets']], [/^\/tickets\/(\d+)(\/reply)?$/, 'client', ['/tickets/ID', '/tickets/ID/reply']], [/^\/account$/, 'client', ['/account']], [/^\/account\/people$/, 'client', ['/account/people']],
    [/^\/account\/people\/(\d+)\/remove$/, 'client', ['/account/people/ID/remove']], [/^\/more$/, 'client', ['/more']], [/^\/asks$/, 'client', ['/asks']], [/^\/refer$/, 'client', ['/refer']], [/^\/demos$/, 'client', ['/demos']],
    [/^\/demos\/(\d+)(\/notes(?:\/(\d+)\/remove)?|\/send|\/suggest)?$/, 'client', ['/demos/ID', '/demos/ID/notes', '/demos/ID/notes/ID/remove', '/demos/ID/send', '/demos/ID/suggest']],
    [/^\/office\/summary$/, 'office', ['/office/summary']], [/^\/office\/clients\/(\d+)\/demos$/, 'office', ['/office/clients/ID/demos']],
    [/^\/office\/demos\/(\d+)(\/open|\/block|\/next|\/decide|\/code)?$/, 'office', ['/office/demos/ID', '/office/demos/ID/open', '/office/demos/ID/block', '/office/demos/ID/next', '/office/demos/ID/decide', '/office/demos/ID/code']],
    [/^\/office\/demos\/(\d+)\/suggestions\/(\d+)$/, 'office', ['/office/demos/ID/suggestions/ID']], [/^\/office\/demo-notes\/(\d+)$/, 'office', ['/office/demo-notes/ID']], [/^\/office\/site-uploads$/, 'office', ['/office/site-uploads']],
    [/^\/office\/site-uploads\/([a-z0-9-]{8,80})\/(file|done)$/, 'office', [`/office/site-uploads/${K}/file`, `/office/site-uploads/${K}/done`]], [/^\/office\/sites$/, 'office', ['/office/sites']], [/^\/office\/demo-sites$/, 'office', ['/office/demo-sites']],
    [/^\/office\/demo-sites\/([a-z0-9-]{8,80})$/, 'office', [`/office/demo-sites/${K}`]], [/^\/office\/clients\/(\d+)\/demos-onoff$/, 'office', ['/office/clients/ID/demos-onoff']], [/^\/office\/demos-waiting$/, 'office', ['/office/demos-waiting']],
    [/^\/office\/resellers$/, 'office', ['/office/resellers']], [/^\/office\/resellers\/(\d+)(\/invite)?$/, 'office', ['/office/resellers/ID', '/office/resellers/ID/invite']], [/^\/office\/clients\/(\d+)\/reseller$/, 'office', ['/office/clients/ID/reseller']],
    [/^\/office\/clients$/, 'office', ['/office/clients']], [/^\/office\/growth$/, 'office', ['/office/growth']], [/^\/office\/asks\/(\d+)$/, 'office', ['/office/asks/ID']], [/^\/office\/referrals\/(\d+)$/, 'office', ['/office/referrals/ID']],
    [/^\/office\/partners(?:\/(\d+))?$/, 'office', ['/office/partners', '/office/partners/ID']], [/^\/office\/backup$/, 'office', ['/office/backup']], [/^\/office\/square\/customers$/, 'office', ['/office/square/customers']],
    [/^\/office\/clients\/(\d+)\/signin$/, 'office', ['/office/clients/ID/signin']], [/^\/office\/signin-help$/, 'office', ['/office/signin-help']], [/^\/office\/devices\/(\d+)\/reveal$/, 'office', ['/office/devices/ID/reveal']],
    [/^\/office\/devices\/(\d+)\/wifi$/, 'office', ['/office/devices/ID/wifi']],
    [/^\/office\/clients\/(\d+)(?:\/(devices|websites|invoices|plans|tickets|pause|unpause|hold))?$/, 'office', ['/office/clients/ID', ...['devices', 'websites', 'invoices', 'plans', 'tickets', 'pause', 'unpause', 'hold'].map((x) => '/office/clients/ID/' + x)]],
    [/^\/office\/(devices|websites)\/(\d+)(\/archive)?$/, 'office', ['/office/devices/ID', '/office/devices/ID/archive', '/office/websites/ID', '/office/websites/ID/archive']],
    [/^\/office\/invoices\/(\d+)\/(send|payment|void)$/, 'office', ['/office/invoices/ID/send', '/office/invoices/ID/payment', '/office/invoices/ID/void']], [/^\/office\/plans\/(\d+)$/, 'office', ['/office/plans/ID']],
    [/^\/office\/tickets$/, 'office', ['/office/tickets']], [/^\/office\/tickets\/(\d+)(\/reply|\/archive)?$/, 'office', ['/office/tickets/ID', '/office/tickets/ID/reply', '/office/tickets/ID/archive']],
    [/^\/office\/billing$/, 'office', ['/office/billing']], [/^\/office\/billing\/run$/, 'office', ['/office/billing/run']], [/^\/office\/settings$/, 'office', ['/office/settings']], [/^\/office\/team$/, 'office', ['/office/team']],
    [/^\/office\/outbox$/, 'office', ['/office/outbox']],
    [/^\/reseller\/clients$/, 'reseller', ['/reseller/clients']], [/^\/reseller\/clients\/(\d+)(?:\/(invite|devices|tickets))?$/, 'reseller', ['/reseller/clients/ID', '/reseller/clients/ID/invite', '/reseller/clients/ID/devices', '/reseller/clients/ID/tickets']],
    [/^\/reseller\/devices\/(\d+)(?:\/(archive|reveal|wifi))?$/, 'reseller', ['/reseller/devices/ID', '/reseller/devices/ID/archive', '/reseller/devices/ID/reveal', '/reseller/devices/ID/wifi']],
    [/^\/reseller\/tickets$/, 'reseller', ['/reseller/tickets']], [/^\/reseller\/tickets\/(\d+)(\/reply)?$/, 'reseller', ['/reseller/tickets/ID', '/reseller/tickets/ID/reply']],
    [/^\/reseller\/demos\/(\d+)(\/open|\/block|\/code)?$/, 'reseller', ['/reseller/demos/ID', '/reseller/demos/ID/open', '/reseller/demos/ID/block', '/reseller/demos/ID/code']]
  ];
  const listed = new Map(ADDRESSES.map((a) => [a[0].source, a]));
  let found = 0;
  for (const file of ['api.js', 'reseller.js']) {
    const src = fs.readFileSync(new URL(file, here), 'utf8'); const re = /\/\^((?:\\.|[^\\\/\n])+)\$\//g; let hit;
    while ((hit = re.exec(src))) { found++; assert.ok(listed.has('^' + hit[1] + '$'), `a new address in hub/${file} is not in the reseller proof yet: ^${hit[1]}$`); }
  }
  assert.ok(found >= 98, 'the address patterns were read from the code: ' + found);
  for (const [re, kind, paths] of ADDRESSES) for (const p of paths || []) assert.ok(re.test(p.replaceAll('ID', '7')), `${p} is a real address of ${re.source}`);
  // every address under /office/ is an office address, and every one under /reseller/ a reseller address: no stray doors
  for (const [re, kind] of ADDRESSES) { if (/^\^\\\/office\\\//.test(re.source) && kind !== 'skip') assert.equal(kind, 'office', re.source); if (/^\^\\\/reseller\\\//.test(re.source)) assert.equal(kind, 'reseller', re.source); }

  // the people: reseller A (Riley), reseller B (Morgan), and Piets' own clients
  const A = person(); await A.signIn('reseller@example.com'); const aId = await uid('reseller@example.com'); const bId = await uid('reseller2@example.com');
  const ids = async (sql, args = []) => (await db.all(sql, args)).map((r) => r.id);
  const aClients = await ids("SELECT id FROM users WHERE role = 'client' AND reseller_id = ?", [aId]); assert.ok(aClients.length >= 2);
  const inA = `(${aClients.join(',')})`;
  const own = { clients: new Set(aClients), devices: new Set(await ids(`SELECT id FROM devices WHERE user_id IN ${inA}`)), tickets: new Set(await ids(`SELECT id FROM tickets WHERE user_id IN ${inA}`)), demos: new Set(await ids(`SELECT id FROM demos WHERE user_id IN ${inA}`)) };
  const bClient = await uid('avery@example.com'); const pClient = await uid('demo@example.com');
  const one = async (sql, id) => (await db.get(sql, [id])).id;
  const theirs = { b: { client: bClient, device: await one('SELECT id FROM devices WHERE user_id = ? ORDER BY id LIMIT 1', bClient), ticket: await one('SELECT id FROM tickets WHERE user_id = ? ORDER BY id LIMIT 1', bClient) },
    piets: { client: pClient, device: await one('SELECT id FROM devices WHERE user_id = ? AND login_secret != \'\' ORDER BY id LIMIT 1', pClient), ticket: await one('SELECT id FROM tickets WHERE user_id = ? ORDER BY id LIMIT 1', pClient), demo: await one('SELECT id FROM demos WHERE user_id = ? ORDER BY id LIMIT 1', pClient) } };
  // a demo for B's client too, so there is one to reach for
  const owner = person(); await owner.signIn('office@example.com');
  const bd = await owner.post(`/office/clients/${bClient}/demos`, { title: 'Florist Demo', html: '<html><body><h1>Example Florist secret demo</h1></body></html>', share: false }); assert.equal(bd.status, 200); theirs.b.demo = bd.j.id;
  await db.run("UPDATE users SET notes_private = 'Florist private note' WHERE id = ?", [bClient]);

  // 1. by name: each thing of B and of Piets, on each reseller address: Not found, the same words as for a thing that does not exist
  const NOTFOUND = JSON.stringify({ ok: false, error: 'Not found.' }); const NOTALLOWED = JSON.stringify({ ok: false, error: 'Not allowed.' });
  const none = 987654; // no such client, device, ticket or demo
  const same = async (method, path, label) => { const r = await (method === 'GET' ? A.get(path) : A.post(path, HOSTILE)); assert.equal(r.status, 404, `${method} ${path} (${label})`); assert.equal(JSON.stringify(r.j), NOTFOUND, `${method} ${path} (${label}) reads like a thing that does not exist`); };
  const HOSTILE = { first_name: 'PWNED', last_name: 'PWNED', company: 'PWNED', town: 'PWNED', phone: '631-555-0777', email: 'pwned@example.com', label: 'PWNED', site: 'PWNED', serial: 'PWNED', body: 'PWNED', subject: 'PWNED', status: 'solved', on: true, use: true,
    state: 'approved', reseller_id: aId, hours: 168, title: 'PWNED', notes_private: 'PWNED', reason: 'PWNED', days: 90, amount: 1, method: 'Cash', reference: 'PWNED', do: 'link', archive: true, active: false, password: 'Pwned-Pass-123', agree: true,
    html: '<html><body>PWNED</body></html>', wifi_ssid: 'PWNED', wifi_pass: 'Pwned-Pass-123', login_user: 'PWNED', login_pass: 'Pwned-Pass-123', login_consent: true, signup_open: true, pilot_on: false, items: [{ what: 'PWNED', amount: 1 }], send: true, what: 'name',
    value: 'PWNED', service: 'cameras', note: 'PWNED', path: 'x.html', data: 'AAAA', seq: 0, name: 'PWNED', url: 'https://pwned.example', urgent: true, private: true, owner_name: 'PWNED', about: 'Cameras', kind: 'recorder', token: 'pwned-token-12345', consent: true };
  for (const [who, t] of Object.entries(theirs)) {
    for (const id of [t.client, none]) { await same('GET', `/reseller/clients/${id}`, who); for (const part of ['', '/invite', '/devices', '/tickets']) await same('POST', `/reseller/clients/${id}${part}`, who); }
    for (const id of [t.device, none]) for (const part of ['', '/archive', '/reveal', '/wifi']) await same('POST', `/reseller/devices/${id}${part}`, who);
    for (const id of [t.ticket, none]) { await same('GET', `/reseller/tickets/${id}`, who); await same('POST', `/reseller/tickets/${id}/reply`, who); }
    for (const id of [t.demo, none]) { await same('GET', `/reseller/demos/${id}`, who); for (const part of ['/open', '/block', '/code']) await same('POST', `/reseller/demos/${id}${part}`, who); }
  }
  // the lists hold only A's own
  const listA = (await A.get('/reseller/clients')).j; assert.deepEqual(listA.clients.map((x) => x.id).sort(), [...aClients].sort());
  assert.equal(listA.clients.some((x) => x.id === bClient || x.id === pClient), false);
  assert.equal((await A.get('/reseller/tickets?all=1')).j.tickets.every((t) => own.tickets.has(t.id)), true);
  // a pass A holds for a demo of their own client cannot be bent to open someone else's demo
  const ownDemo = [...own.demos][0]; const pass = (await A.get('/reseller/demos/' + ownDemo)).j.page; assert.ok(pass);
  for (const other of [theirs.b.demo, theirs.piets.demo]) assert.equal((await fetch(`${base}/api/hub/demo-page?t=${encodeURIComponent(pass.replace(/^\d+\./, other + '.'))}`)).status, 404);
  // odd spellings of an address get nowhere
  for (const p of [`/reseller/clients/${bClient}/`, `/reseller/clients/0${bClient}`, `/reseller/clients/${bClient}.0`, `/reseller/clients/${bClient}%2f..%2f${aClients[0]}`, `/RESELLER/clients/${bClient}`, `/reseller/../office/clients/${bClient}`, `/reseller//clients/${bClient}`, `/reseller/clients/${aClients[0]}/../${bClient}`])
    { const r = await A.get(p); assert.ok([403, 404].includes(r.status), `GET ${p} gave ${r.status}`); assert.doesNotMatch(JSON.stringify(r.j), /Avery|Florist|avery@/, p); }

  // 2. the sweep: EVERY client address, EVERY office address and EVERY reseller address, with every number that is any client, device, ticket, demo, bill,
  //    plan, note or website in the hub, opened (GET) and changed (POST, with a body that tries to change everything). Nothing of B or Piets answers or changes.
  const SNAP = ['users', 'devices', 'websites', 'invoices', 'payments', 'plans', 'tickets', 'ticket_msgs', 'ticket_photos', 'demos', 'demo_notes', 'demo_links', 'demo_suggestions', 'demo_old', 'settings', 'partners', 'asks', 'referrals', 'hub_sites', 'invites', 'trusted_devices', 'pay_pending'];
  const snap = async () => { const o = {}; for (const t of SNAP) o[t] = JSON.stringify(await db.all(`SELECT * FROM ${t} ORDER BY rowid`)); return o; };
  const before = await snap();
  let top = 0; for (const t of ['users', 'devices', 'websites', 'invoices', 'plans', 'tickets', 'demos', 'demo_notes', 'demo_suggestions', 'partners', 'asks', 'referrals']) top = Math.max(top, (await db.get(`SELECT COALESCE(MAX(id), 0) AS n FROM ${t}`)).n);
  const pool = [...Array(top + 1).keys()].map((i) => i + 1); pool.push(none);
  const ownSet = (p) => (p.startsWith('/reseller/clients/') ? own.clients : p.startsWith('/reseller/devices/') ? own.devices : p.startsWith('/reseller/tickets/') ? own.tickets : p.startsWith('/reseller/demos/') ? own.demos : null);
  const jobs = [];
  for (const [re, kind, paths] of ADDRESSES) {
    if (!['client', 'office', 'reseller'].includes(kind)) continue;
    for (const tpl of paths) {
      const nums = tpl.includes('ID') ? pool : [null];
      for (const id of nums) {
        const path = id === null ? tpl : tpl.replaceAll('ID', String(id));
        for (const method of ['GET', 'POST']) {
          if (kind === 'reseller' && (id === null || ownSet(tpl).has(id))) continue; // A's own clients and things, and A's own lists: the tests above cover those
          jobs.push({ kind, method, path });
        }
      }
    }
  }
  assert.ok(jobs.length > 1500 && jobs.length > pool.length * 100, 'the sweep is wide: ' + jobs.length + ' tries');
  const markers = /Avery|Chen|Florist|avery@example\.com|555-0121|EXAMPLE0000003301|floristview|Example-Cam-Pass-3|Morgan|Vale|reseller2@example\.com|555-0120|demo@example\.com|555-0100|EXAMPLE0000004417|shopviewer|Example-Cam-Pass-1|Example-WiFi-Pass-1|Example Deli|Sam Rivera|sam@example\.com|Pat Kim|pat@example\.com|Corner Market|private note|_cents|INV-\d/;
  let done = 0;
  const run = async (j) => {
    const r = j.method === 'GET' ? await A.get(j.path) : await A.post(j.path, HOSTILE); const text = JSON.stringify(r.j); done++;
    if (j.kind === 'reseller') { assert.equal(r.status, 404, `${j.method} ${j.path}`); assert.equal(text, NOTFOUND, `${j.method} ${j.path}`); }
    else { assert.equal(r.status, 403, `${j.method} ${j.path}`); assert.equal(text, NOTALLOWED, `${j.method} ${j.path}`); }
    assert.doesNotMatch(text, markers, `${j.method} ${j.path}`);
  };
  for (let i = 0; i < jobs.length; i += 40) await Promise.all(jobs.slice(i, i + 40).map(run));
  assert.equal(done, jobs.length); t.diagnostic(`reseller proof: ${found} address patterns read from the code, ${jobs.length} tries in the sweep, every one refused`);
  // nothing changed anywhere: every row of every table is the same as before the sweep, and the tried values are nowhere in the hub
  const after = await snap(); for (const t of SNAP) assert.equal(after[t], before[t], `table ${t} is untouched`);
  assert.doesNotMatch(JSON.stringify((await H.backup(db)).tables), /PWNED|pwned@example\.com|Pwned-Pass|pwned-token|pwned\.example/);
  assert.equal((await A.get('/reseller/clients')).status, 200, 'and A is still signed in, with their own clients');

  // 3. the same doors from the other side: B cannot reach A's clients either, a client cannot use a reseller address, and a signed-out stranger gets nothing
  const B = person(); await B.signIn('reseller2@example.com');
  assert.equal((await B.get('/reseller/clients/' + aClients[0])).status, 404); assert.equal((await B.post('/reseller/clients/' + aClients[0], HOSTILE)).status, 404);
  const cl = person(); await goodStanding('demo@example.com'); await cl.signIn('demo@example.com');
  for (const p of ['/reseller/clients', `/reseller/clients/${aClients[0]}`, `/reseller/tickets`]) assert.equal((await cl.get(p)).status, 404, 'a client: ' + p);
  const out = person(); for (const p of ['/reseller/clients', `/reseller/clients/${aClients[0]}`, '/office/resellers']) assert.equal((await out.get(p)).status, 401, 'signed out: ' + p);
  const tech = person(); await tech.signIn('tech@example.com'); assert.equal((await tech.get('/reseller/clients')).status, 404, 'the office has its own addresses');
});
