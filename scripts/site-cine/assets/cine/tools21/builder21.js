/*! Piets Website Builder v21 (2026-12-06) - four short steps, then a real demo site built from the visitor's own answers and photos.
    Piets Technology Solutions - 631-871-5957 - pietstechsolutions.com
    The site itself is written by the Site Studio engine (assets/site-studio). This file is the new front door to it.
    Nothing is faked: the request really goes to the office (api/site-intake), and when it cannot, the page says so. */
(function () {
  'use strict';
  var root = document.getElementById('wb21'); if (!root) return;
  var SRC = (document.currentScript && document.currentScript.src) || '', BASE = SRC.replace(/builder21\.js.*$/, ''), ENG = BASE + '../../site-studio/';
  var FILES = ['trades.js', 'scenes.js', 'heroes-core.js', 'hero-photo.js', 'hero-plumbing.js', 'hero-xray.js', 'hero-auto.js', 'hero-shine.js', 'hero-cabinet.js', 'engine.js', 'studio-config.js'];
  var LIVE = /(^|\.)pietstechsolutions\.com$|\.vercel\.app$|^(localhost|127\.0\.0\.1)$/.test(location.hostname);   // same rule as the site's quote form: a review copy never pretends to send
  var KEY = 'piets-wb21', PHONE = '631-871-5957', STEPS = ['Your Business', 'What You Do', 'Your Photos', 'Send It'];
  var S = { step: 1, f: { lang: 'en' }, trade: '', services: [], own: [], logo: null, color: '', photos: [], copy: null, html: '', ai: false, sent: null, view: innerWidth < 760 ? 'phone' : 'computer', busy: false, asked: '' };
  var E, TR, CFG, ready = null, langWait = {};
  var $ = function (q) { return root.querySelector(q); }, $$ = function (q) { return [].slice.call(root.querySelectorAll(q)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var val = function (n) { return String(S.f[n] == null ? '' : S.f[n]).trim(); };

  function loadEngine() {
    if (ready) return ready;
    ready = FILES.reduce(function (p, f) { return p.then(function () { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = ENG + f; s.onload = ok; s.onerror = function () { no(new Error(f)); }; document.head.appendChild(s); }); }); }, Promise.resolve())
      .then(function () { E = window.PietsEngine; TR = window.PietsTrades.T; CFG = window.STUDIO_CONFIG || { tiers: [] }; if (!E || !TR) throw new Error('engine'); });
    ready.catch(function () { ready = null; });
    return ready;
  }
  function loadLang(code) {
    if (!code || code === 'en' || (window.PietsLang && window.PietsLang[code])) return Promise.resolve(true);
    return langWait[code] || (langWait[code] = new Promise(function (ok) { var s = document.createElement('script'); s.src = ENG + 'lang/' + code + '.js'; s.onload = function () { ok(true); }; s.onerror = function () { delete langWait[code]; ok(false); }; document.head.appendChild(s); setTimeout(function () { ok(!!(window.PietsLang && window.PietsLang[code])); }, 8000); }));
  }
  function keep() { try { localStorage.setItem(KEY, JSON.stringify({ step: Math.min(S.step, 4), f: S.f, trade: S.trade, services: S.services, own: S.own })); } catch (e) {} }
  function back() { try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && o.f) { S.f = o.f; S.trade = o.trade || ''; S.services = o.services || []; S.own = o.own || []; S.step = Math.min(4, Math.max(1, o.step | 0)); } } catch (e) {} }

  /* ---------- pictures are shrunk on the device before anything is sent ---------- */
  function readImg(file, max, type, q) {
    return new Promise(function (res, rej) {
      if (!file || !/^image\//.test(file.type)) return rej(new Error('Not a picture'));
      if (file.size > 25 * 1024 * 1024) return rej(new Error('Picture too big'));
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var s = Math.min(1, max / Math.max(im.width, im.height)), w = Math.max(1, Math.round(im.width * s)), h = Math.max(1, Math.round(im.height * s)), c = document.createElement('canvas'), x = c.getContext('2d');
        c.width = w; c.height = h; if (type === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); } x.drawImage(im, 0, 0, w, h); URL.revokeObjectURL(url);
        res({ data: c.toDataURL(type, q), canvas: c });
      };
      im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('Could not open it')); }; im.src = url;
    });
  }
  function brandColor(cv) {                      // the strongest real colour in the logo becomes the site's accent
    try {
      var s = 48, c = document.createElement('canvas'), x = c.getContext('2d'), bins = {}, best = null, k; c.width = c.height = s; x.drawImage(cv, 0, 0, s, s);
      var d = x.getImageData(0, 0, s, s).data;
      for (var i = 0; i < d.length; i += 4) { var r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (d[i + 3] < 140 || !mx || (mx - mn) / mx < .35 || mx < 60) continue; k = (r >> 5) + ',' + (g >> 5) + ',' + (b >> 5); var o = bins[k] = bins[k] || { n: 0, r: 0, g: 0, b: 0 }; o.n++; o.r += r; o.g += g; o.b += b; }
      for (k in bins) if (!best || bins[k].n > best.n) best = bins[k];
      if (!best || best.n < 6) return '';
      return '#' + [best.r, best.g, best.b].map(function (v) { return ('0' + Math.round(v / best.n).toString(16)).slice(-2); }).join('');
    } catch (e) { return ''; }
  }

  /* ---------- the answers, in the shape the engine and the office email expect ---------- */
  function intake(withImages) {
    var o = { biz: val('biz'), phone: val('phone'), lang: val('lang') || 'en', town: val('town'), owner: val('owner'), years: val('years'), bizEmail: '', diff: val('diff'), areas: val('town') ? [val('town')] : [], hours: '',
      site: val('site'), fb: '', ig: '', rating: '', reviewsCount: '', review: '', cname: val('cname'), cmobile: val('cmobile'), cemail: val('cemail'),
      trade: S.trade, services: S.services.concat(S.own).slice(0, 12), vibe: [], style: 'dark', color: S.color || (TR && TR[S.trade] && TR[S.trade].color) || '', hasLogo: !!S.logo, photoCount: S.photos.length, consent: !!S.f.ok };
    if (withImages) { o.logo = S.logo; o.photos = S.photos.slice(); }
    return o;
  }

  /* ---------- screens ---------- */
  function field(id, label, attrs, full) { return '<div class="field' + (full ? ' full' : '') + '"><label for="wb21-' + id + '">' + label + '</label><input id="wb21-' + id + '" data-f="' + id + '" value="' + esc(val(id)) + '" ' + (attrs || '') + '></div>'; }
  function stepsBar() { return '<ol class="wb21-steps">' + STEPS.map(function (t, i) { return '<li' + (i + 1 === S.step ? ' aria-current="step"' : i + 1 < S.step ? ' class="done"' : '') + '><i>' + (i + 1) + '</i><span>' + t + '</span></li>'; }).join('') + '</ol>'; }
  function render() {
    if (S.busy) return;
    if (S.html) return preview();
    var h = stepsBar() + '<form class="t21-form" novalidate style="max-width:820px">';
    if (S.step === 1) {
      h += '<h3>Tell Us About Your Business</h3><p class="note">Four short steps. About a minute.</p><div class="fgrid">' + field('biz', 'Business Name *', 'autocomplete="organization" required') + field('phone', 'Business Phone *', 'type="tel" inputmode="tel" autocomplete="tel" required') +
        field('town', 'Main City or Town *', 'autocomplete="address-level2" required') + field('owner', 'Owner First Name (Optional)', 'autocomplete="given-name"') + '</div>' +
        '<span class="t21-k" style="margin-top:18px;text-align:center">What Kind of Business? *</span><div class="wb21-chips">' + Object.keys(TR).map(function (k) { return '<button type="button" class="t21-chip" data-trade="' + k + '" aria-pressed="' + (S.trade === k) + '">' + esc(tc(TR[k].label)) + '</button>'; }).join('') + '</div>';
    } else if (S.step === 2) {
      var list = (TR[S.trade].services || []).map(function (x) { return x[0]; });
      h += '<h3>What Do You Do?</h3><p class="note">Tap what you offer. Add anything we missed.</p><div class="wb21-chips">' + list.concat(S.own).map(function (n) { var on = S.services.indexOf(n) >= 0 || S.own.indexOf(n) >= 0; return '<button type="button" class="t21-chip" data-svc="' + esc(n) + '" aria-pressed="' + on + '">' + esc(n) + '</button>'; }).join('') + '</div>' +
        '<div class="fgrid" style="margin-top:16px"><div class="field"><label for="wb21-add">Add Your Own Service</label><input id="wb21-add" data-add maxlength="40" placeholder="Type it, then press Add"></div><div class="field" style="display:flex;align-items:flex-end"><button type="button" class="t21-chip" data-act="add" style="width:100%;min-height:52px">Add</button></div>' +
        field('years', 'Years in Business (Optional)', 'inputmode="numeric" maxlength="3"') + field('site', 'Your Website or Facebook Page Now (Optional)', 'inputmode="url" placeholder="example.com"') +
        '<div class="field full"><label for="wb21-diff">What Makes You Different? (Optional)</label><textarea id="wb21-diff" data-f="diff" rows="3" maxlength="400">' + esc(val('diff')) + '</textarea></div></div>';
    } else if (S.step === 3) {
      h += '<h3>Add Your Logo and Photos</h3><p class="note">Real photos of your work make the demo look like you. Three or more is best. They are shrunk on this device first.</p><div class="fgrid">' +
        '<div class="field"><label class="wb21-drop"><strong>Add Your Logo</strong><small>Optional. We take your color from it.</small><input type="file" accept="image/*" data-logo></label><div class="wb21-thumbs" data-logothumb>' + (S.logo ? '<figure><img alt="Your logo" src="' + S.logo + '"><button type="button" data-act="nologo" aria-label="Remove the logo">&times;</button></figure>' : '') + '</div></div>' +
        '<div class="field"><label class="wb21-drop"><strong>Add Your Photos</strong><small>Up to 8. Jobs, your shop, your crew, your trucks.</small><input type="file" accept="image/*" multiple data-photos></label><div class="wb21-thumbs">' + S.photos.map(function (p, i) { return '<figure><img alt="Photo ' + (i + 1) + '" src="' + p + '"><button type="button" data-nophoto="' + i + '" aria-label="Remove photo ' + (i + 1) + '">&times;</button></figure>'; }).join('') + '</div></div>' +
        '<div class="field full"><label for="wb21-lang">Website Language</label><select id="wb21-lang" data-f="lang">' + (E.LANGS || [['en', 'English']]).map(function (l) { return '<option value="' + l[0] + '"' + ((val('lang') || 'en') === l[0] ? ' selected' : '') + '>' + l[1] + '</option>'; }).join('') + '</select></div></div>' +
        (S.photos.length ? '' : '<p class="t21-fine">No photos yet? You can still build it. The demo uses a drawn scene for your trade until your real photos go in.</p>');
    } else {
      h += '<h3>Where Do We Send It?</h3><p class="note">Your demo opens right here. A copy goes to Piets so a real person can follow up. Free.</p><div class="fgrid">' + field('cname', 'Your Name *', 'autocomplete="name" required') + field('cmobile', 'Your Mobile *', 'type="tel" inputmode="tel" autocomplete="tel" required') +
        field('cemail', 'Your Email (Optional)', 'type="email" autocomplete="email"', true) + '</div><div class="hp" aria-hidden="true"><label for="wb21-web">Leave This Empty</label><input id="wb21-web" data-f="website" tabindex="-1" autocomplete="off"></div>' +
        '<label class="wb21-tick"><input type="checkbox" data-ok' + (S.f.ok ? ' checked' : '') + '><span>Piets may call or text me about my website. Msg &amp; data rates may apply. Reply STOP to opt out.</span></label>';
    }
    h += '<p class="t21-msg" role="status" aria-live="polite"></p><div class="wb21-nav">' + (S.step > 1 ? '<button type="button" class="btn ghost" data-act="back">Back</button>' : '') + '<button type="submit" class="btn pri">' + (S.step === 4 ? 'Build My Demo' : 'Next') + ' <span class="arr">&rarr;</span></button></div></form>';
    root.innerHTML = h;
  }
  /* v21 review: the demo shows only what the owner typed or uploaded. The engine's sample overlays (live camera badge, job card, counters, claim chips) are hidden, and its header fits a phone. */
  var HONEST = '<style id="piets-honest">.htop,.pv-hud,.pv-job,.pv-ts,.pv-br,.hgauge,.checks,.hmsg p{display:none!important}@media (max-width:520px){.hdr .btn.gh.sm{display:none!important}.hdr .wrap{gap:8px}.logo b{max-width:none;font-size:.9rem}.logo small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:46vw}.hdr .btn.go.sm{white-space:nowrap;flex:none}}</style>';
  function honest(h) {
    if (!h || h.indexOf('</head>') < 0) return h;
    h = h.replace('</head>', HONEST + '</head>');
    try {   // the demo's buttons and menu in the same Title Case as the rest of the site
      var d = new DOMParser().parseFromString(h, 'text/html');
      Array.prototype.forEach.call(d.querySelectorAll('a.btn, button, nav a, .hdock span'), function (el) {
        for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && /[a-z]/.test(n.nodeValue)) n.nodeValue = tc(n.nodeValue);
        Array.prototype.forEach.call(el.querySelectorAll('span'), function (sp) { if (!sp.children.length && /[a-z]/.test(sp.textContent) && !/\d{3}/.test(sp.textContent)) sp.textContent = tc(sp.textContent); });
      });
      Array.prototype.forEach.call(d.querySelectorAll('.tick .run span'), function (sp) { if (/free estimates?|licensed|insured|guarantee|same.day|#1/i.test(sp.textContent)) sp.remove(); });   // claims the owner never typed
      return '<!doctype html>' + d.documentElement.outerHTML;
    } catch (e) { return h; }
  }
  function tc(s) { return String(s || '').replace(/(^|[\s(\/&-])([a-z])([a-z']*)/g, function (m, pre, a, r, i) { return i && /^(a|an|the|to|of|or|and|in|on|for|at|by|with)$/.test(a + r) ? m : pre + a.toUpperCase() + r; }); }
  function msg(t, ok) { var m = $('.t21-msg'); if (m) { m.className = 't21-msg ' + (ok ? 'ok' : 'bad'); m.textContent = t; } }
  function check() {
    var need = { 1: ['biz', 'phone', 'town'], 4: ['cname', 'cmobile'] }[S.step] || [], bad = need.filter(function (n) { var ok = /phone|mobile/.test(n) ? val(n).replace(/\D/g, '').length >= 7 : !!val(n); var el = $('#wb21-' + n); if (el) el.setAttribute('aria-invalid', ok ? 'false' : 'true'); return !ok; });
    if (bad.length) return msg('Please fill in the boxes marked with a star.'), false;
    if (S.step === 1 && !S.trade) return msg('Tap the kind of business you run.'), false;
    if (S.step === 2 && !S.services.concat(S.own).length) return msg('Tap at least one thing you offer.'), false;
    if (S.step === 4 && !S.f.ok) return msg('Please tick the box so we can reach you about your demo.'), false;
    return true;
  }

  /* ---------- build the real demo ---------- */
  function post(url, body, ms) {
    if (!LIVE) return Promise.reject(new Error('preview'));
    var ctl = 'AbortController' in window ? new AbortController() : null, t = ctl && setTimeout(function () { ctl.abort(); }, ms);
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j._status = r.status; return j; }); }).finally(function () { if (t) clearTimeout(t); });
  }
  function build() {
    if (val('website')) return;                         // a robot filled the hidden box
    S.busy = true; var it = intake(false), base, lines = ['Reading your answers', 'Writing your pages', 'Putting your photos in', 'Opening your demo'];
    root.innerHTML = '<div class="wb21-busy" role="status"><h3 class="t21-h">Building ' + esc(it.biz) + '</h3><ol>' + lines.map(function (l, i) { return '<li' + (i ? '' : ' class="on"') + '>' + l + '</li>'; }).join('') + '</ol></div>';
    var on = function (i) { $$('.wb21-busy li').forEach(function (li, n) { li.classList.toggle('on', n <= i); }); };
    loadLang(it.lang).then(function () { base = E.defaultCopy(it); on(1); return post('/api/site-demo', { intake: it }, 30000); })
      .then(function (j) { S.ai = !!(j && j.ok && j.copy); return S.ai ? E.mergeCopy(base, j.copy) : base; }, function () { S.ai = false; return base || E.defaultCopy(it); })
      .then(function (copy) { on(2); S.copy = copy; S.html = honest(E.buildSite(intake(true), copy, { demo: true })); on(3); return send('demo'); })
      .then(function (ok) { S.sent = ok; S.busy = false; preview(); root.scrollIntoView({ block: 'start', behavior: 'smooth' }); })
      .catch(function () { S.busy = false; S.html = ''; render(); msg('The demo did not build. Try again, or call or text ' + PHONE + '.'); });
  }
  function send(action, tier) {                         // the office gets the answers, the logo, the photos and the demo itself
    var it = intake(false), files = [];
    if (S.logo) files.push({ name: 'logo.png', data: S.logo });
    S.photos.forEach(function (p, i) { files.push({ name: 'photo-' + (i + 1) + '.jpg', data: p }); });
    var lite = Object.assign({}, it, { logo: S.logo ? 'logo.png' : '', photos: S.photos.map(function (p, i) { return 'photo-' + (i + 1) + '.jpg'; }) });
    var body = { action: action, tier: tier || '', intake: it, copy: S.copy, aiUsed: S.ai, demoHtml: S.copy ? honest(E.buildSite(lite, S.copy, { demo: true })) : '', files: files, page: location.pathname, referrer: (document.referrer || '').slice(0, 200), website: val('website') };
    while (JSON.stringify(body).length > 4000000 && body.files.length > 1) body.files.pop();
    body.droppedFiles = files.length - body.files.length;
    return post('/api/site-intake', body, 15000).then(function (j) { return !!(j && j.ok); }, function () { return false; });
  }
  function sms(extra) { return 'sms:+16318715957?&body=' + encodeURIComponent('Hi Piets, this is ' + val('cname') + ' from ' + val('biz') + '. I built a website demo on your site' + (extra || '') + '.'); }
  function preview() {
    var tiers = (CFG.tiers || []).map(function (t) {
      return '<div class="wb21-tier"><small>' + esc(t.tag || '') + '</small><h4>' + esc(t.name) + '</h4><ul>' + (t.features || []).slice(0, 5).map(function (f) { return '<li>' + esc(f).replace(/(\w)-(\w)/g, '$1\u2011$2') + '</li>'; }).join('') + '</ul>' +
        '<button type="button" class="btn ' + (S.asked === t.id ? 'ghost' : 'pri') + '" data-tier="' + t.id + '">' + (S.asked === t.id ? 'Asked. We Will Text You' : 'Ask About ' + esc(t.name)) + '</button></div>';
    }).join('');
    root.innerHTML = '<h3 class="t21-h" style="font-size:clamp(22px,2.6vw,32px)">' + esc(val('biz')) + ' Is Looking Good.</h3>' +
      '<p class="t21-hint">' + (S.ai ? 'The words were written from your answers.' : 'Built from our wording for your trade and your answers.') + ' Scroll it and tap it like a real site.</p>' +
      (S.sent ? '<p class="t21-msg ok">Sent to Piets. A real person follows up at <span class="t21-nb">' + esc(val('cmobile')) + '</span>.</p>'
        : '<p class="t21-msg bad">' + (LIVE ? 'Your demo is ready, but it did not reach our office from here.' : 'This is a preview of the new website, so your demo was not sent to our office.') + ' <a href="' + sms() + '" style="color:#fff;text-decoration:underline">Text Piets ' + PHONE + '</a> and we take it from there.</p>') +
      '<div class="t21-row wb21-view"><div class="t21-seg" role="group" aria-label="Screen size"><button type="button" data-view="computer" aria-pressed="' + (S.view === 'computer') + '">Computer</button><button type="button" data-view="phone" aria-pressed="' + (S.view === 'phone') + '">Phone</button></div>' +
      '<button type="button" class="t21-chip" data-act="full">Open Full Screen</button><button type="button" class="t21-chip" data-act="edit">Change My Answers</button></div>' +
      '<div class="wb21-frame' + (S.view === 'phone' ? ' phone' : '') + '"><iframe title="Your website demo" data-lenis-prevent></iframe></div>' +
      '<p class="t21-fine">This is a demo, not a live website yet. Nothing in it is published. Reviews, licenses and prices are never invented: they go in when you give them to us.</p>' +
      (tiers ? '<h3 class="t21-h" style="margin-top:34px">Want It Built for Real?</h3><p class="t21-hint">Pick what fits. We text you the price for it. Nothing is due today.</p><div class="wb21-tiers">' + tiers + '</div>' : '');
    $('iframe').srcdoc = S.html; fit();
  }
  /* "Computer" shows the demo at a real computer width (1280), scaled to fit the panel, so the visitor sees the real layout and not a squeezed one */
  function fit() {
    var box = $('.wb21-frame'), fr = box && box.querySelector('iframe'); if (!fr) return;
    var h = Math.round(Math.min(innerHeight * .78, 820));
    if (S.view === 'phone') { box.style.height = ''; fr.style.cssText = 'width:100%;height:' + h + 'px'; return; }
    var k = Math.min(1, box.clientWidth / 1280); box.style.height = h + 'px';
    fr.style.cssText = 'width:1280px;height:' + Math.round(h / k) + 'px;transform:scale(' + k.toFixed(4) + ');transform-origin:0 0';
  }
  addEventListener('resize', fit);
  function full() {
    var o = document.createElement('div'); o.className = 'wb21-full t21'; o.style.cssText = 'margin:0;padding:0;border-radius:0';
    o.innerHTML = '<div class="t21-row"><button type="button" class="t21-chip">Close Full Screen</button></div><iframe title="Your website demo, full screen"></iframe>';
    document.body.appendChild(o); o.querySelector('iframe').srcdoc = S.html; var was = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    var shut = function () { document.documentElement.style.overflow = was; o.remove(); removeEventListener('keydown', key); }, key = function (e) { if (e.key === 'Escape') shut(); };
    o.querySelector('button').addEventListener('click', shut); addEventListener('keydown', key); o.querySelector('button').focus();
  }

  /* ---------- events ---------- */
  ['input', 'change', 'click'].forEach(function (ev) { root.addEventListener(ev, function (e) {
    var m = $('.t21-msg'); if (m && /\bbad\b/.test(m.className)) { m.className = 't21-msg'; m.textContent = ''; }
    var t = e.target; if (t && t.getAttribute && t.getAttribute('aria-invalid') === 'true' && t.value) t.setAttribute('aria-invalid', 'false');
  }, true); });
  root.addEventListener('input', function (e) { var t = e.target, n = t.getAttribute('data-f'); if (n) { S.f[n] = t.value; keep(); } else if (t.hasAttribute('data-ok')) { S.f.ok = t.checked; keep(); } });
  root.addEventListener('change', function (e) {
    var t = e.target;
    if (t.hasAttribute('data-logo') && t.files[0]) readImg(t.files[0], 512, 'image/png').then(function (r) { S.logo = r.data; S.color = brandColor(r.canvas) || S.color; render(); if (S.color) msg('Got your brand color from your logo.', true); }, function () { msg('That logo did not open. Try a JPG or PNG.'); });
    else if (t.hasAttribute('data-photos') && t.files.length) Promise.all([].slice.call(t.files, 0, 8 - S.photos.length).map(function (f) { return readImg(f, 1280, 'image/jpeg', .8).then(function (r) { return r.data; }, function () { return null; }); }))
      .then(function (list) { var good = list.filter(Boolean); S.photos = S.photos.concat(good).slice(0, 8); render(); if (good.length < list.length) msg('One photo did not open. Try a JPG or PNG.'); });
  });
  root.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return; var a;
    if ((a = b.getAttribute('data-trade'))) { if (S.trade !== a) { S.trade = a; S.services = (TR[a].services || []).slice(0, 6).map(function (x) { return x[0]; }); S.own = []; } $$('[data-trade]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); keep(); }
    else if ((a = b.getAttribute('data-svc'))) { var arr = S.own.indexOf(a) >= 0 ? S.own : S.services, i = arr.indexOf(a); if (i >= 0) arr.splice(i, 1); else S.services.push(a); b.setAttribute('aria-pressed', i < 0 ? 'true' : 'false'); keep(); }
    else if (b.hasAttribute('data-nophoto')) { S.photos.splice(+b.getAttribute('data-nophoto'), 1); render(); }
    else if ((a = b.getAttribute('data-view'))) { S.view = a; $('.wb21-frame').classList.toggle('phone', a === 'phone'); fit(); $$('[data-view]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); }
    else if ((a = b.getAttribute('data-tier'))) { b.disabled = true; b.textContent = 'Sending...'; send('invoice', a).then(function (ok) { if (ok) { S.asked = a; preview(); } else { b.disabled = false; b.outerHTML = '<a class="btn pri" href="' + sms(' and want the ' + a + ' plan') + '">Text Piets ' + PHONE + '</a>'; } }); }
    else if ((a = b.getAttribute('data-act'))) {
      if (a === 'back') { S.step = Math.max(1, S.step - 1); keep(); render(); }
      else if (a === 'add') { var inp = $('[data-add]'), v = (inp.value || '').trim().slice(0, 40); if (v && S.own.indexOf(v) < 0 && S.services.indexOf(v) < 0) { S.own.push(v); keep(); render(); } }
      else if (a === 'nologo') { S.logo = null; S.color = ''; render(); }
      else if (a === 'full') full();
      else if (a === 'edit') { S.html = ''; S.copy = null; S.sent = null; S.asked = ''; S.step = 1; render(); }
    }
  });
  root.addEventListener('submit', function (e) { e.preventDefault(); if (!check()) return; if (S.step < 4) { S.step++; keep(); render(); root.scrollIntoView({ block: 'start', behavior: 'smooth' }); } else build(); });
  root.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.hasAttribute && e.target.hasAttribute('data-add')) { e.preventDefault(); var b = $('[data-act=add]'); if (b) b.click(); } });

  /* ---------- start: the engine loads when the builder comes near the screen ---------- */
  root.innerHTML = '<div class="wb21-busy"><h3 class="t21-h">Getting the Builder Ready</h3></div>';
  var go = function () { back(); loadEngine().then(function () { if (!TR[S.trade]) { S.trade = ''; if (S.step > 1) S.step = 1; } render(); }, function () { root.innerHTML = '<p class="t21-msg bad">The builder did not load. Refresh the page, or call or text ' + PHONE + '.</p>'; }); };
  if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); go(); } }, { rootMargin: '900px 0px' }); io.observe(root); } else go();
  window.__wb21 = { state: function () { return { step: S.step, trade: S.trade, sent: S.sent, ai: S.ai, photos: S.photos.length, built: !!S.html }; } };
})();
