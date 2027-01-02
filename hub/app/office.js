// Piets Client Hub - the office (the owner and techs). Loaded only for staff. Plain words, big rows, nothing hidden in menus.
import { esc, money, date, dateTime, plural, api, go, query, toast, nope, icon, chip, empty, BASE, TEL, guarded, PREVIEW, toolsPanel, armed } from './ui.js';
import { S, shell, register, rerender, thread, refresh, photoStrip } from './hub.js';
import * as RV from './review.js';

const tabs = () => (S.me.owner
  ? [['/office', 'Today', 'home'], ['/office/clients', 'Clients', 'people'], ['/office/tickets', 'Tickets', 'help'], ['/office/billing', 'Billing', 'card'], ['/office/settings', 'Settings', 'gear']]
  : [['/office', 'Today', 'home'], ['/office/clients', 'Clients', 'people'], ['/office/tickets', 'Tickets', 'help'], ['/office/me', 'Me', 'user']]);
const frame = (inner, active) => shell(inner, active, tabs(), 'OFFICE');
const oops = (r, active = '') => frame(empty('alert', 'That Did Not Work', r.error || 'Please try again.'), active);
const head = (kicker, title, sub = '', extra = '') => `<div class="head reveal"><span class="kicker">${esc(kicker)}</span><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}${extra}</div>`;

const KINDS = [['recorder', 'Camera recorder'], ['camera', 'Camera'], ['network', 'Wi-Fi and network'], ['door', 'Door access'], ['piet_box', 'Piet Box'], ['other', 'Other device']];
const BRANDS = [['omada', 'TP-Link Omada'], ['unifi', 'Ubiquiti UniFi'], ['netgear', 'Netgear'], ['other', 'Other']];
const MAKERS = [['invid', 'InVid Tech Paramont'], ['ens', 'ENS Titanium'], ['other', 'Other, or not a camera']];
const DEV_STATES = [['ok', 'Working'], ['look', 'Needs a look'], ['down', 'Offline'], ['new', 'Not checked yet']];
const SITE_STATES = [['building', 'Being built'], ['live', 'Live'], ['off', 'Turned off']];
const T_STATE = { open: ['New', 'info'], working: ['Being worked on', 'info'], waiting: ['Waiting on client', 'warn'], solved: ['Solved', 'good'] };
const INV = { draft: ['Not sent yet', ''], open: ['Open', 'info'], late: ['Late', 'bad'], paid: ['Paid', 'good'], void: ['Cancelled', ''] };
const SENT = { ask: 'Ask About This', referral: 'Referral', locked: 'Account locked', code: 'Code', security: 'Security notice', invite: 'Setup link', office: 'Office alert', ticket: 'Ticket update', reminder: 'Payment reminder', paused: 'Account paused', restored: 'Account back on', invoice: 'Invoice', welcome: 'Welcome' };

