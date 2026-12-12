// The live hub talks to a hosted database over HTTPS, one statement per request. No real hosted database can be reached from here,
// so this test puts a stand-in in its place: a tiny server that speaks the same published format and runs each statement on SQLite.
// It proves the hub's own side: every statement it sends works one at a time, with no multi-step transactions, in LIVE mode.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import net from 'node:net';

// A stand-in mail server on this computer: it takes the hub's emails and keeps them here, so nothing leaves this machine.
const mailbox = [];
const smtp = net.createServer((sock) => {
  let inData = false; let buf = ''; let msg = '';
  sock.write('220 stand-in ESMTP\r\n');
  sock.on('data', (d) => {
    buf += d.toString(); let i;
    while ((i = buf.indexOf('\r\n')) >= 0) {
      const line = buf.slice(0, i); buf = buf.slice(i + 2);
      if (inData) { if (line === '.') { inData = false; mailbox.push(msg); msg = ''; sock.write('250 kept\r\n'); } else msg += line + '\n'; continue; }
      const cmd = line.slice(0, 4).toUpperCase();
      if (cmd === 'EHLO') sock.write('250-stand-in\r\n250 AUTH PLAIN\r\n'); else if (cmd === 'HELO') sock.write('250 stand-in\r\n');
      else if (cmd === 'AUTH') sock.write('235 ok\r\n'); else if (cmd === 'DATA') { inData = true; sock.write('354 go\r\n'); }
      else if (cmd === 'QUIT') { sock.write('221 bye\r\n'); sock.end(); } else sock.write('250 ok\r\n');
    }
  });
});

const mem = new DatabaseSync(':memory:'); let calls = 0; let unauthorised = 0;
const cell = (v) => (v === null ? { type: 'null' } : typeof v === 'number' || typeof v === 'bigint' ? (Number.isInteger(Number(v)) ? { type: 'integer', value: String(v) } : { type: 'float', value: Number(v) }) : { type: 'text', value: String(v) });
const standIn = http.createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  if (req.url !== '/v2/pipeline' || req.headers.authorization !== 'Bearer test-token') { unauthorised++; res.writeHead(401); return res.end('{}'); }
  const results = JSON.parse(Buffer.concat(chunks).toString()).requests.map((rq) => {
    if (rq.type === 'close') return { type: 'ok', response: { type: 'close' } };
    calls++;
    try {
      const args = rq.stmt.args.map((a) => (a.type === 'null' ? null : a.type === 'integer' ? Number(a.value) : a.value));
      const st = mem.prepare(rq.stmt.sql);
      if (/^\s*(SELECT|WITH)/i.test(rq.stmt.sql)) { const rows = st.all(...args); return { type: 'ok', response: { type: 'execute', result: { cols: rows[0] ? Object.keys(rows[0]).map((name) => ({ name })) : [], rows: rows.map((r) => Object.values(r).map(cell)), affected_row_count: 0, last_insert_rowid: null } } }; }
      const info = st.run(...args);
      return { type: 'ok', response: { type: 'execute', result: { cols: [], rows: [], affected_row_count: Number(info.changes), last_insert_rowid: String(info.lastInsertRowid) } } };
    } catch (e) { return { type: 'error', error: { message: e.message } }; }
  });
  res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ baton: null, base_url: null, results }));
});

let env; let handle;
before(async () => {
  await new Promise((r) => standIn.listen(0, '127.0.0.1', r)); await new Promise((r) => smtp.listen(0, '127.0.0.1', r));
  env = { HUB_DB_URL: `http://127.0.0.1:${standIn.address().port}`, HUB_DB_TOKEN: 'test-token', HUB_SECRET: 's'.repeat(40), HUB_VAULT_KEY: 'v'.repeat(40), HUB_OWNER_EMAIL: 'owner@example.com', HUB_BASE_URL: 'https://hub.example',
    CRON_SECRET: 'cron-secret', SMTP_USER: 'nobody', SMTP_PASS: 'nothing', SMTP_HOST: '127.0.0.1', SMTP_PORT: String(smtp.address().port), SMTP_SECURE: 'false' }; // mail goes to the stand-in above: nothing can leave this computer
  ({ handle } = await import('../api.js'));
});
after(async () => { await new Promise((r) => standIn.close(r)); smtp.close(); });

