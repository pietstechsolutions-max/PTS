// Piets Client Hub - demo review screens (Dec 6 2026).
// Client: look at the demo, point at any part of it, say what is wrong, list what to add, change or what is missing, send it.
// Office: every note waits for the owner's call (approve or decline). A fixed page waits beside the old one (before and after)
// and the owner picks which one the client sees. The demo runs in a boxed-in frame: it can never touch the hub's sign-in.
import { esc, dateTime, api, toast, nope, icon, chip, empty, BASE, PREVIEW } from './ui.js';
import { S, shell, register, rerender } from './hub.js';

const head = (kicker, title, sub = '') => `<div class="head reveal"><span class="kicker">${esc(kicker)}</span><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div>`;
const frameTag = (cls, title, pass, html) => `<iframe class="rv-frame ${cls}" title="${esc(title)}" sandbox="allow-scripts" ${PREVIEW ? `srcdoc="${esc(html || '')}"` : `src="/api/hub?__p=demo-page&amp;t=${encodeURIComponent(pass || '')}"`}></iframe>`;
const tone = { open: 'good', closed: 'info', ended: 'warn', blocked: 'bad' };
const stateChip = (d) => chip(d.state === 'open' ? `Open Until ${dateTime(d.open_until)}` : d.state_name, tone[d.state] || 'info');
const RV = { id: 0, picking: false, picked: null, notes: [], office: false, editing: false, dirty: false, saving: false, imgSel: '' };
const frame = () => document.querySelector('.rv-frame.main');
const tell = (msg) => { const f = frame(); if (f && f.contentWindow) f.contentWindow.postMessage(msg, '*'); };
const spots = () => RV.notes.filter((n) => n.kind === 'spot' && n.spot);
const pins = () => tell({ piets: 'pins', pins: spots().map((n, i) => ({ n: i + 1, sel: n.spot.sel, x: n.spot.x, y: n.spot.y })) });
const cueHtml = (notes) => { const n = notes.filter((x) => x.mine).length; return n && !RV.picked ? `<button type="button" class="btn rv-sendnow" data-act="rv-send">Submit ${n} Note${n === 1 ? '' : 's'}<span class="lg">&nbsp;to Piets</span></button>` : ''; };
const cue = () => { const el = document.getElementById('rv-cue'); if (el) el.innerHTML = cueHtml(RV.notes); };
const unsheet = () => { const f = frame(); if (f) f.style.height = ''; };
const quote = (n) => (n.excerpt ? `<q>${esc(n.excerpt.length > 90 ? n.excerpt.slice(0, 90) + '...' : n.excerpt)}</q>` : '');

// ---------- client ----------
/** The rows on the home page: one per demo, with a way in while the review is open. */
export const homePanel = (demos) => (demos && demos.length ? `<section class="panel reveal rv-home"><h2>Your Website Preview</h2>${demos.map((d) => `<div class="row flat"><span><strong>${esc(d.title)}</strong><small>${d.state === 'open' ? 'Open it, pin a note on anything and tell us what to change.' : d.state === 'blocked' || d.state === 'ended' ? 'The review is closed. Call or text 631-871-5957 to open it again.' : 'We will tell you when it is ready to look at.'}</small></span><span class="end">${stateChip(d)}${d.state === 'open' ? `<a class="btn small" href="${BASE}/demo/${d.id}">Review My Demo</a>` : ''}</span></div>`).join('')}</section>` : '');

