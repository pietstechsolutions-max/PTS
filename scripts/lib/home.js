// Home page sections for the Piets Technology Solutions website.
// Content follows BRIEF/FACTS.md only (no prices, no invented numbers).
import { SITE, LOCATIONS, esc, versionAssets } from './site.js';

/* Small inline icon set (24px, stroke = currentColor) */
const I = {
  camera: '<path d="M3 7h11a2 2 0 0 1 2 2v1l4-2.5v9L16 14v1a2 2 0 0 1-2 2H3z"/><circle cx="8.5" cy="12" r="2.5"/>',
  wifi: '<path d="M2 8.8a15 15 0 0 1 20 0"/><path d="M5 12.3a10 10 0 0 1 14 0"/><path d="M8.5 15.8a5 5 0 0 1 7 0"/><circle cx="12" cy="19" r="1.2" fill="currentColor"/>',
  cable: '<path d="M7 3v5a5 5 0 0 0 10 0V3"/><path d="M12 13v8"/><path d="M5 3h4M15 3h4"/>',
  door: '<rect x="5" y="3" width="14" height="18" rx="1.5"/><circle cx="15" cy="12.5" r="1" fill="currentColor"/><path d="M9 7h4"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z"/>',
  pos: '<rect x="4" y="3" width="16" height="11" rx="2"/><path d="M8 18h8M12 14v4M6 21h12"/>',
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
  hub: '<rect x="3" y="4" width="18" height="6" rx="1.5"/><rect x="3" y="14" width="18" height="6" rx="1.5"/><circle cx="7" cy="7" r=".8" fill="currentColor"/><circle cx="7" cy="17" r=".8" fill="currentColor"/>',
  check: '<path d="M5 13l4 4L19 7"/>',
  x: '<path d="M7 7l10 10M17 7 7 17"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  shield: '<path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  browser: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01"/>',
  portal: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
};
export const ico = (name, size = 24) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[name] || ''}</svg>`;

/* ---------- Hero: headline + "Describe your project" box + animated hub ---------- */
function hubDiagram() {
  const nodes = [
    { key: 'cameras', label: 'Cameras', icon: 'camera', x: 200, y: 52, tip: 'Camera install, service and repair' },
    { key: 'wifi', label: 'Wi-Fi', icon: 'wifi', x: 328, y: 126, tip: 'Business-grade networking' },
    { key: 'doors', label: 'Doors', icon: 'door', x: 328, y: 274, tip: 'Access control & intercoms' },
    { key: 'phones', label: 'Phones', icon: 'phone', x: 200, y: 348, tip: 'VoIP phone systems' },
    { key: 'pos', label: 'POS', icon: 'pos', x: 72, y: 274, tip: 'POS & payment terminals' },
    { key: 'smart', label: 'Smart Home', icon: 'home', x: 72, y: 126, tip: 'Local smart home automation' },
  ];
  const lines = nodes.map((n, i) => `<path id="hubpath-${n.key}" class="hub__line" d="M200 200 L${n.x} ${n.y}"/>
      <circle class="hub__pulse" r="4"><animateMotion dur="${2.6 + i * 0.35}s" begin="${i * 0.4}s" repeatCount="indefinite"><mpath href="#hubpath-${n.key}"/></animateMotion></circle>`).join('\n      ');
  const sats = nodes.map((n, i) => `<g class="hub__node" style="--d:${i * 0.5}s" tabindex="0" role="img" aria-label="${esc(n.label)}: ${esc(n.tip)}">
        <circle class="hub__ring" cx="${n.x}" cy="${n.y}" r="30"/>
        <svg x="${n.x - 12}" y="${n.y - 12}" width="24" height="24" viewBox="0 0 24 24" class="hub__icon" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${I[n.icon]}</svg>
        <text x="${n.x}" y="${n.y + (n.y > 200 ? 50 : -42)}" text-anchor="middle" class="hub__label">${esc(n.label)}</text>
        <title>${esc(n.label)} — ${esc(n.tip)}</title>
      </g>`).join('\n      ');
  return `<svg class="hub" viewBox="0 0 400 400" role="img" aria-labelledby="hub-title">
      <title id="hub-title">One Piets hub connects cameras, Wi-Fi, doors, phones, POS and smart home</title>
      <defs>
        <radialGradient id="hubGlow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#00E5FF" stop-opacity=".45"/><stop offset="1" stop-color="#00E5FF" stop-opacity="0"/></radialGradient>
        <linearGradient id="hubGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#02D7F5"/><stop offset=".55" stop-color="#016FD6"/><stop offset="1" stop-color="#7A3DFF"/></linearGradient>
      </defs>
      <circle cx="200" cy="200" r="150" class="hub__orbit"/>
      <circle cx="200" cy="200" r="95" class="hub__orbit hub__orbit--inner"/>
      ${lines}
      <circle cx="200" cy="200" r="90" fill="url(#hubGlow)"/>
      <g class="hub__core" tabindex="0" role="img" aria-label="Piets hub: one system, one partner">
        <circle cx="200" cy="200" r="46" fill="url(#hubGrad)"/>
        <circle cx="200" cy="200" r="46" class="hub__core-ring"/>
        <svg x="184" y="176" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${I.hub}</svg>
        <text x="200" y="226" text-anchor="middle" class="hub__core-label">PIETS HUB</text>
      </g>
      ${sats}
    </svg>`;
}

export function heroSection() {
  const chips = ['8 cameras for my restaurant in Hauppauge', 'New Wi-Fi for a 2-floor office', 'Door fobs for a dental office', 'POS + kitchen printers for a pizzeria'];
  return `
