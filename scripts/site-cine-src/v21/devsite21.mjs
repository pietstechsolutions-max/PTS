// devsite21.mjs ROOT PORT [SMTPPORT] -> serves the built site like Vercel (clean URLs + /api/*.js functions) and catches every email in a local sink.
// Emails land in /tmp/v21_mail/NN.eml so a test can read exactly what the office would get. Nothing leaves this machine.
import http from 'node:http'; import net from 'node:net'; import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const ROOT = path.resolve(process.argv[2]); const PORT = Number(process.argv[3] || 8821); const SMTP = Number(process.argv[4] || 2525);
const REPO = path.resolve(ROOT, '..'); const MAIL = '/tmp/v21_mail'; fs.mkdirSync(MAIL, { recursive: true });
if (process.env.NO_SMTP !== '1') { process.env.SMTP_HOST = '127.0.0.1'; process.env.SMTP_PORT = String(SMTP); process.env.SMTP_SECURE = 'false'; process.env.SMTP_USER = 'sink@example.com'; process.env.SMTP_PASS = 'x'; }
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
let n = fs.readdirSync(MAIL).length;
net.createServer((s) => { let data = '', inData = false, buf = '';
  s.write('220 sink ESMTP\r\n');
  s.on('data', (c) => { buf += c.toString('latin1');
    if (inData) { const end = buf.indexOf('\r\n.\r\n'); if (end >= 0) { data = buf.slice(0, end); fs.writeFileSync(`${MAIL}/${String(++n).padStart(2, '0')}.eml`, data, 'latin1'); buf = buf.slice(end + 5); inData = false; s.write('250 OK queued\r\n'); } return; }
    let i; while ((i = buf.indexOf('\r\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 2); const u = line.toUpperCase();
      if (u.startsWith('EHLO') || u.startsWith('HELO')) s.write('250-sink\r\n250-AUTH PLAIN LOGIN\r\n250 SIZE 20000000\r\n');
      else if (u.startsWith('AUTH PLAIN')) s.write('235 ok\r\n');
      else if (u.startsWith('AUTH LOGIN')) { s.write('334 VXNlcm5hbWU6\r\n'); s._login = 1; }
      else if (s._login === 1) { s._login = 2; s.write('334 UGFzc3dvcmQ6\r\n'); }
      else if (s._login === 2) { s._login = 0; s.write('235 ok\r\n'); }
      else if (u.startsWith('DATA')) { s.write('354 go\r\n'); inData = true; if (buf.includes('\r\n.\r\n')) s.emit('data', Buffer.alloc(0)); break; }
      else if (u.startsWith('QUIT')) { s.write('221 bye\r\n'); s.end(); }
      else s.write('250 OK\r\n'); } });
  s.on('error', () => {}); }).listen(SMTP, '127.0.0.1');
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2', mp4: 'video/mp4', xml: 'application/xml', txt: 'text/plain', ico: 'image/x-icon', webmanifest: 'application/manifest+json' };
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'); let p = decodeURIComponent(u.pathname);
  if (p.startsWith('/api/')) {
    const name = p.slice(5).split('/')[0].replace(/[^a-z0-9_-]/gi, ''); const file = path.join(REPO, 'api', name + '.js');
    if (!fs.existsSync(file)) { res.writeHead(404, { 'content-type': 'application/json' }); return res.end('{"ok":false,"error":"no such function"}'); }
    res.status = (c) => { res.statusCode = c; return res; }; res.json = (o) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); return res; }; res.send = (t) => { res.end(String(t)); return res; };
    req.query = Object.fromEntries(u.searchParams);
    try { const mod = await import(pathToFileURL(file).href); await mod.default(req, res); } catch (e) { console.error('[api]', name, e); if (!res.writableEnded) { res.statusCode = 500; res.end('{"ok":false,"error":"function crashed"}'); } }
    return;
  }
  let f = path.join(ROOT, p); if (p.endsWith('/')) f = path.join(f, 'index.html');
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { if (fs.existsSync(f + '.html')) f = f + '.html'; else if (fs.existsSync(path.join(f, 'index.html'))) f = path.join(f, 'index.html'); else { res.writeHead(404); return res.end('not found'); } }
  const ext = f.split('.').pop().toLowerCase(); res.writeHead(200, { 'content-type': TYPES[ext] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(res);
}).listen(PORT, '127.0.0.1', () => console.log(`site + api on http://127.0.0.1:${PORT}  mail sink on ${SMTP} -> ${MAIL}`));
