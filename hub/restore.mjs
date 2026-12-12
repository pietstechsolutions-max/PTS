// Puts a hub backup into a NEW, empty database (after a disaster, or to prove the backups work).
//   HUB_DB_URL=... HUB_DB_TOKEN=... node hub/restore.mjs piets-hub-backup.json
//   HUB_DB_FILE=/tmp/check.db node hub/restore.mjs piets-hub-backup.json      (a test copy on this computer)
// It refuses a backup that was changed, and a database that already has people in it. Nothing is ever deleted from a live hub.
import fs from 'node:fs';
import { openFresh } from './db.js';
import { restore } from './core.js';
const file = process.argv[2];
if (!file) { console.error('Give the backup file: node hub/restore.mjs piets-hub-backup.json'); process.exit(1); }
const db = await openFresh(process.env);
const r = await restore(db, JSON.parse(fs.readFileSync(file, 'utf8')));
console.log(r.ok ? `Restored ${r.rows} rows.` : `NOT restored: ${r.error}`);
await db.close(); process.exit(r.ok ? 0 : 1);
