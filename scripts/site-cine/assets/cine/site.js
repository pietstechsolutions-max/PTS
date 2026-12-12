/* Piets site v9 — scroll film by the Piets scroll-film engine (film.js, piets-cinematic-site skill), captions/rails/reveals here.
   Add #perf for a live meter, #perftest (or type "piettest" on the page) to run the scroll test. */
{
"use strict";
const RM = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
const TOUCH = !!(window.matchMedia && matchMedia("(hover: none) and (pointer: coarse)").matches);
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const root = document.documentElement;
const HASH = (location.hash || "").toLowerCase();
let PERF = HASH === "#perf" || HASH === "#perftest";
if (RM) root.classList.add("rm");

/* ---------- smooth wheel: the film engine owns Lenis (desktop Chrome / Edge / Firefox only) ---------- */
// App webviews (Electron, e.g. the Claude desktop app) and Safari paint at an uneven or 60 Hz pace,
// so there the browser's own scrolling stays in charge.
const UA = navigator.userAgent || "";
const APPVIEW = /Electron\//.test(UA);
const SAFARI = /^((?!chrome|chromium|crios|fxios|edg|android).)*safari/i.test(UA);
const WANT_LENIS = !RM && !TOUCH && HASH !== "#native" && ((!APPVIEW && !SAFARI) || HASH === "#lenis");
const FILMS = [];
const L = () => { const f = FILMS[0]; return f && f.lenis ? f.lenis() : null; };
const goTop = y => { const l = L(); l ? l.scrollTo(y, {duration: 1.2}) : scrollTo({top: y, behavior: RM ? "auto" : "smooth"}); };

/* ---------- page-to-page fade: if the browser skips a fade (slow load, tab in the background), it must never show up as an error ---------- */
["pagereveal", "pageswap"].forEach(ev => addEventListener(ev, e => {
  const vt = e.viewTransition; if (!vt) return;
  [vt.ready, vt.finished, vt.updateCallbackDone].forEach(pr => { if (pr && pr.catch) pr.catch(() => {}); });
}));

/* ---------- anchors ---------- */
document.addEventListener("click", e => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const id = a.getAttribute("href").slice(1);
  if (!id) { if (a.hasAttribute("data-top")) { e.preventDefault(); goTop(0); } return; }
  const el = document.getElementById(id); if (!el) return;
  e.preventDefault(); setMenu(false);
  goTop(el.getBoundingClientRect().top + scrollY - 70);
});

/* ---------- header: interactive menu (v12.6) + phone menu sheet ---------- */
const top = $(".top"), menuBtn = $(".menu"), drawer = $("#drawer");
/* v19: how far down the bar reaches at this width, so the small AI-pictures note can sit just under it (it sat partly under the menu at about 620 px) */
const barb19 = () => { if (!top) return; let b = 0; for (const c of top.children) { const r = c.getBoundingClientRect(); if (r.height && getComputedStyle(c).visibility !== "hidden") b = Math.max(b, r.bottom); } const au19 = top.querySelector(".aud"); if (au19) { const ra = au19.getBoundingClientRect(); if (ra.height && getComputedStyle(au19).visibility !== "hidden" && +getComputedStyle(au19).opacity > 0.5) b = Math.max(b, ra.bottom); } if (b > 0 && scrollY < 4) root.style.setProperty("--barb", Math.round(b) + "px"); };
addEventListener("load", () => setTimeout(barb19, 1200)); addEventListener("resize", () => setTimeout(barb19, 250), { passive: true });
const lazyPics = scope => { if (scope) $$("img[data-src]", scope).forEach(im => { im.src = im.dataset.src; im.removeAttribute("data-src"); }); };
function setMenu(on) {
  if (!drawer || on === document.body.classList.contains("open")) return;   // v12.7: the phone sheet is gone; the bar is the menu at every size
  if (on) lazyPics(drawer);
  document.body.classList.toggle("open", on);
  if (menuBtn) { menuBtn.setAttribute("aria-expanded", on ? "true" : "false"); menuBtn.setAttribute("aria-label", on ? "Close menu" : "Menu"); }
  root.style.overflow = on ? "hidden" : "";
  ["main", "body>footer", ".mbar"].forEach(q => { const el = $(q); if (el) el.inert = on; });   // nothing behind the open sheet can be tabbed to or tapped
  const l = L(); if (l) on ? l.stop() : l.start();
  if (!on && drawer) $$(".dw-acc.on", drawer).forEach(a => { a.classList.remove("on"); $(".dw-t", a).setAttribute("aria-expanded", "false"); });
}
if (menuBtn) menuBtn.addEventListener("click", () => setMenu(!document.body.classList.contains("open")));
if (drawer) {
  drawer.addEventListener("click", e => { if (e.target.closest("a")) setMenu(false); });
  $$(".dw-t", drawer).forEach(b => b.addEventListener("click", () => {
    const acc = b.parentElement, on = !acc.classList.contains("on");
    $$(".dw-acc", drawer).forEach(a => { a.classList.remove("on"); $(".dw-t", a).setAttribute("aria-expanded", "false"); });
    acc.classList.toggle("on", on); b.setAttribute("aria-expanded", on ? "true" : "false");
  }));
}
/* computers: drop-down panels. Hover or tap a tab with a caret; arrow keys, Esc and Tab all work. */
const megaMQ = matchMedia("(min-width:1081px)");
const navEl = $(".nav"), navInd = $(".nav-ind"), scrim = $(".mm-scrim");
let mmOpen = "", mmT = 0, mmY = 0, mmLazy = false, barOff = false, barY = 0;
let acc18 = 0, hide18 = false, near18 = false, in18 = 0, held18 = false;   // v18: the bar leaves on the way down and returns on the way up
const trigOf = m => $('.nav a[data-m="' + m + '"]'), panelOf = m => document.getElementById("mm-" + m);
function moveInd(a) {
  if (!navInd) return;
  if (!a) { navInd.classList.remove("on"); return; }
  navInd.style.setProperty("--x", a.offsetLeft + "px"); navInd.style.setProperty("--w", a.offsetWidth + "px"); navInd.classList.add("on");
}
let navAt = null;   // the tab the pointer or the keyboard is on right now
const restInd = () => moveInd(mmOpen ? trigOf(mmOpen) : navAt);
const mmPics = () => { if (!mmLazy) { mmLazy = true; $$(".mega").forEach(lazyPics); } };
function openMega(m, focusFirst) {
  clearTimeout(mmT);
  const p = panelOf(m); if (!p || !top) return;
  mmPics();
  if (mmOpen && mmOpen !== m) closeMega(true);
  mmOpen = m; mmY = scrollY;
  p.classList.add("on"); trigOf(m).setAttribute("aria-expanded", "true");
  top.classList.add("mm-open"); if (scrim) scrim.classList.add("on");
  moveInd(trigOf(m));
  if (focusFirst) { const f = $(".mi,.sw", p); if (f) f.focus({ preventScroll: true }); }
}
function closeMega(keep) {
  clearTimeout(mmT);
  if (!mmOpen) return;
  panelOf(mmOpen).classList.remove("on"); trigOf(mmOpen).setAttribute("aria-expanded", "false");
  mmOpen = "";
  if (keep !== true) { top.classList.remove("mm-open"); if (scrim) scrim.classList.remove("on"); restInd(); }
}
if (navEl && top) {
  $$("a", navEl).forEach(a => {
    const m = a.dataset.m; let touch = false;
    a._enter = e => {
      if (e.pointerType !== "mouse" || navAt === a) return;
      mmPics(); navAt = a; moveInd(a); clearTimeout(mmT);
      mmT = setTimeout(() => m ? openMega(m) : closeMega(), m ? 70 : 140);
    };
    a.addEventListener("pointerenter", a._enter);
    a.addEventListener("pointerleave", () => { if (navAt === a) navAt = null; });
    a.addEventListener("focus", () => { navAt = a; moveInd(a); });
    if (!m) return;
    a.addEventListener("pointerdown", e => { touch = e.pointerType !== "mouse"; });
    a.addEventListener("click", e => {   // touch: the first tap opens the panel; a second tap follows the link on wide screens and closes the panel on narrow ones
      if (!touch) return; touch = false;
      if (mmOpen !== m) { e.preventDefault(); openMega(m); }
      else if (!megaMQ.matches) { e.preventDefault(); closeMega(); }
    });
    a.addEventListener("keydown", e => { if (e.key === "ArrowDown" || e.key === " ") { e.preventDefault(); openMega(m, true); } });
  });
  navEl.addEventListener("pointermove", e => { const a = e.target.closest && e.target.closest(".nav a"); if (a && a._enter) a._enter(e); });   // safety net: a pointer that is already over a tab when the page gets its first mouse event
  navEl.addEventListener("pointerleave", () => { navAt = navEl.contains(document.activeElement) ? document.activeElement : null; restInd(); });
  navEl.addEventListener("focusout", e => { if (!navEl.contains(e.relatedTarget)) { navAt = null; restInd(); } });
  top.addEventListener("pointerleave", e => { if (e.pointerType !== "mouse" || !mmOpen) return; clearTimeout(mmT); mmT = setTimeout(closeMega, 240); });
  top.addEventListener("focusout", e => { if (mmOpen && e.relatedTarget && !top.contains(e.relatedTarget)) closeMega(); });
  $$(".mega", top).forEach(p => {
    p.setAttribute("data-lenis-prevent", "");
    p.addEventListener("pointerenter", () => clearTimeout(mmT));
    p.addEventListener("keydown", e => {
      const items = $$(".mi,.sw,.mm-foot a", p), i = items.indexOf(document.activeElement), t = trigOf(p.dataset.m);
      if (e.key === "Escape") { e.stopPropagation(); closeMega(); t.focus(); }
      else if (e.key === "ArrowDown" || e.key === "ArrowRight") { e.preventDefault(); items[(i + 1) % items.length].focus(); }
      else if (e.key === "ArrowUp" || e.key === "ArrowLeft") { e.preventDefault(); i <= 0 ? t.focus() : items[i - 1].focus(); }
    });
  });
  const pv = $("#mm-svc .mm-pv");
  if (pv) {   // the big picture on the right follows the service you point at
    const pvImg = $("img", pv), pvB = $("b", pv), pvL = $(".mm-line", pv);
    const showSvc = a => {
      if (a.classList.contains("cur")) return;
      $$("#mm-svc .mi.cur").forEach(x => x.classList.remove("cur")); a.classList.add("cur");
      const im = $("img", a), src = im.getAttribute("src") || im.dataset.src;
      if (pvImg.dataset.src) pvImg.removeAttribute("data-src");
      pvImg.src = src; pvB.textContent = $("span", a).textContent; pvL.textContent = a.dataset.line; pv.href = a.href;
      pv.classList.remove("swap"); void pv.offsetWidth; pv.classList.add("swap");
    };
    const first = $("#mm-svc .mi"); if (first) first.classList.add("cur");
    $$("#mm-svc .mi").forEach(a => { a.addEventListener("pointerenter", () => showSvc(a)); a.addEventListener("focus", () => showSvc(a)); });
    $("#mm-svc").addEventListener("pointermove", e => { const a = e.target.closest && e.target.closest(".mi"); if (a) showSvc(a); });
  }
  if (scrim) scrim.addEventListener("click", () => closeMega());
  document.addEventListener("pointerdown", e => { if (mmOpen && !top.contains(e.target)) closeMega(); });
  addEventListener("scroll", () => { if (mmOpen && Math.abs(scrollY - mmY) > 90) closeMega(); }, { passive: true });
  const mqChange = () => { closeMega(); restInd(); };
  megaMQ.addEventListener ? megaMQ.addEventListener("change", mqChange) : megaMQ.addListener(mqChange);
  addEventListener("pageshow", () => { closeMega(); restInd(); });
}
addEventListener("keydown", e => { if (e.key === "Escape") { setMenu(false); if (mmOpen) { const t = trigOf(mmOpen); closeMega(); if (top.contains(document.activeElement)) t.focus(); } } });

