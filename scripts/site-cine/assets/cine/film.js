/*! Piets scroll-film engine v1.2 (2026-12-01) - no dependencies, Lenis optional.
    v1.1: the governor measures against the screen's own pace.
    v1.2: frames can come packed several to a file ("sheets": o.sheets / o.phoneSheets = {url(u), per, cols, offset, count}),
          so a film needs a quarter of the downloads. A list of single-frame files (o.frames / o.phone) still works: that is a sheet of one. */
(function () {
  'use strict';
  function PietsFilm(o) {
    var sec = o.section, cv = o.canvas, doc = document.documentElement;
    var mq = function (q) { return !!(window.matchMedia && matchMedia(q).matches); };
    var RM = mq('(prefers-reduced-motion: reduce)');
    var TOUCH = mq('(hover: none) and (pointer: coarse)');
    var PHONE = TOUCH || innerWidth < 768;
    var S = (PHONE && o.phoneSheets) ? o.phoneSheets : (o.sheets || null);
    var list = S ? null : ((PHONE && o.phone && o.phone.length) ? o.phone : (o.frames || []));
    var T = S ? S.per : 1, COLS = S ? S.cols : 1, ROWS = T / COLS, OFF = S ? (S.offset || 0) : 0;
    var N = S ? S.count : list.length;
    function U(i) { return Math.floor((OFF + i) / T); }               // the file ("unit") that holds frame i
    function unitUrl(u) { return S ? S.url(u) : list[u]; }
    function span1(u) { return [Math.max(0, u * T - OFF), Math.min(N - 1, u * T + T - 1 - OFF)]; }   // this film's frames inside unit u
    var st = { level: 0, waits: 0, startWaits: 0, lastDrawn: -1, target: 0, draws: 0, maxIdxJump: 0, decoded: 0, peakDecoded: 0,
               peakMB: 0, loaded: 0, measures: 0, frameW: 0, frameH: 0, base: 0, phoneSet: S ? S === o.phoneSheets : list !== o.frames, per: T };
    var api = { stats: function () { return Object.assign({}, st, { deltas: deltas.slice(), N: N }); },
                destroy: destroy, level: function () { return st.level; },
                lenis: function () { return lenis; },     // Piets site: drawers/anchors use the engine's Lenis
                ready: false,                             // true once this film has drawn a picture
                start: function () { if (!started) { started = true; pump(); } } };   // o.defer: a second film on the page waits to download until it is called for
    // Reduced motion: no loop, no pin work, poster stays. Content must still read.
    if (RM || !N) { doc.classList.add('film-static'); api.start = function () {}; return api; }   // nothing to download or draw: start() must not reach pump()
    var ctx = cv.getContext('2d', { alpha: false });
    var LIMIT = { bitmaps: PHONE ? 14 : 36, radius: PHONE ? 5 : 10, conc: PHONE ? 4 : 6, decodes: 2 };
    var EMBED = (function () { try { return window.self !== window.top; } catch (e) { return true; } })();
    // v11: inside an app frame (the Claude app shows the demo in one) draw at 1x: the frame shares the GPU with the app
    var dprCaps = [PHONE ? 1.5 : 2, 1.25, 1, 1];   // v18.2: the same sharpness inside a frame (the demo copy) as outside one
    var blobs = new Map(), bmp = new Map(), inflight = 0, decoding = 0, queued = new Set();   // all keyed by unit (file), not by frame
    var CAN_BMP = typeof createImageBitmap === 'function' && typeof fetch === 'function' && location.protocol !== 'file:';
    // geometry: measured on load / real resize only, never inside the frame loop
    var top = 0, span = 1, vw = innerWidth, vh = innerHeight, cw = 0, ch = 0, fit = null;
    function measure() {
      st.measures++;
      var r = sec.getBoundingClientRect();
      top = r.top + (window.scrollY || pageYOffset);
      span = Math.max(1, sec.offsetHeight - innerHeight);
      vw = innerWidth; vh = innerHeight;
      size();
    }
    function size() {
      var dpr = Math.min(window.devicePixelRatio || 1, dprCaps[st.level]);
      if (st.frameW && cv.clientWidth) dpr = Math.min(dpr, Math.max(1, st.frameW * (EMBED ? 1 : 1.15) / cv.clientWidth));   // v22.6: everywhere, not only in a frame: a 1280 px film drawn into a 2880 px canvas was 4x the work for the same picture, and the extra work showed up as dropped frames while scrolling   // v18.2, inside a frame: as sharp as the film itself is, and not one pixel more (extra pixels cost speed and show nothing)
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
        if (a < N && !blobs.has(U(a)) && !queued.has(U(a))) return U(a);
        if (b >= 0 && !blobs.has(U(b)) && !queued.has(U(b))) return U(b);
      }
      while (cursor < order.length) { var k = U(order[cursor++]); if (!blobs.has(k) && !queued.has(k)) return k; }
      return -1;
    }
    var started = !o.defer;
    function pump() {
      if (!started) return;
      var conc = st.loaded ? LIMIT.conc : 1;     // the file under the viewer comes down alone first, so a slow connection shows a moving film sooner
      while (inflight < conc) {
        var u = nextToLoad(); if (u < 0) return;
        queued.add(u); inflight++;
        load(u);
      }
    }
    var failed = new Map();
    function load(u) {
      var done = function (ok) {
        inflight--; queued.delete(u);
        if (ok) { var r = span1(u); st.loaded += r[1] - r[0] + 1; want = true; }
        else { var n = (failed.get(u) || 0) + 1; failed.set(u, n); if (n >= 3) blobs.set(u, null); }   // a file that will not come is given up after 3 tries; its neighbours fill in
        pump();
      };
      if (CAN_BMP) {
        fetch(unitUrl(u)).then(function (r) { if (!r.ok) throw 0; return r.blob(); })
          .then(function (b) { blobs.set(u, b); done(true); }).catch(function () { done(false); });
      } else {
        var im = new Image(); im.decoding = 'async';
        im.onload = function () { blobs.set(u, im); done(true); }; im.onerror = function () { done(false); };
        im.src = unitUrl(u);
      }
    }
    // decode window: only frames near the viewer stay decoded; evicted ones are closed
    function decodeAround(c) {
      if (!CAN_BMP) return;
      for (var d = 0; d <= LIMIT.radius && decoding < LIMIT.decodes; d++) {
        [c + d, c - d].forEach(function (i) {
          if (i < 0 || i >= N) return;
          var u = U(i);
          if (bmp.has(u) || !blobs.get(u) || decoding >= LIMIT.decodes) return;
          decoding++; bmp.set(u, null);                        // reserve slot so it is not decoded twice
          createImageBitmap(blobs.get(u)).then(function (b) {
            decoding--;
            if (!bmp.has(u) || away(u, Math.round(cur)) > LIMIT.radius * 2) { try { b.close(); } catch (e) {} bmp.delete(u); return; }
            bmp.set(u, b); var hadW18 = st.frameW; st.frameW = b.width / COLS; st.frameH = b.height / ROWS; if (hadW18 !== st.frameW) size(); want = true; evict();
          }).catch(function () { decoding--; bmp.delete(u); });
        });
      }
    }
    function away(u, c) { var r = span1(u); return c < r[0] ? r[0] - c : (c > r[1] ? c - r[1] : 0); }   // frames between the viewer and unit u
    function evict() {
      var c = Math.round(cur), live = [], keepUnits = Math.max(T > 1 ? 3 : 1, Math.ceil(LIMIT.bitmaps / T));
      bmp.forEach(function (b, u) { if (b) live.push(u); });
      live.sort(function (a, b) { return away(b, c) - away(a, c); });   // farthest first
      while (live.length > keepUnits) { var u = live.shift(); var b = bmp.get(u); try { b.close(); } catch (e) {} bmp.delete(u); }
      st.decoded = live.length * T;
      if (st.decoded > st.peakDecoded) st.peakDecoded = st.decoded;
      var mb = st.decoded * (st.frameW * st.frameH * 4) / 1048576;
      if (mb > st.peakMB) st.peakMB = Math.round(mb);
    }
    function frameAt(i) {                                   // nearest ready frame; never blank the canvas
      for (var d = 0; d < N; d++) {
        var a = i + d, b = i - d;
        var fa = a < N ? (CAN_BMP ? bmp.get(U(a)) : blobs.get(U(a))) : null; if (fa) return { f: fa, i: a };
        var fb = b >= 0 ? (CAN_BMP ? bmp.get(U(b)) : blobs.get(U(b))) : null; if (fb) return { f: fb, i: b };
        if (d > LIMIT.radius * 3) break;
      }
      return null;
    }
    // one frame loop, one scroll driver
    var lenis = null;
    if (o.lenis && window.Lenis && !TOUCH) {
      try { lenis = new Lenis({ autoRaf: false, lerp: 0.1, smoothWheel: true, syncTouch: false }); } catch (e) { lenis = null; }
    }
    var cur = 0, target = 0, lastDrawn = -1, want = true, active = true, lastT = 0, lastScrollAt = 0, raf = 0, pendStep = false;
    var deltas = [], win = [], all = [];   // all: every frame's time, scrolling or not. Its fastest tenth is the screen's own pace.
    addEventListener('scroll', onScroll, { passive: true });
    function onScroll() { lastScrollAt = performance.now(); want = true; }
    function frame(t) {
      raf = requestAnimationFrame(frame);
      var dt = lastT ? t - lastT : 16.7; lastT = t;
      if (lenis) lenis.raf(t);
      if (document.hidden) return;
      if (dt < 500) { all.push(dt); if (all.length > 240) all.shift(); }
      // governor: watch real frame times while the person is scrolling the film
      if (active && t - lastScrollAt < 200 && dt < 500) {
        win.push(dt); if (deltas.length < 4000) deltas.push(Math.round(dt * 10) / 10);
        if (win.length >= 45) { govern(); win.length = 0; }
      }
      if (pendStep && t - lastScrollAt > 400) {            // v18.3: page at rest: apply the step-down now
        pendStep = false;
        if (st.level >= 2 && lenis && st.base > 20) {   // v22.6: a 60/120 Hz screen keeps the smooth wheel; one slow moment used to switch it off for the rest of the visit
          try { lenis.destroy(); } catch (e) {} lenis = null; st.lenisOff = true; }
        size(); want = true;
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
      // v22.5 (Dec 10 2026, Matt: "glitchy"): the film has one picture per ~20 px of scroll, so on a 120 Hz screen the picture
      // moved about 36 times a second while the labels on top of it moved 120 times a second. Now the two neighbouring pictures
      // are mixed by how far the scroll is between them, so the film moves on every screen frame. Only at full quality (level 0)
      // and only when both pictures are decoded; otherwise the old single-picture draw below runs. Off with ?blend=0.
      if (BLEND && st.level === 0 && N > 1) {
        var b0 = Math.min(N - 2, Math.max(0, Math.floor(cur))), mixK = Math.min(1, Math.max(0, cur - b0));
        var store = CAN_BMP ? bmp : blobs, fA = store.get(U(b0)), fB = store.get(U(b0 + 1));
        if (fA && fB) {
          if (!want && Math.abs(cur - lastCur) < 0.004) return;
          paint(fA, b0, 1); if (mixK > 0.012) paint(fB, b0 + 1, mixK);
          var near = Math.round(cur);
          if (lastDrawn >= 0) st.maxIdxJump = Math.max(st.maxIdxJump, Math.abs(near - lastDrawn));
          if (lastDrawn < 0) { doc.classList.add('film-ready'); api.ready = true; }
          lastCur = cur; lastDrawn = near; st.lastDrawn = near; st.target = idx; st.draws++; st.mixed = (st.mixed || 0) + 1; want = false;
          return;
        }
      }
      if (idx === lastDrawn && !want) return;
      var got = frameAt(idx);
      if (!got) { if (lastDrawn >= 0) st.waits++; else st.startWaits++; return; }  // keep the old picture / poster, never clear
      if (got.i === lastDrawn) { want = false; return; }
      var tw = got.f.width / COLS, th = got.f.height / ROWS;          // one frame inside the file
      if (!fit || fit.fw !== tw) { fit = cover(tw, th); fit.fw = tw; }
      var k = (OFF + got.i) % T, pad = T > 1 ? 1 : 0;                  // pad: stay 1 px inside the frame so its neighbour never bleeds in at an edge
      ctx.drawImage(got.f, (k % COLS) * tw + fit.sx + pad, Math.floor(k / COLS) * th + fit.sy + pad, fit.sw - 2 * pad, fit.sh - 2 * pad, 0, 0, cw, ch);
      if (lastDrawn >= 0) st.maxIdxJump = Math.max(st.maxIdxJump, Math.abs(got.i - lastDrawn));
      if (lastDrawn < 0) { doc.classList.add('film-ready'); api.ready = true; }
      lastDrawn = got.i; st.lastDrawn = got.i; st.target = idx; st.draws++; want = got.i !== idx;
    }
    var BLEND = !/[?&]blend=0/.test(location.search), lastCur = -9;
    function paint(f, i, alpha) {                               // one picture of the film, drawn over the whole canvas at this strength
      var tw = f.width / COLS, th = f.height / ROWS;
      if (!fit || fit.fw !== tw) { fit = cover(tw, th); fit.fw = tw; }
      var k = (OFF + i) % T, pad = T > 1 ? 1 : 0;
      if (alpha < 1) ctx.globalAlpha = alpha;
      ctx.drawImage(f, (k % COLS) * tw + fit.sx + pad, Math.floor(k / COLS) * th + fit.sy + pad, fit.sw - 2 * pad, fit.sh - 2 * pad, 0, 0, cw, ch);
      if (alpha < 1) ctx.globalAlpha = 1;
    }
    function govern() {
      var s = win.slice().sort(function (a, b) { return a - b; });
      var p90 = s[Math.floor(s.length * 0.9)];
      // v1.1: judge against the screen's own pace. A browser held at 30 pictures a second (battery saver) draws every
      // frame in 33 ms with nothing wrong; stepping down there only makes the film soft and turns the smooth wheel off.
      var b = all.slice().sort(function (x, y) { return x - y; });
      var base = b.length >= 30 ? b[Math.floor(b.length * 0.1)] : 16.7;
      st.base = Math.round(base * 10) / 10;
      var limit = Math.max(24, base * 1.45);
      if (p90 > limit && st.level < 3) {
        st.level = Math.min(3, st.level + (p90 > limit * 1.67 ? 2 : 1));     // very slow device: step down twice
        doc.classList.add('film-lite');                    // CSS: hide grain/particles/blur layers under .film-lite
        if (st.level >= 2) { LIMIT.bitmaps = Math.max(8, LIMIT.bitmaps >> 1); LIMIT.radius = Math.max(3, LIMIT.radius - 3); evict(); }
        pendStep = true;   // v18.3: the canvas resize and turning the smooth wheel off wait until the page stops moving (doing them mid-scroll was the jump)
      }
    }
    // visibility, resize, cleanup
    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (e) {
      active = e[0].isIntersecting; if (active) { want = true; api.start(); } else trim();
    }, { rootMargin: '200px 0px' }) : null;
    function trim() {   // off screen: let go of the decoded pictures (a page can hold two films); the downloaded files stay, so coming back is instant
      var keep = lastDrawn >= 0 ? U(lastDrawn) : -1;
      bmp.forEach(function (b, u) { if (b && u !== keep) { try { b.close(); } catch (e) {} bmp.delete(u); } });
      st.decoded = (keep >= 0 && bmp.get(keep)) ? T : 0;
    }
    if (io) io.observe(sec);
    function onResize() {
      // phones fire resize when the address bar slides; a height-only nudge must not re-measure (that is the jump)
      if (TOUCH && innerWidth === vw && Math.abs(innerHeight - vh) < 160) return;
      measure(); if (lenis) lenis.resize(); want = true;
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
