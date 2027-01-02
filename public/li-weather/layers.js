"use strict";
/* Long Island Weather & Storm Center: three more LIVE layers for the map (the website's map and the app's Radar screen).
   - Warnings: every active National Weather Service watch, warning and advisory for Nassau, Suffolk and their waters,
     each drawn over the ground or the water it covers, in the Weather Service's own color. Tap one to read all of it.
   - Storm reports: the Weather Service's local storm reports of the last week (the same ones as in News), each on its own spot.
   - Satellite: the newest picture from the GOES-East weather satellite (NASA GIBS "GeoColor", public, no key).
     It is the real picture, about 20 to 40 minutes old, and as sharp as that satellite sees: about half a mile per dot.
   Everything is live. When a source does not answer, the layer stays empty and the page says so. Nothing is ever filled in. */
/* NOTE: the map's own picture of the land is already called "sat" in lw.js, so the live weather-satellite layer here is "goes". */
(() => {
const LW = window.LW, ML = window.maplibregl; if (!LW || !ML) return;
const N = window.LIWNews, PAGE = LW.PAGE, LAY = LW.LAY, esc = LW.esc, J = LW.J, C = typeof CLIENT !== "undefined" ? CLIENT : {};
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const fc = f => ({ type: "FeatureCollection", features: f });
const TZ = "America/New_York", hm = d => new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).format(d);
const dayHour = d => new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short", hour: "numeric" }).format(d);
const app = PAGE === "app";
/* "until Sun 6 AM" for an alert in effect, "Sat 11 AM to Sun 6 AM" for one that has not started yet */
const later = a => !!a.on && new Date(a.on) - Date.now() > 6e5;
const span = (a, cap) => { const e = a.end ? dayHour(new Date(a.end)) : "", t = later(a) ? "from " + dayHour(new Date(a.on)) + (e ? " to " + e : "") : e ? "until " + e : "in effect now"; return cap ? t[0].toUpperCase() + t.slice(1) : t; };

/* ---------- satellite: find the newest picture that exists, then ask for that one by its time ---------- */
const GIBS = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/GOES-East_ABI_GeoColor/default/", SET = "/GoogleMapsCompatible_Level7/";
const iso = d => d.toISOString().slice(0, 19) + "Z";
let SAT = null, satAt = 0, satErr = false, satGoing = null;
function newestSat() {
  if (satGoing) return satGoing; if (Date.now() - satAt < 5 * 6e4) return Promise.resolve(SAT);
  satGoing = (async () => {
    const t = new Date(); t.setUTCMinutes(Math.floor(t.getUTCMinutes() / 10) * 10, 0, 0); let found = null;
    /* pictures come every 10 minutes and reach the public server 20 to 40 minutes later; some are skipped */
    for (let k = 1; k < 16 && !found; k++) { const d = new Date(t - k * 6e5); try { const r = await fetch(GIBS + iso(d) + SET + "7/48/38.png"); if (r.ok) found = d; } catch (e) { break; } }
    satErr = !found; if (found) SAT = found; satAt = Date.now(); satGoing = null; return SAT;
  })();
  return satGoing;
}
const satTiles = () => [GIBS + iso(SAT) + SET + "{z}/{y}/{x}.png"];

/* ---------- warnings: the active alerts and the ground or water each one covers ---------- */
const ZONES = "NYZ078,NYZ079,NYZ080,NYZ081,NYZ177,NYZ179,ANZ331,ANZ332,ANZ335,ANZ338,ANZ340,ANZ345,ANZ350,ANZ353,ANZ355,ANZ380,ANZ383,ANZ385";
const MINE = new Set(ZONES.split(","));
const RANK = { Extreme: 4, Severe: 3, Moderate: 2, Minor: 1 };
const colorOf = ev => LW.ALERTC[ev] || (/Warning/.test(ev) ? "#ff4b4e" : /Watch/.test(ev) ? "#ffb36b" : "#ffd95a");
const geo = new Map();
let ALERTS = [], alertsAt = 0, alertsErr = false, alertsGoing = null;
function zoneShape(url) {
  if (!geo.has(url)) geo.set(url, J(url, 864e5, 2).then(j => (j && j.geometry ? j.geometry : null)).catch(() => { geo.delete(url); return null; }));
  return geo.get(url);
}
function loadAlerts() {
  if (alertsGoing) return alertsGoing; if (Date.now() - alertsAt < 3 * 6e4) return Promise.resolve(ALERTS);
  alertsGoing = (async () => {
    try {
      const j = await J("https://api.weather.gov/alerts/active?zone=" + ZONES, 15e4, 2), seen = new Set(), out = [];
      for (const f of (j.features || [])) {
        const p = f.properties || {}; if (!p.event || p.status === "Test" || seen.has(p.id)) continue; seen.add(p.id);
        const ugc = ((p.geocode && p.geocode.UGC) || []).filter(z => MINE.has(z)), urls = (p.affectedZones || []).filter(u => MINE.has(u.split("/").pop()));
        const shapes = f.geometry ? [f.geometry] : (await Promise.all(urls.map(zoneShape))).filter(Boolean);
        out.push({ id: p.id, ev: p.event, c: colorOf(p.event), rank: RANK[p.severity] || 0, end: p.ends || p.expires, on: p.onset || p.effective, sent: p.sent, head: p.headline || "", desc: p.description || "", todo: p.instruction || "", area: p.areaDesc || "", sea: ugc.length > 0 && ugc.every(z => z[0] === "A"), shapes });
      }
      out.sort((a, b) => a.rank - b.rank); ALERTS = out; alertsErr = false;
    } catch (e) { alertsErr = true; }
    alertsAt = Date.now(); alertsGoing = null; return ALERTS;
  })();
  return alertsGoing;
}
/* an alert as a story, so it opens in the same reader as the news */
function alertStory(a) {
  const read = t => (N ? N.blocksOf(String(t).split("\n")) : [{ t: "p", x: String(t) }]), blocks = read(a.desc);
  if (a.todo) { blocks.push({ t: "s", x: "What to do" }); read(a.todo).forEach(b => blocks.push(b)); }
  if (a.area) blocks.unshift({ t: "p", x: "For " + a.area.replace(/;\s*/g, ", ") + "." });
  return { id: "alert", src: "nws", kind: "ALERT", label: a.ev, by: "National Weather Service", time: a.sent, title: a.ev + (N ? (later(a) ? " from " + N.when(a.on) + (a.end ? " to " + N.when(a.end) : "") : a.end ? " until " + N.when(a.end) : "") : ""), teaser: "", blocks, url: "", official: "https://www.weather.gov/okx/" };
}

/* ---------- storm reports: the spots from the News list ---------- */
let SPOTS = [], spotsAt = 0;
const spotColor = ev => (/flood|rain|surge|tide/i.test(ev) ? "#7fd4ff" : /snow|ice|sleet|freez|blizzard/i.test(ev) ? "#ffffff" : /wind|gust|thunder|tornado|hail/i.test(ev) ? "#ffd95a" : "#ffb36b");
async function loadSpots() {
  if (Date.now() - spotsAt < 4 * 6e4) return SPOTS;
  try { const f = await window.LWNews.load(), out = []; f.items.forEach(s => (s.spots || []).forEach(x => out.push(Object.assign({ sid: s.id }, x)))); SPOTS = out; } catch (e) {}
  spotsAt = Date.now(); return SPOTS;
}

/* ---------- what a tap shows: a card above the radar bar in the app, a small box on the map on the website ---------- */
let map = null, built = false, tip = null, hidden = false;
function show(lngLat, box) {
  const card = $("#rinfo");
  if (app && card) { $("#rinfoB").replaceChildren(box); card.hidden = false; return; }
  /* the website: the box opens on the side of the spot where no panel covers it (the map only knows its own edges, not the panels over it) */
  const pt = map.project(lngLat), mb = map.getContainer().getBoundingClientRect(), x = mb.left + pt.x, y = mb.top + pt.y, w = 300, h = 190, g = 14;
  const ui = $$(".nav,.now,.deck,.newsp,.layers,.zoom,.radar,.credit,.lkey,[data-page=site] .live").filter(e => e.getClientRects().length).map(e => e.getBoundingClientRect());
  const spots = { bottom: [x - w / 2, y - h - g, x + w / 2, y - g], top: [x - w / 2, y + g, x + w / 2, y + h + g], left: [x + g, y - h / 2, x + w + g, y + h / 2], right: [x - w - g, y - h / 2, x - g, y + h / 2],
    "bottom-left": [x, y - h - g, x + w, y - g], "bottom-right": [x - w, y - h - g, x, y - g], "top-left": [x, y + g, x + w, y + h + g], "top-right": [x - w, y + g, x, y + h + g] };
  const free = r => r[0] > 6 && r[2] < innerWidth - 6 && r[1] > 6 && r[3] < innerHeight - 6 && !ui.some(u => r[0] < u.right && r[2] > u.left && r[1] < u.bottom && r[3] > u.top);
  tip.options.anchor = Object.keys(spots).find(k => free(spots[k])) || undefined;
  tip.setLngLat(lngLat).setDOMContent(box).addTo(map);
}
function hide() { const card = $("#rinfo"); if (card) card.hidden = true; if (tip) tip.remove(); }

function build() {
  map = LW.map; if (built) return true; if (!map || !map.getLayer || !map.getLayer("roads")) return false; built = true;
  map.addSource("goes", { type: "raster", tiles: [GIBS + "default" + SET + "{z}/{y}/{x}.png"], tileSize: 256, minzoom: 3, maxzoom: 7, attribution: "NASA GIBS, NOAA GOES-East" });
  map.addLayer({ id: "goes", type: "raster", source: "goes", layout: { visibility: "none" }, paint: { "raster-opacity": 0.86, "raster-fade-duration": 300, "raster-resampling": "linear" } }, "roads");
  map.addSource("alerts", { type: "geojson", data: fc([]) });
  map.addLayer({ id: "alerts", type: "fill", source: "alerts", layout: { visibility: "none" }, paint: { "fill-color": ["get", "c"], "fill-opacity": ["case", ["get", "soon"], 0.07, ["get", "sea"], 0.15, 0.3] } }, "roads");
  map.addLayer({ id: "alertsl", type: "line", source: "alerts", filter: ["!", ["get", "soon"]], layout: { visibility: "none", "line-join": "round" }, paint: { "line-color": ["get", "c"], "line-width": 1.5, "line-opacity": 0.9 } }, "roads");
  map.addLayer({ id: "alertsd", type: "line", source: "alerts", filter: ["get", "soon"], layout: { visibility: "none", "line-join": "round" }, paint: { "line-color": ["get", "c"], "line-width": 1.4, "line-opacity": 0.9, "line-dasharray": [3, 2.4] } }, "roads");
  map.addSource("reports", { type: "geojson", data: fc([]) });
  map.addLayer({ id: "reportsr", type: "circle", source: "reports", layout: { visibility: "none" }, paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 7, 8, 12, 13], "circle-color": "rgba(3,26,33,.5)", "circle-stroke-color": ["get", "c"], "circle-stroke-width": 1.6 } });
  map.addLayer({ id: "reports", type: "circle", source: "reports", layout: { visibility: "none" }, paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 7, 4.2, 12, 7.5], "circle-color": ["get", "c"], "circle-stroke-color": "rgba(3,26,33,.92)", "circle-stroke-width": 1.6 } });
  tip = new ML.Popup({ closeButton: false, closeOnClick: false, offset: 12, className: "lwtip lwcard", maxWidth: "300px" });
  const point = (id, on) => { map.on("mouseenter", id, () => { map.getCanvas().style.cursor = "pointer"; }); map.on("mouseleave", id, () => { map.getCanvas().style.cursor = ""; }); map.on("click", id, on); };
  const busy = (e, ls) => map.queryRenderedFeatures(e.point, { layers: ls.filter(l => map.getLayer(l)) }).length > 0;
  point("reportsr", e => { const f = e.features && e.features[0]; if (!f || busy(e, ["cams", "camnear"])) return; const p = f.properties, box = document.createElement("div"); box.className = "tipc";
    box.innerHTML = '<span class="k">Storm report</span><b>' + esc(p.ev) + (p.mag ? " \u00B7 " + esc(p.mag) : "") + "</b><small>" + esc(p.city) + " \u00B7 " + esc(p.when) + "</small>" + (p.note ? "<p>" + esc(p.note) + "</p>" : "") + '<button type="button" class="tgo">Read the story</button>';
    box.querySelector("button").onclick = () => { hide(); window.LWNews && window.LWNews.load().then(fd => { const st = fd.items.find(s => s.id === p.sid); if (st) window.LWNews.peek(st, true); }); };
    show(f.geometry.coordinates, box); });
  point("alerts", e => { if (busy(e, ["reportsr", "cams", "camnear", "camsc", "areas"])) return;
    const ids = [...new Set((e.features || []).map(f => f.properties.id))], list = ids.map(i => ALERTS.find(a => a.id === i)).filter(Boolean).sort((a, b) => b.rank - a.rank); if (!list.length) return;
    const box = document.createElement("div"), read = a => () => { hide(); if (window.LWNews) window.LWNews.peek(alertStory(a), false); }; box.className = "tipc";
    if (list.length === 1) { const a = list[0], what = (String(a.desc).match(/\*\s*WHAT\.\.\.([^*]+)/) || [])[1];
      box.innerHTML = '<span class="k"><i class="sw"></i>' + (a.sea ? "On the water" : "For this area") + "</span><b>" + esc(a.ev) + "</b><small>" + esc(span(a, true)) + " \u00B7 National Weather Service</small>" + (what ? "<p>" + esc(what.replace(/\s+/g, " ").trim()) + "</p>" : "") + '<button type="button" class="tgo">Read all of it</button>';
      box.querySelector(".sw").style.setProperty("--c", a.c); box.querySelector("button").onclick = read(a); }
    else list.slice(0, 4).forEach(a => { const b = document.createElement("button"); b.type = "button"; b.className = "al"; b.style.setProperty("--c", a.c);
      b.innerHTML = "<i></i><span><b>" + esc(a.ev) + "</b><small>" + esc(span(a, true)) + " \u00B7 read all of it</small></span>"; b.onclick = read(a); box.append(b); });
    show(e.lngLat, box); });
  const x = $("#rinfoX"); if (x) x.onclick = hide;
  /* a tap on open map puts the card away (the map's own close-on-click would also close a card that was just opened) */
  map.on("click", e => { if (!busy(e, ["reportsr", "alerts"])) hide(); });
  addEventListener("keydown", e => { if (e.key === "Escape") hide(); });
  setInterval(() => { if (document.hidden) return; if (LAY.sat) fillSat(); if (LAY.alerts) fillAlerts(); if (LAY.reports) fillSpots(); }, 5 * 6e4);
  return true;
}
let satShown = "";
async function fillSat() {
  const t = await newestSat(); if (!map || !map.getSource("goes")) return;
  if (t && iso(t) !== satShown) { satShown = iso(t); map.getSource("goes").setTiles(satTiles()); }
  map.setLayoutProperty("goes", "visibility", LAY.sat && satShown && !hidden ? "visible" : "none"); key();
}
async function fillAlerts() {
  const list = await loadAlerts(); if (!map || !map.getSource("alerts")) return;
  const feats = []; list.forEach(a => a.shapes.forEach(g => feats.push({ type: "Feature", geometry: g, properties: { id: a.id, c: a.c, sea: a.sea, soon: later(a) } })));
  map.getSource("alerts").setData(fc(feats)); key();
}
async function fillSpots() {
  const list = await loadSpots(); if (!map || !map.getSource("reports")) return;
  map.getSource("reports").setData(fc(list.map(x => ({ type: "Feature", geometry: { type: "Point", coordinates: [x.lon, x.lat] }, properties: { sid: x.sid, ev: x.ev, mag: x.mag || "", city: x.city, when: x.when, note: x.note || "", c: spotColor(x.ev) } })))); key();
}

