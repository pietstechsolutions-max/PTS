/*! Piets shared menu bar for pages outside the cinematic set - v15. Generated from site.js by scripts/mkshell15.py: edit site.js, not this file. */
(function () {
"use strict";
document.querySelectorAll("template[shadowrootmode]").forEach(function (t) { var h = t.parentNode; if (h && !h.shadowRoot) h.attachShadow({ mode: "open" }).appendChild(t.content); t.remove(); });
try { var f16 = document.getElementById("p14-foot"); if (f16 && f16.shadowRoot && window.matchMedia && matchMedia("(max-width: 620px)").matches) f16.shadowRoot.querySelectorAll("details.fg16").forEach(function (d) { d.removeAttribute("open"); }); } catch (e16) {}   // v16.3: footer groups start closed on a phone
var size = function () {
  var t = document.getElementById("p14-top"), r = t && t.shadowRoot; if (!r) return;
  var bot = 0; Array.prototype.forEach.call(r.querySelectorAll(".top,.aud"), function (el) { bot = Math.max(bot, el.getBoundingClientRect().bottom + (window.scrollY ? 0 : 0)); });
  if (bot > 20 && !window.scrollY) document.documentElement.style.setProperty("--p14h", Math.round(bot + 14) + "px");
};
["p14-top", "p14-foot"].forEach(function (id) {
  var h = document.getElementById(id); if (!h) return;
  var r = h.shadowRoot; if (!r) { h.classList.add("ready"); return; }
  var links = Array.prototype.slice.call(r.querySelectorAll('link[rel="stylesheet"]')), left = links.length;
  var done = function () { if (--left <= 0) { h.classList.add("ready"); size(); } };
  if (!left) h.classList.add("ready");
  links.forEach(function (l) { if (l.sheet) done(); else { l.addEventListener("load", done); l.addEventListener("error", done); } });
});
addEventListener("resize", size); addEventListener("load", size); setTimeout(size, 700);
var host = document.getElementById("p14-top"), R = host && host.shadowRoot; if (!R) return;
const $ = (s, r) => (r || R).querySelector(s);
const $$ = (s, r) => Array.from((r || R).querySelectorAll(s));
const top = $(".top");
const lazyPics = scope => { if (scope) $$("img[data-src]", scope).forEach(im => { im.src = im.dataset.src; im.removeAttribute("data-src"); }); };
/* computers: drop-down panels. Hover or tap a tab with a caret; arrow keys, Esc and Tab all work. */
const megaMQ = matchMedia("(min-width:1081px)");
const navEl = $(".nav"), navInd = $(".nav-ind"), scrim = $(".mm-scrim");
let mmOpen = "", mmT = 0, mmY = 0, mmLazy = false, barOff = false, barY = 0;
const trigOf = m => $('.nav a[data-m="' + m + '"]'), panelOf = m => R.getElementById("mm-" + m);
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
  navEl.addEventListener("pointerleave", () => { navAt = navEl.contains(R.activeElement) ? R.activeElement : null; restInd(); });
  navEl.addEventListener("focusout", e => { if (!navEl.contains(e.relatedTarget)) { navAt = null; restInd(); } });
  top.addEventListener("pointerleave", e => { if (e.pointerType !== "mouse" || !mmOpen) return; clearTimeout(mmT); mmT = setTimeout(closeMega, 240); });
  top.addEventListener("focusout", e => { if (mmOpen && e.relatedTarget && !top.contains(e.relatedTarget)) closeMega(); });
  $$(".mega", top).forEach(p => {
    p.setAttribute("data-lenis-prevent", "");
    p.addEventListener("pointerenter", () => clearTimeout(mmT));
    p.addEventListener("keydown", e => {
      const items = $$(".mi,.sw,.mm-foot a", p), i = items.indexOf(R.activeElement), t = trigOf(p.dataset.m);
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
  document.addEventListener("pointerdown", e => { if (mmOpen && e.composedPath().indexOf(top) < 0) closeMega(); });
  addEventListener("scroll", () => { if (mmOpen && Math.abs(scrollY - mmY) > 90) closeMega(); }, { passive: true });
  const mqChange = () => { closeMega(); restInd(); };
  megaMQ.addEventListener ? megaMQ.addEventListener("change", mqChange) : megaMQ.addListener(mqChange);
  addEventListener("pageshow", () => { closeMega(); restInd(); });
}
addEventListener("keydown", e => { if (e.key === "Escape" && mmOpen) { const t = trigOf(mmOpen); closeMega(); if (t) t.focus(); } });
})();
