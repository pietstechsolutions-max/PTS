// Piets Client Hub - demo review screens (Dec 6 2026).
// Client: look at the demo, point at any part of it, say what is wrong, list what to add, change or what is missing, send it.
// Office: every note waits for the owner's call (approve or decline). A fixed page waits beside the old one (before and after)
// and the owner picks which one the client sees. The demo runs in a boxed-in frame: it can never touch the hub's sign-in.
import { esc, dateTime, api, toast, nope, icon, chip, empty, BASE, PREVIEW, go, stuck } from './ui.js';
import { S, shell, register, rerender } from './hub.js';

const head = (kicker, title, sub = '') => `<div class="head reveal"><span class="kicker">${esc(kicker)}</span><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div>`;
const frameTag = (cls, title, pass, html) => `<iframe class="rv-frame ${cls}" title="${esc(title)}" sandbox="allow-scripts" ${PREVIEW ? `srcdoc="${esc(html || '')}"` : `src="/api/hub?__p=demo-page&amp;t=${encodeURIComponent(pass || '')}"`}></iframe>`;
const siteFrame = (cls, title, url) => `<iframe class="rv-frame ${cls}" title="${esc(title)}" sandbox="allow-scripts" src="${esc(url)}"></iframe>`;
const pageName = (file) => { const p = (RV.pages || []).find((x) => x.file === file); return p ? p.name : (file || '').replace(/\.html$/, ''); };
const tone = { open: 'good', closed: 'info', ended: 'warn', blocked: 'bad', paused: 'bad' };
export const stateChip = (d) => chip(d.state === 'open' ? `Open Until ${dateTime(d.open_until)}` : d.state_name, tone[d.state] || 'info');
/** The office and a reseller share the demo screen and its Open, Block and New Code buttons; each talks to their own addresses. */
const desk = () => (S.me && S.me.reseller ? '/reseller' : '/office');
const RV = { view: 'computer', id: 0, picking: false, picked: null, notes: [], office: false, editing: false, dirty: false, saving: false, imgSel: '', site: '', pages: [], page: '', showNext: '', fresh: null };
const frame = () => document.querySelector('.rv-frame.main');
const tell = (msg) => { const f = frame(); if (f && f.contentWindow) f.contentWindow.postMessage(msg, '*'); };
const spots = () => RV.notes.filter((n) => n.kind === 'spot' && n.spot);
const pins = () => tell({ piets: 'pins', pins: spots().map((n, i) => ({ n: i + 1, page: n.spot.page || '', sel: n.spot.sel, x: n.spot.x, y: n.spot.y, ox: n.spot.ox || 0, oy: n.spot.oy || 0 })).filter((p) => !RV.site || p.page === RV.page) }); // a demo site: only this page's pins
const cueHtml = (notes) => { const n = notes.filter((x) => x.mine).length; return n && !RV.picked ? `<button type="button" class="btn rv-sendnow" data-act="rv-send">Submit ${n} Note${n === 1 ? '' : 's'}<span class="lg">&nbsp;to Piets</span></button>` : ''; };
const cue = () => { const el = document.getElementById('rv-cue'); if (el) el.innerHTML = cueHtml(RV.notes); };
const unsheet = () => { const f = frame(); if (f) f.style.height = ''; };
// Dec 8 2026 (Matt: "phone/desktop switch"): the demo shown at phone width or full width, client and office alike
const viewSwitch = () => `<div class="rv-switch rv-view" role="group" aria-label="Screen size"><button type="button" class="${RV.view === 'phone' ? '' : 'on'}" aria-pressed="${RV.view !== 'phone'}" data-act="rv-view" data-to="computer">Computer</button><button type="button" class="${RV.view === 'phone' ? 'on' : ''}" aria-pressed="${RV.view === 'phone'}" data-act="rv-view" data-to="phone">Phone</button></div>`;
const seenOn = (sp) => (sp && sp.vw ? `<small class="rv-pg">${sp.dev === 'phone' ? 'Phone' : 'Computer'} screen, ${sp.vw} x ${sp.vh}${sp.fw && sp.fw !== sp.vw ? ` (page shown ${sp.fw} wide)` : ''}</small>` : '');
const shotImg = (n) => (n.shot ? `<details class="rv-shot"><summary><img src="${esc(n.shot)}" alt="Picture of the spot" loading="lazy"></summary><img src="${esc(n.shot)}" alt="Picture of the spot, larger"></details>` : '');
const quote = (n) => (n.excerpt ? `<q>${esc(n.excerpt.length > 90 ? n.excerpt.slice(0, 90) + '...' : n.excerpt)}</q>` : '');

// ---------- client ----------
/** The rows on the home page: one per demo, with a way in while the review is open. */
export const homePanel = (demos) => (demos && demos.length ? `<section class="panel reveal rv-home"><h2>Your Website Preview</h2>${demos.map((d) => `<div class="row flat"><span><strong>${esc(d.title)}</strong><small>${d.state === 'open' ? 'Open it, pin a note on anything and tell us what to change.' : d.state === 'paused' ? 'Paused with your account. Pay what is due and it opens again.' : d.state === 'blocked' || d.state === 'ended' ? 'The review is closed. Call or text 631-871-5957 to open it again.' : 'We will tell you when it is ready to look at.'}</small></span><span class="end">${stateChip(d)}${d.state === 'open' ? `<a class="btn small" href="${BASE}/demo/${d.id}">Review My Demo</a>` : ''}</span></div>`).join('')}</section>` : '');