/* ---------- the key: what the marks on the map mean, for the layers that are on ---------- */
function key() {
  const lines = [];
  if (LAY.alerts) { const by = new Map(); ALERTS.slice().reverse().forEach(a => { const g = by.get(a.ev); if (!g) by.set(a.ev, { ev: a.ev, c: a.c, on: a.on, end: a.end }); else { if (a.on && (!g.on || new Date(a.on) < new Date(g.on))) g.on = a.on; if (a.end && (!g.end || new Date(a.end) > new Date(g.end))) g.end = a.end; } });
    by.forEach(g => lines.push([g.c, g.ev, "sq", g.end || later(g) ? span(g) : ""]));
    if (ALERTS.some(later)) lines.push([null, "Dashed edge: not started yet"]);
    if (!ALERTS.length && (app || alertsErr)) lines.push([null, alertsErr ? "The Weather Service did not answer about warnings" : alertsAt ? "No warnings for Long Island right now" : "Asking for warnings"]); }
  if (LAY.reports) lines.push(SPOTS.length ? ["#ffb36b", SPOTS.length + (SPOTS.length === 1 ? " storm report" : " storm reports") + ", last 7 days", "tgt"] : [null, spotsAt ? "No storm reports in the last 7 days" : "Asking for storm reports"]);
  if (LAY.sat) lines.push([null, satErr ? "The satellite did not answer" : SAT ? "Satellite picture from " + hm(SAT) : "Asking the satellite"]);
  if (app) {
    if (LAY.cams) { lines.push(["#ffffff", "Live road camera: tap to watch"]); lines.push(["#ff4b4e", "Camera near your town (zoom in)"]); }
    if (LAY.areas && typeof Radio !== "undefined") { const seen = {}; Object.values(Radio.towns).forEach(v => { const z = v[2][0]; if (!seen[z] && LW.ZONE[z] && Radio.zoneOf[z]) { seen[z] = 1; lines.push([LW.ZONE[z], Radio.zoneOf[z].n, "area"]); } }); lines.push([null, "Tap a circle to hear only that area"]); }
    if (LAY.readers) lines.push(["#ffd95a", "Plate reader spot (no video exists)", "ring"]);
  }
  const k = $(app ? "#rkey" : "#lkey"); if (!k) return;
  $$("[data-lk]", k).forEach(e => e.remove());
  const before = app ? null : $("small", k);
  lines.forEach(([c, t, shape, more]) => { const r = document.createElement("span"); r.dataset.lk = "1"; if (c) { const i = document.createElement("i"); i.style.setProperty("--kc", c); if (shape) i.className = shape; r.append(i); } else r.className = "plain";
    const tx = document.createElement("div"); tx.className = "t"; tx.append(document.createTextNode(t)); if (more) { const em = document.createElement("em"); em.textContent = more; tx.append(document.createTextNode(" "), em); } r.append(tx); k.insertBefore(r, before); });
  if (app) k.hidden = !lines.length;
  else { const own = LAY.areas || LAY.readers; k.classList.toggle("mine", !own); if (lines.length) k.hidden = false; }   /* the website's key stays short: the camera lines join only when radio areas or plate readers are on */
}