/* ---------- word reveal + reveal on view + count up ---------- */
$$(".words").forEach(h => {
  const parts = [];
  const wrap = t => t.split(/(\s+)/).map(w => w.trim() ? '<span class="w"><span>' + esc(w) + "</span></span>" : w).join("");
  h.childNodes.forEach(n => {
    if (n.nodeType === 3) parts.push(wrap(n.textContent));
    else if (n.nodeName === "BR") parts.push("<br>");
    else if (n.nodeName === "EM") parts.push("<em>" + wrap(n.textContent) + "</em>");
    else parts.push(n.outerHTML);
  });
  h.innerHTML = parts.join("");
  $$(".w>span", h).forEach((s, i) => s.style.transitionDelay = (0.05 + i * 0.05) + "s");
});
function count(el) {
  const to = +el.dataset.count, t0 = performance.now(), d = 1600;
  if (RM) { el.textContent = to; return; }
  const step = t => { const k = clamp((t - t0) / d, 0, 1), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(to * e); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
const io = new IntersectionObserver(en => en.forEach(x => {
  if (!x.isIntersecting) return;
  x.target.classList.add("in"); io.unobserve(x.target);
  if (x.target.dataset.count) count(x.target);
}), {threshold: 0.15, rootMargin: "0px 0px -6% 0px"});
$$(".rv,.words:not(.now),[data-count]").forEach(el => io.observe(el));
// first-screen headline: a plain timer, not requestAnimationFrame, so it also shows in a tab that is not drawing yet (background tab, sleeping display)
setTimeout(() => $$(".words.now").forEach(el => el.classList.add("in")), 220);

/* ---------- ambient loops and videos run only while on screen ---------- */
const lio = new IntersectionObserver(en => en.forEach(x => x.target.classList.toggle("live", x.isIntersecting)), {threshold: 0});
$$("[data-live]").forEach(el => lio.observe(el));
const vio = new IntersectionObserver(en => en.forEach(x => { const v = x.target; if (x.isIntersecting && !RM) { const p = v.play(); if (p && p.catch) p.catch(() => {}); } else v.pause(); }), {threshold: 0.4});
$$("video[data-auto]").forEach(v => { v.muted = true; v.playsInline = true; vio.observe(v); });
$$("[data-nytime]").forEach(el => {
  const f = () => { try { el.textContent = new Intl.DateTimeFormat("en-US", {timeZone: "America/New_York", hour: "numeric", minute: "2-digit"}).format(new Date()); } catch (e) {} };
  f(); setInterval(f, 30000);
});

/* ---------- film: one PietsFilm per act (desktop 1280x720 set, portrait phone set) ---------- */
function startFilm(src, section, canvas, defer) {
  // src carries the film's data: folders (data-d desktop, data-p phone), first/last frame, every pk-th frame in the phone set,
  // and data-per = frames packed into one file (2 x 2 sheets). Without data-per the old one-file-per-frame names are used.
  const first = +src.dataset.first, last = +src.dataset.last, pk = +(src.dataset.pk || 2), per = +(src.dataset.per || 0);
  const pad = i => String(i).padStart(3, "0"), d = src.dataset.d.replace(/\/?$/, "/"), p = (src.dataset.p || "").replace(/\/?$/, "/");
  const o = {section, canvas, lenis: WANT_LENIS && !FILMS.length, focus: [0.5, 0.5], defer: !!defer};
  if (per) {
    o.sheets = {url: u => d + "s" + pad(u) + ".webp", per, cols: 2, offset: first, count: last - first + 1};
    if (src.dataset.p) { const j0 = Math.ceil(first / pk), j1 = Math.floor(last / pk); o.phoneSheets = {url: u => p + "s" + pad(u) + ".webp", per, cols: 2, offset: j0, count: j1 - j0 + 1}; }
  } else {
    o.frames = []; o.phone = [];
    for (let i = first; i <= last; i++) { o.frames.push(d + "f" + pad(i) + ".webp"); if (src.dataset.p && i % pk === 0) o.phone.push(p + "f" + pad(i) + ".webp"); }
  }
  const f = window.PietsFilm(o);
  FILMS.push(f); return f;
}

/* ---------- layout cache (measured on load/resize only) ---------- */
let VW = innerWidth, VH = innerHeight;
// v9: labels that point at the technology in the film (positions tracked per frame, see scripts/track9.py)
const PIN = (() => { try { return JSON.parse($("#pinsdata").textContent); } catch (e) { return {}; } })();
const PSET = TOUCH || innerWidth < 768;   // the same test the film engine uses to pick the portrait frame set
// a label knows which way it points (pu up, pd down, pr right, pq left; pl = text runs to the left) so it can flip when it would leave the screen
function pinObj(el, o) {
  const c = el.classList, dir = c.contains("pu") ? "u" : c.contains("pd") ? "d" : c.contains("pr") ? "r" : "q";
  return Object.assign(o, {el, lab: $("b", el), lw: 0, lh: 0, dir0: dir, pl0: c.contains("pl"), dir, pl: c.contains("pl"), hi: c.contains("ph1"), v: -1});
}
function relBox(el, root) {   // box of el inside root, from offsets (transforms do not move it)
  let x = 0, y = 0, n = el;
  while (n && n !== root) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
  if (!n) { const a = el.getBoundingClientRect(), b = root.getBoundingClientRect(); x = a.left - b.left; y = a.top - b.top; }
  return [x, y, x + el.offsetWidth, y + el.offsetHeight];
}
const acts = $$(".act").map(act => {
  const stage = $(".stage", act);
  const f2 = $(".ftrack.f2", act);   // a second film in the same pinned stage (home: the business fly-through after the house)
  return {act, stage, film: window.PietsFilm && act.dataset.d ? startFilm(act, $(".ftrack", act) || act, $("canvas", act)) : null,
    film2: window.PietsFilm && f2 ? startFilm(f2, f2, $("canvas.c2", act), true) : null, c2: $("canvas.c2", act),
    f2a: f2 ? +f2.dataset.a : 2, f2b: f2 ? +f2.dataset.b : 2, f2first: f2 ? +f2.dataset.first : 0, f2last: f2 ? +f2.dataset.last : 0, c2v: -1, c2r: false, f2go: false, p2: $("img.p2", act),
    fno: +(act.dataset.film || 1),   // which film this act plays on its own: 1 house, 2 business
    skipf: $(".skipf", act), skv: false, skipBox: null,
    still: act.classList.contains("bizact"), top: 0, h: 0, g: -1, live: false,
    first: +(act.dataset.first || 0), last: +(act.dataset.last || 0), sw: 0, sh: 0, pset: false, shift: false,
    pins: $$(".tpins:not(.bz) .tpin", act).map(el => pinObj(el, {d: PIN[el.dataset.pin]})).filter(p => p.d).sort((a, b) => (b.hi ? 1 : 0) - (a.hi ? 1 : 0)),
    bpins: $$(".tpins.bz .tpin", act).map(el => pinObj(el, {s: +el.dataset.s, x: +el.dataset.x, y: +el.dataset.y})),
    blocks: [],
    biz: $$(".biz", act).map(el => ({el, img: $("img", el), a: +el.dataset.a, b: +el.dataset.b, pa: +(el.dataset.pa || 800), pb: +(el.dataset.pb || 800), v: -1, sc: 1, s0: 1, W: 0, H: 0, T: 0, top0: 0, pan: false})),
    caps: $$(".cap", act).map(el => ({el, a: +el.dataset.a, a0: +el.dataset.a, am: +(el.dataset.am || 0), b: +el.dataset.b, x: +(el.dataset.x || 0), v: -1})),
    placed: [],
    end: +(act.dataset.end || 1), seamAt: +(act.dataset.seam || -1),
    oa: +((act.dataset.open || "0.012,0.05").split(",")[0]), ob: +((act.dataset.open || "0.012,0.05").split(",")[1]),
    open: $(".open-c", act), cue: $(".cue", act), bar: $(".prog i", act), seam: $(".seam", act)};
});
if (FILMS.length) { window.__film = FILMS[0]; window.__films = FILMS; }   // tests and the meter read the first film
function go2(A) { if (A.f2go || RM) return; A.f2go = true; if (A.p2 && A.p2.dataset.src) A.p2.src = A.p2.dataset.src; A.film2.start(); }   // the second film: its first picture as a stand-in, then its frames
// It starts downloading when the visitor is within a third of the act of it (placePins), or as soon as the first film has every file, whichever comes first,
// so on a slow line the two films never compete for the connection.
if (!RM) addEventListener("load", () => { const iv = setInterval(() => { let left = 0;
  for (const A of acts) if (A.film2 && !A.f2go) { const s = A.film && A.film.stats ? A.film.stats() : null; if (!s || s.loaded >= s.N) go2(A); else left++; }
  if (!left) clearInterval(iv); }, 1500); });   // the second film starts downloading once the first has had its head start
const rails = $$(".rail").map(r => ({r, track: $(".track", r), line: $(".meta .line i", r), top: 0, span: 0, h: 0, p: -1}));
const stepLists = $$(".steplist").map(L => ({L, top: 0, h: 0, lis: $$("li", L).map(li => ({li, top: 0, lit: false}))}));
const mbar = $(".mbar"), firstPanel = $(".after");
/* v18.2 (Matt, Dec 6 12:31 AM: "make sure my website always goes back to the home page when you click my logo"): while the bar is away,
   the logo itself stays in the corner of the screen. It is the same link as the logo in the bar. */
let home18 = null;
if (top) { const b18 = top.querySelector("a.brand");
  if (b18) { home18 = document.createElement("a"); home18.className = "home18"; home18.href = b18.getAttribute("href"); home18.setAttribute("aria-label", "Piets Technology Solutions, home");
    const im18 = b18.querySelector("img"); if (im18) home18.appendChild(im18.cloneNode(true));
    top.insertAdjacentElement("afterend", home18); } }
const show18 = () => { if (hide18 && top) { hide18 = false; acc18 = 0; top.classList.remove("hide18"); if (home18) home18.classList.remove("on"); } };
if (top) {
  addEventListener("pointermove", e => { if (e.pointerType !== "mouse" || (!e.clientX && !e.clientY)) return; const n = e.clientY < 86; if (n === near18) return; near18 = n; if (n) show18(); }, { passive: true });
  top.addEventListener("focusin", show18);
  const mark18 = () => { in18 = performance.now(); };
  ["wheel", "touchstart", "touchmove", "touchend", "keydown"].forEach(ev => addEventListener(ev, mark18, { passive: true }));
  addEventListener("pointerdown", () => { held18 = true; mark18(); }, { passive: true });
  ["pointerup", "pointercancel"].forEach(ev => addEventListener(ev, () => { held18 = false; mark18(); }, { passive: true }));
}
/* v18: phones - the Call / Text / Quote bar steps aside once the closing contact block is on screen (it has the same buttons, bigger) */
if (mbar && "IntersectionObserver" in window) { const f18 = $("footer.foot"); if (f18) new IntersectionObserver(en => mbar.classList.toggle("end18", en[0].isIntersecting), { rootMargin: "0px 0px -16% 0px" }).observe(f18); }
const HERO16 = (() => { const s0 = $("main .scn, main .act"); return !!s0 && s0.getBoundingClientRect().top + (window.scrollY || 0) < 12; })();   // v16.3: pages that open on a picture or a film
let panelTop = 0;
$$(".drawer,.rail .track").forEach(el => el.setAttribute("data-lenis-prevent", ""));
const docTop = el => el.getBoundingClientRect().top + scrollY;

function measure() {
  VW = innerWidth; VH = innerHeight;
  rails.forEach(R => {
    if (RM || VW < 760) { R.r.style.height = ""; R.track.style.transform = ""; R.r.classList.add("swipe"); R.span = 0; return; }
    R.r.classList.remove("swipe");
    R.span = Math.max(0, R.track.scrollWidth - VW); R.r.style.height = (VH + R.span) + "px";
  });
  if (AUD.el) { const r = AUD.el.getBoundingClientRect(), nv = VW <= 1080 && navEl ? navEl.getBoundingClientRect() : null;
    AUD.box = r.width ? (nv && nv.width ? [Math.min(r.left, nv.left), nv.top, Math.max(r.right, nv.right), r.bottom] : [r.left, r.top, r.right, r.bottom]) : null; }
  acts.forEach(A => { A.top = docTop(A.act); A.h = A.act.offsetHeight; A.g = -1;
    A.sw = A.stage ? A.stage.clientWidth : VW; A.sh = A.stage ? A.stage.clientHeight : VH; A.pset = PSET && !!A.act.dataset.p;
    A.home = A.act.classList.contains("home"); A.k = -1;
    A.pics = A.stage ? $$(".poster,canvas", A.stage) : [];
    A.shift = (A.home || A.act.classList.contains("mini")) && !A.pset && !RM && A.sw >= 1024 && A.sw / A.sh >= 1.3;
    // business stills: sized here so the loop can pan them (tall screens see about a third of the picture, so it travels along the counter)
    for (const B of A.biz) { B.s0 = Math.max(A.sw / 1600, A.sh / 900); B.W = 1600 * B.s0; B.H = 900 * B.s0; B.top0 = (A.sh - B.H) / 2; B.pan = A.sw / A.sh < 1.2;
      const st = B.img.style; st.right = st.bottom = "auto"; st.left = ((A.sw - B.W) / 2).toFixed(1) + "px"; st.top = B.top0.toFixed(1) + "px"; st.width = B.W.toFixed(1) + "px"; st.height = B.H.toFixed(1) + "px"; B.v = -1; }
    if (A.stage && (A.pins.length || A.bpins.length)) {
      for (const p of A.pins.concat(A.bpins)) { p.lw = p.lab.offsetWidth; p.lh = p.lab.offsetHeight; }
      for (const c of A.caps) { c.box = relBox(c.el.firstElementChild || c.el, A.stage); c.a = VW < 760 && c.am ? c.am : c.a0; c.v = -1; }
      A.skipBox = A.skipf ? relBox(A.skipf, A.stage) : null;
      A.blocks = A.open ? Array.from(A.open.children).filter(k => k.offsetWidth).map(k => {   // the headline block, as wide as its words (a row of buttons is not as wide as the page)
        const bx = relBox(k, A.stage), kr = k.getBoundingClientRect(), rg = document.createRange(); rg.selectNodeContents(k); const rr = rg.getBoundingClientRect();
        if (rr.width > 0 && rr.width < bx[2] - bx[0]) { bx[0] += Math.max(0, rr.left - kr.left); bx[2] = bx[0] + rr.width; }
        return bx; }) : [];
    } });
  rails.forEach(R => { R.top = docTop(R.r); R.h = R.r.offsetHeight; R.p = -1; });
  stepLists.forEach(S => { S.top = docTop(S.L); S.h = S.L.offsetHeight; S.lis.forEach(x => x.top = docTop(x.li)); });
  panelTop = firstPanel ? docTop(firstPanel) : 0;
  dirty = true;
}
let rz = 0, lastBodyH = 0;
addEventListener("resize", () => {
  // phones fire resize when the address bar shows or hides; ignore height-only nudges so nothing jumps
  if (TOUCH && innerWidth === VW && Math.abs(innerHeight - VH) < 160) return;
  clearTimeout(rz); rz = setTimeout(measure, 120);
});
addEventListener("load", measure);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
new ResizeObserver(() => { const h = document.body.offsetHeight; if (Math.abs(h - lastBodyH) < 2) return; lastBodyH = h; clearTimeout(rz); rz = setTimeout(measure, 150); }).observe(document.body);

/* ---------- live meter (#perf) ---------- */
const FT = new Float32Array(240); let ftn = 0;
let hud = null;
function hudOn() {
  if (hud) return; PERF = true;
  hud = document.createElement("div");
  hud.style.cssText = "position:fixed;left:10px;top:84px;z-index:200;font:12px/1.45 ui-monospace,Menlo,monospace;color:#d8f7ff;background:rgba(0,0,0,.82);padding:8px 10px;border-radius:8px;pointer-events:none;white-space:pre;max-width:92vw";
  document.body.appendChild(hud);
}
if (PERF) hudOn();
function stats(arr) { const a = Array.from(arr).filter(x => x > 0).sort((x, y) => x - y); if (!a.length) return {p50: 0, p95: 0, max: 0, slow: 0}; return {p50: a[a.length >> 1], p95: a[Math.floor(a.length * .95)], max: a[a.length - 1], slow: a.filter(x => x > 25).length}; }
let hudT = 0, testOut = "";
function hudDraw(now) {
  if (!hud || now - hudT < 250) return; hudT = now;
  const s = stats(FT), F = window.__film ? window.__film.stats() : null;
  hud.textContent = "scroll " + (L() ? "smooth (Lenis)" : "native") + (APPVIEW ? " app" : "") + (SAFARI ? " safari" : "") + "  dpr " + (devicePixelRatio || 1).toFixed(1) +
    "\nframe p50 " + s.p50.toFixed(1) + "ms  p95 " + s.p95.toFixed(1) + "ms  max " + s.max.toFixed(0) + "ms  >25ms " + s.slow + "/240" +
    (F ? "\nfilm " + (F.phoneSet ? "phone" : "desktop") + " set  loaded " + F.loaded + "/" + F.N + "  at " + F.lastDrawn + "  decoded " + F.decoded + " (peak " + F.peakMB + " MB)  waits " + F.waits + "  level " + F.level + (F.base ? "  pace " + F.base + "ms" : "") : "") +
    (testOut ? "\n" + testOut : "");
}

/* ---------- v9: pins + business scenes (called from the loop; reads nothing from layout) ---------- */
// has: the label still has a place on the picture, so while it fades out it keeps riding its target (a label left standing still points at the wrong thing as the film moves on)
// hard: the picture under it is no longer its own (the other film, the closing screen): it goes at once, with no fade
function setPin(p, v, x, y, has, hard) {
  if (v <= 0.01) {
    if (p.v !== 0) { p.v = 0; p.el.style.opacity = "0"; p.el.classList.remove("on"); }
    if (hard) { if (!p.cut) { p.cut = true; p.el.classList.add("cut"); } }
    else if (has) p.el.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)";
    return;
  }
  if (p.cut) { p.cut = false; p.el.classList.remove("cut"); }
  if (!(p.v > 0)) p.el.classList.add("on");
  p.v = v; p.el.style.opacity = v.toFixed(2); p.el.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)";
}
function pinBox(p, dir, pl, x, y, gap) {
  const w = p.lw, h = p.lh;
  if (dir === "u") return pl ? [x + 18 - w, y - gap - h, x + 18, y - gap] : [x - 18, y - gap - h, x - 18 + w, y - gap];
  if (dir === "d") return pl ? [x + 18 - w, y + gap, x + 18, y + gap + h] : [x - 18, y + gap, x - 18 + w, y + gap + h];
  if (dir === "r") return [x + 33, y - 14, x + 33 + w, y - 14 + h];
  return [x - 33 - w, y - 14, x - 33, y - 14 + h];
}
const AUD = {el: document.querySelector(".aud"), box: null, on: false};   // v12: the Residential / Commercial tabs (fixed in the top bar)
const hit = (a, b, m) => a[0] < b[2] + m && a[2] > b[0] - m && a[1] < b[3] + m && a[3] > b[1] - m;
// can this label sit here? inside the picture, clear of the menu bar, the caption card on screen and the headline
function pinOk(A, bx, x, y, g, top, bot) {
  if (bx[0] < 8 || bx[2] > A.sw - 8 || bx[1] < top || bx[3] > A.sh - bot) return false;
  const dot = [x - 8, y - 8, x + 8, y + 8];
  for (const c of A.caps) if (c.v > 0.2 && c.box && (hit(bx, c.box, 10) || hit(dot, c.box, 4))) return false;
  if (A.open && g < A.ob) for (const b of A.blocks) if (hit(bx, b, 10) || hit(dot, b, 4)) return false;
  for (const b of A.placed) if (hit(bx, b, 5)) return false;   // not on a label (or a dot) that is already placed this frame
  if (A.skipBox && A.skv && hit(bx, A.skipBox, 6)) return false;   // not on the "skip the film" link
  if (AUD.on && AUD.box && hit(bx, AUD.box, 8)) return false;   // v12: not under the Residential / Commercial tabs
  return true;
}
const PCLS = {u: "pu", d: "pd", r: "pr", q: "pq"};
function fitPin(A, p, x, y, g) {
  const small = VW <= 760, gap = small ? 29 : 37, top = small ? 112 : 84, bot = small ? 96 : 40;   // the phone's top band holds the credit line; the skip link is avoided by its own box
  if (x < 14 || x > A.sw - 14 || y < top - 8 || y > A.sh - bot) return false;
  const dot = [x - 8, y - 8, x + 8, y + 8];
  for (const b of A.placed) if (hit(dot, b, 2)) return false;
  let bx = pinBox(p, p.dir, p.pl, x, y, gap);
  if (pinOk(A, bx, x, y, g, top, bot)) { A.placed.push(bx, dot); return true; }   // stay as it is while it fits (no flicker)
  const d0 = p.dir0, l0 = p.pl0, v = d0 === "u" ? "d" : "u";
  const tries = (d0 === "u" || d0 === "d") ? [[d0, l0], [d0, !l0], [v, l0], [v, !l0], ["r", false], ["q", false]]
    : [[d0, false], [d0 === "r" ? "q" : "r", false], ["d", false], ["d", true], ["u", false], ["u", true]];
  for (const t of tries) if (pinOk(A, bx = pinBox(p, t[0], t[1], x, y, gap), x, y, g, top, bot)) {
    p.dir = t[0]; p.pl = t[1]; A.placed.push(bx, dot);
    p.el.className = "tpin " + PCLS[p.dir] + (p.pl ? " pl" : "") + (p.hi ? " ph1" : "") + (p.v > 0 ? " on" : "");
    return true;
  }
  return false;
}
function placePins(A, g) {
  const fp = A.first + clamp(g / A.end, 0, 1) * (A.last - A.first);
  let ox = 0, os = 1;
  if (A.shift) { const k = A.home ? 1 - sstep(0, 0.07, g) : 1;   // home eases back to centre as the film starts; an inner page keeps its picture beside the headline
    ox = (0.085 * A.sw + Math.max(0, 1280 - A.sw) * 0.22) * k; os = 1 + 0.17 * k;
    // written straight onto the two pictures: a CSS variable on the stage would make the browser restyle every label and card inside it on every frame
    if (k !== A.k) { A.k = k; const tf = "translate3d(" + ox.toFixed(1) + "px,0,0) scale(" + os.toFixed(4) + ")"; for (const el of A.pics) el.style.transform = tf; } }
  else if (A.k !== -2) { A.k = -2; for (const el of A.pics) el.style.transform = "none"; }
  const fw = A.pset ? 540 : 1280, fh = A.pset ? 960 : 720, S = Math.max(A.sw / fw, A.sh / fh) * os, cx = A.sw / 2 + ox, cy = A.sh / 2;
  const filmOn = !A.biz.length || g < A.biz[0].a + 0.012;
  A.placed.length = 0;
  // second film in the same stage (home: the business fly-through): its picture fades in over the house, its labels use its own frames
  const two = !!A.film2, fp2 = two ? A.f2first + clamp((g - A.f2a) / (A.f2b - A.f2a), 0, 1) * (A.f2last - A.f2first) : 0;
  if (two) {
    if (!A.f2go && g > A.f2a - 0.3) go2(A);
    const v2 = sstep(A.f2a - 0.004, A.f2a + 0.014, g), rdy = !!A.film2.ready;
    if (v2 !== A.c2v || rdy !== A.c2r) {   // the stand-in picture fades in with the scroll; the film's canvas joins it as soon as its first frames are in
      A.c2v = v2; A.c2r = rdy; const o = v2.toFixed(3), vis = v2 < 0.005 ? "hidden" : "visible";
      if (A.p2) { A.p2.style.opacity = o; A.p2.style.visibility = vis; }
      A.c2.style.opacity = rdy ? o : "0"; A.c2.style.visibility = rdy ? vis : "hidden";
    }
  }
  const clear = (A.sw >= 1024 || !A.open) ? 1 : sstep(A.oa + (A.ob - A.oa) * 0.5, A.ob, g);   // where the headline sits on the picture, the labels wait for it to leave
  for (const p of A.pins) {
    // p.d.f === 2: a label of the business film. On the home page that is the second film; on a page that opens with it, it is the page's own film.
    const sec = two && p.d.f === 2, fr = sec ? fp2 : fp, F0 = sec ? A.f2first : A.first, F1 = sec ? A.f2last : A.last;
    const on = sec ? (A.c2r && A.c2v > 0.9 && g < A.f2b - 0.002) : (two ? g < A.f2a - 0.004 : filmOn) && (two || (p.d.f || 1) === A.fno);
    const t = p.d.t, n = t.length / 2, i = fr - p.d.a, GR = 12; let v = 0, x = 0, y = 0, has = false;
    if (on && i > -GR && i < n - 1 + GR) {
      const ic = clamp(i, 0, n - 1), i0 = Math.floor(ic), i1 = Math.min(n - 1, i0 + 1), u = ic - i0;
      let X = t[2 * i0] + (t[2 * i1] - t[2 * i0]) * u, Y = t[2 * i0 + 1] + (t[2 * i1 + 1] - t[2 * i0 + 1]) * u;
      if (i !== ic && n > 4) {   // just past either end of its track: carry on at the speed the target was moving
        const e = i < 0 ? 0 : n - 1, k = i < 0 ? 4 : n - 5, d = i - ic;
        X += (t[2 * e] - t[2 * k]) / (e - k) * d; Y += (t[2 * e + 1] - t[2 * k + 1]) / (e - k) * d;
      }
      if (A.pset) {   // the phone set is a 608-px-wide slice of the 1920 source; the business film moves its slice (PIN._x0c, one value per frame)
        let x0 = 656;
        if (p.d.f === 2 && PIN._x0c) { const q = clamp(Math.round(fr), 0, PIN._x0c.length - 1); x0 = PIN._x0c[q]; }
        X = (X * 1.5 - x0) * 0.8882; Y = Y * 1.3333; }
      x = cx + (X - fw / 2) * S; y = cy + (Y - fh / 2) * S; has = true;
      if (i === ic) {
        const small = VW <= 760, tp = small ? 104 : 76, bt = small ? 96 : 40;
        const edge = clamp(Math.min(x - 14, A.sw - 14 - x, y - tp, A.sh - bt - y) / 44, 0, 1);   // a target close to the edge of the picture is on its way out: its label fades with the distance, not with a timer
        const ends = Math.min(1, p.d.a <= F0 ? 1 : i / 8, p.d.a + n - 1 >= F1 ? 1 : (n - 1 - i) / 8);
        const gate = sec ? sstep(A.f2a + 0.009, A.f2a + 0.016, g) * (1 - sstep(A.f2b - 0.016, A.f2b - 0.004, g)) : clear * (two ? 1 - sstep(A.f2a - 0.014, A.f2a - 0.005, g) : 1);
        v = ends * gate * edge;
        if (v > 0.01 && !fitPin(A, p, x, y, g)) v = 0;
      }
    }
    setPin(p, v, x, y, has, !on || !has);   // no place on the picture any more (film far past its track): gone at once
  }
  for (let k = 0; k < A.biz.length; k++) {
    const B = A.biz[k], v = A.still ? 1 : sstep(B.a, B.a + 0.022, g);
    const pp = clamp((g - B.a - 0.03) / (Math.min(B.b, 0.85) - B.a - 0.06), 0, 1), e = pp * pp * (3 - 2 * pp);
    B.sc = 1.03 + 0.11 * clamp((g - B.a) / (B.b - B.a), 0, 1);
    const maxT = Math.max(0, (B.W * B.sc - A.sw) / 2);
    // tall screens travel along the picture from one focus to the next; wide screens drift from its left edge to its right edge
    B.T = B.pan ? clamp(-((B.pa + (B.pb - B.pa) * e) - 800) * B.s0 * B.sc, -maxT, maxT) : maxT * (1 - 2 * e);
    if (v !== B.v) { B.v = v; B.el.style.opacity = v.toFixed(3); B.el.style.visibility = v < 0.005 ? "hidden" : "visible"; }
    if (v > 0) B.img.style.transform = "translate3d(" + B.T.toFixed(1) + "px,0,0) scale(" + B.sc.toFixed(4) + ")";
  }
  for (const p of A.bpins) {
    const B = A.biz[p.s]; let v = 0, x = 0, y = 0;
    if (B && B.v > 0.9) {
      const nx = A.biz[p.s + 1], out = nx ? 1 - sstep(nx.a - 0.012, nx.a, g) : 1 - sstep(0.83, 0.848, g);
      const S2 = B.s0 * B.sc; x = A.sw / 2 + (p.x - 800) * S2 + B.T; y = B.top0 + p.y * S2;
      v = A.still ? out : Math.min(sstep(B.a + 0.012, B.a + 0.024, g), out);
      if (v > 0.01 && !fitPin(A, p, x, y, g)) v = 0;
    }
    setPin(p, v, x, y);
  }
}

