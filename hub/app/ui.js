// Piets Client Hub - shared bits for every screen: talking to the hub, safe text, money, dates, icons, moving around.
// PREVIEW is only true in the click-through preview (example data baked in, no server). The real hub never sets it.
export const PREVIEW = typeof window.HUB_PREVIEW === 'object' && window.HUB_PREVIEW !== null;
export const BASE = PREVIEW ? '#' : '/hub';
export const LOGO = PREVIEW ? 'logo-mark.svg' : '/assets/cine/img/logo-mark.svg';
export const TEL = '+16318715957';

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const money = (cents) => '$' + (Math.round(cents || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const date = (iso) => (iso ? new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '');
export const dateTime = (iso) => (iso ? new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

export async function api(path, body) {
  if (PREVIEW) return window.HUB_PREVIEW.api(path, body);
  const opt = body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json', 'x-hub': '1' }, body: JSON.stringify(body) };
  let r;
  const [route, extra] = path.split('?'); // the path rides in the address after the ?, so the website host needs no special routing rule for it
  try { r = await fetch('/api/hub?__p=' + encodeURIComponent(route.replace(/^\//, '')) + (extra ? '&' + extra : ''), { credentials: 'same-origin', ...opt }); } catch { return { ok: false, error: 'No connection. Check your internet and try again.', status: 0 }; }
  let j = null; try { j = await r.json(); } catch { /* not json */ }
  if (!j) return { ok: false, error: 'Something went wrong on our side. Please call 631-871-5957.', status: r.status };
  return { ...j, status: r.status, ok: j.ok !== false && r.ok };
}

// ---------- moving around (real hub: /hub/... addresses; preview: kept in memory, with a plain #name so Back still works) ----------
let previewRoute = '/';
const names = new Map(); // plain #name -> the full place it stands for
const nameOf = (route) => route.split('?')[0].replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'home';
const fire = () => window.dispatchEvent(new Event('hub:route'));
export const here = () => (PREVIEW ? previewRoute.split('?')[0] : location.pathname.replace(/^\/hub/, '').replace(/\/+$/, '')) || '/';
export const query = () => new URLSearchParams(PREVIEW ? previewRoute.split('?')[1] || '' : location.search);
export function go(path, replace = false) {
  if (PREVIEW) {
    previewRoute = path || '/'; const n = nameOf(previewRoute); names.set(n, previewRoute);
    try { if (replace) history.replaceState(null, '', '#' + n); else if (location.hash !== '#' + n) location.hash = n; } catch { /* a locked-down frame: the in-memory route still works */ }
  } else {
    const url = BASE + (path === '/' ? '' : path);
    if (replace) history.replaceState(null, '', url); else history.pushState(null, '', url);
  }
  fire();
}
if (PREVIEW) {
  const fromHash = () => { let n = ''; try { n = location.hash.replace(/^#/, ''); } catch { /* no hash to read */ } return names.get(n) || (n && n !== 'home' ? '/' + n.replace(/-/g, '/') : '/'); };
  previewRoute = fromHash();
  window.addEventListener('hashchange', () => { const r = fromHash(); if (nameOf(r) !== nameOf(previewRoute)) { previewRoute = r; fire(); } });
} else {
  window.addEventListener('popstate', fire);
}

let toastTimer; let toastPlace = () => {};
export function toast(text, kind = 'ok') {
  let t = document.querySelector('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = text; t.dataset.kind = kind; t.classList.add('on');
  // the notice lies exactly over the top bar (wherever the bar is right now), so it never sits on a button or half over two things
  const place = () => { const bar = document.querySelector('.top'); if (!bar) return; const r = bar.getBoundingClientRect(); t.style.top = Math.max(0, r.top) + 'px'; t.style.minHeight = r.height + 'px'; };
  place(); window.removeEventListener('scroll', toastPlace); toastPlace = place; window.addEventListener('scroll', toastPlace, { passive: true });
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.classList.remove('on'); window.removeEventListener('scroll', toastPlace); }, kind === 'info' ? 6000 : 4200);
}
/** Puts the little notice away. Called when the person moves to another page, so it never sits on top of a button there. */
export const hush = () => { clearTimeout(toastTimer); document.querySelector('.toast')?.classList.remove('on'); };
/** Shows why something did not go through. In the preview, saving is switched off on purpose and says so calmly. */
export const nope = (r) => toast(r.error || 'That did not work. Please try again, or call 631-871-5957.', r.preview ? 'info' : 'bad');

const PATHS = {
  home: '<path d="M4 11.5 12 5l8 6.5"/><path d="M6.5 10v9h11v-9"/>',
  camera: '<path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h9A2.5 2.5 0 0 1 17 8.5v7a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 3 15.5z"/><path d="m17 10.5 4-2.3v7.6l-4-2.3"/>',
  recorder: '<rect x="3" y="6" width="18" height="12" rx="2.5"/><circle cx="8" cy="12" r="1.6"/><path d="M12.5 10.5h5M12.5 13.5h3"/>',
  network: '<path d="M4.5 10.5a11 11 0 0 1 15 0M7.5 13.6a6.6 6.6 0 0 1 9 0"/><circle cx="12" cy="17.2" r="1.3"/>',
  door: '<rect x="6" y="3" width="12" height="18" rx="2"/><circle cx="14.6" cy="12" r="1"/>',
  piet_box: '<rect x="3" y="5" width="18" height="11" rx="2"/><path d="M8 20h8M12 16v4"/>',
  other: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 12h6"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18"/>',
  card: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h4"/>',
  help: '<path d="M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v7a2.5 2.5 0 0 1-2.5 2.5H12l-4.500 4v-4A2.500 2.500 0 0 1 5 13.500z"/>',
  user: '<circle cx="12" cy="8.5" r="3.6"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  people: '<circle cx="9" cy="9" r="3.2"/><path d="M3 19a6 6 0 0 1 12 0"/><path d="M16 6.2a3 3 0 0 1 0 5.600M17.500 14.200A5.500 5.500 0 0 1 21 19"/>',
  lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="2.2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  alert: '<path d="M12 4 3 19h18z"/><path d="M12 10v4M12 16.800v.2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.500M12 18.500V21M3 12h2.500M18.500 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M5.600 18.400l1.800-1.800M16.600 7.400l1.800-1.800"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="m10 8.500 5.500 3.500-5.500 3.500z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.200 2"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2.500"/><path d="m4 7.500 8 6 8-6"/>'
};
export const icon = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name] || PATHS.other}</svg>`;

export const chip = (text, tone = '') => `<span class="chip ${tone}">${esc(text)}</span>`;
export const empty = (ic, title, text, actions = '') => `<div class="panel empty reveal"><span class="ico big">${icon(ic)}</span><h2>${esc(title)}</h2><p>${esc(text)}</p>${actions ? `<div class="actions">${actions}</div>` : ''}</div>`;
/** Reads a form into a plain object. Checkboxes become true or false. */
export function formData(form) {
  const out = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === 'checkbox') out[el.name] = el.checked; else if (el.type === 'radio') { if (el.checked) out[el.name] = el.value; } else out[el.name] = el.value;
  }
  return out;
}
