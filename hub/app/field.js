/*! Piets Client Hub - the moving world behind every screen (Dec 6 2026, look v2).
    One WebGL canvas: a field of signal points in real perspective that rolls like water, in the Piets cyan-to-purple.
    It leans with the pointer and with the page scroll. Draws about 30 times a second, sleeps when the tab is hidden,
    steps its own quality down on slow screens, and shows a still picture (the page background) when 3D cannot run.
    Also here: the small motion of the screens (cards lean toward the pointer, numbers count up). No libraries. */
const root = document.documentElement;
const mq = (q) => !!(window.matchMedia && window.matchMedia(q).matches);
const CALM = mq('(prefers-reduced-motion: reduce)');
const PHONE = mq('(hover: none) and (pointer: coarse)') || innerWidth < 760;

// ---------- 1. the 3D signal field ----------
(function world() {
  const cv = document.getElementById('field'); if (!cv) return;
  let gl = null;
  try { gl = cv.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power', premultipliedAlpha: true }); } catch { gl = null; }
  if (!gl) { root.classList.add('fx-off'); return; }
  const VS = `attribute vec2 a; uniform float t; uniform vec2 m; uniform float asp; uniform float sc; uniform float px; uniform float gain; uniform float lift; varying float v; varying float h;
    void main(){
      float zf = fract(a.y + t * .010);                     // rows flow toward the viewer
      float X = a.x * 17.0; float Z = 1.6 + zf * 30.0;
      float Y = sin(X * .52 + t * .55) * .42 + sin(Z * .40 - t * .42) * .46 + sin((X + Z) * .21 + t * .27) * .55;
      float camY = 3.1 + sc * .9;
      float k = 1.0 / (Z * .50);
      vec2 p = vec2((X - m.x * 2.2) * k / max(asp, .78), (Y - camY) * k + lift + m.y * .05);
      gl_Position = vec4(p, 0.0, 1.0);
      float far = smoothstep(31.6, 12.0, Z), near = smoothstep(1.6, 4.2, Z);
      float pulse = smoothstep(.93, 1.0, sin(Z * .85 - t * 1.25 + a.x * 2.0));   // a brighter band rolls through: the signal
      h = clamp(Y * .5 + .5, 0.0, 1.0);
      v = far * near * (.24 + .40 * h + pulse * .8) * gain;
      gl_PointSize = px * (1.4 + 11.0 * k) * (1.0 + pulse * .8) * (gain > 1.2 ? 1.3 : 1.0);
    }`;
  const FS = `precision mediump float; varying float v; varying float h;
    void main(){ float r = length(gl_PointCoord - .5); float al = smoothstep(.5, .08, r) * v;
      vec3 c = mix(vec3(.01, .84, .96), vec3(.48, .24, 1.0), smoothstep(.15, .95, h)); gl_FragColor = vec4(c * al, al); }`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
  const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS); if (!vs || !fs) { root.classList.add('fx-off'); return; }
  const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { root.classList.add('fx-off'); return; }
  gl.useProgram(pr);
  const COLS = PHONE ? 64 : 132, ROWS = PHONE ? 46 : 70, pts = new Float32Array(COLS * ROWS * 2);
  for (let j = 0, i = 0; j < ROWS; j++) for (let c = 0; c < COLS; c++) { pts[i++] = (c / (COLS - 1)) * 2 - 1; pts[i++] = j / ROWS; }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, pts, gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; for (const n of ['t', 'm', 'asp', 'sc', 'px', 'gain', 'lift']) U[n] = gl.getUniformLocation(pr, n);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(0, 0, 0, 0); gl.uniform1f(U.gain, PHONE ? 1.5 : 1.0); gl.uniform1f(U.lift, PHONE ? .42 : .16);
  let cap = PHONE ? 1.25 : 1.5, w = 0, h = 0, mx = 0, my = 0, tx = 0, ty = 0, last = 0, t0 = performance.now(), slow = 0, lost = false, gap = 33;
  function size() {
    const dpr = Math.min(devicePixelRatio || 1, cap), W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr);
    if (W === w && H === h) return; w = W; h = H; cv.width = W; cv.height = H; gl.viewport(0, 0, W, H); gl.uniform1f(U.asp, W / H); gl.uniform1f(U.px, dpr);
  }
  function draw(now) {
    mx += (tx - mx) * .06; my += (ty - my) * .06;
    gl.uniform1f(U.t, (now - t0) / 1000); gl.uniform2f(U.m, mx, my); gl.uniform1f(U.sc, Math.min(1.4, scrollY / Math.max(1, innerHeight)));
    gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.POINTS, 0, COLS * ROWS);
  }
  function frame(now) {
    if (lost || document.hidden) return;
    requestAnimationFrame(frame);
    if (now - last < gap) return;
    const dt = now - last; last = now;
    if (dt > 70 && dt < 400) { if (++slow > 12) { slow = 0; if (cap > 1) { cap = 1; w = 0; size(); } else if (gap < 60) { gap = 66; root.classList.add('fx-lite'); } } } else if (slow > 0) slow--;
    draw(now);
  }
  size(); draw(performance.now()); root.classList.add('fx-on');
  addEventListener('resize', () => { size(); if (CALM) draw(performance.now()); });
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; root.classList.remove('fx-on'); });
  cv.addEventListener('webglcontextrestored', () => location.reload());
  if (CALM) return;                                           // reduced motion: one still frame
  addEventListener('pointermove', (e) => { tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = 0; requestAnimationFrame(frame); } });
  requestAnimationFrame(frame);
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
