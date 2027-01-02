"use strict";
/* Long Island Weather & Storm Center: News on the website and in the app.
   The stories are live: today they are the National Weather Service's own bulletins for Long Island (nothing is made up).
   The client's own stories go on top of the same list once their storage is switched on.
   Website: "News" in the menu opens the list over the live map; a story opens at its own address (/li-weather-news/<id>).
   App: the News tab lists the same stories; a tap opens the full story inside the app.
   The reader itself (newsfmt.js) is shared with the server, so a story reads the same everywhere. */
(() => {
const N = window.LIWNews; if (!N) return;
const LW = window.LW || {}, B = document.body, PAGE = B.dataset.page || "site";
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const esc = N.esc, say = (m, ms) => { if (LW.toast) LW.toast(m, ms); };
const C = typeof CLIENT !== "undefined" ? CLIENT : { name: "Long Island Weather & Storm Center" };
const HOME = "/li-weather-site", BASE_TITLE = document.title;
const site = () => String(C.site || location.origin).replace(/\/+$/, "");
const abs = u => site() + u;
const preview = /\.vercel\.app$/.test(location.hostname) && !C.site;
const GO = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3l4.5 5L9 13M13 8H2"/></svg>';

/* ---------- the list: our own server first (one fast answer), the Weather Service itself if that fails ---------- */
let FEED = null, going = null, lastTry = 0;
const J = u => fetch(u).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
function load(force) {
  if (FEED && !force && Date.now() - FEED.got < 4 * 6e4) return Promise.resolve(FEED);
  if (going) return going;
  lastTry = Date.now();
  going = J("/api/li-news").then(j => { if (!j || !j.ok || !Array.isArray(j.items)) throw new Error("no list"); return { items: j.items, own: j.own || [], ownReady: !!j.ownReady }; })
    .catch(() => N.loadFeed(J).then(items => ({ items, own: [], ownReady: false })))
    .then(f => { f.got = Date.now(); FEED = f; going = null; return f; }, e => { going = null; throw e; });
  return going;
}
const find = id => FEED && FEED.items.concat(FEED.own).find(s => s.id === id);

function card(st, lead) {
  const a = document.createElement("a"); a.className = "sty" + (lead ? " lead" : ""); a.href = st.url; a.dataset.id = st.id;
  a.innerHTML = '<span class="k"><span>' + esc(st.label) + '</span><time datetime="' + esc(st.time) + '">' + esc(N.when(st.time)) + "</time></span><b>" + esc(st.title) + "</b>" +
    (st.teaser ? "<p>" + esc(st.teaser) + "</p>" : "") + '<span class="go">Read the full story' + GO + "</span>";
  a.addEventListener("click", e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); openStory(st, true); });
  return a;
}
function draw() {
  const box = $("#nNws"), own = $("#nOwn"), dot = $("#nDot"), stamp = $("#nStamp"); if (!box) return;
  const reading = B.dataset.story || "";
  load().then(f => {
    const items = f.items.filter(s => s.id !== reading);
    box.textContent = "";
    if (!items.length) box.innerHTML = '<p class="note">' + (f.items.length ? "That is the only bulletin for Long Island right now." : "The Weather Service has no bulletins for Long Island right now.") + "</p>";
    items.forEach((s, i) => box.appendChild(card(s, i === 0 && !reading)));
    if (own) { own.textContent = ""; if (f.own.length) f.own.forEach((s, i) => own.appendChild(card(s, i === 0))); const sec = own.closest(".nsec"); if (sec) sec.classList.toggle("none", !f.own.length); }
    if (dot) dot.className = "dot ok";
    if (stamp) stamp.textContent = "Live from the National Weather Service, checked " + new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" }).format(new Date(f.got));
  }).catch(() => {
    box.innerHTML = '<p class="note">The National Weather Service did not answer. Trying again in a minute.</p>';
    if (dot) dot.className = "dot bad"; if (stamp) stamp.textContent = "Waiting for the National Weather Service";
  });
}

