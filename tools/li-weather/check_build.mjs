// Runs the SITE'S OWN page-rewriting rules (cleanUrls + noDashes, read straight out of scripts/build-blog.js) over the LI Weather pages.
// The host runs those rules on every page at build time. On Jan 1 2027 they cut a "/" out of the satellite picture address and the
// live link showed a black map, while the un-built file looked fine. This check fails if the build would change the page at all.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..', '..');
const src = readFileSync(join(root, 'scripts', 'build-blog.js'), 'utf8');
const grab = name => { const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('site build has no ' + name + '()');
  let d = 0, j = src.indexOf('{', i); for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); } throw new Error('could not read ' + name); };
const SITE = { url: 'https://pietstechsolutions.com' };
const fns = new Function('SITE', grab('cleanUrls') + '\n' + grab('noDashes') + '\nreturn {cleanUrls,noDashes};')(SITE);
let bad = 0;
for (const f of [join(root,'public','li-weather-app.html'), join(root,'public','li-weather-site.html')].filter(existsSync)) {
  const a = readFileSync(f, 'utf8'), b = fns.cleanUrls(fns.noDashes(a));
  // The site build (scripts/lib/shell14.js) swaps the Piets menu bar and footer into any page that has both a <header> and a <footer> tag.
  if (/<header[\s>]/.test(a) && /<footer[\s>]/.test(a)) { bad++; console.log('FAIL the site build would put the Piets menu bar and footer on', f.replace(root + '/', ''), ': use div role=banner and div role=contentinfo'); continue; }
  if (!a.includes('/assets/js/fieldhq-intake.js')) { bad++; console.log('FAIL the site build would add the Piets form helper to', f.replace(root + '/', ''), ': keep the comment that names it'); continue; }
  if (a === b) { console.log('OK   the site build leaves it alone:', f.replace(root + '/', '')); continue; }
  bad++; let i = 0; while (a[i] === b[i]) i++;
  console.log('FAIL the site build would change', f.replace(root + '/', ''), 'near:\n   ', JSON.stringify(a.slice(Math.max(0, i - 70), i + 50)), '\n ->', JSON.stringify(b.slice(Math.max(0, i - 70), i + 50)));
}
process.exit(bad ? 1 : 0);
