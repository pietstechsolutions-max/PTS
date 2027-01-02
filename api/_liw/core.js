// Long Island Weather & Storm Center: what the three News functions share (the list, the story page, the share picture).
// The client's name and links are read from the ONE settings file (public/li-weather/client.js), never typed in here.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import '../../public/li-weather/newsfmt.js';

export const N = globalThis.LIWNews;
const UA = 'LongIslandWeatherStormCenter/2 (built by Piets Technology Solutions, 631-871-5957)';
const file = (...p) => readFileSync(join(process.cwd(), ...p));

let _client;
export function client() {
  if (_client) return _client;
  try { _client = new Function(file('public', 'li-weather', 'client.js').toString('utf8') + '\nreturn CLIENT;')(); }
  catch { _client = { name: 'Long Island Weather & Storm Center', nameTop: 'Long Island Weather', nameSub: '& Storm Center', builtBy: 'Built by Piets Technology Solutions', builtPhone: '631-871-5957' }; }
  return _client;
}

/** The Weather Service asks every program to say who it is. One try, 9 seconds. */
export async function nws(url) {
  if (!String(url).startsWith(N.API + '/')) throw new Error('only the Weather Service is asked');
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/ld+json' }, signal: AbortSignal.timeout(9000) });
  if (!r.ok) { const e = new Error('The National Weather Service answered ' + r.status); e.status = r.status; throw e; }
  return r.json();
}

let memo = { t: 0, items: null };
export async function feed() {
  if (memo.items && Date.now() - memo.t < 90e3) return memo.items;
  const items = await N.loadFeed(nws);
  memo = { t: Date.now(), items };
  return items;
}

const ID = /^nws-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const cleanId = (v) => { const s = String(Array.isArray(v) ? v[0] : v || '').replace(/\.png$/i, ''); return ID.test(s) ? s : ''; };

const one = new Map();
/** One story by its id. null = the Weather Service no longer has it, or it is not about Long Island. */
export async function storyById(id) {
  const hit = one.get(id); if (hit && Date.now() - hit.t < 10 * 60e3) return hit.st;
  let st = null;
  try { st = N.story(await nws(N.API + '/products/' + id.slice(4))); }
  catch (e) { if (e.status !== 404) throw e; }
  if (one.size > 200) one.clear();
  one.set(id, { t: Date.now(), st });
  return st;
}

/** The public address this copy of the site answers on (set LIW_SITE_URL once the real domain is on). */
export function origin(req) {
  const fixed = String(process.env.LIW_SITE_URL || client().site || '').replace(/\/+$/, '');
  if (/^https:\/\/[a-z0-9.-]+$/i.test(fixed)) return fixed;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  return /^[a-z0-9.-]+(:\d+)?$/i.test(host) ? 'https://' + host : '';
}

export function asset(...p) { return file(...p); }