/* lw.js calls this every time a layer is switched, and when cards cover the map */
function apply(covered, changed) {
  if (!build()) return; hidden = !!covered;
  const vis = on => (on && !covered ? "visible" : "none"), put = (l, under) => { try { if (map.getLayer(l) && map.getLayer(under)) map.moveLayer(l, under); } catch (e) {} };
  /* the order on the map, bottom to top: satellite picture, warning areas, radar, warning outlines, roads and names, dots */
  if (map.getLayer("rad0")) { put("goes", "rad0"); put("alerts", "rad0"); } put("alertsl", "roads"); put("alertsd", "roads");
  map.setLayoutProperty("goes", "visibility", vis(LAY.sat && !!satShown));
  ["alerts", "alertsl", "alertsd"].forEach(l => map.setLayoutProperty(l, "visibility", vis(LAY.alerts)));
  ["reports", "reportsr"].forEach(l => map.setLayoutProperty(l, "visibility", vis(LAY.reports)));
  if (LAY.sat) fillSat(); if (LAY.alerts) fillAlerts(); if (LAY.reports) fillSpots();
  if (covered || (!LAY.alerts && !LAY.reports)) hide();
  if (changed === "sat" && LAY.sat) newestSat().then(t => LW.toast(t ? "The real picture from the GOES-East weather satellite, taken at " + hm(t) + "." + (night() ? " It is night: the lights are a fixed night map, the clouds are live." : "") : "The satellite did not answer. Try again in a minute.", 6500));
  if (changed === "reports" && LAY.reports) loadSpots().then(l => LW.toast(l.length ? l.length + (l.length === 1 ? " storm report" : " storm reports") + " from the last 7 days. Tap one to read it." : "No storm reports on Long Island in the last 7 days."));
  if (changed === "alerts" && LAY.alerts) loadAlerts().then(l => LW.toast(alertsErr ? "The Weather Service did not answer about warnings." : l.length ? l.length + (l.length === 1 ? " active alert" : " active alerts") + ". Tap a colored area to read it." : "No watches, warnings or advisories for Long Island right now."));
  key();
}
/* is it dark on Long Island now? (sun lower than 6 degrees under the horizon at Riverhead; plain astronomy, no data needed) */
function night() {
  const d = new Date(), day = (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5, g = 2 * Math.PI / 365 * (day - 1 + (d.getUTCHours() - 12) / 24);
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g), eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const lat = 40.92 * Math.PI / 180, ha = ((d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60 + eq + 4 * -72.66) / 4 - 180) * Math.PI / 180;
  return Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha)) < -6 * Math.PI / 180;
}
window.LWLayers = { apply, alerts: loadAlerts, alertStory, night };