function side(r) {
  const sp = r.notes.filter((n) => n.kind === 'spot'); const rest = r.notes.filter((n) => n.kind !== 'spot'); const fresh = r.notes.filter((n) => n.mine).length; // notes not sent yet
  const where = (n) => (RV.site && n.spot && n.spot.page ? `<small class="rv-pg">${esc(pageName(n.spot.page))} page</small>` : '');
  const row = (n, label) => `<div class="rv-note"><b class="rv-n">${label}</b><div><strong>${esc(n.kind === 'spot' ? n.what : n.kind_name)}</strong>${where(n)}${quote(n)}<p>${esc(n.body)}</p><small class="rv-st rv-st-${esc(String(n.status).toLowerCase().replace(/\s+/g, '-'))}">${esc(n.status === 'Draft' ? 'Not Sent Yet' : n.status)}</small></div><span class="rv-do">${n.kind === 'spot' ? `<button type="button" class="link" data-act="rv-show" data-sel="${esc(n.spot ? n.spot.sel : '')}" data-page="${esc(n.spot && n.spot.page ? n.spot.page : '')}">Show</button>` : ''}${n.mine ? `<button type="button" class="link" data-act="rv-remove" data-id="${n.id}">Remove</button>` : ''}</span></div>`;
  return `<div id="rv-form">${RV.picked ? pickForm(r) : ''}</div>
    <section class="panel"><h2>Your Notes</h2>${sp.length ? sp.map((n, i) => row(n, i + 1)).join('') : '<p class="fine">Tap Highlight Something, then tap the part of the page you mean.</p>'}</section>
    <section class="panel"><h2>Anything Missing?</h2>
      <form data-do="rv-note" class="rv-f"><input type="hidden" name="kind" value="missing"><label class="rv-l" for="rv-body">Tell Us What to Add</label><textarea id="rv-body" name="body" rows="3" maxlength="1000" required placeholder="Example: add our office hours."></textarea><div class="actions"><button class="btn small">Add Note</button></div></form>
      ${rest.map((n) => row(n, n.kind === 'add' ? '+' : n.kind === 'missing' ? '?' : '~')).join('')}</section>
    <section class="panel rv-send"><button type="button" class="btn" data-act="rv-send" ${fresh ? '' : 'disabled'}>Send to Piets${fresh ? ` (${fresh})` : ''}</button><p class="fine">${r.demo.sent_at && !fresh ? 'Sent. Piets has your notes. You can add more until the review closes.' : 'Nothing on your site changes until Piets looks at your notes.'}</p></section>`;
}
const pickForm = (r) => `<section class="panel rv-picked"><h2>Selected Area</h2><div class="rv-shot-now" id="rv-shot-now">${RV.picked.shot ? `<img src="${esc(RV.picked.shot)}" alt="Picture of the part you picked">` : ''}</div>${RV.picked.excerpt ? `<q>${esc(RV.picked.excerpt.slice(0, 120))}</q>` : '<p class="fine">That part of the page.</p>'}
    <form data-do="rv-spot" class="rv-f"><span class="rv-l">What Is Wrong Here?</span><div class="rv-picks">${r.whats.map((w) => `<label><input type="radio" name="what" value="${esc(w)}" ${w === RV.picked.guess ? 'checked' : ''}><span>${esc(w)}</span></label>`).join('')}</div>
      <label class="rv-l" for="rv-spot-body">What Should It Say or Look Like?</label><textarea id="rv-spot-body" name="body" rows="3" maxlength="1000" required placeholder="Example: our office is at 61 Montauk Hwy, not 35."></textarea>
      <div class="actions"><button class="btn small">Save Note</button><button type="button" class="btn small ghost" data-act="rv-cancel">Cancel</button></div></form></section>`;