/* ---------- sharing: the link, Facebook, and the short Facebook post ---------- */
function copy(text, done) {
  const ok = () => say(done), old = () => { const t = document.createElement("textarea"); t.value = text; t.style.cssText = "position:fixed;opacity:0;top:0;left:0"; document.body.appendChild(t); t.select(); let good = false; try { good = document.execCommand("copy"); } catch (e) {} t.remove(); good ? ok() : say("Could not copy. Press and hold the text to copy it."); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, old); else old();
}
const fbUrl = u => "https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(u);
function wireArticle(root, st) {
  $$("[data-allnews]", root).forEach(a => a.addEventListener("click", e => { if (PAGE !== "site") return; e.preventDefault(); showList(true); }));
  if (!st.url) return;                     /* a warning opened from the map has no page of its own: nothing to share */
  const url = abs(st.url);
  $$("[data-fbshare]", root).forEach(a => { a.href = fbUrl(url); });
  $$("[data-copylink]", root).forEach(b => { b.onclick = () => copy(url, "Link copied."); });
}
function tools(st) {
  const box = $("#nTools"); if (!box) return;
  if (!st || !st.url || !C.ownerTools) { box.hidden = true; return; }      /* the page owner's tool: see ownerTools in client.js */
  const url = abs(st.url), post = $("#post"), ta = $("#postT"), n = $("#postN"), img = $("#postImg"), hint = $("#postHint"), mk = $("#mkPost");
  box.hidden = false; post.hidden = true; mk.hidden = false;
  const count = () => { n.textContent = ta.value.length + " characters"; ta.style.height = "auto"; ta.style.height = Math.min(520, ta.scrollHeight + 4) + "px"; };
  mk.onclick = () => {
    ta.value = N.fbPost(st, url); post.hidden = false; mk.hidden = true; count();
    const shot = img.closest("figure"); shot.hidden = false; img.onerror = () => { shot.hidden = true; }; img.src = "/li-weather-share/" + st.id + ".png";
    $("#postFb").href = fbUrl(url);
    hint.textContent = preview ? "This is the private preview: the link opens for everyone once the website is on its own address. Facebook cannot show the picture until then."
      : "Copy the post, press Open Facebook, paste. Facebook adds the picture and the headline from the link by itself.";
    ta.focus({ preventScroll: true }); ta.setSelectionRange(0, 0); ta.scrollTop = 0;
  };
  ta.oninput = count;
  $("#postCopy").onclick = () => copy(ta.value, "Post copied. Paste it on Facebook.");
}

/* ---------- the website: News is a mode of the one page, over the live map ---------- */
function mark(k) { $$(".links a").forEach(a => a.classList.toggle("on", a.dataset.act === k)); }
function refit() { if (LW.refit) setTimeout(LW.refit, 60); }
function enter() {
  if (!B.classList.contains("news")) { if (B.classList.contains("explore") && LW.explore) LW.explore(false); B.classList.add("news"); }
  mark("news"); refit();
}
function showList(push) {
  enter(); B.classList.remove("reading"); delete B.dataset.story;
  const r = $("#nRead"); if (r) r.textContent = ""; tools(null);
  const h = $("#nList .nh h2"); if (h) h.textContent = "News";
  document.title = "News | " + C.name;
  if (push) history.pushState({ liw: "news" }, "", HOME + "#news");
  draw(); scrollTo({ top: 0, behavior: "smooth" });
}
function showStory(st) {
  enter(); B.classList.add("reading"); B.dataset.story = st.id;
  const r = $("#nRead"); if (r && !(r.firstElementChild && r.firstElementChild.dataset.id === st.id)) r.innerHTML = N.article(st, C.name);
  if (r) wireArticle(r, st);
  tools(st);
  const h = $("#nList .nh h2"); if (h) h.textContent = "More news";
  document.title = st.title + " | " + C.name;
  draw(); refit();
}
function openStory(st, push) {
  if (PAGE === "app") return reader(st);
  showStory(st); if (push) history.pushState({ liw: st.id }, "", st.url); scrollTo({ top: 0, behavior: "smooth" });
}
/* opened from the map: a storm report's story (it has its own page) or a warning (it has none, so the address stays) */
function peek(st, hasPage) {
  if (PAGE === "app") return reader(st);
  if (hasPage && st.url) return openStory(st, true);
  showStory(st); scrollTo({ top: 0, behavior: "smooth" });
}
function close() {
  if (PAGE !== "site" || !B.classList.contains("news")) return;
  B.classList.remove("news", "reading"); delete B.dataset.story; document.title = BASE_TITLE; tools(null);
  if (location.pathname.indexOf("/li-weather-news") === 0 || location.hash === "#news") history.replaceState(null, "", HOME);
  refit();
}
function open() { if (PAGE === "site") showList(!(location.pathname === HOME && location.hash === "#news")); }