/* the radio is the page owner's call (client.js): with it off, its map layer and its button are not offered at all */
if (!C.radio) $$('[data-layer="areas"],#onair').forEach(e => e.remove());
/* the satellite picture is a setting too: its button is in the page, hidden, and shows only when the setting is on */
if (C.satellite) $$('[data-layer="sat"]').forEach(b => { b.hidden = false; }); else { $$('[data-layer="sat"]').forEach(b => b.remove()); LAY.sat = false; }
/* the app's layer panel is rows of four; a last row with fewer buttons is stretched to the full width */
{ const g = $(".rlayers"); if (g) { const bs = $$("button", g).filter(b => !b.hidden), r = bs.length % 4; if (r) bs.slice(-r).forEach(b => { b.style.gridColumn = "span " + 12 / r; }); } }

/* the map may have been ready before this file ran */
const go = (n) => { if (LW.map && LW.map.getLayer && LW.map.getLayer("cams")) LW.applyLayers(); else if (n < 150) setTimeout(() => go(n + 1), 400); };
go(0);

/* ---------- the app's Radar screen: its own buttons ---------- */
if (app) {
  const on = (id, f) => { const b = $(id); if (b) b.onclick = f; };
  on("#rhome", () => LW.whole()); on("#rme", () => LW.toTown());
  { const b = $("#rsrc"), c = $("#rcredit"); if (b && c) { const set = open => { c.hidden = !open; b.setAttribute("aria-expanded", open ? "true" : "false"); }; b.onclick = () => set(c.hidden); const x = $("#rcreditX"); if (x) x.onclick = () => set(false); } }
  /* On Air: the same switch as Listen live on the Weather screen, kept in step with it */
  const pill = $("#onair"), btn = $("#listen");
  if (pill && btn) {
    const sync = () => { pill.hidden = btn.hidden; pill.classList.toggle("on", btn.classList.contains("on")); $("b", pill).textContent = ($("#lsT") || {}).textContent || "Listen live"; pill.title = ($("#lsS") || {}).textContent || ""; };
    new MutationObserver(sync).observe(btn, { attributes: true, subtree: true, childList: true, characterData: true }); sync();
    pill.onclick = () => btn.click();
  }
  /* the key folds away with one tap and stays the way it was left */
  const k = $("#rkey"), kt = $("#rkeyT");
  if (k && kt) { const set = shut => { k.classList.toggle("shut", shut); kt.setAttribute("aria-expanded", shut ? "false" : "true"); }; set(!!LW.store.get("keyShut", true));   /* starts folded: the map comes first. One tap opens it and it stays the way it was left. */ kt.onclick = () => { const s = !k.classList.contains("shut"); set(s); LW.store.set("keyShut", s); }; }
}
})();
