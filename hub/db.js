// Piets Client Hub - data layer (fresh build, Dec 2026).
// One small interface (all / get / run) with two engines behind it:
//   - local:  Node's built-in SQLite. Used for practice mode and for the tests. No install, no account.
//   - remote: a hosted libSQL database (Turso or any libSQL host) over HTTPS. Used on the live website.
// Design rule: nothing here needs a multi-step transaction. Totals are added up from rows when asked for
// (what is paid on an invoice = the sum of its payments), so a half-finished write can never leave two copies out of step.

export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    role TEXT NOT NULL DEFAULT 'client',
    first_name TEXT NOT NULL DEFAULT '', last_name TEXT NOT NULL DEFAULT '', company TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '', town TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'active',
    paused_at TEXT, pause_reason TEXT NOT NULL DEFAULT '', hold_until TEXT, reminder_day INTEGER NOT NULL DEFAULT 0,
    notes_private TEXT NOT NULL DEFAULT '', need TEXT NOT NULL DEFAULT '', text_ok INTEGER NOT NULL DEFAULT 1,
    archived INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS users_phone ON users(phone)`,
  `CREATE INDEX IF NOT EXISTS users_email ON users(email)`,
  `CREATE TABLE IF NOT EXISTS login_codes (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, code_hash TEXT NOT NULL, channel TEXT NOT NULL, dest TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0, expires_at TEXT NOT NULL, used_at TEXT, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL, last_seen TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS limits (k TEXT PRIMARY KEY, n INTEGER NOT NULL, until TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS devices (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, site TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL DEFAULT 'recorder',
    maker TEXT NOT NULL DEFAULT 'other', label TEXT NOT NULL DEFAULT '', model TEXT NOT NULL DEFAULT '', serial TEXT NOT NULL DEFAULT '',
    cameras INTEGER NOT NULL DEFAULT 0, bad_cams TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'ok', status_note TEXT NOT NULL DEFAULT '', live_url TEXT NOT NULL DEFAULT '',
    checked_at TEXT, notes_private TEXT NOT NULL DEFAULT '', archived INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS devices_user ON devices(user_id)`,
  `CREATE TABLE IF NOT EXISTS websites (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, name TEXT NOT NULL DEFAULT '', domain TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'building', plan TEXT NOT NULL DEFAULT '', owner TEXT NOT NULL DEFAULT 'client', preview_url TEXT NOT NULL DEFAULT '',
    launched_at TEXT, notes_private TEXT NOT NULL DEFAULT '', archived INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS websites_user ON websites(user_id)`,
  `CREATE TABLE IF NOT EXISTS invoices (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, title TEXT NOT NULL DEFAULT '', items TEXT NOT NULL DEFAULT '[]',
    total_cents INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'draft', due_date TEXT, sent_at TEXT, plan_id INTEGER, plan_month TEXT,
    pay_ref TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS invoices_user ON invoices(user_id)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS invoices_plan_month ON invoices(plan_id, plan_month) WHERE plan_id IS NOT NULL`,
  `CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT, invoice_id INTEGER NOT NULL, user_id INTEGER NOT NULL, amount_cents INTEGER NOT NULL,
    method TEXT NOT NULL, reference TEXT NOT NULL DEFAULT '', provider_id TEXT, fee_cents INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS payments_provider ON payments(provider_id) WHERE provider_id IS NOT NULL`,
  `CREATE INDEX IF NOT EXISTS payments_invoice ON payments(invoice_id)`,
  `CREATE TABLE IF NOT EXISTS plans (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, name TEXT NOT NULL, amount_cents INTEGER NOT NULL DEFAULT 0,
    bill_day INTEGER NOT NULL DEFAULT 1, active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, device_id INTEGER, website_id INTEGER, about TEXT NOT NULL DEFAULT 'Other',
    urgent INTEGER NOT NULL DEFAULT 0, subject TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'open', owner_name TEXT NOT NULL DEFAULT '',
    archived INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, closed_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS tickets_user ON tickets(user_id)`,
  `CREATE TABLE IF NOT EXISTS ticket_msgs (
    id INTEGER PRIMARY KEY AUTOINCREMENT, ticket_id INTEGER NOT NULL, who TEXT NOT NULL, name TEXT NOT NULL DEFAULT '', body TEXT NOT NULL,
    private INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS ticket_msgs_ticket ON ticket_msgs(ticket_id)`,
  `CREATE TABLE IF NOT EXISTS outbox (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, channel TEXT NOT NULL, dest TEXT NOT NULL, subject TEXT NOT NULL DEFAULT '', body TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT '', sent INTEGER NOT NULL DEFAULT 0, error TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS log (
    id INTEGER PRIMARY KEY AUTOINCREMENT, actor_id INTEGER, user_id INTEGER, what TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS log_user ON log(user_id)`,
  `CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL)`,
  // the hub's own random keys, made on first start when the host has none set (never in a backup)
  `CREATE TABLE IF NOT EXISTS hub_keys (k TEXT PRIMARY KEY, v TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS hub_sites (key TEXT PRIMARY KEY, title TEXT NOT NULL, start TEXT NOT NULL DEFAULT 'index.html', pages TEXT NOT NULL DEFAULT '[]', state TEXT NOT NULL DEFAULT 'uploading', created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS hub_site_files (id INTEGER PRIMARY KEY AUTOINCREMENT, key TEXT NOT NULL, path TEXT NOT NULL, seq INTEGER NOT NULL DEFAULT 0, bytes INTEGER NOT NULL DEFAULT 0, data TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS hub_site_files_at ON hub_site_files (key, path, seq)`,
  // Demo review (Dec 6 2026): the page a client looks at (html), the fixed page waiting for the owner's call (next_html), and the notes.
  `CREATE TABLE IF NOT EXISTS demos (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, title TEXT NOT NULL DEFAULT '', html TEXT NOT NULL DEFAULT '', version INTEGER NOT NULL DEFAULT 1,
    next_html TEXT NOT NULL DEFAULT '', next_note TEXT NOT NULL DEFAULT '', next_at TEXT, open_until TEXT, blocked INTEGER NOT NULL DEFAULT 0, sent_at TEXT,
    archived INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS demos_user ON demos(user_id)`,
  `CREATE TABLE IF NOT EXISTS demo_notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT, demo_id INTEGER NOT NULL, version INTEGER NOT NULL DEFAULT 1, kind TEXT NOT NULL DEFAULT 'change', what TEXT NOT NULL DEFAULT '',
    spot TEXT NOT NULL DEFAULT '', excerpt TEXT NOT NULL DEFAULT '', body TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'new', created_at TEXT NOT NULL, decided_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS demo_notes_demo ON demo_notes(demo_id)`,
  `CREATE TABLE IF NOT EXISTS demo_old (
    id INTEGER PRIMARY KEY AUTOINCREMENT, demo_id INTEGER NOT NULL, version INTEGER NOT NULL DEFAULT 1, why TEXT NOT NULL DEFAULT '', html TEXT NOT NULL, created_at TEXT NOT NULL)`,
  // bank-style sign-in (Dec 7 2026): a sign-in that is half done (password right, code still to come), remembered devices, invite links
  `CREATE TABLE IF NOT EXISTS pending_auth (
    token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, purpose TEXT NOT NULL, extra TEXT NOT NULL DEFAULT '', expires_at TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS trusted_devices (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, token_hash TEXT NOT NULL, label TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL, last_seen TEXT NOT NULL, expires_at TEXT NOT NULL, revoked_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS trusted_user ON trusted_devices(user_id)`,
  // job 2 (Dec 7 2026): Ask About This, Refer a Friend, the owner's partner list and its tracked clicks
  `CREATE TABLE IF NOT EXISTS asks (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, by_id INTEGER, service TEXT NOT NULL DEFAULT '', about TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'new', created_at TEXT NOT NULL, done_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS referrals (
    id INTEGER PRIMARY KEY AUTOINCREMENT, referrer_id INTEGER NOT NULL, referred_id INTEGER NOT NULL UNIQUE, created_at TEXT NOT NULL, rewarded_at TEXT, reward_note TEXT NOT NULL DEFAULT '')`,
  `CREATE TABLE IF NOT EXISTS partners (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, trade TEXT NOT NULL DEFAULT '', line TEXT NOT NULL DEFAULT '', url TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '',
    deal TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1, archived INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS partner_clicks (id INTEGER PRIMARY KEY AUTOINCREMENT, partner_id INTEGER NOT NULL, user_id INTEGER, created_at TEXT NOT NULL)`,
  // jobs 3 and 5 (Dec 7 2026): the client's own edits to a demo (a suggested version), and the one link that opens one demo with a code
  `CREATE TABLE IF NOT EXISTS demo_suggestions (
    id INTEGER PRIMARY KEY AUTOINCREMENT, demo_id INTEGER NOT NULL, by_id INTEGER, html TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', state TEXT NOT NULL DEFAULT 'new', created_at TEXT NOT NULL, decided_at TEXT)`,
  // job 7 (Dec 7 2026): photos on a ticket (made smaller on the phone first; at most 3 at a time)
  `CREATE TABLE IF NOT EXISTS ticket_photos (
    id INTEGER PRIMARY KEY AUTOINCREMENT, ticket_id INTEGER NOT NULL, user_id INTEGER, who TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL)`,
  // job 6 (Dec 7 2026): a bank transfer started in Square, waiting for Square's notice that it went through
  `CREATE TABLE IF NOT EXISTS pay_pending (
    id INTEGER PRIMARY KEY AUTOINCREMENT, provider_id TEXT NOT NULL UNIQUE, invoice_id INTEGER NOT NULL, user_id INTEGER NOT NULL, method TEXT NOT NULL,
    total_cents INTEGER NOT NULL, fee_cents INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS demo_links (
    id INTEGER PRIMARY KEY AUTOINCREMENT, demo_id INTEGER NOT NULL, user_id INTEGER NOT NULL, token_hash TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS invites (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, token_hash TEXT NOT NULL UNIQUE, created_by INTEGER, created_at TEXT NOT NULL, expires_at TEXT NOT NULL, used_at TEXT)`
];

/** Columns added after the first build: [table, column, type]. Only the missing ones are added, so a start costs one look per table. */
export const UPGRADES = [
  // Dec 7 2026 (demo sites): a demo can be a whole website (site = its folder in hub/sites); a demo link can carry a code the owner sends himself
  ['demos', 'site', "TEXT NOT NULL DEFAULT ''"], ['demo_links', 'code_hash', "TEXT NOT NULL DEFAULT ''"], ['demo_links', 'code_tries', 'INTEGER NOT NULL DEFAULT 0'], ['demo_links', 'revoked', 'INTEGER NOT NULL DEFAULT 0'],
  ['users', 'pw_hash', "TEXT NOT NULL DEFAULT ''"], ['users', 'pw_at', 'TEXT'], ['users', 'fails', 'INTEGER NOT NULL DEFAULT 0'],
  ['users', 'locked_until', 'TEXT'], ['users', 'verified_at', 'TEXT'], ['users', 'last_signin', 'TEXT'],
  ['sessions', 'stepup_until', 'TEXT'], ['sessions', 'label', "TEXT NOT NULL DEFAULT ''"],
  ['login_codes', 'purpose', "TEXT NOT NULL DEFAULT 'signin'"],
  ['devices', 'login_user', "TEXT NOT NULL DEFAULT ''"], ['devices', 'login_secret', "TEXT NOT NULL DEFAULT ''"], ['devices', 'login_qr', "TEXT NOT NULL DEFAULT ''"],
  ['devices', 'login_consent_at', 'TEXT'], ['devices', 'login_consent_note', "TEXT NOT NULL DEFAULT ''"],
  // job 1 (Dec 7 2026): the full lock after the pause, one more person on an account, the client's Square customer record
  ['users', 'locked_at', 'TEXT'], ['users', 'account_of', 'INTEGER'], ['users', 'square_id', "TEXT NOT NULL DEFAULT ''"],
  ['users', 'ref_code', "TEXT NOT NULL DEFAULT ''"], ['sessions', 'scope', "TEXT NOT NULL DEFAULT ''"], ['demos', 'reminded_at', 'TEXT'],
  // job 4 (Dec 7 2026): Wi-Fi details (passwords scrambled), the controller link for simple changes, and the client's own OK to keep logins
  ['devices', 'wifi_ssid', "TEXT NOT NULL DEFAULT ''"], ['devices', 'wifi_secret', "TEXT NOT NULL DEFAULT ''"], ['devices', 'wifi_security', "TEXT NOT NULL DEFAULT 'WPA'"],
  ['devices', 'guest_ssid', "TEXT NOT NULL DEFAULT ''"], ['devices', 'guest_secret', "TEXT NOT NULL DEFAULT ''"], ['devices', 'guest_on', 'INTEGER NOT NULL DEFAULT 0'],
  ['devices', 'net_brand', "TEXT NOT NULL DEFAULT 'other'"], ['devices', 'net_conn', "TEXT NOT NULL DEFAULT ''"], ['devices', 'net_allow', 'INTEGER NOT NULL DEFAULT 0'], ['devices', 'portal_url', "TEXT NOT NULL DEFAULT ''"],
  ['users', 'vault_consent_at', 'TEXT'],
  // job 6: the client's saved card lives in Square; the hub keeps only what to show (brand, last 4, expiry) and the consent
  ['users', 'card_id', "TEXT NOT NULL DEFAULT ''"], ['users', 'card_brand', "TEXT NOT NULL DEFAULT ''"], ['users', 'card_last4', "TEXT NOT NULL DEFAULT ''"],
  ['users', 'card_exp', "TEXT NOT NULL DEFAULT ''"], ['users', 'card_consent_at', 'TEXT'], ['users', 'card_consent_words', "TEXT NOT NULL DEFAULT ''"],
  // Dec 8 2026 (Matt's demo asks): one switch for all of a client's demos, when the client last looked, a picture of the spot with each note, demo site versions
  ['users', 'demos_off', 'INTEGER NOT NULL DEFAULT 0'], ['demos', 'seen_at', 'TEXT'], ['demo_notes', 'shot', "TEXT NOT NULL DEFAULT ''"],
  ['hub_sites', 'replaces', "TEXT NOT NULL DEFAULT ''"], ['hub_sites', 'version', 'INTEGER NOT NULL DEFAULT 1'],
  // Jan 2 2027 (the reseller level): a client row names the reseller who brought them on and manages them (empty = Piets' own client);
  // a ticket message keeps who wrote it, so the owner can tell a reseller's reply from his own
  ['users', 'reseller_id', 'INTEGER'], ['ticket_msgs', 'by_id', 'INTEGER']
];

const clean = (v) => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v);

async function local(file) {
  const { DatabaseSync } = await import('node:sqlite');
  const d = new DatabaseSync(file);
  const info = (r) => ({ changes: Number(r.changes), id: Number(r.lastInsertRowid) });
  return {
    kind: 'local',
    async all(sql, args = []) { return d.prepare(sql).all(...args.map(clean)).map((r) => ({ ...r })); },
    async get(sql, args = []) { const r = d.prepare(sql).get(...args.map(clean)); return r ? { ...r } : null; },
    async run(sql, args = []) { return info(d.prepare(sql).run(...args.map(clean))); },
    async close() { d.close(); }
  };
}

// Hosted libSQL over HTTPS ("SQL over HTTP", POST /v2/pipeline). Written to the published format.
// NOT YET RUN AGAINST A LIVE DATABASE: the first real run is /api/hub/health after the database is added.
function remote(url, token) {
  const base = String(url).replace(/^(libsql|turso):\/\//, 'https://').replace(/\/+$/, '');
  const enc = (v) => {
    v = clean(v);
    if (v === null) return { type: 'null' };
    if (typeof v === 'number') return Number.isInteger(v) ? { type: 'integer', value: String(v) } : { type: 'float', value: v };
    return { type: 'text', value: String(v) };
  };
  const dec = (c) => (c.type === 'null' ? null : c.type === 'integer' || c.type === 'float' ? Number(c.value) : c.type === 'blob' ? c.base64 : c.value);
  async function exec(sql, args = []) {
    const r = await fetch(base + '/v2/pipeline', {
      method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
      body: JSON.stringify({ requests: [{ type: 'execute', stmt: { sql, args: args.map(enc) } }, { type: 'close' }] })
    });
    if (!r.ok) throw new Error('The database answered ' + r.status);
    const first = (await r.json()).results?.[0];
    if (!first || first.type !== 'ok') throw new Error('Database error: ' + (first?.error?.message || 'no result'));
    const res = first.response.result; const cols = res.cols.map((c) => c.name);
    return { rows: res.rows.map((row) => Object.fromEntries(row.map((c, i) => [cols[i], dec(c)]))), changes: Number(res.affected_row_count || 0), id: res.last_insert_rowid == null ? null : Number(res.last_insert_rowid) };
  }
  return {
    kind: 'remote',
    async all(sql, args) { return (await exec(sql, args)).rows; },
    async get(sql, args) { return (await exec(sql, args)).rows[0] || null; },
    async run(sql, args) { const r = await exec(sql, args); return { changes: r.changes, id: r.id }; },
    async close() {}
  };
}

let ready = null;
async function prepare(db) {
  for (const sql of SCHEMA) await db.run(sql);
  for (const table of [...new Set(UPGRADES.map((u) => u[0]))]) {
    const have = new Set((await db.all(`PRAGMA table_info(${table})`)).map((r) => r.name));
    for (const [t, col, type] of UPGRADES) if (t === table && !have.has(col)) await db.run(`ALTER TABLE ${t} ADD COLUMN ${col} ${type}`);
  }
  return db;
}
/** Open the database once per running copy of the hub and make sure every table exists. */
/** The database address and key: our own names first, then the names Vercel's Turso integration sets by itself. */
// Vercel's Turso integration names its variables after a prefix chosen when it is connected (STORAGE_..., TURSO_...), so any
// variable holding a libsql:// address counts, and its key is the one with the same prefix that ends in TOKEN.
const tursoKey = (env) => Object.keys(env).sort().find((k) => /^(libsql|turso):\/\//.test(String(env[k] || ''))) || '';
export const dbUrl = (env = {}) => env.HUB_DB_URL || env.TURSO_DATABASE_URL || (tursoKey(env) ? env[tursoKey(env)] : '');
export const dbToken = (env = {}) => {
  if (env.HUB_DB_TOKEN || env.TURSO_AUTH_TOKEN) return env.HUB_DB_TOKEN || env.TURSO_AUTH_TOKEN;
  const k = tursoKey(env); if (!k) return '';
  const prefix = k.replace(/(DATABASE_)?URL$/, '');
  return env[prefix + 'AUTH_TOKEN'] || env[prefix + 'TOKEN'] || env[Object.keys(env).find((x) => x.startsWith(prefix) && /TOKEN$/.test(x))] || '';
};
export function openDb(env = process.env) {
  if (!ready) {
    ready = (async () => prepare(dbUrl(env) ? remote(dbUrl(env), dbToken(env)) : await local(env.HUB_DB_FILE || ':memory:')))();
    ready.catch(() => { ready = null; });
  }
  return ready;
}
/** A separate database with every table made (job 9: a restore goes into a new, empty one; the restore test uses one too). */
export async function openFresh(env = {}) { return prepare(dbUrl(env) ? remote(dbUrl(env), dbToken(env)) : await local(env.HUB_DB_FILE || ':memory:')); }
export async function closeDb() { if (ready) { const db = await ready; ready = null; await db.close(); } }
