// Piets Client Hub - the app (fresh build, Dec 2026). Client screens live here; the office loads its own file only for staff.
import { esc, money, date, dateTime, plural, api, go, here, query, toast, nope, hush, icon, chip, empty, formData, BASE, LOGO, TEL, PREVIEW, errBox, pwBox, waysButtons, guarded, stuck, toolsPanel } from './ui.js';
import { qrSvg, wifiText } from './qr.js';

const app = document.getElementById('app');
export const S = { pub: null, me: null, signin: { id: PREVIEW ? '631-555-0100' : '', step: 'login' } };

const DEMO_HOME = { client: '/', office: '/office', reseller: '/reseller' }; // preview only: where each example sign-in lands
export async function refresh() { const r = await api('/me'); S.me = r.ok ? r : null; return S.me; }
export function mount(html) { app.innerHTML = html; window.scrollTo(0, 0); const f = app.querySelector('[autofocus]'); if (f) f.focus({ preventScroll: true }); const spot = !PREVIEW && location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null; if (spot) spot.scrollIntoView({ block: 'start' }); }

// ---------- the frame every signed-in screen sits in ----------
const CLIENT_TABS = [['/', 'Home', 'home'], ['/cameras', 'Cameras', 'camera'], ['/website', 'Website', 'globe'], ['/billing', 'Billing', 'card'], ['/help', 'Support', 'help']];
export function shell(inner, active, tabs = CLIENT_TABS, tag = 'CLIENT HUB', quiet = false) {
  const me = S.me; const initials = (me.user.first_name?.[0] || '') + (me.user.last_name?.[0] || '');
  const on = (href) => (href === active ? ' class="on" aria-current="page"' : '');
  // a client sees only what they bought: no Cameras tab without devices, no Website tab without a website; More From Piets is always there
  if (me.review_demo) tabs = [];
  else if (tabs === CLIENT_TABS && me.has) tabs = [...CLIENT_TABS.filter(([h]) => (h === '/cameras' ? me.has.devices > 0 : h === '/website' ? me.has.websites > 0 : true)).map((t) => (t[0] === '/cameras' && !me.has.cameras ? ['/cameras', 'Devices', 'network'] : t)), ['/more', 'More', 'plus']];
  const links = tabs.map(([href, label, ic]) => `<a href="${BASE}${href === '/' ? '' : href}"${on(href)}>${icon(ic)}<span>${label}</span>${label === 'Support' && me.tickets_open && !me.office ? `<b class="count">${me.tickets_open}</b>` : ''}${label === 'Tickets' && me.tickets_open ? `<b class="count">${me.tickets_open}</b>` : ''}</a>`).join('');
  const a = me.account;
  const banner = !a || quiet ? '' : a.locked
    ? `<div class="banner bad reveal" role="alert"><div><strong>Your account is locked.</strong> Billing and Support stay open. Pay what is due and everything turns back on as soon as your payment is in.</div><a class="btn" href="${BASE}/billing">Pay Now</a></div>`
    : a.paused
    ? `<div class="banner bad reveal" role="alert"><div><strong>Your account is paused.</strong> Pay what is due and everything turns back on as soon as your payment is in.${a.days_to_lock !== null && !a.hold ? ` It locks in ${plural(a.days_to_lock, 'day')} if it stays unpaid.` : ''}</div><a class="btn" href="${BASE}/billing">Pay Now</a></div>`
    : a.late_days > 0 ? `<div class="banner reveal" role="status"><div><strong>A payment is ${plural(a.late_days, 'day')} late.</strong> ${a.hold ? 'Thanks for staying in touch. Please pay when you can.' : `Your account pauses in ${plural(a.days_left, 'day')} if it stays unpaid.`}</div><a class="btn" href="${BASE}/billing">Pay Now</a></div>` : '';
  return `${strip()}<header class="top"><div class="in">
      <a class="brand" href="${BASE}${me.office ? '/office' : me.reseller ? '/reseller' : '/'}" aria-label="Piets hub home"><img src="${LOGO}" alt=""><span>PIETS<small>${tag}</small></span></a>
      <span class="grow"></span>
      <a class="tel" href="tel:${TEL}"><span>24/7 </span>631-871-5957</a>
      ${me.review_demo ? `<button class="btn small ghost" data-act="signout">Done</button>` : `<a class="me" href="${BASE}${me.owner ? '/office/settings' : me.office ? '/office/me' : me.reseller ? '/reseller/me' : '/account'}" aria-label="${me.owner ? 'Settings' : 'My account'}">${esc(initials.toUpperCase() || 'ME')}</a>`}
    </div></header>
    ${links ? `<nav class="tabs" aria-label="Hub sections"><div class="in">${links}</div></nav>` : ''}
    <main id="view">${banner}${inner}</main>
    ${closing()}`;
}
/** Slim label in the page flow (never over content): practice mode on the real hub, example data in the preview. */
export function strip() {
  if (PREVIEW) {
    const P = window.HUB_PREVIEW; const who = P.who();
    return `<div class="strip"><span><b>Preview.</b> Example data. Nothing here is real.</span><label>See it as <select data-act-change="as">${P.list.map(([k, n]) => `<option value="${k}" ${k === who ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label></div>`;
  }
  if (S.pub?.demo) return `<div class="strip demo"><span><b>Demo login, preview only.</b> Example data. Nothing is real, sent or charged.</span></div>`;
  return (S.me?.practice || S.pub?.practice) ? '<div class="strip"><span><b>Practice mode.</b> Example data. Nothing is really sent or charged.</span></div>' : '';
}
export const closing = () => `<footer class="closing">
    <img src="${LOGO}" alt=""><h2>Questions? <span>We're Here 24/7.</span></h2>
    <a class="bigtel" href="tel:${TEL}">631-871-5957</a>
    <div class="actions"><a class="btn" href="tel:${TEL}">Call Us</a><a class="btn ghost" href="sms:${TEL}">Text Us</a><a class="btn ghost" href="mailto:pietstechsolutions@gmail.com">Email Us</a></div>
    <p>Piets Technology Solutions &middot; <a href="https://pietstechsolutions.com">pietstechsolutions.com</a></p>
    <p class="legal"><a href="${BASE}/terms">Terms</a> &middot; <a href="${BASE}/privacy">Privacy</a></p>
    <small>Some content in this hub was drafted with AI assistance. Spot a mistake or have a suggestion? Tell us at pietstechsolutions@gmail.com and we'll fix it.</small>
    <div class="wordmark" aria-hidden="true">PIETS</div>
  </footer>`;
const head = (kicker, title, sub = '', action = '') => `<div class="head reveal"><span class="kicker">${esc(kicker)}</span><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}${action}</div>`;

/** The late-bill steps, worded once and shown on both the Billing page and the Terms page (job 9 review: they must match). */
export const lateSteps = (pauseDay, lockDay, reminders = []) => `<ol class="how"><li>We send friendly reminders${reminders.length ? ` on day ${reminders.join(', ')}` : ''}.</li>
  <li>On day ${pauseDay} late, your camera, website and demo pages in the hub pause.</li><li>On day ${lockDay} late, every hub page except Billing and Support locks, and websites or services Piets hosts for you may be switched off until the bill is paid.</li>
  <li>Piets never touches, switches off or removes equipment you own.</li><li>Paying turns everything back on: a card right away, a bank transfer when your bank confirms it.</li></ol>`;
const nbPhone = (h) => h.replaceAll('631-871-5957', '<span class="nb">631-871-5957</span>').replace(/(<a [^>]*>)<span class="nb">631-871-5957<\/span>/g, '$1631-871-5957');
// ---------- job 9: Terms and Privacy, in plain words. The numbers come from Settings, so the page always matches the rules the hub runs. ----------
// Written for the owner's lawyer to read before the first real client (not legal advice).
function legalPage(which) { return nbPhone(legalBody(which)); }
function legalBody(which) {
  const t = S.pub?.terms || { pause_day: 14, lock_day: 30, card_pct: 4, ach_pct: 2, ach_open: false, consent: '' };
  const sec = (h, body) => `<section class="panel reveal legal-body"><h2>${h}</h2>${body}</section>`;
  const updated = '<p class="fine center reveal">Updated January 2, 2027. Questions? Call or text <a href="tel:' + TEL + '">631-871-5957</a>.</p>';
  if (which === 'privacy') return head('Privacy', 'How We Keep Your Information', 'Piets Technology Solutions Inc runs this client hub. This page says what we keep, why, and who helps us run it.')
    + sec('What We Keep', `<ul class="how dots"><li>Your name, business name, town, mobile number and email.</li><li>The systems we installed or run for you: cameras, Wi-Fi, door access, websites, and their status.</li>
      <li>Device logins and Wi-Fi passwords, only if you say yes on your Account page. They are scrambled, they show only after a quick code, and every look is logged.</li>
      <li>Your bills and payments. A saved card is kept by Square, not by us. We keep only its brand, last 4 digits and expiry date, and your yes to save it.</li>
      <li>Your tickets, messages and photos you send us.</li><li>Sign-in records: when and on which device you signed in, and the devices you asked us to remember.</li></ul>`)
    + sec('Why We Keep It', '<p>To run your systems, answer your tickets, send your bills and keep your account safe. We do not sell your information. We do not use it for ads.</p>')
    + sec('Who Can See Your Account', `<ul class="how dots"><li>You, and the one more person you add yourself.</li><li>The Piets office and our technicians, to run your systems and answer you.</li>
      <li>If an installer who works with Piets (a reseller) set up your systems, they see your devices, saved device logins, Wi-Fi, demo websites and tickets. Never your bills, your card or what you pay. Only whether your account is paid or late.</li></ul>`)
    + sec('Who Helps Us Run The Hub', `<ul class="how dots"><li><strong>Square</strong> takes card and bank payments and keeps saved cards.</li><li><strong>Twilio</strong> sends and checks sign-in codes by text and call.</li>
      <li><strong>Google (Gmail)</strong> sends emails from our business account.</li>
      <li><strong>Your camera maker</strong> runs the viewer behind your Piets Cameras page, on its own server. Your camera password goes to that server when you log in there.</li><li><strong>Turso</strong> hosts the hub's database. <strong>Vercel</strong> hosts the website and the hub.</li></ul><p class="fine">Each gets only what it needs to do its part.</p>`)
    + sec('How We Protect It', '<ul class="how dots"><li>Your password is stored scrambled. Nobody at Piets can see it.</li><li>A new phone or computer needs a 6-digit code. Risky steps ask for one more code.</li><li>Each client sees only their own account.</li><li>If your information is ever exposed, we tell you, the way New York law requires.</li></ul>')
    + sec('Your Choices', '<ul class="how dots"><li>Ask us for a copy of what we keep about you.</li><li>Remove a saved card in Billing, or ask us to remove saved device logins, any time.</li><li>Ask us to close your hub account. We keep bills and payment records as long as tax law requires.</li></ul>') + updated;
  return head('Terms', 'Client Hub Terms', 'The short version of how the hub, your bills and your account work. Your service agreement with Piets comes first if anything here is different.')
    + sec('Your Account', '<ul class="how dots"><li>Keep your password to yourself. Piets will never call or text to ask for it or for a code.</li><li>You can add one more person, like a manager or a spouse. You are responsible for what they do in the hub.</li><li>Tell us right away if something looks wrong: 631-871-5957.</li></ul>')
    + sec('Prices And Paying', `<ul class="how dots"><li>Every bill shows each way to pay with its full price before you pay. The card price is the regular price, the same for any debit or credit card.</li>
      <li>Cash, check, wire and Zelle get the cash discount price.${t.ach_open ? ` A bank transfer (ACH) gets the bank transfer price.` : ''} Nothing is added at checkout.</li>
      <li>Saving a card is your choice. Before a card is saved you agree to these words: <em>${esc(t.consent)}</em></li></ul>`)
    + sec('Late Bills', `${lateSteps(t.pause_day, t.lock_day, t.reminders || [])}<p class="fine">Tight month? Tell us before it is late and we work it out.</p>`)
    + sec('Your Systems', '<ul class="how dots"><li>Tickets are for what Piets installed or runs. For anything else, ask us and we reach out.</li><li>Wi-Fi changes from the hub drop everyone off the Wi-Fi for a moment. Some devices need to be set up again after a name or password change.</li><li>View My Cameras opens your Piets Cameras page. The sign-in there and the live video are run by your camera maker\'s own server.</li><li>Demo websites are open for review for a set time. Nothing changes on your site until Piets approves it.</li></ul>')
    + sec('Messages', '<p>By signing up you agree that we may text or email your sign-in codes and account notices. Message and data rates may apply. Do not want texts? Untick it on your Account page, or tell us, and pick email when a code is sent.</p>') + updated;
}

// ---------- signed out ----------
function signedOut(inner, wide = false) {
  return `${strip()}<header class="top"><div class="in"><a class="brand" href="${BASE}/" aria-label="Piets hub home"><img src="${LOGO}" alt=""><span>PIETS<small>CLIENT HUB</small></span></a><span class="grow"></span><a class="tel" href="tel:${TEL}"><span>24/7 </span>631-871-5957</a></div></header><main id="view" class="${wide ? 'legal' : 'narrow'}">${inner}</main>${closing()}`;
}
/** What is inside the hub, as four small moving tiles: the first screen shows it instead of only saying it. */
const inside = () => `<div class="inside" aria-hidden="true">${[['camera', 'Cameras'], ['globe', 'Website'], ['card', 'Billing'], ['help', 'Support']].map(([ic, t], i) => `<span style="--i:${i}">${icon(ic)}<b>${t}</b></span>`).join('')}</div>`;
/** Sign-in, the bank way. Step "login": number or email plus password. Step "code": first time on this device, one code, their pick of
 * text, call or email, and Remember This Device. Step "reset": first time or forgot password. Step "newpw": the code and a new password. */
const practiceHint = () => (PREVIEW ? '<p class="fine center">Preview: any password of 8 or more characters works, and the code shows on screen.</p>' : S.pub?.practice ? `<p class="fine center">Practice mode: every example person's password is <strong>${esc(S.pub.practice_password || '')}</strong>.</p>` : '');
const codeBox = (s) => `${s.practice_code ? `<p class="practice-code">${PREVIEW ? 'Preview' : 'Practice mode'}: your code is <strong>${esc(s.practice_code)}</strong></p>` : ''}
  <label for="code">6-Digit Code</label><input id="code" name="code" class="code" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="one-time-code" required autofocus>`;
const rememberBox = () => `<label class="tick"><input type="checkbox" name="remember"> Remember This Device for ${esc(String(S.pub?.remember_days || 90))} days. Skip the code next time. Leave this off on a shared computer.</label>`;
function signInScreen(error = '') {
  const s = S.signin; let form;
  if (s.step === 'code') {
    form = !s.sent_to
      ? `<div class="panel reveal"><h2>Confirm It Is You</h2><p>${s.office ? 'The office sign-in asks for a code every time.' : s.every ? 'A reseller sign-in asks for a code every time.' : 'First time on this phone or computer. We send one code to make sure it is you.'} Where should it go?</p>${waysButtons(s.ways || [])}${errBox(error)}
          <p class="hint center"><a href="#" data-act="restart">Back</a></p></div>`
      : `<form data-do="code" class="panel reveal"><h2>Enter Your Code</h2><p class="center">We sent it to <strong>${esc(s.sent_to)}</strong>. It works for 10 minutes.</p>${codeBox(s)}
          ${s.office || s.every ? '' : rememberBox()}${errBox(error)}<button class="btn wide">Sign In</button>
          <p class="hint center">No code? <a href="#" data-act="other-way">Send it another way</a>.</p></form>`;
  } else if (s.step === 'reset') {
    form = `<form data-do="reset" class="panel reveal" autocomplete="on"><h2>First Time or Forgot Password</h2><p class="center">Type the mobile number or email you gave Piets. We send a code, then you pick a password.</p>
        <label for="identifier">Mobile Number or Email</label><input id="identifier" name="identifier" type="text" inputmode="email" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="631-555-0100 or you@example.com" value="${esc(s.id)}" required autofocus>
        <span class="label">Send My Code By</span><div class="pick">${[['sms', 'Text'], ['call', 'Call'], ['email', 'Email']].map(([v, n], i) => `<label><input type="radio" name="channel" value="${v}" ${i === 0 ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>
        ${errBox(error)}<button class="btn wide">Send My Code</button><p class="hint center"><a href="#" data-act="restart">Back to Sign In</a></p></form>`;
  } else if (s.step === 'newpw') {
    form = `<form data-do="newpw" class="panel reveal"><h2>${s.welcome ? `Hi ${esc(s.welcome)}. Pick Your Password.` : 'Pick a New Password'}</h2><p class="center">${s.sent_to ? `We sent a code to <strong>${esc(s.sent_to)}</strong>.` : 'If that account exists, a code is on its way.'}</p>
        <input type="text" name="username" autocomplete="username" value="${esc(s.id)}" hidden>${codeBox(s)}
        ${pwBox('npw', 'new-password', 'New Password', 'aria-describedby="npw-hint"')}<p class="hint" id="npw-hint">8 or more characters. A few words together is easy to remember, like BlueTruck9am.</p>
        ${rememberBox()}${errBox(error)}<button class="btn wide">Save and Sign In</button>
        <p class="hint center">No code? <a href="#" data-act="${s.welcome ? 'welcome-again' : 'forgot'}">Send it again</a>.</p></form>`;
  } else if (s.step === 'review' && s.code) { // Dec 7 2026: Piets sends the link and a 6-digit code itself
    form = s.open
      ? `<form data-do="review-code" class="panel reveal"><h2>Hi ${esc(s.welcome)}. Your Demo Is Ready.</h2><p class="center">${esc(s.title)}</p>
          <label class="f"><span>Your 6-Digit Code</span><input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]*" maxlength="7" required placeholder="123456" autofocus></label>
          ${errBox(error)}<button class="btn wide">Open My Demo</button><p class="hint center">Piets sent the code with this link. No password needed.</p></form>`
      : `<div class="panel reveal"><h2>Hi ${esc(s.welcome)}.</h2><p>${esc(s.title)} ${s.paused ? 'is paused until the bill on this account is paid. Sign in to your Client Hub to pay, and it opens again.' : 'is not open right now. Call or text us and we open it for you.'}</p>${errBox(error)}<div class="actions">${s.paused ? `<button type="button" class="btn" data-act="to-signin">Sign In to Pay</button>` : ''}<a class="btn ${s.paused ? 'ghost' : ''}" href="tel:+16318715957">Call 631-871-5957</a></div></div>`;
  } else if (s.step === 'review') {
    form = !s.sent_to
      ? `<div class="panel reveal"><h2>Hi ${esc(s.welcome)}. Your Demo Is Ready.</h2><p>${esc(s.title)}. ${s.open ? 'We send one code to open it. No password needed.' : s.paused ? 'It is paused until the bill on this account is paid. Sign in to your Client Hub to pay, and it opens again.' : 'It is not open right now. Call or text us and we open it for you.'}</p>${s.open ? waysButtons(s.ways || [], 'review-send') : s.paused ? `<div class="actions"><button type="button" class="btn" data-act="to-signin">Sign In to Pay</button><a class="btn ghost" href="tel:+16318715957">Call 631-871-5957</a></div>` : ''}${errBox(error)}</div>`
      : `<form data-do="review" class="panel reveal"><h2>Enter Your Code</h2><p class="center">We sent it to <strong>${esc(s.sent_to)}</strong>.</p>${codeBox(s)}${errBox(error)}<button class="btn wide">Open My Demo</button>
          <p class="hint center">No code? <a href="#" data-act="review-again">Send it another way</a>.</p></form>`;
  } else if (s.step === 'welcome') {
    form = `<div class="panel reveal"><h2>Hi ${esc(s.welcome)}. Your Account Is Ready.</h2><p>Two quick steps: we send a code, then you pick your password. About a minute.</p>${waysButtons(s.ways || [], 'welcome-send')}${errBox(error)}</div>`;
  } else {
    form = `<form data-do="login" class="panel reveal" autocomplete="on"><label for="identifier">Mobile Number or Email</label>
        <input id="identifier" name="identifier" type="text" inputmode="email" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="631-555-0100 or you@example.com" value="${esc(s.id)}" required ${s.id ? '' : 'autofocus'}>
        ${pwBox('password', 'current-password', 'Password', s.id ? 'autofocus' : '')}
        ${errBox(error)}<button class="btn wide">Sign In</button>
        <p class="hint center"><a href="#" data-act="forgot">First Time or Forgot Password</a></p>
        <p class="hint center">Clients, resellers and the Piets team all sign in here.</p></form>`;
  }
  return signedOut(`<div class="hero reveal"><span class="pulse">${icon('lock')}</span><h1>Client Login</h1><p>Cameras, website, billing and support in one secure account.</p>${inside()}</div>${form}
    ${s.step === 'login' && S.pub?.signup_open ? `<p class="center reveal">New client? <a href="${BASE}/signup">Create an account</a>. It takes about a minute.</p>` : ''}
    ${s.step === 'login' ? practiceHint() : ''}
    ${PREVIEW && s.step === 'login' ? '<p class="fine center reveal">Preview sign-ins to try: 631-555-0100 (a client), 631-555-0103 (late on a bill), 631-555-0104 (paused), office@example.com (the office). Or pick one under See it as, at the top.</p>' : ''}`);
}
function signUpScreen(error = '', v = {}) {
  const ref = v.ref || query().get('ref') || ''; v = { ...v, ref };
  const needs = (S.pub?.needs || []).map((n) => `<option ${v.need === n ? 'selected' : ''}>${esc(n)}</option>`).join('');
  return signedOut(`<div class="hero reveal"><h1>Create Your Account</h1><p>One account for your cameras, your website, your bills and your support tickets.</p></div>
    <form data-do="signup" class="panel reveal" autocomplete="on">
      <div class="two"><div><label for="first_name">First name</label><input id="first_name" name="first_name" autocomplete="given-name" value="${esc(v.first_name)}" required autofocus></div>
        <div><label for="last_name">Last name</label><input id="last_name" name="last_name" autocomplete="family-name" value="${esc(v.last_name)}"></div>
        <div><label for="phone">Mobile number</label><input id="phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="631-555-0100" value="${esc(v.phone)}"></div>
        <div><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="email" placeholder="you@example.com" value="${esc(v.email)}"></div>
        <div><label for="company">Business name <i>(if any)</i></label><input id="company" name="company" autocomplete="organization" value="${esc(v.company)}"></div>
        <div><label for="town">Town</label><input id="town" name="town" autocomplete="address-level2" value="${esc(v.town)}"></div></div>
      ${pwBox('npw', 'new-password', 'Pick a Password', 'aria-describedby="su-pw"')}<p class="hint" id="su-pw">8 or more characters. A few words together is easy to remember, like BlueTruck9am.</p>
      <label for="need">What do you have with us, or want help with?</label><select id="need" name="need"><option value="">Pick one</option>${needs}</select>
      <label for="note">Anything we should know? <i>(optional)</i></label><textarea id="note" name="note" rows="3">${esc(v.note)}</textarea>
      <div class="trap" aria-hidden="true"><label for="website">Leave this empty</label><input id="website" name="website" tabindex="-1" autocomplete="off"></div><input type="hidden" name="ref" value="${esc(v.ref)}">
      <label class="tick"><input type="checkbox" name="agree" ${v.agree ? 'checked' : ''}> <span>It is OK to text or email me my sign-in codes and account notices, and I agree to the <a href="${BASE}/terms">Terms</a> and <a href="${BASE}/privacy">Privacy</a> page.</span></label>
      ${errBox(error)}<button class="btn wide">Create Account</button>
      <p class="hint center">A mobile number or an email is enough. We send one code to check it is yours. Message and data rates may apply. Reply STOP to stop texts.</p></form>
    <p class="center reveal">Already have an account? <a href="${BASE}">Sign in</a>.</p>`);
}

// ---------- client screens ----------
async function homeScreen() {
  const r = await api('/home'); if (!r.ok) return fail(r);
  const a = r.account; const me = S.me.user;
  const cams = r.devices.filter((d) => d.is_camera).reduce((n, d) => n + (d.kind === 'recorder' ? d.cameras || 1 : 1), 0);
  const trouble = r.devices.filter((d) => d.status === 'look' || d.status === 'down');
  const site = r.websites[0];
  let state = { tone: 'good', ic: 'check', title: 'All Systems Normal', sub: `Welcome back, ${me.first_name}. Here is your account at a glance.`, btn: `<a class="btn ghost" href="${BASE}/help/new">Open a Support Ticket</a>` };
  if (!r.devices.length && !r.websites.length && !a.open_invoices && !r.tickets.length) state = { tone: 'good', ic: 'check', title: 'Welcome to Your Account', sub: `Welcome back, ${me.first_name}. When we set up your cameras, your website or a bill, it shows up right here.`, btn: `<a class="btn" href="${BASE}/help/new">Tell Us What You Need</a>` };
  if (trouble.length) state = { tone: 'warn', ic: 'alert', title: `${trouble.length === 1 ? '1 Item Needs' : trouble.length + ' Items Need'} Attention`, sub: `Welcome back, ${me.first_name}. ${trouble[0].label}: ${trouble[0].status_note || trouble[0].status_name}`, btn: `<a class="btn" href="${BASE}/cameras">View Details</a>` };
  if (a.late_days > 0) state = { tone: 'warn', ic: 'card', title: `A Payment Is ${plural(a.late_days, 'Day')} Late.`, sub: `Welcome back, ${me.first_name}. ${money(a.owes_cents)} is due.`, btn: `<a class="btn" href="${BASE}/billing">Pay Now</a>` };
  if (a.paused) state = { tone: 'bad', ic: 'lock', title: 'Your Account Is Paused', sub: `Welcome back, ${me.first_name}. Pay ${money(a.owes_cents)} and everything turns back on as soon as your payment is in.`, btn: `<a class="btn" href="${BASE}/billing">Pay Now</a>` };
  if (a.locked) return shell(`<section class="status bad reveal"><span class="pulse">${icon('lock')}</span><h1>Your Account Is Locked</h1><p>Welcome back, ${esc(me.first_name)}. Pay ${money(a.owes_cents)} and everything turns back on as soon as your payment is in. Billing and Support stay open.</p>
      <div class="actions"><a class="btn" href="${BASE}/billing">Pay Now</a><a class="btn ghost" href="${BASE}/help">Support</a></div></section>`, '/', CLIENT_TABS, 'CLIENT HUB', true);
  const demoRows = r.demos && r.demos.length ? (await import('./review.js')).homePanel(r.demos) : '';
  const tile = (href, ic, big, label, sub) => `<a class="tile reveal" href="${BASE}${href}"><span class="ico">${icon(ic)}</span><b>${esc(big)}</b><span class="lbl">${label}</span><span class="sub">${esc(sub)}</span></a>`;
  const bills = r.invoices.map((i) => `<a class="row" href="${BASE}/billing/${i.id}"><span><strong>${esc(i.title)}</strong><small>${i.number} &middot; due ${date(i.due_date)}</small></span><span class="end">${i.state === 'late' ? chip(plural(i.late_days, 'day') + ' late', 'bad') : chip('Open', 'info')}<b>${money(i.left_cents)}</b></span></a>`).join('');
  const tix = r.tickets.slice(0, 4).map((t) => `<a class="row" href="${BASE}/help/${t.id}"><span><strong>${esc(t.subject)}</strong><small>${t.number} &middot; ${esc(t.about)} &middot; updated ${date(t.updated_at)}</small></span><span class="end">${chip(t.status_name, t.status === 'waiting' ? 'warn' : 'info')}</span></a>`).join('');
  return shell(`<section class="status ${state.tone} reveal"><span class="pulse">${icon(state.ic)}</span><h1>${state.title}</h1><p>${esc(state.sub)}</p><div class="actions">${state.btn}</div></section>
    ${demoRows}
    <div class="tiles">
      ${!r.devices.length && !a.paused ? '' : tile('/cameras', 'camera', a.paused && r.devices.length ? 'Paused' : r.devices.length ? String(cams || r.devices.length) : 'None', cams ? (cams === 1 ? 'Camera' : 'Cameras') : r.devices.length === 1 ? 'Device' : 'Devices', !r.devices.length ? 'none set up yet' : a.paused ? 'pay to turn back on' : (cams ? plural(r.devices.length, 'device') + ' · ' : '') + (trouble.length ? plural(trouble.length, 'needs', 'need') + ' a look' : 'all working'))}
      ${site ? tile('/website', 'globe', site.status_name, 'Website', site.domain || site.name) : ''}
      ${tile('/billing', 'card', money(a.owes_cents), 'Balance Due', a.open_invoices ? plural(a.open_invoices, 'open invoice') : 'paid in full')}
      ${tile('/help', 'help', String(r.tickets.length), r.tickets.length === 1 ? 'Open Ticket' : 'Open Tickets', r.tickets.length ? 'in progress' : 'open one any time')}
    </div>
    ${bills ? `<section class="panel reveal"><h2>Open Invoices</h2>${bills}</section>` : ''}
    ${tix ? `<section class="panel reveal"><h2>Open Tickets</h2>${tix}<div class="actions"><a class="btn small ghost" href="${BASE}/help/new">New Ticket</a></div></section>` : ''}
    <div class="actions reveal"><a class="btn ghost" href="${BASE}/more">${icon('plus')} More From Piets</a><a class="btn ghost" href="${BASE}/refer">${icon('people')} Refer a Friend</a></div>`, '/', CLIENT_TABS, 'CLIENT HUB', true);
}

/** Piets Cameras: one login page for every recorder (email, phone or serial number). Its own address, so nothing that runs there can reach the hub. */
const CAMERAS = 'https://pts-git-cameras-demo-pts12.vercel.app/';
const camLink = (d) => CAMERAS + (d.login_qr ? '#' + new URLSearchParams({ serial: d.login_qr, user: d.login_user || '' }) : '');
/** The saved login for a device: QR code number and user name in plain view, the password only after one more code. */
const creds = (d) => (!(d.login_qr || d.login_user || d.has_login) ? '' : `<dl class="creds">
    ${d.login_qr ? `<div><dt>${icon('qr')} QR Code Number</dt><dd><span class="mono">${esc(d.login_qr)}</span><button type="button" class="btn small ghost" data-act="copy" data-plain="1" data-value="${esc(d.login_qr)}">Copy</button></dd></div>` : ''}
    ${d.login_user ? `<div><dt>${icon('user')} User Name</dt><dd><span class="mono">${esc(d.login_user)}</span><button type="button" class="btn small ghost" data-act="copy" data-plain="1" data-value="${esc(d.login_user)}">Copy</button></dd></div>` : ''}
    ${d.has_login ? `<div><dt>${icon('key')} Password</dt><dd><span class="mono" data-pw="${d.id}">••••••••</span><button type="button" class="btn small ghost" data-act="reveal" data-id="${d.id}">${icon('eye')} Show</button><button type="button" class="btn small ghost" data-act="copy" hidden>Copy</button></dd></div>` : ''}</dl>`);
/** Wi-Fi (job 4): names in plain view; the passwords and the join codes only after one more code.
 *  Changes from the hub only where the maker has an official way and Piets switched it on for this device. */
const wifiCard = (d, r, stateLine) => `<article class="device wifi reveal ${r.locked ? 'locked' : ''}"><div class="dtop"><span class="ico">${icon('network')}</span><div><h3>${esc(d.label)}</h3>
      <p>${esc([d.brand !== 'Other' ? d.brand : d.maker, d.model].filter(Boolean).join(' · '))}</p>${d.serial_end ? `<p class="mono">Serial &bull;&bull;&bull;&bull; ${esc(d.serial_end)}</p>` : ''}</div></div>
    ${stateLine(d)}${r.locked ? '' : `<dl class="creds">
      <div><dt>${icon('network')} Wi-Fi Name</dt><dd class="mono">${esc(d.wifi_ssid)}</dd></div>
      <div><dt>${icon('key')} Password</dt><dd><span class="mono" data-wpw="${d.id}">••••••••</span></dd></div>
      ${d.guest_ssid ? `<div><dt>${icon('people')} Guest Wi-Fi</dt><dd><span class="mono">${esc(d.guest_ssid)}</span> ${chip(d.guest_on ? 'On' : 'Off', d.guest_on ? 'good' : '')}</dd></div>` : ''}</dl>
    <div class="qrs" data-qrs="${d.id}" hidden></div>
    <div class="actions">${d.has_wifi ? `<button class="btn" data-act="wifi-show" data-id="${d.id}">${icon('qr')} Show Password and Join Code</button>` : ''}
      ${d.can_change ? `<button class="btn ghost" data-act="wifi-change" data-id="${d.id}" data-guest="${d.guest_ssid ? (d.guest_on ? 'on' : 'off') : ''}" data-name="${esc(d.wifi_ssid)}">Change Wi-Fi</button>` : d.portal ? `<a class="btn ghost" href="${esc(d.portal)}" target="_blank" rel="noopener noreferrer">Open the ${esc(d.brand)} App &nearr;</a>` : ''}
      <a class="btn ghost" href="${BASE}/help/new?device=${d.id}">Report a Problem</a></div>
    ${d.can_change ? '<p class="fine">Changes ask for one quick code first, and Piets gets a copy of every change.</p>' : `<p class="fine">Want a new Wi-Fi name or password? <a href="${BASE}/help/new?device=${d.id}">Ask Piets</a> and we change it for you.</p>`}`}</article>`;
/** The full lock: hub pages wait until the bill is paid. Billing and Support never lock. */
const lockedScreen = (title, active) => shell(head(title, 'Locked Until Paid') + empty('lock', 'This Page Is Locked', 'Your account is locked for an unpaid bill. Pay it and this turns back on as soon as your payment is in. Billing and Support stay open. Nothing at your place was touched.', `<a class="btn" href="${BASE}/billing">Pay Now</a><a class="btn ghost" href="${BASE}/help">Support</a>`), active);
async function camerasScreen() {
  const r = await api('/devices'); if (!r.ok) return fail(r);
  if (r.full_lock) return lockedScreen('Cameras and Devices', '/cameras');
  if (!r.devices.length) return shell(head('Cameras and Devices', 'Your Systems') + empty('camera', 'Nothing Here Yet', 'Once we install or take over your cameras, Wi-Fi or door system, it shows up here.', `<a class="btn" href="${BASE}/more">Ask Us About It</a>`), '/cameras');
  const sites = {}; for (const d of r.devices) (sites[d.site] ||= []).push(d);
  const stateLine = (d, tag = 'p') => `<${tag} class="state"><i class="dot ${r.locked ? 'off' : d.status}"></i>${r.locked ? 'Paused' : esc(d.status_name)}${d.status_note && !r.locked ? ` <span>&middot; ${esc(d.status_note)}</span>` : ''}</${tag}>`;
  // a camera system: the big card. One button, then the steps, always open.
  const card = (d) => {
    const count = d.kind === 'recorder' && d.cameras ? Math.min(d.cameras, 32) : 0;
    // one dot per camera: green works, amber needs a look, red is offline, grey only when the account is paused
    const tone = (n) => (r.locked ? 'off' : d.status === 'down' ? 'bad' : d.bad.includes(n) ? 'warn' : 'ok');
    const dots = count && (r.locked || d.status === 'ok' || d.status === 'down' || d.bad.length) ? `<div class="cams" aria-label="${plural(count, 'camera')}${d.bad.length && !r.locked ? ', camera ' + d.bad.join(' and ') + ' needs a look' : ''}">${Array.from({ length: count }, (_, i) => `<i class="${tone(i + 1)}" style="--i:${i}" title="Camera ${i + 1}"></i>`).join('')}</div>` : '';
    const open = r.locked ? '' : d.live ? `<button class="btn" data-act="live" data-url="${esc(d.live_url)}" data-name="${esc(d.label)}">${icon('play')} Watch Live</button>`
      : d.web ? `<a class="btn" href="${esc(camLink(d))}" target="_blank" rel="noopener">${icon('camera')} View My Cameras &nearr;</a>` : '';
    // Jan 2 2027: one Piets Cameras page for every maker. The serial and user name ride after the # (never sent to a server); the password is typed there.
    const how = r.locked || d.live || !(d.app || d.web) ? '' : `<ol class="how">${d.web ? '<li>Tap <strong>View My Cameras</strong>. Your Piets Cameras page opens.</li>' : `<li>Open the <strong>${esc(d.app)}</strong> app on your phone.</li>`}
        <li>${d.web && d.login_qr ? 'Your serial number is already filled in. Type your camera password.' : 'Log in with your email, your phone, or your serial number.'}</li></ol>
      ${!d.login_qr && !d.login_user && !d.has_login ? `<p class="fine">Need your serial number or password? <a href="${BASE}/help/new?device=${d.id}">Ask Piets</a> and we send them.</p>` : ''}`;
    return `<article class="device reveal ${r.locked ? 'locked' : ''}"><div class="dtop"><span class="ico">${icon(d.kind)}</span><div><h3>${esc(d.label)}</h3>
        <p>${esc([d.maker, d.model].filter(Boolean).join(' · '))}${count ? ' · ' + plural(d.cameras, 'camera') : ''}</p>${d.serial_end ? `<p class="mono">Serial &bull;&bull;&bull;&bull; ${esc(d.serial_end)}</p>` : ''}</div></div>
      ${dots}${stateLine(d)}${d.checked_at && !r.locked ? `<p class="fine">Last checked by Piets ${date(d.checked_at)}</p>` : ''}${creds(d)}
      <div class="actions">${open}<a class="btn ${open ? 'ghost' : ''}" href="${BASE}/help/new?device=${d.id}">Report a Problem</a></div>${how}</article>`;
  };
  // everything else at that place: one tidy list
  const line = (d) => `<div class="row flat"><span class="ico">${icon(d.kind)}</span><span><strong>${esc(d.label)}</strong><small>${esc(d.kind_name)}${d.checked_at && !r.locked ? ' &middot; last checked ' + date(d.checked_at) : ''}</small></span>
      <span class="end">${stateLine(d, 'span')}<a class="btn small ghost" href="${BASE}/help/new?device=${d.id}">Report a Problem</a></span></div>`;
  return shell(head('Cameras and Devices', 'Your Systems') + Object.entries(sites).map(([s, list]) => {
    const isWifi = (d) => d.kind === 'network' && d.wifi_ssid;
    // cameras first, then Wi-Fi
    const cams = [...list.filter((d) => d.is_camera), ...list.filter(isWifi)]; const rest = list.filter((d) => !d.is_camera && !isWifi(d));
    return `<h2 class="site reveal">${esc(s)}</h2>${cams.length ? `<div class="devices">${cams.map((d) => (isWifi(d) ? wifiCard(d, r, stateLine) : card(d))).join('')}</div>` : ''}${rest.length ? `<section class="panel reveal also">${rest.map(line).join('')}</section>` : ''}`;
  }).join('') + (r.locked ? '' : `<p class="fine center reveal">${r.devices.some((d) => d.has_login || d.has_wifi) ? 'Saved passwords are scrambled and only show after a quick code. You can ask us to remove them any time.' : 'We only keep device passwords if you say yes in your Account page.'} Want live view right here? <a href="${BASE}/more">Ask us about a Piet Box streamer</a>.</p>`)
    + `<p class="fine center reveal">The status here is from our last check, not a live alarm.</p>`, '/cameras');
}

async function websiteScreen() {
  const r = await api('/websites'); if (!r.ok) return fail(r);
  if (r.full_lock) return lockedScreen('Website', '/website');
  if (!r.websites.length) return shell(head('Website', 'Your Website') + empty('globe', 'No Website With Us Yet', 'Want one? Tell us about your business and we show you a free demo first.', `<a class="btn" href="${BASE}/more">Ask About a Website</a>`), '/website');
  const tone = { live: 'good', building: 'info', paused: 'bad', off: 'warn' };
  return shell(head('Website', 'Your Website') + r.websites.map((w) => `<section class="panel reveal web"><span class="ico big">${icon('globe')}</span><h2>${esc(w.name)}</h2>${w.domain ? `<p class="mono">${esc(w.domain)}</p>` : ''}<p>${chip(w.status_name, tone[w.status] || '')}</p>
      ${w.status === 'building' ? `<p class="note">We are building it. ${w.preview ? 'You can look at the preview any time.' : 'Your preview link will show up here.'}</p>` : ''}
      <dl><div><dt>Plan</dt><dd>${esc(w.plan || 'Set with your quote')}</dd></div><div><dt>Who owns it</dt><dd>${w.owner === 'client' ? 'You do. It is in your name. We manage it for you.' : 'Hosted by Piets for you.'}</dd></div>${w.launched_at ? `<div><dt>Went live</dt><dd>${date(w.launched_at)}</dd></div>` : ''}</dl>
      <div class="actions">${w.url ? `<a class="btn" href="${esc(w.url)}" target="_blank" rel="noopener noreferrer">Open My Website &nearr;</a>` : ''}${w.preview ? `<a class="btn ghost" href="${esc(w.preview)}" target="_blank" rel="noopener noreferrer">View the Preview &nearr;</a>` : ''}<a class="btn ghost" href="${BASE}/help/new?website=${w.id}">Request a Change</a></div></section>`).join('')
    + `<p class="fine center reveal">New words, photos, hours or a new page? Tap Request a Change and tell us in plain words. We do the rest.</p>`, '/website');
}

const INV_TONE = { paid: ['Paid', 'good'], open: ['Open', 'info'], late: ['Late', 'bad'] };
async function billingScreen() {
  const r = await api('/invoices'); if (!r.ok) return fail(r);
  const a = r.account;
  const rows = r.invoices.map((i) => `<a class="row" href="${BASE}/billing/${i.id}"><span><strong>${esc(i.title)}</strong><small>${i.number} &middot; ${i.state === 'paid' ? 'paid' : 'due ' + date(i.due_date)}</small></span>
      <span class="end">${chip(i.state === 'late' ? plural(i.late_days, 'day') + ' late' : INV_TONE[i.state][0], INV_TONE[i.state][1])}<b>${money(i.state === 'paid' ? i.total_cents : i.left_cents)}</b></span></a>`).join('');
  const first = r.invoices.find((i) => i.state === 'late' || i.state === 'open');
  return shell(head('Billing', 'Billing and Payments') + `<section class="status ${a.paused ? 'bad' : a.late_days ? 'warn' : 'good'} reveal slim"><p class="kicker">Balance due</p><h2 class="bignum">${money(a.owes_cents)}</h2>
      <p>${a.paused ? 'Your account is paused. Pay this and everything turns back on as soon as your payment is in.' : a.late_days > 0 ? `${plural(a.late_days, 'day')} late. ${a.hold ? 'Thanks for staying in touch. Please pay when you can.' : `Your account pauses in ${plural(a.days_left, 'day')} if it stays unpaid.`}` : a.owes_cents ? plural(a.open_invoices, 'open invoice') : 'Nothing to pay. Thank you.'}</p>${first ? `<div class="actions"><a class="btn" href="${BASE}/billing/${first.id}">Pay Now</a></div>` : ''}</section>
    <section class="panel reveal"><h2>Invoices</h2>${rows || '<p class="fine">No invoices yet.</p>'}</section>
    ${await cardPanel()}
    <section class="panel reveal"><h2>Late Payment Policy</h2>${lateSteps(r.rules.pauseDay, r.rules.lockDay, r.rules.reminders)}
      <p class="fine">Tight month? <a href="${BASE}/help/new?about=Billing">Tell us</a> before it is late and we work it out.</p></section>`, '/billing', CLIENT_TABS, 'CLIENT HUB', true);
}
/** The saved card (job 6): Square keeps it; the hub shows the brand and last 4. Saving, changing or removing it takes one more code. */
async function cardPanel() {
  const r = await api('/account/card'); if (!r.ok || (!r.saved && !r.open)) return '';
  const has = r.saved;
  return `<section class="panel reveal" id="saved-card"><h2>Saved Card</h2>
    ${has ? `<div class="row flat"><span><strong>${esc(has.brand)} ending ${esc(has.last4)}</strong><small>${has.exp ? 'Expires ' + esc(has.exp) + ' &middot; ' : ''}saved ${date(has.since)}. Kept by Square, not by Piets.</small></span></div>`
      : '<p>No card saved. Save one and paying a bill takes one tap.</p>'}
    ${r.holder && r.open ? `<div class="actions"><button class="btn ${has ? 'ghost' : ''}" data-act="card-save">${has ? 'Change Card' : 'Save a Card'}</button>${has ? '<button class="btn ghost" data-act="card-remove">Remove Card</button>' : ''}</div>
      <p class="fine">Saving or changing a card asks for one quick code first. You type the card into Square's own secure box.</p>` : r.holder ? '' : '<p class="fine">Only the account holder can change the saved card.</p>'}</section>`;
}
/** Square's own secure box (job 6). Card and bank numbers are typed only into Square's frame; the hub gets a one-time token.
 *  In practice mode and the preview, a plain stand-in box sits where Square's box goes, with no fields to type into. */
let squareJs = null;
const loadSquare = (src) => (squareJs ||= new Promise((ok, no) => { const t = document.createElement('script'); t.src = src; t.onload = () => (window.Square ? ok(window.Square) : no(new Error('no Square'))); t.onerror = () => { squareJs = null; no(new Error('Square did not load')); }; document.head.appendChild(t); }));
async function mountBox(box, kind, spot, money2, holder, redirect) {
  if (!box || box.kind === 'practice' || box === 'practice') {
    spot.innerHTML = `<div class="practice-box">${icon('shield')}<p><strong>${kind === 'ach' ? 'Square opens your bank\'s own sign-in here.' : 'Square\'s secure card box goes here.'}</strong><br>${PREVIEW ? 'Preview' : 'Practice mode'}: nothing to type, nothing is charged.</p></div>`;
    return { tokenize: async () => ({ token: 'practice-token-' + kind }), destroy() {} };
  }
  const Sq = await loadSquare(box.sdk); const payments = Sq.payments(box.app_id, box.location_id);
  if (kind === 'ach') {
    const ach = await payments.ach({ redirectURI: redirect, transactionId: 'hub' + Date.now() });
    return { tokenize: async () => { const t = await ach.tokenize({ accountHolderName: holder(), intent: 'CHARGE', amount: money2, currency: 'USD' }); if (t.status !== 'OK') throw new Error('bank'); return { token: t.token }; }, destroy() { try { ach.destroy(); } catch { /* gone */ } } };
  }
  const card = await payments.card(); await card.attach(spot);
  return {
    tokenize: async (intent) => {
      const t = await card.tokenize(); if (t.status !== 'OK') throw new Error((t.errors || [])[0]?.message || 'card');
      let verification; // the bank's own check (3-D Secure) when it asks for one
      try { const v = await payments.verifyBuyer(t.token, { amount: money2, currencyCode: 'USD', intent, customerInitiated: true, sellerKeyedIn: false, billingContact: { givenName: holder() } }); verification = v && v.token; } catch { /* not asked */ }
      return { token: t.token, verification };
    },
    destroy() { try { card.destroy(); } catch { /* gone */ } }
  };
}
function paySheet({ title, sub, total, kind, box, saved, consent, canSave, holder, redirect, saveOnly }) {
  return new Promise((done) => {
    const el = document.createElement('div'); el.className = 'sheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', title);
    const dollars = (total / 100).toFixed(2);
    el.innerHTML = `<div class="sheet-card panel paybox"><button type="button" class="x-close" data-cancel aria-label="Close">&times;</button><span class="pulse">${icon(kind === 'ach' ? 'lock' : 'card')}</span><h2>${esc(title)}</h2>${sub ? `<p class="fine">${sub}</p>` : ''}
      ${saved && !saveOnly ? `<button type="button" class="btn wide" data-saved>${icon('card')} Pay ${money(total)} With ${esc(saved.brand)} Ending ${esc(saved.last4)}</button><p class="or"><span>or use another card</span></p>` : ''}
      <form data-box>${kind === 'ach' ? `<label for="ach-name">Name on the bank account</label><input id="ach-name" value="${esc(holder)}" autocomplete="name" required>` : ''}
        <div class="sq-box" data-spot></div>
        ${kind === 'card' && (canSave || saveOnly) ? `<label class="tick"><input type="checkbox" name="save" ${saveOnly ? 'required' : ''}> <span>${saveOnly ? '' : '<strong>Save this card for next time.</strong> '}${nbPhone(esc(consent))}</span></label>` : ''}
        <p class="error" role="alert" hidden></p>
        <button class="btn wide">${saveOnly ? 'Save Card' : 'Pay ' + money(total)}</button></form>
      <p class="fine">${kind === 'ach' ? 'Square shows your bank\'s own approval words. ' : ''}Card and bank numbers go straight to Square. Piets never sees them.</p>
      <div class="actions"><button type="button" class="btn ghost small" data-cancel>Cancel</button></div></div>`;
    let ctl = null;
    const close = (v) => { ctl?.destroy(); el.remove(); document.body.classList.remove('sheet-open'); done(v); };
    const err = (m) => { const e = el.querySelector('.error'); e.textContent = stuck(m); e.hidden = false; };
    el.addEventListener('click', (e) => { if (e.target.closest('[data-cancel]') || e.target === el) close(null); else if (e.target.closest('[data-saved]')) close({ use_saved: true }); });
    el.addEventListener('submit', async (e) => {
      e.preventDefault(); const f = e.target; const b = f.querySelector('button.btn'); b.disabled = true; el.querySelector('.error').hidden = true;
      try { const t = await ctl.tokenize(saveOnly ? 'STORE' : 'CHARGE'); close({ ...t, save_card: !!f.save?.checked, consent: !!f.save?.checked }); }
      catch (x) { b.disabled = false; err(x.message === 'bank' ? 'The bank step did not finish. Nothing was charged. Try again.' : 'Check the card details in the box. Nothing was charged.'); }
    });
    document.body.appendChild(el); document.body.classList.add('sheet-open');
    mountBox(box, kind, el.querySelector('[data-spot]'), dollars, () => el.querySelector('#ach-name')?.value || holder, redirect).then((x) => { ctl = x; })
      .catch(() => err('Square\'s secure box did not load. Check your internet and try again.'));
  });
}
/** Dual pricing: every way to pay with its FULL price in dollars, shown before anyone pays. The card price is the regular price and the
 *  other two are discounts off it. Nothing is added at checkout, and the prices show only here, on the bill, when someone goes to pay. */
function waysBlock(i, ways) {
  const card = (w) => {
    const save = w.save_cents ? ` You save ${money(w.save_cents)}.` : '';
    if (w.method === 'offline') return `<div class="way"><strong>${esc(w.name)}</strong><b>${money(w.total_cents)}</b><small>${save ? `Cash discount price.${save}` : ''} Venmo and Cash App count too. Make checks payable to Piets Technology Solutions Inc.</small><a class="btn ghost" href="tel:${TEL}">Call or Text 631-871-5957</a></div>`;
    const bank = w.method === 'ach';
    return `<div class="way"><strong>${esc(w.name)}</strong><b>${money(w.total_cents)}</b><small>${bank ? `Bank transfer price.${save} Counts as paid when your bank confirms it, in a few business days.` : 'Card price. Any debit or credit card.'}</small>${w.online
      ? `<button class="btn" data-act="pay" data-id="${i.id}" data-method="${w.method}">Pay ${money(w.total_cents)} ${bank ? 'From My Bank' : 'By Card'}</button>`
      : `<a class="btn ghost" href="tel:${TEL}">Call 631-871-5957 to Pay ${bank ? 'by Bank' : 'by Card'}</a>`}</div>`; // was a "Coming Soon" chip: paying in the hub is off until Square is switched on, so the card shows the real way to pay that price today
  };
  return `<h3>${i.paid_cents ? 'Left To Pay' : 'Ways To Pay'}</h3>${S.me.account?.paused ? '<p class="note">Paying this turns your account back on. A card is right away. A bank transfer takes a few business days.</p>' : ''}<div class="ways">${ways.map(card).join('')}</div>
    <p class="fine">Each price is the full amount you pay that way. Nothing is added at checkout.</p>`;
}
/** Which of the three prices a payment was made at, in plain words. */
const paidAt = (p) => (p.fee_cents ? (/bank/i.test(p.method) ? 'bank transfer price' : 'card price') : /^(check|cash|wire|zelle|venmo|cash app)/i.test(p.method) ? 'cash discount price' : '');
async function invoiceScreen(id) {
  const r = await api('/invoices/' + id); if (!r.ok) return fail(r);
  const i = r.invoice; const paidNow = query().get('paid'); const dual = i.total_card_cents > i.total_cents; // two prices on the bill only when they differ
  return shell(`<p class="back reveal"><a href="${BASE}/billing">&larr; All Bills</a></p>${paidNow && i.state === 'paid' ? '<div class="banner good reveal"><div><strong>Payment received.</strong> Thank you!</div></div>' : ''}
    <section class="panel doc reveal"><div class="dochead"><div class="brandline"><img src="${LOGO}" alt=""><strong>Piets Technology Solutions</strong></div><h1>${i.number}</h1><p>${chip(i.state === 'late' ? plural(i.late_days, 'day') + ' late' : INV_TONE[i.state][0], INV_TONE[i.state][1])}</p>
      <p class="fine">${esc(i.title)} &middot; sent ${date(i.sent_at)} &middot; due ${date(i.due_date)}</p></div>
      <table class="lines${dual ? ' dual' : ''}">${dual ? '<thead><tr><th class="l">Item</th><th>Cash Price</th><th>Card Price</th></tr></thead>' : ''}<tbody>${i.items.map((x) => `<tr><td>${esc(x.what)}</td><td class="num">${money(x.cents)}</td>${dual ? `<td class="num">${money(x.card_cents)}</td>` : ''}</tr>`).join('')}</tbody>
        <tfoot><tr class="grand"><td>Total</td><td class="num">${money(i.total_cents)}</td>${dual ? `<td class="num">${money(i.total_card_cents)}</td>` : ''}</tr></tfoot></table>
      ${i.payments.length ? `<h3>${i.left_cents > 0 ? 'Paid So Far' : 'Paid In Full'}</h3>${i.payments.map((p) => `<div class="row flat"><span>${date(p.created_at)} &middot; ${esc(p.method)}${dual && paidAt(p) ? ` <small>${paidAt(p)}</small>` : ''}</span><b>${money(p.amount_cents + (p.fee_cents || 0))}</b></div>`).join('')}` : ''}
      ${i.left_cents > 0 ? waysBlock(i, r.ways) : ''}</section>`, '/billing', CLIENT_TABS, 'CLIENT HUB', true);
}
async function practicePayScreen(ref) {
  const method = query().get('method') === 'ach' ? 'ach' : 'card';
  const r = await api(`/practice/pay/${ref}?method=${method}`);
  const body = !r.ok ? empty('card', 'Not Found', 'This practice payment link is not valid.') : `<div class="hero reveal"><span class="pulse">${icon('card')}</span><h1>Practice Checkout.</h1><p>No real card or bank. No real money. On the live hub this is the secure payment page.</p></div>
    <section class="panel reveal center"><p class="kicker">${esc(r.invoice.number)} &middot; ${esc(r.way.name)}</p><h2 class="bignum">${money(r.invoice.left_cents > 0 ? r.way.total_cents : 0)}</h2><p>${esc(r.invoice.title)}</p>
    ${r.invoice.left_cents > 0 ? `<p class="fine">${method === 'ach' ? 'Bank transfer price.' : 'Card price. Any debit or credit card.'}</p><button class="btn wide" data-act="practice-pay" data-ref="${esc(ref)}" data-method="${method}">Pay ${money(r.way.total_cents)} (Practice)</button>${method === 'ach' ? '<p class="fine">Practice marks it paid at once. On the live hub a bank transfer counts as paid when the bank confirms it, in a few business days.</p>' : ''}` : '<p class="note">Already paid.</p>'}</section>`;
  return S.me && !S.me.office && !S.me.reseller ? shell(body, '/billing', CLIENT_TABS, 'CLIENT HUB', true) : signedOut(body);
}

async function helpScreen() {
  const r = await api('/tickets'); if (!r.ok) return fail(r);
  const add = `<div class="actions"><a class="btn" href="${BASE}/help/new">New Ticket</a></div>`;
  if (!r.tickets.length) return shell(head('Support', 'Support Tickets') + empty('help', 'No Tickets Yet', 'Camera offline? Wi-Fi slow? Want a change on your website? Open a ticket and we get to work.', `<a class="btn" href="${BASE}/help/new">Open a Ticket</a>`), '/help');
  return shell(head('Support', 'Support Tickets', '', add) + `<section class="panel reveal">${r.tickets.map((t) => `<a class="row" href="${BASE}/help/${t.id}"><span><strong>${esc(t.subject)}</strong>
      <small>${t.number} &middot; ${esc(t.about)} &middot; opened ${date(t.created_at)} &middot; ${plural(t.msgs, 'message')}</small></span><span class="end">${t.urgent ? chip('Urgent', 'bad') : ''}${chip(t.status_name, t.status === 'solved' ? 'good' : t.status === 'waiting' ? 'warn' : 'info')}</span></a>`).join('')}</section>
    <p class="fine center reveal">An emergency? Do not wait on a ticket. Call or text <a href="tel:${TEL}">631-871-5957</a>, 24/7. Need help on your computer screen now? <a href="/remote-help">Remote Help</a>.</p>`, '/help');
}
/** Job 7: a ticket starts from one of their own things (what Piets installed or runs), then what is wrong, then a photo if they have one.
 *  Anything Piets did not set up becomes an Ask About This, not a ticket. */
const WRONG = { Cameras: ['A camera is offline', 'Cannot see my cameras on my phone', 'Recording or playback problem', 'Move or add a camera'],
  'Wi-Fi and network': ['Wi-Fi is slow or down', 'A spot has weak Wi-Fi', 'Need the Wi-Fi password', 'Something will not connect'],
  Website: ['Change something on my website', 'My website is down', 'Email is not working', 'Add a page or a photo'],
  'Door access': ['A door will not open', 'Add or remove a person', 'Keypad or reader problem'], Billing: ['Question about a bill', 'Change how I pay', 'Something looks wrong on a bill'],
  'Sign-in and account': ['I cannot sign in', 'Add or remove a person', 'Change my phone or email'], Other: ['It stopped working', 'I have a question', 'I want a change'] };
const KIND_ABOUT = { recorder: 'Cameras', camera: 'Cameras', network: 'Wi-Fi and network', door: 'Door access' };
async function newTicketScreen() {
  const q = query(); const [d, w] = await Promise.all([api('/devices'), api('/websites')]);
  const devs = d.devices || []; const sites = w.websites || [];
  const pre = q.get('device') ? 'd' + q.get('device') : q.get('website') ? 'w' + q.get('website') : q.get('about') === 'Billing' ? 'billing' : '';
  const opt = (v, ic, name, small, about) => `<label class="tick big pickone"><input type="radio" name="pick" value="${v}" data-about="${esc(about)}" ${pre === v ? 'checked' : ''} required><span class="inner"><span class="ico">${icon(ic)}</span><span class="words">${esc(name)}<small>${esc(small)}</small></span></span></label>`;
  const things = [...devs.map((x) => opt('d' + x.id, x.kind, x.label, [x.site, x.kind_name].filter(Boolean).join(' · '), KIND_ABOUT[x.kind] || 'Other')),
    ...sites.map((x) => opt('w' + x.id, 'globe', x.name, x.domain || 'Website', 'Website')),
    opt('billing', 'card', 'A Bill or Payment', 'Billing', 'Billing'), opt('account', 'user', 'My Hub Sign-In', 'Account and people', 'Sign-in and account'),
    `<label class="tick big pickone other"><input type="radio" name="pick" value="other" required><span class="inner"><span class="ico">${icon('plus')}</span><span class="words">Something Piets Did Not Set Up<small>Ask us about it instead</small></span></span></label>`].join('');
  return shell(head('Support', 'Open a Support Ticket') + `<form data-do="ticket" class="panel reveal ticketnew">
      <h3><b class="stepno">1</b><span>What needs help?</span></h3><fieldset class="choose things"><legend class="vh">Pick one of your systems</legend>${things}</fieldset>
      <div data-notours hidden><p class="note">Piets opens tickets for what we installed or run. For anything else, ask us and we reach out.</p>
        <label for="ask-what">What is it?</label><input id="ask-what" name="ask_what" maxlength="100" placeholder="My own printer">
        <label for="ask-note">What is going on?</label><textarea id="ask-note" name="ask_note" rows="3" placeholder="Anything we should know"></textarea>
        <div class="actions"><button type="button" class="btn" data-act="ask-other">Ask Piets About It</button></div></div>
      <div data-ours ${pre ? '' : 'hidden'}>
        <h3><b class="stepno">2</b><span>What is wrong?</span></h3><div class="quick" data-wrong></div>
        <label for="subject">In a few words</label><input id="subject" name="subject" maxlength="140" placeholder="Camera 3 is black">
        <label for="body">Tell us more <i>(optional)</i></label><textarea id="body" name="body" rows="4" placeholder="When did it start? What do you see? Anything you already tried?"></textarea>
        <label class="tick"><input type="checkbox" name="urgent"> This is urgent. Something important is down right now.</label>
        <h3><b class="stepno">3</b><span>A photo, if you have one <i>(optional)</i></span></h3>
        <label class="btn ghost photo-pick">${icon('camera')} Add a Photo<input type="file" accept="image/*" data-photos hidden multiple></label><div class="thumbs" data-thumbs></div>
        <div class="actions"><button class="btn">Send Ticket</button><a class="btn ghost" href="${BASE}/help">Cancel</a></div></div>
      <p class="fine center">We are alerted the moment you send this. An emergency? Call <a href="tel:${TEL}">631-871-5957</a>.</p></form>`, '/help');
}
/** A photo for a ticket: made smaller on the phone first (1600 pixels at most), so it sends fast. */
async function smallPhoto(file) {
  const url = URL.createObjectURL(file); const img = new Image(); img.src = url; await img.decode();
  const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)); const cv = document.createElement('canvas');
  cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
  return cv.toDataURL('image/jpeg', 0.8);
}
const PHOTOS = new WeakMap(); // form -> photos picked so far
const photosOf = (f) => PHOTOS.get(f) || [];
const drawThumbs = (f) => { const t = f.querySelector('[data-thumbs]'); if (t) t.innerHTML = photosOf(f).map((p, i) => `<figure><img src="${p}" alt="Photo ${i + 1}"><button type="button" class="x" data-act="photo-x" data-i="${i}" aria-label="Remove photo ${i + 1}">&times;</button></figure>`).join(''); };
document.addEventListener('change', async (e) => {
  const f = e.target.closest('form'); if (!f) return;
  if (e.target.matches('[data-photos]')) {
    const files = [...e.target.files].slice(0, 3 - photosOf(f).length); e.target.value = '';
    try { PHOTOS.set(f, [...photosOf(f), ...(await Promise.all(files.map(smallPhoto)))].slice(0, 3)); drawThumbs(f); } catch { toast(stuck('That photo could not be opened. Try another one.'), 'bad'); }
    if (photosOf(f).length >= 3) toast('3 photos is the most per message.', 'info');
  }
  if (e.target.name === 'pick' && f.matches('.ticketnew')) {
    const other = e.target.value === 'other'; f.querySelector('[data-notours]').hidden = !other; f.querySelector('[data-ours]').hidden = other;
    f.subject.required = !other; f.ask_what.required = other;
    f.querySelector('[data-wrong]').innerHTML = other ? '' : (WRONG[e.target.dataset.about] || WRONG.Other).map((x) => `<button type="button" class="pill" data-act="wrong" data-text="${esc(x)}">${esc(x)}</button>`).join('');
  }
});
export const photoStrip = (list) => (list && list.length ? `<div class="photos">${list.map((p, i) => `<a href="${p.data}" target="_blank" rel="noopener" data-act="photo-open"><img src="${p.data}" alt="${p.who === 'client' ? 'Photo from the client' : 'Photo from Piets'} ${i + 1}" loading="lazy"></a>`).join('')}</div>` : '');
export const thread = (msgs, mine) => `<div class="thread">${msgs.length ? msgs.map((m) => `<div class="msg ${m.private ? 'private' : m.who === mine ? 'mine' : 'theirs'}"><p>${esc(m.body)}</p><small>${m.private ? 'Private note' : m.by ? esc(m.by) : m.who === mine ? 'You' : esc(m.name)} &middot; ${dateTime(m.created_at)}</small></div>`).join('') : '<p class="fine">No messages yet.</p>'}</div>`;
async function ticketScreen(id) {
  const r = await api('/tickets/' + id); if (!r.ok) return fail(r);
  const t = r.ticket;
  return shell(`<p class="back reveal"><a href="${BASE}/help">&larr; All Tickets</a></p>${head(t.number + ' · ' + t.about, t.subject, '', `<p>${t.urgent ? chip('Urgent', 'bad') : ''}${chip(t.status_name, t.status === 'solved' ? 'good' : t.status === 'waiting' ? 'warn' : 'info')}</p>`)}
    ${t.device ? `<p class="fine center reveal">About: <a href="${BASE}/cameras">${esc(t.device.site + ': ' + t.device.label)}</a></p>` : ''}${t.website ? `<p class="fine center reveal">About: <a href="${BASE}/website">${esc(t.website.name)}</a></p>` : ''}
    <section class="panel reveal">${thread(t.messages, 'client')}${photoStrip(t.photos)}
      ${t.status === 'solved' ? '<p class="note">This ticket is solved. Still a problem? Write back and it opens again.</p>' : ''}${t.status === 'waiting' ? '<p class="note warn">We are waiting on your answer to keep going.</p>' : ''}
      <form data-do="reply" data-id="${t.id}"><label for="body">Write back</label><textarea id="body" name="body" rows="3" placeholder="Type your message"></textarea>
        <label class="btn ghost small photo-pick">${icon('camera')} Add a Photo<input type="file" accept="image/*" data-photos hidden multiple></label><div class="thumbs" data-thumbs></div>
        <div class="actions"><button class="btn">Send</button>${t.status !== 'solved' ? '<button class="btn ghost" name="solved" value="1" data-solved="1">Mark as Resolved</button>' : ''}</div></form></section>
    <p class="fine center reveal">Opened ${dateTime(t.created_at)}${t.closed_at ? ' · solved ' + dateTime(t.closed_at) : ''}</p>`, '/help');
}
// ---------- More From Piets and Refer a Friend ----------
async function moreScreen() {
  const r = await api('/more'); if (!r.ok) return fail(r);
  const card = (s) => `<article class="device reveal more"><span class="ico">${icon(s.ic)}</span><h3>${esc(s.name)}</h3><p>${esc(s.line)}</p>
      <div class="actions"><button class="btn" data-act="ask" data-service="${esc(s.key)}" data-name="${esc(s.name)}">Ask About This</button><a class="btn ghost" href="https://pietstechsolutions.com${esc(s.page)}" target="_blank" rel="noopener">Learn More &nearr;</a></div></article>`;
  const partners = r.partners.map((p) => `<div class="row flat"><span><strong>${esc(p.name)}</strong><small>${esc([p.trade, p.line].filter(Boolean).join(' · '))}</small></span><span class="end"><a class="btn small ghost" href="${PREVIEW ? '#' : '/api/hub?__p=go/' + p.id}" target="_blank" rel="noopener">Visit &nearr;</a></span></div>`).join('');
  return shell(head('More From Piets', 'What Else We Do', r.owned.length ? `You already have ${r.owned.join(', ')} with us. Here is the rest. Tap Ask About This and Piets gets back to you.` : 'Tap Ask About This and Piets gets back to you. No prices here: every job is quoted for your place.') +
    `${toolsPanel()}
    <div class="cards">${r.services.map(card).join('')}</div>
    ${partners ? `<section class="panel reveal"><h2>Trusted Partners</h2><p>Other trades Piets sends clients to.</p>${partners}</section>` : ''}
    <section class="panel reveal center"><h2>Know Someone Who Needs Us?</h2><p>Share your own link and get a thank-you when they become a client.</p><div class="actions"><a class="btn" href="${BASE}/refer">Refer a Friend</a></div></section>`, '/more');
}
async function referScreen() {
  const r = await api('/refer'); if (!r.ok) return fail(r);
  const rows = r.friends.map((f) => `<div class="row flat"><span><strong>${esc(f.name)}</strong><small>joined ${date(f.joined)}</small></span><span class="end">${f.rewarded ? chip('Thank-you given', 'good') : f.paying ? chip('Thank-you on the way', 'info') : chip('Signed up', '')}</span></div>`).join('');
  return shell(head('Refer a Friend', 'Share Your Link', `Send this to a friend or another business. When they sign up with it and become a client, ${r.reward ? 'you get ' + r.reward : 'Piets thanks you with a credit on your next bill'}.`) +
    `<section class="panel reveal center"><p class="mono reflink">${esc(r.link)}</p><div class="actions"><button class="btn" data-act="copy" data-value="${esc(r.link)}">Copy My Link</button><a class="btn ghost" href="sms:?&body=${encodeURIComponent('I use Piets Technology Solutions for my tech. Here is my link: ' + r.link)}">Text It</a></div>
      <p class="fine">Piets checks every thank-you by hand. Nothing is paid out by itself.</p></section>
    <section class="panel reveal"><h2>Friends Who Signed Up</h2>${rows || '<p class="fine">Nobody yet. Your link is ready when you are.</p>'}</section>`, '/more');
}
/** One more person on the account, like a manager or a spouse. They get their own sign-in; the account holder can remove them. */
async function peoplePanel() {
  const r = await api('/account/people'); if (!r.ok) return '';
  if (!r.holder) return `<section class="panel reveal"><h2>Your Access</h2><p>You are on ${esc(S.me.holder || 'this')}'s account. They can remove you, and you can still pay bills and open tickets for them.</p></section>`;
  const rows = r.people.map((p) => `<div class="row flat"><span><strong>${esc(p.name)}</strong><small>${esc(p.phone || p.email)} &middot; ${p.signed_in ? 'has signed in' : 'invite sent, not signed in yet'}</small></span><span class="end"><button class="btn small ghost" data-act="remove-person" data-id="${p.id}">Remove</button></span></div>`).join('');
  return `<section class="panel reveal" id="people"><h2>One More Person</h2><p>Add one person, like a manager or a spouse. They get their own sign-in and see what you see. Piets is told.</p>${rows}
    ${r.can_add ? `<form data-do="add-person"><div class="two"><div><label for="p-first">First name</label><input id="p-first" name="first_name" required></div><div><label for="p-last">Last name</label><input id="p-last" name="last_name"></div>
      <div><label for="p-phone">Mobile number</label><input id="p-phone" name="phone" type="tel" inputmode="tel" placeholder="631-555-0100"></div><div><label for="p-email">Email</label><input id="p-email" name="email" type="email"></div></div>
      <div class="actions"><button class="btn ghost">Add and Send Invite</button></div></form>` : ''}</section>`;
}
async function accountScreen() {
  const u = S.me.user; const sec = await api('/account/security');
  const devices = sec.ok ? sec.devices.map((d) => `<div class="row flat"><span><strong>${esc(d.label)}${d.this_device ? ' <span class="chip good">This Device</span>' : ''}</strong><small>Last used ${date(d.last_seen)} &middot; remembered until ${date(d.expires_at)}</small></span><span class="end"><button class="btn small ghost" data-act="forget-device" data-id="${d.id}">Forget</button></span></div>`).join('') : '';
  return shell(head('Account', 'Account Details') + `<form data-do="account" class="panel reveal"><div class="two">
      <div><label for="first_name">First name</label><input id="first_name" name="first_name" value="${esc(u.first_name)}" required></div><div><label for="last_name">Last name</label><input id="last_name" name="last_name" value="${esc(u.last_name)}"></div>
      <div><label for="company">Business name</label><input id="company" name="company" value="${esc(u.company)}"></div><div><label for="town">Town</label><input id="town" name="town" value="${esc(u.town)}"></div></div>
      <label class="tick"><input type="checkbox" name="text_ok" ${u.text_ok ? 'checked' : ''}> Text me about my tickets and bills.</label>
      <div class="actions"><button class="btn">Save</button><button type="button" class="btn ghost" data-act="signout">Sign Out</button></div></form>
    <section class="panel reveal" id="security"><h2>Sign-In and Security</h2>
      <p>Changing these asks for one quick code first, the same as your bank does.</p>
      <form data-do="contact"><div class="two"><div><label for="c-phone">Mobile Number</label><input id="c-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" value="${esc(u.phone)}"></div>
        <div><label for="c-email">Email</label><input id="c-email" name="email" type="email" autocomplete="email" value="${esc(u.email)}"></div></div>
        <div class="actions"><button class="btn ghost">Save Mobile and Email</button></div></form>
      <form data-do="password"><input type="text" name="username" autocomplete="username" value="${esc(u.email || u.phone)}" hidden>${pwBox('npw', 'new-password', 'New Password')}<p class="hint">8 or more characters. Your other devices get signed out.</p>
        <div class="actions"><button class="btn ghost">Change Password</button></div></form>
      <h3>Remembered Devices</h3>${devices || '<p class="fine">None. Every new sign-in asks for a code.</p>'}
      <div class="actions"><button class="btn ghost small" data-act="signout-all">Sign Out Everywhere</button></div></section>
    ${!(sec.ok && sec.holder) ? '' : `<form data-do="vault" class="panel reveal" id="saved-logins"><h2>Saved Device Logins</h2>
      <p>Piets can keep the logins for your cameras, Wi-Fi and other systems here, so you never lose them. They are scrambled, and they only show after a quick code. Every look is logged.</p>
      <label class="tick"><input type="checkbox" name="agree" ${sec.ok && sec.vault_consent_at ? 'checked' : ''}> Yes, Piets may keep my device logins in my hub.${sec.ok && sec.vault_consent_at ? ` <small>Agreed ${date(sec.vault_consent_at)}</small>` : ''}</label>
      <p class="hint">Unticking stops new ones being saved. To remove ones already saved, call or text 631-871-5957.</p>
      <div class="actions"><button class="btn ghost">Save</button></div></form>`}
    ${await peoplePanel()}`, '/account');
}
export const fail = (r) => (r.status === 401 ? (S.me = null, S.pub?.demo ? (setTimeout(() => location.reload(), 30), shell('<p class="fine center">Opening the demo again…</p>', '')) : signInScreen()) : shell(empty('alert', 'That Did Not Work', r.error || 'Please try again, or call 631-871-5957.'), ''));

// ---------- which screen ----------
async function route() {
  const p = here(); let m;
  document.body.classList.remove('viewing');
  if (p.startsWith('/practice-pay/')) return mount(await practicePayScreen(p.split('/')[2]));
  if ((m = /^\/review\/([\w-]{20,40})$/.exec(p))) { // a demo shared by link: one code, then that demo
    if (S.me && S.me.review_demo) return go('/demo/' + S.me.review_demo, true);
    if (S.signin.review !== m[1]) { const r = await api('/auth/review?t=' + m[1]); S.signin = r.ok ? { id: '', step: 'review', review: m[1], welcome: r.first_name, title: r.title, open: r.open, paused: !!r.paused, ways: r.ways, code: !!r.code } : { id: '', step: 'login' }; if (!r.ok) return mount(signInScreen(r.error)); }
    return mount(signInScreen());
  }
  if (S.me && S.me.review_demo) { const want = '/demo/' + S.me.review_demo; if (p !== want) return go(want, true); }
  if ((m = /^\/welcome\/([\w-]{20,40})$/.exec(p)) && S.signin.invite !== m[1]) { // an invite link from the office: say hi, send a code, pick a password
    if (S.me) return go('/', true);
    const r = await api('/auth/invite?t=' + m[1]);
    S.signin = r.ok ? { id: '', step: 'welcome', invite: m[1], welcome: r.first_name, ways: r.ways } : { id: '', step: 'login' };
    return mount(signInScreen(r.ok ? '' : r.error));
  }
  if (p === '/terms' || p === '/privacy') { const body = legalPage(p.slice(1));
    if (S.me && S.me.reseller) { const RS = await import('./reseller.js'); return mount(RS.frame(body, '')); } // a signed-in reseller keeps their own frame and tabs
    return mount(S.me && !S.me.office ? shell(body, '', CLIENT_TABS, 'CLIENT HUB', true) : signedOut(body, true)); }
  if (!S.me) return mount(p === '/signup' && S.pub?.signup_open ? signUpScreen() : signInScreen());
  if (S.me.office) { const O = await import('./office.js'); return mount(await O.screen(p.startsWith('/office') ? p : '/office')); }
  if (S.me.reseller) { const RS = await import('./reseller.js'); return mount(await RS.screen(p.startsWith('/reseller') ? p : '/reseller')); } // the account decides what opens (Jan 2 2027)
  if (p === '/') return mount(await homeScreen());
  if (p === '/cameras') return mount(await camerasScreen());
  if (p === '/website') return mount(await websiteScreen());
  if (p === '/billing') return mount(await billingScreen());
  if ((m = /^\/billing\/(\d+)$/.exec(p))) return mount(await invoiceScreen(m[1]));
  if (p === '/help') return mount(await helpScreen());
  if (p === '/help/new') return mount(await newTicketScreen());
  if ((m = /^\/help\/(\d+)$/.exec(p))) return mount(await ticketScreen(m[1]));
  if ((m = /^\/demo\/(\d+)$/.exec(p))) { const RV = await import('./review.js'); return mount(await RV.clientScreen(m[1])); }
  if (p === '/account') return mount(await accountScreen());
  if (p === '/more') return mount(await moreScreen());
  if (p === '/refer') return mount(await referScreen());
  return go('/', true);
}

async function signedInNow() {
  S.signin = { id: PREVIEW ? '631-555-0100' : '', step: 'login' }; await refresh();
  const p = here(); go(S.me?.office ? '/office' : S.me?.reseller ? '/reseller' : p === '/signup' || p.startsWith('/welcome') ? '/' : p, true);
}
// ---------- doing things ----------
const DO = {
  async login(f, d) {
    S.signin.id = d.identifier.trim(); const r = await api('/auth/login', { identifier: S.signin.id, password: d.password });
    if (!r.ok) return mount(signInScreen(r.error));
    if (r.need_code) { Object.assign(S.signin, { step: 'code', ways: r.ways, office: r.office, every: !!r.every, sent_to: '', practice_code: '' }); return mount(signInScreen()); }
    return signedInNow();
  },
  async code(f, d) { const r = await api('/auth/code/check', { code: d.code, remember: d.remember }); if (!r.ok) return mount(signInScreen(r.error)); return signedInNow(); },
  async reset(f, d) {
    S.signin.id = d.identifier.trim(); const r = await api('/auth/reset/start', { identifier: S.signin.id, channel: d.channel });
    if (!r.ok) return mount(signInScreen(r.error));
    Object.assign(S.signin, { step: 'newpw', sent_to: r.sent_to, practice_code: r.practice_code || '', channel: d.channel, welcome: '' }); mount(signInScreen());
  },
  async 'review-code'(f, d) { const r = await api('/auth/review/code', { t: S.signin.review, code: d.code }); if (!r.ok) return mount(signInScreen(r.error)); S.signin = { id: '', step: 'login' }; await refresh(); go('/demo/' + r.demo_id, true); },
  async review(f, d) { const r = await api('/auth/review/check', { code: d.code }); if (!r.ok) return mount(signInScreen(r.error)); S.signin = { id: '', step: 'login' }; await refresh(); go('/demo/' + r.demo_id, true); },
  async newpw(f, d) { const r = await api('/auth/reset/finish', { code: d.code, password: d.password, remember: d.remember }); if (!r.ok) return mount(signInScreen(r.error)); toast('Password saved. You are signed in.'); return signedInNow(); },
  async signup(f, d) {
    const r = await api('/auth/signup', d); if (!r.ok) return mount(signUpScreen(r.error, d));
    Object.assign(S.signin, { id: d.phone || d.email, step: 'code', ways: r.ways || [], office: false, every: false, sent_to: r.sent_to, practice_code: r.practice_code || '' }); go('/', true);
  },
  async ticket(f, d) {
    const pick = d.pick || ''; if (!pick || pick === 'other') return;
    const body = { subject: d.subject, body: d.body, urgent: d.urgent, photos: photosOf(f), about: f.querySelector('input[name=pick]:checked')?.dataset.about,
      device_id: pick[0] === 'd' ? pick.slice(1) : '', website_id: pick[0] === 'w' ? pick.slice(1) : '' };
    const r = await api('/tickets', body); if (!r.ok) return nope(r); PHOTOS.delete(f); await refresh(); toast('Got it. Your ticket is open and we have been alerted.'); go('/help/' + r.id);
  },
  async reply(f, d, btn) { const solved = !!(btn && btn.dataset.solved); const photos = photosOf(f); if (!d.body.trim() && !solved && !photos.length) return; const r = await api(`/tickets/${f.dataset.id}/reply`, { body: d.body, solved, photos }); if (!r.ok) return nope(r); PHOTOS.delete(f); await refresh(); toast(solved ? 'Marked as solved. Thank you!' : 'Sent.'); route(); },
  async account(f, d) { const r = await api('/account', d); if (!r.ok) return nope(r); await refresh(); toast('Saved.'); route(); },
  async contact(f, d) { const r = await guarded('/account/contact', d); if (r.cancelled) return; if (!r.ok) return nope(r); await refresh(); toast('Saved. We told your old number or email about the change.'); route(); },
  async vault(f, d) { const r = await api('/account/vault-consent', { agree: !!d.agree }); if (!r.ok) return nope(r); toast(d.agree ? 'Thank you. Piets may now keep your device logins.' : 'Saved. No new device logins will be kept.'); route(); },
  async 'add-person'(f, d) { const r = await api('/account/people', d); if (!r.ok) return nope(r); toast('Added. Their invite is on its way.'); route(); },
  async password(f, d) { const r = await guarded('/account/password', { password: d.password }); if (r.cancelled) return; if (!r.ok) return nope(r); toast('Password changed. Your other devices are signed out.'); route(); }
};
const ACT = {
  async 'demo-login'(el) { el.disabled = true; const r = await demoSignIn(el.dataset.as); if (!r.ok) { el.disabled = false; return toast(r.error); } go(DEMO_HOME[el.dataset.as] || '/', true); document.documentElement.classList.add('ready'); },
  async 'demo-as'(el) { hush(); const r = await demoSignIn(el.dataset.as); if (!r.ok) return toast(r.error); go(DEMO_HOME[el.dataset.as] || '/', true); },
  restart() { S.signin = { id: S.signin.id, step: 'login' }; go('/', true); },
  forgot() { Object.assign(S.signin, { step: 'reset', practice_code: '' }); mount(signInScreen()); },
  'to-signin'() { S.signin = { id: '', step: 'login' }; go('/', true); }, // from a demo link that is paused: the normal sign-in, so they can pay
  'other-way'() { Object.assign(S.signin, { sent_to: '', practice_code: '' }); mount(signInScreen()); },
  async 'send-code'(el) { el.disabled = true; const r = await api('/auth/code/send', { channel: el.dataset.channel }); el.disabled = false; if (!r.ok) return mount(signInScreen(r.error)); Object.assign(S.signin, { sent_to: r.sent_to, practice_code: r.practice_code || '' }); mount(signInScreen()); },
  async 'welcome-send'(el) { el.disabled = true; const r = await api('/auth/invite', { t: S.signin.invite, channel: el.dataset.channel }); el.disabled = false; if (!r.ok) return mount(signInScreen(r.error)); Object.assign(S.signin, { step: 'newpw', sent_to: r.sent_to, practice_code: r.practice_code || '' }); mount(signInScreen()); },
  async 'review-send'(el) { el.disabled = true; const r = await api('/auth/review', { t: S.signin.review, channel: el.dataset.channel }); el.disabled = false; if (!r.ok) return mount(signInScreen(r.error)); Object.assign(S.signin, { sent_to: r.sent_to, practice_code: r.practice_code || '' }); mount(signInScreen()); },
  'review-again'() { Object.assign(S.signin, { sent_to: '', practice_code: '' }); mount(signInScreen()); },
  'welcome-again'() { S.signin.step = 'welcome'; mount(signInScreen()); },
  async 'reveal'(el) { // a saved device password: one more code first, then shown for one minute
    el.disabled = true; const r = await guarded(`/devices/${el.dataset.id}/reveal`); el.disabled = false;
    if (r.cancelled) return; if (!r.ok) return nope(r);
    const spot = document.querySelector(`[data-pw="${el.dataset.id}"]`); if (!spot) return;
    spot.textContent = r.password; spot.classList.add('shown'); el.hidden = true;
    const copy = el.nextElementSibling; if (copy) { copy.hidden = false; copy.dataset.value = r.password; }
    setTimeout(() => { spot.textContent = '••••••••'; spot.classList.remove('shown'); el.hidden = false; if (copy) { copy.hidden = true; copy.dataset.value = ''; } }, 60000);
  },
  async 'wifi-show'(el) { // one more code, then the passwords and join codes show for two minutes
    el.disabled = true; const r = await guarded(`/devices/${el.dataset.id}/wifi`); el.disabled = false;
    if (r.cancelled) return; if (!r.ok) return nope(r);
    const pw = document.querySelector(`[data-wpw="${el.dataset.id}"]`); const box = document.querySelector(`[data-qrs="${el.dataset.id}"]`); if (!pw || !box) return;
    const one = (title, ssid, pass, sec) => `<figure class="qrbox">${qrSvg(wifiText(ssid, pass, sec), 180)}<figcaption><strong>${esc(title)}</strong><span class="mono">${esc(ssid)}</span>${pass ? `<span class="mono">${esc(pass)}</span>` : ''}
        <button type="button" class="btn small ghost" data-act="wifi-print" data-ssid="${esc(ssid)}" data-pass="${esc(pass)}" data-sec="${esc(sec)}">${icon('printer')} Print</button></figcaption></figure>`;
    pw.textContent = r.password || '(no password)'; pw.classList.add('shown');
    box.innerHTML = one('Wi-Fi', r.ssid, r.password, r.security) + (r.guest_ssid ? one('Guest Wi-Fi', r.guest_ssid, r.guest_password, r.guest_password ? 'WPA' : 'nopass') : '')
      + '<p class="fine">Point a phone camera at a code to join. This hides again in two minutes.</p>';
    box.hidden = false; el.hidden = true;
    setTimeout(() => { pw.textContent = '••••••••'; pw.classList.remove('shown'); box.innerHTML = ''; box.hidden = true; el.hidden = false; }, 120000);
  },
  'wifi-print'(el) { // a sign to post: the code, the name and the password, nothing else of the hub
    const d = el.dataset; document.querySelector('.wifi-print')?.remove();
    const sheet = document.createElement('div'); sheet.className = 'wifi-print';
    sheet.innerHTML = `<h1>Free Wi-Fi</h1>${qrSvg(wifiText(d.ssid, d.pass, d.sec), 320)}<p>Point your phone camera at the code, then tap <strong>Join</strong>.</p>
      <dl><dt>Network</dt><dd>${esc(d.ssid)}</dd>${d.pass ? `<dt>Password</dt><dd>${esc(d.pass)}</dd>` : ''}</dl><p class="by"><img src="${LOGO}" alt=""><span>Wi-Fi by Piets Technology Solutions</span><span class="nb">631-871-5957</span><span>pietstechsolutions.com</span></p>`;
    document.body.appendChild(sheet); document.body.classList.add('printing');
    const done = () => { sheet.remove(); document.body.classList.remove('printing'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    try { window.print(); } catch { /* some viewers block printing */ }
    setTimeout(() => { if (sheet.isConnected && !matchMedia('print').matches) done(); }, 1500);
  },
  'wifi-change'(el) { // pick one change, read the warning, then one quick code
    const id = el.dataset.id; const guest = el.dataset.guest;
    const box = document.createElement('div'); box.className = 'sheet'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Change Wi-Fi');
    const opt = (v, label, small) => `<label class="tick big"><input type="radio" name="what" value="${v}" required> <span>${label}<small>${small}</small></span></label>`;
    box.innerHTML = `<div class="sheet-card panel"><button type="button" class="x-close" data-cancel aria-label="Close">&times;</button><span class="pulse">${icon('network')}</span><h2>Change Wi-Fi</h2>
      <form data-wifi novalidate><fieldset class="choose"><legend class="vh">What to change</legend>
        ${opt('name', 'New Wi-Fi Name', 'Now: ' + esc(el.dataset.name))}${opt('password', 'New Wi-Fi Password', '8 or more characters')}
        ${guest ? opt('guest', guest === 'on' ? 'Turn Guest Wi-Fi Off' : 'Turn Guest Wi-Fi On', 'Visitors get the internet, not your cameras or computers') : ''}${opt('restart', 'Restart the Network', 'Fixes most slow or stuck Wi-Fi')}</fieldset>
        <div data-value hidden><label for="wifi-value">New value</label><input id="wifi-value" name="value" autocomplete="off" maxlength="63"><p class="hint" data-rule></p></div>
        <p class="note warn" role="note"><strong>Everyone on this Wi-Fi drops off for about a minute.</strong> <span data-warn>Pick a change above.</span></p>
        <button class="btn wide">Make the Change</button></form>
      <div class="actions"><button type="button" class="btn ghost small" data-cancel>Cancel</button></div></div>`;
    const WARN = { name: 'Phones, cameras and card readers on Wi-Fi will not join the new name by themselves. Piets sets those up again.', password: 'Phones, cameras and card readers on Wi-Fi will not join with the new password by themselves. Piets sets those up again.',
      guest: guest === 'on' ? 'Guests lose the internet until you turn it back on.' : 'Guests can join with the guest name and password.', restart: 'Everything comes back by itself in a few minutes.' };
    const close = () => { box.remove(); document.body.classList.remove('sheet-open'); };
    box.addEventListener('change', () => { const w = box.querySelector('input[name=what]:checked')?.value; const v = box.querySelector('[data-value]'); const inp = v.querySelector('input');
      v.hidden = !(w === 'name' || w === 'password'); inp.required = !v.hidden; inp.minLength = w === 'password' ? 8 : 1; inp.maxLength = w === 'name' ? 32 : 63;
      v.querySelector('label').textContent = w === 'name' ? 'New Wi-Fi name' : 'New Wi-Fi password'; box.querySelector('[data-warn]').textContent = WARN[w] || '';
      const rule = v.querySelector('[data-rule]'); rule.classList.remove('bad'); rule.textContent = w === 'password' ? 'Use 8 or more characters.' : w === 'name' ? 'Up to 32 characters.' : ''; });
    box.addEventListener('click', (e) => { if (e.target.closest('[data-cancel]') || e.target === box) close(); });
    box.addEventListener('submit', async (e) => {
      e.preventDefault(); const f = e.target; const what = f.what.value; const value = what === 'guest' ? guest !== 'on' : f.value.value;
      if (!what) { box.querySelector('[data-warn]').textContent = 'Pick a change above.'; return; }
      const rule = f.querySelector('[data-rule]'); const bad = what === 'password' ? value.length < 8 : what === 'name' ? !value.trim() : false;
      if (bad) { rule.textContent = what === 'password' ? 'Use 8 or more characters.' : 'Type a Wi-Fi name.'; rule.classList.add('bad'); f.value.focus(); return; }
      const b = f.querySelector('button'); b.disabled = true; close();
      const r = await guarded(`/devices/${id}/wifi/change`, { what, value }); if (r.cancelled) return; if (!r.ok) return nope(r);
      toast(`Done: ${r.said}.${r.practice ? ' Practice mode: no device was touched.' : ''}`); route();
    });
    document.body.appendChild(box); document.body.classList.add('sheet-open'); box.querySelector('input')?.focus();
  },
  async copy(el) { try { await navigator.clipboard.writeText(el.dataset.value || ''); toast(el.dataset.plain ? 'Copied.' : 'Copied. It clears from the screen in a minute.'); } catch { toast(el.dataset.plain ? 'Press and hold it to copy it.' : 'Press and hold the password to copy it.', 'info'); } },
  async ask(el) {
    const note = el.closest('.more')?.querySelector('textarea');
    if (!note) { el.insertAdjacentHTML('beforebegin', `<label class="vh" for="ask-${el.dataset.service}">Anything we should know?</label><textarea id="ask-${el.dataset.service}" rows="2" placeholder="Anything we should know? (optional)"></textarea>`); el.textContent = 'Send to Piets'; el.closest('.more').querySelector('textarea').focus(); return; }
    el.disabled = true; const r = await api('/asks', { service: el.dataset.service, note: note.value }); el.disabled = false; if (!r.ok) return nope(r);
    note.remove(); el.textContent = 'Sent. Piets will reach out.'; el.disabled = true; toast(`Got it. Piets will reach out about ${el.dataset.name}.`);
  },
  async 'remove-person'(el) { const r = await api(`/account/people/${el.dataset.id}/remove`, {}); if (!r.ok) return nope(r); toast('Removed. They are signed out.'); route(); },
  async 'forget-device'(el) { const r = await api('/account/forget', { id: el.dataset.id }); if (!r.ok) return nope(r); toast('That device will ask for a code next time.'); route(); },
  async 'signout-all'() { const r = await api('/account/signout-all', {}); if (!r.ok) return nope(r); S.me = null; toast('Signed out everywhere.'); go('/', true); },
  async signout() { await api('/auth/signout', {}); S.me = null; go('/', true); },
  async pay(el) {
    el.disabled = true; const id = el.dataset.id; const r = await api(`/invoices/${id}/pay`, { method: el.dataset.method }); el.disabled = false; if (!r.ok) return nope(r);
    if (!r.box) { location.href = r.url; return; } // the old card page (only when Square is not set up)
    const ach = r.method === 'ach';
    const got = await paySheet({ title: `Pay ${money(r.total_cents)}`, sub: ach ? 'Bank transfer price. Counts as paid when your bank confirms it, in a few business days.' : 'Card price. Any debit or credit card.', total: r.total_cents, kind: r.method,
      box: r.box === 'square' ? { kind: 'square', sdk: r.sdk, app_id: r.app_id, location_id: r.location_id } : 'practice', saved: r.saved, consent: r.consent, canSave: r.can_save, holder: r.holder, redirect: r.redirect });
    if (!got) return;
    const p = await api(`/invoices/${id}/pay/now`, { method: r.method, ...got }); if (!p.ok) return nope(p);
    await refresh(); toast(p.pending ? 'Bank transfer started. It counts as paid when your bank confirms it.' : `Paid. Thank you!${p.saved ? ` ${p.saved.brand} ending ${p.saved.last4} is saved for next time.` : ''}${p.card_saved_failed ? ' The card could not be saved, but the bill is paid.' : ''}`);
    go(`/billing/${id}${p.paid ? '?paid=1' : ''}`, true);
  },
  async 'card-save'() {
    const ok = await guarded('/step/ready'); if (ok.cancelled) return; if (!ok.ok) return nope(ok);
    const r = await api('/account/card'); if (!r.ok) return nope(r);
    const got = await paySheet({ title: r.saved ? 'Change Saved Card' : 'Save a Card', sub: 'Type it into Square\'s secure box. Nothing is charged now.', total: 0, kind: 'card', box: r.box, consent: r.consent, saveOnly: true, holder: S.me.user.name });
    if (!got) return;
    const s = await guarded('/account/card', { token: got.token, verification: got.verification, consent: got.consent }); if (s.cancelled) return; if (!s.ok) return nope(s);
    toast(`${s.saved.brand} ending ${s.saved.last4} is saved.`); route();
  },
  async 'card-remove'() { const r = await guarded('/account/card/remove'); if (r.cancelled) return; if (!r.ok) return nope(r); toast('Card removed. Square no longer keeps it for Piets.'); route(); },
  async 'practice-pay'(el) { el.disabled = true; const r = await api('/practice/pay/' + el.dataset.ref, { method: el.dataset.method }); if (!r.ok) return nope(r); if (S.me) { await refresh(); go(`/billing/${r.invoice_id}?paid=1`, true); } else { toast('Paid (practice).'); route(); } },
  wrong(el) { const f = el.closest('form'); f.subject.value = el.dataset.text; for (const b of f.querySelectorAll('[data-act=wrong]')) b.classList.toggle('on', b === el); f.body.focus(); },
  'photo-open'(el) { // a photo, big, in a sheet; a tap anywhere closes it
    const v = document.createElement('div'); v.className = 'sheet lightbox'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', 'Photo');
    v.innerHTML = `<img src="${el.getAttribute('href')}" alt="${esc(el.querySelector('img')?.alt || 'Photo')}"><button type="button" class="btn small">Close</button>`;
    const close = () => { v.remove(); document.body.classList.remove('sheet-open'); }; v.addEventListener('click', close);
    document.body.appendChild(v); document.body.classList.add('sheet-open');
  },
  'photo-x'(el) { const f = el.closest('form'); const list = photosOf(f); list.splice(Number(el.dataset.i), 1); PHOTOS.set(f, list); drawThumbs(f); },
  async 'ask-other'(el) {
    const f = el.closest('form'); const what = f.ask_what.value.trim(); if (!what) { f.ask_what.focus(); return toast('Tell us what it is.', 'info'); }
    el.disabled = true; const r = await api('/asks', { about: 'Help with something Piets did not set up: ' + what, note: f.ask_note.value }); el.disabled = false; if (!r.ok) return nope(r);
    toast('Sent. Piets will reach out about it.'); go('/help');
  },
  live(el) { // live view from the on-site streamer, played inside the hub
    const v = document.createElement('div'); v.className = 'viewer'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', 'Live view: ' + el.dataset.name);
    v.innerHTML = `<div class="vbar"><strong>${esc(el.dataset.name)} &middot; live</strong><button class="btn small" data-act="close-live">Close</button></div><iframe src="${esc(el.dataset.url)}" title="Live camera view" allow="autoplay; fullscreen" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin"></iframe>`;
    document.body.appendChild(v); document.body.classList.add('viewing');
  },
  'close-live'() { document.querySelector('.viewer')?.remove(); document.body.classList.remove('viewing'); }
};
export function register(doMore, actMore) { Object.assign(DO, doMore); Object.assign(ACT, actMore); }
export const rerender = () => route();

let lastButton = null;
document.addEventListener('click', (e) => {
  const btn = e.target.closest('button'); if (btn) lastButton = btn;
  const act = e.target.closest('[data-act]');
  if (act && ACT[act.dataset.act]) { e.preventDefault(); return ACT[act.dataset.act](act, e); }
  const a = e.target.closest('a[href]');
  const h = a && !a.target ? a.getAttribute('href') : '';
  if (h && (h === BASE || h.startsWith(BASE + '/')) && !e.metaKey && !e.ctrlKey) { e.preventDefault(); hush(); go(h.slice(BASE.length) || '/'); }
});
document.addEventListener('submit', async (e) => {
  const f = e.target.closest('form[data-do]'); if (!f) return;
  e.preventDefault(); const fn = DO[f.dataset.do]; if (!fn) return;
  const btns = [...f.querySelectorAll('button')]; btns.forEach((b) => (b.disabled = true));
  try { await fn(f, formData(f), lastButton && f.contains(lastButton) ? lastButton : null); } finally { btns.forEach((b) => (b.disabled = false)); }
});
window.addEventListener('hub:route', route);
// The four tiles above the sign-in box (Cameras, Website, Billing, Support) looked like buttons and did nothing. Now a tap takes you to the sign-in box.
document.addEventListener('click', (e) => { const t = e.target.closest('.inside span'); if (!t) return; const box = document.getElementById('identifier') || document.querySelector('main input:not([type=hidden])'); if (box) { box.scrollIntoView({ block: 'center', behavior: 'smooth' }); box.focus({ preventScroll: true }); } });
// preview only: look at the hub as a different example person
document.addEventListener('change', async (e) => {
  if (!PREVIEW || e.target.dataset.actChange !== 'as') return;
  hush(); window.HUB_PREVIEW.as(e.target.value); S.signin = { id: '631-555-0100', step: 'id' };
  await refresh(); go(S.me?.office ? '/office' : '/', true);
});

(async () => {
  S.pub = await api('/public');
  if (!S.pub.ok) { // the hub is not switched on (or the internet is down): say so plainly, with the phone number
    S.pub = null;
    return mount(signedOut(`<div class="hero reveal"><span class="pulse">${icon('lock')}</span><h1>Client Login Opens Soon</h1><p>We are still setting it up. Need something now? Call or text 631-871-5957, 24/7.</p><div class="actions"><a class="btn" href="tel:${TEL}">Call 631-871-5957</a></div></div>`));
  }
  await refresh();
  if (S.pub.demo) { // preview only: straight in, no email, code or password (the server refuses this anywhere else)
    const asked = new URLSearchParams(location.search).get('as'); // one-tap preview links: ?as=client, ?as=office, ?as=reseller
    const now = S.me ? (S.me.office ? 'office' : S.me.reseller ? 'reseller' : 'client') : '';
    let kept = ''; try { kept = sessionStorage.getItem('hub_demo_as') || ''; } catch { /* no storage: the client demo */ }
    const want = DEMO_HOME[asked] ? asked : now || (DEMO_HOME[kept] ? kept : 'client');
    if (now !== want) { // Matt, Dec 11 5:25 PM: ONE Log In button, click it and you are inside
      document.documentElement.classList.add('ready');
      return mount(signedOut(`<div class="hero reveal"><span class="pulse">${icon('lock')}</span><h1>${want === 'office' ? 'Office Login' : want === 'reseller' ? 'Reseller Login' : 'Client Login'}</h1><p>Demo login, preview only. Example data.</p><div class="actions"><button class="btn wide" data-act="demo-login" data-as="${want}">Log In</button></div></div>`));
    } else if (asked) history.replaceState(null, '', location.pathname);
  }
  await route(); document.documentElement.classList.add('ready');
})();

/** Demo login (preview only): sign in as the example client, the example office or the example reseller. */
async function demoSignIn(as) {
  try { sessionStorage.setItem('hub_demo_as', as); } catch {}
  const r = await api('/demo/enter', { as }); if (r.ok) await refresh(); return r;
}
