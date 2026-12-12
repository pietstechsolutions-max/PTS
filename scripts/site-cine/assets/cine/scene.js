/*! PietsWorld v3.0 (2026-12-05) - one continuous world behind the whole page. v3: one blue-hour colour (no purple), and a
   per-frame report (W.onHud) so hud.js can pin live overlays to things in the pictures.
   v1 gave each scene its own picture box, with plain sections in between. v2 draws ONE fixed full-screen
   canvas behind everything after the hero: the scenes are clear windows onto it, and every other section
   sits over the same world, dimmed to navy, while it keeps drifting and dissolving to the next shot.
   Scroll drives a camera (push / pan / rise / orbit) over still + depth-map pairs (2.5D), shots cross-fade,
   the colour grade and tint run top to bottom like one film, and on desktop the world leans with the mouse.
   One WebGL 1 context for the page, warmed up while idle. No WebGL: the pictures still change with the
   captions and the page keeps its plain background. Reduced motion: still pictures, no loop. */
(function () {
  'use strict';
  var doc = document.documentElement;
  var mq = function (q) { return !!(window.matchMedia && matchMedia(q).matches); };
  var RM = mq('(prefers-reduced-motion: reduce)');
  var EMBED = (function () { try { return window.self !== window.top; } catch (e) { return true; } })();
  var TOUCH = mq('(hover: none) and (pointer: coarse)');
  var FINE = mq('(hover: hover) and (pointer: fine)');
  var BASE = (document.currentScript && document.currentScript.src || '').replace(/scene\.js.*$/, 'sc/');
  var secs = [].slice.call(document.querySelectorAll('section.scn'));
  if (!secs.length) return;
  if (RM) { doc.classList.add('scn-static'); return; }
  var after = document.querySelector('.after'), foot = document.querySelector('.foot');

  // camera moves: [scale0, scale1, panX0, panX1, panY0, panY1, camX0, camX1, camY0, camY1]
  var MOVES = {
    push:  [1.04, 1.14, 0, 0, 0, 0, -0.6, 0.6, 0.3, -0.3],
    pull:  [1.14, 1.04, 0, 0, 0, 0, 0.6, -0.6, -0.2, 0.2],
    pan:   [1.08, 1.10, -0.035, 0.035, 0, 0, -1, 1, 0, 0],
    panl:  [1.08, 1.10, 0.035, -0.035, 0, 0, 1, -1, 0, 0],
    rise:  [1.08, 1.11, 0, 0, 0.03, -0.03, 0, 0, -1, 1],
    clip:  [1.03, 1.03, 0, 0, 0, 0, 0, 0, 0, 0],   // v12.2: a shot that is a real clip moves by itself; the camera holds still
    orbit: [1.07, 1.09, -0.02, 0.02, 0.006, -0.006, -1.2, 1.2, 0.2, -0.2]
  };
  var VS = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
  var FS = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nvarying vec2 v;',   // phones: mediump texture coordinates look blocky
    'uniform sampler2D tA,dA,tB,dB;uniform vec2 res,imA,imB,fA,fB;uniform vec4 cA,cB,kA,kB;uniform float mixv,dim;uniform vec3 tint;',
    'uniform float blur,rp;uniform vec4 lA,lB;',   // lA/lB: which quarter of a 2 x 2 clip sheet to read (0,0,1,1 = the whole still)
    // a soft depth-of-field behind ordinary sections: centre + 8 taps, only when blur is on
    'vec3 tap(sampler2D t,vec2 w,vec4 l){return texture2D(t,l.xy+clamp(w,.003,.997)*l.zw).rgb;}',
    'vec3 soft(sampler2D t,vec2 w,float r,vec4 l){if(r<.0004)return tap(t,w,l);vec2 a=vec2(r,0.),b=vec2(0.,r*res.x/res.y),c=(a+b)*.72,d=(a-b)*.72;',
    ' return tap(t,w,l)*.2+(tap(t,w+a,l)+tap(t,w-a,l)+tap(t,w+b,l)+tap(t,w-b,l)+tap(t,w+c,l)+tap(t,w-c,l)+tap(t,w+d,l)+tap(t,w-d,l))*.1;}',
    'vec3 shot(sampler2D t,sampler2D d,vec2 im,vec2 f,vec4 c,vec4 k,vec4 l){',
    ' float rs=res.x/res.y,ri=im.x/im.y;vec2 s=rs>ri?vec2(1.,ri/rs):vec2(rs/ri,1.);',
    ' vec2 h=s*.5/c.x;vec2 cc=clamp(f+c.yz,h,1.-h);vec2 u=cc+(v-.5)*s/c.x;',
    ' vec2 o=k.xy*.018;float z=texture2D(d,u).r;vec2 w=u-o*(z-.45);',
    ' z=texture2D(d,w).r;w=u-o*(z-.45);',
    ' return soft(t,w,blur*.011,l);}',
    // v19 (Matt, Dec 6 2026: "revamp it ... more eye catching"): the glue behind ordinary sections is a wide, soft river of signal light with
    // five bright strands, drawn in this same picture pass (no second canvas, no files). It moves with the scroll, so a still page draws nothing new.
    // v20 (Matt, Dec 6 2026, 12:50 PM: "why are you still only using higgsfield when i gave a bunch of other options"): behind the ordinary
    // sections the page now shows a real-time 3D field of signal dots - the ONE mechanic taken from the free GetLayers "Flow Wave" layer on
    // Matt's list (commercial licence), rebuilt here from its preview in Piets blue. No files, no credits. It moves with the scroll.
    'float hw(vec2 q){return .26*sin(q.x*.9+rp*1.1)+.17*sin(q.y*1.35-rp*.8+q.x*.5)+.08*sin(q.x*2.3+q.y*1.9+rp*1.7);}',
    'vec3 flow(vec2 u0){vec2 uv=vec2(u0.x,1.-u0.y);float asp=res.x/res.y;vec3 c=mix(vec3(.022,.066,.185),vec3(.040,.150,.380),uv.y)+vec3(.02,.11,.24)*exp(-3.*length((uv-vec2(.86,.10))*vec2(asp,1.)));',
    ' float a=0.;for(int i=0;i<22;i++){float z=1.+float(i)*.30;float k=z*1.15;float xw=(uv.x-.5)*asp*k;float y=.80-(.62-hw(vec2(xw,z)))/z;',
    '  float dx=(fract(xw*13.)-.5)/(13.*k);float r=length(vec2(dx,uv.y-y));float w=.0052/z+.0010;a+=smoothstep(w,w*.25,r)*(1.-float(i)/25.)*1.15;}',
    ' return c+vec3(.30,.78,1.)*min(a,1.);}',
    'void main(){vec3 a=shot(tA,dA,imA,fA,cA,kA,lA);vec3 b=mixv>0.001?shot(tB,dB,imB,fB,cB,kB,lB):a;',
    ' vec3 col=mix(a,b,smoothstep(0.,1.,mixv));',
    // one grade for every picture so they read as one film: cool the highlights a touch, deep ink blacks (not flat navy)
    ' col*=vec3(.97,.99,1.04);col=mix(vec3(.010,.018,.045),vec3(1.),col);',
    ' vec2 q=v-.5;col*=1.-dot(q,q)*(.55+.35*dim);',
    // v12b (Matt, Dec 4: "get rid of the bland blue background"): behind ordinary sections the picture stays a picture,
    // darker and soft, with cyan and blue light (v14: no purple), instead of sinking into one flat blue
    ' vec3 dk=col*(1.-.15*dim);dk=mix(dk,tint,dim*.03);',   // v19.2: behind the sections the picture reads as a real, sharp photo (the second review still saw a ghost)   // v19: a little lighter behind the words (was .58 and .3), and the picture stays sharp (no soft focus)
    ' dk+=dim*(vec3(.004,.05,.07)*smoothstep(.85,0.,length((v-vec2(.08,.1))*vec2(1.6,1.)))+vec3(.006,.03,.085)*smoothstep(.85,0.,length((v-vec2(.92,.92))*vec2(1.4,1.))));',
    ' if(dim>.01){float m=smoothstep(0.,.75,dim);dk=mix(dk,flow(v),m);}',   // v22.3 (Matt, Dec 8: "still slightly glitchy"): the dot field fades in over the whole picture; the old seam raced up the screen at about 2.5x the page and read as a glitch
    ' gl_FragColor=vec4(dk,1.);}'
  ].join('\n');

  var dprMax = 2;   // v18.2 (Matt, Dec 6: "make it the best quality you can"): full sharpness everywhere, also inside a frame (the demo copy used to draw at half sharpness); the governor below steps it down only on a screen that proves too slow
  var CAN_BMP = typeof createImageBitmap === 'function' && typeof fetch === 'function' && location.protocol !== 'file:';
  var UPQ = [], STAT = {up: 0, ups: 0, draw: 0, level: 0, warm: 0, world: 0}, RSCALE = 1;
  var portrait = function () { return innerHeight > innerWidth * 1.1; };
  var phoneSet = function () { return TOUCH || innerWidth < 768; };
  var DIM = 1.0;           // v12b: full 'behind the words' look (darker, softer picture); was 0.86 = sink to flat navy
  var XF = 0.22;           // last part of each shot that dissolves into the next
  var XFMS = 480;          // v18.2: how long that dissolve takes on the clock
  // the page's own background, top to bottom (the old .after gradient), used as the tint behind sections
  var TINT = [[0, [5, 12, 34]], [0.4, [4, 10, 30]], [0.72, [4, 10, 30]], [1, [3, 8, 26]]];   // v14: one deep blue-hour ink, top to bottom

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function sstep(a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  // camera settles in the middle of a shot (where its caption is read) and moves faster near the dissolves
  function linger(x) { var L = 0.45, c = x - 0.5; return (1 - L) * x + L * (4 * c * c * c + 0.5); }

  // ---- scenes: geometry + captions (the pictures come from the world) ----
  function Scene(sec) {
    this.sec = sec; this.stage = sec.querySelector('.scn-stage');
    this.ids = sec.getAttribute('data-scn').split(',');
    this.moves = (sec.getAttribute('data-moves') || '').split(',');
    this.fx = (sec.getAttribute('data-fx') || '').split(',').map(function (x) { return +x || 0.5; });
    this.caps = [].slice.call(sec.querySelectorAll('.scn-cap'));
    this.dots = [].slice.call(sec.querySelectorAll('.scn-dots i'));
    this.poster = sec.querySelector('.scn-poster'); this.src = sec.querySelector('.scn-stage source');
    this.n = this.ids.length; this.ci = -1; this.g14 = sec.classList.contains('g14');
    this.clip = (sec.getAttribute('data-clip') || '').split(',').map(function (x) { return +x || 0; });   // frames per shot that is a clip, 0 = still
  }
  Scene.prototype.measure = function () {
    var r = this.sec.getBoundingClientRect(); this.top = r.top + (window.scrollY || pageYOffset);
    this.h = this.sec.offsetHeight; this.span = Math.max(1, this.h - innerHeight); this.end = this.top + this.h;
  };
  Scene.prototype.state = function (y) {
    var p = clamp((y - this.top) / this.span, 0, 1), f = p * this.n, i = Math.min(this.n - 1, Math.floor(f)), t = Math.min(1, f - i);
    var mixv = (i < this.n - 1 && t > 1 - XF) ? (t - (1 - XF)) / XF : 0;
    return {i: i, t: t, mixv: mixv};
  };
  Scene.prototype.captions = function (y, fallback) {
    var s = this.state(y), ci = s.mixv > 0.5 ? s.i + 1 : s.i;
    if (ci === this.ci) return;
    this.ci = ci;
    this.caps.forEach(function (c, k) { c.classList.toggle('on', k === ci); });
    this.dots.forEach(function (d, k) { d.classList.toggle('on', k === ci); });
    this.sec.classList.toggle('scn-later', ci > 0);
    if (fallback && this.poster) {   // no WebGL: still change the picture with the caption
      var b = BASE + this.ids[ci];
      if (this.src) this.src.srcset = b + '-p.webp';
      this.poster.src = b + '-m.webp';
      var im = this.caps[ci] && this.caps[ci].querySelector('img'); this.poster.alt = im ? im.alt : '';
    }
  };
  var S = secs.map(function (s) { return new Scene(s); });

  // ---- the world ----
  var W = {cv: null, gl: null, u: null, tex: {}, set: 'd', last: '', ready: false, failed: false, lost: 0,
           top: 0, footTop: Infinity, afterTop: 0, afterH: 1, docH: 1};
  function cam(move, t, extraScale) {
    var m = MOVES[move] || MOVES.push; t = clamp(t, 0, 1);
    var s = lerp(m[0], m[1], t) * (1 + (extraScale || 0));
    return {s: s, x: lerp(m[2], m[3], t), y: lerp(m[4], m[5], t), kx: lerp(m[6], m[7], t), ky: lerp(m[8], m[9], t)};
  }
  function tintAt(y) {
    var f = clamp((y + innerHeight * 0.5 - W.afterTop) / W.afterH, 0, 1), k = 0;
    while (k < TINT.length - 2 && f > TINT[k + 1][0]) k++;
    var a = TINT[k], b = TINT[k + 1], u = clamp((f - a[0]) / (b[0] - a[0]), 0, 1);
    return [lerp(a[1][0], b[1][0], u) / 255, lerp(a[1][1], b[1][1], u) / 255, lerp(a[1][2], b[1][2], u) / 255];
  }
  // what the world shows at scroll position y: shot A (and B dissolving in), each with its camera, plus the dim
  function worldAt(y) {
    var vh = innerHeight, j, s, st;
    W.dissolving = false;
    // dim: 0 inside a scene's pinned stretch, rising to DIM over ordinary sections
    var vis = 0, visG = 0;
    for (j = 0; j < S.length; j++) {
      s = S[j];
      var vin = sstep(s.top - vh * 0.6, s.top, y), vout = 1 - sstep(s.end - vh * 1.0, s.end - vh * 0.55, y);
      vis = Math.max(vis, Math.min(vin, vout));
      if (s.g14) visG = Math.max(visG, Math.min(vin, vout));
    }
    W.visG = visG;
    var dim = DIM * (1 - vis);
    // before the first scene: hold its first shot, creeping in
    if (y < S[0].top) {
      s = S[0]; var u0 = clamp((y - W.afterTop + vh) / Math.max(1, s.top - W.afterTop + vh), 0, 1);
      return {a: [s, 0, cam(s.moves[0], 0, -0.03 * (1 - u0)), clipF(s, 0, 0), 0, 0], b: null, mixv: 0, dim: dim};
    }
    for (j = 0; j < S.length; j++) {
      s = S[j];
      if (y >= s.top && y <= s.end) {
        st = s.state(y);
        var past = clamp((y - s.top - s.span) / vh, 0, 1);   // the stage is scrolling away: keep the camera alive
        // v18.2 (Matt, Dec 6: "fix some of the scenes from looking so glitchy"): the change from one shot to the next runs on the clock,
        // not on the scroll position. Scroll decides WHICH shot is wanted; the dissolve itself always takes XFMS. A page that stops
        // between two shots can no longer rest on two pictures printed over each other with the old labels still on top.
        var want = st.mixv > 0.5 ? st.i + 1 : st.i, nowT = performance.now();
        if (s.dI === undefined || nowT - (s.dSeen || 0) > 400) { s.dI = want; s.dTo = want; s.dMix = 0; }   // first look, or back after being away: no catching up
        var dtm = Math.min(170, nowT - (s.dSeen || nowT)); s.dSeen = nowT;   // on a slow screen the change still ends on time (in three or four pictures) instead of dragging
        if (want !== s.dTo) {
          if (s.dI === s.dTo) { s.dTo = want; s.dMix = 0; }                                // at rest: begin
          else if (want === s.dI) { s.dI = s.dTo; s.dTo = want; s.dMix = 1 - s.dMix; }     // turned back half way: run it the other way from where it is
          else { if (s.dMix >= 0.5) s.dI = s.dTo; s.dTo = want; s.dMix = 0; }               // a third shot is wanted: go from whichever shows more
        }
        if (s.dI !== s.dTo) {
          var tN = W.tex[s.ids[s.dTo] + W.set];
          if ((tN && tN.ok) || s.clip[s.dTo]) { s.dMix += dtm / XFMS; if (s.dMix >= 1) { s.dI = s.dTo; s.dMix = 0; } }   // wait for the next picture before leaving this one
        }
        var shotAt = function (k) {
          var tt = k === st.i ? st.t : (k < st.i ? 1 : 0);
          var tk = (k === s.n - 1 && k === st.i) ? linger(tt) * 0.9 + past * 0.1 : linger(tt) * 0.9;
          return [s, k, cam(s.moves[k], tk, 0), clipF(s, k, (tt - 0.04) / 0.84), tt, clamp((tt - 0.04) / 0.84, 0, 1)];
        };
        W.dissolving = s.dI !== s.dTo;
        return {a: shotAt(s.dI), b: W.dissolving ? shotAt(s.dTo) : null, mixv: W.dissolving ? s.dMix : 0, dim: dim};
      }
      var nx = S[j + 1];
      if (nx && y > s.end && y < nx.top) {   // between two scenes: drift on, then dissolve into the next scene
        var u = clamp((y - s.end) / (nx.top - s.end), 0, 1), li = s.n - 1;
        return {a: [s, li, cam(s.moves[li], 1, 0.035 * u), clipF(s, li, 1), 1, 1], b: [nx, 0, cam(nx.moves[0], 0, -0.03 * (1 - u)), clipF(nx, 0, 0), 0, 0],
                mixv: sstep(0.3, 0.8, u), dim: dim};
      }
    }
    s = S[S.length - 1];   // after the last scene: keep drifting on its last shot
    var ue = clamp((y - s.end) / Math.max(vh, W.docH - s.end), 0, 1);
    // v19.1 (after the fresh review: "navy boxes floating on a ghost photo"): behind the ordinary sections the picture is sharp, only lightly
    // dimmed, and it CHANGES from section to section - the page's own pictures, last one first. The change runs on the clock, like the scenes.
    var nowB = performance.now(), sy19 = window.pageYOffset || 0;
    if (!W.bdTops) { W.bdTops = [];   /* v22.1: section tops are read once after each measure(), not every 700 ms mid-scroll (forced layout = hitch) */ var secs19 = document.querySelectorAll('.after > section:not(.scn)');
      for (var q19 = 0; q19 < secs19.length; q19++) { var t19 = secs19[q19].getBoundingClientRect().top + sy19; if (t19 >= s.end - vh) W.bdTops.push(t19); } }
    var k19 = 0; for (var r19 = 0; r19 < W.bdTops.length; r19++) { if (sy19 + vh * 0.6 >= W.bdTops[r19]) k19++; }
    var wantB = (s.n - 1 - (Math.max(0, k19 - 1) % s.n) + s.n) % s.n;
    if (s.bI === undefined || nowB - (s.bSeen || 0) > 400) { s.bI = wantB; s.bTo = wantB; s.bMix = 0; }
    var dtB = Math.min(170, nowB - (s.bSeen || nowB)); s.bSeen = nowB;
    if (wantB !== s.bTo) { if (s.bI === s.bTo) { s.bTo = wantB; s.bMix = 0; } else if (wantB === s.bI) { s.bI = s.bTo; s.bTo = wantB; s.bMix = 1 - s.bMix; } else { if (s.bMix >= 0.5) s.bI = s.bTo; s.bTo = wantB; s.bMix = 0; } }
    if (s.bI !== s.bTo) { var tB19 = W.tex[s.ids[s.bTo] + W.set]; if ((tB19 && tB19.ok) || s.clip[s.bTo]) { s.bMix += dtB / 700; if (s.bMix >= 1) { s.bI = s.bTo; s.bMix = 0; } } }
    var bd19 = function (k) { return [s, k, cam(s.moves[k], k === s.n - 1 ? 1 : 0.2, k === s.n - 1 ? 0.035 * ue : 0), clipF(s, k, 1), 1, 1]; };
    W.dissolving = s.bI !== s.bTo;
    return {a: bd19(s.bI), b: W.dissolving ? bd19(s.bTo) : null, mixv: W.dissolving ? s.bMix : 0, dim: dim};
  }

  function size() {
    if (!W.cv) return;
    var dpr = Math.min(window.devicePixelRatio || 1, dprMax) * RSCALE;
    var cw = W.cv.clientWidth || innerWidth, ch = W.cv.clientHeight || innerHeight;
    var w = Math.round(cw * dpr), h = Math.round(ch * dpr), cap = 3.7e6;   // v18.2: was 2.6 million pixels; the pictures are 2560 wide, so 2560 x 1440 is the most that can show
    if (w * h > cap) { var k = Math.sqrt(cap / (w * h)); w = Math.round(w * k); h = Math.round(h * k); }
    if (W.cv.width !== w || W.cv.height !== h) { W.cv.width = w; W.cv.height = h; }
    if (W.gl) W.gl.viewport(0, 0, w, h);
    W.last = '';
  }
  function measure() {
    S.forEach(function (s) { s.measure(); });
    var sy = window.scrollY || pageYOffset;
    W.afterTop = after ? after.getBoundingClientRect().top + sy : 0;
    W.afterH = after ? Math.max(1, after.offsetHeight) : 1;
    W.footTop = foot ? foot.getBoundingClientRect().top + sy : Infinity;
    W.docH = doc.scrollHeight;
    W.bdTops = null;   // v22.1: re-read the section tops on the next frame after a resize/load
    var set = portrait() && phoneSet() ? 'p' : (phoneSet() ? 'm' : 'd');
    if (set !== W.set) { W.set = set; }
    size();
  }
  function fallback() {
    W.failed = true; doc.classList.remove('world-on', 'world-ready');
    S.forEach(function (s) { s.ci = -1; });
  }
  function makeCanvas() {
    var cv = document.createElement('canvas'); cv.className = 'world-gl'; cv.setAttribute('aria-hidden', 'true');
    if (W.cv && W.cv.parentNode) W.cv.parentNode.replaceChild(cv, W.cv); else document.body.insertBefore(cv, document.body.firstChild);
    W.cv = cv;
    // v22.3: the dark scrim over a g14 scene's picture is fixed to the screen like the picture itself and fades with it, so a stage
    // leaving or entering never drags a hard dark edge across the dot field (it was drawn on the sticky stage: a line moved with the page)
    if (!W.scrim) { W.scrim = document.createElement('div'); W.scrim.className = 'world-scrim'; W.scrim.setAttribute('aria-hidden', 'true'); }
    if (cv.nextSibling !== W.scrim) cv.parentNode.insertBefore(W.scrim, cv.nextSibling);
  }
  function init() {
    if (W.gl || W.failed) return;
    makeCanvas();
    var gl = null;
    try { gl = W.cv.getContext('webgl', {alpha: false, antialias: false, depth: false, premultipliedAlpha: false, powerPreference: 'low-power'}); } catch (e) {}
    if (!gl) { fallback(); return; }
    var sh = function (t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    var pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { fallback(); return; }
    gl.useProgram(pr);
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var u = {};
    'tA dA tB dB res imA imB fA fB cA cB kA kB mixv dim tint blur rp lA lB'.split(' ').forEach(function (k) { u[k] = gl.getUniformLocation(pr, k); });
    gl.uniform1i(u.tA, 0); gl.uniform1i(u.dA, 1); gl.uniform1i(u.tB, 2); gl.uniform1i(u.dB, 3);
    W.gl = gl; W.u = u; W.tex = {};
    doc.classList.add('world-on');
    measure();
    W.cv.addEventListener('webglcontextlost', function (e) {
      e.preventDefault(); W.gl = null; W.tex = {}; W.ready = false; doc.classList.remove('world-ready');
      Object.keys(CL).forEach(function (id) { CL[id].tex = null; CL[id].sheet = -1; CL[id].upq = false; });
      if (++W.lost > 2) fallback(); else setTimeout(init, 800);
    }, false);
  }

  // ---- v12.2 (Matt, Dec 4: "i pay for a paid subscription through higgsfield figure it out"): real motion clips.
  // A shot can be a short clip (Higgsfield, started on the same still). Its frames come 4 to a file (2 x 2 sheets); the sheet that
  // holds the frame the scroll asks for is decoded off the main thread and put on the GPU (one upload per frame at most),
  // and the shader reads the right quarter. Until a sheet is ready the nearest frame already on the GPU stays (never blank);
  // until the first one is ready, the still is shown. Phones get smaller sheets. The governor's last step turns clips off.
  var CL = {}, CLN = {};
  S.forEach(function (s) { s.ids.forEach(function (id, i) { if (s.clip[i]) CLN[id] = s.clip[i]; }); });
  function pad3(i) { return (i < 10 ? '00' : i < 100 ? '0' : '') + i; }
  function clipF(s, i, p) { var n = s.clip[i]; return n ? Math.round(clamp(p, 0, 1) * (n - 1)) : -1; }
  function clipOf(id) {
    var n = CLN[id]; if (!n || W.noClip || !CAN_BMP) return null;
    return CL[id] || (CL[id] = {id: id, n: n, U: Math.ceil(n / 4), blobs: [], bm: {}, dec: {}, tex: null, sheet: -1, w: 16, h: 9, fetching: false, upq: false, used: 0});
  }
  function clipFetch(c) {   // every sheet as a small compressed file, two at a time, in order
    if (c.fetching) return; c.fetching = true;
    var dir = BASE + 'clip/' + c.id + '/' + (phoneSet() ? 'h' : 'd') + '/', next = 0, live = 0;
    function more() {
      while (live < 2 && next < c.U) (function (u) {
        live++;
        fetch(dir + 's' + pad3(u) + '.webp').then(function (r) { return r.ok ? r.blob() : null; })
          .then(function (b) { c.blobs[u] = b; live--; W.last = ''; more(); }, function () { live--; more(); });
      })(next++);
    }
    more();
  }
  function clipNeed(c, f) {
    c.used = performance.now(); clipFetch(c);
    var u = Math.floor(f / 4);
    if (c.sheet === u) return;
    if (c.bm[u]) { if (!c.upq) { c.upq = true; var fq = function () { clipUpload(c, u); }; fq.k = c.id; fq.t = performance.now(); UPQ.push(fq); } return; }
    if (c.dec[u] || !c.blobs[u]) return;
    c.dec[u] = true;
    createImageBitmap(c.blobs[u]).then(function (b) {
      c.dec[u] = false; c.bm[u] = b; W.last = '';
      Object.keys(c.bm).forEach(function (k) {   // keep at most 3 decoded sheets per clip
        if (Object.keys(c.bm).length > 3 && +k !== u && +k !== c.sheet) { if (c.bm[k].close) c.bm[k].close(); delete c.bm[k]; }
      });
    }, function () { c.dec[u] = false; });
  }
  function clipUpload(c, u) {
    c.upq = false; var gl = W.gl, b = c.bm[u]; if (!gl || !b) return;
    var t0 = performance.now();
    if (!c.tex) {
      c.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, c.tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    } else gl.bindTexture(gl.TEXTURE_2D, c.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b);
    c.sheet = u; c.w = b.width / 2; c.h = b.height / 2; W.last = '';
    STAT.up = Math.max(STAT.up, performance.now() - t0); STAT.ups++; STAT.clipUps = (STAT.clipUps || 0) + 1;
  }
  function clipFree(keep) {   // clips that are far away give back their GPU memory (the small files stay)
    var gl = W.gl, now = performance.now();
    Object.keys(CL).forEach(function (id) {
      var c = CL[id]; if (keep.indexOf(id) >= 0 || now - c.used < 4000) return;
      if (c.tex && gl) gl.deleteTexture(c.tex); c.tex = null; c.sheet = -1;
      Object.keys(c.bm).forEach(function (k) { if (c.bm[k].close) c.bm[k].close(); }); c.bm = {};
    });
  }
  // the clip frame to show for this shot right now (nearest one on the GPU), or null for the still
  function clipShow(id, f) {
    if (f < 0) return null; var c = clipOf(id); if (!c) return null;
    clipNeed(c, f); if (!c.tex || c.sheet < 0) return null;
    var g = clamp(f, c.sheet * 4, Math.min(c.n - 1, c.sheet * 4 + 3)), k = g % 4;
    return {c: c, g: g, l: [(k % 2) * 0.5, Math.floor(k / 2) * 0.5, 0.5, 0.5]};
  }

  function load(id) {
    var key = id + W.set;
    if (!id || W.tex[key]) return W.tex[key];
    var e = W.tex[key] = {ok: false, t: null, d: null, w: 16, h: 9, n: 0, used: performance.now()};
    var suf = W.set === 'p' ? ['-p', '-pd'] : W.set === 'm' ? ['-m', '-d'] : ['', '-d'];
    [0, 1].forEach(function (j) {
      // decode off the main thread (createImageBitmap), then upload at most one texture per frame
      var url = BASE + id + suf[j] + '.webp';
      var put = function (im) { var fq = function () { upload(im); }; fq.k = id; fq.t = performance.now(); UPQ.push(fq); };
      if (CAN_BMP) fetch(url).then(function (r) { return r.blob(); }).then(function (bl) { return createImageBitmap(bl); }).then(put, function () { viaImg(); });
      else viaImg();
      function viaImg() { var im = new Image(); im.onload = function () { if (im.decode) im.decode().then(function () { put(im); }, function () { put(im); }); else put(im); }; im.src = url; }
      function upload(im) {
        var gl = W.gl; if (!gl || W.tex[key] !== e) { if (im.close) im.close(); return; }
        var t0 = performance.now();
        var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);   // RGBA = the fast upload path
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (j) e.d = t; else { e.t = t; e.w = im.naturalWidth || im.width; e.h = im.naturalHeight || im.height; }
        if (im.close) im.close();
        STAT.up = Math.max(STAT.up, performance.now() - t0); STAT.ups++;
        if (++e.n === 2) { e.ok = true; W.last = ''; }
      }
    });
    return e;
  }
  // keep the shots in use plus the next ones; free the rest (and pictures of another size)
  function trim(keep) {
    var gl = W.gl, keys = Object.keys(W.tex);
    if (keys.length <= 5) return;
    keys.forEach(function (k) {
      var en = W.tex[k];
      if (en.ok && (keep.indexOf(k.slice(0, -1)) < 0 || k.slice(-1) !== W.set)) { gl.deleteTexture(en.t); gl.deleteTexture(en.d); delete W.tex[k]; }
    });
  }
  // the shots coming up next on the page, so they are ready before they are needed
  function upcoming(y) {
    var out = [], j, s, k;
    for (j = 0; j < S.length && out.length < 3; j++) {
      s = S[j]; if (s.end < y) continue;
      var from = y > s.top ? s.state(y).i : 0;
      for (k = from; k < s.n && out.length < 3; k++) out.push(s.ids[k]);
    }
    return out;
  }

  // desktop: the world leans a little toward the mouse
  var mx = 0, my = 0, sx = 0, sy = 0;
  if (FINE && !EMBED) window.addEventListener('pointermove', function (e) { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, {passive: true});

  function draw(y) {
    var gl = W.gl, u = W.u, st = worldAt(y);
    var A = st.a, B = st.b, idA = A[0].ids[A[1]], idB = B ? B[0].ids[B[1]] : null;
    var keep = [idA]; if (idB) keep.push(idB); W.cur = keep.slice();
    upcoming(y).forEach(function (id) { if (keep.indexOf(id) < 0) keep.push(id); });
    keep.forEach(load); trim(keep);
    keep.forEach(function (id) { var c = clipOf(id); if (c) clipFetch(c); }); clipFree(keep);
    var TA = W.tex[idA + W.set], TB = idB ? W.tex[idB + W.set] : null, mixv = st.mixv;
    var CA = clipShow(idA, A[3]), CB = B ? clipShow(idB, B[3]) : null;
    var okA = !!((TA && TA.ok) || CA), okB = !!((TB && TB.ok) || CB);
    if (!okA) { if (okB && mixv > 0.5) { TA = TB; CA = CB; A = B; idA = idB; TB = null; CB = null; okB = false; mixv = 0; } else return; }
    if (mixv > 0 && (!okB || idB === idA)) mixv = 0;
    sx += (mx - sx) * 0.06; sy += (my - sy) * 0.06;
    var a = A[2], b = B ? B[2] : a, tint = tintAt(y);
    var fa = W.set === 'p' ? 0.5 : A[0].fx[A[1]], fb = B ? (W.set === 'p' ? 0.5 : B[0].fx[B[1]]) : fa;   // portrait pictures are already cropped around the subject
    if (CA) fa = A[0].fx[A[1]]; if (CB) fb = B[0].fx[B[1]];   // clip frames are landscape everywhere: crop around the subject
    var lean = 0.5, ox = sx * 0.006, oy = sy * 0.004;
    if (W.onHud) W.onHud({set: W.set, mixv: mixv, vis: 1 - st.dim / DIM, cw: W.cv.clientWidth || innerWidth, ch: W.cv.clientHeight || innerHeight,
      a: {id: idA, sec: A[0].sec, i: A[1], t: A[4], cp: A[5], s: a.s, x: a.x + ox, y: a.y + oy, f: fa, w: CA ? CA.c.w : TA.w, h: CA ? CA.c.h : TA.h, clip: !!CA, fx: A[0].fx[A[1]]},
      b: (B && mixv > 0) ? {id: idB, sec: B[0].sec, i: B[1], t: B[4], cp: B[5], s: b.s, x: b.x + ox, y: b.y + oy, f: fb, w: CB ? CB.c.w : TB.w, h: CB ? CB.c.h : TB.h, clip: !!CB, fx: B[0].fx[B[1]]} : null});
    var rp19 = st.dim > 0.01 ? (y / Math.max(1, innerHeight)) * 0.62 : 0;
    var key = [rp19.toFixed(3), idA, idB, a.s.toFixed(4), a.x.toFixed(4), a.kx.toFixed(3), mixv.toFixed(3), st.dim.toFixed(3), sx.toFixed(3), sy.toFixed(3), tint[2].toFixed(3), W.cv.width, W.noBlur ? 1 : 0,
               CA ? CA.c.sheet + ':' + CA.g : '', CB ? CB.c.sheet + ':' + CB.g : ''].join('|');
    if (key === W.last) return;
    W.last = key;
    gl.uniform2f(u.res, W.cv.width, W.cv.height);
    // shot A: a clip frame (one quarter of its sheet, no parallax) or the still with its depth
    gl.uniform2f(u.imA, CA ? CA.c.w : TA.w, CA ? CA.c.h : TA.h); gl.uniform2f(u.fA, fa, 0.5);
    gl.uniform4f(u.cA, a.s, a.x + ox, a.y + oy, 0);
    if (CA) gl.uniform4f(u.kA, 0, 0, 0, 0); else gl.uniform4f(u.kA, a.kx + sx * lean, a.ky + sy * lean * 0.7, 0, 0);
    if (CA) gl.uniform4f(u.lA, CA.l[0], CA.l[1], CA.l[2], CA.l[3]); else gl.uniform4f(u.lA, 0, 0, 1, 1);
    var tA = CA ? CA.c.tex : TA.t, dA = (TA && TA.ok) ? TA.d : tA;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tA); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, dA);
    if (mixv > 0) {
      gl.uniform2f(u.imB, CB ? CB.c.w : TB.w, CB ? CB.c.h : TB.h); gl.uniform2f(u.fB, fb, 0.5);
      gl.uniform4f(u.cB, b.s, b.x + ox, b.y + oy, 0);
      if (CB) gl.uniform4f(u.kB, 0, 0, 0, 0); else gl.uniform4f(u.kB, b.kx + sx * lean, b.ky + sy * lean * 0.7, 0, 0);
      if (CB) gl.uniform4f(u.lB, CB.l[0], CB.l[1], CB.l[2], CB.l[3]); else gl.uniform4f(u.lB, 0, 0, 1, 1);
      var tB = CB ? CB.c.tex : TB.t, dB = (TB && TB.ok) ? TB.d : tB;
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tB); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, dB);
    } else { gl.uniform4f(u.lB, 0, 0, 1, 1); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tA); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, dA); }
    gl.uniform1f(u.mixv, mixv); gl.uniform1f(u.dim, st.dim); gl.uniform1f(u.blur, 0); gl.uniform1f(u.rp, rp19);   // v19: no soft focus behind sections (Matt: no grey blur); rp = where the river of light is along its flow gl.uniform3f(u.tint, tint[0], tint[1], tint[2]);
    var t0 = performance.now();
    if (!window.__scnNoDraw) gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    STAT.draw = Math.max(STAT.draw, performance.now() - t0); STAT.world++;
    if (!W.ready) { W.ready = true; doc.classList.add('world-ready'); }
  }

  var lastW = innerWidth, lastH = innerHeight;
  window.addEventListener('resize', function () {
    // phones: the address bar sliding changes only the height a little - ignore that
    if (TOUCH && innerWidth === lastW && Math.abs(innerHeight - lastH) < 160) return;
    lastW = innerWidth; lastH = innerHeight; measure();
  });
  window.addEventListener('load', measure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  setTimeout(measure, 1500);
  var ro = window.ResizeObserver ? new ResizeObserver(function () { measure(); }) : null;
  if (ro) ro.observe(document.body);
  measure();

  // The first WebGL context on a page costs the browser 100-200 ms (183 ms measured on an M2 Mac).
  // Make it while nobody is scrolling, right after load; if the reader is already near the world, make it now.
  var lastScroll = 0;
  window.addEventListener('scroll', function () { lastScroll = performance.now(); }, {passive: true});
  var idle = window.requestIdleCallback ? function (f) { requestIdleCallback(f, {timeout: 2500}); } : function (f) { setTimeout(f, 600); };
  function quiet(ms) { return performance.now() - lastScroll > (ms || 350) && !document.hidden; }
  function warm() {
    if (W.gl || W.failed) return;
    if (!quiet()) { setTimeout(function () { idle(warm); }, 500); return; }
    var tw = performance.now(); init(); STAT.warm = Math.round(performance.now() - tw);
  }
  window.addEventListener('load', function () { setTimeout(function () { idle(warm); }, 700); });

  var slow = 0, prev = 0, graceTo = performance.now() + 3500, lastY18 = -1, pend18 = false;   // v18.2: nothing is judged while the page is still settling
  function loop(now) {
    var y = window.scrollY || pageYOffset, vh = innerHeight, drew = false;
    // v22.18 (scroll lag, named cause: one big picture going to the graphics card mid-scroll = one long frame): while the page is
    // moving, only the picture on screen now goes up; the ones prepared for later wait for a pause in the scroll (or 1.2 s at most)
    if (UPQ.length) {
      var qi = -1, cur = W.cur || [];
      if (quiet(140)) qi = 0;
      else { for (var q = 0; q < UPQ.length; q++) if (cur.indexOf(UPQ[q].k) >= 0) { qi = q; break; } }
      if (qi < 0 && now - (UPQ[0].t || 0) > 1200) qi = 0;
      if (qi >= 0) { UPQ.splice(qi, 1)[0](); graceTo = Math.max(graceTo, now + 450); }   // a picture going to the graphics card makes one long frame: that is not a slow screen
    }
    var fb = W.failed;
    for (var k = 0; k < S.length; k++) { var s = S[k]; if (y + vh * 1.5 > s.top && y < s.end + vh) s.captions(y, fb); }
    // v14: once the sheet has reached the top, the film behind it is fully covered: take it out of the picture (it was costing a
    // dark band in the compositor) and let the sheet's solid backdrop dissolve into the first picture within a third of a screen
    var past = y >= W.afterTop - 1;
    if (past !== W.past) { W.past = past; doc.classList.toggle('sheet-up', past); }
    if (W.abg === undefined) { W.abg = document.querySelector('.after > .abg') || null;
      W.abgScene = !!(W.abg && W.abg.nextElementSibling && W.abg.nextElementSibling.classList.contains('scn')); if (W.abgScene) doc.classList.add('scene-first'); }   // the sheet opens on a scene: its own first picture covers the film, no backdrop needed
    if (W.abg && !W.failed) { var ak = W.abgScene ? (W.gl ? 1 : 0) : (W.gl && W.ready ? Math.round(clamp((y - W.afterTop) / (vh * 0.3), 0, 1) * 40) / 40 : 0); if (ak !== W.abk) { W.abk = ak; W.abg.style.opacity = 1 - ak; W.abg.style.visibility = ak >= 1 ? 'hidden' : ''; } }
    var visible = y + vh > W.afterTop + vh * 0.9 && y < W.footTop;   // the sheet's first screen is solid (it covers the film)
    if (!W.gl && !W.failed && y + vh * 3 > W.afterTop) init();   // reader got here before the idle warm-up
    if (W.gl && visible) { draw(y); drew = true; }
    if (W.scrim) { var so22 = (W.gl && visible && !W.failed) ? Math.round((W.visG || 0) * 40) / 40 : 0; if (so22 !== W.so22) { W.so22 = so22; W.scrim.style.opacity = so22; } }
    // governor: if frames run long while the world draws, draw fewer pixels
    var moving18 = y !== lastY18 || W.dissolving; lastY18 = y;
    if (prev && drew && !document.hidden && now > graceTo && moving18) { var dt = now - prev; slow = dt > 40 ? slow + 1 : Math.max(0, slow - 0.5); if (slow > 30 && STAT.level < 4) {
        // v18.2 steps, gentlest first: 1.5 pixels per CSS pixel, then 1, then draw 70% and let the browser scale it, then no soft focus, then stills instead of clips
        var eff18 = Math.min(window.devicePixelRatio || 1, dprMax);
        if (eff18 > 1.5) dprMax = 1.5; else if (eff18 > 1) dprMax = 1; else if (RSCALE === 1) RSCALE = 0.7; else if (!W.noBlur) W.noBlur = true; else W.noClip = true;
        STAT.level = W.noClip ? 4 : W.noBlur ? 3 : (RSCALE < 1 ? 2 : 1); slow = 0; pend18 = true; graceTo = now + 1500;   // v18.3: resize waits for the page to stop
      } }
    if (pend18 && !moving18 && now - lastScroll > 400) { pend18 = false; size(); if (W.gl && visible) draw(y); }   // v18.3: resize at rest and redraw in the same frame, so the cleared canvas never shows
    prev = now;
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  window.__scenes = S; window.__world = W; window.__scnStat = STAT; window.__clips = CL;
})();