export async function clientScreen(id) {
  const r = await api('/demos/' + id);
  if (!r.ok) return shell(empty('alert', 'That Did Not Work', r.error || 'Please try again, or call 631-871-5957.'), '/');
  Object.assign(RV, { id: Number(id), picking: false, picked: null, notes: r.notes, office: false, last: r, site: r.site_url || '', pages: r.site_pages || [], page: r.site_start || '', showNext: '' });
  if (r.closed && r.demo.state === 'paused') return shell(`${head('Demo Review', r.demo.title)}${S.me.review_demo
    ? empty('lock', 'Your Demo Is Paused.', 'The account is paused. Sign in to your Client Hub to pay what is due, and your demo opens again. Or call or text 631-871-5957.', `<a class="btn" href="tel:+16318715957">Call Us</a><a class="btn ghost" href="sms:+16318715957">Text Us</a>`)
    : empty('lock', 'Your Demo Is Paused.', 'Your account is paused. Pay what is due and your demo opens again.', `<a class="btn" href="${BASE}/billing">Pay Now</a><a class="btn ghost" href="${BASE}/help">Support</a>`)}`, '/');
  if (r.closed) return shell(`${head('Demo Review', r.demo.title)}${empty('lock', r.demo.state === 'blocked' ? 'This Review Is Closed.' : r.demo.state === 'ended' ? 'This Review Has Ended.' : 'This Demo Is Not Open Yet.', 'Call or text 631-871-5957 and we will open it for you.', `<a class="btn" href="tel:+16318715957">Call Us</a><a class="btn ghost" href="sms:+16318715957">Text Us</a>`)}`, '/');
  const frameHtml = r.site_url ? siteFrame('main', 'Your demo website', r.site_url + r.site_start) : frameTag('main', 'Your demo page', r.page, r.page_html);
  return shell(`${head('Demo Review', r.demo.title, `Open until ${dateTime(r.demo.open_until)}.`)}
    <section class="rv"><p class="rv-hint" role="status">Tap Highlight Something, then tap the part of the page it is about.</p>
    <div class="rv-bar"><button type="button" class="btn" data-act="rv-pick">${icon('plus')}<span>Highlight Something</span></button>${r.site_url ? `<span class="rv-page" id="rv-page">${esc(pageName(r.site_start))} page</span>` : ''}${viewSwitch()}</div>
    <div class="rv-main ${RV.view === 'phone' ? 'rv-phone' : ''}">${frameHtml}<p class="rv-under">${r.site_url ? 'Every page works: use the site\'s own menu. Scroll inside the frame.' : 'Scroll inside the frame to see the whole page.'}</p></div>
    <aside class="rv-side" id="rv-side">${side(r)}</aside></section>`, '/');
}
async function refreshSide(keepPick = false) {
  const r = await api('/demos/' + RV.id); if (!r.ok) return rerender();
  if (r.closed) return rerender();
  if (!keepPick) { RV.picked = null; tell({ piets: 'unpick' }); unsheet(); }
  RV.notes = r.notes; RV.last = r; cue();
  const el = document.getElementById('rv-side'); if (el) el.innerHTML = side(r);
  pins();
}
/** Edit It Myself: the page turns editable; Save sends the edited page to Piets as a suggestion. */
function setEditing(on) {
  if (on && RV.picking) setPicking(false);
  RV.editing = on; RV.dirty = false; tell({ piets: 'edit', on });
  const bar = document.getElementById('rv-editbar'); if (bar) bar.hidden = !on;
  const save = document.querySelector('[data-act="rv-save"]'); if (save) save.disabled = true;
  for (const b of document.querySelectorAll('.rv-bar [data-act="rv-edit"], .rv-bar [data-act="rv-pick"]')) b.hidden = on;
  const h = document.querySelector('.rv-hint'); if (h) h.textContent = on ? 'Editing: type right on the page, or click a photo.' : 'Select Pin a Note, then click the part of the page it is about.';
  if (!on) { const f = frame(); if (f && !PREVIEW) f.src = f.src; } // back to the page as it is, until Piets decides
}
/** A new photo: made smaller first (1600 pixels at most), so the edited page stays light. */
async function photo(file) {
  const url = URL.createObjectURL(file); const img = new Image(); img.src = url; await img.decode();
  const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)); const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
  return c.toDataURL('image/jpeg', 0.82);
}
document.addEventListener('change', async (e) => {
  if (e.target.id !== 'rv-photo' || !e.target.files[0]) return;
  try { tell({ piets: 'img-set', sel: RV.imgSel, src: await photo(e.target.files[0]) }); toast('Photo swapped. Save My Changes when you are done.'); } catch { toast('That photo did not open. Try a JPG or PNG.', 'bad'); }
  e.target.value = '';
});
function setPicking(on) {
  RV.picking = on; tell({ piets: 'pick', on });
  const b = document.querySelector('[data-act="rv-pick"]'); const h = document.querySelector('.rv-hint');
  if (b) { b.classList.toggle('on', on); b.querySelector('span').textContent = on ? 'Cancel' : 'Highlight Something'; }
  if (h) h.textContent = on ? 'Now tap the part of the page.' : 'Tap Highlight Something, then tap the part of the page it is about.';
}
window.addEventListener('message', (e) => {
  const m = e.data || {}; if (typeof m.piets !== 'string') return;
  const frames = [...document.querySelectorAll('.rv-frame')]; const from = frames.find((x) => x.contentWindow === e.source); if (!from) return;
  if (m.piets === 'scroll') { for (const x of frames) if (x !== from && x.contentWindow) x.contentWindow.postMessage({ piets: 'scrollto', r: Number(m.r) || 0 }, '*'); return; } // Before and After move together
  if (from !== frame()) return;
  if (m.piets === 'ready') {
    if (RV.site && m.page) { RV.page = String(m.page); const el = document.getElementById('rv-page'); if (el) el.textContent = pageName(RV.page) + ' page'; if (RV.picking) tell({ piets: 'pick', on: true }); }
    if (RV.editing) tell({ piets: 'edit', on: true }); pins();
    if (RV.showNext && (!RV.site || m.page === RV.showNext.page)) { const sel = RV.showNext.sel; RV.showNext = ''; setTimeout(() => tell({ piets: 'show', sel }), 400); }
    return;
  }
  if (m.piets === 'dirty' && RV.editing) { RV.dirty = true; const b = document.querySelector('[data-act="rv-save"]'); if (b) b.disabled = false; return; }
  if (m.piets === 'img' && RV.editing) { RV.imgSel = String(m.sel || '').slice(0, 400); document.getElementById('rv-photo')?.click(); return; }
  if (m.piets === 'html' && RV.saving) {
    RV.saving = false; const html = String(m.html || '');
    if (html.length > 3000000) return toast('That is too big to save. Use fewer or smaller photos, or call 631-871-5957.', 'bad');
    api(`/demos/${RV.id}/suggest`, { html }).then((r) => { if (!r.ok) return nope(r); toast('Saved. Piets has your version. Nothing changes until it is approved.'); setEditing(false); refreshSide(true); });
    return;
  }
  if (m.piets === 'shot' && RV.picked && !RV.office && String(m.sel || '') === RV.picked.sel && /^data:image\/jpeg;base64,/.test(String(m.src || '')) && String(m.src).length < 400000) {
    RV.picked.shot = String(m.src); const el = document.getElementById('rv-shot-now'); if (el) el.innerHTML = `<img src="${esc(RV.picked.shot)}" alt="Picture of the part you picked">`; return;
  }
  if (m.piets === 'picked' && !RV.office && RV.picking) {
    const guess = /^(img|picture|svg|video|canvas)$/.test(m.tag) ? 'Picture' : /^(h\d|p|span|a|li|button|small|b|strong|label)$/.test(m.tag) ? 'Text' : 'Layout';
    RV.picked = { page: String(m.page || RV.page || '').slice(0, 60), sel: String(m.sel || '').slice(0, 300), excerpt: String(m.excerpt || '').slice(0, 160), tag: String(m.tag || '').slice(0, 12), x: Number(m.x) || 0, y: Number(m.y) || 0, ox: Number(m.ox) || 0, oy: Number(m.oy) || 0, vw: window.innerWidth, vh: window.innerHeight, fw: Number(m.vw) || 0, dev: RV.view === 'phone' || window.matchMedia('(max-width:640px)').matches ? 'phone' : 'computer', guess, shot: '' };
    setPicking(false);
    const el = document.getElementById('rv-form'); const f = frame(); const small = window.matchMedia('(max-width:980px)').matches; // on a phone the form is a sheet at the bottom, so the picked part stays in view above it
    cue();
    if (el) { el.innerHTML = pickForm(RV.last);
      if (small) { // the page box shrinks to end above the sheet, so the picked part is always in view and never under it
        const low = window.matchMedia('(max-width:640px)').matches ? 72 : 8; const topAt = 136;
        f.style.height = Math.max(170, window.innerHeight - el.getBoundingClientRect().height - low - topAt - 10) + 'px';
        window.scrollTo({ top: f.getBoundingClientRect().top + window.scrollY - topAt, behavior: 'instant' }); setTimeout(() => tell({ piets: 'lift' }), 80);
      } else { el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); const t = el.querySelector('textarea'); if (t) t.focus({ preventScroll: true }); } }
  }
});

