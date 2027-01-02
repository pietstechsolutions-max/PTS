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
  t.setAttribute('role', kind === 'bad' ? 'alert' : 'status'); // a red notice is read out at once
  t.textContent = text; t.dataset.kind = kind; t.classList.add('on');
  // the notice lies exactly over the top bar (wherever the bar is right now), so it never sits on a button or half over two things
  const place = () => { const bar = document.querySelector('.top'); if (!bar) return; const r = bar.getBoundingClientRect(); t.style.top = Math.max(0, r.top) + 'px'; t.style.minHeight = r.height + 'px'; };
  place(); window.removeEventListener('scroll', toastPlace); toastPlace = place; window.addEventListener('scroll', toastPlace, { passive: true });
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.classList.remove('on'); window.removeEventListener('scroll', toastPlace); }, kind === 'info' ? 6000 : 4200);
}
/** Puts the little notice away. Called when the person moves to another page, so it never sits on top of a button there. */
export const hush = () => { clearTimeout(toastTimer); document.querySelector('.toast')?.classList.remove('on'); };
/** Shows why something did not go through. In the preview, saving is switched off on purpose and says so calmly. */
export const nope = (r) => toast(r.preview ? r.error : stuck(r.error || 'That did not work. Please try again.'), r.preview ? 'info' : 'bad');
/** Every error says what to do next and ends with the phone number (owner's rule, Dec 7 2026). */
export const STUCK = 'Stuck? Call or text 631-871-5957.';
export const stuck = (msg) => (/631-871-5957/.test(msg || '') ? msg : `${msg || 'That did not work.'} ${STUCK}`);
export const errBox = (msg) => (msg ? `<p class="error" role="alert">${esc(stuck(msg)).replaceAll('631-871-5957', '<span class="nb">631-871-5957</span>')}</p>` : ''); // the phone number never breaks across two lines
/** A password box with a show and hide eye. The phone or computer offers to save it, because the box says what it is. */
export const pwBox = (id, kind = 'current-password', label = 'Password', more = '') => `<label for="${id}">${label}</label><div class="pw"><input id="${id}" name="${id === 'npw' ? 'password' : id}" type="password" autocomplete="${kind}" minlength="8" maxlength="128" required ${more}><button type="button" class="eye" data-eye aria-label="Show password" aria-pressed="false">${icon('eye')}</button></div>`;
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-eye]'); if (!b) return;
  const inp = b.parentElement.querySelector('input'); const show = inp.type === 'password';
  inp.type = show ? 'text' : 'password'; b.setAttribute('aria-pressed', String(show)); b.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); b.innerHTML = icon(show ? 'eyeoff' : 'eye');
});
/** The buttons for "send my code by text, call or email", with the address hidden except the end. */
export const waysButtons = (ways, act = 'send-code') => `<div class="codeways">${ways.map((w) => `<button type="button" class="btn ghost" data-act="${act}" data-channel="${w.channel}">${icon(w.channel === 'email' ? 'mail' : w.channel === 'call' ? 'phone' : 'chat')}<span>${esc(w.name)}<small>${esc(w.to)}</small></span></button>`).join('')}</div>`;
/** One more code for the few risky things (seeing a saved password, changing Wi-Fi, the card, the phone, email or password). Resolves true when the code was right. */
export function askCode(ways) {
  return new Promise((done) => {
    const box = document.createElement('div'); box.className = 'sheet'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Quick security check');
    const draw = (sentTo = '', practice = '', error = '') => {
      box.innerHTML = `<div class="sheet-card panel"><span class="pulse">${icon('shield')}</span><h2>Quick Security Check</h2>
        <p>${sentTo ? `Type the 6-digit code we sent to <strong>${esc(sentTo)}</strong>.` : 'For your safety, we send a code before showing or changing this. Pick where it goes.'}</p>
        ${sentTo ? `${practice ? `<p class="practice-code">${PREVIEW ? 'Preview' : 'Practice mode'}: your code is <strong>${esc(practice)}</strong></p>` : ''}<form data-sheet><label for="step-code">Code</label><input id="step-code" name="code" class="code" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="one-time-code" required>${errBox(error)}<button class="btn wide">Confirm</button></form>
          <p class="hint center">No code? <a href="#" data-sheet-again>Send it another way</a>.</p>` : `${waysButtons(ways, 'sheet-send')}${errBox(error)}`}
        <div class="actions"><button type="button" class="btn ghost small" data-sheet-cancel>Cancel</button></div></div>`;
      (box.querySelector('input') || box.querySelector('.codeways button'))?.focus();
    };
    const close = (ok) => { box.remove(); document.body.classList.remove('sheet-open'); done(ok); };
    box.addEventListener('click', async (e) => {
      if (e.target.closest('[data-sheet-cancel]') || e.target === box) return close(false);
      if (e.target.closest('[data-sheet-again]')) { e.preventDefault(); return draw(); }
      const b = e.target.closest('[data-act="sheet-send"]'); if (!b) return;
      e.preventDefault(); e.stopPropagation(); b.disabled = true;
      const r = await api('/step/send', { channel: b.dataset.channel }); b.disabled = false;
      return r.ok ? draw(r.sent_to, r.practice_code) : draw('', '', r.error);
    }, true);
    box.addEventListener('submit', async (e) => {
      e.preventDefault(); const code = box.querySelector('input').value; const sentTo = box.querySelector('strong')?.textContent || '';
      const practice = box.querySelector('.practice-code strong')?.textContent || '';
      const r = await api('/step/check', { code }); return r.ok ? close(true) : draw(sentTo, practice, r.error);
    });
    document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape' && box.isConnected) { document.removeEventListener('keydown', esc); close(false); } });
    document.body.appendChild(box); document.body.classList.add('sheet-open'); draw();
  });
}
/** Calls the hub; if it asks for one more code, asks for it, then tries once more. */
/** A button that is hard to take back asks for a second tap: the first tap changes its words for a few seconds (data-arm holds them). */
export function armed(el) {
  if (el.dataset.armed === '1') { el.dataset.armed = ''; return true; }
  const was = el.innerHTML; el.dataset.armed = '1'; el.textContent = el.dataset.arm || 'Tap Again to Confirm'; el.classList.add('arm');
  setTimeout(() => { if (el.isConnected && el.dataset.armed === '1') { el.dataset.armed = ''; el.innerHTML = was; el.classList.remove('arm'); } }, 6000);
  return false;
}
export async function guarded(path, body = {}) {
  let r = await api(path, body);
  if (r.status === 428 && r.need_code) { if (!(await askCode(r.ways || []))) return { ok: false, cancelled: true }; r = await api(path, body); }
  return r;
}

