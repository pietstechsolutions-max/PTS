// Vercel entry for the Piets Client Hub: every /api/hub/* address lands here (see the rewrite in vercel.json).
// The body is read raw on purpose: card payment notices are signed over the exact bytes.
import { handle } from '../hub/api.js';
import { demoAllowed, demoEnv, hostOf } from '../hub/demo.js';

export default async function handler(req, res) {
  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
    const url = new URL(req.url, 'http://hub.local');
    const viaRewrite = url.searchParams.get('__p');
    const path = viaRewrite !== null ? '/' + viaRewrite.replace(/^\/+/, '') : url.pathname.replace(/^\/api\/hub/, '') || '/';
    url.searchParams.delete('__p');
    // Preview deployments (VERCEL_ENV=preview) run the DEMO hub only: example data in memory, demo login, never the real database.
    // A preview on any address other than pts-*.vercel.app gets nothing. Production (pietstechsolutions.com) is untouched.
    const preview = process.env.VERCEL_ENV === 'preview';
    if (preview && !demoAllowed(process.env, hostOf(req.headers))) { res.statusCode = 404; res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ ok: false, error: 'Not found.' })); }
    const out = await handle({ method: req.method, path, query: Object.fromEntries(url.searchParams), headers: req.headers, raw: Buffer.concat(chunks),
      ip: String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || '' }, preview ? demoEnv(process.env) : process.env);
    res.statusCode = out.status;
    for (const [k, v] of Object.entries(out.headers)) res.setHeader(k, v);
    res.end(out.body);
  } catch (e) {
    console.error('hub error', e);
    res.statusCode = 500; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ ok: false, error: 'Something went wrong on our side. Please call 631-871-5957.' }));
  }
}