function side(r) {
  const sp = r.notes.filter((n) => n.kind === 'spot'); const rest = r.notes.filter((n) => n.kind !== 'spot'); const fresh = r.notes.filter((n) => n.mine).length; // notes not sent yet
  const row = (n, label) => `<div class="rv-note"><b class="rv-n">${label}</b><div><strong>${esc(n.kind === 'spot' ? n.what : n.kind_name)}</strong>${quote(n)}<p>${esc(n.body)}</p><small>${esc(n.status)}</small></div><span class="rv-do">${n.kind === 'spot' ? `<button type="button" class="link" data-act="rv-show" data-sel="${esc(n.spot ? n.spot.sel : '')}">Show</button>` : ''}${n.mine ? `<button type="button" class="link" data-act="rv-remove" data-id="${n.id}">Remove</button>` : ''}</span></div>`;
  return `<div id="rv-form">${RV.picked ? pickForm(r) : ''}</div>
    <section class="panel"><h2>Page Notes</h2>${sp.length ? sp.map((n, i) => row(n, i + 1)).join('') : '<p class="fine">Press Pin a Note, then tap the part of the page you mean.</p>'}</section>
    <section class="panel"><h2>General Notes</h2>
      <form data-do="rv-note" class="rv-f"><div class="rv-picks">${['add', 'change', 'missing'].map((k, i) => `<label><input type="radio" name="kind" value="${k}" ${i === 1 ? 'checked' : ''}><span>${esc(r.kinds[k])}</span></label>`).join('')}</div>
        <label class="rv-l" for="rv-body">Your Note</label><textarea id="rv-body" name="body" rows="3" maxlength="1000" required placeholder="Example: add our hours under the menu."></textarea><div class="actions"><button class="btn small">Save Note</button></div></form>
      ${rest.map((n) => row(n, n.kind === 'add' ? '+' : n.kind === 'missing' ? '?' : '~')).join('')}</section>
    <section class="panel rv-send"><button type="button" class="btn" data-act="rv-send" ${fresh ? '' : 'disabled'}>Submit Feedback</button><p class="fine">${r.demo.sent_at && !fresh ? 'Submitted. Piets has your feedback. You can add more until the review closes.' : 'No changes are made until Piets reviews your feedback.'}</p></section>`;
}
const pickForm = (r) => `<section class="panel rv-picked"><h2>Selected Area</h2>${RV.picked.excerpt ? `<q>${esc(RV.picked.excerpt.slice(0, 120))}</q>` : '<p class="fine">That part of the page.</p>'}
    <form data-do="rv-spot" class="rv-f"><span class="rv-l">What Needs to Change?</span><div class="rv-picks">${r.whats.map((w) => `<label><input type="radio" name="what" value="${esc(w)}" ${w === RV.picked.guess ? 'checked' : ''}><span>${esc(w)}</span></label>`).join('')}</div>
      <label class="rv-l" for="rv-spot-body">Describe the Change</label><textarea id="rv-spot-body" name="body" rows="3" maxlength="1000" required placeholder="Example: make this text bigger."></textarea>
      <div class="actions"><button class="btn small">Save Note</button><button type="button" class="btn small ghost" data-act="rv-cancel">Cancel</button></div></form></section>`;