// ---------- office ----------
/** The panel on a client's page in the office: their demos and a way to add one. */
export async function clientPanel(clientId) {
  const [r, st] = await Promise.all([api(`/office/clients/${clientId}/demos`), api('/office/sites')]); if (!r.ok) return '';
  const sites = st.ok ? st.sites : [];
  const own = S.me.owner;
  const rows = r.demos.map((d) => `<div class="row rv-drow"><a href="${BASE}/office/demos/${d.id}"><strong>${esc(d.title)}</strong><small>${d.site ? 'Whole website' : `Version ${d.version}`}${d.notes ? ` &middot; ${d.notes} note${d.notes === 1 ? '' : 's'}` : ''}${d.has_next ? ' &middot; a new version is awaiting your decision' : ''} &middot; ${d.seen_at ? `last looked ${dateTime(d.seen_at)}` : 'not opened yet'}</small></a><span class="end">${d.notes_new ? chip(`${d.notes_new} new`, 'warn') : ''}${stateChip(d)}${own ? `<button type="button" class="btn small" data-act="rv-open" data-id="${d.id}" data-stay="1">+24 Hours</button><button type="button" class="btn small ghost" data-act="rv-block" data-id="${d.id}" data-on="${d.blocked ? '0' : '1'}" data-stay="1">${d.blocked ? 'Turn On' : 'Turn Off'}</button>` : ''}</span></div>`).join('');
  const onoff = own && r.demos.length ? `<div class="rv-onoff"><span><strong>All Demos for This Client</strong><small>${r.demos_off ? 'Off. The client cannot open any demo.' : r.account_paused ? 'The account is paused: the client cannot open any demo until the bill is paid or you restore access.' : 'On. Each demo follows its own switch and time.'}</small></span><button type="button" class="btn small ${r.demos_off ? '' : 'ghost'}" data-act="rv-client-onoff" data-client="${clientId}" data-on="${r.demos_off ? '1' : '0'}">${r.demos_off ? 'Turn All On' : 'Turn All Off'}</button></div>` : '';
  const pick = sites.length
    ? `<label class="f"><span>Demo Website</span><select name="site" required>${sites.map((x) => `<option value="${esc(x.key)}">${esc(x.title)} (${x.pages} pages)</option>`).join('')}</select></label>`
    : `<label class="f"><span>Demo Page (One .html File)</span><input type="file" name="file" accept=".html,.htm,text/html" required></label>`;
  const uploadForm = `<form data-do="rv-upload" class="rv-f rv-upload"><h3>Upload a Demo Website</h3><p class="fine">Pick the website's folder, or a .zip of it. It needs an index.html. Then it shows in the list below.</p>
      <div class="two"><label class="f"><span>Website Folder</span><input type="file" name="folder" webkitdirectory directory multiple></label><label class="f"><span>Or a .zip File</span><input type="file" name="zip" accept=".zip,application/zip"></label></div>
      <label class="f"><span>Name the Client Sees</span><input name="title" maxlength="80" required placeholder="Jean Carbone Real Estate"></label>
      <div class="actions"><button class="btn small">Upload Website</button></div><p class="fine rv-up-status" id="rv-up-status" role="status"></p></form>`;
  return `<section class="panel reveal"><h2>Demo Review</h2>${own ? `<p class="fine"><a href="${BASE}/office/demo-sites">Manage Demo Sites</a> &middot; rename, replace with a newer upload, archive, who has which demo</p>` : ''}${onoff}${rows || '<p class="fine">No demo yet. Pick the demo website and open it. You get a link and a 6-digit code to text the client yourself.</p>'}
    ${S.me.owner ? uploadForm : ''}
    ${S.me.owner ? `<form data-do="rv-add" data-client="${clientId}" class="rv-f"><div class="two">${pick}<label class="f"><span>Open For</span><select name="hours"><option value="24" selected>24 hours</option><option value="48">48 hours</option><option value="72">3 days</option><option value="168">1 week</option></select></label></div><label class="tick"><input type="checkbox" name="share" checked> Open it now and give me the link and code</label><div class="actions"><button class="btn small">Add The Demo</button></div></form>` : ''}</section>`;
}
/** On the office's Today page: demos whose notes wait for the owner's call. */
export const waitingPanel = (demos) => `<section class="panel reveal rv-wait"><h2>Demo Feedback Awaiting Your Decision</h2>${demos.map((d) => `<a class="row" href="${BASE}/office/demos/${d.id}"><span><strong>${esc(d.title)}</strong><small>${esc(`${d.first_name} ${d.last_name}`.trim())}</small></span><span class="end">${chip(`${d.notes_new} new`, 'warn')}</span></a>`).join('')}</section>`;
/** opt (a reseller, Jan 2 2027): share = may open, block and make a code; readOnly = Piets decides on every note; active = the tab to light up. */
export async function officeScreen(id, wrap, opt = {}) {
  const home = opt.active || '/office/clients'; const share = S.me.owner || !!opt.share;
  const r = await api(`${desk()}/demos/${id}`);
  if (!r.ok) return wrap(empty('alert', 'That Did Not Work', stuck(opt.readOnly && r.status === 404 ? 'This is not on your list.' : r.error || 'Please try again.'), opt.readOnly ? `<a class="btn" href="${BASE}${desk()}">Back to Clients</a>` : ''), home);
  const d = r.demo; const own = S.me.owner; const who = `${r.client.first_name} ${r.client.last_name}`.trim() + (r.client.company ? `, ${r.client.company}` : '');
  Object.assign(RV, { id: Number(id), picking: false, picked: null, notes: r.notes, office: true, site: r.site_url || '', pages: r.site_pages || [], page: r.site_start || '', showNext: '' });
  const fresh = RV.fresh && RV.fresh.id === Number(id) ? RV.fresh : null; RV.fresh = null; // a link and code are shown once, right after they are made
  const by = (st) => r.notes.filter((n) => n.state === st); let pinNo = 0; const num = new Map(r.notes.filter((n) => n.kind === 'spot').map((n) => [n.id, ++pinNo]));
  const row = (n, btns) => `<div class="rv-note"><b class="rv-n">${n.kind === 'spot' ? num.get(n.id) : n.kind === 'add' ? '+' : n.kind === 'missing' ? '?' : '~'}</b><div><strong>${esc(n.kind_name)}${n.what ? ': ' + esc(n.what) : ''}</strong>${RV.site && n.spot && n.spot.page ? `<small class="rv-pg">${esc(pageName(n.spot.page))} page</small>` : ''}${seenOn(n.spot)}${quote(n)}<p>${esc(n.body)}</p>${shotImg(n)}<small>${dateTime(n.created_at)}${n.state === 'new' && !n.sent ? ' &middot; Draft, Not Submitted Yet' : ''}</small></div><span class="rv-do">${n.kind === 'spot' && n.spot ? `<button type="button" class="link" data-act="rv-show" data-sel="${esc(n.spot.sel)}" data-page="${esc(n.spot.page || '')}">Show</button>` : ''}${own ? btns.map(([st, label]) => `<button type="button" class="btn small ${st === 'declined' || st === 'new' ? 'ghost' : ''}" data-act="rv-decide" data-id="${n.id}" data-state="${st}">${label}</button>`).join('') : ''}</span></div>`;
  const group = (title, list, btns, none = '') => (list.length || none ? `<section class="panel reveal rv-wide"><h2>${title}${list.length ? ` (${list.length})` : ''}</h2>${list.map((n) => row(n, btns)).join('') || `<p class="fine">${none}</p>`}</section>` : '');
  const approved = by('approved');
  const forFix = approved.map((n, i) => `${i + 1}. ${n.kind_name}${n.what ? ' (' + n.what + ')' : ''}${RV.site && n.spot && n.spot.page ? ` on the ${pageName(n.spot.page)} page` : ''}${n.excerpt ? ` at "${n.excerpt}"` : ''}: ${n.body}`).join('\n');
  const timeLeft = d.open_until && new Date(d.open_until).getTime() > Date.now();
  const msg = fresh ? `Hi ${r.client.first_name || ''}, here is your website demo from Piets Technology Solutions: ${fresh.link} Your code: ${fresh.code}. It is open until ${dateTime(d.open_until)}. Tap anything to tell us what to change, then press Send.` : '';
  const sendBox = fresh ? `<section class="panel reveal rv-sendbox"><h2>Send This to ${esc(r.client.first_name || 'the Client')}</h2><p class="fine">Text or email it yourself. The code is shown only now.</p>
      <p class="rv-code"><span>Code</span><strong>${esc(fresh.code)}</strong></p><p class="rv-link"><a href="${esc(fresh.link)}" target="_blank" rel="noopener noreferrer">${esc(fresh.link)}</a></p>
      <div class="rv-copy" id="rv-copy" tabindex="0">${esc(msg)}</div><div class="actions"><button type="button" class="btn small" data-act="rv-copy">Copy Message</button>${r.client.phone ? `<a class="btn small ghost" href="sms:${esc(r.client.phone)}?&body=${encodeURIComponent(msg)}">Text It</a>` : ''}</div></section>` : '';
  const acts = `${d.blocked ? `<p class="fine">${timeLeft ? `Allow Again gives back the time that was left, until ${dateTime(d.open_until)}.` : 'The time is up too. Open For 24 Hours lets the client back in.'}</p>` : ''}<div class="actions">${share ? (d.blocked ? (timeLeft ? `<button type="button" class="btn" data-act="rv-block" data-id="${d.id}" data-on="0">Allow Again</button>` : `<button type="button" class="btn" data-act="rv-open" data-id="${d.id}">Open For 24 Hours</button>`) : `<button type="button" class="btn" data-act="rv-open" data-id="${d.id}">${d.state === 'open' ? 'Extend 24 Hours' : 'Open For 24 Hours'}</button><button type="button" class="btn ghost" data-act="rv-block" data-id="${d.id}" data-on="1">Block Access</button>`) : ''}${share && d.site && d.state === 'open' ? `<button type="button" class="btn ghost" data-act="rv-code" data-id="${d.id}">${r.has_code ? 'New Link and Code' : 'Make Link and Code'}</button>` : ''}${opt.readOnly ? '' : `<a class="btn ghost" href="${BASE}${desk()}/clients/${r.client.id}">View Client</a>`}</div>${share && d.site && d.state === 'open' && r.has_code && !fresh ? '<p class="fine">The client already has a link and code. Lost it? New Link and Code stops the old one.</p>' : ''}`;
  const compare = d.site ? `<section class="panel reveal"><h2>What the Client Sees</h2>${viewSwitch()}<div class="rv-main ${RV.view === 'phone' ? 'rv-phone' : ''}">${siteFrame('main', 'The demo website', r.site_url + r.site_start)}</div><p class="rv-under">Every page works: use the site's own menu.${opt.readOnly ? '' : ' Approve a note here, then the change is made on the demo and comes back to you before the client sees it.'}</p></section>` : d.has_next
    ? `<section class="panel reveal"><h2>Before and After</h2><p>${esc(d.next_note || 'A fixed page is waiting.')} The client still sees Before. Nothing changes until you decide.</p>
        <div class="rv-switch" role="group" aria-label="Which page to show"><button type="button" class="on" aria-pressed="true" data-act="rv-flip" data-to="before">Before</button><button type="button" aria-pressed="false" data-act="rv-flip" data-to="after">After</button></div>
        <div class="rv-two" data-show="before"><figure><figcaption>Before (Live for the Client)</figcaption>${frameTag('main', 'Before', r.page, r.page_html)}</figure><figure><figcaption>After (Awaiting Your Decision)</figcaption>${frameTag('next', 'After', r.next_page, r.next_html)}</figure></div><p class="rv-under">Scroll one page and the other follows.</p>
        ${own ? `<div class="actions"><button type="button" class="btn" data-act="rv-use" data-id="${d.id}" data-use="1">Publish New Version</button><button type="button" class="btn ghost" data-act="rv-use" data-id="${d.id}" data-use="0">Keep Current Version</button></div>` : ''}</section>`
    : `<section class="panel reveal"><h2>Client View</h2>${frameTag('main', 'The demo page', r.page, r.page_html)}
        ${own ? `<form data-do="rv-next" data-id="${d.id}" class="rv-f"><h3>Add The Fixed Page</h3><p class="fine">It waits here as After, next to Before. The client sees nothing new until you press Publish New Version.</p><div class="two"><label class="f"><span>Fixed Page (One .html File)</span><input type="file" name="file" accept=".html,.htm,text/html" required></label><label class="f"><span>What Changed</span><input name="note" maxlength="800" placeholder="Example: new headline, hours added"></label></div><div class="actions"><button class="btn small">Hold It As After</button></div></form>` : ''}</section>`;
  return wrap(`${opt.readOnly ? `<p class="back reveal"><a href="${BASE}${desk()}/clients/${r.client.id}">&larr; ${esc(`${r.client.first_name} ${r.client.last_name}`.trim())}</a></p>` : ''}${head('Demo Review', d.title, who)}${sendBox}<section class="panel reveal rv-status"><p class="rv-state"><strong>${d.state === 'open' ? 'Review Open' : d.state === 'blocked' ? 'Access Blocked' : d.state === 'ended' ? 'Review Ended' : 'Not Open Yet'}</strong></p><p>${stateChip(d)}</p>${r.client_paused ? `<p class="note bad">This account is paused. The client cannot open this demo until the bill is paid${opt.readOnly ? '' : ' or you restore access'}.</p>` : ''}${opt.readOnly ? '<p class="fine">Piets builds the demo and makes the changes. You can add time, block access and read the notes.</p>' : ''}<p class="fine">${d.seen_at ? `The client last looked ${dateTime(d.seen_at)}.` : 'The client has not opened it yet.'}</p><p class="fine">Version ${d.version}${d.sent_at ? ` &middot; notes sent ${dateTime(d.sent_at)}` : ''}</p>${acts}</section>
    ${group(opt.readOnly ? 'Notes From the Client' : 'Feedback Awaiting Your Decision', by('new'), [['approved', 'Approve'], ['declined', 'Decline']], 'No new notes.')}
    ${group('Approved Changes', approved, [['done', 'Mark Done'], ['new', 'Undo']])}
    ${approved.length && !opt.readOnly ? `<section class="panel reveal"><h2>Approved Changes, Ready to Copy</h2><p class="fine">Copy this to whoever makes the fix. ${d.has_next ? 'The fixed page is below, as After.' : 'Then add the fixed page below.'}</p><div class="rv-copy" id="rv-copy" tabindex="0">${esc(forFix)}</div><div class="actions"><button type="button" class="btn small" data-act="rv-copy">Copy Notes</button></div></section>` : ''}
    ${(r.suggestions || []).filter((x) => x.state === 'new').map((x) => `<section class="panel reveal"><h2>The Client's Own Version</h2><p>${esc(x.by || 'The client')} changed the words or photos themselves, ${dateTime(x.created_at)}. The client still sees the demo as it was. Nothing changes until you decide.</p>
        ${frameTag('sug', 'The client\'s own version', x.page, x.page_html)}
        ${own ? `<div class="actions"><button type="button" class="btn" data-act="rv-sug" data-id="${d.id}" data-sid="${x.id}" data-use="1">Use It as the After Version</button><button type="button" class="btn ghost" data-act="rv-sug" data-id="${d.id}" data-sid="${x.id}" data-use="0">Turn It Down</button></div><p class="fine">Use It puts it next to Before. You still press Publish New Version to show it to the client.</p>` : ''}</section>`).join('')}
    ${compare}
    ${group('Declined', by('declined'), [['new', 'Undo']])}${group('Done', by('done'), [])}`, home);
}

