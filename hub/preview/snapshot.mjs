// Records what the real hub answers for each example person, so the click-through preview can run with no server.
//   node hub/preview/snapshot.mjs OUT.json      (practice mode, fresh example data, nothing is sent or charged)
import fs from 'node:fs';
delete process.env.HUB_DB_URL; delete process.env.HUB_DB_FILE;
process.env.HUB_BASE_URL = 'https://pietstechsolutions.com'; // example messages then read like the real thing
const { createServer } = await import('../dev-server.js');
const server = createServer(); await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/api/hub`;

function person() {
  let cookie = '';
  const call = async (method, path, body) => {
    const h = cookie ? { cookie } : {}; if (method === 'POST') { h['content-type'] = 'application/json'; h['x-hub'] = '1'; }
    const r = await fetch(base + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
    const sc = r.headers.getSetCookie?.()[0]; if (sc) cookie = sc.split(';')[0];
    return { status: r.status, j: await r.json() };
  };
  return { get: (p) => call('GET', p), post: (p, b = {}) => call('POST', p, b),
    signIn: async (id) => { const s = await call('POST', '/auth/start', { identifier: id }); await call('POST', '/auth/verify', { identifier: id, code: s.j.practice_code }); } };
}
async function record(p, paths) {
  const out = {};
  for (const path of paths) { const r = await p.get(path); if (r.status !== 200) throw new Error(`snapshot: ${path} gave ${r.status}`); delete r.j.ok; out[path] = r.j; }
  return out;
}
async function client(p) {
  const out = await record(p, ['/me', '/home', '/devices', '/websites', '/invoices', '/tickets']);
  Object.assign(out, await record(p, [...out['/invoices'].invoices.map((i) => '/invoices/' + i.id), ...out['/tickets'].tickets.map((t) => '/tickets/' + t.id)]));
  return out;
}
async function office(p, owner) {
  const out = await record(p, ['/me', '/office/summary', '/office/clients', '/office/tickets', '/office/tickets?all=1', ...(owner ? ['/office/billing', '/office/settings', '/office/outbox'] : [])]);
  Object.assign(out, await record(p, [...out['/office/clients'].clients.map((c) => '/office/clients/' + c.id), ...out['/office/tickets?all=1'].tickets.map((t) => '/office/tickets/' + t.id)]));
  return out;
}

const pub = (await person().get('/public')).j; delete pub.ok;
const who = { client: person(), late: person(), paused: person(), owner: person(), tech: person(), new: person() };
// a brand-new person signs up first, so the office sees it happen
const su = await who.new.post('/auth/signup', { first_name: 'Nina', last_name: 'Park', company: 'Example Bakery', phone: '631-555-0211', email: 'nina@example.com', town: 'Sayville', need: 'Website', agree: true });
await who.new.post('/auth/verify', { identifier: '631-555-0211', code: su.j.practice_code });
await who.client.signIn('631-555-0100'); await who.late.signIn('631-555-0103'); await who.paused.signIn('631-555-0104'); await who.owner.signIn('office@example.com'); await who.tech.signIn('tech@example.com');

const people = {};
for (const k of ['client', 'late', 'paused', 'new']) people[k] = await client(who[k]);
people.owner = await office(who.owner, true); people.tech = await office(who.tech, false);
// each example client pays what is open (practice checkout): this is the "after" picture
for (const k of ['client', 'late', 'paused']) {
  const open = people[k]['/invoices'].invoices.filter((i) => i.state === 'open' || i.state === 'late');
  for (const i of open) { const link = await who[k].post(`/invoices/${i.id}/pay`, { method: 'card' }); await person().post('/practice/pay/' + new URL(link.j.url).pathname.split('/').pop(), { method: 'card' }); }
  people[k + '-paid'] = await client(who[k]);
}
// demo review: the preview keeps one small model per demo, so pointing, notes, the owner's call and blocking all work in the tab
const RV = await import('../review.js');
const review = { kinds: RV.NOTE_KINDS, whats: RV.WHATS, note_states: RV.NOTE_STATES, state_names: RV.STATE_NAME, demos: {} };
const pageOf = async (pass) => { const r = await fetch(`${base}/demo-page?t=${encodeURIComponent(pass)}`); if (r.status !== 200) throw new Error('snapshot: demo page gave ' + r.status); return r.text(); };
const personaOf = {}; for (const k of ['client', 'late', 'paused', 'new']) personaOf[people[k]['/me'].user.id] = k;
for (const c of people.owner['/office/clients'].clients) {
  for (const row of (await who.owner.get(`/office/clients/${c.id}/demos`)).j.demos) {
    const v = (await who.owner.get('/office/demos/' + row.id)).j; const d = v.demo;
    review.demos[d.id] = { persona: personaOf[d.user_id] || '', client: v.client, notes: v.notes.map(({ sent, state_name, kind_name, ...n }) => n),
      d: { id: d.id, user_id: d.user_id, title: d.title, version: d.version, open_until: d.open_until, blocked: d.blocked, sent_at: d.sent_at, next_note: d.next_note, next_at: d.next_at, created_at: d.created_at },
      html: await pageOf(v.page), next_html: v.next_page ? await pageOf(v.next_page) : '' };
  }
}
fs.writeFileSync(process.argv[2], JSON.stringify({ made: new Date().toISOString(), public: pub, people, review }));
console.log('snapshot:', Object.entries(people).map(([k, v]) => `${k} ${Object.keys(v).length}`).join(', '), '· demos', Object.keys(review.demos).length);
server.close(); process.exit(0);
