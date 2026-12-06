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
