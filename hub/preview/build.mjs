// Builds the click-through preview of the hub into a folder: the real app files plus recorded example answers.
//   node hub/preview/build.mjs OUT_DIR SNAPSHOT.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));
const [out, snap] = process.argv.slice(2);
const app = path.join(ROOT, 'hub', 'app');
fs.mkdirSync(path.join(out, 'fonts'), { recursive: true });
for (const f of ['hub.js', 'ui.js', 'office.js', 'reseller.js', 'field.js', 'review.js', 'qr.js']) fs.copyFileSync(path.join(app, f), path.join(out, f));
fs.writeFileSync(path.join(out, 'hub.css'), fs.readFileSync(path.join(app, 'hub.css'), 'utf8').replaceAll('/assets/cine/fonts/', 'fonts/').replaceAll('/assets/cine/sc/', 'sc/'));
// the website's own scene pictures the hub sits on (small, tall and depth copies; the big copies stay on the real site only)
fs.mkdirSync(path.join(out, 'sc'), { recursive: true });
for (const n of ['aerialc', 'phone', 'turret', 'lbiz', 'fin_desk', 'mountc', 'doorc', 'loc_cap', 'apt', 'nf_cable', 'rack', 'office']) for (const v of ['-m', '-p', '-d', '-pd']) fs.copyFileSync(path.join(ROOT, 'scripts', 'site-cine', 'assets', 'cine', 'sc', n + v + '.webp'), path.join(out, 'sc', n + v + '.webp'));
for (const f of ['bricolage-700.woff2', 'bricolage-800.woff2', 'inter-var.woff2', 'jbmono-500.woff2']) fs.copyFileSync(path.join(ROOT, 'public', 'assets', 'cine', 'fonts', f), path.join(out, 'fonts', f));
fs.copyFileSync(path.join(ROOT, 'public', 'assets', 'cine', 'img', 'logo-mark.svg'), path.join(out, 'logo-mark.svg'));
fs.copyFileSync(path.join(ROOT, 'hub', 'preview', 'preview.js'), path.join(out, 'preview.js'));
fs.writeFileSync(path.join(out, 'preview-data.js'), 'window.HUB_PREVIEW_DATA = ' + fs.readFileSync(snap, 'utf8') + ';\n');
let html = fs.readFileSync(path.join(app, 'index.html'), 'utf8')
  .replaceAll('/assets/cine/img/logo-mark.svg', 'logo-mark.svg').replaceAll('/assets/cine/fonts/', 'fonts/').replaceAll('"/hub/', '"')
  .replace('<title>Piets Client Hub</title>', '<title>Piets - Client Hub (preview)</title>')
  .replace('<script type="module" src="hub.js"></script>', '<script src="preview-data.js"></script>\n<script src="preview.js"></script>\n<script type="module" src="hub.js"></script>');
if (!html.includes('preview.js') || html.includes('/hub/') || html.includes('/assets/')) throw new Error('preview page was not rewritten cleanly');
fs.writeFileSync(path.join(out, 'index.html'), html);
const files = fs.readdirSync(out, { recursive: true }).filter((f) => fs.statSync(path.join(out, f)).isFile());
console.log('preview built:', files.length, 'files,', Math.round(files.reduce((s, f) => s + fs.statSync(path.join(out, f)).size, 0) / 1024), 'KB');
