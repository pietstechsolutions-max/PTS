/*! Jean Carbone v16 "shore to door" world - one WebGL canvas behind the page.
   Real photos with depth push-ins, sharp rising seams led by a cedar-shingle edge,
   no glue layer (a water-light band read as a smear, removed v16.1). Draws only when the scroll or a swap changes. */
(function () {
  'use strict';
  var doc = document.documentElement;
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function World(opt) {
    var shots = opt.shots;                       // key -> {d, m, dz, mz, ai}
    var secs = [].slice.call(document.querySelectorAll('[data-shot],[data-shots]'));
    var cv = document.createElement('canvas');
    cv.className = 'world'; cv.setAttribute('aria-hidden', 'true');
    var gl = null, isGL2 = false;
    if (!RM) {
      try {
        var o = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' };
        gl = cv.getContext('webgl2', o); isGL2 = !!gl;
        if (!gl) gl = cv.getContext('webgl', o) || cv.getContext('experimental-webgl', o);
      } catch (e) { gl = null; }
    }
    if (!gl) { doc.classList.add('no-world'); return null; }
    document.body.insertBefore(cv, document.body.firstChild);
    doc.classList.add('world-on');

    var VS = 'attribute vec2 p;uniform vec4 xf;uniform float over;varying vec2 vUv;' +
      'void main(){vec2 q=p*over*xf.x;float y1=q.y*cos(xf.y)+xf.z;float z1=-q.y*sin(xf.y);' +
      'float w=xf.w-z1;gl_Position=vec4(q.x*xf.w,y1*xf.w,0.,w);vUv=p*over*.5+.5;}';
    var FS = 'precision mediump float;uniform sampler2D tex;uniform sampler2D dep;' +
      'uniform vec2 csc;uniform vec2 cof;uniform vec3 cam;uniform vec4 look;uniform vec2 res;uniform float zb;uniform float alpha;uniform vec2 shad;uniform vec2 aim;uniform vec4 gR[4];uniform vec4 gC[4];uniform vec3 gP[4];varying vec2 vUv;' +
      'vec2 cv(vec2 u){vec2 c=cof+u*csc;return vec2(c.x,1.-c.y);}' +
      'float h1(float n){return fract(sin(n*127.1)*43758.5453);}' +
      'void main(){vec2 sc0=gl_FragCoord.xy/res;if(look.w>1.5){float dd=sc0.y-shad.x;float a=(dd>0.&&dd<.14)?shad.y*(1.-dd/.14)*(1.-dd/.14):0.;gl_FragColor=vec4(0.,0.,0.,a);return;}vec2 b=vUv;vec2 q=b;' +
      'for(int i=0;i<4;i++){float d=texture2D(dep,cv(q)).r;q=aim+(b-aim)/(zb*(1.+cam.x*(.35+d)))+vec2(cam.y*(d-cam.z),0.);}' +
      'vec3 c=texture2D(tex,cv(q)).rgb;' +
      'vec2 sc=gl_FragCoord.xy/res;' +
      /* words sit in the middle: dim there, a little everywhere */
      'float cw=exp(-((sc.x-.5)*(sc.x-.5)*3.2+(sc.y-.5)*(sc.y-.5)*4.5));' +
      'c*=1.-look.x*(.55+.45*cw);' +
      'c*=1.-look.y;' +
      /* glass: frosted copy of the photo under each glass box (task bar, footer card) */
      'float gm=0.;vec4 gc=vec4(0.);vec3 gp=vec3(0.);' +
      'for(int i=0;i<4;i++){vec4 R=gR[i];if(R.z>R.x){vec2 hs=(R.zw-R.xy)*.5;vec2 ce=(R.xy+R.zw)*.5;vec2 d=abs(gl_FragCoord.xy-ce)-hs+gP[i].x;' +
      'float sd=length(max(d,0.))+min(max(d.x,d.y),0.)-gP[i].x;float m=clamp(.5-sd,0.,1.);if(m>gm){gm=m;gc=gC[i];gp=gP[i];}}}' +
      'if(gm>0.){float r=gp.y;vec3 bl=vec3(0.);' +
      'bl+=texture2D(tex,cv(q+vec2(r,0.)),4.).rgb;bl+=texture2D(tex,cv(q-vec2(r,0.)),4.).rgb;bl+=texture2D(tex,cv(q+vec2(0.,r)),4.).rgb;bl+=texture2D(tex,cv(q-vec2(0.,r)),4.).rgb;' +
      'bl+=texture2D(tex,cv(q+vec2(r,r)*.7),4.).rgb;bl+=texture2D(tex,cv(q-vec2(r,r)*.7),4.).rgb;bl+=texture2D(tex,cv(q+vec2(r,-r)*.7),4.).rgb;bl+=texture2D(tex,cv(q-vec2(r,-r)*.7),4.).rgb;bl*=.125;' +
      'float bl_l=dot(bl,vec3(.299,.587,.114));bl=mix(vec3(bl_l),bl,1.25);' +
      'bl=mix(bl*(1.-gp.z),gc.rgb,gc.a);' +
      'c=mix(c,bl,gm);}' +
      'gl_FragColor=vec4(c*alpha,alpha);}';

    function sh(type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    var prog;
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
    } catch (e) { cv.remove(); doc.classList.remove('world-on'); doc.classList.add('no-world'); return null; }
    gl.useProgram(prog);
    var U = {};
    ['xf', 'over', 'tex', 'dep', 'csc', 'cof', 'cam', 'look', 'res', 'zb', 'alpha', 'shad', 'aim', 'gR', 'gC', 'gP'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1i(U.tex, 0); gl.uniform1i(U.dep, 1); gl.uniform1f(U.over, 1.08);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    var MAXTEX = isGL2 ? 16 : 8;   // read once

    // ---------- layout (measured on load / resize only) ----------
    var vw = innerWidth, vh = innerHeight, portrait = false, tops = [], hts = [], dirty = true, raf = 0, active = true;
    var TOUCH = window.matchMedia && matchMedia('(hover: none) and (pointer: coarse)').matches;
    var model = secs.map(function (el) {
      var list = el.getAttribute('data-shots');
      return { el: el, keys: list ? list.split(',') : (el.getAttribute('data-keys') || el.getAttribute('data-shot')).split(','), mode: list ? 'fade' : 'rise',
               dim: parseFloat(el.getAttribute('data-dim') || '.22'), cur: 0, swap: null };
    });
    // glass boxes: fixed ones (task bar, phone dock) keep their screen box; the footer card keeps its page box
    var glassEls = [].slice.call(document.querySelectorAll('[data-glass]')), glass = [];
    function measureGlass(sy) {
      glass = glassEls.map(function (el) {
        var tf = el.style.transform; if (tf) el.style.transform = 'none';
        var r = el.getBoundingClientRect(), cs = getComputedStyle(el), fixed = cs.position === 'fixed';
        if (tf) el.style.transform = tf;
        var rad = parseFloat(cs.borderTopLeftRadius) || 0;
        var pin = fixed ? null : el.closest('.pin'), sec = pin && pin.parentElement, st = null;
        if (pin && getComputedStyle(pin).position === 'sticky') {
          var pr = pin.getBoundingClientRect(), sr = sec.getBoundingClientRect();
          st = { top: sr.top + sy, h: sr.height, off: r.top - pr.top };
        }
        return { el: el, fixed: fixed, st: st, dark: el.getAttribute('data-glass') === 'dark', card: el.getAttribute('data-glass') === 'card', x: r.left, y: fixed ? r.top : r.top + sy, w: r.width, h: r.height, rad: Math.min(rad, r.height / 2, r.width / 2), bar: el.classList.contains('bar') };
      }).filter(function (g) { return g.w > 0 && g.h > 0; });
    }
    var GR = new Float32Array(16), GC = new Float32Array(16), GP = new Float32Array(12);
    function setGlass(y) {
      GR.fill(0); GC.fill(0); GP.fill(0);
      var k = cv.width / vw, n = 0, foot = doc.classList.contains('at-foot');
      for (var i = 0; i < glass.length && n < 4; i++) {
        var g = glass[i];
        if (g.bar && foot) continue;
        if (g.el.classList.contains('rise') && !g.el.classList.contains('shown')) continue;
        var top = g.fixed ? g.y : g.st ? g.st.top - y + Math.min(Math.max(y - g.st.top, 0), Math.max(0, g.st.h - vh)) + g.st.off : g.y - y;
        if (top > vh || top + g.h < 0) continue;
        GR[n * 4] = g.x * k; GR[n * 4 + 1] = (vh - top - g.h) * k; GR[n * 4 + 2] = (g.x + g.w) * k; GR[n * 4 + 3] = (vh - top) * k;
        if (g.dark) { GC.set([0.06, 0.09, 0.058, 0.74], n * 4); GP.set([g.rad * k, 0.016, 0.18], n * 3); }
        else if (g.card) { GC.set([0.975, 0.972, 0.96, 0.3], n * 4); GP.set([g.rad * k, 0.032, 0.0], n * 3); }
        else { GC.set([0.965, 0.96, 0.945, 0.46], n * 4); GP.set([g.rad * k, 0.011, 0.0], n * 3); }
        n++;
      }
      gl.uniform4fv(U.gR, GR); gl.uniform4fv(U.gC, GC); gl.uniform3fv(U.gP, GP);
    }
    function measure() {
      vw = innerWidth; vh = innerHeight; portrait = vw / vh < 0.82;
      var dpr = Math.min(window.devicePixelRatio || 1, level >= 1 ? 1 : (TOUCH ? 1.5 : 1.75));
      var w = Math.round(vw * dpr * scaleR), h = Math.round(vh * dpr * scaleR);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      var sy = window.scrollY || pageYOffset;
      for (var i = 0; i < model.length; i++) {
        var r = model[i].el.getBoundingClientRect();
        tops[i] = r.top + sy; hts[i] = r.height;
      }
      measureGlass(sy);
      dirty = true;
    }
    var level = 0, scaleR = 1;

    // ---------- textures: blobs for all shots of the page, GPU textures for the near ones ----------
    var T = {};   // key -> {blob, zblob, tex, ztex, w, h, used, loading}
    function url(key, z) { var s = shots[key]; var m = portrait && s.m; return z ? (m ? s.mz : s.dz) : (m ? s.m : s.d); }
    function slot(key) { var id = key + (portrait ? '|m' : '|d'); return T[id] || (T[id] = { key: key, id: id }); }
    function fetchBlob(u) { return fetch(u).then(function (r) { if (!r.ok) throw 0; return r.blob(); }); }
    function decode(b) { return createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'default' }); }
    function upload(img, mip) {
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (mip && isGL2) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
      else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      return t;
    }
    var live = [];
    function ensure(key, now) {
      if (!key || key === 'film' || !shots[key]) return null;
      var s = slot(key);
      if (s.tex) { s.used = performance.now(); return s; }
      if (s.loading) return null;
      s.loading = true;
      Promise.all([fetchBlob(url(key)), fetchBlob(url(key, 1))]).then(function (b) {
        return Promise.all([decode(b[0]), decode(b[1])]);
      }).then(function (im) {
        var go = function () {
          if (lost) return;
          s.tex = upload(im[0], true); s.ztex = upload(im[1], false); s.w = im[0].width; s.h = im[0].height;
          try { im[0].close(); im[1].close(); } catch (e) {}
          s.used = performance.now(); live.push(s); s.loading = false; trim(); dirty = true;
          if (opt.onReady) opt.onReady(key);
        };
        if (now || !window.requestIdleCallback) go(); else requestIdleCallback(go, { timeout: 400 });
      }).catch(function () { s.loading = false; s.failed = (s.failed || 0) + 1; });
      return null;
    }
    function trim() {
      var cap = TOUCH ? 6 : 9;
      if (live.length <= cap) return;
      live.sort(function (a, b) { return a.used - b.used; });
      while (live.length > cap) { var s = live.shift(); if (s.key === holdA || s.key === holdB) { live.push(s); break; } gl.deleteTexture(s.tex); gl.deleteTexture(s.ztex); s.tex = s.ztex = null; }
    }
    var holdA = null, holdB = null;

    // ---------- state from the scroll ----------
    function ease(t) { return 1 - Math.pow(1 - t, 3); }
    function keyOf(i) { var m = model[i]; if (!m) return null; if (m.mode === 'fade') return m.keys[0]; return m.keys[m.cur] || m.keys[0]; }
    function state(y) {
      var j = -1;
      for (var i = 0; i < model.length; i++) if (tops[i] - vh < y) j = i;
      if (j < 0) j = 0;
      var m = model[j], t = (y - (tops[j] - vh)) / vh;
      var p = Math.min(1, Math.max(0, (y - tops[j]) / Math.max(1, hts[j] - vh)));
      return { j: j, seam: t < 1 && j > 0 ? Math.max(0, t) : 1, p: p };
    }

    // ---------- drawing ----------
    var lost = false, lastKey = '';
    function panel(s, xf, cam, look, alpha, zbv, bf) {
      if (!s || !s.tex) return false;
      // cover fit of the texture to the screen
      var ta = s.w / s.h, sa = vw / vh, sx = 1, sy = 1;
      if (ta > sa) sx = sa / ta; else sy = ta / sa;
      gl.uniform2f(U.csc, sx, sy); gl.uniform2f(U.cof, (1 - sx) / 2, (1 - sy) / 2);
      gl.uniform4f(U.xf, xf[0], xf[1], xf[2], 2.4);
      var k = bf == null ? 1 : bf; gl.uniform1f(U.zb, zbv == null ? 1.1 : zbv);
      gl.uniform3f(U.cam, cam[0] + breath[0] * k, cam[1] + breath[1] * k, .5);
      var am = shots[s.key] && shots[s.key].aim; gl.uniform2f(U.aim, am ? am[0] : .5, am ? 1 - am[1] : .52);
      gl.uniform4f(U.look, look[0], look[1], look[2], look[3]);
      gl.uniform2f(U.shad, 0, 0);
      gl.uniform1f(U.alpha, alpha == null ? 1 : alpha);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s.tex);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, s.ztex);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return true;
    }
    var GLUE = 0, clock = 0, breath = [0, 0];
    function shadowPass(edge, k) {
      gl.uniform4f(U.xf, 1, 0, 0, 2.4); gl.uniform4f(U.look, 0, 0, 0, 2); gl.uniform2f(U.shad, edge, k); gl.uniform1f(U.alpha, 1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    function seamGeo(u) {   // u = 1 at the start of the rise, 0 when landed
      var th = .5 * Math.pow(u, 1.2), sc = 1 - .1 * u, ty = -2 * u, qy = 1.08 * sc;
      var edge = ((qy * Math.cos(th) + ty) * 2.4 / (2.4 + qy * Math.sin(th))) * .5 + .5;
      return { xf: [sc, th, ty], edge: edge, k: .55 * Math.min(1, u * 4) };
    }
    function sectionPanels(i, p, out, glueY, seamDark) {
      // draws section i at its own progress p; returns false if nothing could be drawn
      var m = model[i]; if (!m) return false;
      var dimv = m.dim;
      if (m.mode === 'fade') {
        var n = m.keys.length, f = p * n - .5, a = Math.max(0, Math.min(n - 1, Math.floor(f))), b = Math.min(n - 1, a + 1);
        var mix = Math.max(0, Math.min(1, (f - a - .6) / .4));
        if (f < 0) mix = 0;
        var sa = ensure(m.keys[a], 1), sb = ensure(m.keys[b], 0);
        for (var q = 0; q < n; q++) if (Math.abs(q - a) <= 2) ensure(m.keys[q]);
        holdA = m.keys[a];
        var ok = panel(sa, out, [0, 0], [dimv, seamDark, GLUE, 0], 1);
        if (mix > 0 && sb && b !== a) panel(sb, out, [0, 0], [dimv, seamDark, GLUE, 0], mix);
        m.stage = mix > .5 ? b : a;
        return ok;
      }
      var cam = [0.26 * p, 0.04 * (p - .5)];
      if (m.swap) {
        var sw = m.swap, e = ease(sw.t);
        var so = ensure(sw.from, 1), si = ensure(sw.to, 1);
        var sg = seamGeo(1 - e);
        var ok2 = panel(so, [1, 0, .4 * e * e], cam, [dimv, .5 * e, GLUE, 0], 1);
        shadowPass(sg.edge, sg.k);
        if (si) panel(si, sg.xf, [0, 0], [dimv, 0, GLUE, 1], 1);
        return ok2 || !!si;
      }
      return panel(ensure(keyOf(i), 1), out, cam, [dimv, seamDark, GLUE, 0], 1);
    }
    function draw() {
      if (lost) return;
      var y = window.scrollY || pageYOffset;
      var st = state(y);
      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform2f(U.res, cv.width, cv.height);
      setGlass(y);
      gl.clear(gl.COLOR_BUFFER_BIT);
      var j = st.j, cur = model[j];
      var curKey = keyOf(j);
      if (st.seam < 1 && j > 0) {
        var t = st.seam, e = ease(t);
        holdA = keyOf(j - 1); holdB = curKey;
        // outgoing: stays full-bleed, drifts up a little and darkens
        var prevP = 1;
        var g = seamGeo(1 - t);
        if (keyOf(j - 1) === 'film' && shots[curKey] && shots[curKey].join) {
          var sJ = ensure(curKey, 1);
          if (sJ) panel(sJ, [1, 0, 0], [0, -.02 * e], [cur.dim * e, 0, 0, 1], 1, 1 + .1 * e, e);
          holdA = curKey; holdB = null;
          ensure(keyOf(j + 1));
          if (opt.onState) opt.onState(st, model);
          return;
        }
        var drewOut = keyOf(j - 1) === 'film' ? false : sectionPanels(j - 1, prevP, [1, 0, .4 * e * e], 0, .5 * e);
        shadowPass(g.edge, g.k);
        // incoming: rises tilted and oversized, lands flat, cedar-shingle edge on top
        var inKey = keyOf(j), sIn = cur.mode === 'fade' ? ensure(cur.keys[0], 1) : ensure(inKey, 1);
        if (sIn) panel(sIn, g.xf, [0, 0], [cur.dim, 0, GLUE, 1], 1);
        else if (!drewOut && keyOf(j - 1) !== 'film') { /* nothing ready yet: keep whatever is on screen */ }
      } else {
        holdA = curKey; holdB = null;
        if (curKey !== 'film') sectionPanels(j, st.p, [1, 0, 0], 0, 0);
      }
      // prefetch the neighbours at idle
      ensure(keyOf(j + 1)); ensure(keyOf(j - 1));
      // label: AI picture on screen?
      var k = cur.mode === 'fade' ? cur.keys[cur.stage || 0] : curKey;
      if (st.seam < .5 && j > 0) k = keyOf(j - 1);
      if (k !== lastKey) {
        lastKey = k;
        var ai = k === 'film' ? !!opt.filmAI : !!(shots[k] && shots[k].ai);
        doc.classList.toggle('show-ai', ai);
        if (opt.onShot) opt.onShot(k, j);
      }
      if (opt.onState) opt.onState(st, model);
    }

    // ---------- frame loop: draw only when something changed ----------
    var swapping = 0, lastT = 0, slow = 0, frames = 0, idleT = 0;
    function loop(t) {
      raf = requestAnimationFrame(loop);
      var dt = lastT ? t - lastT : 16; lastT = t;
      if (document.hidden) return;
      for (var i = 0; i < model.length; i++) {
        var sw = model[i].swap;
        if (sw) { sw.t = Math.min(1, (t - sw.t0) / 720); dirty = true; if (sw.t >= 1) { model[i].swap = null; } }
      }
      // a living picture: when nothing else changes, the camera breathes and the light moves on the water (~30 fps)
      if (!RM && !dirty && active && t - idleT > (TOUCH ? 48 : 32)) { dirty = true; }
      if (!RM) { clock = t; breath[0] = .022 * Math.sin(t / 3100); breath[1] = .011 * Math.sin(t / 4700 + 1.3); }
      if (!dirty || !active) return;
      dirty = false; idleT = t;
      var t0 = performance.now(); draw(); var cost = performance.now() - t0;
      // governor: real frame gaps while drawing; drop pixel ratio, then render scale
      if (dt < 200) { frames++; if (dt > 36) slow++; }
      if (frames >= 40) { if (slow > 8 && level < 2) { level++; scaleR = level >= 2 ? .75 : 1; measure(); } frames = slow = 0; }
    }
    addEventListener('scroll', function () { dirty = true; }, { passive: true });
    function onResize() {
      if (TOUCH && innerWidth === vw && Math.abs(innerHeight - vh) < 160) { dirty = true; return; }
      var was = portrait; measure();
      if (was !== portrait) { /* phone rotated: the other crop set is needed */ }
    }
    addEventListener('resize', onResize);
    addEventListener('load', measure);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measure(); });
    if (window.ResizeObserver) new ResizeObserver(function () { measure(); }).observe(document.body);
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; doc.classList.add('no-world'); doc.classList.remove('world-on'); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) dirty = true; });

    measure();
    // first picture first
    var st0 = state(window.scrollY || 0); ensure(keyOf(st0.j), 1); ensure(keyOf(st0.j + 1));
    raf = requestAnimationFrame(loop);

    var api = {
      swap: function (el, key) {
        for (var i = 0; i < model.length; i++) if (model[i].el === el) {
          var m = model[i], idx = m.keys.indexOf(key);
          if (idx < 0 || idx === m.cur) return;
          var from = m.keys[m.cur]; m.cur = idx;
          ensure(key, 1);
          if (RM) { dirty = true; return; }
          m.swap = { from: from, to: key, t0: performance.now(), t: 0 };
          dirty = true;
        }
      },
      warm: function (keys) { keys.forEach(function (k) { ensure(k); }); },
      measure: measure,
      stats: function () { return { level: level, live: live.length, gl2: isGL2 }; }
    };
    window.__world = api;
    return api;
  }
  window.ShoreWorld = World;
})();