/* ---------- the loop ---------- */
let dirty = true, lastY = -1, lastT = performance.now();
addEventListener("scroll", () => { dirty = true; }, {passive: true});
function frame(now) {
  const dtMs = now - lastT, dt = Math.min(0.05, dtMs / 1000); lastT = now;
  FT[ftn++ % FT.length] = dtMs;
  const y = scrollY;
  for (const A of acts) if (A.film2 && !RM && !!A.film2.ready !== A.c2r) dirty = true;   // the second film's first frames just arrived: show it now, even if the page is not moving (a jump or a reload lands here)
  if (y !== lastY || dirty) {
    for (const A of acts) {
      const span = A.h - VH; const g = span > 0 ? clamp((y - A.top) / span, 0, 1) : 0;
      A.live = y + VH > A.top && y < A.top + A.h;
      if (!A.live && A.g >= 0) continue;
      A.g = g;
      if (A.bar) A.bar.style.transform = "scaleX(" + g.toFixed(4) + ")";
      if (A.open) { const o = 1 - sstep(A.oa, A.ob, g); A.open.style.opacity = o.toFixed(3); A.open.style.transform = "translate3d(0," + (-sstep(0, A.ob * 1.2, g) * 60).toFixed(1) + "px,0)"; A.open.style.visibility = o < 0.01 ? "hidden" : "visible"; }
      if (A.cue) A.cue.style.opacity = (1 - sstep(0, 0.02, g)).toFixed(3);
      if (A.seam && A.seamAt > 0) { const s = A.seamAt; A.seam.style.opacity = (sstep(s - 0.018, s, g) * (1 - sstep(s, s + 0.026, g)) * 0.85).toFixed(3); }
      if (!RM) for (const c of A.caps) {
        const w = 0.016, v = sstep(c.a, c.a + w, g) * (1 - sstep(c.b - w, c.b, g));
        if (Math.abs(v - c.v) < 0.003) continue; c.v = v;
        c.el.style.opacity = v.toFixed(3); c.el.classList.toggle("on", v > 0.6);
        c.el.style.visibility = v < 0.005 ? "hidden" : "visible";
        const sx = VW < 760 ? 0 : c.x;   // phones: captions rise, they do not slide in from the edge
        c.el.style.transform = "translate3d(" + ((1 - v) * 40 * sx).toFixed(1) + "px," + ((1 - v) * (sx ? 0 : 22)).toFixed(1) + "px,0)";
      }
      if (A.skipf) { const sv = g > 0.03 && g < A.f2b - 0.004; if (sv !== A.skv) { A.skv = sv; A.skipf.classList.toggle("on", sv); } }
      if (A.pins.length || A.biz.length || A.film2) placePins(A, g);
    }
    if (top) top.classList.toggle("solid", firstPanel ? y + 80 > panelTop : y > 10);
    if (top && HERO16) top.classList.toggle("air16", y < VH * 0.55);   // v16.3: over the first picture the bar is clear glass, not a dark strip
    if (top) { const audOn = y <= (VW < 760 ? 40 : VH * 0.3); top.classList.toggle("aud-off", !audOn); AUD.on = audOn;
      if (VW > 1080 || y < 48) barOff = false; else if (y > barY + 6 && !mmOpen) barOff = true; else if (y < barY - 6) barOff = false;
      /* v18 (Matt, Dec 5 10:49 PM: "flows way better with the webpage instead of overlapping and maybe make it automated"): the whole bar gets out of the way while the page moves down, and returns as soon as it moves up, the pointer goes to the top edge, or a menu is open */
      const dy18 = y - barY; if (dy18) acc18 = (dy18 > 0) === (acc18 > 0) ? acc18 + dy18 : dy18;
      if (y < 64 || mmOpen || near18) hide18 = false; else if (acc18 > 40) hide18 = true; else if (acc18 < -30 && (held18 || performance.now() - in18 < 2600)) hide18 = false;   // it only returns when a person moved the page up, not when the page shifts by itself
      top.classList.toggle("hide18", hide18);
      if (home18) home18.classList.toggle("on", hide18);
      barY = y; top.classList.toggle("bar-off", barOff); }   // v12: the Residential / Commercial tabs show at the top of the page only
    if (mbar) mbar.classList.toggle("on", y > VH * 0.6);
    if (!RM && VW >= 760) for (const R of rails) {
      if (y + VH < R.top || y > R.top + R.h) continue;
      const span = R.h - VH, p = span > 0 ? clamp((y - R.top) / span, 0, 1) : 0;
      if (Math.abs(p - R.p) < 0.0005) continue; R.p = p;
      R.track.style.transform = "translate3d(" + (-p * R.span).toFixed(1) + "px,0,0)";
      if (R.line) R.line.style.transform = "scaleX(" + p.toFixed(4) + ")";
    }
    for (const S of stepLists) {
      if (y + VH < S.top - 200 || y > S.top + S.h + 200) continue;
      const line = y + VH * 0.62; S.L.style.setProperty("--p", clamp((line - S.top) / S.h, 0, 1).toFixed(4));
      for (const x of S.lis) { const lit = line > x.top + 8; if (lit !== x.lit) { x.lit = lit; x.li.classList.toggle("lit", lit); } }
    }
    lastY = y; dirty = false;
  }
  hudDraw(now);
  requestAnimationFrame(frame);
}
measure();
requestAnimationFrame(frame);