<section class="hero">
  <div class="hero__bg" aria-hidden="true"></div>
  <canvas class="hero__fx" aria-hidden="true"></canvas>
  <div class="wrap hero__grid">
    <div class="hero__copy">
      <div class="pill"><span class="pill__dot"></span>${esc(SITE.clientLine)}</div>
      <h1>Security, networks &amp; building tech — <span class="grad-text">one partner</span> for New York.</h1>
      <p class="hero__lead">Cameras, Wi-Fi, cabling, access control, phones, POS and smart home — designed, installed and supported by the person who quotes your job.</p>
      <div class="btn-row">
        <a href="/plan.html" class="btn btn-primary btn-lg">Book a free demo ${ico('arrow', 18)}</a>
        <a href="tel:${SITE.phoneE164}" class="btn btn-ghost btn-lg">${ico('phone', 18)} Call ${SITE.phone}</a>
      </div>
      <ul class="hero__promises">
        <li>${ico('check', 18)} Licensed &amp; insured</li>
        <li>${ico('check', 18)} Free demos</li>
        <li>${ico('check', 18)} No required cloud fees</li>
      </ul>

      <div class="smartbox" data-smartbox>
        <label class="smartbox__label" for="hero-textarea">${ico('spark', 18)} Describe your project — we'll build your plan</label>
        <textarea id="hero-textarea" rows="2" placeholder="e.g. 8 cameras and new Wi-Fi for my restaurant in Hauppauge"></textarea>
        <div class="smartbox__row">
          <div class="smartbox__chips">
            ${chips.map(c => `<button type="button" class="example-chip">${esc(c)}</button>`).join('\n            ')}
          </div>
          <button type="button" class="btn btn-primary" data-build-plan>Build my plan ${ico('arrow', 18)}</button>
        </div>
        <div class="hero-reco" data-reco aria-live="polite"></div>
      </div>
    </div>
    <div class="hero__visual">
      <div class="hero__stage" role="img" aria-label="The Piets Hub connected to a TV running the Piet Box, a 4K camera monitor, a computer with the IT support dashboard and a phone with the Piets camera app">
      <svg class="hero__links" viewBox="0 0 1000 1040" aria-hidden="true" focusable="false">
        <path id="hl1" d="M500 540 L770 120"/><path id="hl2" d="M500 540 L150 125"/><path id="hl3" d="M500 540 L160 880"/><path id="hl4" d="M500 540 L880 790"/>
        <circle r="4"><animateMotion dur="3.2s" repeatCount="indefinite"><mpath href="#hl1"/></animateMotion></circle>
        <circle r="4"><animateMotion dur="3.8s" begin="0.6s" repeatCount="indefinite"><mpath href="#hl2"/></animateMotion></circle>
        <circle r="4"><animateMotion dur="3.5s" begin="1.1s" repeatCount="indefinite"><mpath href="#hl3"/></animateMotion></circle>
        <circle r="4"><animateMotion dur="4.1s" begin="1.7s" repeatCount="indefinite"><mpath href="#hl4"/></animateMotion></circle>
      </svg>
      ${hubDiagram()}
      <div class="dev dev--tv" aria-hidden="true">
        <div class="tv"><div class="tv__screen"><div class="scr scr--tv" data-w="1092" data-h="614">
          <div class="tvslide is-on"><div class="k">The Piet Box</div><div class="t">Your TV, working for you.</div><div class="s">Menu boards, promos, a photo wall your customers fill and scan-to-advertise. Plug it in, Piets runs it.</div></div><div class="tvslide tvslide--photo"><div class="ph" style="background-image:url(/assets/photos/apps/piet-box.jpg)"></div><div class="k">The Piet Box</div><div class="t">Any TV becomes a menu board, ad screen and photo wall.</div><div class="s">Changed remotely. No router changes, no port forwarding.</div></div><div class="tvslide tvslide--photo"><div class="ph" style="background-image:url(/assets/photos/apps/site-studio.jpg)"></div><div class="k">Websites by Piets</div><div class="t">See a demo of your new website in about a minute.</div><div class="s">Real copy for your business, hero scenes for your trade, seven languages.</div></div><div class="tvslide tvslide--photo"><div class="ph" style="background-image:url(/assets/photos/apps/fieldhq-portal.jpg)"></div><div class="k">Field HQ</div><div class="t">Every Piets job in one place.</div><div class="s">Quotes to approve, visits, photos, invoices and messages. Partners and resellers get their own portal.</div></div><div class="tvslide tvslide--photo"><div class="ph" style="background-image:url(/assets/photos/apps/marinavue.jpg)"></div><div class="k">Pietvue Apps</div><div class="t">MarinaVue &middot; StableVue &middot; PuppyVue</div><div class="s">Live cameras and the software that runs marinas, barns and dog businesses.</div></div><div class="tvslide"><div class="k">Advertise here</div><div class="t">Your business on this TV</div><div class="ad"><div class="qr"><i></i></div><div class="s">Scan the code, ask for an ad. Piets sets it up and runs it for you.</div></div></div>
          <div class="tv__bar"><b>PIETS <span>TECHNOLOGY SOLUTIONS</span></b><div class="tv__dots"><i class="on"></i><i></i><i></i><i></i><i></i><i></i></div><div class="qr"><i></i></div><div class="by">Screen by Piets<b>631-871-5957</b></div></div>
        </div></div><div class="tv__stand"></div><img class="tv__box" src="/assets/photos/pietbox-device.png" alt="" width="640" height="348"></div>
        <span class="dev__tag"><i></i>Piet Box · your TV</span>
      </div>
      <div class="dev dev--nvr" aria-hidden="true">
        <div class="mon"><div class="mon__screen"><div class="scr scr--nvr" data-w="1280" data-h="800">
          <div class="nvr__top"><svg viewBox="0 0 120 120" width="30" height="30" aria-hidden="true"><rect width="120" height="120" rx="18" fill="#011F5D"/><rect x="26" y="22" width="14" height="76" rx="4" fill="#fff"/><defs><linearGradient id="hmknv" x1="0" x2="1"><stop offset="0" stop-color="#00FFFF"/><stop offset="1" stop-color="#016FD6"/></linearGradient></defs><rect x="44" y="22" width="52" height="11" rx="5.5" fill="url(#hmknv)"/><rect x="44" y="39" width="44" height="11" rx="5.5" fill="url(#hmknv)"/><rect x="44" y="56" width="52" height="11" rx="5.5" fill="url(#hmknv)"/><rect x="44" y="76" width="30" height="8" rx="4" fill="#02D7F5" opacity=".55"/><rect x="44" y="90" width="18" height="8" rx="4" fill="#02D7F5" opacity=".3"/></svg>PIETS <span style="color:#02D7F5">&nbsp;NVR</span><small>RECORDER · 4K</small><div class="pills"><span class="on">LIVE</span><span>PLAYBACK</span><span>PEOPLE</span><span>VEHICLES</span></div></div>
          <div class="nvr__grid"><div class="camtile camtile--1"><img src="/assets/photos/cam-frontdoor-day.jpg" alt="" width="1050" height="600"><div class="scan"></div><span class="rec"><i></i>REC</span><span class="ts js-clock">02:41:07</span><div class="lbl"><span>CH1 · FRONT DOOR</span><span>4K · COLOR</span></div></div><div class="camtile camtile--2"><img src="/assets/photos/cam-driveway-night.jpg" alt="" width="1050" height="600"><div class="scan"></div><span class="rec"><i></i>REC</span><span class="ts js-clock">02:41:07</span><div class="det"></div><div class="lbl"><span>CH2 · DRIVEWAY</span><span>4K · IR</span></div></div><div class="camtile camtile--3"><img src="/assets/photos/cam-register.jpg" alt="" width="1050" height="600"><div class="scan"></div><span class="rec"><i></i>REC</span><span class="ts js-clock">02:41:07</span><div class="lbl"><span>CH3 · REGISTER</span><span>4K · COLOR</span></div></div><div class="camtile camtile--4"><img src="/assets/photos/cam-backlot-night.jpg" alt="" width="1050" height="600"><div class="scan"></div><span class="rec"><i></i>REC</span><span class="ts js-clock">02:41:07</span><div class="det"></div><div class="lbl"><span>CH4 · BACK LOT</span><span>4K · COLOR</span></div></div></div>
          <div class="nvr__bot"><span class="ok">● ALL CAMERAS ONLINE</span><span>RECORDING · LOCAL · NO CLOUD FEES</span><span class="clock js-date">OCT 09 2026 · <span class="js-clock">02:41:07</span></span></div>
        </div></div><div class="mon__stand"></div></div>
        <span class="dev__tag"><i></i>Cameras · 4K · no cloud fees</span>
      </div>
      <div class="dev dev--laptop" aria-hidden="true">
        <div class="laptop"><div class="laptop__screen"><div class="scr scr--lap" data-w="1152" data-h="720">
          <aside class="lap__side"><div class="lap__brand"><svg viewBox="0 0 120 120" width="34" height="34" aria-hidden="true"><rect width="120" height="120" rx="18" fill="#011F5D"/><rect x="26" y="22" width="14" height="76" rx="4" fill="#fff"/><defs><linearGradient id="hmklp" x1="0" x2="1"><stop offset="0" stop-color="#00FFFF"/><stop offset="1" stop-color="#016FD6"/></linearGradient></defs><rect x="44" y="22" width="52" height="11" rx="5.5" fill="url(#hmklp)"/><rect x="44" y="39" width="44" height="11" rx="5.5" fill="url(#hmklp)"/><rect x="44" y="56" width="52" height="11" rx="5.5" fill="url(#hmklp)"/><rect x="44" y="76" width="30" height="8" rx="4" fill="#02D7F5" opacity=".55"/><rect x="44" y="90" width="18" height="8" rx="4" fill="#02D7F5" opacity=".3"/></svg><span>PIETS<small>IT SUPPORT HQ</small></span></div><div class="lap__nav"><span class=""><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>Overview</span><span class="on"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="10" rx="1.5"/><path d="M2 19h20"/></svg>Computers</span><span class=""><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/></svg>Printers</span><span class=""><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 8.8a15 15 0 0 1 20 0"/><path d="M5 12.3a10 10 0 0 1 14 0"/><path d="M8.5 15.8a5 5 0 0 1 7 0"/><circle cx="12" cy="19" r="1.2" fill="currentColor"/></svg>Network</span><span class=""><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h11a2 2 0 0 1 2 2v1l4-2.5v9L16 14v1a2 2 0 0 1-2 2H3z"/><circle cx="8.5" cy="12" r="2.5"/></svg>Cameras</span><span class=""><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8"/><path d="M10 8l2 2-2 2M13 12h2"/></svg>Remote Help</span></div>
            <div class="lap__call"><small>24/7 SUPPORT</small><b>631-871-5957</b></div></aside>
          <main class="lap__main">
            <div class="lap__head"><div><small>SAMPLE OFFICE · TODAY</small><h4>Everything is <em>running.</em></h4></div><span class="lap__btn">Start remote session</span></div>
            <div class="lap__cards"><div class="lap__card"><div class="row"><span class="ic"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/></svg></span><span class="dot"></span></div><b>Printers</b><span>3 online · toner OK</span></div><div class="lap__card"><div class="row"><span class="ic"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="10" rx="1.5"/><path d="M2 19h20"/></svg></span><span class="dot"></span></div><b>Computers</b><span>12 healthy · updates done</span></div><div class="lap__card"><div class="row"><span class="ic"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8"/><path d="M10 8l2 2-2 2M13 12h2"/></svg></span><span class="dot"></span></div><b>Remote Support</b><span>session running</span></div><div class="lap__card"><div class="row"><span class="ic"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 18a5 5 0 0 1-.9-9.9A6 6 0 0 1 17.6 7 4.5 4.5 0 0 1 17.5 18z"/><path d="M12 16v-5M9.5 13.5 12 11l2.5 2.5"/></svg></span><span class="dot"></span></div><b>Backups</b><span>last night · verified</span></div><div class="lap__card"><div class="row"><span class="ic"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 8.8a15 15 0 0 1 20 0"/><path d="M5 12.3a10 10 0 0 1 14 0"/><path d="M8.5 15.8a5 5 0 0 1 7 0"/><circle cx="12" cy="19" r="1.2" fill="currentColor"/></svg></span><span class="dot"></span></div><b>Wi-Fi</b><span>3 access points · all up</span></div><div class="lap__card"><div class="row"><span class="ic"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z"/><path d="M9 12l2 2 4-4"/></svg></span><span class="dot"></span></div><b>Security</b><span>firewall + antivirus on</span></div></div>
            <div class="lap__panels">
              <div class="lap__panel"><small>PRINTERS</small>
                <div class="lap__line"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#016FD6" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/></svg><div><b>Front desk · laser</b><span>wireless · toner OK</span></div><span class="st">Online</span></div>
                <div class="lap__line"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#016FD6" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/></svg><div><b>Back office · color</b><span>wired · paper OK</span></div><span class="st busy js-print">Printing</span></div>
                <div class="lap__line"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#016FD6" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 18a5 5 0 0 1-.9-9.9A6 6 0 0 1 17.6 7 4.5 4.5 0 0 1 17.5 18z"/><path d="M12 16v-5M9.5 13.5 12 11l2.5 2.5"/></svg><div><b>Nightly backup</b><span>verifying files</span></div><span class="st busy">Running</span></div>
                <div class="lap__bar"><i></i></div>
              </div>
              <div class="lap__panel lap__remote"><small>REMOTE SUPPORT · LIVE</small><b>Piets is fixing the front desk PC</b><p>You watch everything on screen. Nothing happens without your OK.</p><div class="live"><i></i>RUSTDESK · <span class="js-timer">00:04:12</span></div></div>
            </div>
          </main>
        </div></div><div class="laptop__base"></div></div>
        <span class="dev__tag"><i></i>Computers · printers · remote help</span>
      </div>
      <div class="dev dev--phone" aria-hidden="true">
        <div class="phone"><div class="phone__frame"><div class="phone__island"></div><div class="phone__screen"><div class="scr scr--ph" data-w="390" data-h="844">
          <div class="ph__status"><span class="js-clock-short">2:41</span><span class="mono" style="font-size:10px;letter-spacing:.1em">5G ▮▮▮</span></div>
          <div class="ph__brand"><svg viewBox="0 0 120 120" width="40" height="40" aria-hidden="true"><rect width="120" height="120" rx="18" fill="#011F5D"/><rect x="26" y="22" width="14" height="76" rx="4" fill="#fff"/><defs><linearGradient id="hmkph" x1="0" x2="1"><stop offset="0" stop-color="#00FFFF"/><stop offset="1" stop-color="#016FD6"/></linearGradient></defs><rect x="44" y="22" width="52" height="11" rx="5.5" fill="url(#hmkph)"/><rect x="44" y="39" width="44" height="11" rx="5.5" fill="url(#hmkph)"/><rect x="44" y="56" width="52" height="11" rx="5.5" fill="url(#hmkph)"/><rect x="44" y="76" width="30" height="8" rx="4" fill="#02D7F5" opacity=".55"/><rect x="44" y="90" width="18" height="8" rx="4" fill="#02D7F5" opacity=".3"/></svg><div><b>PIETS <span>CAMERAS</span></b><small>YOUR HOME · LIVE</small></div></div>
          <div class="ph__pills"><span class="on">Live · 4 cameras</span><span>Playback</span><span>Alerts</span></div>
          <div class="ph__grid"><div class="camtile camtile--1"><img src="/assets/photos/cam-frontdoor-day.jpg" alt="" width="1050" height="600"><div class="scan"></div><span class="rec"><i></i>REC</span><span class="ts js-clock">02:41:07</span><div class="lbl"><span>CAM 1 · FRONT DOOR</span><span>4K · COLOR</span></div></div><div class="camtile camtile--2"><img src="/assets/photos/cam-driveway-night.jpg" alt="" width="1050" height="600"><div class="scan"></div><span class="rec"><i></i>REC</span><span class="ts js-clock">02:41:07</span><div class="lbl"><span>CAM 2 · DRIVEWAY</span><span>4K · IR</span></div></div><div class="camtile camtile--3"><img src="/assets/photos/cam-register.jpg" alt="" width="1050" height="600"><div class="scan"></div><span class="rec"><i></i>REC</span><span class="ts js-clock">02:41:07</span><div class="lbl"><span>CAM 3 · REGISTER</span><span>4K · COLOR</span></div></div><div class="camtile camtile--4"><img src="/assets/photos/cam-backlot-night.jpg" alt="" width="1050" height="600"><div class="scan"></div><span class="rec"><i></i>REC</span><span class="ts js-clock">02:41:07</span><div class="lbl"><span>CAM 4 · BACK LOT</span><span>4K · COLOR</span></div></div></div>
          <div class="ph__alert"><span class="ic"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#021033" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg></span><div><b>Motion · Driveway</b><span>Person detected · clip saved</span></div><em>VIEW</em></div>
          <div class="ph__alert ph__alert--door"><span class="ic"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="1.5"/><circle cx="15" cy="12.5" r="1" fill="currentColor"/><path d="M9 7h4"/></svg></span><div><b>Front door · unlocked</b><span>From your phone · re-locked</span></div><em>LOG</em></div>
          <div class="ph__apps"><small>YOUR PIETS APPS</small><div><span><i><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#7ff3ff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17h18l-2 3H5z"/><path d="M5 17l1-6h12l1 6"/><path d="M12 4v7"/><path d="M12 4l5 7H7z"/></svg></i>MarinaVue</span><span><i><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#7ff3ff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 20v-6l3-5 4-3 5 1 3 4-2 1-2-2-1 3v7"/><path d="M9 20v-5"/></svg></i>StableVue</span><span><i><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#7ff3ff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="2"/><circle cx="16" cy="8" r="2"/><circle cx="5" cy="13" r="2"/><circle cx="19" cy="13" r="2"/><path d="M12 11c-3 0-5 3-5 5.5S9 20 12 20s5-1 5-3.5-2-5.5-5-5.5z"/></svg></i>PuppyVue</span><span><i><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#7ff3ff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/></svg></i>Piet Box</span><span><i><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#7ff3ff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg></i>Field HQ</span></div></div>
          <div class="ph__nav"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#02D7F5" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h11a2 2 0 0 1 2 2v1l4-2.5v9L16 14v1a2 2 0 0 1-2 2H3z"/><circle cx="8.5" cy="12" r="2.5"/></svg><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 8.8a15 15 0 0 1 20 0"/><path d="M5 12.3a10 10 0 0 1 14 0"/><path d="M8.5 15.8a5 5 0 0 1 7 0"/><circle cx="12" cy="19" r="1.2" fill="currentColor"/></svg><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="1.5"/><circle cx="15" cy="12.5" r="1" fill="currentColor"/><path d="M9 7h4"/></svg><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z"/><path d="M9 12l2 2 4-4"/></svg><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg></div><div class="ph__home"></div>
        </div></div><div class="phone__glare"></div></div></div>
        <span class="dev__tag"><i></i>Your apps · live cameras</span>
      </div>
      </div>
    </div>
  </div>
