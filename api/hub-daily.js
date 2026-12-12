// The hub's daily check (payment reminders, pauses, monthly invoices). The website host calls this once a day (see "crons" in vercel.json)
// and sends "Authorization: Bearer CRON_SECRET" by itself when CRON_SECRET is set. Anyone else gets "Not allowed".
import { handle } from '../hub/api.js';

export default async function handler(req, res) {
  try {
    const out = await handle({ method: 'GET', path: '/cron/billing', query: {}, headers: req.headers, raw: null, ip: '' });
    res.statusCode = out.status; res.setHeader('content-type', 'application/json'); res.end(out.body);
  } catch (e) {
    console.error('hub daily check', e);
    res.statusCode = 500; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ ok: false }));
  }
}