/* ---------- #perftest: wheel through the whole page like a person would, then report ---------- */
function runTest() {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  hudOn();
  (async () => {
    const FS = () => window.__film ? window.__film.stats() : null; const t0 = performance.now();
    while (FS() && FS().loaded < FS().N && performance.now() - t0 < 20000) { testOut = "TEST: waiting for film " + FS().loaded + "/" + FS().N; await wait(250); }
    const loadS = ((performance.now() - t0) / 1000).toFixed(1), s0 = FS();
    const all = [], pos = []; let run = true, prev = performance.now();
    const rec = t => { all.push(t - prev); pos.push(Math.round(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight) * 1000) / 10); prev = t; if (run) requestAnimationFrame(rec); };
    requestAnimationFrame(rec);
    const endY = document.documentElement.scrollHeight - innerHeight; let n = 0;
    while (scrollY < endY - 2 && n < 900) {
      const l = L();
      if (l) window.dispatchEvent(new WheelEvent("wheel", {deltaY: 100, deltaMode: 0, bubbles: true, cancelable: true}));
      else scrollBy(0, 100);
      n++; testOut = "TEST: scrolling " + Math.round(scrollY / endY * 100) + "%"; await wait(70);
    }
    await wait(1500); run = false;
    const s = stats(all.slice(2)), F = FS();
    // the screen's own pace = the fastest tenth of the frames; a stutter is a frame that took more than 1.5 of those
    const srt = all.slice(2).sort((x, y) => x - y), pace = srt.length ? srt[Math.floor(srt.length * 0.1)] : 16.7, stut = srt.filter(x => x > pace * 1.5).length;
    // where on the page each stutter happened (a stutter with no place is a guess), and the second film's own numbers
    const where = []; for (let i = 2; i < all.length; i++) if (all[i] > pace * 1.5) where.push(Math.round(all[i]) + "ms@" + pos[i] + "%");
    const F2 = window.__films && window.__films[1] ? window.__films[1].stats() : null;
    testOut = "TEST DONE  film loaded in " + loadS + "s  wheel steps " + n +
      "\n screen pace " + pace.toFixed(1) + "ms (" + Math.round(1000 / pace) + " pictures a second)  stutters " + stut + " of " + srt.length +
      "\n rAF " + all.length + "  p50 " + s.p50.toFixed(1) + "ms  p95 " + s.p95.toFixed(1) + "ms  max " + s.max.toFixed(0) + "ms  >25ms " + s.slow +
      (F ? "\n film draws " + (F.draws - (s0 ? s0.draws : 0)) + "  waits " + (F.waits - (s0 ? s0.waits : 0)) + "  biggest frame jump " + F.maxIdxJump + "  peak decoded " + F.peakMB + " MB  level " + F.level + (F.lenisOff ? " (smooth wheel off)" : "") : "") +
      (F2 ? "\n business film: frames " + F2.loaded + "/" + F2.N + "  waits " + F2.waits + "  level " + F2.level : "") +
      (window.__scnStat ? "\n scenes: pictures loaded " + window.__scnStat.ups + "  slowest load " + Math.round(window.__scnStat.up) + "ms  slowest draw " + window.__scnStat.draw.toFixed(1) + "ms  quality step " + window.__scnStat.level + "  warm-up " + (window.__scnStat.warm || 0) + "ms" : "") +
      (window.__p3d ? (() => { const q = window.__p3d.stats(); return "\n 3D: pictures drawn " + q.draws + "  quality step " + q.level + " (0 is best)  slow pictures " + q.slowFrames + " of " + q.frames + "  slowest " + Math.round(q.maxDt) + "ms  draw calls " + q.calls; })() : "") +
      (where.length ? "\n stutters at (page %): " + where.slice(0, 6).join("  ") : "");
    hudT = 0;
  })();
}
if (HASH === "#perftest") runTest();
// same meter and test where the address bar cannot be changed (e.g. a page shown inside another page): type "pietperf" or "piettest"
let keyBuf = "";
addEventListener("keydown", e => {
  if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  keyBuf = (keyBuf + (e.key || "")).slice(-8).toLowerCase();
  if (keyBuf === "pietperf") hudOn();
  if (keyBuf === "piettest") { const l = L(); if (l) l.scrollTo(0, {immediate: true}); else scrollTo(0, 0); setTimeout(runTest, 400); }
});

