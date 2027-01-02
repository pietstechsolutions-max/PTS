// Piets Client Hub - the reseller's screens (Jan 2 2027). Loaded only for a reseller, after the ONE sign-in everybody uses.
// The hub's own look: the same frame, panels, rows and forms as the office. A reseller sees only the clients they brought on
// (devices, Wi-Fi, demo websites, tickets), never money: Piets does the billing, and here it only says Paid or Late.
import { esc, date, dateTime, plural, api, go, query, toast, nope, icon, chip, empty, BASE, guarded, pwBox, stuck, armed } from './ui.js';
import { S, shell, register, rerender, thread, refresh, photoStrip, fail } from './hub.js';
import * as RV from './review.js';

const tabs = () => [['/reseller', 'Clients', 'people'], ['/reseller/tickets', 'Tickets', 'help'], ['/reseller/me', 'Me', 'user']];
export const frame = (inner, active) => shell(inner, active, tabs(), 'RESELLER');
// An error never leaves a reseller stuck: signed out (or shut off) goes straight to the sign-in page; anything else says what to do and has a way back.
const oops = (r, active = '/reseller') => (r.status === 401 ? fail(r)
  : frame(empty('alert', 'That Did Not Work', stuck(r.status === 404 ? 'This is not on your list.' : r.error || 'Please try again.'), `<a class="btn" href="${BASE}/reseller">Back to Clients</a>`), active));
const head = (kicker, title, sub = '', extra = '') => `<div class="head reveal"><span class="kicker">${esc(kicker)}</span><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}${extra}</div>`;

const KINDS = [['recorder', 'Camera recorder'], ['camera', 'Camera'], ['network', 'Wi-Fi and network'], ['door', 'Door access'], ['piet_box', 'Piet Box'], ['other', 'Other device']];
const BRANDS = [['omada', 'TP-Link Omada'], ['unifi', 'Ubiquiti UniFi'], ['netgear', 'Netgear'], ['other', 'Other']];
const MAKERS = [['invid', 'InVid Tech Paramont'], ['ens', 'ENS Titanium'], ['other', 'Other, or not a camera']];
const DEV_STATES = [['ok', 'Working'], ['look', 'Needs a look'], ['down', 'Offline'], ['new', 'Not checked yet']];
const T_STATE = { open: ['New', 'info'], working: ['Being worked on', 'info'], waiting: ['Waiting on client', 'warn'], solved: ['Solved', 'good'] };

