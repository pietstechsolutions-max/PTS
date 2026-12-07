// Copies the hub's screens into the website's public folder (public/hub) when the site is built.
// A problem here must never stop the website from building, so it only warns.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
try {
  const from = path.join(here, 'app'); const to = path.join(here, '..', 'public', 'hub');
  fs.mkdirSync(to, { recursive: true });
  const files = fs.readdirSync(from).filter((f) => /\.(html|css|js)$/.test(f));
  for (const f of files) fs.copyFileSync(path.join(from, f), path.join(to, f));
  console.log(`hub: ${files.length} files copied to public/hub`);
} catch (e) {
  console.warn('hub: screens were NOT copied (the rest of the site is fine):', e.message);
}
// Demo sites (Dec 7 2026): each site's pictures, film frames, fonts, styles and scripts go to public/hub-sites/<key>/ so the
// website's own file host serves them fast. Its pages (.html) are NOT copied: the hub serves those only behind a signed pass.
try {
  const root = path.join(here, 'sites'); const out = path.join(here, '..', 'public', 'hub-sites'); let n = 0;
  const list = fs.existsSync(path.join(root, 'sites.json')) ? JSON.parse(fs.readFileSync(path.join(root, 'sites.json'), 'utf8')).sites || [] : [];
  const walk = (dir, rel = '') => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const r = path.join(rel, e.name); if (e.isDirectory()) walk(path.join(dir, e.name), r); else if (!/\.html?$/i.test(e.name)) { const to = path.join(out, r); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(dir, e.name), to); n++; } } };
  for (const s of list) if (/^[a-z0-9-]{8,80}$/.test(s.key) && fs.existsSync(path.join(root, s.key))) walk(path.join(root, s.key), s.key);
  console.log(`hub: ${n} demo site files copied to public/hub-sites`);
} catch (e) {
  console.warn('hub: demo site files were NOT copied (the rest of the site is fine):', e.message);
}