/* ---------- quote forms ---------- */
const LIVE = /(^|\.)pietstechsolutions\.com$/.test(location.hostname) || /\.vercel\.app$/.test(location.hostname);
$$("form.lead").forEach(form => {
  const msg = $(".msg", form), btn = $("button[type=submit]", form);
  const say = (t, ok) => { msg.textContent = t; msg.className = "msg show " + (ok ? "ok" : "err"); };
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const fd = new FormData(form), d = Object.fromEntries(fd.entries());
    let bad = false;
    ["name", "phone"].forEach(n => { const f = form.elements[n], wrap = f.closest(".field"), v = (f.value || "").trim(); const isBad = !v || (n === "phone" && v.replace(/\D/g, "").length < 10); wrap.classList.toggle("bad", isBad); if (isBad) bad = true; });
    if (bad) { say("Please add your name and a 10-digit phone number so we can call you back.", false); return; }
    if (!LIVE) { say("This is a preview of the new website, so nothing was sent. Call or text 631-871-5957 and you will reach Piets directly.", false); return; }
    btn.disabled = true; const label = btn.textContent; btn.textContent = "Sending…";
    try {
      // v16.3: the partner application rides the same road; its extra answers travel in the message
      const message = form.dataset.kind === "partner" ? ["Company: " + (d.company || "-"), "What they do today: " + (d.ptype || "-"), "Would resell: " + (fd.getAll("resell").join(", ") || "-"), d.notes ? "Notes: " + d.notes : ""].filter(Boolean).join("\n") : (d.message || "");
      const body = {name: d.name, phone: d.phone, email: d.email || "", town: d.town || "", service: d.service || "", message, website: d.website || "", source: form.dataset.source || "website-cinematic", page: location.pathname, referrer: document.referrer || ""};
      const r = await fetch("/api/leads", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)});
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) { say("You're in. We'll reach out shortly. Questions? Call or text 631-871-5957 any time.", true); form.reset(); }
      else say((j && j.error) || "That did not go through. Please call or text 631-871-5957.", false);
    } catch (x) { say("That did not go through. Please call or text 631-871-5957.", false); }
    btn.disabled = false; btn.textContent = label;
  });
});