</section>
${versionAssets('<script src="/assets/js/hero-fx.js" defer></script>')}`;
}

export function worksWith() {
  const items = ['All major camera brands', 'Smart Home', 'Remote Support', 'Cat6 / Cat6A & fiber', 'VoIP', 'POS & payment terminals', 'Access Control', 'Digital menu boards'];
  const run = items.map(t => `<span>${esc(t)}</span><i></i>`).join('');
  return `
<section class="works-with" aria-label="Systems we work with">
  <div class="works-with__label">Works with</div>
  <div class="marquee"><div class="marquee__track" aria-hidden="true"><div class="marquee__run">${run}${run}</div><div class="marquee__run">${run}${run}</div></div>
  <p class="sr-only">${items.map(esc).join(', ')}</p></div>
</section>`;
}

export function statsBand() {
  const stats = [
    { v: '24/7', label: 'Support by phone & text' },
    { v: '13', count: 13, label: 'Services under one roof' },
    { v: '4', count: 4, label: 'On-site service regions' },
    { v: '0', count: 0, label: 'Required cloud fees' },
  ];
  return `
<section class="stats">
  <div class="wrap stats__grid">
    ${stats.map(s => `<div class="stat"><span class="stat__value"${s.count !== undefined ? ` data-count="${s.count}"` : ''}>${s.v}</span><span class="stat__label">${esc(s.label)}</span></div>`).join('\n    ')}
  </div>