const f = (label, control, hint = '') => `<label class="f"><span>${label}</span>${control}${hint ? `<small>${hint}</small>` : ''}</label>`;
const inp = (name, value = '', more = '') => `<input name="${name}" value="${esc(value)}" ${more}>`;
const sel = (name, opts, cur) => `<select name="${name}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(cur ?? '') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
const tchip = (t) => (t.urgent ? chip('Urgent', 'bad') : '') + chip(T_STATE[t.status][0], T_STATE[t.status][1]);
const trow = (t, withClient = true) => `<a class="row" href="${BASE}/reseller/tickets/${t.id}"><span><strong>${esc(t.subject)}</strong><small>${t.number}${withClient ? ' &middot; ' + esc(t.client) : ''} &middot; ${esc(t.about)} &middot; updated ${date(t.updated_at)}</small></span><span class="end">${tchip(t)}</span></a>`;
/** Paid or Late is all a reseller sees of a client's bills. */
const payChip = (s) => (s.paused ? chip('Paused', 'bad') : '') + chip(s.label, s.late ? 'warn' : 'good');
const tel = (p) => esc(String(p || '').replace(/[^\d+]/g, ''));

// ---------- Clients (the first page) ----------
async function clients() {
  const r = await api('/reseller/clients'); if (!r.ok) return oops(r);
  const needs = r.tickets.length + r.devices_bad.length;
  const rows = r.clients.map((c) => `<a class="row" data-find="${esc([c.name, c.company, c.town, c.phone, c.email].join(' ').toLowerCase())}" href="${BASE}/reseller/clients/${c.id}"><span><strong>${esc(c.name)}</strong><small>${esc([c.company, c.town].filter(Boolean).join(' · '))}${(c.company || c.town) && (c.phone || c.email) ? ' · ' : ''}<span class="nb">${esc(c.phone || c.email || '')}</span></small></span>
      <span class="end">${c.has_password ? '' : chip('Not signed in yet', '')}${c.devices_bad ? chip(plural(c.devices_bad, 'device') + ' to check', 'warn') : ''}${c.tickets_open ? chip(plural(c.tickets_open, 'open ticket'), 'info') : ''}${payChip(c.standing)}</span></a>`).join('');
  const dev = r.devices_bad.map((d) => `<a class="row" href="${BASE}/reseller/clients/${d.user_id}"><span><strong>${esc(d.label)}</strong><small>${esc(d.client)} &middot; ${esc(d.site || 'Main location')}${d.status_note ? ' &middot; ' + esc(d.status_note) : ''}</small></span><span class="end">${chip(d.status_name, d.status_name === 'Offline' ? 'bad' : 'warn')}</span></a>`).join('');
  return frame(`<section class="status ${needs && (r.urgent || r.devices_bad.length) ? 'warn' : 'good'} reveal"><span class="pulse">${icon(needs ? 'alert' : 'check')}</span><h1>${needs ? 'Today&rsquo;s Priorities' : 'All Clear'}</h1>
      <p>${needs ? `${plural(r.tickets.length, 'open ticket')}${r.urgent ? ` (${r.urgent} urgent)` : ''}, ${plural(r.devices_bad.length, 'device')} to check.` : r.clients.length ? 'No open tickets and nothing to check.' : 'Add your first client below.'}</p>
      ${r.clients.length ? `<div class="actions"><button type="button" class="btn" data-act="r-add-open">${icon('plus')} Add A Client</button></div>` : ''}</section>
    ${r.tickets.length ? `<section class="panel reveal"><h2>Tickets</h2>${r.tickets.slice(0, 6).map((t) => trow(t)).join('')}<div class="actions"><a class="btn small ghost" href="${BASE}/reseller/tickets">View All</a></div></section>` : ''}
    ${dev ? `<section class="panel reveal"><h2>Devices to Check</h2>${dev}</section>` : ''}
    <section class="panel reveal"><h2>Your Clients</h2><input type="search" data-filter placeholder="Find a client" aria-label="Find a client by name, business, town or number">${rows || '<p class="fine">No clients yet.</p>'}<p class="fine" data-none hidden>No client matches that.</p></section>
    <details class="panel add reveal" id="r-add" ${r.clients.length ? '' : 'open'}><summary>${icon('plus')} Add A Client</summary>
      <form data-do="r-client-new"><div class="two">
      ${f('First name', inp('first_name', '', 'required'))}${f('Last name', inp('last_name'))}${f('Mobile number', inp('phone', '', 'type="tel" inputmode="tel" placeholder="631-555-0100"'))}${f('Email', inp('email', '', 'type="email"'))}${f('Business name', inp('company'))}${f('Town', inp('town'))}</div>
      <p class="fine">A mobile number or an email is needed: it is how they sign in. They get one link and pick their own password. Piets is told, so their billing gets set up.</p><div class="actions"><button class="btn">Add Client and Send Invite</button></div></form></details>`, '/reseller');
}

// ---------- one client ----------
const isCam = (k) => k === 'recorder' || k === 'camera';
/** One device, to add or to change. What a reseller reaches for on a job comes first: the saved passwords, behind one quick code.
 *  Camera boxes show only for a camera or a recorder, Wi-Fi boxes only for Wi-Fi gear (the page switches them when "What it is" changes). */
const deviceForm = (cid, d = {}, agreed = '') => {
  const kind = d.kind || 'recorder'; const cam = isCam(kind); const net = kind === 'network';
  const camOnly = (html) => html.replace('<label class="f"', `<label class="f" data-cam${cam ? '' : ' hidden'}`);
  const quick = d.id && (d.has_login || d.has_wifi_pass) ? `<div class="r-quick"><div class="actions">${d.has_login ? `<button type="button" class="btn small" data-act="r-reveal" data-id="${d.id}">${icon('eye')} Show Password</button>` : ''}${d.has_wifi_pass ? `<button type="button" class="btn small" data-act="r-wifi" data-id="${d.id}">${icon('eye')} Show Wi-Fi Passwords</button>` : ''}</div><div class="r-shown" data-shown="${d.id}" hidden></div></div>` : '';
  return `<form data-do="r-device" data-client="${cid}" data-id="${d.id || ''}">${quick}<div class="two">
    ${f('Name the client sees', inp('label', d.label, 'required placeholder="Shop cameras"'))}${f('Where it is', inp('site', d.site, 'placeholder="Main Street shop"'))}
    ${f('What it is', sel('kind', KINDS, kind))}${f('How it is doing', sel('status', DEV_STATES, d.status || 'new'))}
    ${camOnly(f('Camera maker', sel('maker', MAKERS, d.maker || 'invid')))}${camOnly(f('How many cameras', inp('cameras', d.cameras || '', 'inputmode="numeric"')))}
    ${f('Model', inp('model', d.model))}${f('Serial number', inp('serial', d.serial), 'The client only sees the last 4.')}</div>
    ${camOnly(f('Which cameras have a problem', inp('bad_cams', d.bad_cams, 'placeholder="3 or 2, 5"'), 'Camera numbers. The client sees those dots in amber. Only used when it needs a look.'))}
    ${f('Short note the client sees', inp('status_note', d.status_note, 'placeholder="Camera 3 went offline. Visit booked."'))}
    <details class="vault net" data-cam ${cam ? '' : 'hidden'} ${cam && !d.id ? 'open' : ''}><summary>${icon('key')} Saved Login${d.has_login ? ' (saved)' : ''}</summary><div class="two">
      ${f('QR code number', inp('login_qr', d.login_qr, 'placeholder="N00000000000" autocomplete="off"'), 'The code under the QR sticker. The client sees it.')}${f('User name', inp('login_user', d.login_user, 'autocomplete="off"'), 'The client sees it.')}</div>
      ${f(d.has_login ? 'Change the password' : 'Password', `<input name="login_pass" type="password" autocomplete="new-password" placeholder="${d.has_login ? 'Blank keeps the saved one' : ''}">`, 'Scrambled before it is saved. Seeing it takes a fresh code, and every look is logged. Factory passwords like admin or 123456 are refused.')}
      ${d.has_login ? `<p class="fine">Client agreed in writing ${date(d.login_consent_at)}.</p>
        <label class="tick"><input type="checkbox" name="login_clear"> Remove the saved password</label>` : agreed ? `<p class="fine">The client said yes in their hub on ${date(agreed)}. Saving a password here is covered.</p>` : `<label class="tick"><input type="checkbox" name="login_consent"> The client agreed in writing to let Piets keep this password.</label>${f('Where that is on file', inp('login_consent_note', '', 'placeholder="Signed device login form, Jan 2 2027"'))}`}</details>
    <details class="vault net" data-net ${net ? '' : 'hidden'} ${net && !d.id ? 'open' : ''}><summary>${icon('network')} Wi-Fi${d.has_wifi_pass ? ' (saved)' : ''}</summary><div class="two">
      ${f('Wi-Fi name', inp('wifi_ssid', d.wifi_ssid, 'maxlength="32" autocomplete="off"'), 'The client sees it.')}${f('Wi-Fi password', `<input name="wifi_pass" type="password" autocomplete="new-password" placeholder="${d.has_wifi_pass ? 'Blank keeps the saved one' : '8 to 63 characters'}">`, 'Scrambled. The client sees it after a code, with a join code to scan or print.')}
      ${f('Security', sel('wifi_security', [['WPA', 'WPA2 or WPA3 (almost all)'], ['WEP', 'WEP (old)'], ['nopass', 'No password']], d.wifi_security || 'WPA'))}${f('Guest Wi-Fi name', inp('guest_ssid', d.guest_ssid, 'maxlength="32" autocomplete="off"'), 'Empty if there is none.')}
      ${f('Guest Wi-Fi password', `<input name="guest_pass" type="password" autocomplete="new-password" placeholder="${d.has_guest_pass ? 'Blank keeps the saved one' : ''}">`)}${f('Maker', sel('net_brand', BRANDS, d.net_brand || 'other'))}</div>
      <label class="tick"><input type="checkbox" name="guest_on" ${d.guest_on ? 'checked' : ''}> Guest Wi-Fi is on</label>
      <p class="fine">${d.client_can_change ? 'The client can change this Wi-Fi from their hub. Piets set that up.' : 'Want the client to change their Wi-Fi from their hub? Piets switches that on: call or text 631-871-5957.'}</p></details>
    <div class="actions"><button class="btn">${d.id ? 'Save Device' : 'Add Device'}</button>${d.id ? `<button type="button" class="btn ghost" data-act="r-archive" data-id="${d.id}" data-arm="Yes, Put It Away">Put Away</button>` : ''}</div></form>`;
};

async function client(id) {
  const r = await api('/reseller/clients/' + id); if (!r.ok) return oops(r);
  const c = r.client; const s = r.standing;
  const state = s.paused ? `Paused by Piets${s.late ? ' for a late bill' : ''}. Their camera, website and demo pages are shut until Piets turns it back on. Billing and Support stay open for them.`
    : s.late ? 'Late on a bill. Piets sends the reminders. If it stays unpaid, their camera, website and demo pages pause.' : 'Paid. Nothing is late.';
  const signin = c.has_password ? 'Forgot their password? They tap First Time or Forgot Password on the sign-in page.'
    : c.invite && c.invite.live ? `No password yet. Their setup link went out ${dateTime(c.invite.sent_at)} and is good until ${date(c.invite.expires_at)}.` : 'No password yet. Send them a setup link.';
  const devices = r.devices.map((d) => `<details class="item" data-dev="${d.id}"><summary><span><strong>${esc(d.label || d.kind_name)}</strong><small>${esc([d.site || 'Main location', d.kind_name, d.cameras ? plural(d.cameras, 'camera') : '', d.bad_cams ? 'problem on camera ' + d.bad_cams : '', d.serial ? 'Serial ' + d.serial : ''].filter(Boolean).join(' · '))}</small></span>
      <span class="end">${d.has_login ? chip('Login saved', 'info') : ''}${d.has_wifi_pass ? chip('Wi-Fi saved', 'info') : ''}${chip(d.status_name, d.status === 'ok' ? 'good' : d.status === 'down' ? 'bad' : d.status === 'look' ? 'warn' : '')}</span></summary>${deviceForm(c.id, d, c.vault_consent_at)}</details>`).join('');
  const demos = r.demos.map((d) => `<div class="row rv-drow"><a href="${BASE}/reseller/demos/${d.id}"><strong>${esc(d.title)}</strong><small>${d.site ? 'Whole website' : `Version ${d.version}`}${d.notes ? ` &middot; ${plural(d.notes, 'note')}` : ''} &middot; ${d.seen_at ? `last looked ${dateTime(d.seen_at)}` : 'not opened yet'}</small></a>
      <span class="end">${RV.stateChip(d)}${r.demos_off ? '' : `<span class="rv-acts"><button type="button" class="btn small" data-act="rv-open" data-id="${d.id}" data-stay="1">+24 Hours</button><button type="button" class="btn small ghost" data-act="rv-block" data-id="${d.id}" data-on="${d.blocked ? '0' : '1'}" data-stay="1">${d.blocked ? 'Turn On' : 'Turn Off'}</button></span>`}</span></div>`).join('');
  const about = (S.pub?.about || ['Other']).filter((x) => x !== 'Billing').map((x) => [x, x]);
  return frame(`<p class="back reveal"><a href="${BASE}/reseller">&larr; All Clients</a></p>
    ${head(c.company || 'Client', c.name, '', `<p>${payChip(s)}${r.tickets.filter((t) => t.status !== 'solved').length ? chip(plural(r.tickets.filter((t) => t.status !== 'solved').length, 'open ticket'), 'info') : ''}</p>
      <div class="actions">${c.phone ? `<a class="btn" href="tel:${tel(c.phone)}">Call ${esc(c.phone)}</a>` : ''}${c.email ? `<a class="btn ghost" href="mailto:${esc(c.email)}">Email</a>` : ''}</div>`)}
    <section class="panel reveal"><h2>Account</h2><p class="note ${s.paused ? 'bad' : s.late ? 'warn' : ''}">${esc(state)}</p>
      ${c.has_password ? `<p class="fine">${esc(signin)}</p>` : `<p class="note warn">${esc(signin)}</p><div class="actions"><button class="btn ghost" data-act="r-invite" data-id="${c.id}">Send the Setup Link Again</button></div>`}</section>
    <section class="panel reveal" id="r-devices"><h2>Cameras and Devices</h2>${devices || '<p class="fine">No devices yet.</p>'}<details class="item add"><summary>${icon('plus')} Add A Device</summary>${deviceForm(c.id, {}, c.vault_consent_at)}</details></section>
    <section class="panel reveal"><h2>Demo Websites</h2>${r.demos_off ? '<p class="note warn">Piets switched this client\'s demos off. Call or text 631-871-5957.</p>' : ''}${demos || '<p class="fine">No demo yet. Piets builds the demo website and adds it here. Want one for this client? Call or text 631-871-5957.</p>'}
      ${demos ? '<p class="fine">Open one to add time, turn it off or read the client\'s notes. Piets makes the changes.</p>' : ''}</section>
    <section class="panel reveal"><h2>Tickets</h2>${r.tickets.map((t) => trow(t, false)).join('') || '<p class="fine">No tickets.</p>'}
      <details class="item add"><summary>${icon('plus')} Open a Ticket For Them</summary><form data-do="r-ticket-new" data-client="${c.id}"><div class="two">${f('What it is about', sel('about', about, 'Cameras'))}${f('In a few words', inp('subject', '', 'required'))}</div>
        ${f('What is happening', '<textarea name="body" rows="3"></textarea>')}<label class="tick"><input type="checkbox" name="urgent"> Urgent</label><div class="actions"><button class="btn">Open Ticket</button></div></form></details></section>
    <section class="panel reveal"><h2>Details</h2><form data-do="r-client-save" data-id="${c.id}"><div class="two">
      ${f('First name', inp('first_name', c.first_name, 'required'))}${f('Last name', inp('last_name', c.last_name))}${f('Business name', inp('company', c.company))}${f('Town', inp('town', c.town))}
      ${c.can_fix_contact ? f('Mobile number', inp('phone', c.phone, 'type="tel"')) + f('Email', inp('email', c.email, 'type="email"')) : ''}</div>
      <p class="fine">${c.can_fix_contact ? 'You can fix their mobile number or email until they first sign in. After that it is theirs to change, on their own Account page.' : `Sign-in: ${[c.phone ? `<span class="nb">${esc(c.phone)}</span>` : '', esc(c.email || '')].filter(Boolean).join(' &middot; ')}. They change it themselves on their own Account page, behind a code.`}</p>
      <div class="actions"><button class="btn">Save Details</button></div></form>
      <p class="fine">In the hub since ${date(c.created_at)}.</p></section>`, '/reseller');
}

// ---------- tickets ----------
async function tickets() {
  const all = query().get('all') === '1';
  const r = await api('/reseller/tickets' + (all ? '?all=1' : '')); if (!r.ok) return oops(r, '/reseller/tickets');
  return frame(head('Reseller', all ? 'Every Ticket.' : 'Open Tickets.', 'From your clients. Urgent ones first.', `<div class="actions"><a class="btn small ghost" href="${BASE}/reseller/tickets${all ? '' : '?all=1'}">${all ? 'Only Open Ones' : 'Show Solved Ones Too'}</a></div>`)
    + (r.tickets.length ? `<section class="panel reveal">${r.tickets.map((t) => trow(t)).join('')}</section>` : empty('check', 'No Open Tickets', 'When one of your clients opens one, you get a text or email and it lands here.')), '/reseller/tickets');
}
async function ticket(id) {
  const r = await api('/reseller/tickets/' + id); if (!r.ok) return oops(r, '/reseller/tickets');
  const t = r.ticket; const c = r.client;
  return frame(`<p class="back reveal"><a href="${BASE}/reseller/tickets">&larr; All Tickets</a></p>
    ${head(t.number + ' · ' + t.about, t.subject, '', `<p>${tchip(t)}</p><p class="fine">From <a href="${BASE}/reseller/clients/${c.id}">${esc(c.name)}</a>${c.company ? ', ' + esc(c.company) : ''}${c.phone ? ` &middot; <a href="tel:${tel(c.phone)}">${esc(c.phone)}</a>` : ''}${t.device ? ' &middot; about ' + esc(t.device.site + ': ' + t.device.label) : ''}${t.website ? ' &middot; about ' + esc(t.website.name) : ''}</p>`)}
    <section class="panel reveal">${thread(t.messages, 'piets')}${photoStrip(t.photos)}
      <form data-do="r-reply" data-id="${t.id}">${f('Write to the client', '<textarea name="body" rows="3" placeholder="Type your message"></textarea>')}
        <div class="two">${f('Set it to', sel('status', [['', 'Leave as it is'], ['working', 'Being worked on'], ['waiting', 'Waiting on client'], ['solved', 'Solved'], ['open', 'New']], ''))}<label class="tick r-urgent"><input type="checkbox" name="urgent" ${t.urgent ? 'checked' : ''}> Urgent</label></div>
        <div class="actions"><button class="btn">Send</button></div>
        <p class="fine">The client is told when you write. To them it reads as Piets Technology Solutions.</p></form></section>
    <p class="fine center reveal">Opened ${dateTime(t.created_at)}${t.closed_at ? ' · solved ' + dateTime(t.closed_at) : ''}</p>`, '/reseller/tickets');
}

// ---------- me ----------
function meScreen() {
  const u = S.me.user;
  return frame(head('Reseller', u.name, u.company || '') + `<section class="panel reveal"><h2>What You See</h2><ul class="how dots"><li>Only the clients you brought on: their devices, Wi-Fi, demo websites and tickets.</li>
      <li>Their tickets come to you first. Piets sees them too and can step in.</li><li>Piets sends the bills. Here it says Paid or Late, never an amount. A client's bill question goes straight to Piets.</li></ul></section>
    <section class="panel reveal" id="security"><h2>Sign-In and Security</h2><p>Every sign-in asks for one code. Changing these asks for one more.</p>
      <form data-do="contact"><div class="two"><div><label for="c-phone">Mobile Number</label><input id="c-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" value="${esc(u.phone)}"></div>
        <div><label for="c-email">Email</label><input id="c-email" name="email" type="email" autocomplete="email" value="${esc(u.email)}"></div></div>
        <div class="actions"><button class="btn ghost">Save Mobile and Email</button></div></form>
      <form data-do="password"><input type="text" name="username" autocomplete="username" value="${esc(u.email || u.phone)}" hidden>${pwBox('npw', 'new-password', 'New Password')}<p class="hint">8 or more characters. Your other devices get signed out.</p>
        <div class="actions"><button class="btn ghost">Change Password</button></div></form>
      <div class="actions"><button class="btn ghost" data-act="signout">Sign Out</button><button class="btn ghost small" data-act="signout-all">Sign Out Everywhere</button></div></section>`, '/reseller/me');
}

export async function screen(p) {
  let m;
  if ((m = /^\/reseller\/demos\/(\d+)$/.exec(p))) return RV.officeScreen(m[1], frame, { share: true, readOnly: true, active: '/reseller' });
  if ((m = /^\/reseller\/clients\/(\d+)$/.exec(p))) return client(m[1]);
  if (p === '/reseller/tickets') return tickets();
  if ((m = /^\/reseller\/tickets\/(\d+)$/.exec(p))) return ticket(m[1]);
  if (p === '/reseller/me') return meScreen();
  return clients();
}

// ---------- doing things ----------
/** After a save the page is drawn again from the top. Go back to the part that was just changed (and open the same row), so the result is in view. */
const backTo = (id, dev) => { const el = id && document.getElementById(id); if (!el) return; const row = dev && el.querySelector(`details[data-dev="${dev}"]`); if (row) row.open = true; (row || el).scrollIntoView({ block: 'start' }); };
const done = async (r, text, at = '', dev = '') => { if (!r.ok) return nope(r); await refresh(); toast(text); await rerender(); backTo(at, dev); };
/** A saved password, after the quick code: big enough to read, with Copy, and gone again in a minute. */
const shownRow = (label, value) => `<p><span>${esc(label)}</span><span class="mono shown">${esc(value)}</span><button type="button" class="btn small ghost" data-act="copy" data-value="${esc(value)}">Copy</button></p>`;
const timers = {};
const show = (id, html) => { const spot = document.querySelector(`[data-shown="${id}"]`); if (!spot) return; spot.innerHTML = html + '<small>Hides again in 60 seconds.</small>'; spot.hidden = false; clearTimeout(timers[id]); timers[id] = setTimeout(() => { spot.innerHTML = ''; spot.hidden = true; }, 60000); };
register({
  async 'r-client-new'(form, d) { const r = await api('/reseller/clients', d); if (!r.ok) return nope(r); toast('Client added. Their setup link is on its way, and Piets was told.'); go('/reseller/clients/' + r.id); },
  async 'r-client-save'(form, d) { done(await api('/reseller/clients/' + form.dataset.id, d), 'Saved.'); },
  async 'r-device'(form, d) { const r = await api(form.dataset.id ? '/reseller/devices/' + form.dataset.id : `/reseller/clients/${form.dataset.client}/devices`, d); if (r.ok && r.login_error) { toast(`Device added. The password was not saved: ${r.login_error}`, 'bad'); await rerender(); backTo('r-devices'); } else done(r, form.dataset.id ? 'Device saved.' : 'Device added.', 'r-devices', form.dataset.id); },
  async 'r-ticket-new'(form, d) { const r = await api(`/reseller/clients/${form.dataset.client}/tickets`, d); if (!r.ok) return nope(r); await refresh(); toast('Ticket opened.'); go('/reseller/tickets/' + r.id); },
  async 'r-reply'(form, d) { const b = { body: d.body, urgent: d.urgent }; if (d.status) b.status = d.status; if (!d.body.trim() && !d.status && !!d.urgent === form.querySelector('[name=urgent]').defaultChecked) return toast('Type a message or pick a new status.', 'info'); done(await api(`/reseller/tickets/${form.dataset.id}/reply`, b), 'Sent.'); }
}, {
  'r-add-open'() { const d = document.getElementById('r-add'); if (!d) return; d.open = true; d.scrollIntoView({ block: 'start' }); d.querySelector('input')?.focus({ preventScroll: true }); },
  async 'r-invite'(el) { el.disabled = true; const r = await api(`/reseller/clients/${el.dataset.id}/invite`, {}); el.disabled = false; if (!r.ok) return nope(r); toast('Setup link sent to the client.'); rerender(); },
  async 'r-reveal'(el) {
    el.disabled = true; const r = await guarded(`/reseller/devices/${el.dataset.id}/reveal`); el.disabled = false; if (r.cancelled) return; if (!r.ok) return nope(r);
    show(el.dataset.id, shownRow('Password', r.password));
  },
  async 'r-wifi'(el) {
    el.disabled = true; const r = await guarded(`/reseller/devices/${el.dataset.id}/wifi`); el.disabled = false; if (r.cancelled) return; if (!r.ok) return nope(r);
    show(el.dataset.id, shownRow(r.ssid || 'Wi-Fi', r.password) + (r.guest_ssid ? shownRow(r.guest_ssid + ' (guest)', r.guest_password || 'no password') : ''));
  },
  async 'r-archive'(el) { if (!armed(el)) return; done(await api(`/reseller/devices/${el.dataset.id}/archive`, {}), 'Put away. Nothing is deleted.', 'r-devices'); }
});
// "What it is" decides which boxes a device needs: camera boxes for a camera or a recorder, Wi-Fi boxes for Wi-Fi gear
document.addEventListener('change', (e) => {
  const k = e.target.closest ? e.target.closest('form[data-do="r-device"] select[name="kind"]') : null; if (!k) return;
  const form = k.closest('form'); form.querySelectorAll('[data-cam]').forEach((x) => { x.hidden = !isCam(k.value); }); form.querySelectorAll('[data-net]').forEach((x) => { x.hidden = k.value !== 'network'; });
});
// the Find a Client box
document.addEventListener('input', (e) => {
  if (!e.target.matches('[data-filter]')) return;
  const q = e.target.value.trim().toLowerCase(); let shown = 0;
  document.querySelectorAll('[data-find]').forEach((el) => { el.hidden = !!q && !el.dataset.find.includes(q); if (!el.hidden) shown++; });
  const none = document.querySelector('[data-none]'); if (none) none.hidden = shown > 0;
});
