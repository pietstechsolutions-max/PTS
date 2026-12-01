/*! PietsScene v1.0 (2026-12-01) - scroll-driven depth scenes for the Piets site.
   One still + its depth map per shot. As you scroll, the camera pushes, pans or slides and the
   depth map moves near things more than far things (2.5D). WebGL 1, no dependencies.
   Each <section class="scn" data-scn="a,b,c"> gets its own small GL context, made when it comes
   near the screen and released when it is far away. Reduced motion: still pictures, no loop. */
(function () {
  'use strict';
  var doc = document.documentElement;
  var mq = function (q) { return !!(window.matchMedia && matchMedia(q).matches); };
  var RM = mq('(prefers-reduced-motion: reduce)');
  var EMBED = (function () { try { return window.self !== window.top; } catch (e) { return true; } })();
  var TOUCH = mq('(hover: none) and (pointer: coarse)');
  var BASE = (document.currentScript && document.currentScript.src || '').replace(/scene\.js.*$/, 'sc/');
  var secs = [].slice.call(document.querySelectorAll('section.scn'));
  if (!secs.length) return;
  if (RM) { doc.classList.add('scn-static'); return; }

  // camera moves: [scale0, scale1, panX0, panX1, panY0, panY1, camX0, camX1, camY0, camY1]
  var MOVES = {
    push:  [1.04, 1.14, 0, 0, 0, 0, -0.6, 0.6, 0.3, -0.3],
    pull:  [1.14, 1.04, 0, 0, 0, 0, 0.6, -0.6, -0.2, 0.2],
    pan:   [1.08, 1.10, -0.035, 0.035, 0, 0, -1, 1, 0, 0],
    panl:  [1.08, 1.10, 0.035, -0.035, 0, 0, 1, -1, 0, 0],
    rise:  [1.08, 1.11, 0, 0, 0.03, -0.03, 0, 0, -1, 1],
    orbit: [1.07, 1.09, -0.02, 0.02, 0.006, -0.006, -1.2, 1.2, 0.2, -0.2]
  };
  var VS = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
  var FS = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nvarying vec2 v;',   // phones: mediump texture coordinates look blocky
    'uniform sampler2D tA,dA,tB,dB;uniform vec2 res,imA,imB,fA,fB;uniform vec4 cA,cB,kA,kB;uniform float mixv,dim;',
    'vec3 shot(sampler2D t,sampler2D d,vec2 im,vec2 f,vec4 c,vec4 k){',
    ' float rs=res.x/res.y,ri=im.x/im.y;vec2 s=rs>ri?vec2(1.,ri/rs):vec2(rs/ri,1.);',
    ' vec2 h=s*.5/c.x;vec2 cc=clamp(f+c.yz,h,1.-h);vec2 u=cc+(v-.5)*s/c.x;',
    ' vec2 o=k.xy*.018;float z=texture2D(d,u).r;vec2 w=u-o*(z-.45);',
    ' z=texture2D(d,w).r;w=u-o*(z-.45);',
    ' return texture2D(t,clamp(w,.002,.998)).rgb;}',
    'void main(){vec3 a=shot(tA,dA,imA,fA,cA,kA);vec3 b=mixv>0.001?shot(tB,dB,imB,fB,cB,kB):a;',
    ' vec3 col=mix(a,b,smoothstep(0.,1.,mixv));',
    ' vec2 q=v-.5;col*=1.-dot(q,q)*.55;col*=dim;gl_FragColor=vec4(col,1.);}'
  ].join('\n');

  var dprMax = EMBED ? 1 : (TOUCH ? 1.5 : 2);
  var CAN_BMP = typeof createImageBitmap === 'function' && typeof fetch === 'function' && location.protocol !== 'file:';
  var UPQ = [], STAT = {up: 0, ups: 0, draw: 0, level: 0}, RSCALE = 1;
  var portrait = function () { return innerHeight > innerWidth * 1.1; };
  var phoneSet = function () { return TOUCH || innerWidth < 768; };

  function Scene(sec) {
    this.sec = sec; this.stage = sec.querySelector('.scn-stage'); this.cv = sec.querySelector('canvas.scn-gl');
    this.ids = sec.getAttribute('data-scn').split(',');
    this.moves = (sec.getAttribute('data-moves') || '').split(',');
    this.fx = (sec.getAttribute('data-fx') || '').split(',');
    this.caps = [].slice.call(sec.querySelectorAll('.scn-cap'));
    this.dots = [].slice.call(sec.querySelectorAll('.scn-dots i'));
    this.poster = sec.querySelector('.scn-poster'); this.src = sec.querySelector('.scn-stage source');
    this.n = this.ids.length; this.top = 0; this.span = 1; this.gl = null; this.tex = {}; this.last = -1; this.ci = -1;
    this.measure();
  }
  Scene.prototype.measure = function () {
    var r = this.sec.getBoundingClientRect(); this.top = r.top + (window.scrollY || pageYOffset);
    this.span = Math.max(1, this.sec.offsetHeight - innerHeight); this.h = this.sec.offsetHeight;
    this.vw = this.stage.clientWidth; this.vh = this.stage.clientHeight;
    this.set = portrait() && phoneSet() ? 'p' : (phoneSet() ? 'm' : 'd');
    if (this.gl) this.size();
    this.last = -1;
  };
  Scene.prototype.size = function () {
    var dpr = Math.min(window.devicePixelRatio || 1, dprMax) * RSCALE;
    var w = Math.round(this.vw * dpr), h = Math.round(this.vh * dpr);
    var cap = 2.6e6; if (w * h > cap) { var k = Math.sqrt(cap / (w * h)); w = Math.round(w * k); h = Math.round(h * k); }
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    if (this.gl) this.gl.viewport(0, 0, w, h);
  };
  Scene.prototype.init = function () {
    if (this.gl || this.failed) return;
    var gl = null;
    try { gl = this.cv.getContext('webgl', {alpha: false, antialias: false, depth: false, premultipliedAlpha: false, powerPreference: 'low-power'}); } catch (e) {}
    if (!gl) { this.failed = true; this.sec.classList.add('scn-nogl'); return; }
    var sh = function (t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    var pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { this.failed = true; this.sec.classList.add('scn-nogl'); return; }
    gl.useProgram(pr);
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.u = {}; var self = this;
    'tA dA tB dB res imA imB fA fB cA cB kA kB mixv dim'.split(' ').forEach(function (k) { self.u[k] = gl.getUniformLocation(pr, k); });
    gl.uniform1i(this.u.tA, 0); gl.uniform1i(this.u.dA, 1); gl.uniform1i(this.u.tB, 2); gl.uniform1i(this.u.dB, 3);
    this.gl = gl; this.tex = {}; this.size();
    this.load(0); if (this.n > 1) this.load(1);   // upload the first two shots before the scene reaches the screen
    this.cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); self.gl = null; self.tex = {}; self.sec.classList.remove('scn-ready'); self.fresh(); }, false);
  };
  Scene.prototype.release = function () {
    if (!this.gl) return;
    var gl = this.gl; for (var k in this.tex) { if (this.tex[k].t) gl.deleteTexture(this.tex[k].t); if (this.tex[k].d) gl.deleteTexture(this.tex[k].d); }
    this.tex = {}; var ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
    this.gl = null; this.sec.classList.remove('scn-ready'); this.last = -1;
    this.fresh();
  };
  // a released or lost context can't be used again: swap in a new, empty canvas for next time
  Scene.prototype.fresh = function () {
    var nc = this.cv.cloneNode(false); if (this.cv.parentNode) this.cv.parentNode.replaceChild(nc, this.cv); this.cv = nc;
  };
  Scene.prototype.load = function (i) {
    var id = this.ids[i], key = id + this.set, self = this;
    if (!id || this.tex[key]) return this.tex[key];
    var e = this.tex[key] = {ok: false, t: null, d: null, w: 16, h: 9, n: 0};
    var suf = this.set === 'p' ? ['-p', '-pd'] : this.set === 'm' ? ['-m', '-d'] : ['', '-d'];
    [0, 1].forEach(function (j) {
      // decode off the main thread (createImageBitmap), then upload at most one texture per frame
      var url = BASE + id + suf[j] + '.webp';
      var put = function (im) { UPQ.push(function () { upload(im); }); };
      if (CAN_BMP) fetch(url).then(function (r) { return r.blob(); }).then(function (bl) { return createImageBitmap(bl); }).then(put, function () { viaImg(); });
      else viaImg();
      function viaImg() { var im = new Image(); im.onload = function () { if (im.decode) im.decode().then(function () { put(im); }, function () { put(im); }); else put(im); }; im.src = url; }
      function upload(im) {
        var gl = self.gl; if (!gl || self.tex[key] !== e) { if (im.close) im.close(); return; }
        var t0 = performance.now();
        var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);   // RGBA = the fast upload path
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (j) e.d = t; else { e.t = t; e.w = im.naturalWidth || im.width; e.h = im.naturalHeight || im.height; }
        if (im.close) im.close();
        STAT.up = Math.max(STAT.up, performance.now() - t0); STAT.ups++;
        if (++e.n === 2) { e.ok = true; self.last = -1; }
      }
    });
    // keep only the shot on screen, the one before it and the next two (and only the current picture size)
    var cur = this.cur || 0;
    Object.keys(this.tex).forEach(function (k) {
      var idx = self.ids.indexOf(k.slice(0, -1)), en = self.tex[k];
      if (en.ok && (idx < cur - 1 || idx > cur + 2 || k.slice(-1) !== self.set)) {
        self.gl.deleteTexture(en.t); self.gl.deleteTexture(en.d); delete self.tex[k];
      }
    });
    return e;
  };
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  Scene.prototype.cam = function (i, t) {
    var m = MOVES[this.moves[i]] || MOVES.push; t = ease(Math.max(0, Math.min(1, t)));
    return {s: lerp(m[0], m[1], t), x: lerp(m[2], m[3], t), y: lerp(m[4], m[5], t), kx: lerp(m[6], m[7], t), ky: lerp(m[8], m[9], t)};
  };
  Scene.prototype.frame = function (y) {
    var p = Math.max(0, Math.min(1, (y - this.top) / this.span));
    var f = p * this.n, i = Math.min(this.n - 1, Math.floor(f)), t = f - i;
    var XF = 0.22, mixv = (i < this.n - 1 && t > 1 - XF) ? (t - (1 - XF)) / XF : 0;
    // captions and dots follow the shot that owns most of the screen
    var ci = mixv > 0.5 ? i + 1 : i;
    if (ci !== this.ci) {
      this.ci = ci;
      this.caps.forEach(function (c, k) { c.classList.toggle('on', k === ci); });
      this.dots.forEach(function (d, k) { d.classList.toggle('on', k === ci); });
      this.sec.classList.toggle('scn-later', ci > 0);
      // no WebGL (old phone, blocked GPU): still change the picture with the caption
      if (this.failed && this.poster) {
        var id = this.ids[ci], b = BASE + id;
        if (this.src) this.src.srcset = b + '-p.webp';
        this.poster.src = b + '-m.webp'; this.poster.alt = (this.caps[ci] && this.caps[ci].querySelector('img')) ? this.caps[ci].querySelector('img').alt : '';
      }
    }
    var vis = y + innerHeight > this.top && y < this.top + this.h;
    if (!this.gl || !vis) return;
    var key = Math.round(p * 2000);
    this.cur = i;
    var A = this.load(i), B = this.load(Math.min(this.n - 1, i + 1));
    if (i + 2 < this.n && t > 0.5) this.load(i + 2);
    if (key === this.last || !A || !A.ok) return;
    if (mixv > 0 && (!B || !B.ok)) mixv = 0;
    this.last = key;
    var gl = this.gl, u = this.u;
    var a = this.cam(i, t * 0.9), b = this.cam(i + 1, (t - (1 - XF)) * 0.9);
    var fa = +this.fx[i] || 0.5, fb = +this.fx[i + 1] || 0.5;
    if (this.set === 'p') { fa = 0.5; fb = 0.5; }   // the portrait set is already cropped around the subject
    gl.uniform2f(u.res, this.cv.width, this.cv.height);
    gl.uniform2f(u.imA, A.w, A.h); gl.uniform2f(u.fA, fa, 0.5);
    gl.uniform4f(u.cA, a.s, a.x, a.y, 0); gl.uniform4f(u.kA, a.kx, a.ky, 0, 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A.t); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, A.d);
    if (mixv > 0) {
      gl.uniform2f(u.imB, B.w, B.h); gl.uniform2f(u.fB, fb, 0.5);
      gl.uniform4f(u.cB, b.s, b.x, b.y, 0); gl.uniform4f(u.kB, b.kx, b.ky, 0, 0);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, B.t); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, B.d);
    } else { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, A.t); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, A.d); }
    gl.uniform1f(u.mixv, mixv); gl.uniform1f(u.dim, 1.0);
    var t0 = performance.now();
    if (!window.__scnNoDraw) gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    STAT.draw = Math.max(STAT.draw, performance.now() - t0);
    if (!this.ready) { this.ready = true; }
    this.sec.classList.add('scn-ready');
  };

  var S = secs.map(function (s) { return new Scene(s); });
  var lastW = innerWidth, lastH = innerHeight;
  function remeasure() { S.forEach(function (s) { s.measure(); }); }
  window.addEventListener('resize', function () {
    // phones: the address bar sliding changes only the height a little - ignore that
    if (TOUCH && innerWidth === lastW && Math.abs(innerHeight - lastH) < 160) return;
    lastW = innerWidth; lastH = innerHeight; remeasure();
  });
  window.addEventListener('load', remeasure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
  setTimeout(remeasure, 1500);
  var ro = window.ResizeObserver ? new ResizeObserver(function () { remeasure(); }) : null;
  if (ro) ro.observe(document.body);

  // The first WebGL context and shader on a page cost the browser 100-200 ms (measured 183 ms on an M2 Mac).
  // Pay that while nobody is scrolling: right after load, a 1x1 warm-up context with the same shader,
  // then each scene is made early in a quiet moment instead of in the middle of a scroll.
  var lastScroll = 0, warmCv = null;
  window.addEventListener('scroll', function () { lastScroll = performance.now(); }, {passive: true});
  var idle = window.requestIdleCallback ? function (f) { requestIdleCallback(f, {timeout: 2500}); } : function (f) { setTimeout(f, 600); };
  function quiet(ms) { return performance.now() - lastScroll > (ms || 350) && !document.hidden; }
  function warmUp() {
    if (!quiet()) { setTimeout(function () { idle(warmUp); }, 500); return; }
    var tw = performance.now();
    try {
      warmCv = document.createElement('canvas'); warmCv.width = warmCv.height = 1;
      var gl = warmCv.getContext('webgl', {alpha: false, antialias: false, depth: false, powerPreference: 'low-power'});
      if (gl) {
        var sh = function (t, src) { var o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); return o; };
        var pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
        gl.linkProgram(pr); gl.getProgramParameter(pr, gl.LINK_STATUS); gl.useProgram(pr); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.finish();
      }
    } catch (e) {}
    STAT.warm = Math.round(performance.now() - tw);
    idle(early);
  }
  window.addEventListener('load', function () { setTimeout(function () { idle(warmUp); }, 700); });
  function early() {
    var y = window.scrollY || pageYOffset, vh = innerHeight;
    if (quiet(800)) for (var k = 0; k < S.length; k++) {   // after a jump, let the films load first
      var s = S[k];
      if (!s.gl && !s.failed && s.top + s.h > y && s.top - y < vh * 7) { s.init(); s.early = true; break; }   // one per quiet moment
    }
    setTimeout(function () { idle(early); }, 900);
  }

  var slow = 0, prev = 0;
  function loop(now) {
    var y = window.scrollY || pageYOffset, vh = innerHeight, drew = false;
    if (UPQ.length) UPQ.shift()();
    for (var k = 0; k < S.length; k++) {
      var s = S[k], near = y + vh * 2.5 > s.top && y < s.top + s.h + vh * 1.5;
      if (s.gl && y + vh > s.top && y < s.top + s.h) drew = true;
      var far = (y + vh * 8 < s.top) || y > s.top + s.h + vh * 3;
      if (near && !s.gl && !s.failed) s.init();
      else if (far && s.gl) s.release();
      if (near) s.frame(y);
    }
    // governor: if frames run long while scenes draw, draw fewer pixels
    if (prev && drew && !document.hidden) { var dt = now - prev; slow = dt > 34 ? slow + 1 : Math.max(0, slow - 0.25); if (slow > 20 && STAT.level < 2) {
        // step 1: no more than 1 pixel per CSS pixel; step 2: draw 70% and let the browser scale it
        if (dprMax > 1 && STAT.level === 0) dprMax = 1; else RSCALE = 0.7;
        STAT.level = dprMax === 1 && RSCALE < 1 ? 2 : 1; slow = 0;
        S.forEach(function (s) { if (s.gl) { s.size(); s.last = -1; } });
      } }
    prev = now;
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  window.__scenes = S; window.__scnStat = STAT;
})();