</section>`;
}

export function servicesBlock() {
  const services = [
    { id: 'security-cameras', name: 'Security Cameras', icon: 'camera', text: 'IP camera systems with 4K options, night vision and viewing from your phone.' },
    { id: 'networking-wifi', name: 'Networking & Wi-Fi', icon: 'wifi', text: 'Business-grade access points, routers and switches. Dead zones gone, guest networks done right.' },
    { id: 'structured-cabling', name: 'Structured Cabling', icon: 'cable', text: 'Cat6/Cat6A and fiber — labeled, tested and documented, for new builds and retrofits.' },
    { id: 'access-control', name: 'Access Control & Intercoms', icon: 'door', text: 'Keypads, fobs, mobile credentials and video intercoms for offices and multi-family doors.' },
    { id: 'ip-phones', name: 'Business Phones (VoIP)', icon: 'phone', text: 'Auto-attendants, call routing, mobile apps and voicemail-to-email.' },
    { id: 'pos', name: 'POS & Merchant', icon: 'pos', text: 'Restaurant and retail POS, payment terminals, kitchen printers and the network behind them.' },
  ];
  return `
<section class="section" id="services">
  <div class="wrap">
    <div class="section-head">
      <div class="eyebrow">What we do</div>
      <h2>One partner for every wire and signal.</h2>
      <p>Thirteen services, one point of contact. Here are the six most requested — <a href="/services.html">see all services</a>.</p>
    </div>
    <div class="card-grid">
      ${services.map(s => `<article class="card service-card">
        <div class="icon-tile">${ico(s.icon)}</div>
        <h3>${esc(s.name)}</h3>
        <p>${esc(s.text)}</p>
        <a href="/plan.html?service=${s.id}" class="card-link">Plan this ${ico('arrow', 16)}</a>
      </article>`).join('\n      ')}
    </div>
  </div>
