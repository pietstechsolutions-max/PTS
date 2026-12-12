/*! Piets scroll-film engine v1.0 (2026-11-30) - no dependencies, Lenis optional. */
(function () {
  'use strict';
  function PietsFilm(o) {
    var sec = o.section, cv = o.canvas, doc = document.documentElement;
    var mq = function (q) { return !!(window.matchMedia && matchMedia(q).matches); };
    var RM = mq('(prefers-reduced-motion: reduce)');
    var TOUCH = mq('(hover: none) and (pointer: coarse)');
    var PHONE = TOUCH || innerWidth < 768;
    var list = (PHONE && o.phone && o.phone.length) ? o.phone : o.frames;
    var N = list.length;
    var st = { level: 0, waits: 0, startWaits: 0, lastDrawn: -1, target: 0, draws: 0, maxIdxJump: 0, decoded: 0, peakDecoded: 0,
               peakMB: 0, loaded: 0, measures: 0, frameW: 0, frameH: 0, phoneSet: list !== o.frames };
    var api = { stats: function () { return Object.assign({}, st, { deltas: (deltas || []).slice(), N: N }); },   // deltas is still undefined in reduced motion (early return below): found on jcarbonere v11
                destroy: destroy, level: function () { return st.level; } };
    // Reduced motion: no loop, no pin work, poster stays. Content must still read.
    if (RM || !N) { doc.classList.add('film-static'); return api; }
    var ctx = cv.getContext('2d', { alpha: false });
    var LIMIT = { bitmaps: PHONE ? 14 : 36, radius: PHONE ? 5 : 10, conc: PHONE ? 4 : 6, decodes: 2 };
    var dprCaps = [PHONE ? 1.5 : 2, 1.25, 1, 1];
    var blobs = new Array(N), bmp = new Map(), inflight = 0, decoding = 0, queued = new Set();
    var CAN_BMP = typeof createImageBitmap === 'function' && typeof fetch === 'function' && location.protocol !== 'file:';
    // geometry: measured on load / real resize only, never inside the frame loop
    var top = 0, span = 1, vw = innerWidth, vh = innerHeight, cw = 0, ch = 0, fit = null;
    function measure() {
      st.measures++;
      var r = sec.getBoundingClientRect();
      top = r.top + (window.scrollY || pageYOffset);
      span = Math.max(1, sec.offsetHeight - innerHeight * (1 + (o.tail || 0)));
      vw = innerWidth; vh = innerHeight;
      size();
    }
    function size() {
      var dpr = Math.min(window.devicePixelRatio || 1, dprCaps[st.level]);
      var w = Math.max(1, Math.round(cv.clientWidth * dpr)), h = Math.max(1, Math.round(cv.clientHeight * dpr));
      if (w !== cw || h !== ch) { cw = cv.width = w; ch = cv.height = h; fit = null; lastDrawn = -1; }
    }
    function cover(fw, fh) {                       // object-fit: cover, with an optional focus point
      var fx = (o.focus && o.focus[0]) || 0.5, fy = (o.focus && o.focus[1]) || 0.5;
      var s = Math.max(cw / fw, ch / fh), sw = cw / s, sh = ch / s;
      return { sx: (fw - sw) * fx, sy: (fh - sh) * fy, sw: sw, sh: sh };
    }
    // loading: frame 0, then coarse-to-fine, always nearest-to-viewer first
    var order = [], seen = new Uint8Array(N);
    [0, N - 1].forEach(push);
    for (var step = 32; step >= 1; step = step >> 1) for (var i = 0; i < N; i += step) push(i);
    function push(i) { if (i >= 0 && i < N && !seen[i]) { seen[i] = 1; order.push(i); } }
    var cursor = 0;
    function nextToLoad() {
      var c = Math.round(cur);
      for (var d = 0; d <= LIMIT.radius * 2; d++) {           // near the viewer first (fast scroll / reload midway)
        var a = c + d, b = c - d;
        if (a < N && !blobs[a] && !queued.has(a)) return a;
        if (b >= 0 && !blobs[b] && !queued.has(b)) return b;
      }
      while (cursor < order.length) { var k = order[cursor++]; if (!blobs[k] && !queued.has(k)) return k; }
      return -1;
    }
    function pump() {
      while (inflight < LIMIT.conc) {
        var i = nextToLoad(); if (i < 0) return;
        queued.add(i); inflight++;
        load(i);
      }
    }
    function load(i) {
      var done = function (ok) { inflight--; queued.delete(i); if (ok) { st.loaded++; want = true; } pump(); };
      if (CAN_BMP) {
        fetch(list[i]).then(function (r) { if (!r.ok) throw 0; return r.blob(); })
          .then(function (b) { blobs[i] = b; done(true); }).catch(function () { done(false); });
      } else {
        var im = new Image(); im.decoding = 'async';
        im.onload = function () { blobs[i] = im; done(true); }; im.onerror = function () { done(false); };
        im.src = list[i];
      }
    }
    // decode window: only frames near the viewer stay decoded; evicted ones are closed
    function decodeAround(c) {
      if (!CAN_BMP) return;
      for (var d = 0; d <= LIMIT.radius && decoding < LIMIT.decodes; d++) {
        [c + d, c - d].forEach(function (i) {
          if (i < 0 || i >= N || bmp.has(i) || !blobs[i] || decoding >= LIMIT.decodes) return;
          decoding++; bmp.set(i, null);                        // reserve slot so it is not decoded twice
          createImageBitmap(blobs[i]).then(function (b) {
            decoding--;
            if (!bmp.has(i) || Math.abs(i - Math.round(cur)) > LIMIT.radius * 2) { try { b.close(); } catch (e) {} bmp.delete(i); return; }
            bmp.set(i, b); st.frameW = b.width; st.frameH = b.height; want = true; evict();
          }).catch(function () { decoding--; bmp.delete(i); });
        });
      }
    }
    function evict() {
      var c = Math.round(cur), live = [];
      bmp.forEach(function (b, i) { if (b) live.push(i); });
      live.sort(function (a, b) { return Math.abs(b - c) - Math.abs(a - c); });   // farthest first
      while (live.length > LIMIT.bitmaps) { var i = live.shift(); var b = bmp.get(i); try { b.close(); } catch (e) {} bmp.delete(i); }
      st.decoded = live.length;
      if (st.decoded > st.peakDecoded) st.peakDecoded = st.decoded;
      var mb = st.decoded * (st.frameW * st.frameH * 4) / 1048576;
      if (mb > st.peakMB) st.peakMB = Math.round(mb);
    }
    function frameAt(i) {                                   // nearest ready frame; never blank the canvas
      for (var d = 0; d < N; d++) {
        var a = i + d, b = i - d;
        var fa = a < N ? (CAN_BMP ? bmp.get(a) : blobs[a]) : null; if (fa) return { f: fa, i: a };
        var fb = b >= 0 ? (CAN_BMP ? bmp.get(b) : blobs[b]) : null; if (fb) return { f: fb, i: b };
        if (d > LIMIT.radius * 3) break;
      }
      return null;
    }
    // one frame loop, one scroll driver
    var lenis = null;
    if (o.lenis && window.Lenis && !TOUCH) {
      try { lenis = new Lenis({ autoRaf: false, lerp: 0.12, smoothWheel: true, syncTouch: false }); } catch (e) { lenis = null; }
    }
    api.lenis = function () { return lenis; };
    api.redraw = function () { want = true; lastDrawn = -1; };   // read-only handle so the page can lenis.stop() while a drawer is open; the engine stays the only driver
    var cur = 0, target = 0, lastDrawn = -1, want = true, active = true, lastT = 0, lastScrollAt = 0, raf = 0;
    var deltas = [], win = [];
    addEventListener('scroll', onScroll, { passive: true });
    function onScroll() { lastScrollAt = performance.now(); want = true; }
    function frame(t) {
      raf = requestAnimationFrame(frame);
      var dt = lastT ? t - lastT : 16.7; lastT = t;
      if (lenis) lenis.raf(t);
      if (document.hidden) return;
      // governor: watch real frame times while the person is scrolling the film
      if (active && t - lastScrollAt < 200 && dt < 500) {
        win.push(dt); if (deltas.length < 4000) deltas.push(Math.round(dt * 10) / 10);
        if (win.length >= 45) { govern(); win.length = 0; }
      }
      if (!active && !want) return;
      var y = lenis ? lenis.scroll : (window.scrollY || pageYOffset);
      var p = Math.min(1, Math.max(0, (y - top) / span));
      target = p * (N - 1);
      // ease toward the scroll position: touch scroll arrives in jumps; Lenis already smooths the wheel
      var tau = lenis ? 1 : (TOUCH ? 70 : 45);
      var k = tau <= 1 ? 1 : 1 - Math.exp(-dt / tau);
      cur += (target - cur) * k;
      if (Math.abs(target - cur) < 0.02) cur = target;
      var idx = Math.round(cur);
      decodeAround(idx); pump();
      if (o.onProgress) o.onProgress(p, idx / Math.max(1, N - 1));
      if (idx === lastDrawn && !want) return;
      var got = frameAt(idx);
      if (!got) { if (lastDrawn >= 0) st.waits++; else st.startWaits++; return; }  // keep the old picture / poster, never clear
      if (got.i === lastDrawn) { want = false; return; }
      if (!fit || fit.fw !== got.f.width) { fit = cover(got.f.width, got.f.height); fit.fw = got.f.width; }
      ctx.drawImage(got.f, fit.sx, fit.sy, fit.sw, fit.sh, 0, 0, cw, ch);
      if (o.glass) frost(got.f);
      if (lastDrawn >= 0) st.maxIdxJump = Math.max(st.maxIdxJump, Math.abs(got.i - lastDrawn));
      if (lastDrawn < 0) doc.classList.add('film-ready');
      lastDrawn = got.i; st.lastDrawn = got.i; st.target = idx; st.draws++; want = got.i !== idx;
    }
    // glass boxes fixed over the film (task bar, phone dock): a frosted copy of the frame under each (Jean Carbone v16.1)
    var gbuf = null, gctx = null, gbox = [];
    function measureGlass() {
      gbox = [].slice.call(document.querySelectorAll('[data-glass]')).filter(function (el) { return getComputedStyle(el).position === 'fixed'; })
        .map(function (el) { var r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, rad: Math.min(r.height / 2, parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0), bar: el.classList.contains('bar') }; })
        .filter(function (g) { return g.w > 0 && g.h > 0; });
    }
    function frost(img) {
      if (!gbox.length || !fit) return;
      if (!gbuf) { gbuf = document.createElement('canvas'); gctx = gbuf.getContext('2d'); }
      var k = cw / Math.max(1, cv.clientWidth || vw);
      for (var i = 0; i < gbox.length; i++) {
        var g = gbox[i];
        if (g.bar && doc.classList.contains('at-foot')) continue;
        var x = g.x * k, y = g.y * k, w = g.w * k, h = g.h * k, m = 18 * k;
        var tw = Math.max(2, Math.round((w + 2 * m) / 16)), th = Math.max(2, Math.round((h + 2 * m) / 16));
        if (gbuf.width !== tw || gbuf.height !== th) { gbuf.width = tw; gbuf.height = th; }
        gctx.drawImage(img, fit.sx + (x - m) / cw * fit.sw, fit.sy + (y - m) / ch * fit.sh, (w + 2 * m) / cw * fit.sw, (h + 2 * m) / ch * fit.sh, 0, 0, tw, th);
        ctx.save(); ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, w, h, g.rad * k); else ctx.rect(x, y, w, h);
        ctx.clip(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(gbuf, 0, 0, tw, th, x - m, y - m, w + 2 * m, h + 2 * m);
        ctx.fillStyle = 'rgba(246,245,241,.46)'; ctx.fillRect(x, y, w, h);
        ctx.restore();
      }
    }
    if (o.glass) { measureGlass(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measureGlass(); want = true; lastDrawn = -1; }); }
    function govern() {
      var s = win.slice().sort(function (a, b) { return a - b; });
      var p90 = s[Math.floor(s.length * 0.9)];
      if (p90 > 24 && st.level < 3) {
        st.level = Math.min(3, st.level + (p90 > 40 ? 2 : 1));     // very slow device: step down twice
        doc.classList.add('film-lite');                    // CSS: hide grain/particles/blur layers under .film-lite
        if (st.level >= 2 && lenis) { try { lenis.destroy(); } catch (e) {} lenis = null; st.lenisOff = true; }
        if (st.level >= 2) { LIMIT.bitmaps = Math.max(8, LIMIT.bitmaps >> 1); LIMIT.radius = Math.max(3, LIMIT.radius - 3); evict(); }
        size(); want = true;
      }
    }
    // visibility, resize, cleanup
    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (e) {
      active = e[0].isIntersecting; if (active) want = true;
    }, { rootMargin: '200px 0px' }) : null;
    if (io) io.observe(sec);
    function onResize() {
      // phones fire resize when the address bar slides; a height-only nudge must not re-measure (that is the jump)
      if (TOUCH && innerWidth === vw && Math.abs(innerHeight - vh) < 160) return;
      measure(); if (o.glass) measureGlass(); if (lenis) lenis.resize(); want = true; lastDrawn = -1;
    }
    addEventListener('resize', onResize);
    addEventListener('orientationchange', function () { setTimeout(measure, 350); });
    addEventListener('load', measure);
    function destroy() {
      cancelAnimationFrame(raf); removeEventListener('scroll', onScroll); removeEventListener('resize', onResize);
      if (io) io.disconnect(); if (lenis) { try { lenis.destroy(); } catch (e) {} }
      bmp.forEach(function (b) { try { b && b.close(); } catch (e) {} }); bmp.clear();
    }
    measure();
    cur = target = Math.min(1, Math.max(0, ((window.scrollY || 0) - top) / span)) * (N - 1); // reload midway: start where the page is
    pump();
    raf = requestAnimationFrame(frame);
    window.__film = api;
    return api;
  }
  window.PietsFilm = PietsFilm;
})();
