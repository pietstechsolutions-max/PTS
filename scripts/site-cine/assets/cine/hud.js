/*! Piets HUD v1.0 (2026-12-05) - the gear WORKING, drawn live over the pictures.
   Matt, Dec 5 2026: "have everything moving around ... following people around, facial recognition, motion, auto tracking,
   wifi everywhere, gates". The world (scene.js) reports each frame which shot is on screen and where its camera is; this file
   pins small live overlays to things inside that picture: a tracking box, a face frame, a motion zone, Wi-Fi rings, a status tag.
   Each scene lists its overlays in data-hud (one list per shot), in picture coordinates (0..1 across, 0..1 down).
   Rules it keeps: transform and opacity only on the moving parts (boxes also set width/height, they are absolutely placed),
   no blur over the moving picture, nothing here is needed to read the page (aria-hidden), off under reduced motion. */
(function () {
  'use strict';
  var W = window.__world;
  if (!W) return;
  var secs = [].slice.call(document.querySelectorAll('section.scn[data-hud]'));
  if (!secs.length) return;
  var AR = 2752 / 1536;                  // the stills' shape (wide pictures); the tall phone pictures are a crop of it
  var PW = (9 / 16) / AR;                // how much of the width that tall crop keeps
  var NS = 'http://www.w3.org/2000/svg';
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function sstep(a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  var layer = el('div', 'hud'); layer.setAttribute('aria-hidden', 'true');
  var svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'hud-svg'); layer.appendChild(svg);
  document.body.insertBefore(layer, document.body.firstChild);   // the world canvas is put in before this, so the overlays sit just above it

  // ---- build: one object per overlay, grouped by "section index:shot index"
  var G = {};
  secs.forEach(function (sec) {
    var all; try { all = JSON.parse(sec.getAttribute('data-hud')); } catch (e) { all = []; }
    sec.__hud = all.map(function (items) { return (items || []).map(make); });
  });
  function make(d) {
    var o = {d: d, k: d.k, at: d.at == null ? 0.14 : d.at, e: null, on: -1, st: -1};
    if (d.k === 'zone' || d.k === 'cone') {
      o.e = document.createElementNS(NS, 'polygon'); o.e.setAttribute('class', 'hud-' + d.k); svg.appendChild(o.e);
      if (d.t) { o.lab = el('div', 'hud-i hud-zlab', '<b>' + d.t + '</b>'); layer.appendChild(o.lab); }
    } else if (d.k === 'box' || d.k === 'face') {
      o.e = el('div', 'hud-i hud-box' + (d.k === 'face' ? ' h-face' : '') + (d.lb ? ' h-lb' : ''), '<i class="h-c h-tl"></i><i class="h-c h-tr"></i><i class="h-c h-bl"></i><i class="h-c h-br"></i>' + (d.k === 'face' ? '<i class="h-scan"></i>' : '') +
        '<span class="h-lab"><b>' + (d.t || '') + '</b>' + (d.s ? '<em>' + d.s + '</em>' : '') + '</span>');
      layer.appendChild(o.e);
    } else if (d.k === 'ring') {
      o.e = el('div', 'hud-i hud-ring', '<i></i><i></i><i></i><i></i>'); layer.appendChild(o.e);
    } else {   // tag
      o.e = el('div', 'hud-i hud-tag' + (d.side === 'l' ? ' h-l' : '') + (d.up ? ' h-up' : ''), '<i class="h-dot"></i><span class="h-chip"><b>' + (d.t || '') + '</b>' + (d.s ? '<em>' + d.s + '</em>' : '') + '</span>');
      layer.appendChild(o.e);
    }
    return o;
  }

  // ---- picture point -> screen point, the same arithmetic the world's shader does
  function view(sh, st) {
    var rs = st.cw / st.ch, ri = sh.w / sh.h, sx = rs > ri ? 1 : rs / ri, sy = rs > ri ? ri / rs : 1;
    var hx = sx * 0.5 / sh.s, hy = sy * 0.5 / sh.s;
    var tall = st.set === 'p' && !sh.clip, x0 = tall ? clamp(sh.fx - PW / 2, 0, 1 - PW) : 0;
    return {cx: clamp(sh.f + sh.x, hx, 1 - hx), cy: clamp(0.5 + sh.y, hy, 1 - hy), kx: sh.s / sx * st.cw, ky: sh.s / sy * st.ch, cw: st.cw, ch: st.ch, tall: tall, x0: x0};
  }
  function P(v, x, y) {
    if (v.tall) x = (x - v.x0) / PW;
    return [v.cw * 0.5 + (x - v.cx) * v.kx, v.ch * 0.5 + (y - v.cy) * v.ky, x];
  }
  // a value that moves with the shot: plain [..] or key frames [[p, ..], [p, ..]] read at p (0..1)
  function along(a, p) {
    if (typeof a[0] === 'number') return a;
    var i = 0; while (i < a.length - 2 && p > a[i + 1][0]) i++;
    var A = a[i], B = a[i + 1], u = clamp((p - A[0]) / Math.max(1e-6, B[0] - A[0]), 0, 1), out = [];
    for (var k = 1; k < A.length; k++) out.push(lerp(A[k], B[k], u));
    return out;
  }
  function show(o, op) {
    op = op < 0.02 ? 0 : op > 0.98 ? 1 : Math.round(op * 50) / 50;
    if (op !== o.on) { o.on = op; o.e.style.opacity = op; if (o.lab) o.lab.style.opacity = op; }
    return op > 0;
  }
  function place(o, v, sh, wgt) {
    var d = o.d, p = sh.clip ? sh.cp : sh.t, ap = sstep(o.at, o.at + 0.1, sh.t) * wgt, q, a, b, i;
    if (d.to != null) ap *= 1 - sstep(d.to, d.to + 0.08, sh.t);
    if (o.k === 'zone' || o.k === 'cone') {
      var pts = d.pts, s = '', off = false, mx = 0, my = 0;
      for (i = 0; i < pts.length; i++) { q = P(v, pts[i][0], pts[i][1]); if (q[2] < -0.6 || q[2] > 1.6) off = true; s += q[0].toFixed(1) + ',' + q[1].toFixed(1) + ' '; mx += q[0]; my += q[1]; }
      if (!show(o, off ? 0 : ap)) return;
      o.e.setAttribute('points', s);
      if (o.lab) { a = d.lp ? P(v, d.lp[0], d.lp[1]) : [mx / pts.length, my / pts.length]; if (a[0] < 70 || a[0] > v.cw - 70) { o.lab.style.opacity = 0; return; } o.lab.style.transform = 'translate3d(' + a[0].toFixed(1) + 'px,' + a[1].toFixed(1) + 'px,0)'; }
      return;
    }
    if (o.k === 'box' || o.k === 'face') {
      var r = along(d.r, p); a = P(v, r[0], r[1]); b = P(v, r[0] + r[2], r[1] + r[3]);
      if (a[2] < -0.1 || b[2] > 1.1 + (v.tall ? r[2] / PW : r[2])) { show(o, 0); return; }
      if (!show(o, ap)) return;
      var lock = 1 + 0.55 * (1 - sstep(o.at, o.at + 0.16, sh.t)), w = Math.max(18, b[0] - a[0]), h = Math.max(18, b[1] - a[1]);
      o.e.style.width = w.toFixed(1) + 'px'; o.e.style.height = h.toFixed(1) + 'px';
      if (o.k === 'face' && Math.abs(h - (o.sh || 0)) > 4) { o.sh = h; o.e.style.setProperty('--sh', Math.round(h) + 'px'); }
      o.e.style.transform = 'translate3d(' + a[0].toFixed(1) + 'px,' + a[1].toFixed(1) + 'px,0) scale(' + lock.toFixed(3) + ')';
      var locked = sh.t > o.at + 0.15 ? 1 : 0; if (locked !== o.st) { o.st = locked; o.e.classList.toggle('h-lk', !!locked); }
      return;
    }
    var c = along(d.p, p); q = P(v, c[0], c[1]);
    if (q[2] < -0.02 || q[2] > 1.02) { show(o, 0); return; }
    if (!show(o, ap)) return;
    if (o.k === 'ring') {
      var rad = (d.r || 0.12) * v.kx * (v.tall ? 1 / PW : 1);
      o.e.style.transform = 'translate3d(' + q[0].toFixed(1) + 'px,' + q[1].toFixed(1) + 'px,0) scale(' + (rad / 100).toFixed(3) + ',' + (rad / 100 * (d.sq || 0.4)).toFixed(3) + ')';
      return;
    }
    o.e.style.transform = 'translate3d(' + q[0].toFixed(1) + 'px,' + q[1].toFixed(1) + 'px,0)';
    o.qx = q[0];
    if (o.g) { /* v18.2: the caption guard chose this tag's place; leave it there */ }
    else if (!d.up) {
      var wd = o.cwid || 160, fitsR = q[0] + 34 + wd <= v.cw - 8, fitsL = q[0] - 34 - wd >= 8, left = d.side === 'l';
      if (left && !fitsL && fitsR) left = false; else if (!left && !fitsR && fitsL) left = true;
      if (left !== o.sl) { o.sl = left; o.e.classList.toggle('h-l', left); }
    } else {
      var half = (o.cwid || 160) / 2, dx = q[0] - half < 8 ? 8 - (q[0] - half) : (q[0] + half > v.cw - 8 ? (v.cw - 8) - (q[0] + half) : 0); dx = Math.round(dx);
      if (dx !== o.dx) { o.dx = dx; o.chip.style.marginLeft = dx + 'px'; }
    }
    if (d.s2) { var two = sh.t > d.s2[0] ? 1 : 0; if (two !== o.st) { o.st = two; var em = o.e.querySelector('em'); if (em) em.textContent = two ? d.s2[1] : d.s; o.e.classList.toggle('h-go', !!two); o.cwid = Math.max(o.cwid || 0, 60 + 7.6 * ((d.t || '').length + Math.max(d.s.length, d.s2[1].length))); } }
  }
  // chip widths: read once in one batch (and again after a resize or a text change), so a tag can flip to the side that has room
  var TAGS = [];
  secs.forEach(function (sec) { sec.__hud.forEach(function (L) { L.forEach(function (o) { if (o.k === 'tag') { o.chip = o.e.querySelector('.h-chip'); TAGS.push(o); } }); }); });
  function sizeTags() { for (var i = 0; i < TAGS.length; i++) TAGS[i].cwid = TAGS[i].chip.offsetWidth * 1.08 + 6; }
  sizeTags();
  var rsz = 0; window.addEventListener('resize', function () { clearTimeout(rsz); rsz = setTimeout(sizeTags, 300); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(sizeTags);
  // ---- v18.2 (Matt, Dec 6 2026: "fix some of the scenes from looking so glitchy"): a label never sits on top of the caption's words.
  // Checked a few times a second, because labels drift with the camera and the caption changes with the shot and the window.
  // A tag first tries its other side, then the place above its dot; a box label tries the other edge of its box.
  // A label that would still cover words is not shown (its box or zone stays).
  var GT = 0;
  function capRects(sec) {
    var c = sec.querySelector('.scn-cap.on'), out = []; if (!c) return out;
    var els = c.querySelectorAll('small, h1, h2, h3, p, a');
    for (var i = 0; i < els.length; i++) { if (!els[i].textContent.trim()) continue; var rg = document.createRange(); rg.selectNodeContents(els[i]); var r = rg.getBoundingClientRect(); if (r.width > 2 && r.height > 2) out.push(r); }
    return out;
  }
  function hits(r, R, mx, my) { mx = mx == null ? 16 : mx; my = my == null ? 7 : my; for (var i = 0; i < R.length; i++) { if (Math.min(r.right, R[i].right) - Math.max(r.left, R[i].left) > -mx && Math.min(r.bottom, R[i].bottom) - Math.max(r.top, R[i].top) > -my) return true; } return false; }   // closer than 16 px beside or 7 px above or below counts as touching
  function fits(r) { return r.width > 0 && r.left >= 6 && r.right <= innerWidth - 6 && r.top >= 6 && r.bottom <= innerHeight - 6; }
  function setTag(o, left, up) { o.e.classList.toggle('h-l', !!left && !up); o.e.classList.toggle('h-up', !!up); o.chip.style.marginLeft = up && o.d.up && o.dx ? o.dx + 'px' : ''; }
  function guard(L, sec) {
    if (!L || !L.length) return;
    var R = capRects(sec), i, o, lab, r, k, tries, ok;
    for (i = 0; i < L.length; i++) {
      o = L[i]; if (!(o.on > 0)) continue;
      if (o.k === 'tag') {
        var wd = o.cwid || 160, x = o.qx || 0, fitsR = x + 34 + wd <= innerWidth - 8, fitsL = x - 34 - wd >= 8, left = o.d.side === 'l';
        if (left && !fitsL && fitsR) left = false; else if (!left && !fitsR && fitsL) left = true;
        tries = o.d.up ? [[0, 1], [0, 0], [1, 0]] : [[left, 0], [!left, 0], [0, 1]]; ok = -1;
        var dot = o.dotEl || (o.dotEl = o.e.querySelector('.h-dot')), dotOn = !!dot && hits(dot.getBoundingClientRect(), R, 2, 2);   // the dot marks a spot in the picture and cannot move: a dot under the words takes its tag away
        for (k = 0; k < tries.length && ok < 0 && !dotOn; k++) { setTag(o, tries[k][0], tries[k][1]); r = o.chip.getBoundingClientRect(); if (!hits(r, R) && (k === 0 || fits(r))) ok = k; }
        if (ok < 0) { setTag(o, tries[0][0], tries[0][1]); o.g = null; o.sl = !!tries[0][0]; }
        else { o.g = ok > 0 ? tries[ok] : null; if (!o.g) o.sl = !!tries[0][0]; }
        if ((ok < 0) !== !!o.gh) { o.gh = ok < 0; o.e.style.visibility = o.gh ? 'hidden' : ''; }
      } else if (o.k === 'box' || o.k === 'face' || o.lab) {
        lab = o.lab || o.labEl || (o.labEl = o.e.querySelector('.h-lab')); if (!lab) continue;
        ok = -1;
        if (o.lab) { r = lab.getBoundingClientRect(); if (!hits(r, R)) ok = 0; }
        else { var base = !!o.d.lb; tries = [base, !base];
          for (k = 0; k < 2 && ok < 0; k++) { o.e.classList.toggle('h-lb', tries[k]); r = lab.getBoundingClientRect(); if (!hits(r, R) && (k === 0 || fits(r))) ok = k; }
          if (ok < 0) o.e.classList.toggle('h-lb', base); }
        if ((ok < 0) !== !!o.gh) { o.gh = ok < 0; lab.style.visibility = o.gh ? 'hidden' : ''; }
      }
    }
  }
  var shownA = null, shownB = null;
  function hideList(L) { if (L) L.forEach(function (o) { show(o, 0); }); }
  W.onHud = function (st) {
    if (W.cv && W.cv.nextSibling !== layer && W.cv.parentNode) W.cv.parentNode.insertBefore(layer, W.cv.nextSibling);   // always directly above the world canvas, whichever was made first
    var hs = st.a.sec; if (hs.__hero === undefined) hs.__hero = hs.classList.contains('hero14');
    if (hs.__hero) { var live = st.a.i > 0 || st.a.t > 0.3; if (live !== hs.__live) { hs.__live = live; hs.classList.toggle('hud-live', live); } }   // the headline steps aside, the property comes alive
    var la = st.a.sec.__hud ? st.a.sec.__hud[st.a.i] : null, lb = st.b && st.b.sec.__hud ? st.b.sec.__hud[st.b.i] : null;
    if (shownA && shownA !== la && shownA !== lb) hideList(shownA);
    if (shownB && shownB !== la && shownB !== lb) hideList(shownB);
    shownA = la; shownB = lb;
    var vis = sstep(0.55, 0.95, st.vis), wa = vis * Math.pow(1 - st.mixv, 2), wb = vis * Math.pow(st.mixv, 2), v, i;
    if (la) { v = view(st.a, st); for (i = 0; i < la.length; i++) place(la[i], v, st.a, wa); }
    if (lb) { v = view(st.b, st); for (i = 0; i < lb.length; i++) place(lb[i], v, st.b, wb); }
    var nowG = performance.now(); if (nowG - GT > 200) { GT = nowG; guard(la, st.a.sec); if (lb) guard(lb, st.b.sec); }
  };
  window.__hud = {layer: layer, secs: secs};
})();

/* v14: "Everything We Do" - the picture follows the row under the pointer or the keyboard.
   v22 (Dec 8 2026): the picture is a live monitor (feed bar, channel, clock, pause), a signal line runs from the chosen row into it (desktop),
   the rows step through by themselves while the section is on screen and nobody is pointing, and phones show the monitor above the list. */
(function () {
  'use strict';
  var box = document.querySelector('.svc14'); if (!box) return;
  var wrap = box.querySelector('.wrap'), fig = box.querySelector('.pic14'), fr = fig && fig.querySelector('.fr');
  var rows = [].slice.call(box.querySelectorAll('li a')), pics = {}, cap = box.querySelector('figcaption'), cur = null;
  [].forEach.call(box.querySelectorAll('.pic14 img'), function (im) { pics[im.getAttribute('data-k')] = im; });
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var wide = window.matchMedia ? matchMedia('(min-width: 901px)') : {matches: true};
  function load(im) { if (im && !im.getAttribute('src') && im.getAttribute('data-src')) im.setAttribute('src', im.getAttribute('data-src')); }
  var ch, clk, btn, go, svg, pBase, pRun;
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function pick(a) {
    if (a === cur) return; cur = a;
    var k = a.getAttribute('data-k'), im = pics[k]; if (!im) return;
    load(im);
    var i = rows.indexOf(a); load(pics[(rows[i + 1] || rows[0]).getAttribute('data-k')]);
    rows.forEach(function (r) { r.classList.toggle('on', r === a); });
    Object.keys(pics).forEach(function (q) { pics[q].classList.toggle('on', q === k); });
    if (cap) cap.textContent = im.getAttribute('data-line') || '';
    if (ch) ch.textContent = 'CH ' + pad(i + 1) + ' / ' + pad(rows.length);
    if (go) { go.setAttribute('href', a.getAttribute('href')); go.setAttribute('aria-label', 'See ' + (a.firstChild ? a.firstChild.textContent : 'this service')); }
    trace();
  }
  /* the monitor's own parts */
  if (fr) {
    var bar = document.createElement('div'); bar.className = 'bar22';
    bar.innerHTML = '<span class="live"><i></i>Live</span><span class="ch"></span><span class="clk" aria-hidden="true"></span><button type="button" aria-label="Pause the service preview">II</button>';
    var brk = document.createElement('div'); brk.className = 'brk22'; brk.setAttribute('aria-hidden', 'true');
    var scan = document.createElement('div'); scan.className = 'scan22'; scan.setAttribute('aria-hidden', 'true');
    var glare = document.createElement('div'); glare.className = 'glare22'; glare.setAttribute('aria-hidden', 'true');
    fr.appendChild(brk); fr.appendChild(scan); fr.appendChild(glare); fr.appendChild(bar);
    fig.removeAttribute('aria-hidden'); fig.setAttribute('aria-label', 'Service preview');
    [brk, scan, glare].forEach(function (n) { n.setAttribute('aria-hidden', 'true'); });
    [].forEach.call(fr.querySelectorAll('img,figcaption'), function (n) { n.setAttribute('aria-hidden', 'true'); });
    go = document.createElement('a'); go.className = 'go22'; go.innerHTML = 'See It <span aria-hidden="true">\u2192</span>'; fr.appendChild(go);
    ch = bar.querySelector('.ch'); clk = bar.querySelector('.clk'); btn = bar.querySelector('button');
  }
  /* the signal line from the chosen row into the monitor (desktop) */
  if (wrap && fig) {
    var NS = 'http://www.w3.org/2000/svg';
    svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'trace22'); svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = '<defs><linearGradient id="t22g" x1="0" x2="1"><stop offset="0" stop-color="#7fe6ff" stop-opacity="0"/><stop offset=".5" stop-color="#7fe6ff"/><stop offset="1" stop-color="#ffffff"/></linearGradient></defs><path class="t-base"/><path class="t-run"/>';
    wrap.appendChild(svg);
    pBase = svg.querySelector('.t-base'); pRun = svg.querySelector('.t-run');
  }
  var tq = 0;
  function trace() {
    if (!svg || tq) return;
    tq = requestAnimationFrame(function () {
      tq = 0;
      if (!wide.matches || !cur) { pBase.setAttribute('d', ''); pRun.setAttribute('d', ''); return; }
      var w = wrap.getBoundingClientRect(), r = cur.getBoundingClientRect(), f = fr.getBoundingClientRect();
      var vh = window.innerHeight || 800; if (r.bottom < 70 || r.top > vh - 20) { pBase.setAttribute('d', ''); pRun.setAttribute('d', ''); return; }
      if (cur.firstChild && cur.firstChild.nodeType === 3 && document.createRange) { var rg = document.createRange(); rg.selectNodeContents(cur.firstChild); var rs = rg.getClientRects(); if (rs.length) r = rs[rs.length - 1]; }
      var x1 = r.right - w.left + 14, y1 = r.top + r.height / 2 - w.top;
      var x2 = f.left - w.left - 2, y2 = Math.max(f.top + 56, Math.min(f.bottom - 56, r.top + r.height / 2)) - w.top;
      if (x2 - x1 < 12) { pBase.setAttribute('d', ''); pRun.setAttribute('d', ''); return; }
      var mx = (x1 + x2) / 2, d = 'M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' C' + mx.toFixed(1) + ' ' + y1.toFixed(1) + ' ' + mx.toFixed(1) + ' ' + y2.toFixed(1) + ' ' + x2.toFixed(1) + ' ' + y2.toFixed(1);
      pBase.setAttribute('d', d); pRun.setAttribute('d', d);
    });
  }
  /* rows: pointer and keyboard as before */
  var hold = false, paused = still, seen = false, timer = 0, tick = 0;
  rows.forEach(function (a) { a.addEventListener('pointerenter', function () { pick(a); }); a.addEventListener('focus', function () { pick(a); }); });
  if (wrap) {
    wrap.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hold = true; });
    wrap.addEventListener('pointerleave', function () { hold = false; if (fr) { fr.style.setProperty('--rx', '0deg'); fr.style.setProperty('--ry', '0deg'); } });
    wrap.addEventListener('focusin', function () { hold = true; });
    wrap.addEventListener('focusout', function () { hold = false; });
  }
  /* the monitor leans toward the pointer (desktop, motion allowed) */
  if (fr && !still) fig.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    var b = fr.getBoundingClientRect(), px = (e.clientX - b.left) / b.width, py = (e.clientY - b.top) / b.height;
    fr.style.setProperty('--ry', ((px - .5) * 9).toFixed(2) + 'deg'); fr.style.setProperty('--rx', ((.5 - py) * 7).toFixed(2) + 'deg');
    fr.style.setProperty('--gx', (px * 100).toFixed(1) + '%'); fr.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
  });
  function setBtn() { if (btn) { btn.textContent = paused ? '▶' : 'II'; btn.setAttribute('aria-label', paused ? 'Play the service preview' : 'Pause the service preview'); } }
  if (btn) btn.addEventListener('click', function () { paused = !paused; setBtn(); });
  setBtn();
  function step() {
    if (!seen || hold || paused || document.hidden) return;
    var i = rows.indexOf(cur); pick(rows[(i + 1) % rows.length]);
  }
  function clock() { if (clk && seen) { var d = new Date(); clk.textContent = pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); } }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      seen = es[0].isIntersecting;
      if (seen) { clock(); trace(); if (!tick) tick = setInterval(clock, 1000); if (!timer) timer = setInterval(step, 3400); }
      else { clearInterval(tick); clearInterval(timer); tick = timer = 0; }
    }, {threshold: .12}).observe(wrap || box);
  }
  window.addEventListener('scroll', trace, {passive: true});
  window.addEventListener('resize', trace);
  if (wide.addEventListener) wide.addEventListener('change', trace);
  pick(box.querySelector('li a.on') || rows[0]);
})();
