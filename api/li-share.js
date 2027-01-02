// Long Island Weather & Storm Center: THE SHARE PICTURE of one story (1200 x 630, the size Facebook shows with a link).
// The real island from space (Sentinel-2 cloudless 2016 by EOX, CC BY 4.0, credit printed on the picture), the story's own
// headline, who it is from and when. Nothing on it is typed in by hand: it is drawn from the story itself.
import { ImageResponse } from '@vercel/og';
import { N, client, storyById, cleanId, asset } from './_liw/core.js';

let kit;
function load() {
  if (kit) return kit;
  const font = (w) => ({ name: 'Instrument Sans', data: asset('api', '_liw', `instrument-sans-${w}.ttf`), weight: w, style: 'normal' });
  kit = { fonts: [font(400), font(600), font(700)], island: 'data:image/jpeg;base64,' + asset('api', '_liw', 'island.jpg').toString('base64') };
  return kit;
}
const MARK = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 34 34"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8bf0b9"/><stop offset="1" stop-color="#3ee08d" stop-opacity=".1"/></linearGradient></defs><circle cx="17" cy="17" r="15" fill="rgba(7,22,31,.55)" stroke="#fff" stroke-width="1.6"/><circle cx="17" cy="17" r="8.6" fill="none" stroke="#fff" stroke-opacity=".42" stroke-width="1.1"/><path d="M17 17 L17 2 A15 15 0 0 1 30 9.5 Z" fill="url(#g)"/><path d="M17 17 L17 2" stroke="#8bf0b9" stroke-width="1.6" stroke-linecap="round"/><circle cx="17" cy="17" r="2.6" fill="#3ee08d"/><circle cx="22.6" cy="11.6" r="1.7" fill="#fff"/></svg>').toString('base64');

const el = (type, style, children, extra) => ({ type, props: Object.assign({ style, children }, extra || {}) });

export function picture(st, c) {
  const k = load(), n = st.title.length, size = n <= 40 ? 76 : n <= 70 ? 64 : n <= 105 ? 54 : 45;
  return el('div', { width: 1200, height: 630, display: 'flex', position: 'relative', backgroundColor: '#0c4a5c', fontFamily: 'Instrument Sans', color: '#f6fbfb' }, [
    el('img', { position: 'absolute', left: 0, top: 0, width: 1200, height: 630 }, undefined, { src: k.island, width: 1200, height: 630 }),
    el('div', { position: 'absolute', left: 0, top: 0, width: 1200, height: 630, display: 'flex', backgroundImage: 'linear-gradient(180deg, rgba(3,34,42,0.62) 0%, rgba(3,34,42,0.34) 30%, rgba(3,30,37,0.80) 62%, rgba(3,26,32,0.97) 100%)' }, []),
    /* the picture maker counts width and height WITHOUT the padding: 1088 + 56 + 56 = 1200, 550 + 44 + 36 = 630 */
    el('div', { position: 'absolute', left: 0, top: 0, width: 1088, height: 550, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', paddingTop: 44, paddingRight: 56, paddingBottom: 36, paddingLeft: 56 }, [
      el('div', { display: 'flex', alignItems: 'center' }, [
        el('img', { width: 66, height: 66 }, undefined, { src: MARK, width: 66, height: 66 }),
        el('div', { display: 'flex', flexDirection: 'column', marginLeft: 18 }, [
          el('div', { display: 'flex', fontSize: 31, fontWeight: 700, letterSpacing: 2.2, textTransform: 'uppercase' }, c.nameTop || c.name),
          el('div', { display: 'flex', marginTop: 5, fontSize: 21, fontWeight: 600, letterSpacing: 5, textTransform: 'uppercase', color: '#8bf0b9' }, c.nameSub || ''),
        ]),
      ]),
      el('div', { display: 'flex', flexDirection: 'column', width: 1088 }, [
        el('div', { display: 'flex', alignItems: 'center', fontSize: 22, fontWeight: 700, letterSpacing: 2.6, textTransform: 'uppercase', color: '#8bf0b9' }, [
          el('div', { display: 'flex', width: 12, height: 12, borderRadius: 6, backgroundColor: '#3ee08d', marginRight: 13 }, []),
          el('div', { display: 'flex' }, st.by + '  ·  ' + st.label),
        ]),
        el('div', { display: 'flex', width: 1088, marginTop: 14, fontSize: size, fontWeight: 700, lineHeight: 1.06, letterSpacing: -0.6 }, N.clip(st.title, 150)),
        el('div', { display: 'flex', width: 1088, alignItems: 'center', justifyContent: 'space-between', marginTop: 24, paddingTop: 20, borderTop: '1.5px solid rgba(255,255,255,0.22)' }, [
          el('div', { display: 'flex', alignItems: 'center' }, [
            el('div', { display: 'flex', alignItems: 'center', height: 46, padding: '0 22px', borderRadius: 23, backgroundColor: '#3ee08d', color: '#04261a', fontSize: 22, fontWeight: 700 }, 'Read the full story'),
            el('div', { display: 'flex', marginLeft: 18, fontSize: 22, fontWeight: 600, color: 'rgba(246,251,251,0.9)' }, N.when(st.time)),
          ]),
          el('div', { display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }, [
            el('div', { display: 'flex', fontSize: 16, fontWeight: 600, color: 'rgba(246,251,251,0.88)' }, (c.builtBy || 'Built by Piets Technology Solutions') + ' · ' + (c.builtPhone || '631-871-5957')),
            el('div', { display: 'flex', marginTop: 5, fontSize: 13, fontWeight: 400, color: 'rgba(246,251,251,0.72)' }, 'Picture: Sentinel-2 cloudless, s2maps.eu, by EOX (Copernicus Sentinel data 2016 & 2017)'),
          ]),
        ]),
      ]),
    ]),
  ]);
}

export async function png(st, c) {
  const r = new ImageResponse(picture(st, c), { width: 1200, height: 630, fonts: load().fonts });
  return Buffer.from(await r.arrayBuffer());
}

export default async function handler(req, res) {
  const id = cleanId(new URL(req.url, 'http://x').searchParams.get('id'));
  try {
    const st = id ? await storyById(id) : null;
    if (!st) { res.statusCode = 404; res.setHeader('Content-Type', 'text/plain; charset=utf-8'); res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60'); return res.end('This story is no longer posted.'); }
    const buf = await png(N.brief(st), client());
    res.statusCode = 200; res.setHeader('Content-Type', 'image/png'); res.setHeader('Content-Length', String(buf.length));
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=604800, stale-while-revalidate=2592000');
    res.end(buf);
  } catch (e) {
    console.error('li-share', e && e.message);
    res.statusCode = 502; res.setHeader('Content-Type', 'text/plain; charset=utf-8'); res.setHeader('Cache-Control', 'no-store');
    res.end('The picture could not be made right now.');
  }
}
