// Runs the whole hub on this computer in practice mode: the app at /hub and the same API code the website uses.
//   node hub/dev-server.js            (port 8880, example data, nothing is sent or charged)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import handler from '../api/hub.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.md': 'text/markdown; charset=utf-8' };
const CSP = "default-src 'self'; script-src 'self' https://web.squarecdn.com https://sandbox.web.squarecdn.com https://cdn.plaid.com; style-src 'self' 'unsafe-inline' https://web.squarecdn.com https://sandbox.web.squarecdn.com; img-src 'self' data: https://*.squarecdn.com; font-src 'self' https://square-fonts-production-f.squarecdn.com https://d1g145x70srn7h.cloudfront.net; connect-src 'self' https://web.squarecdn.com https://sandbox.web.squarecdn.com https://pci-connect.squareup.com https://pci-connect.squareupsandbox.com https://o160250.ingest.sentry.io https://*.plaid.com https://*.cardinalcommerce.com; frame-src 'self' https:; frame-ancestors 'self'; base-uri 'none'; form-action 'self'"; // same as vercel.json
// The website host's own header rules for a path (vercel.json), so this computer answers /hub-sites/ the way the live site does.
const HOST_RULES = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')).headers || [];
const hostHeaders = (source) => Object.fromEntries(((HOST_RULES.find((r) => r.source === source) || {}).headers || []).map((h) => [h.key.toLowerCase(), h.value]));
function send(res, file) {
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store', 'content-security-policy': CSP });
  fs.createReadStream(file).pipe(res);
}
export function createServer() {
  return http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.startsWith('/api/hub')) return handler(req, res);
    if (p.startsWith('/hub-files/')) { req.url = '/api/hub?__p=' + encodeURIComponent('sitefile/' + p.slice('/hub-files/'.length)); return handler(req, res); } // uploaded demo sites, like the rewrite in vercel.json
    if (p.includes('..')) { res.writeHead(400); return res.end(); }
    if (p.startsWith('/hub-sites/')) { // demo sites: everything but the pages, like the website's file host after a build
      const file = path.join(ROOT, 'hub', 'sites', p.slice('/hub-sites/'.length));
      if (!/\.html?$/i.test(file) && fs.existsSync(file) && fs.statSync(file).isFile()) { res.writeHead(200, { ...hostHeaders('/hub-sites/(.*)'), 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }); return fs.createReadStream(file).pipe(res); }
      res.writeHead(404); return res.end();
    }
    if (p.startsWith('/hub')) {
      const rel = p.replace(/^\/hub\/?/, ''); const file = path.join(ROOT, 'hub', 'app', rel);
      if (rel && path.extname(rel) && fs.existsSync(file)) return send(res, file);
      return send(res, path.join(ROOT, 'hub', 'app', 'index.html')); // every hub address opens the app; it shows the right screen
    }
    // the site's own pictures and fonts: public/ after a build, or straight from the cinematic site's sources before one
    for (const dir of [path.join(ROOT, 'public'), path.join(ROOT, 'scripts', 'site-cine')]) { const f = path.join(dir, p); if (p.startsWith('/assets/') && fs.existsSync(f) && fs.statSync(f).isFile()) return send(res, f); }
    if (p === '/') { res.writeHead(302, { location: '/hub' }); return res.end(); }
    res.writeHead(404); res.end('Not found');
  });
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const port = Number(process.env.PORT || 8880);
  process.env.HUB_BASE_URL ||= 'http://127.0.0.1:' + port;
  createServer().listen(port, () => console.log(`Piets Client Hub (practice mode) at http://127.0.0.1:${port}/hub`));
}
