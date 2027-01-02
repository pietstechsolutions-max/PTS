/*! Piets Client Hub - the picture world behind every screen (Dec 7 2026, look v3).
    Each screen sits on one of the website's own photo-real pictures (same files the site uses, /assets/cine/sc), shown in
    2.5D: the picture's depth map moves near things more than far things as the pointer or the page moves, like on the website.
    One WebGL canvas, drawn only when something changes. Pictures cross-fade when the screen changes. A plain picture shows when
    3D cannot run. Also here: cards lean toward the pointer, numbers count up. No libraries. */
import { here, PREVIEW } from './ui.js';
const root = document.documentElement;
const mq = (q) => !!(window.matchMedia && window.matchMedia(q).matches);
const CALM = mq('(prefers-reduced-motion: reduce)');
const PHONE = mq('(hover: none) and (pointer: coarse)') || innerWidth < 760;
const PIC = PREVIEW ? 'sc/' : '/assets/cine/sc/';
// which picture goes with which screen (first match wins)
const PICS = [[/^\/office\/demos\//, 'loc_cap'], [/^\/office\/clients/, 'apt'], [/^\/office\/tickets/, 'nf_cable'], [/^\/office\/billing/, 'fin_desk'], [/^\/office\/settings/, 'rack'],
  [/^\/office/, 'office'], [/^\/reseller\/demos\//, 'loc_cap'], [/^\/reseller\/clients/, 'apt'], [/^\/reseller\/tickets/, 'nf_cable'], [/^\/reseller\/me/, 'doorc'], [/^\/reseller/, 'office'], [/^\/cameras/, 'turret'], [/^\/website/, 'lbiz'], [/^\/billing/, 'fin_desk'], [/^\/help/, 'mountc'],
  [/^\/account/, 'doorc'], [/^\/demo\//, 'loc_cap'], [/^\/practice-pay/, 'fin_desk']];
const pickPic = () => { if (/^\/(terms|privacy)$/.test(here())) return 'office'; if (!document.querySelector('.tabs')) return 'phone'; const p = here(); const hit = PICS.find(([re]) => re.test(p)); return hit ? hit[1] : 'aerialc'; };

// ---------- 1. the picture world (2.5D) ----------
(function world() {
  const cv = document.getElementById('field'); if (!cv) return;
  const tall = () => innerHeight > innerWidth * 1.12;
  const files = (name) => { const t = tall(); const big = !PREVIEW && !t && innerWidth * Math.min(devicePixelRatio || 1, 2) > 1500; return [PIC + name + (t ? '-p' : big ? '' : '-m') + '.webp', PIC + name + (t ? '-pd' : '-d') + '.webp']; };
  let gl = null;
  try { gl = cv.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' }); } catch { gl = null; }
  let name = '', shape = '';
  const still = (n) => root.style.setProperty('--pic', `url("${files(n)[0]}")`);          // the plain picture, for when 3D is off
  if (!gl) { root.classList.add('fx-off'); const set = () => { const n = pickPic(); if (n !== name) { name = n; still(n); } }; set(); new MutationObserver(set).observe(document.getElementById('app'), { childList: true, subtree: true }); return; }
  const VS = 'attribute vec2 a; varying vec2 u; void main(){ u = a * .5 + .5; gl_Position = vec4(a, 0., 1.); }';
  const FS = `precision mediump float; varying vec2 u; uniform sampler2D A, AD, B, BD; uniform vec2 sa, sb, m; uniform float k, sc;
    vec3 pic(sampler2D c, sampler2D d, vec2 s){ vec2 q = (u - .5) * s + .5; q.y -= sc * .03 * s.y; float z = texture2D(d, q).r; q += (z - .5) * m * .034 * s; return texture2D(c, clamp(q, .001, .999)).rgb; }
    void main(){ gl_FragColor = vec4(mix(pic(A, AD, sa), pic(B, BD, sb), k), 1.); }`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
  const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS); if (!vs || !fs) { root.classList.add('fx-off'); return; }
  const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { root.classList.add('fx-off'); return; }
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; for (const n of ['A', 'AD', 'B', 'BD', 'sa', 'sb', 'm', 'k', 'sc']) U[n] = gl.getUniformLocation(pr, n);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  const tex = (unit) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([4, 14, 60]));
    for (const [p, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, p, v); return t; };
  const T = [tex(0), tex(1), tex(2), tex(3)]; gl.uniform1i(U.A, 0); gl.uniform1i(U.AD, 1); gl.uniform1i(U.B, 2); gl.uniform1i(U.BD, 3);
  const put = (unit, img) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, T[unit]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); };
  let w = 0, h = 0, aspA = 16 / 9, aspB = 16 / 9, k = 0, fading = 0, mx = 0, my = 0, tx = 0, ty = 0, raf = 0, lost = false, first = true, cur = null;
  const cover = (asp) => { const va = w / Math.max(1, h), z = 1 / 1.08; return va > asp ? [z, z * asp / va] : [z * va / asp, z]; };
  function size() { const dpr = Math.min(devicePixelRatio || 1, PHONE ? 1.5 : 1.75), W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr); if (W === w && H === h) return; w = W; h = H; cv.width = W; cv.height = H; gl.viewport(0, 0, W, H); }
  function frame(now) {
    raf = 0; if (lost) return;
    mx += (tx - mx) * .08; my += (ty - my) * .08;
    if (fading) { k = Math.min(1, (now - fading) / 700); if (k >= 1) { put(0, cur[0]); put(1, cur[1]); aspA = aspB; k = 0; fading = 0; } }
    const sa = cover(aspA), sb = cover(aspB);
    gl.uniform2f(U.sa, sa[0], sa[1]); gl.uniform2f(U.sb, sb[0], sb[1]); gl.uniform2f(U.m, mx, my); gl.uniform1f(U.k, k * k * (3 - 2 * k)); gl.uniform1f(U.sc, CALM ? 0 : Math.min(1, scrollY / Math.max(1, innerHeight)));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (fading || Math.abs(tx - mx) > .002 || Math.abs(ty - my) > .002) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf && !lost) raf = requestAnimationFrame(frame); };
  function show(n) {                                            // load the picture and its depth, then cross-fade to it
    const [c, d] = files(n); const ic = new Image(), id = new Image(); let left = 2; const want = n + shape;
    const ready = () => { if (--left || want !== name + shape) return; cur = [ic, id]; aspB = ic.naturalWidth / ic.naturalHeight; put(2, ic); put(3, id);
      if (first) { first = false; put(0, ic); put(1, id); aspA = aspB; root.classList.add('fx-on'); } else fading = performance.now(); kick(); };
    ic.onload = ready; id.onload = ready; ic.onerror = id.onerror = () => {}; ic.src = c; id.src = d; still(n);
  }
  function route() { const n = pickPic(), s = tall() ? 'p' : 'l'; if (n === name && s === shape) return; name = n; shape = s; show(n); }
  size(); route();
  new MutationObserver(route).observe(document.getElementById('app'), { childList: true, subtree: true });
  addEventListener('hub:route', route);
  addEventListener('resize', () => { size(); route(); kick(); });
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; root.classList.remove('fx-on'); root.classList.add('fx-off'); });
  if (CALM) return;
  addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; tx = (e.clientX / innerWidth) * 2 - 1; ty = 1 - (e.clientY / innerHeight) * 2; kick(); }, { passive: true });
  addEventListener('scroll', () => { if (PHONE) { ty = Math.min(1, scrollY / Math.max(1, innerHeight)) * 1.6 - .4; } kick(); }, { passive: true });
})();

