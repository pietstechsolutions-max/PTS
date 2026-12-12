/*! Piets Design Studio v21 (2026-12-06) - cameras and lighting drawn on the visitor's own photo.
    Piets Technology Solutions - 631-871-5957 - pietstechsolutions.com
    No dependencies. Draws only when something changes. The photo stays on the device until the visitor presses Send. */
(function () {
  'use strict';
  var root = document.getElementById('ds21'); if (!root) return;
  var SRC = (document.currentScript && document.currentScript.src) || '';
  var BASE = SRC.replace(/studio21\.js.*$/, '');
  var KEY = 'piets-ds21', PHONE = '631-871-5957';
  var LIVE = /(^|\.)pietstechsolutions\.com$|\.vercel\.app$|^(localhost|127\.0\.0\.1)$/.test(location.hostname);   // same rule as the site's quote form: a review copy never pretends to send
  var TYPES = { turret: 'Turret', bullet: 'Bullet', doorbell: 'Doorbell', ptz: 'PTZ' };
  var WIDE = { turret: 80, bullet: 54, doorbell: 112, ptz: 42 };           // starting width of the SKETCHED view, never shown as a spec
  var LOOKS = [['Warm White', ['#ffd49a']], ['Cool White', ['#e6f3ff']], ['Christmas', ['#ff3b30', '#27c35a']], ['July 4th', ['#ff4136', '#ffffff', '#3d8bff']],
    ['Halloween', ['#ff7a1a', '#a557ff']], ['My Color', null]];
  var SAMPLES = {
    home: { name: 'Sample Home', src: BASE + 'sample-home.webp',
      cams: [{ x: .292, y: .47, ax: .16, ay: .88, w: 80, t: 'turret' }, { x: .497, y: .5, ax: .5, ay: .95, w: 112, t: 'doorbell' }, { x: .712, y: .47, ax: .86, ay: .86, w: 80, t: 'turret' }],
      runs: [[[.285, .318], [.715, .318]]] },
    business: { name: 'Sample Business', src: BASE + 'sample-business.webp', cams: [], runs: [[]] }
  };
  var S = { mode: root.getAttribute('data-mode') === 'lighting' ? 'lighting' : 'cameras', photo: 'home', cams: [], runs: [[]], look: 0, custom: '#00d5ff', dusk: .5, sel: -1, type: 'turret' };
  if (/[?&#]mode=lighting|#lighting/.test(location.search + location.hash)) S.mode = 'lighting';
  if (/[?&]mode=coverage/.test(location.search)) { location.replace(BASE + '../../../coverage-demo.html'); return; }   // old links to the floor plan planner still land on it
  var photo = null, cv, cx, W = 0, H = 0, logo = new Image(), drag = null, raf = 0, sent = false;
  logo.src = BASE + '../img/logo-mark.svg';

  root.innerHTML =
    '<div class="t21-row"><div class="t21-seg" role="group" aria-label="What to design"><button type="button" data-mode="cameras">Cameras</button><button type="button" data-mode="lighting">Lighting</button></div>' +
    '<label class="t21-chip" style="display:inline-flex;align-items:center;cursor:pointer">Use My Photo<input type="file" accept="image/*" data-file style="position:absolute;opacity:0;width:1px;height:1px"></label>' +
    '<button type="button" class="t21-chip" data-sample="home">Sample Home</button><button type="button" class="t21-chip" data-sample="business">Sample Business</button><a class="t21-chip" style="display:inline-flex;align-items:center;text-decoration:none" href="' + BASE + '../../../coverage-demo.html">Floor Plan Planner</a></div>' +
    '<p class="t21-hint" data-hint></p>' +
    '<div class="ds21-grid"><div class="ds21-main"><div class="ds21-stage"><canvas tabindex="0" role="img" aria-label="Your photo with the cameras and lights you placed"></canvas><span class="ds21-tag" data-tag></span></div>' +
    '<p class="t21-fine">Your photo stays on this device until you press Send. The cones and lights are a sketch, not a measurement.</p></div>' +
    '<div class="ds21-side" data-side></div></div>' +
    '<div class="t21-row ds21-actions"><button type="button" class="btn pri" data-act="send">Send It to Piets <span class="arr">&rarr;</span></button><button type="button" class="btn ghost" data-act="save">Save the Picture</button><button type="button" class="btn ghost" data-act="clear">Start Over</button></div>' +
    '<div class="ds21-shot" data-shot hidden></div><div data-form hidden></div>';
  cv = root.querySelector('canvas'); cx = cv.getContext('2d');
  var $ = function (q) { return root.querySelector(q); }, $$ = function (q) { return [].slice.call(root.querySelectorAll(q)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  /* ---------- state kept on this device (never the photo) ---------- */
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ mode: S.mode, photo: S.photo, cams: S.cams, runs: S.runs, look: S.look, custom: S.custom, dusk: S.dusk })); } catch (e) {} }
  function restore() {
    try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (!o || !SAMPLES[o.photo]) return false;   // a design on the visitor's own photo cannot come back without the photo
      S.photo = o.photo; S.cams = o.cams || []; S.runs = o.runs && o.runs.length ? o.runs : [[]]; S.look = o.look | 0; S.custom = o.custom || S.custom; S.dusk = typeof o.dusk === 'number' ? o.dusk : S.dusk; return true; } catch (e) { return false; }
  }

  /* ---------- photo ---------- */
  function setPhoto(img, id) {
    var max = 1600, s = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    photo = c; S.photo = id; size(); panel(); ask();
  }
  function loadSample(id, keep) {
    var im = new Image(); im.onload = function () { if (!keep) { S.cams = JSON.parse(JSON.stringify(SAMPLES[id].cams)); S.runs = JSON.parse(JSON.stringify(SAMPLES[id].runs)); S.sel = -1; } setPhoto(im, id); save(); };
    im.onerror = function () { say('That picture did not load. Use your own photo, or call ' + PHONE + '.'); }; im.src = SAMPLES[id].src;
  }
  function loadFile(f) {
    if (!f) return;
    if (!/^image\//.test(f.type) && !/\.(jpe?g|png|webp|heic|heif)$/i.test(f.name || '')) return say('That file is not a picture. Pick a JPG or PNG photo.');
    var url = URL.createObjectURL(f), im = new Image();
    im.onload = function () { URL.revokeObjectURL(url); S.cams = []; S.runs = [[]]; S.sel = -1; setPhoto(im, 'mine'); say(''); };
    im.onerror = function () { URL.revokeObjectURL(url); say('This photo type did not open here. Try a JPG or PNG, or take a new picture with your camera.'); };
    im.src = url;
  }
  function say(t) { var h = $('[data-hint]'); h.textContent = t || hint(); h.style.color = t ? '#ffd28a' : ''; }
  function hint() {
    return S.mode === 'cameras' ? 'Tap the picture to place a camera. Drag the camera to move it. Drag its blue dot to aim it.'
      : 'Tap along the roofline, point by point. Drag a point to fix it. Press New Run to start a second line.';
  }

  /* ---------- drawing ---------- */
  function size() {
    if (!photo) return;
    var cssW = cv.parentNode.clientWidth || 600, dpr = Math.min(window.devicePixelRatio || 1, 2), w = Math.max(320, Math.min(photo.width, Math.round(cssW * dpr))), h = Math.round(w * photo.height / photo.width);
    if (w !== W || h !== H) { W = cv.width = w; H = cv.height = h; ask(); }      // setting a canvas size wipes it, so only when it really changed, and always repaint after
  }
  function ask() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; if (photo) paint(cx, W, H, true); }); }
  function rgba(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function colours() { return LOOKS[S.look][1] || [S.custom]; }
  function hasLights() { return S.runs.some(function (r) { return r.length > 1; }); }
  function paint(c, w, h, edit) {
    var u = w / 1000;
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.drawImage(photo, 0, 0, w, h);
    if (hasLights() || (edit && S.mode === 'lighting')) {
      c.fillStyle = 'rgba(3,8,26,' + (S.dusk * (edit && S.mode === 'cameras' ? .3 : .62)).toFixed(3) + ')'; c.fillRect(0, 0, w, h);       // evening, so the lights show
      c.globalCompositeOperation = 'lighter';
      var cols = colours(), n = 0;
      S.runs.forEach(function (run) {
        var carry = 0;
        for (var i = 1; i < run.length; i++) {
          var ax = run[i - 1][0] * w, ay = run[i - 1][1] * h, bx = run[i][0] * w, by = run[i][1] * h, len = Math.hypot(bx - ax, by - ay), gap = 15 * u;
          for (var d = carry; d <= len; d += gap) { bulb(c, ax + (bx - ax) * d / len, ay + (by - ay) * d / len, cols[n++ % cols.length], u); }
          carry = d - len;
        }
      });
      c.globalCompositeOperation = 'source-over';
    }
    S.cams.forEach(function (k, i) { cone(c, k, w, h, u, edit && i === S.sel); });
    S.cams.forEach(function (k, i) { body(c, k, i, w, h, u, edit && i === S.sel); });
    if (edit) {
      if (S.mode === 'cameras') S.cams.forEach(function (k, i) { dot(c, k.ax * w, k.ay * h, 8 * u, '#02D7F5', i === S.sel); });
      else S.runs.forEach(function (run) { run.forEach(function (p) { dot(c, p[0] * w, p[1] * h, 5.5 * u, '#ffffff', false); }); });
    }
  }
  function bulb(c, x, y, col, u) {
    var r = 30 * u, g = c.createRadialGradient(x, y + 7 * u, 0, x, y + 7 * u, r);                     // soft wash on the wall under the bulb
    g.addColorStop(0, rgba(col, .2)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r + 14 * u);
    r = 9 * u; g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.22, rgba(col, .95)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  function cone(c, k, w, h, u, on) {
    var x = k.x * w, y = k.y * h, ax = k.ax * w, ay = k.ay * h, a = Math.atan2(ay - y, ax - x), len = Math.max(30 * u, Math.hypot(ax - x, ay - y)), half = k.w * Math.PI / 360;
    var g = c.createRadialGradient(x, y, 0, x, y, len); g.addColorStop(0, 'rgba(2,215,245,' + (on ? .5 : .4) + ')'); g.addColorStop(1, 'rgba(2,215,245,.07)');
    c.beginPath(); c.moveTo(x, y); c.arc(x, y, len, a - half, a + half); c.closePath(); c.fillStyle = g; c.fill();
    c.lineWidth = Math.max(1, 1.3 * u); c.strokeStyle = on ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.5)'; c.stroke();
  }
  function body(c, k, i, w, h, u, on) {
    var x = k.x * w, y = k.y * h, r = 12 * u;
    c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = 3 * u; c.strokeStyle = on ? '#02D7F5' : '#061230'; c.stroke();
    c.beginPath(); c.arc(x, y, 4.2 * u, 0, 6.2832); c.fillStyle = '#061230'; c.fill();
    var t = 'C' + (i + 1); c.font = '700 ' + Math.round(13 * u) + 'px Inter, Arial, sans-serif'; var tw = c.measureText(t).width + 10 * u;
    c.fillStyle = 'rgba(3,10,30,.82)'; rr(c, x + r + 3 * u, y - 9 * u, tw, 18 * u, 9 * u); c.fill(); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(t, x + r + 8 * u, y + .5 * u);
  }
  function dot(c, x, y, r, col, on) { c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fillStyle = col; c.fill(); c.lineWidth = Math.max(1.5, r * .32); c.strokeStyle = on ? '#fff' : 'rgba(3,10,30,.85)'; c.stroke(); }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

  /* ---------- touch and mouse ---------- */
  function at(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, k: W / r.width }; }
  function near(p, x, y, px) { var r = cv.getBoundingClientRect(); return Math.hypot((p.x - x) * r.width, (p.y - y) * r.height) <= px; }
  function hit(p) {
    var i, j;
    if (S.mode === 'cameras') {
      for (i = S.cams.length - 1; i >= 0; i--) if (near(p, S.cams[i].ax, S.cams[i].ay, 22)) return { what: 'aim', i: i };
      for (i = S.cams.length - 1; i >= 0; i--) if (near(p, S.cams[i].x, S.cams[i].y, 24)) return { what: 'cam', i: i };
    } else for (i = S.runs.length - 1; i >= 0; i--) for (j = S.runs[i].length - 1; j >= 0; j--) if (near(p, S.runs[i][j][0], S.runs[i][j][1], 20)) return { what: 'pt', i: i, j: j };
    return null;
  }
  var clamp = function (v) { return Math.min(.995, Math.max(.005, v)); };
  cv.addEventListener('pointerdown', function (e) {
    if (!photo) return; var p = at(e); drag = { p0: p, h: hit(p), moved: false }; try { cv.setPointerCapture(e.pointerId); } catch (x) {}
    if (drag.h && drag.h.what !== 'pt') { S.sel = drag.h.i; panel(); ask(); } e.preventDefault();
  });
  cv.addEventListener('pointermove', function (e) {
    if (!drag) return; var p = at(e); if (Math.hypot(p.x - drag.p0.x, p.y - drag.p0.y) > .008) drag.moved = true;
    var h = drag.h; if (!h || !drag.moved) return;
    if (h.what === 'cam') { var k = S.cams[h.i], dx = clamp(p.x) - k.x, dy = clamp(p.y) - k.y; k.x += dx; k.y += dy; k.ax = clamp(k.ax + dx); k.ay = clamp(k.ay + dy); }
    else if (h.what === 'aim') { S.cams[h.i].ax = clamp(p.x); S.cams[h.i].ay = clamp(p.y); }
    else { S.runs[h.i][h.j] = [clamp(p.x), clamp(p.y)]; }
    ask();
  });
  function up(e) {
    if (!drag) return; var d = drag; drag = null;
    if (!d.h && !d.moved && e.type === 'pointerup') { var p = at(e); if (S.mode === 'cameras') addCam(clamp(p.x), clamp(p.y)); else { S.runs[S.runs.length - 1].push([clamp(p.x), clamp(p.y)]); } }
    save(); panel(); ask();
  }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('keydown', function (e) {                                       // keyboard: arrows move the picked camera, Shift + arrows aim it
    var k = S.cams[S.sel], d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (S.mode !== 'cameras') return;
    if (e.key === 'Enter') { addCam(.5, .45); e.preventDefault(); return; }
    if (!k) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { S.cams.splice(S.sel, 1); S.sel = -1; }
    else if (d) { var s = .012; if (e.shiftKey) { k.ax = clamp(k.ax + d[0] * s); k.ay = clamp(k.ay + d[1] * s); } else { k.x = clamp(k.x + d[0] * s); k.y = clamp(k.y + d[1] * s); k.ax = clamp(k.ax + d[0] * s); k.ay = clamp(k.ay + d[1] * s); } }
    else return;
    e.preventDefault(); save(); panel(); ask();
  });
  function addCam(x, y) {
    if (S.cams.length >= 16) return say('16 cameras is the most this sketch holds. Send it and we plan the rest with you.');
    var dx = x < .5 ? -.1 : .1; S.cams.push({ x: x, y: y, ax: clamp(x + dx), ay: clamp(y + .3), w: WIDE[S.type], t: S.type }); S.sel = S.cams.length - 1; say('');
  }

  /* ---------- side panel ---------- */
  function panel() {
    $$('[data-mode]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-mode') === S.mode ? 'true' : 'false'); });
    $$('[data-sample]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-sample') === S.photo ? 'true' : 'false'); });
    $('[data-tag]').textContent = S.photo === 'mine' ? 'Your Photo' : SAMPLES[S.photo].name + ' · Example Picture';
    if (!$('[data-hint]').style.color) $('[data-hint]').textContent = hint();
    var h = '', k = S.cams[S.sel];
    if (S.mode === 'cameras') {
      h += '<div class="ds21-card"><span class="t21-k">Cameras Placed</span><div class="ds21-count">' + S.cams.length + '</div>' +
        '<div class="ds21-list">' + S.cams.map(function (c, i) { return '<div class="ds21-item" data-pick="' + i + '"' + (i === S.sel ? ' aria-current="true"' : '') + '><span>C' + (i + 1) + ' · ' + TYPES[c.t] + '</span><button type="button" data-del="' + i + '" aria-label="Remove camera ' + (i + 1) + '">Remove</button></div>'; }).join('') + '</div>' +
        '<div class="t21-row" style="margin-top:12px"><button type="button" class="t21-chip" data-act="add">Add a Camera</button></div></div>';
      h += '<div class="ds21-card"><span class="t21-k">' + (k ? 'Camera C' + (S.sel + 1) : 'Next Camera') + '</span><div class="t21-row">' +
        Object.keys(TYPES).map(function (t) { return '<button type="button" class="t21-chip" data-type="' + t + '" aria-pressed="' + ((k ? k.t : S.type) === t) + '">' + TYPES[t] + '</button>'; }).join('') + '</div>' +
        (k ? '<label class="t21-k" style="margin-top:14px" for="ds21w">How Wide It Sees</label><input class="ds21-range" id="ds21w" type="range" min="28" max="124" value="' + k.w + '" data-wide><div class="ds21-ends"><span>Narrow</span><span>Wide</span></div>' : '<p style="margin-top:10px">Pick a camera on the picture to change it.</p>') + '</div>';
    } else {
      var runs = S.runs.filter(function (r) { return r.length > 1; }).length;
      h += '<div class="ds21-card"><span class="t21-k">The Look</span><div class="t21-row">' + LOOKS.map(function (l, i) { return '<button type="button" class="t21-chip" data-look="' + i + '" aria-pressed="' + (i === S.look) + '">' + l[0] + '</button>'; }).join('') + '</div>' +
        (LOOKS[S.look][1] ? '' : '<div class="t21-row" style="margin-top:10px"><label class="ds21-color">Pick the Color<input type="color" value="' + S.custom + '" data-custom></label></div>') + '</div>';
      h += '<div class="ds21-card"><label class="t21-k" for="ds21d">Time of Evening</label><input class="ds21-range" id="ds21d" type="range" min="0" max="100" value="' + Math.round(S.dusk * 100) + '" data-dusk><div class="ds21-ends"><span>Daylight</span><span>Night</span></div></div>';
      h += '<div class="ds21-card"><span class="t21-k">Light Runs</span><div class="ds21-count">' + runs + '</div><div class="t21-row" style="margin-top:12px"><button type="button" class="t21-chip" data-act="run">New Run</button><button type="button" class="t21-chip" data-act="undo">Undo</button><button type="button" class="t21-chip" data-act="nolights">Clear Lights</button></div></div>';
    }
    $('[data-side]').innerHTML = h;
  }
  root.addEventListener('click', function (e) {
    var b = e.target.closest('button,[data-pick]'); if (!b) return; var a;
    if ((a = b.getAttribute('data-mode'))) { S.mode = a; S.sel = -1; say(''); }
    else if ((a = b.getAttribute('data-sample'))) { loadSample(a); say(''); return; }
    else if (b.hasAttribute('data-del')) { S.cams.splice(+b.getAttribute('data-del'), 1); S.sel = -1; }
    else if (b.hasAttribute('data-pick')) { S.sel = +b.getAttribute('data-pick'); }
    else if ((a = b.getAttribute('data-type'))) { if (S.cams[S.sel]) { S.cams[S.sel].t = a; S.cams[S.sel].w = WIDE[a]; } S.type = a; }
    else if (b.hasAttribute('data-look')) { S.look = +b.getAttribute('data-look'); }
    else if ((a = b.getAttribute('data-act'))) {
      if (a === 'add') addCam(.5, .42);
      else if (a === 'run') { if (S.runs[S.runs.length - 1].length) S.runs.push([]); say('New run started. Tap the picture where it begins.'); }
      else if (a === 'undo') { var r = S.runs[S.runs.length - 1]; if (r.length) r.pop(); else if (S.runs.length > 1) S.runs.pop(); }
      else if (a === 'nolights') { S.runs = [[]]; }
      else if (a === 'clear') { S.cams = []; S.runs = [[]]; S.sel = -1; say('Cleared. Tap the picture to start.'); $('[data-shot]').hidden = true; }
      else if (a === 'save') return savePicture();
      else if (a === 'send') return openForm();
      else if (a === 'again') { sent = false; $('[data-form]').hidden = true; return; }
    } else return;
    save(); panel(); ask();
  });
  root.addEventListener('input', function (e) {
    var t = e.target;
    if (t.hasAttribute('data-wide') && S.cams[S.sel]) S.cams[S.sel].w = +t.value;
    else if (t.hasAttribute('data-dusk')) S.dusk = +t.value / 100;
    else if (t.hasAttribute('data-custom')) S.custom = t.value;
    else return;
    save(); ask();
  });
  root.addEventListener('change', function (e) { if (e.target.hasAttribute('data-file')) { loadFile(e.target.files && e.target.files[0]); e.target.value = ''; } });

  /* ---------- the finished picture ---------- */
  function picture(maxW, q) {
    var w = Math.min(maxW, photo.width), h = Math.round(w * photo.height / photo.width), bar = Math.round(Math.max(44, w * .062)), c = document.createElement('canvas'), x = c.getContext('2d'), u = w / 1000;
    c.width = w; c.height = h + bar; paint(x, w, h, false);
    x.globalCompositeOperation = 'source-over'; x.fillStyle = '#061230'; x.fillRect(0, h, w, bar);
    var pad = bar * .22, m = bar - pad * 2, tx = pad;
    if (logo.complete && logo.naturalWidth) { try { x.drawImage(logo, pad, h + pad, m, m); tx = pad * 2 + m; } catch (e) {} }
    x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.font = '700 ' + Math.round(bar * .3) + 'px Inter, Arial, sans-serif'; x.fillText('Piets Technology Solutions  ·  ' + PHONE + '  ·  pietstechsolutions.com', tx, h + bar * .38);
    x.fillStyle = '#9fb4d6'; x.font = '400 ' + Math.round(bar * .21) + 'px Inter, Arial, sans-serif'; x.fillText('Sketch from the Piets Design Studio. Not a measurement.', tx, h + bar * .74);
    return c.toDataURL('image/jpeg', q || .86);
  }
  function summary() {
    var by = {}; S.cams.forEach(function (k) { by[TYPES[k.t]] = (by[TYPES[k.t]] || 0) + 1; });
    var cams = S.cams.length ? S.cams.length + ' (' + Object.keys(by).map(function (t) { return by[t] + ' ' + t; }).join(', ') + ')' : 'none';
    var runs = S.runs.filter(function (r) { return r.length > 1; }).length;
    return 'DESIGN STUDIO PLAN\nCameras placed: ' + cams + '\nLight runs drawn: ' + (runs ? runs + ', look: ' + LOOKS[S.look][0] + (LOOKS[S.look][1] ? '' : ' ' + S.custom) : 'none') +
      '\nPicture: ' + (S.photo === 'mine' ? "the visitor's own photo (attached)" : SAMPLES[S.photo].name + ' (our example picture, attached)');
  }
  function savePicture() {
    if (!photo) return; var url = picture(1600), box = $('[data-shot]');
    box.hidden = false; box.innerHTML = '<img alt="Your design" src="' + url + '"><p class="t21-fine">Saved. If nothing downloaded, press and hold the picture to save it. Text it to ' + PHONE + ' any time.</p>';
    try { var a = document.createElement('a'); a.href = url; a.download = 'piets-design.jpg'; document.body.appendChild(a); a.click(); a.remove(); } catch (e) {}
  }

  /* ---------- send it to the office (a real request, never a pretend one) ---------- */
  function openForm() {
    var box = $('[data-form]'); box.hidden = false;
    if (sent) return box.scrollIntoView({ block: 'center', behavior: 'smooth' });
    if (!S.cams.length && !hasLights()) { box.hidden = true; return say('Place at least one camera or draw one light run first. Then send it.'); }
    box.innerHTML = '<form class="t21-form" novalidate><h3>Send This Design to Piets</h3><p class="note">We look at it, study the property and come back with a real layout and quote. Free.</p><div class="fgrid">' +
      '<div class="field"><label for="ds21n">Name *</label><input id="ds21n" name="name" autocomplete="name" required></div>' +
      '<div class="field"><label for="ds21p">Phone *</label><input id="ds21p" name="phone" type="tel" autocomplete="tel" inputmode="tel" required></div>' +
      '<div class="field"><label for="ds21e">Email</label><input id="ds21e" name="email" type="email" autocomplete="email"></div>' +
      '<div class="field"><label for="ds21t">Property Address or Town</label><input id="ds21t" name="town" autocomplete="street-address"></div>' +
      '<div class="field full"><label for="ds21m">Anything We Should Know (Optional)</label><textarea id="ds21m" name="message" rows="3"></textarea></div></div>' +
      '<div class="hp" aria-hidden="true"><label for="ds21w2">Leave This Empty</label><input id="ds21w2" name="website" tabindex="-1" autocomplete="off"></div>' +
      '<p class="consent">By sending this you agree we can call or text you about your project. Msg &amp; data rates may apply. Reply STOP to opt out. Your picture is sent with it.</p>' +
      '<button class="btn pri" type="submit">Send My Design <span class="arr">&rarr;</span></button><p class="t21-msg" role="status" aria-live="polite"></p></form>';
    box.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  root.addEventListener('submit', function (e) {
    var f = e.target; if (!f.classList.contains('t21-form')) return; e.preventDefault();
    var msg = f.querySelector('.t21-msg'), btn = f.querySelector('button[type=submit]'), v = function (n) { return (f.elements[n].value || '').trim(); }, bad = false;
    ['name', 'phone'].forEach(function (n) { var ok = n === 'phone' ? v(n).replace(/\D/g, '').length >= 7 : !!v(n); f.elements[n].setAttribute('aria-invalid', ok ? 'false' : 'true'); if (!ok) bad = true; });
    if (bad) { msg.className = 't21-msg bad'; msg.textContent = 'Please add your name and a phone number we can reach.'; return; }
    var img = picture(1280, .8); if (img.length > 1500000) img = picture(960, .72);
    var body = { name: v('name'), phone: v('phone'), email: v('email'), town: v('town'), service: hasLights() && !S.cams.length ? 'lighting' : 'security-cameras',
      message: summary() + (v('message') ? '\n\nNote from the visitor: ' + v('message') : ''), source: 'design-studio', page: location.pathname, referrer: (document.referrer || '').slice(0, 200), website: v('website'), image: img };
    var fail = function (t) { btn.disabled = false; msg.className = 't21-msg bad'; msg.textContent = t || ('It did not send. Press Save the Picture and text it to ' + PHONE + '.'); };
    if (!LIVE) return fail('This is a preview of the new website, so nothing was sent. Press Save the Picture and text it to ' + PHONE + '.');
    btn.disabled = true; msg.className = 't21-msg'; msg.textContent = 'Sending your design...';
    fetch('/api/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { s: r.status, j: j }; }); })
      .then(function (r) {
        if (r.s === 200 && r.j && r.j.ok) { sent = true; $('[data-form]').innerHTML = '<div class="t21-done"><h3>Sent. We Have Your Design.</h3><p>We look at it and call or text you at <span class="t21-nb">' + esc(body.phone) + '</span>. Need us sooner? Call or text <span class="t21-nb">' + PHONE + '</span>, 24/7.</p><div class="t21-row" style="margin-top:12px"><button type="button" class="t21-chip" data-act="again">Change the Design</button></div></div>'; var dn = $('.t21-done'); if (dn) setTimeout(function () { dn.scrollIntoView({ block: 'center' }); }, 80); }
        else fail(r.j && r.j.error ? r.j.error + ' You can also press Save the Picture and text it to us.' : '');
      }).catch(function () { fail(); });
  });

  /* ---------- start ---------- */
  if ('ResizeObserver' in window) new ResizeObserver(size).observe(cv.parentNode); else addEventListener('resize', size);
  var had = restore(); loadSample(had ? S.photo : 'home', had);
  window.__ds21 = { state: function () { return JSON.parse(JSON.stringify(S)); }, picture: function () { return photo ? picture(1280, .8) : ''; } };
})();
