// v15 (Dec 5 2026) - every page that is NOT one of the cinematic pages (software tools, blog, area pages, partners...) gets the
// new site's menu bar and footer and its one colour, so nothing a visitor can click still looks like the old site.
// The bar and footer are lifted from a cinematic page at build time and placed in a shadow root, so the old page's CSS and the new
// bar's CSS cannot touch each other. Files it relies on ship in scripts/site-cine/assets/cine: shell14.css, skin14.css, shell14.js.
// Remove the applyShell14() call in build-blog.js to go back.
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, sep } from 'node:path';

const MAP = [
  [/#7A3DFF/gi, '#458fff'], [/#5B2EE6/gi, '#2f6fe0'], [/#9B6BFF/gi, '#6aa8ff'], [/#E9DDFF/gi, '#dbe9ff'], [/#1B0B55/gi, '#050d24'], [/#4B1FC4/gi, '#1f55c4'],
  [/rgba\(\s*122\s*,\s*61\s*,\s*255/gi, 'rgba(69,143,255'], [/rgba\(\s*167\s*,\s*139\s*,\s*250/gi, 'rgba(127,190,255'], [/rgba\(\s*27\s*,\s*11\s*,\s*85/gi, 'rgba(5,13,36'],
  [/rgba\(\s*155\s*,\s*107\s*,\s*255/gi, 'rgba(106,168,255'], [/rgba\(\s*91\s*,\s*46\s*,\s*230/gi, 'rgba(47,111,224'],
];
const recolor = s => MAP.reduce((x, [a, b]) => x.replace(a, b), s);

export function applyShell14(PUB) {
  const donor = join(PUB, 'about.html');
  if (!existsSync(donor)) { console.log('shell14: no cinematic page found, skipped'); return; }
  const src = readFileSync(donor, 'utf8');
  const hm = src.match(/<header class="top">[\s\S]*?<\/header>\s*<div class="mm-scrim"[^>]*><\/div>/), fm = src.match(/<footer class="foot"[\s\S]*?<\/footer>/);
  if (!src.includes('/assets/cine/site.js') || !hm || !fm || !existsSync(join(PUB, 'assets', 'cine', 'shell14.css'))) { console.log('shell14: bar or footer not found, skipped'); return; }
  const clean = h => h.replace(/ aria-current="page"/g, '').replace(/href="#quote"/g, 'href="/contact.html#quote"');
  const css = ['site', 'one', 'shell14'].map(n => `<link rel="stylesheet" href="/assets/cine/${n}.css">`).join('');
  const TOP = `<div id="p14-top"><template shadowrootmode="open">${css}${clean(hm[0])}</template></div>`;
  const FOOT = `<div id="p14-foot"><template shadowrootmode="open">${css}${clean(fm[0])}</template></div>`;
  const HEAD = '<link rel="stylesheet" href="/assets/cine/skin14.css">\n<script src="/assets/cine/shell14.js" defer></script>\n';
  const cineDir = join(PUB, 'assets', 'cine'), assetsDir = join(PUB, 'assets') + sep;
  let pages = 0, assets = 0;
  (function walk(dir) {
    for (const f of readdirSync(dir)) {
      const fp = join(dir, f);
      if (statSync(fp).isDirectory()) { if (fp !== cineDir && f !== 'node_modules') walk(fp); continue; }
      if (/\.(css|js)$/.test(f) && fp.startsWith(assetsDir)) { const a = readFileSync(fp, 'utf8'), b = recolor(a); if (a !== b) { writeFileSync(fp, b); assets++; } continue; }
      if (!/\.html$/.test(f)) continue;
      let h = readFileSync(fp, 'utf8');
      if (h.includes('/assets/cine/site.js') || h.includes('id="p14-top"') || !/<header[\s>]/.test(h) || !/<footer[\s>]/.test(h) || !/<\/head>/i.test(h)) continue;
      h = recolor(h).replace(/<header[\s>][\s\S]*?<\/header>/, TOP).replace(/<footer[\s>][\s\S]*?<\/footer>/, FOOT).replace(/<\/head>/i, HEAD + '</head>');
      writeFileSync(fp, h); pages++;
    }
  })(PUB);
  console.log(`shell14: new bar, footer and one colour on ${pages} pages; ${assets} style and script files recoloured`);
}