/* ---------- v8: the tour below the film (stories, lights, network). IntersectionObserver only: no scroll reads ---------- */
$$(".story").forEach(S => {
  const steps = $$(".st", S);
  const sio = new IntersectionObserver(en => en.forEach(x => {
    // above the first step again (a jump back up): show the first picture, not the last one
    if (!x.isIntersecting) { if (x.target === steps[0] && x.rootBounds && x.boundingClientRect.top > x.rootBounds.bottom && S.dataset.on !== "0") { S.dataset.on = "0"; steps.forEach((st, i) => st.classList.toggle("on", !i)); } return; }
    const k = x.target.dataset.k; if (S.dataset.on === k) return;
    S.dataset.on = k; steps.forEach(st => st.classList.toggle("on", st === x.target));
  }), {rootMargin: "-56% 0px -42% 0px", threshold: 0});
  steps.forEach(st => sio.observe(st));
});
// decode pictures a screen or two before they arrive, so the first paint of a chapter is not a hitch
if ("IntersectionObserver" in window) {
  const pio = new IntersectionObserver(en => en.forEach(x => { if (!x.isIntersecting) return; pio.unobserve(x.target);
    $$("img[loading=lazy]", x.target).forEach(im => { im.loading = "eager"; if (im.decode) im.decode().catch(() => {}); }); }), {rootMargin: "1000px 0px"});
  $$(".after > section").forEach(s => pio.observe(s));
}
const SCN = {warm: [["#FFD39A"], "#FFC47E"], holiday: [["#ff2b2b", "#22d860"], "#ff8a6a", 1], halloween: [["#ff7a12", "#8a4dff"], "#ff8f40"],
             game: [["#2a63ff", "#ff7a12"], "#5b84ff"], july: [["#ff2b3a", "#ffffff", "#2f62ff"], "#c3ccff", 1]};
