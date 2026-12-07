// Real "page not found": vercel.json sends any path that matches no file here (rewrites run only
// after the filesystem check), and this answers with HTTP 404 plus the branded 404 page, so Google
// stops seeing made-up addresses as copies of the home page. Added Oct 11 2026 (SEO pass).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

let page;
let hub = '';
try { hub = readFileSync(join(process.cwd(), 'public', 'hub', 'index.html'), 'utf8'); } catch { hub = ''; }
try {
  page = readFileSync(join(process.cwd(), 'public', '404.html'), 'utf8');
} catch {
  page = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1"><title>Page not found | Piets Technology Solutions</title></head>' +
    '<body style="font-family:system-ui,sans-serif;max-width:640px;margin:60px auto;padding:0 16px">' +
    '<h1>Page not found</h1><p>That page does not exist. Try the <a href="/">home page</a>, <a href="/services">services</a> ' +
    'or call <a href="tel:+16318715957">631-871-5957</a>. We answer 24/7.</p></body></html>';
}

export default async function handler(req, res) {
  // Pictures and files of an uploaded demo website: hand them to the hub (backup for the rewrite in vercel.json)
  if (/^\/hub-files\//.test(String(req.url || ''))) {
    return import('./hub.js').then((m) => { req.url = '/api/hub?__p=' + encodeURIComponent('sitefile/' + String(req.url).split('?')[0].slice('/hub-files/'.length)); return m.default(req, res); });
  }
  // Client Hub links (/hub/review/<link>, /hub/demo/1, /hub/office...) are one app page: answer with the hub, not a 404 (Dec 7 2026)
  if (hub && /^\/hub(\/|$|\?)/.test(String(req.url || ''))) {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    return res.end(hub);
  }
  res.statusCode = 404;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
  res.setHeader('X-Robots-Tag', 'noindex');
  res.end(page);
}