function person() {
  let cookie = ''; const jar = {};
  const call = async (method, path, body) => {
    const headers = { host: 'hub.example' }; if (cookie) headers.cookie = cookie; if (method === 'POST') headers['x-hub'] = '1';
    const out = await handle({ method, path, query: {}, headers, raw: body ? Buffer.from(JSON.stringify(body)) : null, ip: '10.0.0.1' }, env);
    const sc = out.headers['set-cookie'];
    for (const one of [].concat(sc || [])) { const [kv] = one.split(';'); const k = kv.split('=')[0]; jar[k] = /Max-Age=0/.test(one) ? '' : kv.slice(k.length + 1); }
    cookie = Object.entries(jar).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`).join('; ');
    return { status: out.status, j: JSON.parse(out.body), cookie: [].concat(sc || []).join(' | ') };
  };
  return { get: (p) => call('GET', p), post: (p, b = {}) => call('POST', p, b) };
}
/** The code is never stored, only its fingerprint. The test finds it the slow way, which the 5-tries limit stops anyone else from doing. */
function crack(userId) {
  const row = mem.prepare('SELECT code_hash FROM login_codes WHERE user_id = ? AND used_at IS NULL ORDER BY id DESC LIMIT 1').get(userId);
  for (let n = 0; n < 1000000; n++) { const code = String(n).padStart(6, '0'); if (crypto.createHash('sha256').update(code + env.HUB_SECRET).digest('hex') === row.code_hash) return code; }
  throw new Error('code not found');
}

test('live mode over the hosted-database format: sign-up, sign-in, tickets, invoices and the daily check all work one statement at a time', async () => {
  const health = await person().get('/health');
  assert.deepEqual([health.status, health.j.practice, health.j.database, health.j.cards, health.j.email], [200, false, 'remote', false, true]);
  assert.equal(mem.prepare("SELECT role FROM users WHERE email = 'owner@example.com'").get().role, 'owner', 'the owner comes from the site settings; no default login exists');
  assert.equal(mem.prepare('SELECT COUNT(*) AS n FROM users').get().n, 1, 'live mode never loads example people');
  // job 9: the pilot is on by default. Someone not on the pilot list cannot sign up, so no code goes to a real client by mistake.
  const early = await person().post('/auth/signup', { first_name: 'Nina', email: 'nina@example.com', phone: '631-555-0211', password: 'Bakery-Sayville-1', agree: true });
  assert.equal(early.status, 400); assert.match(early.j.error, /opens soon/); assert.equal(mem.prepare('SELECT COUNT(*) AS n FROM users').get().n, 1);
  assert.equal((await person().get('/public')).j.signup_open, false, 'the sign-up link hides while the pilot is on');
  mem.prepare("INSERT INTO settings (k, v) VALUES ('pilot_people', '+16315550211, nina@example.com') ON CONFLICT(k) DO UPDATE SET v = excluded.v").run();

  // a new client signs up; live mode never shows the code on screen and sets a Secure cookie
  const nina = person();
  const su = await nina.post('/auth/signup', { first_name: 'Nina', last_name: 'Park', email: 'nina@example.com', phone: '631-555-0211', password: 'Bakery-Sayville-1', agree: true });
  assert.equal(su.status, 200, JSON.stringify(su.j)); assert.equal(su.j.practice_code, undefined);
  const ninaId = mem.prepare("SELECT id FROM users WHERE email = 'nina@example.com'").get().id;
  assert.equal(mem.prepare('SELECT channel FROM login_codes WHERE user_id = ?').get(ninaId).channel, 'email', 'texts are not connected here, so the code goes to the email on file');
  const code = crack(ninaId); assert.ok(mailbox.some((m) => m.includes(code) && /To: nina@example\.com/i.test(m)), 'the code really went out by email');
  const v = await nina.post('/auth/code/check', { code, remember: true });
  assert.equal(v.status, 200); assert.match(v.cookie, /hub_s=[\w-]+; Path=\/; HttpOnly; Secure; SameSite=Lax/); assert.match(v.cookie, /hub_d=[\w-]+; Path=\/; HttpOnly; Secure/);
  assert.equal((await nina.get('/me')).j.user.name, 'Nina Park');
  const t = await nina.post('/tickets', { about: 'Sign-in and account', subject: 'Cannot add my manager', body: 'Since this morning.', urgent: true });
  assert.equal(t.status, 200);

  // the owner signs in and works the ticket and the money
  // the owner's first time: no password exists yet, so "First Time or Forgot Password" makes one; after that it is password plus a code, every time
  const owner = person();
  assert.equal((await owner.post('/auth/login', { identifier: 'owner@example.com', password: 'Anything-1234' })).status, 401);
  await owner.post('/auth/reset/start', { identifier: 'owner@example.com', channel: 'email' });
  const ownerId = mem.prepare("SELECT id FROM users WHERE role = 'owner'").get().id;
  assert.equal((await owner.post('/auth/reset/finish', { code: crack(ownerId), password: 'Owner-Master-Key-9' })).j.office, true);
  const again = person();
  assert.equal((await again.post('/auth/login', { identifier: 'owner@example.com', password: 'Owner-Master-Key-9' })).j.need_code, true);
  const sum = (await owner.get('/office/summary')).j;
  assert.deepEqual([sum.clients, sum.tickets.length, sum.urgent], [1, 1, 1]);
  await owner.post(`/office/tickets/${t.j.id}/reply`, { body: 'On it. A tech is on the way.', status: 'working' });
  assert.equal((await nina.get('/tickets/' + t.j.id)).j.ticket.messages.length, 2);
  await owner.post(`/office/clients/${ninaId}/devices`, { label: 'Shop cameras', kind: 'recorder', maker: 'invid', cameras: 4, status: 'ok', serial: 'EXAMPLE0000001111' });
  assert.equal((await nina.get('/devices')).j.devices[0].serial_end, '1111');
  const inv = await owner.post(`/office/clients/${ninaId}/invoices`, { title: 'Service call', items: [{ what: 'Service call', amount: 125.5 }], send: true });
  assert.equal(inv.status, 200);
  const seen = (await nina.get('/invoices/' + inv.j.id)).j;
  assert.deepEqual([seen.invoice.total_cents, seen.invoice.state], [12550, 'open']);
  assert.deepEqual(seen.ways.map((w) => [w.method, w.total_cents, w.online]), [['offline', 12550, false], ['ach', 12801, false], ['card', 13052, false]], 'prices are shown, but nothing can be charged until the card account is connected');

  // cards are not connected in this run: nothing can be charged and no pretend checkout exists on the live hub
  assert.equal((await nina.post(`/invoices/${inv.j.id}/pay`, { method: 'card' })).status, 400); assert.equal((await nina.post(`/invoices/${inv.j.id}/pay`, { method: 'ach' })).status, 400);
  const ref = mem.prepare('SELECT pay_ref FROM invoices WHERE id = ?').get(inv.j.id).pay_ref;
  assert.equal((await person().get('/practice/pay/' + ref)).status, 404);
  assert.equal((await person().post('/practice/pay/' + ref)).status, 404);
  assert.equal(mem.prepare('SELECT COUNT(*) AS n FROM payments').get().n, 0);

  // the daily check needs its secret; late accounts get paused; a recorded payment turns them back on
  assert.equal((await handle({ method: 'GET', path: '/cron/billing', query: {}, headers: {}, raw: null, ip: '' }, env)).status, 401);
  mem.prepare('UPDATE invoices SET due_date = ? WHERE id = ?').run(new Date(Date.now() - 20 * 86400000).toISOString().slice(0, 10), inv.j.id);
  const run = await handle({ method: 'GET', path: '/cron/billing', query: {}, headers: { authorization: 'Bearer cron-secret' }, raw: null, ip: '' }, env);
  assert.deepEqual([run.status, JSON.parse(run.body).paused], [200, 1]);
  assert.equal((await nina.get('/devices')).j.locked, true);
  await owner.post(`/office/invoices/${inv.j.id}/payment`, { amount: 125.5, method: 'Check', reference: '2001' });
  const me = (await nina.get('/me')).j;
  assert.deepEqual([me.account.paused, me.account.owes_cents], [false, 0]);

  // every email went to the stand-in on this computer and is on file; no sign-in code is kept in readable form
  const box = mem.prepare('SELECT kind, sent, body, channel FROM outbox').all();
  assert.ok(box.length >= 5); assert.equal(box.filter((m) => m.sent === 1).length, mailbox.length); assert.equal(box.every((m) => m.sent === 0 || m.channel === 'email'), true);
  for (const m of box.filter((x) => x.kind === 'code')) assert.doesNotMatch(m.body, /\d{6}/);
  assert.equal(unauthorised, 0); assert.ok(calls > 100, 'the hub really went through the stand-in: ' + calls);
});