$$(".lfig").forEach(F => {
  const bulbs = $$(".b,.up", F), pills = $$("[data-scene]", F).filter(p => p.tagName === "BUTTON"), zones = $$("[data-zone]", F), sec = F.closest(".chap");
  const keys = pills.map(p => p.dataset.scene); let user = false, idx = 0;
  const set = k => {
    const S = SCN[k]; if (!S) return; const c = S[0];
    bulbs.forEach((b, i) => b.style.setProperty("--c", c[Math.floor(i / 2) % c.length]));
    F.style.setProperty("--s", S[1]); F.classList.toggle("tw", !!S[2]); F.dataset.sc = k;
    pills.forEach(p => { const on = p.dataset.scene === k; p.classList.toggle("on", on); p.setAttribute("aria-pressed", String(on)); });
  };
  pills.forEach(p => p.addEventListener("click", () => { user = true; idx = keys.indexOf(p.dataset.scene); set(p.dataset.scene); }));
  zones.forEach(z => z.addEventListener("click", () => {
    const on = !z.classList.contains("on"); z.classList.toggle("on", on); z.setAttribute("aria-pressed", String(on));
    F.dataset.off = zones.filter(x => !x.classList.contains("on")).map(x => x.dataset.zone).join(" ");
  }));
  set(keys[0]);
  if (!RM) setInterval(() => { if (user || !sec || !sec.classList.contains("live") || document.hidden) return; idx = (idx + 1) % keys.length; set(keys[idx]); }, 3600);
});
$$(".fo").forEach(F => {   // backup internet: main up -> main out, backup on -> main back (a class every 3 s, no running animation)
  const sec = F.closest(".chap"); let k = 0;
  if (!RM) setInterval(() => { if (!sec || !sec.classList.contains("live") || document.hidden) return; k = (k + 1) % 3; F.setAttribute("data-st", String(k)); }, 3000);
});
$$(".nfig").forEach(F => {
  const btns = $$("button[data-mode]", F); let user = false;
  const set = m => { F.dataset.mode = m; btns.forEach(b => { const on = b.dataset.mode === m; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); }); };
  btns.forEach(b => b.addEventListener("click", () => { user = true; set(b.dataset.mode); }));
  const nio = new IntersectionObserver(en => en.forEach(x => { if (!x.isIntersecting) return; nio.disconnect(); if (!RM) setTimeout(() => { if (!user) set("aps"); }, 2600); }), {threshold: 0.6});
  nio.observe(F);
});
}