/* ---------- the app: the News tab and the story inside the app ---------- */
function tab(on) {
  const v = $("#vnews"), w = $(".scroll:not(.vnews)"); if (!v || !w) return;
  v.hidden = !on; w.hidden = on;
  if (LW.cover) LW.cover(on ? true : w.scrollTop > 36);
  if (on) { v.scrollTo({ top: 0 }); draw(); } else closeReader();
}
function closeReader() { const m = $("#story"); if (m) m.hidden = true; }
function reader(st) {
  const m = $("#story"), box = $("#storyB"); if (!m || !box) return;
  box.innerHTML = N.article(st, C.name);
  $$("[data-allnews]", box).forEach(a => a.remove());
  const url = abs(st.url), row = $(".sharerow", box);
  if (row && st.url) {
    row.innerHTML = '<button class="btn go" type="button" id="rShare">Share this story</button><a class="btn ghost" href="' + esc(st.url) + '" target="_blank" rel="noopener">Open on the website</a>';
    $("#rShare").onclick = () => { if (navigator.share) navigator.share({ title: st.title, url }).catch(() => {}); else copy(url, "Link copied."); };
  }
  m.hidden = false; $(".rsheet", m).scrollTop = 0;
}

/* ---------- go ---------- */
if (PAGE === "site") {
  const mb = $("#menuBtn");
  if (B.dataset.story) {                       /* the server already wrote the story into the page */
    let st = null; try { st = JSON.parse($("#storyData").textContent); } catch (e) {}
    if (st && st.id) { enter(); wireArticle($("#nRead"), st); tools(st); const h = $("#nList .nh h2"); if (h) h.textContent = "More news"; draw(); }
    else {
      const gone = () => { const r = $("#nRead"); if (r && B.dataset.late) r.innerHTML = '<article class="art"><a class="allnews" href="' + HOME + '#news" data-allnews>All news</a><h1>This story is no longer posted</h1><p class="when">Bulletins from the National Weather Service stay up for about a week. The newest ones are below.</p></article>';
        enter(); $$("[data-allnews]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); showList(true); })); tools(null); const h = $("#nList .nh h2"); if (h) h.textContent = "The newest news"; draw(); };
      /* the server could not reach the Weather Service: this browser asks for the story itself */
      if (B.dataset.late) { enter(); J(N.API + "/products/" + B.dataset.story.slice(4)).then(N.story).then(s => { if (s) showStory(s); else gone(); }).catch(gone); }
      else gone();
    }
  } else if (location.hash === "#news") showList(false);
  addEventListener("popstate", () => {
    const m = location.pathname.match(/^\/li-weather-news\/([^/?#]+)/), st = m && find(m[1]);
    if (st) showStory(st); else if (m) location.reload(); else if (location.hash === "#news") showList(false); else close();
  });
  setInterval(() => { if (!document.hidden && B.classList.contains("news")) draw(); }, 5 * 6e4);
  void mb;
} else if (PAGE === "app") {
  const x = $("#storyX"), m = $("#story"); if (x) x.onclick = closeReader; if (m) m.addEventListener("click", e => { if (e.target === m) closeReader(); });
  addEventListener("keydown", e => { if (e.key === "Escape") closeReader(); });
  setInterval(() => { const v = $("#vnews"); if (!document.hidden && v && !v.hidden) draw(); }, 5 * 6e4);
}
window.LWNews = { open, close, tab, load, peek };
})();
