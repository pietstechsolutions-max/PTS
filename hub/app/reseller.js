// Piets Client Hub - the reseller's screens (Jan 2 2027). Loaded only for a reseller, after the ONE sign-in everybody uses.
// The hub's own look: the same frame, panels, rows and forms as the office. A reseller sees only the clients they brought on
// (devices, Wi-Fi, demo websites, tickets), never money: Piets does the billing, and here it only says Paid or Late.
import { esc, date, dateTime, plural, api, go, query, toast, nope, icon, chip, empty, BASE, guarded, pwBox } from './ui.js';
import { S, shell, register, rerender, thread, refresh, photoStrip } from './hub.js';
import * as RV from './review.js';

const tabs = () => [['/reseller', 'Clients', 'people'], ['/reseller/tickets', 'Tickets', 'help'], ['/reseller/me', 'Me', 'user']];
const frame = (inner, active) => shell(inner, active, tabs(), 'RESELLER');
const oops = (r, active = '/reseller') => frame(empty('alert', 'That Did Not Work', r.error || 'Please try again.'), active);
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
      <p>${needs ? `${plural(r.tickets.length, 'open ticket')}${r.urgent ? ` (${r.urgent} urgent)` : ''}, ${plural(r.devices_bad.length, 'device')} to check.` : 'No open tickets and nothing to check.'}</p></section>
    ${r.tickets.length ? `<section class="panel reveal"><h2>Tickets</h2>${r.tickets.slice(0, 6).map((t) => trow(t)).join('')}<div class="actions"><a class="btn small ghost" href="${BASE}/reseller/tickets">View All</a></div></section>` : ''}
    ${dev ? `<section class="panel reveal"><h2>Devices to Check</h2>${dev}</section>` : ''}
    <section class="panel reveal"><h2>Your Clients</h2><input type="search" data-filter placeholder="Find a client" aria-label="Find a client by name, business, town or number">${rows || '<p class="fine">No clients yet. Add your first one below.</p>'}<p class="fine" data-none hidden>No client matches that.</p></section>
    <details class="panel add reveal"><summary>${icon('plus')} Add A Client</summary>
      <form data-do="r-client-new"><div class="two">
      ${f('First name', inp('first_name', '', 'required'))}${f('Last name', inp('last_name'))}${f('Mobile number', inp('phone', '', 'type="tel" inputmode="tel" placeholder="631-555-0100"'))}${f('Email', inp('email', '', 'type="email"'))}${f('Business name', inp('company'))}${f('Town', inp('town'))}</div>
      <p class="fine">The hub texts or emails them one link. They open it, type the code we send, pick their own password, and they are in. Nobody else ever knows their password. Piets is told, so their billing gets set up.</p><div class="actions"><button class="btn">Add Client and Send Invite</button></div></form></details>
    <p class="fine center reveal">You see only the clients you brought on. Piets sends their bills: here it says Paid or Late, never an amount.</p>`, '/reseller');
}

// ---------- one client ----------
const deviceForm = (cid, d = {}, agreed = '') => `<form data-do="r-device" data-client="${cid}" data-id="${d.id || ''}"><div class="two">
    ${f('Name the client sees', inp('label', d.label, 'required placeholder="Shop cameras"'))}${f('Where it is', inp('site', d.site, 'placeholder="Main Street shop"'))}
    ${f('What it is', sel('kind', KINDS, d.kind || 'recorder'))}${f('Camera maker', sel('maker', MAKERS, d.maker || 'invid'))}
    ${f('Model', inp('model', d.model))}${f('Serial number', inp('serial', d.serial), 'The client only sees the last 4.')}
    ${f('How many cameras', inp('cameras', d.cameras || '', 'inputmode="numeric"'))}${f('How it is doing', sel('status', DEV_STATES, d.status || 'new'))}</div>
    ${f('Which cameras have a problem', inp('bad_cams', d.bad_cams, 'placeholder="3 or 2, 5"'), 'Camera numbers. The client sees those dots in amber. Only used when it needs a look.')}
    ${f('Short note the client sees', inp('status_note', d.status_note, 'placeholder="Camera 3 went offline. Visit booked."'))}
    <fieldset class="vault"><legend>${icon('key')} Saved Login</legend><div class="two">
      ${f('QR code number', inp('login_qr', d.login_qr, 'placeholder="N00000000000" autocomplete="off"'), 'The code under the QR sticker. The client sees it.')}${f('User name', inp('login_user', d.login_user, 'autocomplete="off"'), 'The client sees it.')}</div>
      ${f(d.has_login ? 'Change the password' : 'Password', `<input name="login_pass" type="password" autocomplete="new-password" placeholder="${d.has_login ? 'Blank keeps the saved one' : ''}">`, 'Scrambled before it is saved. Seeing it takes a fresh code, and every look is logged. Factory passwords like admin or 123456 are refused.')}
      ${d.has_login ? `<p class="fine">Client agreed in writing ${date(d.login_consent_at)}. <button type="button" class="btn small ghost" data-act="r-reveal" data-id="${d.id}">${icon('eye')} Show Password</button> <span class="mono" data-opw="${d.id}"></span></p>
        <label class="tick"><input type="checkbox" name="login_clear"> Remove the saved password</label>` : agreed ? `<p class="fine">The client said yes in their hub on ${date(agreed)}. Saving a password here is covered.</p>` : `<label class="tick"><input type="checkbox" name="login_consent"> The client agreed in writing to let Piets keep this password.</label>${f('Where that is on file', inp('login_consent_note', '', 'placeholder="Signed device login form, Jan 2 2027"'))}`}</fieldset>
    <details class="vault net" ${d.kind === 'network' ? 'open' : ''}><summary>${icon('network')} Wi-Fi (for Wi-Fi gear only)</summary><div class="two">
      ${f('Wi-Fi name', inp('wifi_ssid', d.wifi_ssid, 'maxlength="32" autocomplete="off"'), 'The client sees it.')}${f('Wi-Fi password', `<input name="wifi_pass" type="password" autocomplete="new-password" placeholder="${d.has_wifi_pass ? 'Blank keeps the saved one' : '8 to 63 characters'}">`, 'Scrambled. The client sees it after a code, with a join code to scan or print.')}
      ${f('Security', sel('wifi_security', [['WPA', 'WPA2 or WPA3 (almost all)'], ['WEP', 'WEP (old)'], ['nopass', 'No password']], d.wifi_security || 'WPA'))}${f('Guest Wi-Fi name', inp('guest_ssid', d.guest_ssid, 'maxlength="32" autocomplete="off"'), 'Empty if there is none.')}
      ${f('Guest Wi-Fi password', `<input name="guest_pass" type="password" autocomplete="new-password" placeholder="${d.has_guest_pass ? 'Blank keeps the saved one' : ''}">`)}${f('Maker', sel('net_brand', BRANDS, d.net_brand || 'other'))}</div>
      <label class="tick"><input type="checkbox" name="guest_on" ${d.guest_on ? 'checked' : ''}> Guest Wi-Fi is on</label>
      ${d.has_wifi_pass && d.id ? `<p class="fine"><button type="button" class="btn small ghost" data-act="r-wifi" data-id="${d.id}">${icon('eye')} Show Wi-Fi Passwords</button> <span class="mono" data-owifi="${d.id}"></span></p>` : ''}
      <p class="fine">${d.client_can_change ? 'The client can change this Wi-Fi from their hub. Piets set that up.' : 'Want the client to change their Wi-Fi from their hub? Piets links the controller and switches that on: call or text 631-871-5957.'}</p></details>
    <div class="actions"><button class="btn">${d.id ? 'Save Device' : 'Add Device'}</button>${d.id ? `<button type="button" class="btn ghost" data-act="r-archive" data-id="${d.id}">Archive</button>` : ''}</div></form>`;

async function client(id) {
  const r = await api('/reseller/clients/' + id); if (!r.ok) return oops(r);
  const c = r.client; const s = r.standing;
  const state = s.paused ? `Paused by Piets${s.late ? ' for a late bill' : ''}. Their camera, website and demo pages are shut until Piets turns it back on. Billing and Support stay open for them.`
    : s.late ? 'Late on a bill. Piets sends the reminders. If it stays unpaid, their camera, website and demo pages pause.' : 'Paid. Nothing is late.';
  const signin = c.has_password ? `They picked a password${c.signed_in ? ' and have signed in' : ''}. Forgot it? They tap First Time or Forgot Password on the sign-in page.`
    : c.invite && c.invite.live ? `No password yet. Their setup link went out ${dateTime(c.invite.sent_at)} and is good until ${date(c.invite.expires_at)}.` : 'No password yet. Send them a setup link.';
  const devices = r.devices.map((d) => `<details class="item"><summary><span><strong>${esc(d.label || d.kind_name)}</strong><small>${esc([d.site || 'Main location', d.kind_name, d.cameras ? plural(d.cameras, 'camera') : '', d.bad_cams ? 'problem on camera ' + d.bad_cams : '', d.serial ? 'Serial ' + d.serial : ''].filter(Boolean).join(' · '))}</small></span>
      <span class="end">${d.has_login ? chip('Login saved', 'info') : ''}${d.has_wifi_pass ? chip('Wi-Fi saved', 'info') : ''}${chip(d.status_name, d.status === 'ok' ? 'good' : d.status === 'down' ? 'bad' : d.status === 'look' ? 'warn' : '')}</span></summary>${deviceForm(c.id, d, c.vault_consent_at)}</details>`).join('');
  const demos = r.demos.map((d) => `<div class="row rv-drow"><a href="${BASE}/reseller/demos/${d.id}"><strong>${esc(d.title)}</strong><small>${d.site ? 'Whole website' : `Version ${d.version}`}${d.notes ? ` &middot; ${plural(d.notes, 'note')}` : ''} &middot; ${d.seen_at ? `last looked ${dateTime(d.seen_at)}` : 'not opened yet'}</small></a>
      <span class="end">${RV.stateChip(d)}${r.demos_off ? '' : `<button type="button" class="btn small" data-act="rv-open" data-id="${d.id}" data-stay="1">+24 Hours</button><button type="button" class="btn small ghost" data-act="rv-block" data-id="${d.id}" data-on="${d.blocked ? '0' : '1'}" data-stay="1">${d.blocked ? 'Turn On' : 'Turn Off'}</button>`}</span></div>`).join('');
  const about = (S.pub?.about || ['Other']).filter((x) => x !== 'Billing').map((x) => [x, x]);
  return frame(`<p class="back reveal"><a href="${BASE}/reseller">&larr; All Clients</a></p>
    ${head(c.company || 'Client', c.name, '', `<p>${payChip(s)}${r.tickets.filter((t) => t.status !== 'solved').length ? chip(plural(r.tickets.filter((t) => t.status !== 'solved').length, 'open ticket'), 'info') : ''}</p>
      <div class="actions">${c.phone ? `<a class="btn" href="tel:${tel(c.phone)}">Call ${esc(c.phone)}</a>` : ''}${c.email ? `<a class="btn ghost" href="mailto:${esc(c.email)}">Email</a>` : ''}</div>`)}
    <section class="panel reveal"><h2>Account</h2><p class="note ${s.paused ? 'bad' : s.late ? 'warn' : ''}">${esc(state)}</p><p class="fine">Piets does the billing. Amounts never show here. A bill question from this client goes straight to Piets.</p>
      <p class="note ${c.has_password ? '' : 'warn'}">${esc(signin)}</p>${c.has_password ? '' : `<div class="actions"><button class="btn ghost" data-act="r-invite" data-id="${c.id}">Send the Setup Link Again</button></div>`}</section>
    <section class="panel reveal"><h2>Cameras and Devices</h2>${devices || '<p class="fine">No devices yet.</p>'}<details class="item add"><summary>${icon('plus')} Add A Device</summary>${deviceForm(c.id, {}, c.vault_consent_at)}</details></section>
    <section class="panel reveal"><h2>Demo Websites</h2>${r.demos_off ? '<p class="note warn">Piets switched this client\'s demos off. Call or text 631-871-5957.</p>' : ''}${demos || '<p class="fine">No demo yet. Piets builds the demo website and adds it here. Want one for this client? Call or text 631-871-5957.</p>'}
      ${demos ? '<p class="fine">Open one to share it, close it or read the client\'s notes. Piets decides on every note and makes the changes.</p>' : ''}</section>
    <section class="panel reveal"><h2>Tickets</h2>${r.tickets.map((t) => trow(t, false)).join('') || '<p class="fine">No tickets.</p>'}
      <details class="item add"><summary>${icon('plus')} Open a Ticket For Them</summary><form data-do="r-ticket-new" data-client="${c.id}"><div class="two">${f('What it is about', sel('about', about, 'Cameras'))}${f('In a few words', inp('subject', '', 'required'))}</div>
        ${f('What is happening', '<textarea name="body" rows="3"></textarea>')}<label class="tick"><input type="checkbox" name="urgent"> Urgent</label><div class="actions"><button class="btn">Open Ticket</button></div></form></details></section>
    <section class="panel reveal"><h2>Details</h2><form data-do="r-client-save" data-id="${c.id}"><div class="two">
      ${f('First name', inp('first_name', c.first_name, 'required'))}${f('Last name', inp('last_name', c.last_name))}${f('Business name', inp('company', c.company))}${f('Town', inp('town', c.town))}
      ${c.can_fix_contact ? f('Mobile number', inp('phone', c.phone, 'type="tel"')) + f('Email', inp('email', c.email, 'type="email"')) : ''}</div>
      <p class="fine">${c.can_fix_contact ? 'You can fix their mobile number or email until they first sign in. After that it is theirs to change, on their own Account page.' : `Sign-in: ${esc([c.phone, c.email].filter(Boolean).join(' · '))}. They change it themselves on their own Account page, behind a code.`}</p>
      <div class="actions"><button class="btn">Save Details</button></div></form>
      <p class="fine">In the hub since ${date(c.created_at)}.</p></section>`, '/reseller');
}

// ---------- tickets ----------
async function tickets() {
  const all = query().get('all') === '1';
  const r = await api('/reseller/tickets' + (all ? '?all=1' : '')); if (!r.ok) return oops(r, '/reseller/tickets');
  return frame(head('Reseller', all ? 'Every Ticket' : 'Open Tickets', 'From your clients. Urgent ones first.', `<div class="actions"><a class="btn small ghost" href="${BASE}/reseller/tickets${all ? '' : '?all=1'}">${all ? 'Only Open Ones' : 'Show Solved Ones Too'}</a></div>`)
    + (r.tickets.length ? `<section class="panel reveal">${r.tickets.map((t) => trow(t)).join('')}</section>` : empty('check', 'No Open Tickets', 'When one of your clients opens one, you get a text or email and it lands here.'))
    + '<p class="fine center reveal">Your clients\' tickets come to you first. Piets sees them too and can step in. Bill questions go straight to Piets.</p>', '/reseller/tickets');
}
async function ticket(id) {
  const r = await api('/reseller/tickets/' + id); if (!r.ok) return oops(r, '/reseller/tickets');
  const t = r.ticket; const c = r.client;
  return frame(`<p class="back reveal"><a href="${BASE}/reseller/tickets">&larr; All Tickets</a></p>
    ${head(t.number + ' · ' + t.about, t.subject, '', `<p>${tchip(t)}</p><p class="fine">From <a href="${BASE}/reseller/clients/${c.id}">${esc(c.name)}</a>${c.company ? ', ' + esc(c.company) : ''}${c.phone ? ` &middot; <a href="tel:${tel(c.phone)}">${esc(c.phone)}</a>` : ''}${t.device ? ' &middot; about ' + esc(t.device.site + ': ' + t.device.label) : ''}${t.website ? ' &middot; about ' + esc(t.website.name) : ''}</p>`)}
    <section class="panel reveal">${thread(t.messages, 'piets')}${photoStrip(t.photos)}
      <form data-do="r-reply" data-id="${t.id}">${f('Write to the client', '<textarea name="body" rows="3" placeholder="Type your message"></textarea>')}
        <div class="two">${f('Set it to', sel('status', [['', 'Leave as it is'], ['working', 'Being worked on'], ['waiting', 'Waiting on client'], ['solved', 'Solved'], ['open', 'New']], ''))}</div>
        <label class="tick"><input type="checkbox" name="urgent" ${t.urgent ? 'checked' : ''}> Urgent</label>
        <div class="actions"><button class="btn">Send</button></div>
        <p class="fine">The client gets a text or email when you write. To the client it reads as Piets Technology Solutions. Piets can see this ticket and step in.</p></form></section>
    <p class="fine center reveal">Opened ${dateTime(t.created_at)}${t.closed_at ? ' · solved ' + dateTime(t.closed_at) : ''}</p>`, '/reseller/tickets');
}

// ---------- me ----------
function meScreen() {
  const u = S.me.user;
  return frame(head('Reseller', u.name, u.company || '') + `<section class="panel reveal"><h2>What You See</h2><ul class="how dots"><li>Only the clients you brought on: their devices, Wi-Fi, demo websites and tickets.</li>
      <li>Their tickets come to you first. Piets sees them too and can step in.</li><li>Piets sends the bills. Here it says Paid or Late, never an amount.</li></ul></section>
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
const done = async (r, text) => { if (!r.ok) return nope(r); await refresh(); toast(text); rerender(); };
register({
  async 'r-client-new'(form, d) { const r = await api('/reseller/clients', d); if (!r.ok) return nope(r); toast('Client added. Their setup link is on its way, and Piets was told.'); go('/reseller/clients/' + r.id); },
  async 'r-client-save'(form, d) { done(await api('/reseller/clients/' + form.dataset.id, d), 'Saved.'); },
  async 'r-device'(form, d) { const r = await api(form.dataset.id ? '/reseller/devices/' + form.dataset.id : `/reseller/clients/${form.dataset.client}/devices`, d); if (r.ok && r.login_error) { toast(`Device added. The password was not saved: ${r.login_error}`, 'bad'); rerender(); } else done(r, form.dataset.id ? 'Device saved.' : 'Device added.'); },
  async 'r-ticket-new'(form, d) { const r = await api(`/reseller/clients/${form.dataset.client}/tickets`, d); if (!r.ok) return nope(r); await refresh(); toast('Ticket opened.'); go('/reseller/tickets/' + r.id); },
  async 'r-reply'(form, d) { const b = { body: d.body, urgent: d.urgent }; if (d.status) b.status = d.status; if (!d.body.trim() && !d.status && !!d.urgent === form.querySelector('[name=urgent]').defaultChecked) return; done(await api(`/reseller/tickets/${form.dataset.id}/reply`, b), 'Sent.'); }
}, {
  async 'r-invite'(el) { el.disabled = true; const r = await api(`/reseller/clients/${el.dataset.id}/invite`, {}); el.disabled = false; if (!r.ok) return nope(r); toast('Setup link sent to the client.'); rerender(); },
  async 'r-reveal'(el) {
    el.disabled = true; const r = await guarded(`/reseller/devices/${el.dataset.id}/reveal`); el.disabled = false; if (r.cancelled) return; if (!r.ok) return nope(r);
    const spot = document.querySelector(`[data-opw="${el.dataset.id}"]`); if (spot) { spot.textContent = r.password; setTimeout(() => { spot.textContent = ''; }, 60000); }
  },
  async 'r-wifi'(el) {
    el.disabled = true; const r = await guarded(`/reseller/devices/${el.dataset.id}/wifi`); el.disabled = false; if (r.cancelled) return; if (!r.ok) return nope(r);
    const spot = document.querySelector(`[data-owifi="${el.dataset.id}"]`); if (spot) { spot.textContent = `${r.ssid}: ${r.password}${r.guest_ssid ? ` · ${r.guest_ssid}: ${r.guest_password || '(none)'}` : ''}`; setTimeout(() => { spot.textContent = ''; }, 60000); }
  },
  async 'r-archive'(el) { done(await api(`/reseller/devices/${el.dataset.id}/archive`, {}), 'Put away. Nothing is deleted.'); }
});
// the Find a Client box
document.addEventListener('input', (e) => {
  if (!e.target.matches('[data-filter]')) return;
  const q = e.target.value.trim().toLowerCase(); let shown = 0;
  document.querySelectorAll('[data-find]').forEach((el) => { el.hidden = !!q && !el.dataset.find.includes(q); if (!el.hidden) shown++; });
  const none = document.querySelector('[data-none]'); if (none) none.hidden = shown > 0;
});