/* ---------- v16.1 (Dec 5 2026): the logo always brings you to the top of the home page ----------
   On the home page itself a link to "this same page" is ignored by some viewers (the Claude demo viewer does nothing), so there the logo scrolls to the top instead. */
document.addEventListener("click", e => {
  const a = e.target && e.target.closest ? e.target.closest("a.brand, a.home18, a.mark") : null;   // v18.2: the corner logo and the big PIETS at the bottom are logos too
  if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  let same = false;
  try { const u = new URL(a.getAttribute("href"), location.href), strip = p => p.replace(/index\.html$/, ""); same = u.origin === location.origin && strip(u.pathname) === strip(location.pathname); } catch (err) {}
  if (!same) return;
  e.preventDefault();
  let l = null; try { l = L(); } catch (err) {}
  if (l && l.scrollTo) l.scrollTo(0, {immediate: true, force: true});
  window.scrollTo(0, 0);
}, true);

/* ---------- v16.3: on a phone the six groups at the bottom of the page start closed (tap a group to open it); without this script they are all open */
if (window.matchMedia && matchMedia("(max-width: 620px)").matches) document.querySelectorAll("details.fg16").forEach(d => d.removeAttribute("open"));

/* ---------- v21: the bar keeps its page-change name only while a page change runs. An element with a view-transition-name is a backdrop root, so with the name always on, the glass menu could not blur the page behind it (found Dec 6 2026 in real Chrome). */
(function () {
  const bars = Array.prototype.slice.call(document.querySelectorAll(".top")); if (!bars.length) return;
  const off = () => bars.forEach(b => { b.style.viewTransitionName = "none"; }), on = () => bars.forEach(b => { b.style.viewTransitionName = ""; });
  let t = setTimeout(off, 900);
  addEventListener("pagereveal", e => { clearTimeout(t); if (e.viewTransition) e.viewTransition.finished.then(off, off); else off(); });
  addEventListener("pageswap", e => { if (e.viewTransition) on(); });
  addEventListener("pageshow", e => { if (e.persisted) t = setTimeout(off, 900); });
})();