</section>`;
}

export function industryTabs() {
  const industries = [
    { id: 'restaurants', name: 'Restaurants', text: 'Our biggest segment. POS and payment terminals, kitchen printers, digital menu boards, cameras over the register and back door, and Wi-Fi that holds up during the rush. Ghost kitchens too.', chips: ['POS & terminals', 'Kitchen printers', 'TV menu boards', 'Cameras', 'Guest Wi-Fi'] },
    { id: 'offices', name: 'Offices & retail', text: 'A clean network closet, Wi-Fi with no dead zones, VoIP phones, door access and cameras — one installer, one point of contact.', chips: ['Networking', 'VoIP phones', 'Access Control', 'Cameras', 'IT support'] },
    { id: 'property', name: 'Property managers', text: 'Video intercoms, fob access, common-area cameras and building Wi-Fi for multi-family and commercial buildings.', chips: ['Video intercoms', 'Fob access', 'Common-area cameras', 'Building Wi-Fi'] },
    { id: 'builders', name: 'Builders & GCs', text: 'Your low-voltage partner on new builds and renovations: structured cabling, camera and access pre-wire, network rough-in and finish.', chips: ['Structured Cabling', 'Pre-wire', 'Network rough-in', 'Cameras & access'] },
    { id: 'medical', name: 'Dental & medical', text: 'Secure, separated networks for front desk and equipment, door access for staff areas, phones and cameras.', chips: ['Separated networks', 'Door access', 'VoIP phones', 'Cameras'] },
    { id: 'auto', name: 'Auto shops', text: 'Cameras over bays, lots and the front counter, Wi-Fi for the office and waiting room, and phones that reach you in the shop.', chips: ['Bay & lot cameras', 'Office Wi-Fi', 'Business phones', 'View from your phone'] },
    { id: 'stores', name: 'Stores & bodegas', text: 'Convenience stores, bodegas and liquor stores: cameras over registers, doors and aisles, POS and card terminals, and remote viewing from your phone.', chips: ['Register cameras', 'POS & card terminals', 'Remote viewing', 'Reliable network'] },
    { id: 'homes', name: 'Homes', text: 'Whole-home Wi-Fi, camera systems you view from your phone, and local, private smart home automation with no required cloud fees.', chips: ['Whole-home Wi-Fi', 'Cameras', 'Smart Home', 'Smart locks'] },
  ];
  return `
