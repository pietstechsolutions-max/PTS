// Long Island Weather & Storm Center: the News list in one answer.
// Today it is the National Weather Service's newest bulletins for Long Island. The client's own stories join this list
// (in "own") once their storage is switched on: "ownReady" says whether it is.
import { N, feed } from './_liw/core.js';

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.statusCode = 405; res.setHeader('Allow', 'GET'); return res.end(JSON.stringify({ ok: false, error: 'Read only.' })); }
  try {
    const items = await feed();
    res.statusCode = 200;
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=120, stale-while-revalidate=600');
    res.end(JSON.stringify({ ok: true, at: new Date().toISOString(), ownReady: false, own: [], items }));
  } catch (e) {
    console.error('li-news', e && e.message);
    res.statusCode = 502; res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify({ ok: false, error: 'The National Weather Service did not answer.' }));
  }
}