// ---------- Manage Demo Sites (Dec 8 2026, Matt: "be able to turn off the access on and off, be able to manage the sites") ----------
const kb = (n) => (n == null ? '' : n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
export async function sitesScreen(wrap) {
  const r = await api('/office/demo-sites');
  if (!r.ok) return wrap(empty('alert', 'That Did Not Work', r.error || 'Please try again.'), '/office/clients');
  const one = (x) => `<section class="panel reveal rv-site"><div class="rv-site-top"><span><strong>${esc(x.title)}</strong><small>${x.built_in ? 'Built into the website' : `Version ${x.version || 1} &middot; uploaded ${x.created_at ? dateTime(x.created_at) : ''} &middot; ${x.files || 0} files, ${kb(x.bytes)}`} &middot; ${x.pages} page${x.pages === 1 ? '' : 's'}</small></span><span class="end">${x.state === 'archived' ? chip('Archived', 'info') : chip(`${x.demos.length} demo${x.demos.length === 1 ? '' : 's'}`, x.demos.length ? 'good' : 'info')}</span></div>
    <h3>Who Has It</h3>${x.demos.length ? x.demos.map((d) => `<div class="row rv-drow"><a href="${BASE}/office/demos/${d.id}"><strong>${esc(d.client || 'Client')}</strong><small>${esc(d.state_name)}${d.state === 'open' ? ` until ${dateTime(d.open_until)}` : ''} &middot; ${d.seen_at ? `last looked ${dateTime(d.seen_at)}` : 'not opened yet'}${d.sent_at ? ` &middot; notes sent ${dateTime(d.sent_at)}` : ''}</small></a><span class="end"><button type="button" class="btn small" data-act="rv-open" data-id="${d.id}" data-stay="1">+24 Hours</button><button type="button" class="btn small ghost" data-act="rv-block" data-id="${d.id}" data-on="${d.state === 'blocked' ? '0' : '1'}">${d.state === 'blocked' ? 'Turn On' : 'Turn Off'}</button></span></div>`).join('') : '<p class="fine">No client has it yet. Add it from the client\'s page.</p>'}
    ${x.older && x.older.length ? `<h3>Older Versions (Kept)</h3>${x.older.map((o) => `<div class="row flat"><span>Version ${o.version || 1}<small>${o.created_at ? dateTime(o.created_at) : ''} &middot; ${o.files || 0} files</small></span></div>`).join('')}` : ''}
    ${x.built_in ? '' : `<details class="rv-manage"><summary>Rename, Replace or Archive</summary>
      <form data-do="rv-site-name" data-key="${esc(x.key)}" class="rv-f"><label class="f"><span>Name the Client Sees</span><input name="title" maxlength="80" required value="${esc(x.title)}"></label><div class="actions"><button class="btn small">Save Name</button></div></form>
      <form data-do="rv-upload" data-replaces="${esc(x.key)}" class="rv-f rv-upload"><h3>Replace With a Newer Upload</h3><p class="fine">Every client on this demo sees the new one right away. This upload is kept as an older version.</p>
        <div class="two"><label class="f"><span>Website Folder</span><input type="file" name="folder" webkitdirectory directory multiple></label><label class="f"><span>Or a .zip File</span><input type="file" name="zip" accept=".zip,application/zip"></label></div>
        <input type="hidden" name="title" value="${esc(x.title)}"><div class="actions"><button class="btn small">Upload Newer Version</button></div><p class="fine rv-up-status" role="status"></p></form>
      <div class="actions"><button type="button" class="btn small ghost" data-act="rv-site-archive" data-key="${esc(x.key)}" data-on="${x.state === 'archived' ? '0' : '1'}">${x.state === 'archived' ? 'Bring Back to the List' : 'Archive (Kept, Not Deleted)'}</button></div></details>`}</section>`;
  const live = r.sites.filter((x) => x.state !== 'archived'); const arch = r.sites.filter((x) => x.state === 'archived');
  return wrap(`${head('Office', 'Demo Sites', 'Every demo website, who has it and when they last looked. Nothing here goes live on the website.')}
    ${live.map(one).join('') || empty('globe', 'No Demo Sites Yet', 'Upload one from a client\'s page: Clients, the client, Demo Review.')}
    ${arch.length ? `<h2 class="reveal">Archived</h2>${arch.map(one).join('')}` : ''}`, '/office/clients');
}

// ---------- doing things ----------
const fileText = async (form) => { const f = form.querySelector('input[type="file"]').files[0]; if (!f) return ''; if (f.size > 3000000) { toast('That page is too big (3 MB at most).', 'bad'); return null; } return f.text(); };
const b64 = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(new Error('A file could not be read.')); r.readAsDataURL(blob); });
async function unzip(file) {
  const buf = new Uint8Array(await file.arrayBuffer()); const dv = new DataView(buf.buffer); const td = new TextDecoder();
  let e = buf.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('That is not a .zip file.');
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const out = [];
  for (let i = 0; i < n; i++) {
    const method = dv.getUint16(p + 10, true); const csize = dv.getUint32(p + 20, true);
    const nlen = dv.getUint16(p + 28, true); const xlen = dv.getUint16(p + 30, true); const clen = dv.getUint16(p + 32, true); const off = dv.getUint32(p + 42, true);
    const name = td.decode(buf.subarray(p + 46, p + 46 + nlen)); p += 46 + nlen + xlen + clen;
    if (name.endsWith('/')) continue;
    const at = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true); const raw = buf.subarray(at, at + csize);
    let blob;
    if (method === 0) blob = new Blob([raw]);
    else if (method === 8) blob = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
    else continue;
    out.push({ path: name, blob });
  }
  return out;
}
const post = async (path, body, ok) => { const r = await api(path, body); if (!r.ok) return nope(r); if (ok) toast(ok); return r; };
register({
  async 'rv-spot'(f, d) { if (!RV.picked) return; const { shot, ...spot } = RV.picked; const r = await post(`/demos/${RV.id}/notes`, { kind: 'spot', what: d.what || 'Something Else', spot, shot, excerpt: RV.picked.excerpt, body: d.body }, 'Saved. Press Send to Piets when you are done.'); if (r) await refreshSide(); },
  async 'rv-note'(f, d) { const r = await post(`/demos/${RV.id}/notes`, { kind: d.kind || 'missing', body: d.body }, 'Saved. Press Send to Piets when you are done.'); if (r) await refreshSide(true); },
  async 'rv-upload'(f, d) {
    const say = (t) => { const el = f.querySelector('.rv-up-status') || document.getElementById('rv-up-status'); if (el) el.textContent = t; };
    const btn = f.querySelector('button'); btn.disabled = true;
    try {
      let files = [];
      const folder = f.querySelector('input[name=folder]').files; const zip = f.querySelector('input[name=zip]').files[0];
      if (zip) { say('Opening the .zip...'); files = await unzip(zip); }
      else if (folder && folder.length) files = Array.from(folder).map((x) => ({ path: x.webkitRelativePath || x.name, blob: x }));
      else { say('Pick the website folder or a .zip first.'); return; }
      files = files.filter((x) => !/(^|\/)(\.|__MACOSX)/.test(x.path));
      const idx = files.map((x) => x.path).filter((p) => /(^|\/)index\.html?$/i.test(p)).sort((a, b) => a.split('/').length - b.split('/').length)[0];
      if (!idx) { say('There is no index.html in it. Pick the folder that holds the website\'s index.html.'); return; }
      const root = idx.slice(0, idx.length - idx.split('/').pop().length);
      files = files.filter((x) => x.path.startsWith(root)).map((x) => ({ ...x, path: x.path.slice(root.length) }));
      const MEDIA = /\.(mp4|webm|m4v|mov|mp3|m4a|wav|ogg)$/i; const tooBig = (x) => x.blob.size > (MEDIA.test(x.path) ? 80000000 : 4000000);
      const big = files.filter(tooBig); files = files.filter((x) => !tooBig(x));
      const start = await api('/office/site-uploads', { title: d.title, replaces: f.dataset.replaces || '' }); if (!start.ok) return nope(start);
      const PART = 500000; let done = 0; const jobs = files.slice();
      const one = async (x) => {
        const parts = Math.max(1, Math.ceil(x.blob.size / PART));
        for (let i = 0; i < parts; i++) {
          const data = await b64(x.blob.slice(i * PART, (i + 1) * PART));
          let r = await api(`/office/site-uploads/${start.key}/file`, { path: x.path, seq: i, data });
          if (!r.ok) r = await api(`/office/site-uploads/${start.key}/file`, { path: x.path, seq: i, data }); // one retry on a hiccup
          if (!r.ok) throw new Error(r.error || 'A file did not upload: ' + x.path);
        }
        say(`Uploading ${++done} of ${files.length} files...`);
      };
      await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) await one(jobs.shift()); }));
      const fin = await api(`/office/site-uploads/${start.key}/done`, {}); if (!fin.ok) return nope(fin);
      toast(`Uploaded: ${fin.pages} pages, ${fin.files} files.${big.length ? ` Left out (too big: over 4 MB, or 80 MB for a video): ${big.map((x) => x.path).join(', ')}` : ''} ${f.dataset.replaces ? 'Every demo on the old upload now shows this one. The old one is kept as a version.' : 'Pick it below and press Add The Demo.'}`);
      rerender();
    } catch (e) { say(String(e.message || e)); } finally { btn.disabled = false; }
  },
  async 'rv-add'(f, d) {
    if (d.site) { const r = await post(`/office/clients/${f.dataset.client}/demos`, { site: d.site, hours: d.hours || 24, share: d.share !== false }, d.share !== false ? 'Demo added and open. Send the client the link and code below.' : 'Demo added. Not open yet.'); if (!r) return; if (r.code) RV.fresh = { id: r.id, link: r.link, code: r.code }; return go(`/office/demos/${r.id}`); }
    const html = await fileText(f); if (html === null) return; const r = await post(`/office/clients/${f.dataset.client}/demos`, { title: d.title, html, hours: d.hours || 24, share: d.share !== false }, d.share !== false ? 'Demo added and shared. The client got one link; a reminder goes out before the time runs out.' : 'Demo added. Not shared yet.'); if (r) rerender(); },
  async 'rv-site-name'(f, d) { const r = await post(`/office/demo-sites/${f.dataset.key}`, { title: d.title }, 'Renamed.'); if (r) rerender(); },
  async 'rv-next'(f, d) { const html = await fileText(f); if (html === null) return; const r = await post(`/office/demos/${f.dataset.id}/next`, { html, note: d.note }, 'Held as After. The client still sees Before.'); if (r) rerender(); }
}, {
  'rv-pick'() { setPicking(!RV.picking); },
  async 'rv-site-archive'(el) { const on = el.dataset.on === '1'; const r = await post(`/office/demo-sites/${el.dataset.key}`, { archive: on }, on ? 'Archived. It is kept, and no longer offered for new demos.' : 'Back in the list.'); if (r) rerender(); },
  'rv-view'(el) { RV.view = el.dataset.to === 'phone' ? 'phone' : 'computer'; for (const m of document.querySelectorAll('.rv-main')) m.classList.toggle('rv-phone', RV.view === 'phone'); for (const b of document.querySelectorAll('[data-act="rv-view"]')) { const on = b.dataset.to === RV.view; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); } setTimeout(pins, 350); },
  async 'rv-client-onoff'(el) { const on = el.dataset.on === '1'; const r = await post(`/office/clients/${el.dataset.client}/demos-onoff`, { on }, on ? 'All demos for this client are on again (where time is left).' : 'All demos for this client are off.'); if (r) rerender(); },
  'rv-edit'() { setEditing(!RV.editing); },
  'rv-save'(el) { if (!RV.dirty) return; el.disabled = true; RV.saving = true; tell({ piets: 'grab' }); setTimeout(() => { if (RV.saving) { RV.saving = false; el.disabled = false; toast('That did not save. Try again, or call 631-871-5957.', 'bad'); } }, 8000); },
  'rv-cancel'() { RV.picked = null; tell({ piets: 'unpick' }); unsheet(); cue(); const el = document.getElementById('rv-form'); if (el) el.innerHTML = ''; },
  'rv-flip'(el) { const two = document.querySelector('.rv-two'); if (!two) return; two.dataset.show = el.dataset.to; for (const b of document.querySelectorAll('[data-act="rv-flip"]')) { b.classList.toggle('on', b === el); b.setAttribute('aria-pressed', b === el ? 'true' : 'false'); } },
  async 'rv-copy'() {
    const el = document.getElementById('rv-copy'); if (!el) return;
    try { await navigator.clipboard.writeText(el.textContent); toast('Copied.'); } catch { const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('Selected. Now press copy.', 'info'); }
  },
  'rv-show'(el) {
    const f = frame(); const pg = el.dataset.page || '';
    if (RV.site && pg && pg !== RV.page && f) { RV.showNext = { page: pg, sel: el.dataset.sel }; f.src = RV.site + pg; } // the note is on another page: open that page first
    else tell({ piets: 'show', sel: el.dataset.sel });
    if (f) f.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  },
  async 'rv-remove'(el) { const r = await post(`/demos/${RV.id}/notes/${el.dataset.id}/remove`, {}, 'Note removed.'); if (r) await refreshSide(true); },
  async 'rv-send'() { const r = await post(`/demos/${RV.id}/send`, {}, 'Sent. Piets has your notes.'); if (r) await refreshSide(true); },
  async 'rv-decide'(el) { const r = await post(`/office/demo-notes/${el.dataset.id}`, { state: el.dataset.state }); if (r) rerender(); },
  async 'rv-open'(el) { const r = await post(`${desk()}/demos/${el.dataset.id}/open`, { hours: 24 }, 'Open for 24 more hours.'); if (!r) return; if (r.code) { RV.fresh = { id: Number(el.dataset.id), link: r.link, code: r.code }; if (el.dataset.stay) return go(`${desk()}/demos/${el.dataset.id}`); } rerender(); },
  async 'rv-code'(el) { const r = await post(`${desk()}/demos/${el.dataset.id}/code`, {}, 'New link and code made. The old one stopped working.'); if (!r) return; RV.fresh = { id: Number(el.dataset.id), link: r.link, code: r.code }; rerender(); },
  async 'rv-block'(el) { const r = await post(`${desk()}/demos/${el.dataset.id}/block`, { on: el.dataset.on === '1' }, el.dataset.on === '1' ? 'Blocked. The client cannot open it.' : 'Allowed again.'); if (r) rerender(); },
  async 'rv-sug'(el) { const use = el.dataset.use === '1'; const r = await post(`/office/demos/${el.dataset.id}/suggestions/${el.dataset.sid}`, { use }, use ? 'Held as After. The client still sees Before.' : 'Turned down. It is kept on file.'); if (r) rerender(); },
  async 'rv-use'(el) { const use = el.dataset.use === '1'; const r = await post(`/office/demos/${el.dataset.id}/decide`, { use }, use ? 'The client now sees the new version.' : 'Kept the old one. The new version is filed away.'); if (r) rerender(); }
});