<section class="section section--mist" id="industries">
  <div class="wrap">
    <div class="section-head section-head--center">
      <div class="eyebrow">Built for how you work</div>
      <h2>Pick your industry.</h2>
    </div>
    <div class="tabs-container">
      <div class="tabs" role="tablist" aria-label="Industries">
        ${industries.map((ind, i) => `<button class="tab-btn${i === 0 ? ' active' : ''}" type="button" role="tab" id="tab-${ind.id}" aria-controls="panel-${ind.id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${esc(ind.name)}</button>`).join('\n        ')}
      </div>
      ${industries.map((ind, i) => `<div class="tab-panel" role="tabpanel" id="panel-${ind.id}" aria-labelledby="tab-${ind.id}"${i === 0 ? '' : ' hidden'}>
        <div class="tab-panel__text">
          <h3>${esc(ind.name)}</h3>
          <p>${esc(ind.text)}</p>
          <a href="/plan.html" class="btn btn-primary">Get a tailored plan ${ico('arrow', 18)}</a>
        </div>
        <ul class="tab-panel__chips">${ind.chips.map(c => `<li>${ico('check', 16)} ${esc(c)}</li>`).join('')}</ul>
      </div>`).join('\n      ')}
    </div>
  </div>
</section>`;
}

export function commercialBand() {
  return `
<section class="band">
  <div class="band__glow" aria-hidden="true"></div>
  <div class="wrap band__inner">
    <div>
      <div class="eyebrow eyebrow--light">Commercial · Property managers · Builders</div>
      <h2>Bigger building? Multiple sites? One low-voltage partner.</h2>
      <p>Cameras, access, cabling, Wi-Fi and phones planned together — so nothing gets lost between vendors.</p>
    </div>
    <a href="/commercial.html" class="btn btn-primary btn-lg">Explore commercial ${ico('arrow', 18)}</a>
  </div>
</section>`;
}

export function compareBlock() {
  const bad = ['A different company for cameras, Wi-Fi and phones', 'Nobody owns the problem when something breaks', 'Separate bills, contacts and schedules', 'Finger-pointing between vendors'];
  const good = ['One partner for every low-voltage system', 'You deal directly with the installer', 'One contact, one plan, one schedule', 'Clean, labeled installs with 24/7 support'];
  return `
<section class="section" id="compare">
  <div class="wrap">
    <div class="section-head section-head--center">
      <div class="eyebrow">Why one partner</div>
      <h2>Patchwork of vendors vs. one Piets system.</h2>
    </div>
    <div class="compare">
      <div class="compare__col compare__col--bad">
        <h3>Patchwork of vendors</h3>
        <ul>${bad.map(b => `<li>${ico('x', 18)} ${esc(b)}</li>`).join('')}</ul>
      </div>
      <div class="compare__col compare__col--good">
        <h3>One Piets system</h3>
        <ul>${good.map(g => `<li>${ico('check', 18)} ${esc(g)}</li>`).join('')}</ul>
      </div>
    </div>
  </div>
</section>`;
}

export function howItWorks() {
  const steps = [
    ['Free Walkthrough or Video Demo', 'We look at your space and your goals — in person or on a video call.'],
    ['Tailored Design & Quote', 'A plan built for your site: what goes where, and why. No one-size packages.'],
    ['Clean, Labeled Install', 'Neat runs, labeled cables and a documented system you can actually find your way around.'],
    ['Training & 24/7 Support', 'We show you how everything works. Questions later? Call or text any time.'],
  ];
  return `
<section class="section section--mist" id="how">
  <div class="wrap">
    <div class="section-head section-head--center">
      <div class="eyebrow">How it works</div>
      <h2>From first call to fully running.</h2>
    </div>
    <ol class="steps">
      ${steps.map(([t, d], i) => `<li class="step"><span class="step__num">${i + 1}</span><h3>${esc(t)}</h3><p>${esc(d)}</p></li>`).join('\n      ')}
    </ol>
  </div>
</section>`;
}

export function coverageTeaser() {
  return `
