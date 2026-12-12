/* Jean Carbone v16.2: pop-down menu bar, phone menu sheet, the one interactive per section, presses. Plain JS + Motion (motion.dev, MIT). */
(function () {
  'use strict';
  var doc = document.documentElement;
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var M = window.M || null;
  var world = window.__world || null;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function docTop(el) { return el.getBoundingClientRect().top + (window.scrollY || pageYOffset); }
  // ---- smooth scroll on computers (Lenis 1.3.30, MIT). On the home page the film engine drives it; here only on the other pages ----
  var TOUCH = window.matchMedia && matchMedia('(hover: none) and (pointer: coarse)').matches;
  var lenis = null;
  if (!RM && !TOUCH && window.Lenis && !document.getElementById('act')) {
    try {
      lenis = new Lenis({ autoRaf: false, lerp: 0.1, smoothWheel: true, syncTouch: false });
      var lr = function (t) { lenis.raf(t); requestAnimationFrame(lr); }; requestAnimationFrame(lr);
    } catch (e) { lenis = null; }
  }
  function smooth() { return lenis || (window.__film && window.__film.lenis && window.__film.lenis()) || null; }
  function go(y) { var l = smooth(); if (l) l.scrollTo(y, { duration: 1.4 }); else window.scrollTo({ top: y, behavior: RM ? 'auto' : 'smooth' }); }

  // ---- giant words rise word by word once per screen (MotionSites soft word rise); cards rise as one ----
  if (M && !RM) {
    $$('.big').forEach(function (el) {
      if (el.closest('.stage-words') || el.closest('.later') || el.children.length) return;
      var words = el.textContent.trim().split(/\s+/);
      el.setAttribute('aria-label', el.textContent.trim());
      el.innerHTML = words.map(function (w) { return '<span class="wd" aria-hidden="true">' + w.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span>'; }).join(' ');
      el.classList.add('split');
    });
    M.inView('.big.split', function (el) {
      var ws = $$('.wd', el); el.classList.add('in');
      M.animate(ws, { opacity: [0, 1], transform: ['translateY(.42em) rotateX(-28deg)', 'translateY(0em) rotateX(0deg)'] }, { duration: .95, ease: [.16, 1, .3, 1], delay: M.stagger ? M.stagger(.075) : 0 });
    }, { amount: .5 });
    $$('.rise:not(.big)').forEach(function (el) { el.style.opacity = 0; el.style.transform = 'translateY(28px)'; });
    M.inView('.rise:not(.big)', function (el) {
      el.classList.add('shown');
      M.animate(el, { opacity: [0, 1], transform: ['translateY(28px)', 'translateY(0px)'] }, { duration: .8, ease: [.16, 1, .3, 1] });
    }, { amount: .3 });
  }

  if (!M || RM) $$('.rise').forEach(function (el) { el.classList.add('shown'); });

  // ---- a screen counts as landed once its top passes the upper half; the footer hides the name badge ----
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('landed', e.isIntersecting); }); }, { rootMargin: '0px 0px -58% 0px' });
    $$('.scene.pinned').forEach(function (s) { io.observe(s); });
    var foot = $('.site-foot');
    if (foot) new IntersectionObserver(function (es) { doc.classList.toggle('at-foot', es[0].isIntersecting); }, { rootMargin: '0px 0px -35% 0px' }).observe(foot);
  } else { $$('.scene.pinned').forEach(function (s) { s.classList.add('landed'); }); }

  // ---- words never slide under the top bar: a pinned screen's words fade out before they reach it ----
  (function () {
    var pins = $$('.scene.pinned').map(function (sec) { return { sec: sec, pin: $('.pin', sec), top: 0, h: 0, ct: 0, o: -1 }; }).filter(function (o) { return o.pin; });
    var tag = $('.ai-tag'), limit = 70, vh = innerHeight, tagBox = null, covers = [], hid = false;
    var measure = function () {
      vh = innerHeight;
      var bar = $('.bar');
      limit = bar && bar.offsetHeight ? (parseFloat(getComputedStyle(bar).top) || 12) + bar.offsetHeight + 12 : 70;
      var y = window.scrollY || 0;
      pins.forEach(function (o) {
        o.top = o.sec.getBoundingClientRect().top + y; o.h = o.sec.offsetHeight;
        var first = o.pin.firstElementChild; o.pin.style.opacity = '';
        var pr = o.pin.getBoundingClientRect(), fr = first ? first.getBoundingClientRect() : pr;
        o.ct = fr.top - pr.top; o.o = -1;
      });
      if (tag) {
        var was = tag.style.opacity; tag.style.opacity = '0';
        var r = tag.getBoundingClientRect(); tagBox = r.width ? { l: r.left, r: r.right, t: r.top - 6, b: r.bottom + 6 } : null; tag.style.opacity = was;
        covers = $$('.card, .pin > *, .hero-words > div, .flow > .big, .flow > .line, .foot-call > *, .foot-grid, .foot-strip, .foot-piets').map(function (el) {
          var q = el.getBoundingClientRect(), pin = el.closest('.scene.pinned .pin'), po = null;
          if (pin) { pins.forEach(function (o) { if (o.pin === pin) po = o; }); }
          var pr = pin ? pin.getBoundingClientRect() : null;
          return { el: el, t: q.top + y, b: q.bottom + y, l: q.left, r: q.right, po: po, ot: pr ? q.top - pr.top : 0, oh: q.height };
        });
      }
    };
    var tick = function () {
      var y = window.scrollY || 0;
      pins.forEach(function (o) {
        var lift = Math.max(0, y - (o.top + o.h - vh)), top = o.ct - lift;
        var a = y < o.top ? 1 : Math.max(0, Math.min(1, (top - limit) / 110));
        a = Math.round(a * 50) / 50;
        if (a !== o.o) { o.o = a; o.pin.style.opacity = a === 1 ? '' : a; o.pin.style.pointerEvents = a < .3 ? 'none' : ''; }
      });
      if (tagBox) {
        var over = false;
        for (var i = 0; i < covers.length && !over; i++) {
          var c = covers[i], t, b;
          if (c.po) {
            if (c.po.o === 0) continue;
            var pt = y < c.po.top ? c.po.top - y : -Math.max(0, y - (c.po.top + c.po.h - vh));
            t = pt + c.ot; b = t + c.oh;
          } else { t = c.t - y; b = c.b - y; }
          if (b > tagBox.t && t < tagBox.b && c.r > tagBox.l && c.l < tagBox.r) over = true;
        }
        if (over !== hid) { hid = over; doc.classList.toggle('ai-under', over); }
      }
    };
    var q = false, req = function () { if (!q) { q = true; requestAnimationFrame(function () { q = false; tick(); }); } };
    measure(); tick();
    addEventListener('scroll', req, { passive: true });
    addEventListener('resize', function () { measure(); tick(); });
    addEventListener('load', function () { measure(); tick(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measure(); tick(); });
  })();

  // ---- menu bar: clear at the very top, glossy once you scroll; hides going down, pops back going up or when you stop ----
  (function () {
    var bar = $('#bar'); if (!bar) return;
    var sheet = $('#sheet'), btn = $('.menu-btn', bar), x = sheet && $('.sheet-x', sheet);
    var last = window.scrollY || 0, away = false, idle = 0, open = false, lastFocus = null;
    var set = function (a) { if (a !== away) { away = a; doc.classList.toggle('bar-away', a); } };
    var zone = function () { return (parseFloat(getComputedStyle(bar).top) || 12) + bar.offsetHeight + 4; };
    var under = function (sel, z) {
      var els = $$(sel);
      for (var i = 0; i < els.length; i++) {
        var r = els[i].getBoundingClientRect(); if (!r.height || r.top >= z || r.bottom <= 2) continue;
        var o = 1, n = els[i];                                   // skip words that are faded out (hero words, pinned words)
        while (n && n !== document.body && o > .3) { o *= parseFloat(getComputedStyle(n).opacity); n = n.parentElement; }
        if (o > .3) return true;
      }
      return false;
    };
    var blocked = function () {            // would the bar land on a heading (anywhere), or on the bottom's words on a short screen?
      var y = window.scrollY || 0, z = zone();
      if (y < 90) return false;
      if (under('main h1, main h2, main h3, main .big, .foot-call .phone-big', z)) return true;
      if (y + innerHeight >= document.documentElement.scrollHeight - 6 && under('.foot-call > *, .foot-grid, .foot-strip, .foot-piets', z)) return true;
      return false;
    };
    var onScroll = function () {
      var y = window.scrollY || 0, d = y - last;
      doc.classList.toggle('scrolled', y > 24);
      if (open) return;
      if (y < 90) set(false); else if (d > 6) set(true); else if (d < -6) set(false);
      if (Math.abs(d) > 6) last = y;
      clearTimeout(idle); idle = setTimeout(function () { if (!blocked()) set(false); }, 700);
    };
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
    bar.addEventListener('focusin', function () { set(false); });
    addEventListener('mousemove', function (e) { if (away && e.clientY < 64) set(false); }, { passive: true });

    // ---- phones: the menu button opens a full-screen glass sheet; X, Escape, a link tap or Back closes it ----
    if (!sheet || !btn || !x) return;
    var focusables = function () { return $$('a[href], button', sheet); };
    var openSheet = function () {
      if (open) return; open = true; lastFocus = document.activeElement; set(false);
      sheet.hidden = false; void sheet.offsetWidth; sheet.classList.add('open'); doc.classList.add('sheet-open');
      btn.setAttribute('aria-expanded', 'true');
      var l = smooth(); if (l && l.stop) l.stop();
      try { history.pushState({ sheet: 1 }, ''); } catch (e) {}
      x.focus();
    };
    var closeSheet = function (how) {
      if (!open) return; open = false;
      sheet.classList.remove('open'); doc.classList.remove('sheet-open'); btn.setAttribute('aria-expanded', 'false');
      var l = smooth(); if (l && l.start) l.start();
      setTimeout(function () { if (!open) sheet.hidden = true; }, RM ? 0 : 300);
      if (how === 'link') return;                                   // the link itself moves on
      if (how !== 'back') { try { if (history.state && history.state.sheet) history.back(); } catch (e) {} }
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    };
    btn.addEventListener('click', openSheet);
    x.addEventListener('click', function () { closeSheet(); });
    $$('a[href]', sheet).forEach(function (a) { a.addEventListener('click', function () { closeSheet('link'); }); });
    addEventListener('popstate', function () { closeSheet('back'); });
    addEventListener('keydown', function (e) {
      if (!open) return;
      if (e.key === 'Escape') { e.preventDefault(); closeSheet(); return; }
      if (e.key === 'Tab') {
        var f = focusables(), first = f[0], lastEl = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastEl.focus(); }
        else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); first.focus(); }
      }
    });
    addEventListener('resize', function () { if (open && innerWidth >= 760) closeSheet(); });
    addEventListener('pageshow', function () { if (open) closeSheet('link'); sheet.hidden = true; sheet.classList.remove('open'); doc.classList.remove('sheet-open'); open = false; });
  })();

  // ---- the opening moves by itself while it rests at the top: a slow push-in and back (off once you scroll, and with reduced motion) ----
  (function () {
    var act = $('#act'), push = act && $('.push', act); if (!push || RM || !('MutationObserver' in window)) return;
    var up = false;
    var beat = function () {
      if (!act.classList.contains('at0')) return;
      up = !up; push.style.transition = 'transform 7s cubic-bezier(.45,0,.55,1)'; push.style.transform = up ? 'scale(1.035)' : 'scale(1)';
    };
    setTimeout(function () { beat(); setInterval(beat, 7000); }, 900);
    new MutationObserver(function () {
      if (act.classList.contains('at0')) return;
      up = false; push.style.transition = 'transform .7s cubic-bezier(.23,1,.32,1)'; push.style.transform = 'scale(1)';
    }).observe(act, { attributes: true, attributeFilter: ['class'] });
  })();

  // ---- without the WebGL world (no WebGL, or reduced motion) every screen shows its own picture as a plain background,
  //      and the bottom keeps the last picture: never a flat colour. The picture address is set here, on the element,
  //      because a url() inside a CSS variable resolves against the stylesheet in some browsers and against the page in others. ----
  (function () {
    if (!doc.classList.contains('no-world')) return;
    var tall = window.matchMedia && matchMedia('(orientation: portrait)').matches, lastPic = '';
    var pic = function (el) {
      var cs = getComputedStyle(el), v = (tall && cs.getPropertyValue('--bgm').trim()) || cs.getPropertyValue('--bg').trim();
      return /^url\(/.test(v) ? v : '';
    };
    $$('.scene[data-shot], .scene[data-shots], .site-foot').forEach(function (el) {
      var v = pic(el) || (el.classList.contains('site-foot') ? lastPic : '');
      if (v) { el.style.backgroundImage = v; lastPic = v; }
    });
  })();

  // ---- chips: one fact at a time ----
  $$('[data-chips]').forEach(function (box) {
    var out = $('.chip-out', box), btns = $$('button[data-fact]', box);
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        btns.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        out.innerHTML = b.getAttribute('data-fact');
        if (M && !RM) M.animate(out, { opacity: [0, 1], transform: ['translateY(8px)', 'translateY(0px)'] }, { duration: .28, ease: [.23, 1, .32, 1] });
      });
    });
  });

  // ---- reveal: what is this place ----
  $$('[data-reveal]').forEach(function (b) {
    var panel = document.getElementById(b.getAttribute('aria-controls'));
    b.addEventListener('click', function () {
      var on = b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', on ? 'true' : 'false'); panel.hidden = !on;
      if (on && M && !RM) M.animate(panel, { opacity: [0, 1], transform: ['scale(.96)', 'scale(1)'] }, { duration: .26, ease: [.23, 1, .32, 1] });
    });
  });

  // ---- press and hold to open the door, then walk in ----
  $$('[data-hold]').forEach(function (b) {
    var target = document.getElementById(b.getAttribute('data-hold')), t0 = 0, raf = 0, done = false;
    var set = function (v) { b.style.setProperty('--hold', v.toFixed(3)); };
    var stop = function () { cancelAnimationFrame(raf); if (!done) set(0); };
    var tick = function (t) {
      var v = Math.min(1, (t - t0) / 850); set(v);
      if (v >= 1) { done = true; b.classList.add('done'); go(docTop(target) + 2); setTimeout(function () { done = false; b.classList.remove('done'); set(0); }, 1600); return; }
      raf = requestAnimationFrame(tick);
    };
    b.addEventListener('pointerdown', function (e) { if (e.button > 0) return; try { b.setPointerCapture(e.pointerId); } catch (x) {} t0 = performance.now(); raf = requestAnimationFrame(tick); });
    b.addEventListener('pointerup', stop); b.addEventListener('pointercancel', stop); b.addEventListener('lostpointercapture', stop);
    b.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(docTop(target) + 2); } });
    b.addEventListener('click', function (e) { if (e.detail === 0) go(docTop(target) + 2); });   // keyboard / assistive tech
  });

  // ---- timeline: drag along the years ----
  $$('[data-timeline]').forEach(function (box) {
    var range = $('input[type=range]', box), items = $$('[data-year]', box), out = $('.tl-out', box);
    var show = function () {
      var i = Math.round(+range.value);
      items.forEach(function (it, k) { it.classList.toggle('on', k === i); it.setAttribute('aria-current', k === i ? 'true' : 'false'); });
      out.textContent = items[i].getAttribute('data-text');
      range.setAttribute('aria-valuetext', items[i].getAttribute('data-year'));
    };
    range.addEventListener('input', show);
    items.forEach(function (it, k) { it.addEventListener('click', function () { range.value = k; show(); }); });
    show();
  });

  // ---- tabs (what we do) ----
  $$('[role=tablist]').forEach(function (tl) {
    var tabs = $$('[role=tab]', tl);
    var pick = function (tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab; t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1;
        var p = document.getElementById(t.getAttribute('aria-controls')); p.hidden = !on;
        if (on && M && !RM) M.animate(p, { opacity: [0, 1], transform: ['translateY(8px)', 'translateY(0px)'] }, { duration: .26, ease: [.23, 1, .32, 1] });
      });
      if (focus) tab.focus();
    };
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { pick(t); });
      t.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (d) { e.preventDefault(); pick(tabs[(i + d + tabs.length) % tabs.length], true); }
      });
    });
  });

  // ---- switcher: active row swaps the full-bleed photo (towns, rentals) ----
  $$('[data-switch]').forEach(function (box) {
    var scene = box.closest('[data-shot]'), btns = $$('button[data-key]', box);
    var pick = function (b, fromHash) {
      btns.forEach(function (x) {
        var on = x === b; x.setAttribute('aria-pressed', on ? 'true' : 'false');
        var p = document.getElementById(x.getAttribute('aria-controls')); if (p) p.hidden = !on;
      });
      var key = b.getAttribute('data-key');
      if (world && scene) world.swap(scene, key);
      if (!world && scene) scene.style.backgroundImage = 'url(img/' + key + ((window.matchMedia && matchMedia('(orientation: portrait)').matches) ? '-m' : '-d') + '.webp)';
      var cap = $('.photo-cap', box); if (cap) cap.innerHTML = b.getAttribute('data-cap') || '';
      if (!fromHash && b.id && history.replaceState) history.replaceState(null, '', '#' + b.id.replace(/^t-/, ''));
    };
    btns.forEach(function (b) { b.addEventListener('click', function () { pick(b); }); });
    if (world) world.warm(btns.map(function (b) { return b.getAttribute('data-key'); }));
    var h = (location.hash || '').slice(1);
    var hb = h && document.getElementById('t-' + h);
    if (hb && btns.indexOf(hb) >= 0) pick(hb, true);
  });

  // ---- stepper: jump to a stage of the pinned section ----
  $$('[data-stepper]').forEach(function (box) {
    var sec = document.getElementById(box.getAttribute('data-stepper'));
    var dots = $$('button', box), n = dots.length, words = $$('[data-stage]', sec);
    var setStage = function (k) {
      dots.forEach(function (d, i) { d.setAttribute('aria-current', i === k ? 'step' : 'false'); });
      words.forEach(function (w, i) { w.classList.toggle('on', i === k); w.setAttribute('aria-hidden', i === k ? 'false' : 'true'); });
    };
    dots.forEach(function (d, i) {
      d.addEventListener('click', function () {
        var top = docTop(sec), span = sec.offsetHeight - innerHeight;
        go(top + span * ((i + .5) / n) + 1);
      });
    });
    // follow the scroll without layout reads in the scroll handler
    var top = 0, span = 1, last = -1;
    var measure = function () { top = docTop(sec); span = Math.max(1, sec.offsetHeight - innerHeight); };
    measure(); addEventListener('resize', measure); addEventListener('load', measure);
    var onScroll = function () {
      var p = Math.min(.999, Math.max(0, ((window.scrollY || 0) - top) / span));
      var k = Math.floor(p * n); if (k !== last) { last = k; setStage(k); }
    };
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
  });

  // ---- season dial: drag to a season ----
  $$('[data-dial]').forEach(function (box) {
    var sec = document.getElementById(box.getAttribute('data-dial'));
    var range = $('input[type=range]', box), names = box.getAttribute('data-names').split(','), words = $$('[data-stage]', sec);
    var top = 0, span = 1, last = -1, n = names.length, dragging = false;
    var measure = function () { top = docTop(sec); span = Math.max(1, sec.offsetHeight - innerHeight); };
    measure(); addEventListener('resize', measure); addEventListener('load', measure);
    var setStage = function (k) {
      words.forEach(function (w, i) { w.classList.toggle('on', i === k); w.setAttribute('aria-hidden', i === k ? 'false' : 'true'); });
      range.setAttribute('aria-valuetext', names[k]);
    };
    range.addEventListener('input', function () { dragging = true; var k = +range.value; go(top + span * ((k + .5) / n) + 1); setTimeout(function () { dragging = false; }, 700); });
    addEventListener('scroll', function () {
      var p = Math.min(.999, Math.max(0, ((window.scrollY || 0) - top) / span)), k = Math.floor(p * n);
      if (k !== last) { last = k; setStage(k); if (!dragging) range.value = k; }
    }, { passive: true });
    setStage(0);
  });

  // ---- honest demo forms and message builders ----
  $$('form[data-demo]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var out = $('.form-out', f); out.hidden = false;
      out.innerHTML = 'This is a demo website, so nothing was sent. Please call the office at <a href="tel:+16316534197">631-653-4197</a>.';
      if (M && !RM) M.animate(out, { opacity: [0, 1], transform: ['scale(.97)', 'scale(1)'] }, { duration: .26, ease: [.23, 1, .32, 1] });
      out.focus && out.focus();
    });
  });
  $$('[data-compose]').forEach(function (box) {
    var out = $('.msg', box), copyB = $('.copy', box);
    var build = function () {
      var parts = [];
      $$('select', box).forEach(function (s) { if (s.value) parts.push(s.getAttribute('data-label') + ' ' + s.value); });
      var ticks = $$('input[type=checkbox]:checked', box).map(function (c) { return c.value; });
      if (ticks.length) parts.push('I would like to talk about: ' + ticks.join(', '));
      out.value = 'Hello Jean Carbone Real Estate. ' + (parts.length ? parts.join('. ') + '.' : 'I would like to talk about my house.') + ' Please call me back.';
    };
    $$('select,input', box).forEach(function (i) { i.addEventListener('change', build); });
    build();
    if (copyB) copyB.addEventListener('click', function () {
      var done = function () { copyB.textContent = 'Copied'; setTimeout(function () { copyB.textContent = 'Copy message'; }, 1600); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(out.value).then(done, function () { out.select(); done(); });
      else { out.select(); try { document.execCommand('copy'); } catch (e) {} done(); }
    });
  });

  // ---- #perf: the page scrolls itself top to bottom and reports real frame times (gate tool, off unless asked) ----
  var perfRun = function () {
    setTimeout(function () {
      var d = [], prev = 0, end = document.documentElement.scrollHeight - innerHeight - 2, step = Math.max(14, Math.round(innerHeight / 40));
      scrollTo(0, 0);
      var tick = function (t) {
        if (prev) d.push(t - prev); prev = t;
        if ((window.scrollY || 0) >= end || d.length > 6000) return report();
        scrollBy(0, step); requestAnimationFrame(tick);
      };
      var report = function () {
        d.splice(0, 5); var s = d.slice().sort(function (a, b) { return a - b; });
        var q = function (f) { return s[Math.floor(s.length * f)].toFixed(1); };
        var over = d.filter(function (x) { return x > 50; }).length, ws = window.__world ? window.__world.stats() : {};
        var box = document.createElement('div');
        box.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:99;background:#fff;color:#111;font:600 18px/1.5 monospace;padding:22px 26px;border-radius:10px;box-shadow:0 20px 60px rgba(0,0,0,.5)';
        box.textContent = 'frames ' + d.length + ' | p50 ' + q(.5) + ' ms | p95 ' + q(.95) + ' ms | max ' + s[s.length - 1].toFixed(1) + ' ms | over50 ' + over + ' | world level ' + (ws.level || 0) + ' | ' + innerWidth + 'x' + innerHeight;
        document.body.appendChild(box);
      };
      setTimeout(function () { requestAnimationFrame(tick); }, 400);
    }, 2500);
  };
  if (location.hash === '#perf') perfRun();
  addEventListener('hashchange', function () { if (location.hash === '#perf') perfRun(); });
  addEventListener('keydown', function (e) { if ((e.code === 'KeyP' || e.key === 'P') && e.shiftKey && e.altKey) perfRun(); });

  // ---- accordion (FAQ) and licence reveals use <details>; nothing to wire ----

  // ---- presses react on press (Emil Kowalski's rule): CSS :active does it; Motion adds a spring back ----
  if (M && M.press && !RM) {
    M.press('.btn, .tabs a, .call, .chip, .town, .seg button, .menu-btn, .sheet-x', function (el) {
      M.animate(el, { scale: .97 }, { duration: .12, ease: [.23, 1, .32, 1] });
      return function () { M.animate(el, { scale: 1 }, { type: 'spring', stiffness: 520, damping: 26 }); };
    });
  }
})();