// ---------- 2. cards lean toward the pointer (real 3D, computers only) ----------
if (!CALM && !PHONE) {
  let cur = null, raf = 0, ev = null;
  const LEAN = '.tile, .lean';
  const apply = () => {
    raf = 0; if (!cur || !ev) return;
    const r = cur.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
    cur.style.setProperty('--ry', ((x - .5) * 14).toFixed(2) + 'deg'); cur.style.setProperty('--rx', ((.5 - y) * 12).toFixed(2) + 'deg');
    cur.style.setProperty('--gx', (x * 100).toFixed(1) + '%'); cur.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
  };
  const rest = (el) => { if (!el) return; el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); };
  document.addEventListener('pointermove', (e) => {
    const el = e.target.closest ? e.target.closest(LEAN) : null;
    if (el !== cur) { rest(cur); cur = el; }
    if (cur) { ev = e; if (!raf) raf = requestAnimationFrame(apply); }
  }, { passive: true });
  document.addEventListener('pointerleave', () => { rest(cur); cur = null; });
}

// ---------- 3. numbers on the tiles count up to the real value ----------
if (!CALM) {
  const seen = new WeakSet();
  const count = (el) => {
    if (seen.has(el)) return; seen.add(el);
    const text = el.textContent.trim(), m = /^(\$?)(\d{1,3}(?:,\d{3})*|\d+)(\.\d{2})?$/.exec(text); if (!m) return;
    const end = Number((m[2] + (m[3] || '')).replace(/,/g, '')); if (!(end > 0)) return;
    const t0 = performance.now(), dur = 620, dec = m[3] ? 2 : 0;
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3), val = end * e;
      el.textContent = k >= 1 ? text : m[1] + val.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const scan = () => document.querySelectorAll('.tile > b').forEach(count);
  new MutationObserver(scan).observe(document.getElementById('app') || document.body, { childList: true, subtree: true });
  scan();
}

// 4. The top bar is clear at the top of a page and turns into glass once content scrolls under it (hub.css, LOOK v3.1).
const markScroll = () => document.documentElement.classList.toggle('scrolled', scrollY > 6);
addEventListener('scroll', markScroll, { passive: true }); addEventListener('hub:route', () => requestAnimationFrame(markScroll)); markScroll();
