#!/usr/bin/env node
// Add a demo website to the Client Hub in one step (Dec 7 2026).
//   node hub/add-site.mjs <folder with the site's files> "<Title Matt sees>" [source link]
// Copies the files as they are (nothing is changed), finds every page (.html at the top of the folder),
// names each page from its <title> or file name, and adds the site to hub/sites/sites.json.
// After a push, the site shows in the office under Demo Review > Demo Website.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITES = path.join(HERE, 'sites');
const SKIP = new Set(['design', '.git', 'node_modules', '__MACOSX']); // work files that are not part of the site

const [src, title, from = ''] = process.argv.slice(2);
if (!src || !title) { console.error('Use: node hub/add-site.mjs <folder> "<Title>" [source link]'); process.exit(1); }
if (!fs.existsSync(path.join(src, 'index.html'))) { console.error('That folder has no index.html.'); process.exit(1); }

const slug = title.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'demo';
const key = `${slug}-${crypto.randomBytes(10).toString('hex')}`; // the random part keeps the picture folder hard to guess
const dest = path.join(SITES, key);

let files = 0;
const copy = (from, to) => {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    if (SKIP.has(e.name) || e.name.startsWith('.')) continue;
    const a = path.join(from, e.name); const b = path.join(to, e.name);
    if (e.isDirectory()) copy(a, b); else if (e.isFile()) { fs.copyFileSync(a, b); files++; }
  }
};
copy(src, dest);

const nice = (f) => { const n = f.replace(/\.html$/, ''); return n === 'index' ? 'Home' : n.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()); };
const pageName = (f) => {
  const t = /<title>([^<]*)<\/title>/i.exec(fs.readFileSync(path.join(dest, f), 'utf8'));
  const part = t ? t[1].split(/\s[|·–-]\s/)[0].trim() : '';
  return f === 'index.html' || !part || part.length > 40 ? nice(f) : part;
};
const pages = fs.readdirSync(dest).filter((f) => /^[\w.-]+\.html$/.test(f)).sort((a, b) => (a === 'index.html' ? -1 : b === 'index.html' ? 1 : a.localeCompare(b)))
  .map((f) => ({ file: f, name: pageName(f) }));

const listFile = path.join(SITES, 'sites.json');
const list = JSON.parse(fs.readFileSync(listFile, 'utf8'));
list.sites.push({ key, title, ...(from ? { from } : {}), start: 'index.html', pages });
fs.writeFileSync(listFile, JSON.stringify(list, null, 2) + '\n');
console.log(`Added "${title}": ${files} files, ${pages.length} pages (${pages.map((p) => p.name).join(', ')}). Key: ${key}`);
