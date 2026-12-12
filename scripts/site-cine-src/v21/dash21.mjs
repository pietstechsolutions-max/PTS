// dash21.mjs DIR -> the same "no em or en dashes" pass the site build runs (scripts/build-blog.js noDashes), for the demo copy
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const src = readFileSync('/home/claude/pts-cine/scripts/build-blog.js', 'utf8');
const a = src.indexOf('function noDashes'), b = src.indexOf('function walk(dir)'); if (a < 0 || b < a) throw new Error('noDashes not found');
const noDashes = new Function(src.slice(a, b) + '; return noDashes;')();
let n = 0, changed = 0;
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.html$/.test(f)) { const t = readFileSync(p, 'utf8'), u = noDashes(t); n++; if (u !== t) { writeFileSync(p, u); changed++; } } } })(process.argv[2]);
console.log('dash21:', n, 'pages,', changed, 'changed');