export async function clientScreen(id) {
  const r = await api('/demos/' + id);
  if (!r.ok) return shell(empty('alert', 'That Did Not Work', r.error || 'Please try again, or call 631-871-5957.'), '/');
  Object.assign(RV, { id: Number(id), picking: false, picked: null, notes: r.notes, office: false, last: r });
  if (r.closed) return shell(`${head('Demo Review', r.demo.title)}${empty('lock', r.demo.state === 'blocked' ? 'This Review Is Closed.' : r.demo.state === 'ended' ? 'This Review Has Ended.' : 'This Demo Is Not Open Yet.', 'Call or text 631-871-5957 and we will open it for you.', `<a class="btn" href="tel:+16318715957">Call Us</a><a class="btn ghost" href="sms:+16318715957">Text Us</a>`)}`, '/');
  return shell(`${head('Demo Review', r.demo.title, `Open until ${dateTime(r.demo.open_until)}.`)}
    <section class="rv"><p class="rv-hint" role="status">Select Pin a Note, then click the part of the page it is about.</p>
    <div class="rv-bar"><button type="button" class="btn" data-act="rv-pick">${icon('plus')}<span>Pin a Note</span></button><button type="button" class="btn ghost" data-act="rv-edit">${icon('key')}<span>Edit It Myself</span></button><span id="rv-cue">${cueHtml(r.notes)}</span></div>
    <div class="rv-editbar" id="rv-editbar" hidden><p>Click any words and type. Click a photo to pick a new one. Nothing changes until Piets approves it.</p><div class="actions"><button type="button" class="btn" data-act="rv-save" disabled>Save My Changes</button><button type="button" class="btn ghost" data-act="rv-edit">Stop Editing</button></div><input type="file" accept="image/jpeg,image/png,image/webp" id="rv-photo" hidden></div>
    ${r.my_versions ? `<p class="note">Piets has ${r.my_versions === 1 ? 'your edited version' : r.my_versions + ' of your edited versions'} and will look at it soon.</p>` : ''}
    <div class="rv-main">${frameTag('main', 'Your demo page', r.page, r.page_html)}<p class="rv-under">Scroll inside the frame to see the whole page.</p></div>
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
  if (b) { b.classList.toggle('on', on); b.querySelector('span').textContent = on ? 'Cancel Pin' : 'Pin a Note'; }
  if (h) h.textContent = on ? 'Now click the part of the page.' : 'Select Pin a Note, then click the part of the page it is about.';
}
window.addEventListener('message', (e) => {
  const m = e.data || {}; if (typeof m.piets !== 'string') return;
  const frames = [...document.querySelectorAll('.rv-frame')]; const from = frames.find((x) => x.contentWindow === e.source); if (!from) return;
  if (m.piets === 'scroll') { for (const x of frames) if (x !== from && x.contentWindow) x.contentWindow.postMessage({ piets: 'scrollto', r: Number(m.r) || 0 }, '*'); return; } // Before and After move together
  if (from !== frame()) return;
  if (m.piets === 'ready') { if (RV.editing) tell({ piets: 'edit', on: true }); return pins(); }
  if (m.piets === 'dirty' && RV.editing) { RV.dirty = true; const b = document.querySelector('[data-act="rv-save"]'); if (b) b.disabled = false; return; }
  if (m.piets === 'img' && RV.editing) { RV.imgSel = String(m.sel || '').slice(0, 400); document.getElementById('rv-photo')?.click(); return; }
  if (m.piets === 'html' && RV.saving) {
    RV.saving = false; const html = String(m.html || '');
    if (html.length > 3000000) return toast('That is too big to save. Use fewer or smaller photos, or call 631-871-5957.', 'bad');
    api(`/demos/${RV.id}/suggest`, { html }).then((r) => { if (!r.ok) return nope(r); toast('Saved. Piets has your version. Nothing changes until it is approved.'); setEditing(false); refreshSide(true); });
    return;
  }
  if (m.piets === 'picked' && !RV.office && RV.picking) {
    const guess = /^(img|picture|svg|video|canvas)$/.test(m.tag) ? 'Picture' : /^(h\d|p|span|a|li|button|small|b|strong|label)$/.test(m.tag) ? 'Text' : 'Layout';
    RV.picked = { sel: String(m.sel || '').slice(0, 300), excerpt: String(m.excerpt || '').slice(0, 160), tag: String(m.tag || '').slice(0, 12), x: Number(m.x) || 0, y: Number(m.y) || 0, guess };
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
  const r = await api(`/office/clients/${clientId}/demos`); if (!r.ok) return '';
  const rows = r.demos.map((d) => `<a class="row" href="${BASE}/office/demos/${d.id}"><span><strong>${esc(d.title)}</strong><small>Version ${d.version}${d.notes ? ` &middot; ${d.notes} note${d.notes === 1 ? '' : 's'}` : ''}${d.has_next ? ' &middot; a new version is awaiting your decision' : ''}</small></span><span class="end">${d.notes_new ? chip(`${d.notes_new} new`, 'warn') : ''}${stateChip(d)}</span></a>`).join('');
  return `<section class="panel reveal"><h2>Demo Review</h2>${rows || '<p class="fine">No demo yet. Add the demo page, then open it for 24 hours. The client signs in, taps anything on it and tells you what to change.</p>'}
    ${S.me.owner ? `<form data-do="rv-add" data-client="${clientId}" class="rv-f"><div class="two"><label class="f"><span>Demo Name</span><input name="title" maxlength="80" placeholder="Example: New Website, First Look"></label><label class="f"><span>Demo Page (One .html File)</span><input type="file" name="file" accept=".html,.htm,text/html" required></label><label class="f"><span>Open For</span><select name="hours"><option value="24" selected>24 hours</option><option value="48">48 hours</option><option value="72">3 days</option><option value="168">1 week</option></select></label></div><label class="tick"><input type="checkbox" name="share" checked> Share it now: the client gets one link, a reminder before the time runs out, and you get an alert when notes come in.</label><div class="actions"><button class="btn small">Add The Demo</button></div></form>` : ''}</section>`;
}
/** On the office's Today page: demos whose notes wait for the owner's call. */
export const waitingPanel = (demos) => `<section class="panel reveal rv-wait"><h2>Demo Feedback Awaiting Your Decision</h2>${demos.map((d) => `<a class="row" href="${BASE}/office/demos/${d.id}"><span><strong>${esc(d.title)}</strong><small>${esc(`${d.first_name} ${d.last_name}`.trim())}</small></span><span class="end">${chip(`${d.notes_new} new`, 'warn')}</span></a>`).join('')}</section>`;
export async function officeScreen(id, wrap) {
  const r = await api('/office/demos/' + id);
  if (!r.ok) return wrap(empty('alert', 'That Did Not Work', r.error || 'Please try again.'), '/office/clients');
  const d = r.demo; const own = S.me.owner; const who = `${r.client.first_name} ${r.client.last_name}`.trim() + (r.client.company ? `, ${r.client.company}` : '');
  Object.assign(RV, { id: Number(id), picking: false, picked: null, notes: r.notes, office: true });
  const by = (st) => r.notes.filter((n) => n.state === st); let pinNo = 0; const num = new Map(r.notes.filter((n) => n.kind === 'spot').map((n) => [n.id, ++pinNo]));
  const row = (n, btns) => `<div class="rv-note"><b class="rv-n">${n.kind === 'spot' ? num.get(n.id) : n.kind === 'add' ? '+' : n.kind === 'missing' ? '?' : '~'}</b><div><strong>${esc(n.kind_name)}${n.what ? ': ' + esc(n.what) : ''}</strong>${quote(n)}<p>${esc(n.body)}</p><small>${dateTime(n.created_at)}${n.state === 'new' && !n.sent ? ' &middot; Draft, Not Submitted Yet' : ''}</small></div><span class="rv-do">${n.kind === 'spot' && n.spot ? `<button type="button" class="link" data-act="rv-show" data-sel="${esc(n.spot.sel)}">Show</button>` : ''}${own ? btns.map(([st, label]) => `<button type="button" class="btn small ${st === 'declined' || st === 'new' ? 'ghost' : ''}" data-act="rv-decide" data-id="${n.id}" data-state="${st}">${label}</button>`).join('') : ''}</span></div>`;
  const group = (title, list, btns, none = '') => (list.length || none ? `<section class="panel reveal rv-wide"><h2>${title}${list.length ? ` (${list.length})` : ''}</h2>${list.map((n) => row(n, btns)).join('') || `<p class="fine">${none}</p>`}</section>` : '');
  const approved = by('approved');
  const forFix = approved.map((n, i) => `${i + 1}. ${n.kind_name}${n.what ? ' (' + n.what + ')' : ''}${n.excerpt ? ` at "${n.excerpt}"` : ''}: ${n.body}`).join('\n');
  const timeLeft = d.open_until && new Date(d.open_until).getTime() > Date.now();
  const acts = `${d.blocked ? `<p class="fine">${timeLeft ? `Allow Again gives back the time that was left, until ${dateTime(d.open_until)}.` : 'The time is up too. Open For 24 Hours lets the client back in.'}</p>` : ''}<div class="actions">${own ? (d.blocked ? (timeLeft ? `<button type="button" class="btn" data-act="rv-block" data-id="${d.id}" data-on="0">Allow Again</button>` : `<button type="button" class="btn" data-act="rv-open" data-id="${d.id}">Open For 24 Hours</button>`) : `<button type="button" class="btn" data-act="rv-open" data-id="${d.id}">${d.state === 'open' ? 'Extend 24 Hours' : 'Open For 24 Hours'}</button><button type="button" class="btn ghost" data-act="rv-block" data-id="${d.id}" data-on="1">Block Access</button>`) : ''}<a class="btn ghost" href="${BASE}/office/clients/${r.client.id}">View Client</a></div>`;
  const compare = d.has_next
    ? `<section class="panel reveal"><h2>Before and After</h2><p>${esc(d.next_note || 'A fixed page is waiting.')} The client still sees Before. Nothing changes until you decide.</p>
        <div class="rv-switch" role="group" aria-label="Which page to show"><button type="button" class="on" aria-pressed="true" data-act="rv-flip" data-to="before">Before</button><button type="button" aria-pressed="false" data-act="rv-flip" data-to="after">After</button></div>
        <div class="rv-two" data-show="before"><figure><figcaption>Before (Live for the Client)</figcaption>${frameTag('main', 'Before', r.page, r.page_html)}</figure><figure><figcaption>After (Awaiting Your Decision)</figcaption>${frameTag('next', 'After', r.next_page, r.next_html)}</figure></div><p class="rv-under">Scroll one page and the other follows.</p>
        ${own ? `<div class="actions"><button type="button" class="btn" data-act="rv-use" data-id="${d.id}" data-use="1">Publish New Version</button><button type="button" class="btn ghost" data-act="rv-use" data-id="${d.id}" data-use="0">Keep Current Version</button></div>` : ''}</section>`
    : `<section class="panel reveal"><h2>Client View</h2>${frameTag('main', 'The demo page', r.page, r.page_html)}
        ${own ? `<form data-do="rv-next" data-id="${d.id}" class="rv-f"><h3>Add The Fixed Page</h3><p class="fine">It waits here as After, next to Before. The client sees nothing new until you press Publish New Version.</p><div class="two"><label class="f"><span>Fixed Page (One .html File)</span><input type="file" name="file" accept=".html,.htm,text/html" required></label><label class="f"><span>What Changed</span><input name="note" maxlength="800" placeholder="Example: new headline, hours added"></label></div><div class="actions"><button class="btn small">Hold It As After</button></div></form>` : ''}</section>`;
  return wrap(`${head('Demo Review', d.title, who)}<section class="panel reveal rv-status"><p class="rv-state"><strong>${d.state === 'open' ? 'Review Open' : d.state === 'blocked' ? 'Access Blocked' : d.state === 'ended' ? 'Review Ended' : 'Not Open Yet'}</strong></p><p>${stateChip(d)}</p><p class="fine">Version ${d.version}${d.sent_at ? ` &middot; notes sent ${dateTime(d.sent_at)}` : ''}</p>${acts}</section>
    ${group('Feedback Awaiting Your Decision', by('new'), [['approved', 'Approve'], ['declined', 'Decline']], 'No new notes.')}
    ${group('Approved Changes', approved, [['done', 'Mark Done'], ['new', 'Undo']])}
    ${approved.length ? `<section class="panel reveal"><h2>Approved Changes, Ready to Copy</h2><p class="fine">Copy this to whoever makes the fix. ${d.has_next ? 'The fixed page is below, as After.' : 'Then add the fixed page below.'}</p><div class="rv-copy" id="rv-copy" tabindex="0">${esc(forFix)}</div><div class="actions"><button type="button" class="btn small" data-act="rv-copy">Copy Notes</button></div></section>` : ''}
    ${(r.suggestions || []).filter((x) => x.state === 'new').map((x) => `<section class="panel reveal"><h2>The Client's Own Version</h2><p>${esc(x.by || 'The client')} changed the words or photos themselves, ${dateTime(x.created_at)}. The client still sees the demo as it was. Nothing changes until you decide.</p>
        ${frameTag('sug', 'The client\'s own version', x.page, x.page_html)}
        ${own ? `<div class="actions"><button type="button" class="btn" data-act="rv-sug" data-id="${d.id}" data-sid="${x.id}" data-use="1">Use It as the After Version</button><button type="button" class="btn ghost" data-act="rv-sug" data-id="${d.id}" data-sid="${x.id}" data-use="0">Turn It Down</button></div><p class="fine">Use It puts it next to Before. You still press Publish New Version to show it to the client.</p>` : ''}</section>`).join('')}
    ${compare}
    ${group('Declined', by('declined'), [['new', 'Undo']])}${group('Done', by('done'), [])}`, '/office/clients');
}

// ---------- doing things ----------
const fileText = async (form) => { const f = form.querySelector('input[type="file"]').files[0]; if (!f) return ''; if (f.size > 3000000) { toast('That page is too big (3 MB at most).', 'bad'); return null; } return f.text(); };
const post = async (path, body, ok) => { const r = await api(path, body); if (!r.ok) return nope(r); if (ok) toast(ok); return r; };
register({
  async 'rv-spot'(f, d) { if (!RV.picked) return; const r = await post(`/demos/${RV.id}/notes`, { kind: 'spot', what: d.what || 'Something Else', spot: RV.picked, excerpt: RV.picked.excerpt, body: d.body }, 'Note saved as a draft. Submit it when you are ready.'); if (r) await refreshSide(); },
  async 'rv-note'(f, d) { const r = await post(`/demos/${RV.id}/notes`, { kind: d.kind, body: d.body }, 'Note saved as a draft. Submit it when you are ready.'); if (r) await refreshSide(true); },
  async 'rv-add'(f, d) { const html = await fileText(f); if (html === null) return; const r = await post(`/office/clients/${f.dataset.client}/demos`, { title: d.title, html, hours: d.hours || 24, share: d.share !== false }, d.share !== false ? 'Demo added and shared. The client got one link; a reminder goes out before the time runs out.' : 'Demo added. Not shared yet.'); if (r) rerender(); },
  async 'rv-next'(f, d) { const html = await fileText(f); if (html === null) return; const r = await post(`/office/demos/${f.dataset.id}/next`, { html, note: d.note }, 'Held as After. The client still sees Before.'); if (r) rerender(); }
}, {
  'rv-pick'() { setPicking(!RV.picking); },
  'rv-edit'() { setEditing(!RV.editing); },
  'rv-save'(el) { if (!RV.dirty) return; el.disabled = true; RV.saving = true; tell({ piets: 'grab' }); setTimeout(() => { if (RV.saving) { RV.saving = false; el.disabled = false; toast('That did not save. Try again, or call 631-871-5957.', 'bad'); } }, 8000); },
  'rv-cancel'() { RV.picked = null; tell({ piets: 'unpick' }); unsheet(); cue(); const el = document.getElementById('rv-form'); if (el) el.innerHTML = ''; },
  'rv-flip'(el) { const two = document.querySelector('.rv-two'); if (!two) return; two.dataset.show = el.dataset.to; for (const b of document.querySelectorAll('[data-act="rv-flip"]')) { b.classList.toggle('on', b === el); b.setAttribute('aria-pressed', b === el ? 'true' : 'false'); } },
  async 'rv-copy'() {
    const el = document.getElementById('rv-copy'); if (!el) return;
    try { await navigator.clipboard.writeText(el.textContent); toast('Copied.'); } catch { const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('Selected. Now press copy.', 'info'); }
  },
  'rv-show'(el) { tell({ piets: 'show', sel: el.dataset.sel }); const f = frame(); if (f) f.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); },
  async 'rv-remove'(el) { const r = await post(`/demos/${RV.id}/notes/${el.dataset.id}/remove`, {}, 'Note removed.'); if (r) await refreshSide(true); },
  async 'rv-send'() { const r = await post(`/demos/${RV.id}/send`, {}, 'Submitted. Piets has your feedback.'); if (r) await refreshSide(true); },
  async 'rv-decide'(el) { const r = await post(`/office/demo-notes/${el.dataset.id}`, { state: el.dataset.state }); if (r) rerender(); },
  async 'rv-open'(el) { const r = await post(`/office/demos/${el.dataset.id}/open`, { hours: 24 }, 'Open for 24 hours. The client was told.'); if (r) rerender(); },
  async 'rv-block'(el) { const r = await post(`/office/demos/${el.dataset.id}/block`, { on: el.dataset.on === '1' }, el.dataset.on === '1' ? 'Blocked. The client cannot open it.' : 'Allowed again.'); if (r) rerender(); },
  async 'rv-sug'(el) { const use = el.dataset.use === '1'; const r = await post(`/office/demos/${el.dataset.id}/suggestions/${el.dataset.sid}`, { use }, use ? 'Held as After. The client still sees Before.' : 'Turned down. It is kept on file.'); if (r) rerender(); },
  async 'rv-use'(el) { const use = el.dataset.use === '1'; const r = await post(`/office/demos/${el.dataset.id}/decide`, { use }, use ? 'The client now sees the new version.' : 'Kept the old one. The new version is filed away.'); if (r) rerender(); }
});
