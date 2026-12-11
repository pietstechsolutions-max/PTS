// Piets Client Hub - demo login for the PREVIEW only (Matt, Dec 11 2026: "just make it automatically login for now with no info").
// Rule: the preview hub runs on its own example data (the practice seed, in memory) and never opens the real database,
// so no real client can be reached through it. On the live site (pietstechsolutions.com, Vercel production) this is
// switched off by hostname AND by Vercel's own production flag, whatever any setting says.
import { dbUrl } from './db.js';
const LIVE_HOST = /(^|\.)pietstechsolutions\.com$/i;
const PREVIEW_HOST = /^pts-[a-z0-9-]+\.vercel\.app$/i; // the preview addresses Vercel gives this project (team pts12)

export const hostOf = (headers = {}) => String(headers['x-forwarded-host'] || headers.host || '').split(',')[0].trim().toLowerCase().replace(/:\d+$/, '');

/** May this request use the demo hub? Only a Vercel PREVIEW deployment, on a pts-*.vercel.app address; or a local test run switched on by name. */
export function demoAllowed(env, host) {
  if (LIVE_HOST.test(host)) return false;            // the real site: never
  if (env.VERCEL_ENV === 'production') return false; // a production deployment, on any address: never
  if (env.VERCEL) return env.VERCEL_ENV === 'preview' && PREVIEW_HOST.test(host);
  return env.HUB_DEMO === '1';                       // local test server only
}

/** The settings a demo hub runs on: no database address (so practice mode with example data in memory), nothing that can send or charge. */
export function demoEnv(env) {
  const out = { ...env };
  for (const k of Object.keys(out)) {
    if (/^(HUB_DB_|TURSO_|DATABASE_URL|LIBSQL_|SMTP_|TWILIO_|SQUARE_|STRIPE_|HUB_SECRET|HUB_VAULT_KEY|CRON_SECRET)/.test(k) || /TOKEN$/.test(k) || /^(libsql|turso):\/\//i.test(String(out[k] || ''))) delete out[k];
  }
  out.HUB_PRACTICE = '1'; out.HUB_DEMO = '1';
  if (dbUrl(out)) throw new Error('demo hub would reach a real database'); // belt and braces: never happens with the lines above
  return out;
}