<section class="section" id="coverage-teaser">
  <div class="wrap">
    <div class="feature-panel">
      <div class="feature-panel__copy">
        <div class="eyebrow eyebrow--light">Free tool</div>
        <h2>See your camera coverage before a single wire is run.</h2>
        <p>Pick a floor plan, drop cameras, aim them and watch the coverage fill in. Send the layout to us and we'll confirm it on a free walkthrough.</p>
        <a href="/design-studio.html?mode=coverage#studio" class="btn btn-primary btn-lg">Open the Coverage Planner ${ico('arrow', 18)}</a>
      </div>
      <div class="feature-panel__visual" aria-hidden="true">
        <svg viewBox="0 0 360 260" class="mini-plan">
          <rect x="20" y="20" width="320" height="220" rx="6" class="mini-plan__wall"/>
          <path d="M20 130 H150 M210 20 V100 M210 150 V240" class="mini-plan__wall"/>
          <path d="M70 240 h40" class="mini-plan__door"/>
          <path class="mini-plan__cone c1" d="M30 30 L160 70 L90 150 Z"/>
          <path class="mini-plan__cone c2" d="M330 30 L210 60 L270 160 Z"/>
          <path class="mini-plan__cone c3" d="M330 230 L220 200 L280 150 Z"/>
          <path class="mini-plan__cone c4" d="M30 230 L140 170 L120 240 Z"/>
          <circle cx="30" cy="30" r="7" class="mini-plan__cam"/><circle cx="330" cy="30" r="7" class="mini-plan__cam"/>
          <circle cx="330" cy="230" r="7" class="mini-plan__cam"/><circle cx="30" cy="230" r="7" class="mini-plan__cam"/>
        </svg>
        <div class="mini-plan__badge"><strong>4</strong> cameras placed</div>
      </div>
    </div>
  </div>
</section>`;
}

export function plansBlock() {
  const plans = [
    { name: 'Basic', features: ['Remote monitoring of network & cameras', 'Monthly camera health check', '24/7 phone & remote support', 'Discounted on-site rates'] },
    { name: 'Pro', popular: true, features: ['Everything in Basic', 'Priority response, 24/7', 'Quarterly on-site checkup', 'Patching, backups & security updates', 'Vendor coordination (ISP, POS, phones)'] },
    { name: 'Business', features: ['Everything in Pro', '24/7 priority line', 'Monthly on-site visit', 'Camera, access control & phone system management', 'Custom SLA and reporting'] },
  ];
  return `
<section class="section section--mist" id="plans">
  <div class="wrap">
    <div class="section-head section-head--center">
      <div class="eyebrow">Optional managed plans</div>
      <h2>Stay ahead of problems.</h2>
      <p>Plans are optional — no contract required to get service. Every plan is quoted to your site.</p>
    </div>
    <div class="plans">
      ${plans.map(p => `<article class="plan${p.popular ? ' plan--popular' : ''}">
        ${p.popular ? '<span class="plan__badge">Most Popular</span>' : ''}
        <h3>${esc(p.name)}</h3>
        <p class="plan__price">Custom Quote</p>
        <ul>${p.features.map(f => `<li>${ico('check', 16)} ${esc(f)}</li>`).join('')}</ul>
        <a href="/plan.html?service=managed-services" class="btn ${p.popular ? 'btn-primary' : 'btn-outline'}">Ask for Pricing</a>
      </article>`).join('\n      ')}
    </div>
  </div>
</section>`;
}

export function brochureGate() {
  return `
<section class="section" id="brochure">
  <div class="wrap">
    <div class="gate">
      <div class="gate__copy">
        <div class="icon-tile icon-tile--lg">${ico('home', 28)}</div>
        <div class="eyebrow">Smart home brochure</div>
        <h2>Get the Smart Home brochure.</h2>
        <p>Local, private automation for lights, locks, thermostats, shades and cameras — with no required cloud fees.</p>
      </div>
      <div class="gate__form">
        <form class="form" data-gate action="/api/leads" method="post" novalidate>
          <input type="hidden" name="website" tabindex="-1" autocomplete="off" class="hp-input" aria-hidden="true">
          <div class="field"><label for="brochure-name">Name *</label><input id="brochure-name" name="name" type="text" required autocomplete="name"></div>
          <div class="field"><label for="brochure-phone">Phone *</label><input id="brochure-phone" name="phone" type="tel" required autocomplete="tel" inputmode="tel"></div>
          <div class="field"><label for="brochure-email">Email *</label><input id="brochure-email" name="email" type="email" required autocomplete="email"></div>
          <button class="btn btn-primary btn-block" type="submit">Get the Brochure</button>
          <div class="form-msg" role="status" aria-live="polite"></div>
        </form>
        <a class="btn btn-outline btn-block gate__download" data-gate-link href="/assets/docs/Piets_Home_Assistant_Brochure.pdf" download style="display:none">Download the brochure (PDF)</a>
      </div>
    </div>
  </div>
</section>`;
}

export function reviewsSlot() {
  return `
<section class="section section--tight" id="references">
  <div class="wrap">
    <div class="refs">
      <div>${ico('shield', 28)}</div>
      <div>
        <h2>References available on request.</h2>
        <p>Grown by word of mouth. Ask us for references from jobs like yours — we're happy to connect you.</p>
      </div>
      <a class="btn btn-outline" href="sms:+16318715957?body=Hi%2C%20I%E2%80%99d%20like%20a%20reference">Ask for references</a>
    </div>
  </div>
</section>`;
}

export function areasBlock() {
  return `
<section class="section" id="service-area">
  <div class="wrap">
    <div class="section-head">
      <div class="eyebrow">Service area</div>
      <h2>Based in Suffolk County. Serving New York.</h2>
      <p>On-site across Long Island, NYC, the Hudson Valley and the Johnstown / Capital Region. Remote support anywhere.</p>
    </div>
    <div class="areas">
      ${LOCATIONS.map(l => `<a class="area" href="/locations/${l.slug}.html"><h3>${esc(l.name)}</h3><p>${esc(l.short)}</p><span class="card-link">See ${esc(l.name)} ${ico('arrow', 16)}</span></a>`).join('\n      ')}
    </div>
    <p class="note">Larger commercial projects anywhere in the US on request.</p>
  </div>