const f = (label, control, hint = '') => `<label class="f"><span>${label}</span>${control}${hint ? `<small>${hint}</small>` : ''}</label>`;
const inp = (name, value = '', more = '') => `<input name="${name}" value="${esc(value)}" ${more}>`;
const sel = (name, opts, cur) => `<select name="${name}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(cur ?? '') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
const tchip = (t) => (t.urgent ? chip('Urgent', 'bad') : '') + chip(T_STATE[t.status][0], T_STATE[t.status][1]);
/** Who has it first: one plain chip, the same words on every list and page. */
const rsChip = (name) => (name ? `<span class="chip rs-chip">Reseller: ${esc(name)}</span>` : '');
const trow = (t, withClient = true) => `<a class="row" href="${BASE}/office/tickets/${t.id}"><span><strong>${esc(t.subject)}</strong><small>${t.number}${withClient ? ' &middot; ' + esc(t.client) : ''} &middot; ${esc(t.about)} &middot; updated ${date(t.updated_at)}${t.owner_name ? ' &middot; ' + esc(t.owner_name) + ' is on it' : ''}</small></span><span class="end">${rsChip(t.reseller)}${tchip(t)}</span></a>`;
const acctChips = (c, moneyOk) => [c.account.locked ? chip('Locked', 'bad') : c.account.paused ? chip('Paused', 'bad') : '', moneyOk && c.account.late_days > 0 && !c.account.paused ? chip(plural(c.account.late_days, 'day') + ' late', 'warn') : '',
  c.devices_bad ? chip(plural(c.devices_bad, 'device') + ' to check', 'warn') : '', c.tickets_open ? chip(plural(c.tickets_open, 'open ticket'), 'info') : ''].join('');

// ---------- Today ----------
async function today(waiting = []) {
  const r = await api('/office/summary'); if (!r.ok) return oops(r, '/office');
  const demoNotes = waiting.reduce((n, d) => n + (d.notes_new || 0), 0); // client notes on a demo that wait for the owner's call
  const needs = r.tickets.length + r.devices_bad.length + r.late.length + r.paused.length + demoNotes;
  const tone = r.urgent || r.devices_bad.length ? 'warn' : 'good';
  const tile = (href, ic, big, label, sub) => `<a class="tile reveal" href="${BASE}${href}"><span class="ico">${icon(ic)}</span><b>${esc(big)}</b><span class="lbl">${label}</span><span class="sub">${esc(sub)}</span></a>`;
  const late = r.late.map((c) => `<a class="row" href="${BASE}/office/clients/${c.id}"><span><strong>${esc(c.name)}</strong><small>${esc(c.company || c.town)} &middot; ${plural(c.account.late_days, 'day')} late &middot; ${c.account.hold ? 'on hold until ' + date(c.account.hold_until) : 'pauses in ' + plural(c.account.days_left, 'day')}</small></span><span class="end"><b>${money(c.account.owes_cents)}</b></span></a>`).join('');
  const paused = r.paused.map((c) => `<a class="row" href="${BASE}/office/clients/${c.id}"><span><strong>${esc(c.name)}</strong><small>${esc(c.company || c.town)}</small></span><span class="end">${chip('Paused', 'bad')}${r.money && c.account.owes_cents ? `<b>${money(c.account.owes_cents)}</b>` : ''}</span></a>`).join('');
  const dev = r.devices_bad.map((d) => `<a class="row" href="${BASE}/office/clients/${d.user_id}"><span><strong>${esc(d.label)}</strong><small>${esc(d.client)} &middot; ${esc(d.site || 'Main location')}${d.status_note ? ' &middot; ' + esc(d.status_note) : ''}</small></span><span class="end">${chip(d.status_name, d.status_name === 'Offline' ? 'bad' : 'warn')}</span></a>`).join('');
  return frame(`<section class="status ${needs ? tone : 'good'} reveal"><span class="pulse">${icon(needs ? 'alert' : 'check')}</span><h1>${needs ? 'Today&rsquo;s Priorities' : 'All Clear'}</h1>
      <p>${needs ? `${plural(r.tickets.length, 'open ticket')}${r.urgent ? ` (${r.urgent} urgent)` : ''}, ${plural(r.devices_bad.length, 'device')} to check${r.money ? `, ${plural(r.late.length, 'late account')}` : ''}, ${r.paused.length} paused${demoNotes ? `, ${plural(demoNotes, 'demo note')} awaiting your decision` : ''}.` : 'No open tickets, nothing to check, nobody late.'}</p></section>
    ${waiting.length ? RV.waitingPanel(waiting) : ''}
    <div class="tiles">
      ${tile('/office/tickets', 'help', String(r.tickets.length), r.tickets.length === 1 ? 'Open Ticket' : 'Open Tickets', r.urgent ? plural(r.urgent, 'urgent one') : 'none urgent')}
      ${tile('/office/clients', 'camera', String(r.devices_bad.length), r.devices_bad.length === 1 ? 'Device to Check' : 'Devices to Check', r.devices_bad.length ? 'listed below' : 'all working')}
      ${r.money ? tile('/office/billing', 'card', money(r.owed_cents), 'Outstanding', `${r.late.length} late, ${r.paused.length} paused`) : tile('/office/clients', 'lock', String(r.paused.length), 'Paused Accounts', 'the owner handles billing')}
      ${tile('/office/clients', 'people', String(r.clients), r.clients === 1 ? 'Client' : 'Clients', 'active accounts')}
    </div>
    ${S.me.owner ? `<div class="actions reveal"><a class="btn ghost" href="${BASE}/office/growth">${icon('people')} Asks, Referrals and Partners</a><a class="btn ghost" href="${BASE}/office/signin-help">${icon('lock')} Help a Client Sign In</a><a class="btn ghost" href="${BASE}/office/settings#resellers">${icon('user')} Resellers</a></div>` : ''}
    ${toolsPanel(true)}
    ${r.tickets.length ? `<section class="panel reveal"><h2>Tickets</h2>${r.tickets.slice(0, 6).map((t) => trow(t)).join('')}<div class="actions"><a class="btn small ghost" href="${BASE}/office/tickets">View All</a></div></section>` : ''}
    ${dev ? `<section class="panel reveal"><h2>Devices to Check</h2>${dev}</section>` : ''}
    ${late ? `<section class="panel reveal"><h2>Past Due</h2>${late}</section>` : ''}
    ${paused ? `<section class="panel reveal"><h2>Paused Accounts</h2>${paused}</section>` : ''}
    <section class="panel reveal"><h2>Recent Activity</h2>${r.activity.length ? r.activity.map((a) => `<div class="row flat"><span>${esc(a.text)}</span><small>${dateTime(a.at)}</small></div>`).join('') : '<p class="fine">Nothing yet.</p>'}</section>`, '/office');
}

// ---------- Clients ----------
async function clients() {
  const r = await api('/office/clients'); if (!r.ok) return oops(r, '/office/clients');
  const find = (query().get('find') || '').trim().toLowerCase(); const words = (c) => [c.name, c.company, c.town, c.phone, c.email, c.reseller ? 'reseller ' + c.reseller : ''].join(' ').toLowerCase();
  const rows = r.clients.map((c) => `<a class="row" data-find="${esc(words(c))}" href="${BASE}/office/clients/${c.id}"${find && !words(c).includes(find) ? ' hidden' : ''}><span><strong>${esc(c.name)}</strong><small>${esc([c.company, c.town].filter(Boolean).join(' · '))}${(c.company || c.town) && (c.phone || c.email) ? ' · ' : ''}<span class="nb">${esc(c.phone || c.email || '')}</span></small></span>
      <span class="end">${rsChip(c.reseller)}${acctChips(c, r.money)}${r.money && c.account.owes_cents ? `<b>${money(c.account.owes_cents)}</b>` : ''}</span></a>`).join('');
  // "See Their Clients" from Settings lands here with the list cut to one reseller: say so, with a way back to everyone
  const ofOne = find.startsWith('reseller ') ? r.clients.filter((c) => words(c).includes(find)) : null; const rsName = ofOne && ofOne.length ? ofOne[0].reseller : '';
  return frame(head('Office', 'Clients', rsName ? `${plural(ofOne.length, 'client')} with reseller ${rsName}.` : plural(r.clients.length, 'client') + ' in the hub.', rsName ? `<div class="actions"><a class="btn small ghost" href="${BASE}/office/clients">Show All Clients</a><a class="btn small ghost" href="${BASE}/office/settings#resellers">Resellers</a></div>` : '') + `
    <section class="panel reveal"><input type="search" data-filter placeholder="Find a client" aria-label="Find a client by name, business, town, number or reseller" value="${esc(find)}">${rows || '<p class="fine">No clients yet. Add the first one below.</p>'}<p class="fine" data-none ${find && !r.clients.some((c) => words(c).includes(find)) ? '' : 'hidden'}>No client matches that.</p></section>
    <details class="panel add reveal"><summary>${icon('plus')} Add A Client</summary>
      ${S.me.owner ? `<div class="sqpick"><label for="sq-q">Pick From Your Square Customers</label><input id="sq-q" type="search" data-sq placeholder="Name, business, number or email" autocomplete="off"><div data-sq-list></div><p class="fine">Reads your Square list only. Nothing in Square changes.</p></div>` : ''}
      <form data-do="o-client-new"><input type="hidden" name="square_id"><div class="two">
      ${f('First name', inp('first_name', '', 'required'))}${f('Last name', inp('last_name'))}${f('Mobile number', inp('phone', '', 'type="tel" inputmode="tel" placeholder="631-555-0100"'))}${f('Email', inp('email', '', 'type="email"'))}${f('Business name', inp('company'))}${f('Town', inp('town'))}</div>
      <p class="fine">The hub texts or emails them one link. They open it, type the code we send, pick their own password, and they are in. Nobody else ever knows their password.</p><div class="actions"><button class="btn">Add Client and Send Invite</button></div></form></details>
    <div class="actions reveal"><a class="btn ghost" href="${BASE}/office/signin-help">${icon('lock')} Help a Client Sign In</a></div>`, '/office/clients');
}

const deviceForm = (cid, d = {}, agreed = '') => `<form data-do="o-device" data-client="${cid}" data-id="${d.id || ''}"><div class="two">
    ${f('Name the client sees', inp('label', d.label, 'required placeholder="Shop cameras"'))}${f('Where it is', inp('site', d.site, 'placeholder="Main Street shop"'))}
    ${f('What it is', sel('kind', KINDS, d.kind || 'recorder'))}${f('Camera maker', sel('maker', MAKERS, d.maker || 'invid'), 'This picks which sign-in steps the client sees.')}
    ${f('Model', inp('model', d.model))}${f('Serial number', inp('serial', d.serial), 'The client only sees the last 4.')}
    ${f('How many cameras', inp('cameras', d.cameras || '', 'inputmode="numeric"'))}${f('How it is doing', sel('status', DEV_STATES, d.status || 'new'))}</div>
    ${f('Which cameras have a problem', inp('bad_cams', d.bad_cams, 'placeholder="3 or 2, 5"'), 'Camera numbers. The client sees those dots in amber. Only used when it needs a look.')}
    ${f('Short note the client sees', inp('status_note', d.status_note, 'placeholder="Camera 3 went offline. Visit booked."'))}
    ${f('Live view address', inp('live_url', d.live_url, 'type="url" placeholder="https://"'), 'Only if a Piet Box streamer is set up at this site. Never open a port on the client\'s router for this. Leave empty and the client opens the maker page or app instead.')}
    <fieldset class="vault"><legend>${icon('key')} Saved Login</legend><div class="two">
      ${f('QR code number', inp('login_qr', d.login_qr, 'placeholder="N00000000000" autocomplete="off"'), 'The code under the QR sticker. The client sees it.')}${f('User name', inp('login_user', d.login_user, 'autocomplete="off"'), 'The client sees it.')}</div>
      ${f(d.has_login ? 'Change the password' : 'Password', `<input name="login_pass" type="password" autocomplete="new-password" placeholder="${d.has_login ? 'Blank keeps the saved one' : ''}">`, 'Scrambled before it is saved. Seeing it takes a fresh code, and every look is logged. Factory passwords like admin or 123456 are refused.')}
      ${d.has_login ? `<p class="fine">Client agreed in writing ${date(d.login_consent_at)}${d.login_consent_note ? ': ' + esc(d.login_consent_note) : ''}. <button type="button" class="btn small ghost" data-act="o-reveal" data-id="${d.id}">${icon('eye')} Show Password</button> <span class="mono" data-opw="${d.id}"></span></p>
        <label class="tick"><input type="checkbox" name="login_clear"> Remove the saved password</label>` : agreed ? `<p class="fine">The client said yes in their hub on ${date(agreed)}. Saving a password here is covered.</p>` : `<label class="tick"><input type="checkbox" name="login_consent"> The client agreed in writing to let Piets keep this password.</label>${f('Where that is on file', inp('login_consent_note', '', 'placeholder="Signed device login form, Dec 7 2026"'))}`}</fieldset>
    ${netFields(d)}
    ${f('Private notes', `<textarea name="notes_private" rows="2">${esc(d.notes_private)}</textarea>`, 'The client never sees these. No passwords here: use Saved Login above.')}
    <div class="actions"><button class="btn">${d.id ? 'Save Device' : 'Add Device'}</button>${d.id ? `<button type="button" class="btn ghost" data-act="o-archive" data-table="devices" data-id="${d.id}">Archive</button>` : ''}</div></form>`;
/** Wi-Fi gear: the names and passwords the client sees after a code, and the controller link for simple changes. */
const netFields = (d) => { const k = d.conn || {}; const owner = S.me.owner;
  return `<details class="vault net" ${d.kind === 'network' ? 'open' : ''}><summary>${icon('network')} Wi-Fi (for Wi-Fi gear only)</summary><div class="two">
    ${f('Wi-Fi name', inp('wifi_ssid', d.wifi_ssid, 'maxlength="32" autocomplete="off"'), 'The client sees it.')}${f('Wi-Fi password', `<input name="wifi_pass" type="password" autocomplete="new-password" placeholder="${d.has_wifi_pass ? 'Blank keeps the saved one' : '8 to 63 characters'}">`, 'Scrambled. The client sees it after a code, with a join code to scan or print.')}
    ${f('Security', sel('wifi_security', [['WPA', 'WPA2 or WPA3 (almost all)'], ['WEP', 'WEP (old)'], ['nopass', 'No password']], d.wifi_security || 'WPA'))}${f('Guest Wi-Fi name', inp('guest_ssid', d.guest_ssid, 'maxlength="32" autocomplete="off"'), 'Empty if there is none.')}
    ${f('Guest Wi-Fi password', `<input name="guest_pass" type="password" autocomplete="new-password" placeholder="${d.has_guest_pass ? 'Blank keeps the saved one' : ''}">`)}${f('Maker', sel('net_brand', BRANDS, d.net_brand || 'other'), 'Omada and UniFi have an official way to change Wi-Fi. Others get a button to the maker\'s own app.')}</div>
    <label class="tick"><input type="checkbox" name="guest_on" ${d.guest_on ? 'checked' : ''}> Guest Wi-Fi is on</label>
    ${f('Maker app or portal link', inp('portal_url', d.portal_url, 'type="url" placeholder="Blank: the maker\'s page"'))}
    ${d.has_wifi_pass && d.id ? `<p class="fine"><button type="button" class="btn small ghost" data-act="o-wifi" data-id="${d.id}">${icon('eye')} Show Wi-Fi Passwords</button> <span class="mono" data-owifi="${d.id}"></span></p>` : ''}
    <details class="item"><summary>Controller Link (for changes from the hub)</summary><p class="fine">From the maker's controller. Omada: Settings, Platform Integration, Open API. UniFi: Network, Settings, Control Plane, Integrations, API key. Secrets are scrambled and never shown again.</p><div class="two">
      ${f('Controller address', inp('conn_base', k.base, 'type="url" placeholder="https://"'))}${f('Omada ID or UniFi site ID', inp('conn_siteId', k.siteId))}
      ${f('Omada: controller ID', inp('conn_omadacId', k.omadacId))}${f('Omada: client ID', inp('conn_clientId', k.clientId))}${f('Omada: client secret', `<input name="conn_clientSecret" type="password" autocomplete="off" placeholder="${d.has_conn ? 'Blank keeps it' : ''}">`)}
      ${f('Omada: WLAN group ID', inp('conn_wlanId', k.wlanId))}${f('Omada: Wi-Fi ID', inp('conn_ssidId', k.ssidId))}${f('Omada: guest Wi-Fi ID', inp('conn_guestSsidId', k.guestSsidId))}${f('Omada: gateway or access point MAC', inp('conn_deviceMac', k.deviceMac, 'placeholder="AA-BB-CC-DD-EE-FF"'))}
      ${f('UniFi: API key', `<input name="conn_apiKey" type="password" autocomplete="off" placeholder="${d.has_conn ? 'Blank keeps it' : ''}">`)}${f('UniFi: Wi-Fi ID', inp('conn_wifiId', k.wifiId))}${f('UniFi: guest Wi-Fi ID', inp('conn_guestId', k.guestId))}${f('UniFi: gateway device ID', inp('conn_deviceId', k.deviceId))}</div>
      ${owner ? `<label class="tick"><input type="checkbox" name="net_allow" ${d.net_allow ? 'checked' : ''}> Let this client change the Wi-Fi name, password, guest Wi-Fi and restart from their hub</label>` : `<p class="fine">${d.net_allow ? 'The client can change this Wi-Fi from their hub.' : 'Only Matt can let a client change Wi-Fi from the hub.'}</p>`}
      <p class="note warn">NOT CONFIRMED on real gear. Changes from the hub stay off until you switch them on in Settings, after a test on your own network.</p></details></details>`; };
const siteForm = (cid, w = {}) => `<form data-do="o-website" data-client="${cid}" data-id="${w.id || ''}"><div class="two">
    ${f('Name', inp('name', w.name, 'required placeholder="Example Deli website"'))}${f('Web address', inp('domain', w.domain, 'placeholder="example.com"'))}
    ${f('Where it stands', sel('status', SITE_STATES, w.raw_status || 'building'))}${f('Plan', inp('plan', w.plan, 'placeholder="Managed website"'))}
    ${f('Who owns it', sel('owner', [['client', 'The client. It is in their name.'], ['piets', 'Hosted by Piets']], w.owner || 'client'))}${f('Preview link', inp('preview_url', w.preview_url, 'type="url" placeholder="https://"'))}</div>
    ${f('Private notes', `<textarea name="notes_private" rows="2">${esc(w.notes_private)}</textarea>`, 'The client never sees these.')}
    <div class="actions"><button class="btn">${w.id ? 'Save Website' : 'Add Website'}</button>${w.id ? `<button type="button" class="btn ghost" data-act="o-archive" data-table="websites" data-id="${w.id}">Archive</button>` : ''}</div></form>`;

/** Help a Client Sign In: where they stand, and the three fixes. The client always picks their own password. */
async function signinPanel(c) {
  const r = await api(`/office/clients/${c.id}/signin`); if (!r.ok) return '';
  const i = r.info;
  const line = i.locked ? `Locked until ${dateTime(i.locked_until)} after 5 wrong passwords.`
    : !i.has_password ? (i.invite && i.invite.live ? `No password yet. Invite sent ${dateTime(i.invite.sent_at)}, good until ${date(i.invite.expires_at)}.` : 'No password yet. Send them a setup link.')
      : `Has a password.${i.last_signin ? ' Last signed in ' + dateTime(i.last_signin) + '.' : ' Has not signed in yet.'} ${plural(i.devices.length, 'remembered device')}.`;
  return `<section class="panel reveal" id="signin"><h2>Sign-In Help</h2><p class="note ${i.locked ? 'bad' : !i.has_password ? 'warn' : ''}">${esc(line)}</p>
    ${i.devices.length ? i.devices.map((d) => `<div class="row flat"><span><strong>${esc(d.label)}</strong><small>last used ${date(d.last_seen)}</small></span></div>`).join('') : ''}
    <div class="actions">${i.locked ? `<button class="btn" data-act="o-signin" data-do="unlock" data-id="${c.id}">Unlock Now</button>` : ''}
      <button class="btn ${i.locked ? 'ghost' : ''}" data-act="o-signin" data-do="invite" data-id="${c.id}">Send a Setup Link</button>
      <button class="btn ghost" data-act="o-signin" data-do="link" data-id="${c.id}">Copy a Setup Link</button>
      ${i.devices.length ? `<button class="btn ghost" data-act="o-signin" data-do="forget" data-id="${c.id}">Forget Their Devices</button>` : ''}</div>
    <p class="fine">A setup link lets them type a code and pick a new password. It works for 7 days, once. Lost their phone too? Fix their mobile number or email under Details first, then send the link.</p></section>`;
}
// ---------- Asks, referrals and partners ----------
const partnerForm = (p = {}) => `<form data-do="o-partner" data-id="${p.id || ''}"><div class="two">
    ${f('Name', inp('name', p.name, 'required placeholder="Example Electric"'))}${f('Trade', inp('trade', p.trade, 'placeholder="Electrician"'))}
    ${f('Web address', inp('url', p.url, 'type="url" required placeholder="https://"'), 'Clients go here through your tracked link.')}${f('Phone', inp('phone', p.phone, 'type="tel"'))}</div>
    ${f('One line clients see', inp('line', p.line, 'placeholder="Panels, generators and EV chargers"'))}
    ${f('Your deal (private)', inp('deal', p.deal, 'placeholder="10% of the job, paid monthly"'), 'Clients never see this.')}
    <label class="tick"><input type="checkbox" name="active" ${p.id && !p.active ? '' : 'checked'}> Show this partner to clients</label>
    <div class="actions"><button class="btn">${p.id ? 'Save Partner' : 'Add Partner'}</button>${p.id ? `<button type="button" class="btn ghost" data-act="o-partner-archive" data-id="${p.id}">Archive</button>` : ''}</div></form>`;
async function growth() {
  const r = await api('/office/growth'); if (!r.ok) return oops(r, '/office');
  const asks = r.asks.map((a) => `<div class="row flat"><span><strong>${esc(a.client)}${a.company ? ' &middot; ' + esc(a.company) : ''}</strong><small>${esc(a.about)}${a.note ? ' &middot; &ldquo;' + esc(a.note) + '&rdquo;' : ''} &middot; ${dateTime(a.created_at)}</small></span>
      <span class="end">${a.phone ? `<a class="btn small" href="tel:${esc(a.phone.replace(/[^\d+]/g, ''))}">Call</a>` : ''}<button class="btn small ghost" data-act="o-ask-done" data-id="${a.id}">Done</button></span></div>`).join('');
  const refs = r.referrals.rows.map((x) => `<div class="row flat"><span><strong>${esc(x.referrer)} brought ${esc(x.friend)}</strong><small>joined ${date(x.joined)}${x.rewarded_at ? ' &middot; thank-you given ' + date(x.rewarded_at) + (x.reward_note ? ': ' + esc(x.reward_note) : '') : ''}</small></span>
      <span class="end">${x.rewarded_at ? chip('Given', 'good') : x.due ? chip('Reward due', 'warn') : chip('Not paying yet', '')}${x.due ? `<form data-do="o-reward" data-id="${x.id}" class="inline">${inp('note', r.referrals.reward, 'placeholder="What you gave" aria-label="What you gave"')}<button class="btn small">Mark Given</button></form>` : ''}</span></div>`).join('');
  const parts = r.partners.map((p) => `<details class="item"><summary><span><strong>${esc(p.name)}</strong><small>${esc([p.trade, p.deal].filter(Boolean).join(' · '))}</small></span><span class="end">${chip(plural(p.clicks_month, 'click') + ' this month', 'info')}${chip(plural(p.clicks, 'click') + ' in all', '')}${p.active ? '' : chip('Hidden', '')}</span></summary>${partnerForm(p)}</details>`).join('');
  return frame(`<p class="back reveal"><a href="${BASE}/office">&larr; Today</a></p>${head('Office', 'Asks, Referrals and Partners', 'Who wants to hear about more, who sent you a client, and where you send clients. The hub never pays anyone by itself.')}
    <section class="panel reveal"><h2>Ask About This</h2>${asks || '<p class="fine">No open asks.</p>'}</section>
    <section class="panel reveal"><h2>Referrals</h2><p class="fine">Reward: ${r.referrals.reward ? esc(r.referrals.reward) : 'a credit on their next bill. Set the amount in Settings.'} A reward is due once the friend has paid a bill.</p>${refs || '<p class="fine">No referrals yet. Every client has a Refer a Friend link in their hub.</p>'}</section>
    <section class="panel reveal"><h2>Partners</h2><p class="fine">Trades you send clients to. Each Visit button is your tracked link, so you can see what you are owed.</p>${parts}<details class="item add"><summary>${icon('plus')} Add A Partner</summary>${partnerForm()}</details></section>`, '/office');
}
async function signinHelp() {
  const r = await api('/office/signin-help'); if (!r.ok) return oops(r, '/office/clients');
  const rows = r.clients.map((c) => `<a class="row" data-find="${esc([c.name, c.company, c.phone, c.email].join(' ').toLowerCase())}" href="${BASE}/office/clients/${c.id}${PREVIEW ? '' : '#signin'}"><span><strong>${esc(c.name)}</strong><small>${esc([c.company, c.phone || c.email].filter(Boolean).join(' · '))}${c.last_signin ? ' · last signed in ' + date(c.last_signin) : ''}</small></span>
      <span class="end">${c.locked ? chip('Locked', 'bad') : !c.has_password ? chip('No password yet', 'warn') : chip('Can sign in', 'good')}</span></a>`).join('');
  return frame(`<p class="back reveal"><a href="${BASE}/office/clients">&larr; All Clients</a></p>${head('Office', 'Help a Client Sign In', 'Find them, open them, then Unlock, Send a Setup Link, or Forget Their Devices. About a minute.')}
    <section class="panel reveal"><input type="search" data-filter placeholder="Find a client" aria-label="Find a client by name, business, number or email">${rows || '<p class="fine">No clients yet.</p>'}<p class="fine" data-none hidden>No client matches that.</p></section>`, '/office/clients');
}
async function client(id) {
  const r = await api('/office/clients/' + id); if (!r.ok) return oops(r, '/office/clients');
  const c = r.client; const a = r.account; const own = r.money;
  // where the owner can move this client: resellers that are on, by name, never whoever has them now. Nothing is picked until he picks.
  const moveTo = [...(r.reseller ? [['0', 'Piets (no reseller)']] : []), ...(r.resellers || []).filter((x) => x.on && (!r.reseller || x.id !== r.reseller.id)).map((x) => [x.id, x.name])];
  const moveForm = own && moveTo.length ? `<form data-do="o-move" data-id="${c.id}" data-name="${esc(c.name)}" class="inline"><label class="f"><span>Move this client to</span><select name="reseller_id" required><option value="">Pick one</option>${moveTo.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('')}</select></label><button class="btn ghost">Move</button></form>
        <p class="fine">${r.reseller ? `${esc(r.reseller.name.split(' ')[0])} stops seeing this client right away. ` : 'A reseller sees this client\'s devices, saved logins, Wi-Fi, demos and tickets. Never bills, prices or your private notes. '}Moving to a reseller asks you for a quick code.</p>` : '';
  const demoPanel = await RV.clientPanel(id);
  const state = a.locked ? `Locked${c.pause_reason ? ' for ' + esc(c.pause_reason) : ''}. Only Billing and Support are open.${own && a.owes_cents ? ' Owes ' + money(a.owes_cents) + '.' : ''}`
    : a.paused ? `Paused${c.pause_reason ? ' for ' + esc(c.pause_reason) : ''}.${own && a.owes_cents ? ' Owes ' + money(a.owes_cents) + '.' : ''}${a.days_to_lock !== null && !a.hold ? ' Locks fully in ' + plural(a.days_to_lock, 'day') + '.' : ''}`
    : own && a.late_days > 0 ? `${plural(a.late_days, 'day')} late. Owes ${money(a.owes_cents)}. ${a.hold ? 'On hold until ' + date(a.hold_until) + '.' : 'Pauses in ' + plural(a.days_left, 'day') + '.'}`
      : own && a.owes_cents ? `Owes ${money(a.owes_cents)}. Not late.` : own ? 'Paid up.' : 'Active.';
  const devices = r.devices.map((d) => `<details class="item"><summary><span><strong>${esc(d.label || d.kind_name)}</strong><small>${esc([d.site || 'Main location', d.kind_name, (MAKERS.find((m) => m[0] === d.maker && d.maker !== 'other') || [])[1], d.cameras ? plural(d.cameras, 'camera') : '', d.bad_cams ? 'problem on camera ' + d.bad_cams : '', d.serial ? 'Serial ' + d.serial : ''].filter(Boolean).join(' · '))}</small></span>
      <span class="end">${d.has_login ? chip('Login saved', 'info') : ''}${d.has_wifi_pass ? chip('Wi-Fi saved', 'info') : ''}${d.net_allow ? chip('Client can change Wi-Fi', 'warn') : ''}${d.live_url ? chip('Live view on', 'good') : ''}${chip(d.status_name, d.status === 'ok' ? 'good' : d.status === 'down' ? 'bad' : d.status === 'look' ? 'warn' : '')}</span></summary>${deviceForm(c.id, d, r.vault_consent_at)}</details>`).join('');
  const sites = r.websites.map((w) => `<details class="item"><summary><span><strong>${esc(w.name)}</strong><small>${esc([w.domain, w.plan].filter(Boolean).join(' · '))}</small></span><span class="end">${chip(w.status_name, w.status === 'live' ? 'good' : w.status === 'paused' ? 'bad' : 'info')}</span></summary>${siteForm(c.id, w)}</details>`).join('');
  const invoices = r.invoices.map((i) => `<details class="item"><summary><span><strong>${esc(i.title)}</strong><small>${i.number} &middot; ${i.state === 'draft' ? 'not sent yet' : 'due ' + date(i.due_date)}${i.monthly ? ' &middot; monthly plan' : ''}</small></span>
      <span class="end">${chip(i.state === 'late' ? plural(i.late_days, 'day') + ' late' : INV[i.state][0], INV[i.state][1])}<b>${money(i.state === 'paid' ? i.total_cents : i.left_cents)}</b></span></summary>
      <table class="lines"><tbody>${i.items.map((x) => `<tr><td>${esc(x.what)}</td><td class="num">${money(x.cents)}</td></tr>`).join('')}</tbody><tfoot><tr><td>Total</td><td class="num">${money(i.total_cents)}</td></tr>${i.paid_cents ? `<tr><td>Paid</td><td class="num">-${money(i.paid_cents)}</td></tr>` : ''}</tfoot></table>
      ${i.state === 'draft' ? `<div class="actions"><button class="btn" data-act="o-send" data-id="${i.id}">Send to Client</button><button class="btn ghost" data-act="o-void" data-id="${i.id}">Cancel Invoice</button></div>` : ''}
      ${i.state === 'open' || i.state === 'late' ? `<form data-do="o-payment" data-id="${i.id}"><div class="two">${f('They paid', inp('amount', (i.left_cents / 100).toFixed(2), 'inputmode="decimal" required'))}${f('How', sel('method', ['Check', 'Cash', 'Wire transfer', 'Zelle', 'Venmo', 'Cash App', 'Bank transfer (ACH)', 'Card (taken outside the hub)', 'Other'].map((x) => [x, x]), 'Check'))}</div>
        ${f('Check number or note', inp('reference'))}<div class="actions"><button class="btn">Record Payment</button><button type="button" class="btn ghost" data-act="o-void" data-id="${i.id}">Cancel Invoice</button></div><p class="fine">Card and bank payments made in the hub record themselves, at their own price. A payment you type in here counts at the cash price. A cancelled invoice is kept on file, not deleted.</p></form>` : ''}</details>`).join('');
  const plans = r.plans.map((p) => `<div class="row flat"><span><strong>${esc(p.name)}</strong><small>${money(p.amount_cents)} a month &middot; billed on day ${p.bill_day}</small></span><span class="end">${chip(p.active ? 'On' : 'Off', p.active ? 'good' : '')}<button class="btn small ghost" data-act="o-plan-toggle" data-id="${p.id}" data-active="${p.active ? '' : '1'}">${p.active ? 'Turn Off' : 'Turn On'}</button></span></div>`).join('');
  return frame(`<p class="back reveal"><a href="${BASE}/office/clients">&larr; All Clients</a></p>
    ${head(c.company || 'Client', c.name, '', `<p>${acctChips({ account: a, devices_bad: r.devices.filter((d) => d.status === 'look' || d.status === 'down').length, tickets_open: r.tickets.filter((t) => t.status !== 'solved').length }, own)}</p>
      <div class="actions">${c.phone ? `<a class="btn" href="tel:${esc(c.phone.replace(/[^\d+]/g, ''))}">Call ${esc(c.phone)}</a>` : ''}${c.email ? `<a class="btn ghost" href="mailto:${esc(c.email)}">Email</a>` : ''}</div>`)}
    <section class="panel reveal"><h2>Account</h2><p class="note ${a.paused ? 'bad' : own && a.late_days ? 'warn' : ''}">${state}</p>
      ${own ? `<div class="actions">${a.paused ? `<button class="btn" data-act="o-unpause" data-id="${c.id}">Restore Access</button>` : `<button class="btn ghost" data-act="o-pause" data-id="${c.id}">Pause Account</button>`}</div>
      <form data-do="o-hold" data-client="${c.id}" class="inline">${f('Give more time to pay', sel('days', [['3', '3 more days'], ['7', '1 more week'], ['14', '2 more weeks'], ['30', '30 more days'], ['0', 'Remove the extra time']], '7'))}<button class="btn ghost">Save</button></form>
      <p class="fine">Pausing locks their cameras and website pages. Billing and help stay open, so they can always pay or reach you. Paying turns everything back on by itself.</p>` : '<p class="fine">The owner handles billing and pausing.</p>'}</section>
    ${own ? await signinPanel(c) : ''}
    ${r.reseller ? `<section class="panel reveal" id="managed"><h2>Managed By</h2><p class="note">${esc(r.reseller.name)}${r.reseller.company ? ', ' + esc(r.reseller.company) : ''}, a reseller${r.reseller.on ? '' : ' who is shut off right now'}. This client's tickets go to ${r.reseller.on ? 'the reseller first' : 'you while the reseller is off'}. Bill questions always come to you.</p>${moveForm}</section>` : ''}
    ${own && r.people && r.people.length ? `<section class="panel reveal"><h2>One More Person On This Account</h2>${r.people.map((p) => `<div class="row flat"><span><strong>${esc(p.name)}</strong><small>${esc(p.phone || p.email)} &middot; ${p.has_password ? 'has a password' : 'no password yet'}</small></span><span class="end"><button class="btn small ghost" data-act="o-signin" data-do="invite" data-id="${p.id}">Send a Setup Link</button></span></div>`).join('')}<p class="fine">The client added them. They see what the client sees.</p></section>` : ''}
    <section class="panel reveal"><h2>Cameras and Devices</h2>${devices || '<p class="fine">No devices yet.</p>'}<details class="item add"><summary>${icon('plus')} Add A Device</summary>${deviceForm(c.id, {}, r.vault_consent_at)}</details></section>
    <section class="panel reveal"><h2>Websites</h2>${sites || '<p class="fine">No website yet.</p>'}<details class="item add"><summary>${icon('plus')} Add A Website</summary>${siteForm(c.id)}</details></section>
    ${own ? `<section class="panel reveal"><h2>Invoices</h2>${r.saved_card ? `<p class="note">${icon('card')} Saved card: <strong>${esc(r.saved_card.brand)} ending ${esc(r.saved_card.last4)}</strong>${r.saved_card.exp ? ', expires ' + esc(r.saved_card.exp) : ''}. They agreed on ${date(r.card_consent_at)} to: &ldquo;${esc(r.card_consent_words)}&rdquo;</p>` : r.card_consent_at ? `<p class="fine">No saved card now. Their card consent from ${date(r.card_consent_at)} stays on file.</p>` : ''}${invoices || '<p class="fine">No invoices yet.</p>'}
      <details class="item add"><summary>${icon('plus')} New Invoice</summary><form data-do="o-invoice" data-client="${c.id}"><div class="two">${f('What it is for', inp('title', '', 'placeholder="Service call"'))}${f('Due date', inp('due_date', '', 'type="date"'), 'Empty means the usual rule.')}</div>
        ${[1, 2, 3].map((n) => `<div class="two line">${f('Line ' + n, inp('what' + n, '', n === 1 ? 'required' : ''))}${f('Amount', inp('amount' + n, '', 'inputmode="decimal" placeholder="0.00"' + (n === 1 ? ' required' : '')))}</div>`).join('')}
        <label class="tick"><input type="checkbox" name="send" checked> Send it to the client now</label><div class="actions"><button class="btn">Create Invoice</button></div></form></details></section>
    <section class="panel reveal"><h2>Monthly Plans</h2>${plans || '<p class="fine">No monthly plan. Add one and the hub makes the invoice by itself every month.</p>'}
      <details class="item add"><summary>${icon('plus')} Add A Monthly Plan</summary><form data-do="o-plan" data-client="${c.id}"><div class="two">${f('Plan name', inp('name', '', 'required placeholder="Managed website"'))}${f('Amount each month', inp('amount', '', 'inputmode="decimal" required'))}${f('Bill on day of the month', inp('bill_day', '1', 'inputmode="numeric"'), '1 to 28.')}</div><div class="actions"><button class="btn">Add Plan</button></div></form></details></section>` : ''}
    <section class="panel reveal"><h2>Tickets</h2>${r.tickets.map((t) => trow(t, false)).join('') || '<p class="fine">No tickets.</p>'}
      <details class="item add"><summary>${icon('plus')} Open a Ticket For Them</summary><form data-do="o-ticket-new" data-client="${c.id}"><div class="two">${f('What it is about', sel('about', (S.pub?.about || ['Other']).map((x) => [x, x]), 'Cameras'))}${f('In a few words', inp('subject', '', 'required'))}</div>
        ${f('What is happening', '<textarea name="body" rows="3"></textarea>')}<label class="tick"><input type="checkbox" name="urgent"> Urgent</label><div class="actions"><button class="btn">Open Ticket</button></div></form></details></section>
    <section class="panel reveal"><h2>Details</h2><form data-do="o-client-save" data-id="${c.id}"><div class="two">
      ${f('First name', inp('first_name', c.first_name, 'required'))}${f('Last name', inp('last_name', c.last_name))}${f('Business name', inp('company', c.company))}${f('Town', inp('town', c.town))}${f('Mobile number', inp('phone', c.phone, 'type="tel"'))}${f('Email', inp('email', c.email, 'type="email"'))}</div>
      ${f('Private notes', `<textarea name="notes_private" rows="3">${esc(c.notes_private)}</textarea>`, 'The client never sees these. No camera passwords and no card numbers, ever.')}<div class="actions"><button class="btn">Save Details</button></div></form>
      <p class="fine">In the hub since ${date(c.created_at)}${c.need ? '. Asked about: ' + esc(c.need) : ''}.</p>
      ${!r.reseller && moveForm ? `<details class="item add" id="managed"><summary>${icon('plus')} Move To A Reseller</summary>${moveForm}</details>` : ''}</section>
    ${demoPanel}
    <section class="panel reveal"><h2>History</h2>${r.activity.length ? r.activity.map((x) => `<div class="row flat"><span>${esc(x.text)}</span><small>${dateTime(x.at)}</small></div>`).join('') : '<p class="fine">Nothing yet.</p>'}</section>`, '/office/clients');
}

// ---------- Tickets ----------
async function tickets() {
  const all = query().get('all') === '1';
  const r = await api('/office/tickets' + (all ? '?all=1' : '')); if (!r.ok) return oops(r, '/office/tickets');
  return frame(head('Office', all ? 'Every Ticket.' : 'Open Tickets.', 'Urgent ones first.', `<div class="actions"><a class="btn small ghost" href="${BASE}/office/tickets${all ? '' : '?all=1'}">${all ? 'Only Open Ones' : 'Show Solved Ones Too'}</a></div>`)
    + (r.tickets.length ? `<section class="panel reveal">${r.tickets.map((t) => trow(t)).join('')}</section>` : empty('check', 'No Open Tickets', 'When a client opens one, you get a text and it lands here.')), '/office/tickets');
}
async function ticket(id) {
  const r = await api('/office/tickets/' + id); if (!r.ok) return oops(r, '/office/tickets');
  const t = r.ticket; const c = r.client;
  return frame(`<p class="back reveal"><a href="${BASE}/office/tickets">&larr; All Tickets</a></p>
    ${head(t.number + ' · ' + t.about, t.subject, '', `<p>${tchip(t)}</p><p class="fine">From <a href="${BASE}/office/clients/${c.id}">${esc(c.name)}</a>${c.company ? ', ' + esc(c.company) : ''}${c.phone ? ` &middot; <a href="tel:${esc(c.phone.replace(/[^\d+]/g, ''))}">${esc(c.phone)}</a>` : ''}${t.device ? ' &middot; about ' + esc(t.device.site + ': ' + t.device.label) : ''}${t.website ? ' &middot; about ' + esc(t.website.name) : ''}</p>`.replace('<p>', `<p>${rsChip(r.reseller)}`))}
    <section class="panel reveal">${thread(t.messages, 'piets')}${photoStrip(t.photos)}
      <form data-do="o-reply" data-id="${t.id}">${f('Write to the client', '<textarea name="body" rows="3" placeholder="Type your message"></textarea>')}
        <label class="tick"><input type="checkbox" name="private"> ${r.reseller ? 'Private note. The client and the reseller do not see it, and no message goes out.' : 'Private note. The client does not see it and gets no message.'}</label>
        <div class="two">${f('Set it to', sel('status', [['', 'Leave as it is'], ['working', 'Being worked on'], ['waiting', 'Waiting on client'], ['solved', 'Solved'], ['open', 'New']], ''))}${f('Who is on it', inp('owner_name', t.owner_name, 'placeholder="Field Tech"'))}</div>
        <label class="tick"><input type="checkbox" name="urgent" ${t.urgent ? 'checked' : ''}> Urgent</label>
        <div class="actions"><button class="btn">Send</button><button type="button" class="btn ghost" data-act="o-ticket-archive" data-id="${t.id}">Archive</button></div>
        <p class="fine">The client gets a text or email when you write. Put Away hides the ticket. Nothing is deleted.</p></form></section>
    <p class="fine center reveal">Opened ${dateTime(t.created_at)}${t.closed_at ? ' · solved ' + dateTime(t.closed_at) : ''}</p>`, '/office/tickets');
}

// ---------- Billing (owner) ----------
const ruleLine = (rules) => `Reminders go out ${rules.reminders.length ? 'on day ' + rules.reminders.join(', ') + ' after the due date' : 'never'}. On day ${rules.pauseDay} the account pauses: camera and website pages lock, billing and help stay open. On day ${rules.lockDay} it locks fully: every hub page but Billing and Support, and you get a list of anything you host for them. Equipment they own is never touched. As soon as a payment is in, everything turns back on by itself. A card is right away. A bank transfer takes a few business days.`;
async function billing() {
  const r = await api('/office/billing'); if (!r.ok) return oops(r, '/office/billing');
  const rows = r.rows.map((c) => `<a class="row" href="${BASE}/office/clients/${c.id}"><span><strong>${esc(c.name)}</strong><small>${esc(c.company || c.town)}${c.account.late_days ? ' &middot; ' + plural(c.account.late_days, 'day') + ' late' : ' &middot; not late'}</small></span>
      <span class="end">${c.account.paused ? chip('Paused', 'bad') : c.account.hold ? chip('On hold until ' + date(c.account.hold_until), 'info') : c.account.late_days ? chip('Pauses in ' + plural(c.account.days_left, 'day'), 'warn') : chip('Open', 'info')}<b>${money(c.account.owes_cents)}</b></span></a>`).join('');
  return frame(head('Office', 'Outstanding Balances') + `<section class="panel reveal"><h2>Late Payment Policy</h2><p>${esc(ruleLine(r.rules))}</p>
      <div class="actions"><button class="btn" data-act="o-run">Run Today's Check</button><a class="btn ghost" href="${BASE}/office/settings">Edit Policy</a></div><p class="fine">The check also runs by itself once a day.</p></section>
    ${rows ? `<section class="panel reveal"><h2>Open Balances</h2>${rows}</section>` : empty('check', 'Nobody Owes Anything', 'When an invoice is open or late, it shows up here.')}`, '/office/billing');
}

// ---------- Settings (owner) ----------
async function settings() {
  const r = await api('/office/settings'); if (!r.ok) return oops(r, '/office/settings');
  const rs = await api('/office/resellers'); const resellers = rs.ok ? rs.resellers : [];
  const s = r.settings; const k = r.connected;
  const link = (on, name, yes, no) => `<div class="row flat"><span><strong>${name}</strong><small>${on ? yes : no}</small></span><span class="end">${chip(on ? 'Connected' : 'Not connected yet', on ? 'good' : 'warn')}</span></div>`;
  return frame(head('Office', 'Settings') + `
    ${k.practice ? '<p class="note reveal">Practice mode is on. The hub uses example data and nothing is really sent or charged.</p>' : ''}
    <section class="panel reveal"><h2>Connections</h2>
      ${link(k.square, 'Square (bills paid in the hub)', 'Clients pay in Square\'s own secure box. The money goes to your Square account.', 'Square is not set up in the hub yet. Invoices still work, and you can record checks and cash.')}
      ${link(k.square_notices, 'Square notices', 'Square tells the hub when a bank transfer goes through.', 'Bank transfers cannot be marked paid by themselves until this is set.')}
      ${link(k.codes, 'Sign-in codes by text and call', 'Twilio Verify sends and checks the codes.', 'No codes by text or call yet. Email codes still work if email is connected.')}
      ${link(k.texts, 'Text notices', 'Bill reminders and alerts can go out by text.', 'Notices go out by email. Texting notices needs a registered Twilio number.')}
      ${link(k.email, 'Email', 'Sign-in codes and alerts can go out by email.', 'No emails go out yet.')}</section>
    <form data-do="o-settings" class="panel reveal"><h2>Late Payments</h2><div class="two">
      ${f('Send reminders on these days late', inp('remind_days', s.remind_days, 'placeholder="3,7,12"'), 'Numbers with commas.')}${f('Pause the account on day', inp('pause_day', s.pause_day, 'inputmode="numeric"'), 'Camera, website and demo pages lock. Billing and Support stay open.')}${f('Lock the account fully on day', inp('lock_day', s.lock_day, 'inputmode="numeric"'), 'Every hub page but Billing and Support. Never equipment they own. Must be after the pause day.')}
      ${f('Days to pay a new invoice', inp('due_days', s.due_days, 'inputmode="numeric"'), '0 means due on receipt.')}</div>
      <label class="tick"><input type="checkbox" name="signup_open" ${s.signup_open === '1' ? 'checked' : ''}> Let new people create their own account from the sign-in page</label>
      <h2>Refer a Friend</h2><div class="two">${f('The thank-you for a referral', inp('referral_reward', s.referral_reward, 'placeholder="a $50 credit on your next bill"'), 'Clients see this on their Refer a Friend page. Empty shows: a credit on your next bill.')}</div>
      <h2>Sign-In</h2><div class="two">${f('Remember a device for this many days', inp('remember_days', s.remember_days, 'inputmode="numeric"'), 'When a client ticks Remember This Device, that phone or computer skips the code for this long. Your own office sign-in asks for a code every time.')}</div>
      <h2>Pilot</h2><label class="tick"><input type="checkbox" name="pilot_on" ${s.pilot_on === '1' ? 'checked' : ''}> Pilot is on: only the people below get texts, emails and sign-in codes, and sign-up stays closed</label>
      ${f('Pilot people', `<textarea name="pilot_people" rows="2" placeholder="Mobile numbers or emails, with commas">${esc(s.pilot_people)}</textarea>`, 'Your own client account first (use a different email than your office sign-in). Your team always gets messages. Everything else waits in the outbox, marked held.')}
      <h2>Paying in the Hub</h2><label class="tick"><input type="checkbox" name="square_pay" ${s.square_pay === '1' ? 'checked' : ''}> Let clients pay bills and save a card in the hub, through Square</label>
      <p class="note warn">Leave this off until you paid one of your own test bills through Square and it showed up in your Square account. No real client is charged until you say so.</p>
      <h2>Wi-Fi Changes From the Hub</h2><label class="tick"><input type="checkbox" name="network_live" ${s.network_live === '1' ? 'checked' : ''}> Let allowed clients change their Wi-Fi from the hub (Omada and UniFi only)</label>
      <p class="note warn">Leave this off until you have changed the Wi-Fi on one of your own Omada or UniFi sites from the hub and it worked. NOT CONFIRMED on real gear yet.</p>
      <h2>Dual Pricing</h2><p class="fine">One bill, three prices. Every bill lists the card price next to the cash price, in dollars, before anyone pays. Cash, check, wire, Zelle, Venmo and Cash App get the cash discount price.</p><div class="two">
      ${f('Card price: percent above the cash price', inp('card_fee_percent', s.card_fee_percent, 'inputmode="decimal"'), 'Your rule: 4. The same for any debit or credit card.')}${f('Bank transfer (ACH) price: percent above the cash price', inp('ach_fee_percent', s.ach_fee_percent, 'inputmode="decimal"'), 'Your rule: 2.')}</div>
      <label class="tick"><input type="checkbox" name="ach_open" ${s.ach_open === '1' ? 'checked' : ''}> Offer bank transfer (ACH) on bills</label>
      <div class="note"><p><strong>What keeps this a cash discount, not a card fee.</strong></p><ol class="how"><li>The card price is the regular price. The lower prices are discounts off it.</li><li>Every bill lists the card price next to the cash price, in dollars, before anyone pays. The hub does this.</li><li>Never call it a fee. Never add it at checkout. The hub never does.</li><li>One card price for every card, debit or credit.</li><li>Use the same words on quotes, estimates and paper invoices, and tell your card processor you run dual pricing.</li></ol><p class="fine">Not legal advice.</p></div>
      <h2>Camera Sign-In</h2><div class="two">
      ${f('InVid Tech Paramont app name', inp('invid_app', s.invid_app), 'The app you already use with clients.')}${f('InVid: the maker\'s own portal', inp('invid_cms', s.invid_cms, 'placeholder="https://"'), 'paramontcms.invidtech.com: the Paramont CMS portal (InVid\'s demo page, read Dec 7 2026). Kept on file. The button no longer opens it.')}
      ${f('InVid: QR code sign-in page', inp('invid_web', s.invid_web, 'placeholder="https://"'), 'autonat.com: QR code number, user name, password. You saw it on a real recorder on Oct 8 2026. Kept on file.')}
      ${f('ENS app name', inp('ens_app', s.ens_app), 'Starting value from the app listing, read Dec 6 2026. ENS also lists an app called ENS Vision.')}${f('ENS: the maker\'s own sign-in page', inp('ens_web', s.ens_web, 'placeholder="https://"'), 'ENS\'s own help page (support.enssecurity.com, Web Client) names autonat.com with the 12-digit code under the QR code. Kept on file. The button no longer opens it.')}</div>
      <p class="note warn">Since Jan 2 2027, View My Cameras opens your one Piets Cameras page for every recorder, in a new tab: log in by email, phone or serial number. A recorder with a saved serial number opens with the serial and user name filled in. A camera shows the button as long as its maker has an address above. NOT CHECKED yet: live video, phone login, serial login from the hub, iPhone, Safari. The camera page is on a preview address; it needs its own public address before go live.</p>
      <div class="actions"><button class="btn">Save Settings</button></div></form>
    <section class="panel reveal"><h2>Backup</h2><p>One file with every client, device, bill, payment, ticket and setting. Saved passwords inside it stay scrambled. Keep it somewhere safe, like your own Google Drive.</p>
      <div class="actions"><button class="btn" data-act="o-backup">${icon('lock')} Download a Backup</button></div>
      <p class="fine">Asks for one quick code first, and you get a notice every time. To restore, Piets loads the file into a new, empty hub. The restore is tested every time the hub's tests run.</p></section>
    <section class="panel reveal"><h2>Terms, Privacy and Your Service Agreement</h2><p>Clients see <a href="${BASE}/terms" target="_blank">Terms</a> and <a href="${BASE}/privacy" target="_blank">Privacy</a> from every page. The numbers on them come from these settings.</p>
      <p class="note warn">DRAFT. Have your lawyer read both pages and the line below before the first real client. Not legal advice.</p>
      <h3>The Cutoff Line For Your Service Agreement</h3><p class="cutoff" data-cutoff>Late payment. If a bill is unpaid, Piets sends reminders. On day ${esc((r.rules && r.rules.pauseDay) || s.pause_day)} late, the client's hub pages for cameras, websites and website demos pause. On day ${esc((r.rules && r.rules.lockDay) || s.lock_day)} late, every hub page except Billing and Support locks, and websites or services Piets hosts for the client may be switched off until the bill is paid. Piets never touches, switches off or removes equipment the client owns. Paying the bill turns everything back on.</p>
      <div class="actions"><button type="button" class="btn ghost small" data-act="o-copy-cutoff">Copy the Line</button></div></section>
    <section class="panel reveal"><h2>Team</h2>${r.team.map((t) => `<div class="row flat"><span><strong>${esc((t.first_name + ' ' + t.last_name).trim())}</strong><small>${esc(t.phone || t.email)}</small></span><span class="end">${chip(t.role === 'owner' ? 'Owner' : 'Tech', t.role === 'owner' ? 'good' : 'info')}</span></div>`).join('')}
      <details class="item add"><summary>${icon('plus')} Add A Tech</summary><form data-do="o-team"><div class="two">${f('First name', inp('first_name', '', 'required'))}${f('Last name', inp('last_name'))}${f('Mobile number', inp('phone', '', 'type="tel"'))}${f('Email', inp('email', '', 'type="email"'))}</div>
        <p class="fine">A tech sees clients, devices and tickets. Never money, billing or settings.</p><div class="actions"><button class="btn">Add Tech</button></div></form></details></section>
    <section class="panel reveal" id="resellers"><h2>Resellers</h2><p>A reseller sees only the clients they bring on. Those tickets go to them first, and you still see everything. They never see money, prices or your private notes.</p>
      <p class="fine center">Reseller pay is not set. The hub keeps no pay number.</p>
      ${resellers.map((x) => `<details class="item" data-rs="${x.id}"><summary><span><strong>${esc(x.name)}</strong><small>${x.company ? `<span class="part">${esc(x.company)}</span> &middot; ` : ''}<span class="part${x.phone ? ' nb' : ''}">${esc(x.phone || x.email || '')}</span> &middot; <span class="part">${x.last_signin ? 'last signed in ' + date(x.last_signin) : x.has_password ? 'has not signed in yet' : 'no password yet'}</span></small></span>
          <span class="end">${chip(plural(x.clients, 'client'), 'info')}${chip(x.on ? 'On' : 'Shut Off', x.on ? 'good' : 'bad')}</span></summary>
        <div class="actions"><a class="btn small" href="${BASE}/office/clients?find=${encodeURIComponent('reseller ' + x.name.toLowerCase())}">See Their Clients</a>${x.has_password ? '' : `<button type="button" class="btn small ghost" data-act="o-reseller-invite" data-id="${x.id}">Send a Setup Link</button>`}</div>
        <form data-do="o-reseller-save" data-id="${x.id}"><div class="two">${f('First name', inp('first_name', x.first_name, 'required'))}${f('Last name', inp('last_name', x.last_name))}${f('Business name', inp('company', x.company))}${f('Town', inp('town', x.town))}${f('Mobile number', inp('phone', x.phone, 'type="tel"'))}${f('Email', inp('email', x.email, 'type="email"'))}</div><div class="actions"><button class="btn">Save Details</button></div></form>
        <p class="fine center">${x.on ? 'Shut Off signs them out everywhere at once. Their clients stay in the hub, and those tickets come to you until you turn them back on.' : 'Shut off: they cannot sign in, and their clients\' tickets come to you.'}</p>
        <div class="actions"><button type="button" class="btn small ghost" data-act="o-reseller-onoff" data-id="${x.id}" data-on="${x.on ? '0' : '1'}"${x.on ? ` data-arm="Yes, Shut Off ${esc(x.first_name || x.name)}"` : ''}>${x.on ? 'Shut Off' : 'Turn Back On'}</button></div></details>`).join('') || '<p class="fine">No resellers yet.</p>'}
      <details class="item add"><summary>${icon('plus')} Add A Reseller</summary><form data-do="o-reseller"><div class="two">${f('First name', inp('first_name', '', 'required'))}${f('Last name', inp('last_name'))}${f('Business name', inp('company'))}${f('Town', inp('town'))}${f('Mobile number', inp('phone', '', 'type="tel"'))}${f('Email', inp('email', '', 'type="email"'))}</div>
        <p class="fine">A mobile number or an email is needed: it is how they sign in. They get a setup link and pick their own password. Adding one asks you for a quick code.</p><div class="actions"><button class="btn">Add Reseller</button></div></form></details></section>
    <div class="actions reveal"><a class="btn ghost" href="${BASE}/office/outbox">Sent Messages</a><button class="btn ghost" data-act="signout">Sign Out</button></div>`, '/office/settings');
}
async function outbox() {
  const r = await api('/office/outbox'); if (!r.ok) return oops(r, '/office/settings');
  return frame(`<p class="back reveal"><a href="${BASE}/office/settings">&larr; Settings</a></p>${head('Office', 'Sent Messages', r.practice ? 'Practice mode: these were written down, not really sent.' : 'The newest 60.')}
    <section class="panel reveal">${r.rows.map((m) => `<div class="row flat"><span><strong>${esc(SENT[m.kind] || 'Message')} to ${esc(((m.first_name || '') + ' ' + (m.last_name || '')).trim() || m.dest || 'nobody')}</strong><small>${dateTime(m.created_at)} &middot; ${m.channel === 'sms' ? 'text' : esc(m.channel)} &middot; ${esc(m.body)}</small></span>
      <span class="end">${chip(m.sent ? 'Sent' : r.practice ? 'Practice' : 'Not sent', m.sent ? 'good' : r.practice ? 'info' : 'bad')}</span></div>`).join('') || '<p class="fine">Nothing yet.</p>'}</section>`, '/office/settings');
}
function meScreen() {
  const u = S.me.user;
  return frame(head('Office', u.name) + `<section class="panel reveal center"><p>${esc(u.phone || u.email)}</p><p class="fine">You see clients, devices and tickets. The owner handles money and settings.</p><div class="actions"><button class="btn ghost" data-act="signout">Sign Out</button></div></section>`, '/office/me');
}

export async function screen(p) {
  let m;
  if ((m = /^\/office\/demos\/(\d+)$/.exec(p))) return RV.officeScreen(m[1], frame);
  if (S.me.owner && p === '/office/demo-sites') return RV.sitesScreen(frame);
  if (p === '/office') { const w = await api('/office/demos-waiting'); return today(w.ok ? w.demos : []); }
  if (p === '/office/clients') return clients();
  if (S.me.owner && p === '/office/signin-help') return signinHelp();
  if (S.me.owner && p === '/office/growth') return growth();
  if ((m = /^\/office\/clients\/(\d+)$/.exec(p))) return client(m[1]);
  if (p === '/office/tickets') return tickets();
  if ((m = /^\/office\/tickets\/(\d+)$/.exec(p))) return ticket(m[1]);
  if (p === '/office/me') return meScreen();
  if (S.me.owner && p === '/office/billing') return billing();
  if (S.me.owner && p === '/office/settings') return settings();
  if (S.me.owner && p === '/office/outbox') return outbox();
  return today();
}

// ---------- doing things ----------
const done = async (r, text) => { if (!r.ok) return nope(r); await refresh(); toast(text); rerender(); };
/** The same, and then back to the panel that was just changed (with the same row open), instead of the top of a long page. */
const doneAt = async (r, text, id, row = '') => { if (!r.ok) return nope(r); await refresh(); toast(text); await rerender(); const el = document.getElementById(id); if (!el) return; const open = row && el.querySelector(row); if (open) open.open = true; (open || el).scrollIntoView({ block: 'start' }); };
register({
  async 'o-client-new'(form, d) { const r = await api('/office/clients', d); if (!r.ok) return nope(r); toast('Client added. Their setup link is on its way.'); go('/office/clients/' + r.id); },
  async 'o-client-save'(form, d) { done(await api('/office/clients/' + form.dataset.id, d), 'Saved.'); },
  async 'o-device'(form, d) { const r = await api(form.dataset.id ? '/office/devices/' + form.dataset.id : `/office/clients/${form.dataset.client}/devices`, d); if (r.ok && r.login_error) toast(`Device added. The password was not saved: ${r.login_error}`, 'bad'); else done(r, form.dataset.id ? 'Device saved.' : 'Device added.'); },
  async 'o-website'(form, d) { done(await api(form.dataset.id ? '/office/websites/' + form.dataset.id : `/office/clients/${form.dataset.client}/websites`, d), form.dataset.id ? 'Website saved.' : 'Website added.'); },
  async 'o-invoice'(form, d) { const items = [1, 2, 3].map((n) => ({ what: d['what' + n], amount: d['amount' + n] })).filter((x) => x.what && Number(x.amount) > 0); done(await api(`/office/clients/${form.dataset.client}/invoices`, { title: d.title, due_date: d.due_date, items, send: d.send }), d.send ? 'Invoice sent.' : 'Invoice saved. Not sent yet.'); },
  async 'o-payment'(form, d) { done(await api(`/office/invoices/${form.dataset.id}/payment`, d), 'Payment recorded.'); },
  async 'o-plan'(form, d) { done(await api(`/office/clients/${form.dataset.client}/plans`, d), 'Monthly plan added.'); },
  async 'o-ticket-new'(form, d) { const r = await api(`/office/clients/${form.dataset.client}/tickets`, d); if (!r.ok) return nope(r); await refresh(); toast('Ticket opened.'); go('/office/tickets/' + r.id); },
  async 'o-reply'(form, d) { const b = { body: d.body, private: d.private, urgent: d.urgent, owner_name: d.owner_name }; if (d.status) b.status = d.status; done(await api(`/office/tickets/${form.dataset.id}/reply`, b), d.private ? 'Private note saved.' : 'Sent.'); },
  async 'o-hold'(form, d) { done(await api(`/office/clients/${form.dataset.client}/hold`, d), Number(d.days) ? 'They have more time.' : 'Extra time removed.'); },
  async 'o-settings'(form, d) { done(await api('/office/settings', d), 'Settings saved.'); },
  async 'o-partner'(form, d) { done(await api('/office/partners' + (form.dataset.id ? '/' + form.dataset.id : ''), d), form.dataset.id ? 'Partner saved.' : 'Partner added.'); },
  async 'o-reward'(form, d) { done(await api('/office/referrals/' + form.dataset.id, d), 'Marked as given.'); },
  async 'o-team'(form, d) { done(await api('/office/team', d), 'Tech added. Their setup link is on its way.'); },
  // resellers (Jan 2 2027): adding one, fixing their details and moving a client to one each ask for a quick code first
  async 'o-reseller'(form, d) { const r = await guarded('/office/resellers', d); if (r.cancelled) return; doneAt(r, 'Reseller added. Their setup link is on its way.', 'resellers'); },
  async 'o-reseller-save'(form, d) { const r = await guarded('/office/resellers/' + form.dataset.id, d); if (r.cancelled) return; doneAt(r, 'Saved.', 'resellers', `details[data-rs="${form.dataset.id}"]`); },
  async 'o-move'(form, d) { if (d.reseller_id === '' || d.reseller_id == null) return toast('Pick where to move them first.', 'info'); const to = Number(d.reseller_id) || 0; const r = await guarded(`/office/clients/${form.dataset.id}/reseller`, { reseller_id: to }); if (r.cancelled) return;
    doneAt(r, `${form.dataset.name || 'Client'} moved ${to ? 'to ' + (r.to || 'the reseller') : 'back to Piets'}.${to ? (r.told ? ' They were told.' : ' They are shut off, so they were not told.') : ''}${r.from ? ` ${r.from} was told too.` : ''}`, 'managed'); }
}, {
  async 'o-reseller-onoff'(el) { const on = el.dataset.on === '1'; if (!on && !armed(el)) return; // shutting someone off takes a second tap; it needs no code, so it is quick when it matters
    el.disabled = true; const r = await guarded('/office/resellers/' + el.dataset.id, { on }); el.disabled = false; if (r.cancelled) return; doneAt(r, on ? 'Back on. They can sign in again.' : 'Shut off. They are signed out everywhere.', 'resellers', `details[data-rs="${el.dataset.id}"]`); },
  async 'o-reseller-invite'(el) { el.disabled = true; const r = await api(`/office/resellers/${el.dataset.id}/invite`, {}); el.disabled = false; if (!r.ok) return nope(r); toast('Setup link sent.'); rerender(); },
  async 'o-backup'(el) { // one more code, then the file downloads on this computer
    el.disabled = true; const r = await guarded('/office/backup'); el.disabled = false; if (r.cancelled) return; if (!r.ok) return nope(r);
    const url = URL.createObjectURL(new Blob([JSON.stringify(r.backup)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `piets-hub-backup-${r.backup.made_at.slice(0, 10)}.json`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    toast(`Backup downloaded: ${r.backup.rows} rows.`);
  },
  async 'o-copy-cutoff'() { try { await navigator.clipboard.writeText(document.querySelector('[data-cutoff]').textContent.trim()); toast('Copied.'); } catch { toast('Press and hold the line to copy it.', 'info'); } },
  async 'o-signin'(el) {
    el.disabled = true; const r = await api(`/office/clients/${el.dataset.id}/signin`, { do: el.dataset.do }); el.disabled = false; if (!r.ok) return nope(r);
    if (el.dataset.do === 'link') { try { await navigator.clipboard.writeText(r.link); toast('Setup link copied. Paste it in a text to them.'); } catch { toast('Copy this setup link and text it to them: ' + r.link, 'info'); } return rerender(); }
    toast({ unlock: 'Unlocked. They can sign in now.', invite: 'Setup link sent.', forget: 'Their devices are forgotten and signed out.' }[el.dataset.do]); rerender();
  },
  async 'o-reveal'(el) {
    el.disabled = true; const r = await guarded(`/office/devices/${el.dataset.id}/reveal`); el.disabled = false; if (r.cancelled) return; if (!r.ok) return nope(r);
    const spot = document.querySelector(`[data-opw="${el.dataset.id}"]`); if (spot) { spot.textContent = r.password; setTimeout(() => { spot.textContent = ''; }, 60000); }
  },
  async 'o-wifi'(el) {
    el.disabled = true; const r = await guarded(`/office/devices/${el.dataset.id}/wifi`); el.disabled = false; if (r.cancelled) return; if (!r.ok) return nope(r);
    const spot = document.querySelector(`[data-owifi="${el.dataset.id}"]`); if (spot) { spot.textContent = `${r.ssid}: ${r.password}${r.guest_ssid ? ` · ${r.guest_ssid}: ${r.guest_password || '(none)'}` : ''}`; setTimeout(() => { spot.textContent = ''; }, 60000); }
  },
  async 'o-ask-done'(el) { done(await api('/office/asks/' + el.dataset.id, { status: 'done' }), 'Done. Kept on file.'); },
  async 'o-partner-archive'(el) { done(await api('/office/partners/' + el.dataset.id, { archive: true }), 'Put away. Nothing is deleted.'); },
  async 'o-pause'(el) { done(await api(`/office/clients/${el.dataset.id}/pause`, { reason: 'non-payment' }), 'Account paused. They were told.'); },
  async 'o-unpause'(el) { done(await api(`/office/clients/${el.dataset.id}/unpause`, {}), 'Account is back on.'); },
  async 'o-send'(el) { done(await api(`/office/invoices/${el.dataset.id}/send`, {}), 'Invoice sent.'); },
  async 'o-void'(el) { done(await api(`/office/invoices/${el.dataset.id}/void`, {}), 'Invoice cancelled. It is kept on file.'); },
  async 'o-plan-toggle'(el) { done(await api('/office/plans/' + el.dataset.id, { active: !!el.dataset.active }), 'Plan updated.'); },
  async 'o-archive'(el) { done(await api(`/office/${el.dataset.table}/${el.dataset.id}/archive`, {}), 'Put away. Nothing is deleted.'); },
  async 'o-ticket-archive'(el) { const r = await api(`/office/tickets/${el.dataset.id}/archive`, {}); if (!r.ok) return nope(r); await refresh(); toast('Put away. Nothing is deleted.'); go('/office/tickets'); },
  async 'o-run'(el) { el.disabled = true; const r = await api('/office/billing/run', {}); el.disabled = false; if (!r.ok) return nope(r); await refresh(); toast(`Check done: ${plural(r.reminded, 'reminder')}, ${r.paused} paused, ${r.restored} back on, ${plural(r.invoices_made, 'monthly invoice')} made.`); rerender(); }
});
let sqTimer;
document.addEventListener('input', (e) => {
  if (!e.target.matches('[data-sq]')) return;
  clearTimeout(sqTimer); const q = e.target.value.trim(); const list = document.querySelector('[data-sq-list]');
  sqTimer = setTimeout(async () => {
    if (q.length < 2) { list.innerHTML = ''; return; }
    const r = await api('/office/square/customers?q=' + encodeURIComponent(q));
    if (!r.ok) { list.innerHTML = `<p class="fine">${esc(r.error || 'Square did not answer.')}</p>`; return; }
    list.innerHTML = r.customers.length ? r.customers.map((x, i) => `<button type="button" class="row sq" data-sq-pick='${esc(JSON.stringify(x))}'><span><strong>${esc((x.first_name + ' ' + x.last_name).trim() || x.company)}</strong><small>${esc([x.company, x.phone, x.email].filter(Boolean).join(' · '))}</small></span><span class="end">${x.in_hub ? chip('Already in the hub', 'warn') : chip('Pick', 'info')}</span></button>`).join('') : '<p class="fine">Nobody in Square matches that.</p>';
  }, 250);
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-sq-pick]'); if (!b) return;
  const x = JSON.parse(b.dataset.sqPick); const f = document.querySelector('form[data-do="o-client-new"]'); if (!f) return;
  for (const k of ['first_name', 'last_name', 'company', 'phone', 'email', 'square_id']) if (f[k]) f[k].value = x[k] || '';
  document.querySelector('[data-sq-list]').innerHTML = ''; toast(x.in_hub ? 'Filled in. This person may already be in the hub.' : 'Filled in from Square. Check it, then Add Client.', x.in_hub ? 'info' : 'ok');
});
document.addEventListener('input', (e) => {
  if (!e.target.matches('[data-filter]')) return;
  const q = e.target.value.trim().toLowerCase(); let shown = 0;
  document.querySelectorAll('[data-find]').forEach((el) => { el.hidden = !!q && !el.dataset.find.includes(q); if (!el.hidden) shown++; });
  const none = document.querySelector('[data-none]'); if (none) none.hidden = shown > 0;
});