const PATHS = {
  home: '<path d="M4 11.5 12 5l8 6.5"/><path d="M6.5 10v9h11v-9"/>',
  camera: '<path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h9A2.5 2.5 0 0 1 17 8.5v7a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 3 15.5z"/><path d="m17 10.5 4-2.3v7.6l-4-2.3"/>',
  recorder: '<rect x="3" y="6" width="18" height="12" rx="2.5"/><circle cx="8" cy="12" r="1.6"/><path d="M12.5 10.5h5M12.5 13.5h3"/>',
  printer: '<path d="M7 9V3.5h10V9M7 17.5H5a1.5 1.5 0 0 1-1.5-1.5v-5A1.5 1.5 0 0 1 5 9.5h14a1.5 1.5 0 0 1 1.5 1.5v5a1.5 1.5 0 0 1-1.5 1.5h-2"/><path d="M7 14h10v6.5H7z"/>',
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
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2.500"/><path d="m4 7.500 8 6 8-6"/>',
  eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3 3l18 18"/><path d="M10.600 6.100A9.700 9.700 0 0 1 12 6c6 0 9.500 6 9.500 6a16 16 0 0 1-3 3.700M6.400 7.700A15.500 15.500 0 0 0 2.500 12S6 18 12 18a9 9 0 0 0 4-.9"/><path d="M9.900 9.900a3 3 0 0 0 4.200 4.200"/>',
  shield: '<path d="M12 3 5 6v5.500c0 4.300 3 7.900 7 9.500 4-1.600 7-5.200 7-9.500V6z"/><path d="m9 12 2.200 2.200L15.500 10"/>',
  phone: '<path d="M6.500 3.500h3l1.500 4-2 1.300a11 11 0 0 0 6.200 6.200l1.300-2 4 1.500v3a2 2 0 0 1-2.200 2A17.500 17.500 0 0 1 4.500 5.700a2 2 0 0 1 2-2.200z"/>',
  chat: '<path d="M4 5.500h16v10H9l-5 4z"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
  qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2"/>'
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

/** Piets tools in the hub (Dec 11 2026, Matt: "my tools in the hub"). Network Check and Remote Help are real pages on the
 *  website that anyone can use today. Piets Lister: clients see the reselling service page, the office opens the team's Lister board. */
export function toolsPanel(office = false) {
  const t = (href, ic, name, line, cta) => `<a class="tool reveal" href="${href}"><span class="ico">${icon(ic)}</span><h3>${name}</h3><p>${line}</p><span class="btn small">${cta}</span></a>`;
  return `<section class="panel reveal tools-panel"><h2>${office ? 'Piets Tools' : 'Piets Tools for You'}</h2>
    <p>${office ? 'The same tools your clients see. Open them on a job or send a client the link.' : 'Free to use any time. Nothing to sign up for.'}</p>
    <div class="toolrow">
      ${t('/network-tools', 'network', 'Network Check', 'Speed test, why it feels slow, Wi-Fi dead spots and a report you can send us.', 'Open Network Check')}
      ${t('/remote-help', 'help', 'Remote Help', 'Get the free remote help app, then call or text us the ID on your screen.', 'Open Remote Help')}
      ${office
        ? `<a class="tool reveal" href="https://claude.ai/artifact/Y9ZMQYj4oTospGXfpHBMTZ" target="_blank" rel="noopener"><span class="ico">${icon('card')}</span><h3>Piets Lister</h3><p>The team's listing board: photos, ads for every site, price check, sold and shipped.</p><span class="btn small">Open Piets Lister</span></a>`
        : t('/lister', 'card', 'Piets Lister', 'We list and sell your old gear for you on eBay, Marketplace and more.', 'See How It Works')}
    </div></section>`;
}