</section>`;
}

export function plannerSection(plannerHtml) {
  return `
<section class="section section--mist" id="plan-section">
  <div class="wrap wrap--narrow">
    ${plannerHtml}
  </div>
</section>`;
}

export const HOME_FAQ = [
  { q: 'Do you really answer 24/7?', a: "Yes — call or text 631-871-5957 any time. Questions? We're here 24/7." },
  { q: 'Is the demo really free?', a: 'Yes. We can walk you through a camera system, Wi-Fi upgrade or POS setup in person or on a video call, with no obligation. References are available on request.' },
  { q: 'Which areas do you cover?', a: 'Suffolk and Nassau County on Long Island, all five NYC boroughs, the Hudson Valley (Westchester, Putnam, Dutchess, Orange) and the Johnstown / Capital Region. Remote support is available anywhere, and larger commercial projects anywhere in the US on request.' },
  { q: 'What camera brands do you work with?', a: 'No single brand. We install professional IP cameras and recorders picked for your property, with 4K options, night vision and viewing from your phone, and no required monthly cloud fees. We also service and repair the major systems: Hikvision, Dahua, Lorex, Uniview, Reolink, Ubiquiti, Swann, Amcrest, Night Owl and more.' },
  { q: 'Do I need a monthly plan?', a: 'No. Managed plans are optional — no contract is required to get service. They are there for people who want remote monitoring, camera health checks and priority support.' },
  { q: 'How much does it cost?', a: 'Every job is quoted to your site — there are no one-size packages. Book a free demo and you get a tailored plan and quote.' },
  { q: 'What payment methods do you accept?', a: 'Zelle, Venmo, Cash App, cash or check at no extra charge; credit/debit card via a secure payment link (4% card processing fee).' },
  { q: 'What is the Piet Box?', a: 'A small box we plug into your router. It calls Piets, so we can watch your internet, Wi-Fi, cameras and registers 24/7, help remotely with your OK and add features without a visit. Try the free demo at /piet-box.' },
  { q: 'How does remote support work?', a: 'We use a free remote support tool. You open it, read us your ID, and we connect with your permission.' },
];

export function finalCta() {
  return `
<section class="final-cta">
  <div class="final-cta__glow" aria-hidden="true"></div>
  <div class="wrap final-cta__inner">
    <div class="eyebrow eyebrow--light">Ready when you are</div>
    <h2>Get a tailored plan — and a free demo.</h2>
    <p>Tell us about your project. You deal directly with the installer, start to finish.</p>
    <div class="btn-row btn-row--center">
      <a href="/plan.html" class="btn btn-primary btn-lg">Build my plan ${ico('arrow', 18)}</a>
      <a href="tel:${SITE.phoneE164}" class="btn btn-ghost btn-lg">Call ${SITE.phone}</a>
    </div>
  </div>
</section>`;
}

/* New products band: Piet Box, Website Studio, Field HQ client portal */
export function newFromPiets() {
  const card = (href, img, alt, tag, title, text, cta) => `<a class="demo-card" href="${href}">
      <span class="demo-card__shot"><img src="${img}" alt="${esc(alt)}" loading="lazy" width="1024" height="640"></span>
      <span class="demo-card__body"><span class="nfp__tag">${tag}</span><h3>${title}</h3><p>${text}</p><span class="nfp__go">${cta} ${ico('arrow', 16)}</span></span></a>`;
  return `
<section class="section nfp" id="demos">
  <div class="wrap">
    <div class="section-head"><div class="eyebrow">Live demos · free · no sign-up</div><h2>Try what Piets builds, right here</h2><p>Every demo runs in your browser with sample data. Takes about a minute each.</p></div>
    <div class="demo-grid">
      ${card('/websites', '/assets/photos/apps/site-studio.jpg', 'The Piets website demo builder', 'Website Demo Builder', 'See your new website before you pay a dime.', 'Answer five questions, add your logo and photos, and watch a demo of your new site get built.', 'Build my free website demo')}
      ${card('/piet-box#build', '/assets/photos/apps/piet-box.jpg', 'The Piet Box TV demo', 'The Piet Box · TV demo', 'Your TV, working for you.', 'Menu boards, promos, a photo wall your customers fill by QR, and ads local businesses pay for. Build your screen and watch it run.', 'Build My Screen Demo')}
      ${card(SITE.portalLive ? '/portal' : '/apps#fieldhq', '/assets/photos/apps/fieldhq-portal.jpg', 'The Field HQ client portal tour', 'Field HQ · client portal', 'Your job, in one place.', 'Approve quotes, see visits and photos, pay invoices and message Piets from your phone. Click through the tour as the client or as the team.', SITE.portalLive ? 'Take the portal tour' : 'See the portal')}
    </div>
    <div class="demo-more">
      <div class="demo-more__apps">
        <a href="/apps#marinavue"><img src="/assets/photos/apps/marinavue.jpg" alt="MarinaVue" loading="lazy" width="1024" height="640"><span>MarinaVue</span><small>Marinas &amp; boatyards</small></a>
        <a href="/apps#stablevue"><img src="/assets/photos/apps/stablevue.jpg" alt="StableVue" loading="lazy" width="1024" height="640"><span>StableVue</span><small>Barns &amp; equestrian centers</small></a>
        <a href="/apps#puppyvue"><img src="/assets/photos/apps/puppyvue.jpg" alt="PuppyVue" loading="lazy" width="1024" height="640"><span>PuppyVue</span><small>Kennels, breeders &amp; daycare</small></a>
      </div>
      <a class="btn btn-ghost btn-lg" href="/apps">See everything Piets built ${ico('arrow', 18)}</a>
    </div>
    <p class="demo-more__partner">Resell any of this? <a href="/partners.html">Piets partner &amp; reseller program</a> — Piets installs, supports and bills; you track it in your own Field HQ portal.</p>
  </div>
</section>`;
}