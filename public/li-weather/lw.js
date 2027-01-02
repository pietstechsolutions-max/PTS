"use strict";
/* Long Island Weather & Storm Center, v2 take 2 (Jan 1 2027). Written new: nothing here comes from the October app.
   EVERYTHING ON SCREEN IS LIVE. If a source does not answer, the page says so. Nothing is ever filled in.
   Sources: National Weather Service (api.weather.gov), NOAA radar (opengeo.ncep.noaa.gov), New York State 511 road cameras,
   USGS aerial pictures, OpenStreetMap through OpenFreeMap, NOAA tides. The look is in tools/li-weather/DESIGN.md. */
(() => {
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const PAGE = document.body.dataset.page || "site";
const TZ = "America/New_York";
const F = (d, o) => new Intl.DateTimeFormat("en-US", Object.assign({ timeZone: TZ }, o)).format(d);
const tHM = d => F(d, { hour: "numeric", minute: "2-digit" });
const tH = d => F(d, { hour: "numeric" });
const tDow = d => F(d, { weekday: "short" });
const c2f = c => c * 9 / 5 + 32;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const store = { get(k, d) { try { const v = localStorage.getItem("liw2_" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem("liw2_" + k, JSON.stringify(v)); } catch (e) {} } };
const title = s => String(s).replace(/(^|[\s-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
const miles = (a, b, c, d) => { const r = Math.PI / 180, dy = (c - a) * r, dx = (d - b) * r * Math.cos(a * r); return 3958.8 * Math.sqrt(dx * dx + dy * dy); };
const compass = g => ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"][Math.round((((g % 360) + 360) % 360) / 22.5) % 16];
const setT = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; return e; };
const setH = (id, v) => { const e = document.getElementById(id); if (e) e.innerHTML = v; return e; };
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let toastT = 0;
function toast(m, ms) { const t = $("#toast"); if (!t) return; t.textContent = m; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), ms || 3600); }

/* ---------- fetch with a short memory and one retry ---------- */
const cache = new Map();
function J(u, ttl, tries) {
  const c = cache.get(u); if (c && Date.now() - c.t < (ttl || 6e4)) return c.p;
  const p = (async () => { let err; const n = tries || 2; for (let i = 0; i < n; i++) { try { const r = await fetch(u); if (!r.ok) throw new Error("HTTP " + r.status); return await r.json(); } catch (e) { err = e; if (i + 1 < n) await sleep(900); } } throw err; })();
  cache.set(u, { t: Date.now(), p }); p.catch(() => cache.delete(u)); return p;
}

/* ---------- weather pictures, drawn in code (one family, light from the top left) ---------- */
document.body.insertAdjacentHTML("beforeend", '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
  '<linearGradient id="gCl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#c3d2dc"/></linearGradient>' +
  '<linearGradient id="gCd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d5dfe6"/><stop offset="1" stop-color="#8397a5"/></linearGradient>' +
  '<radialGradient id="gSu" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#fff6c2"/><stop offset="1" stop-color="#ffc233"/></radialGradient>' +
  '<linearGradient id="gMo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#b4c6e4"/></linearGradient></defs></svg>');
const CLOUD = 'M9.2 23.5a5.7 5.7 0 0 1-.5-11.38 8 8 0 0 1 15.3 1.5A5 5 0 0 1 23 23.5z';
const rays = (cx, cy, a, b) => { let s = ""; for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4, c = Math.cos(t), n = Math.sin(t); s += `M${(cx + c * a).toFixed(1)} ${(cy + n * a).toFixed(1)}L${(cx + c * b).toFixed(1)} ${(cy + n * b).toFixed(1)}`; } return `<path d="${s}" stroke="#ffcf4a" stroke-width="2" stroke-linecap="round" fill="none"/>`; };
const SUN = `<circle cx="16" cy="16" r="6.4" fill="url(#gSu)"/>` + rays(16, 16, 9.4, 12.2);
const MOON = '<path d="M21.9 20.2A9 9 0 0 1 12 7.2a9 9 0 1 0 9.9 13z" fill="url(#gMo)"/>';
const cl = (tf, dark) => `<path transform="${tf}" d="${CLOUD}" fill="url(#${dark ? "gCd" : "gCl"})"/>`;
const drop = (x, y) => `<path d="M${x} ${y}l-1.7 3.4" stroke="#7fd4ff" stroke-width="2.1" stroke-linecap="round"/>`;
const flake = (x, y) => `<circle cx="${x}" cy="${y}" r="1.45" fill="#fff"/>`;
function icon(kind, day) {
  let g = "";
  if (kind === "clear") g = day ? SUN : MOON;
  else if (kind === "partly") g = `<g transform="translate(-4.5 -4.5) scale(.82)">${day ? SUN : MOON}</g>` + cl("translate(4.5 6.5) scale(.8)");
  else if (kind === "cloudy") g = cl("translate(9 -1) scale(.66)", 1) + cl("translate(0 2)");
  else if (kind === "rain") g = cl("translate(0 -4)") + drop(11.5, 22.5) + drop(16.8, 22.5) + drop(22.1, 22.5);
  else if (kind === "snow") g = cl("translate(0 -4)") + flake(10.5, 24) + flake(16, 26.6) + flake(21.5, 24);
  else if (kind === "mix") g = cl("translate(0 -4)") + drop(11.5, 22.5) + flake(16.3, 26.2) + drop(22.3, 22.5);
  else if (kind === "storm") g = cl("translate(0 -4)", 1) + '<path d="M17.6 17.6l-4.6 6.3h3.5l-1.5 5.1 5.6-7h-3.6l1.8-4.4z" fill="#ffd95a"/>';
  else if (kind === "fog") g = cl("translate(3 -3) scale(.82)") + '<path d="M6 23.5h20M9 27.5h14" stroke="#dbe6ee" stroke-width="2.1" stroke-linecap="round"/>';
  else g = '<path d="M4 12.5h13.5a3.2 3.2 0 1 0-3.1-4M4 17.5h20a3.4 3.4 0 1 1-3.2 4.4M4 22.5h9" stroke="#eaf2f6" stroke-width="2.1" stroke-linecap="round" fill="none"/>';
  return `<svg viewBox="0 0 32 32" width="100%" height="100%" aria-hidden="true">${g}</svg>`;
}
function kindOf(t) {
  t = String(t || "").toLowerCase();
  if (/thunder|t-storm/.test(t)) return "storm";
  if (/(rain|shower|drizzle).*(snow|sleet|flurr)|(snow|sleet|flurr).*(rain|shower|drizzle)|wintry mix|freezing|sleet|ice pellets/.test(t)) return "mix";
  if (/snow|flurr|blizzard/.test(t)) return "snow";
  if (/rain|shower|drizzle/.test(t)) return "rain";
  if (/fog|haze|mist|smoke/.test(t)) return "fog";
  if (/partly|mostly sunny|mostly clear|few clouds|scattered/.test(t)) return "partly";
  if (/cloud|overcast/.test(t)) return "cloudy";
  if (/wind|breez|blust/.test(t)) return "wind";
  return "clear";
}
const sentence = s => { s = String(s || "").split(" then ")[0].toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); };

/* the color of a temperature: the only place strong color comes from is the data */
const RAMP = [[-10, [214, 201, 255]], [10, [169, 193, 255]], [24, [143, 208, 255]], [33, [143, 233, 238]], [42, [143, 240, 196]], [52, [166, 238, 143]], [62, [217, 238, 122]], [72, [255, 224, 102]], [82, [255, 177, 77]], [92, [255, 125, 77]], [104, [255, 77, 77]]];
function tcol(f) { if (f <= RAMP[0][0]) return `rgb(${RAMP[0][1]})`; for (let i = 1; i < RAMP.length; i++) { if (f <= RAMP[i][0]) { const a = RAMP[i - 1], b = RAMP[i], k = (f - a[0]) / (b[0] - a[0]); return `rgb(${a[1].map((v, j) => Math.round(v + (b[1][j] - v) * k))})`; } } return `rgb(${RAMP[RAMP.length - 1][1]})`; }

/* sunrise and sunset: the standard sunrise equation, no network */
function sun(lat, lon, when) {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(when).reduce((o, x) => (o[x.type] = +x.value, o), {});
  const rad = Math.PI / 180, jd = Date.UTC(p.year, p.month - 1, p.day, 17) / 864e5 + 2440587.5, n = Math.round(jd - 2451545), Js = n - lon / 360;
  const M = (357.5291 + 0.98560028 * Js) % 360, C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad), L = (M + C + 180 + 102.9372) % 360;
  const Jt = 2451545 + Js + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad), dec = Math.asin(Math.sin(L * rad) * Math.sin(23.4397 * rad));
  const cw = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(dec)) / (Math.cos(lat * rad) * Math.cos(dec)); if (cw < -1 || cw > 1) return null;
  const w = Math.acos(cw) / rad, D = j => new Date((j - 2440587.5) * 864e5); return { rise: D(Jt - w / 360), set: D(Jt + w / 360) };
}

/* ---------- towns ---------- */
const haveRadio = typeof Radio !== "undefined" && CLIENT.radio && "WebSocket" in window;
const KNOWN = typeof Radio !== "undefined" ? Object.entries(Radio.towns).map(([k, v]) => ({ name: title(k), lat: v[0], lon: v[1] })) : [CLIENT.home];
/* names only, for the type-ahead. Where each one is comes from the live map search, never from a guess. */
const MORE = "Amagansett,Amityville,Babylon,Bay Shore,Bayport,Bellport,Blue Point,Bohemia,Brentwood,Bridgehampton,Brookhaven,Center Moriches,Centereach,Central Islip,Cold Spring Harbor,Commack,Copiague,Coram,Cutchogue,Deer Park,Dix Hills,East Hampton,East Islip,East Moriches,East Northport,East Patchogue,Eastport,Farmingville,Fire Island,Greenlawn,Greenport,Hauppauge,Holbrook,Holtsville,Huntington,Huntington Station,Islip,Kings Park,Lake Grove,Lake Ronkonkoma,Lindenhurst,Mastic,Mastic Beach,Mattituck,Medford,Melville,Middle Island,Miller Place,Montauk,Mount Sinai,Nesconset,Northport,Oakdale,Orient,Patchogue,Port Jefferson,Port Jefferson Station,Ronkonkoma,Sag Harbor,Sayville,Selden,Setauket,Shelter Island,Shirley,Smithtown,Southampton,Southold,St. James,Stony Brook,Water Mill,West Babylon,West Islip,Wyandanch,Yaphank,Freeport,Garden City,Glen Cove,Great Neck,Hempstead,Hicksville,Levittown,Long Beach,Massapequa,Mineola,Oyster Bay,Port Washington,Syosset,Valley Stream,Westbury".split(",");
const NAMES = [...new Set(KNOWN.map(t => t.name).concat(MORE))];
const okTown = t => t && typeof t.name === "string" && isFinite(t.lat) && isFinite(t.lon) && t.lat > 40.3 && t.lat < 41.5 && t.lon > -74.3 && t.lon < -71.6;
let towns = (store.get("towns", []) || []).filter(okTown).slice(0, 8); if (!towns.length) towns = [CLIENT.home];
let act = Math.min(store.get("act", 0) || 0, towns.length - 1);
const cur = () => towns[act] || towns[0];
async function geocode(name) {
  const k = name.trim().toLowerCase(), hit = KNOWN.find(t => t.name.toLowerCase() === k); if (hit) return hit;
  const saved = store.get("geo_" + k); if (okTown(saved)) return saved;
  const j = await J("https://nominatim.openstreetmap.org/search?q=" + encodeURIComponent(name.trim() + ", New York") + "&format=jsonv2&limit=3&countrycodes=us&viewbox=-74.06,41.32,-71.8,40.5&bounded=1", 864e5, 1);
  const f = (Array.isArray(j) ? j : []).find(x => /place|boundary/.test(x.category || "")) || (Array.isArray(j) ? j[0] : null);
  if (!f) return null; const t = { name: NAMES.find(n => n.toLowerCase() === k) || title(String(f.name || name).trim()), lat: +f.lat, lon: +f.lon };
  if (!okTown(t)) return null; store.set("geo_" + k, t); return t;
}
async function addTown(name) {
  name = String(name || "").trim(); if (name.length < 2) return;
  let t = null; try { t = await geocode(name); } catch (e) { toast("The map search did not answer. Try that town again in a moment."); return; }
  if (!t) { toast("Could not find \u201C" + name + "\u201D on Long Island."); return; }
  const i = towns.findIndex(x => x.name.toLowerCase() === t.name.toLowerCase());
  if (i >= 0) act = i; else { towns.push(t); if (towns.length > 8) towns.shift(); act = towns.length - 1; }
  saveTowns(); townsChanged(true);
}
function dropTown(i) { if (towns.length < 2) return; towns.splice(i, 1); if (act >= towns.length) act = towns.length - 1; else if (i < act) act--; saveTowns(); townsChanged(true); }
const saveTowns = () => { store.set("towns", towns); store.set("act", act); };
function drawChips() {
  const box = $("#chips"); if (!box) return; box.replaceChildren();
  towns.forEach((t, i) => { const b = el("button", "chip" + (i === act ? " on" : "")); b.type = "button"; b.append(document.createTextNode(t.name)); b.setAttribute("aria-pressed", i === act);
    if (towns.length > 1) { const x = el("span", "x"); x.innerHTML = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8"/></svg>'; x.setAttribute("role", "button"); x.setAttribute("aria-label", "Remove " + t.name); x.onclick = e => { e.stopPropagation(); dropTown(i); }; b.append(x); }
    b.onclick = () => { if (act !== i) { act = i; saveTowns(); townsChanged(false); } }; box.append(b); });
  KNOWN.filter(t => !towns.some(x => x.name === t.name)).slice(0, 4).forEach(t => { const b = el("button", "chip add", "+ " + t.name); b.type = "button"; b.onclick = () => addTown(t.name); box.append(b); });
}
function initFind() {
  const q = $("#q"), box = $("#sugg"), form = $("#find"); if (!q) return; let hi = 0, list = [];
  const close = () => { box.hidden = true; box.replaceChildren(); list = []; };
  const draw = () => { const v = q.value.split(",").pop().trim().toLowerCase(); if (!v) return close();
    list = NAMES.filter(n => n.toLowerCase().startsWith(v)).concat(NAMES.filter(n => !n.toLowerCase().startsWith(v) && n.toLowerCase().includes(v))).slice(0, 6); hi = 0;
    box.replaceChildren(); if (!list.length) { const b = el("button", "hi"); b.type = "button"; b.append(document.createTextNode("Search for \u201C" + q.value.split(",").pop().trim() + "\u201D"), el("small", null, "press Enter")); b.onclick = go; box.append(b); box.hidden = false; return; }
    list.forEach((n, i) => { const b = el("button", i ? "" : "hi"); b.type = "button"; b.append(document.createTextNode(n), el("small", null, towns.some(t => t.name === n) ? "showing" : "add")); b.onmousedown = e => { e.preventDefault(); pick(n); }; box.append(b); }); box.hidden = false; };
  const pick = async n => { const rest = q.value.split(",").slice(0, -1).map(s => s.trim()).filter(Boolean); q.value = ""; close(); for (const r of rest) await addTown(r); await addTown(n); };
  const go = async () => { const parts = q.value.split(",").map(s => s.trim()).filter(Boolean); if (!parts.length) return; if (list.length) parts[parts.length - 1] = list[hi] || parts[parts.length - 1]; q.value = ""; close(); for (const p of parts) await addTown(p); };
  q.addEventListener("input", draw); q.addEventListener("focus", draw); q.addEventListener("blur", () => setTimeout(close, 150));
  q.addEventListener("keydown", e => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { if (!list.length) return; e.preventDefault(); hi = (hi + (e.key === "ArrowDown" ? 1 : list.length - 1)) % list.length; $$("button", box).forEach((b, i) => b.classList.toggle("hi", i === hi)); } else if (e.key === "Escape") { close(); q.blur(); } });
  form.addEventListener("submit", e => { e.preventDefault(); go(); });
}

/* ---------- live weather: National Weather Service ---------- */
const STN = { KFOK: "Westhampton", KHWV: "Shirley", KISP: "Islip", KJPX: "East Hampton", KMTP: "Montauk", KFRG: "Farmingdale", KJFK: "JFK Airport", KLGA: "LaGuardia", KNYC: "Central Park", KBDR: "Bridgeport", KHVN: "New Haven", KGON: "Groton", KBID: "Block Island", KWST: "Westerly", KHPN: "White Plains", KEWR: "Newark", KTEB: "Teterboro", KMMK: "Meriden", KSNC: "Chester", KOXC: "Oxford", KDXR: "Danbury", KBLM: "Belmar", KMJX: "Toms River", KPVD: "Providence" };
const stnName = (id, raw) => STN[id] || String(raw || id).split(",")[0].replace(/^The /, "");
const W = { t: null, pt: null, daily: null, hourly: null, alerts: [], marine: [], obs: null, at: 0, err: null };
async function obsFor(url) {
  const st = await J(url + "?limit=6", 36e5);
  for (const f of (st.features || []).slice(0, 4)) {
    const id = f.properties.stationIdentifier;
    try { const j = await J(`https://api.weather.gov/stations/${id}/observations?limit=12`, 12e4, 1), list = (j.features || []).map(x => x.properties);
      const c = list.find(p => p.temperature && p.temperature.value != null && Date.now() - new Date(p.timestamp) < 2.5 * 36e5);
      if (c) return { id, name: stnName(id, f.properties.name), cur: c, list, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] }; } catch (e) {}
  }
  return null;
}
const MARINE = "https://api.weather.gov/alerts/active?zone=ANZ330,ANZ335,ANZ340,ANZ345,ANZ350,ANZ353,ANZ355";
let loadN = 0;
async function loadWeather() {
  const t = cur(), n = ++loadN, ll = t.lat.toFixed(4) + "," + t.lon.toFixed(4); let out = { t, pt: null, daily: null, hourly: null, alerts: [], marine: [], obs: null, at: Date.now(), err: null };
  try {
    const pt = (await J("https://api.weather.gov/points/" + ll, 36e5)).properties; out.pt = pt;
    const r = await Promise.allSettled([J(pt.forecast, 3e5), J(pt.forecastHourly, 3e5), J("https://api.weather.gov/alerts/active?point=" + ll, 12e4), obsFor(pt.observationStations), J(MARINE, 12e4)]);
    const v = i => r[i].status === "fulfilled" ? r[i].value : null;
    out.daily = v(0) && v(0).properties.periods; out.hourly = v(1) && v(1).properties.periods.filter(p => new Date(p.endTime) > Date.now());
    out.alerts = (v(2) && v(2).features) || []; out.obs = v(3); out.marine = (v(4) && v(4).features) || [];
    if (!out.daily && !out.hourly && !out.obs) throw new Error("nothing came back");
  } catch (e) { out.err = String(e.message || e); }
  if (n !== loadN) return; Object.assign(W, out); drawWeather();
}
function feelsLike(tF, mph, rh) {
  if (tF <= 50 && mph >= 3) return 35.74 + 0.6215 * tF - 35.75 * Math.pow(mph, .16) + 0.4275 * tF * Math.pow(mph, .16);
  if (tF >= 80 && rh != null) { const T = tF, R = rh; return -42.379 + 2.04901523 * T + 10.14333127 * R - .22475541 * T * R - .00683783 * T * T - .05481717 * R * R + .00122874 * T * T * R + .00085282 * T * R * R - .00000199 * T * T * R * R; }
  return tF;
}
const pop = p => (p && p.probabilityOfPrecipitation && p.probabilityOfPrecipitation.value) || 0;
function rainStory(H, D) {
  const word = p => { const k = kindOf(p.shortForecast); return k === "mix" || k === "snow" || k === "storm" || k === "rain" ? k : null; };
  const a0 = H.findIndex(p => pop(p) >= 25 && word(p));
  if (a0 < 0) { const nx = (D || []).find(p => pop(p) >= 30 && new Date(p.startTime) > new Date(H[H.length - 1].startTime)); return { h: "Dry for the next 24 hours", s: nx ? `Next chance: ${nx.name}, ${pop(nx)}%.` : "No rain or snow in the 7 day forecast." }; }
  let z = a0; while (z + 1 < H.length && pop(H[z + 1]) >= 25 && word(H[z + 1])) z++;
  let pk = a0; for (let i = a0; i <= z; i++) if (pop(H[i]) > pop(H[pk])) pk = i;
  const mx = pop(H[pk]); let a = pk, b = pk; while (a > a0 && pop(H[a - 1]) >= mx - 5) a--; while (b < z && pop(H[b + 1]) >= mx - 5) b++;
  const ks = new Set(); for (let i = a; i <= b; i++) ks.add(word(H[i]));
  const what = ks.has("storm") ? "Thunderstorms" : ks.has("mix") || (ks.has("snow") && ks.has("rain")) ? "Rain and snow" : ks.has("snow") ? "Snow" : "Rain";
  const from = new Date(H[a].startTime), to = new Date(H[b].endTime), first = new Date(H[a0].startTime), over = new Date(H[z].endTime);
  const span = a0 === 0 && a === 0 ? "now" : a === b ? "around " + tH(from) : tH(from) + " to " + tH(to);
  const h = a0 === 0 && a === 0 ? `${what} now, until about ${tH(to)}` : `${what} ${mx >= 55 ? "likely" : "possible"} ${span}`;
  const bits = []; if (a0 > 0 && a0 < a) bits.push("First chance around " + tH(first)); bits.push("Peak chance " + mx + "%"); bits.push(z < H.length - 1 ? "Over by " + tH(over) : "Still going a day from now");
  return { h, s: bits.join(". ") + "." };
}
const ALERTC = { "Small Craft Advisory": "#d8bfd8", "Gale Warning": "#dda0dd", "Storm Warning": "#9400d3", "Winter Storm Warning": "#ff69b4", "Winter Storm Watch": "#4682b4", "Winter Weather Advisory": "#7b68ee", "Blizzard Warning": "#ff4500", "Ice Storm Warning": "#8b008b", "Tornado Warning": "#ff0000", "Tornado Watch": "#ffff00", "Severe Thunderstorm Warning": "#ffa500", "Severe Thunderstorm Watch": "#db7093", "Flash Flood Warning": "#8b0000", "Flood Warning": "#00ff00", "Flood Watch": "#2e8b57", "Flood Advisory": "#00ff7f", "Coastal Flood Warning": "#228b22", "Coastal Flood Watch": "#66cdaa", "Coastal Flood Advisory": "#7cfc00", "Coastal Flood Statement": "#6b8e23", "High Wind Warning": "#daa520", "High Wind Watch": "#b8860b", "Wind Advisory": "#d2b48c", "Dense Fog Advisory": "#708090", "Rip Current Statement": "#40e0d0", "High Surf Advisory": "#ba55d3", "Heat Advisory": "#ff7f50", "Excessive Heat Warning": "#c71585", "Freeze Warning": "#483d8b", "Frost Advisory": "#6495ed", "Wind Chill Advisory": "#afeeee", "Cold Weather Advisory": "#afeeee", "Special Weather Statement": "#ffe4b5", "Hurricane Warning": "#dc143c", "Hurricane Watch": "#ff00ff", "Tropical Storm Warning": "#b22222", "Tropical Storm Watch": "#f08080", "Air Quality Alert": "#808080", "Red Flag Warning": "#ff1493" };
function drawAlerts() {
  const box = $("#alerts"); if (!box) return; box.replaceChildren(); const seen = new Set(), t = cur();
  const add = (f, sea) => { const p = f.properties || {}; if (!p.event || seen.has(p.event)) return; seen.add(p.event); const end = p.ends || p.expires, on = p.onset || p.effective, later = on && new Date(on) - Date.now() > 6e5;
    const a = el("a", "alert"); a.href = "https://forecast.weather.gov/MapClick.php?lat=" + t.lat.toFixed(4) + "&lon=" + t.lon.toFixed(4); a.target = "_blank"; a.rel = "noopener";
    const i = el("i"); a.style.setProperty("--c", ALERTC[p.event] || (/Warning/.test(p.event) ? "#ff4b4e" : "#ffd95a")); const s = el("span"); s.append(document.createTextNode(p.event), el("small", null, (sea ? "On the water" : "For " + t.name) + (later ? ", from " + tDow(new Date(on)) + " " + tH(new Date(on)) : "") + (end ? (later ? " to " : ", until ") + tDow(new Date(end)) + " " + tH(new Date(end)) : "")));
    a.title = p.headline || p.event; a.append(i, s); box.append(a); };
  W.alerts.forEach(f => add(f, false)); W.marine.forEach(f => add(f, true));
  if (!seen.size && (W.daily || W.hourly)) { const d = el("div", "alert quiet"); d.append(el("i"), document.createTextNode("No active alerts for " + t.name)); box.append(d); }
}
function drawWeather() {
  const t = W.t || cur(), o = W.obs && W.obs.cur, H = W.hourly || [], D = W.daily || [], h0 = H[0], now = new Date();
  $$("[data-town]").forEach(e => e.textContent = t.name); setT("town", t.name);
  const s = sun(t.lat, t.lon, now), isDay = s ? now >= s.rise && now <= s.set : (h0 ? h0.isDaytime : true);
  const dot = $("#dot");
  if (W.err && !o && !h0) { setT("stamp", "The National Weather Service did not answer. Trying again."); if (dot) dot.className = "dot bad"; setH("temp", "&nbsp;"); document.body.classList.add("ready"); return; }
  const tf = o ? c2f(o.temperature.value) : h0 ? h0.temperature : null;
  setH("temp", tf == null ? "&nbsp;" : Math.round(tf) + "<sup>\u00B0</sup>");
  const txt = (o && o.textDescription) || (h0 && h0.shortForecast) || ""; setT("cond", txt || "\u00A0"); setH("ico", icon(kindOf(txt), isDay));
  const mph = o && o.windSpeed && o.windSpeed.value != null ? o.windSpeed.value * 0.621371 : h0 ? parseFloat(h0.windSpeed) || 0 : null;
  const rh = o && o.relativeHumidity && o.relativeHumidity.value != null ? o.relativeHumidity.value : h0 && h0.relativeHumidity ? h0.relativeHumidity.value : null;
  if (tf != null) { const wc = o && o.windChill && o.windChill.value != null ? c2f(o.windChill.value) : o && o.heatIndex && o.heatIndex.value != null ? c2f(o.heatIndex.value) : feelsLike(tf, mph || 0, rh); setT("feels", "Feels like " + Math.round(wc) + "\u00B0"); }
  if (D.length) setT("hilo", D[0].isDaytime ? `High ${D[0].temperature}\u00B0 \u00B7 Low ${D[1] ? D[1].temperature + "\u00B0" : ""}` : `Low ${D[0].temperature}\u00B0 tonight \u00B7 High ${D[1] ? D[1].temperature + "\u00B0 " + tDow(new Date(D[1].startTime)) : ""}`);
  if (o) { const away = miles(t.lat, t.lon, W.obs.lat, W.obs.lon), when = new Date(o.timestamp), fresh = Date.now() - when < 25 * 6e4, at = W.obs.name + (away >= 1.5 ? ", " + Math.round(away) + " mi" : "");
    /* the Weather Service publishes airport readings with a delay: only call it Live when it is under 25 minutes old */
    setT("stamp", fresh ? `Live ${tHM(when)} \u00B7 read at ${at}` : `Newest reading ${tHM(when)} \u00B7 ${at}`); const st = $("#stamp"); if (st) st.title = "The newest reading the National Weather Service has published for this spot."; if (dot) dot.className = "dot ok"; }
  else { setT("stamp", "No airport reading right now. Showing the NWS forecast for this hour."); if (dot) dot.className = "dot bad"; }
  /* the six numbers */
  const dir = o && o.windDirection && o.windDirection.value != null ? compass(o.windDirection.value) : h0 ? h0.windDirection : "";
  const gust = o && o.windGust && o.windGust.value != null ? Math.round(o.windGust.value * 0.621371) : null;
  setH("sWind", mph == null ? "\u2014" : mph < 1 ? "Calm" : `${esc(dir)} ${Math.round(mph)}<small>mph${gust ? ", gusts " + gust : ""}</small>`);
  setH("sHum", rh == null ? "\u2014" : Math.round(rh) + "<small>%</small>");
  const dew = o && o.dewpoint && o.dewpoint.value != null ? c2f(o.dewpoint.value) : h0 && h0.dewpoint ? c2f(h0.dewpoint.value) : null; setH("sDew", dew == null ? "\u2014" : Math.round(dew) + "\u00B0");
  const vis = o && o.visibility && o.visibility.value != null ? o.visibility.value / 1609.344 : null; setH("sVis", vis == null ? "\u2014" : (vis >= 9.95 ? "10" : vis.toFixed(vis < 3 ? 1 : 0)) + "<small>mi</small>");
  const pa = o && o.barometricPressure && o.barometricPressure.value; let arrow = "";
  if (pa && W.obs.list) { const then = W.obs.list.filter(p => p.barometricPressure && p.barometricPressure.value && new Date(o.timestamp) - new Date(p.timestamp) >= 2.2 * 36e5)[0]; if (then) { const d = pa - then.barometricPressure.value; arrow = d > 100 ? " \u2191" : d < -100 ? " \u2193" : " \u2192"; } }
  const bar = setH("sBar", pa ? (pa / 3386.389).toFixed(2) + "<small>in" + arrow + "</small>" : "\u2014"); if (bar && arrow) bar.title = arrow.includes("\u2191") ? "Rising over the last 3 hours" : arrow.includes("\u2193") ? "Falling over the last 3 hours" : "Steady over the last 3 hours";
  if (s) { const up = now < s.rise || now > s.set; setT("sSunK", up ? "Sunrise" : "Sunset"); let ev = up ? s.rise : s.set; if (now > s.set) { const tm = sun(t.lat, t.lon, new Date(now.getTime() + 864e5)); if (tm) ev = tm.rise; } setT("sSun", tHM(ev)); }
  drawAlerts();
  /* when does it start */
  const H24 = H.slice(0, 24);
  if (H24.length) { const r = rainStory(H24, D); setT("rainH", r.h); setT("rainS", r.s);
    const bars = $("#bars"); if (bars) { bars.replaceChildren(); H24.forEach(p => { const v = pop(p), i = el("i", v >= 55 ? "w2" : v >= 25 ? "w1" : ""); i.style.height = Math.max(6, v) + "%"; bars.append(i); }); }
    const ax = $("#axis"); if (ax) { ax.replaceChildren(); [0, 6, 12, 18, 23].forEach((k, j) => { const p = H24[Math.min(k, H24.length - 1)]; ax.append(el("span", null, j === 0 ? "Now" : tH(new Date(j === 4 ? p.endTime : p.startTime)))); }); } }
  /* next 24 hours */
  const hb = $("#hours"); if (hb) { hb.replaceChildren(); H24.forEach((p, i) => { const d = el("div", "hr" + (i ? "" : " nowh")), ic = el("div", "ico"), v = pop(p); ic.innerHTML = icon(kindOf(p.shortForecast), p.isDaytime); d.title = p.shortForecast + (p.windSpeed ? ", wind " + p.windDirection + " " + p.windSpeed : "");
      const pb = el("i", "pb"), pu = el("u"); pu.style.width = v + "%"; pb.append(pu);
      d.append(el("time", null, i ? tH(new Date(p.startTime)) : "Now"), ic, el("b", null, (i || tf == null ? p.temperature : Math.round(tf)) + "\u00B0"), pb, el("small", v >= 25 ? "wet" : "", v >= 15 ? v + "%" : "")); hb.append(d); }); }
  /* the week */
  const wb = $("#week"); if (wb && D.length) { wb.replaceChildren(); const days = []; let i = 0;
    if (!D[0].isDaytime) { days.push({ n: "Tonight", hi: null, lo: D[0].temperature, p: D[0], day: false }); i = 1; }
    for (; i < D.length; i += 2) days.push({ n: i === 0 ? "Today" : tDow(new Date(D[i].startTime)), hi: D[i].temperature, lo: D[i + 1] ? D[i + 1].temperature : null, p: D[i], day: true });
    const all = days.flatMap(d => [d.hi, d.lo]).filter(v => v != null), mn = Math.min(...all), mxx = Math.max(...all), sp = Math.max(1, mxx - mn);
    days.slice(0, 8).forEach(d => { const c = el("div", "day"), ic = el("div", "ico"), hl = el("div", "hl"), rg = el("div", "rg"), u = el("u"), v = pop(d.p); ic.innerHTML = icon(kindOf(d.p.shortForecast), d.day); c.title = d.p.detailedForecast || d.p.shortForecast;
      if (d.hi != null) hl.append(el("b", null, d.hi + "\u00B0")); if (d.lo != null) hl.append(el(d.hi == null ? "b" : "i", null, d.lo + "\u00B0"));
      const lo = d.lo == null ? d.hi : d.lo, hi = d.hi == null ? d.lo : d.hi; u.style.left = ((lo - mn) / sp * 100) + "%"; u.style.right = Math.min(94, (mxx - hi) / sp * 100) + "%"; u.style.minWidth = "6px"; u.style.background = `linear-gradient(90deg,${tcol(lo)},${tcol(hi)})`; rg.append(u);
      c.append(el("div", "dn", d.n), ic, hl, rg, el("div", "sf", sentence(d.p.shortForecast)), el("div", "pp" + (v >= 30 ? " wet" : ""), v >= 15 ? v + "%" : "\u00A0")); wb.append(c); }); }
  const up = W.pt && D.length ? "National Weather Service" : ""; setT("fcStamp", up ? "National Weather Service \u00B7 " + tHM(new Date(W.at)) : "\u00A0"); const fs = $("#fcStamp"); if (fs && up) fs.title = "Forecast from the National Weather Service, checked " + tHM(new Date(W.at));
  document.body.classList.add("ready");
  drawPins(); declutter();
}

/* ---------- live road cameras: New York State's own 511 feed ---------- */
const RC = { list: [], by: {}, at: 0, bad: false };
const safeUrl = u => { try { const x = new URL(String(u)); return x.protocol === "https:" && !x.username && x.hostname !== location.hostname ? x.href : ""; } catch (e) { return ""; } };
const minuteStamp = u => u + (u.includes("?") ? "&" : "?") + "t=" + Math.floor(Date.now() / 6e4);
async function loadCams() {
  try { const j = await J("https://api-511x-nysdot.carsprogram.org/cameras/map-features", 6e5, 2);
    const list = (Array.isArray(j.features) ? j.features : []).map(f => { const g = f && f.geometry && f.geometry.coordinates, p = (f && f.properties) || {}, v = (Array.isArray(p.views) ? p.views : []).find(x => x && x.url && !x.broken);
      if (!Array.isArray(g) || !v || p.public === false || !(g[1] > 40.5 && g[1] < 41.3 && g[0] > -73.79 && g[0] < -71.8)) return null;   /* Nassau and Suffolk */ const u = safeUrl(v.url); if (!u) return null;
      return { id: String(p.id), lat: g[1], lon: g[0], n: String(p.name || "Road camera").slice(0, 140), o: String(p.cameraOwner || "").slice(0, 60), rt: String(p.route || "").slice(0, 40), u, still: /STILL|IMAGE/i.test(v.type || "") || /\.(jpe?g|png)(\?|$)/i.test(u), p: safeUrl(v.videoPreviewUrl || "") }; }).filter(Boolean);
    RC.list = list; RC.by = Object.create(null); list.forEach(c => { RC.by[c.id] = c; }); RC.at = Date.now(); RC.bad = !list.length;
  } catch (e) { RC.bad = true; }
  drawCams(); mapCams();
}
function nearCams(n) { const seen = new Set(), out = []; RC.list.map(c => ({ c, d: Math.min(...towns.map(t => miles(t.lat, t.lon, c.lat, c.lon))), a: miles(cur().lat, cur().lon, c.lat, c.lon) })).filter(x => x.d <= 30 && (x.c.p || x.c.still)).sort((a, b) => a.a - b.a).forEach(x => { if (out.length < n && !seen.has(x.c.n) && !out.some(o => miles(o.c.lat, o.c.lon, x.c.lat, x.c.lon) < 0.35)) { seen.add(x.c.n); out.push(x); } }); return out; }
function drawCams() {
  const box = $("#cams"); if (!box) return; const n = +box.dataset.n || 2; box.replaceChildren();
  if (!RC.list.length) { box.append(el("p", "note", RC.bad ? "The state road cameras did not answer just now. Trying again on its own." : "Loading the live road cameras")); return; }
  const l = nearCams(n); if (!l.length) { box.append(el("p", "note", "No state road cameras within 30 miles of " + cur().name + ".")); return; }
  l.forEach(x => { const c = x.c, b = el("button", "cam"), pic = el("span", "pic"), im = el("img"), pl = el("span", "pl"); b.type = "button"; im.alt = ""; im.decoding = "async"; im.referrerPolicy = "no-referrer"; im.onerror = () => { im.remove(); };
    im.src = minuteStamp(c.p || c.u); pl.innerHTML = '<svg viewBox="0 0 12 12" fill="#fff"><path d="M2.5 1.2v9.6L10.5 6z"/></svg>'; pic.append(im, pl);
    b.append(pic, el("b", null, c.n), el("small", null, (x.a < 0.15 ? "Right in " : x.a.toFixed(1) + " mi from ") + cur().name)); b.setAttribute("aria-label", "Watch live: " + c.n); b.onclick = () => openCam(c.id); box.append(b); });
  if (map && map.getSource("camnear")) map.getSource("camnear").setData(fc(l.map(x => ({ type: "Feature", geometry: { type: "Point", coordinates: [x.c.lon, x.c.lat] }, properties: { id: x.c.id, n: x.c.n } }))));
}
let vid = null, hls = null, stillT = 0;
function stopCam() { clearInterval(stillT); try { if (hls) { hls.destroy(); hls = null; } if (vid) { vid.pause(); vid.removeAttribute("src"); vid.load(); } } catch (e) {} vid = null; }
function closeCam() { const m = $("#cam"); if (!m || m.hidden) return; stopCam(); m.hidden = true; document.documentElement.style.overflow = ""; }
function needHls() { return new Promise((ok, no) => { if (window.Hls) return ok(); const s = document.createElement("script"); s.src = "/li-weather/vendor/hls.min.js"; s.onload = ok; s.onerror = no; document.head.append(s); }); }
function openCam(id) {
  const c = RC.by[id], m = $("#cam"); if (!c || !m) return; stopCam(); m.hidden = false; document.documentElement.style.overflow = "hidden";
  const t = cur(), d = miles(t.lat, t.lon, c.lat, c.lon), view = $("#camV"); setT("camT", c.n); view.replaceChildren();
  const badge = el("span", "badge"); badge.append(el("i"), document.createTextNode("LIVE")); const msg = el("div", "msg");
  const showStill = why => { stopCam(); view.replaceChildren(); const src = c.p || (c.still ? c.u : ""); if (!src) { msg.textContent = "This camera is not sending a picture right now."; view.append(msg); return; }
    const im = el("img"); im.alt = "Newest picture from " + c.n; im.referrerPolicy = "no-referrer"; const tick = () => { im.src = src + (src.includes("?") ? "&" : "?") + "t=" + Date.now(); }; tick(); stillT = setInterval(tick, 12000);
    msg.textContent = why || "Newest picture, refreshed every 12 seconds."; view.append(im, badge, msg); };
  if (c.still) showStill();
  else { const v = el("video"); v.muted = true; v.autoplay = true; v.playsInline = true; v.controls = true; if (c.p) v.poster = minuteStamp(c.p); vid = v; view.append(v, badge);
    const fail = () => showStill("Live video did not start. Showing the newest picture instead.");
    const viaHls = () => needHls().then(() => { if (vid !== v) return; if (!window.Hls || !Hls.isSupported()) return fail(); v.removeAttribute("src"); hls = new Hls({ liveDurationInfinity: true }); hls.on(Hls.Events.ERROR, (e, x) => { if (x && x.fatal) fail(); }); hls.loadSource(c.u); hls.attachMedia(v); v.play().catch(() => {}); }, fail);
    if (v.canPlayType("application/vnd.apple.mpegurl")) { let moved = false; v.addEventListener("timeupdate", () => { moved = true; }, { once: true }); v.addEventListener("error", () => { if (vid === v && !moved) viaHls(); }, { once: true }); setTimeout(() => { if (vid === v && !moved && !hls) viaHls(); }, 7000); v.src = c.u; v.play().catch(() => {}); }
    else viaHls(); }
  /* where it is: the aerial picture around the camera */
  const wbox = $("#camW"); wbox.replaceChildren();
  { const cv = el("canvas"), dpr = Math.min(2, window.devicePixelRatio || 1), bw = Math.max(240, wbox.clientWidth || 330), bh = Math.max(150, wbox.clientHeight || 206), z = 16, n = 2 ** z, ts = 128 * dpr;
    cv.width = Math.round(bw * dpr); cv.height = Math.round(bh * dpr); const g = cv.getContext("2d"), xt = (c.lon + 180) / 360 * n, yt = (1 - Math.asinh(Math.tan(c.lat * Math.PI / 180)) / Math.PI) / 2 * n, hx = cv.width / 2 / ts, hy = cv.height / 2 / ts;
    for (let ty = Math.floor(yt - hy); ty <= Math.floor(yt + hy); ty++) for (let tx = Math.floor(xt - hx); tx <= Math.floor(xt + hx); tx++) { const im = new Image(); im.referrerPolicy = "no-referrer";
      im.onload = () => { const x0 = Math.round(cv.width / 2 + (tx - xt) * ts), y0 = Math.round(cv.height / 2 + (ty - yt) * ts), x1 = Math.round(cv.width / 2 + (tx + 1 - xt) * ts), y1 = Math.round(cv.height / 2 + (ty + 1 - yt) * ts); g.drawImage(im, x0, y0, x1 - x0, y1 - y0); };
      im.src = `https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/${z}/${ty}/${tx}`; }
    wbox.append(cv, el("div", "pin"), el("small", null, "Aerial picture: USGS")); }
  const dl = $("#camD"); dl.replaceChildren(); const row = (k, v) => { if (v) { const d = el("div"); d.append(el("dt", null, k), el("dd", null, v)); dl.append(d); } };
  row("Road", c.rt); row("How far", d < 0.15 ? "Right in " + t.name : d.toFixed(1) + " miles from " + t.name); row("Run by", /NYSDOT/i.test(c.o) ? "New York State DOT" : c.o);
  if (typeof Radio !== "undefined") { const near = KNOWN.map(k => ({ k, d: miles(k.lat, k.lon, c.lat, c.lon) })).sort((a, b) => a.d - b.d)[0]; if (near && near.d < 5) { const g = Radio.towns[near.k.name.toLowerCase()]; const zn = (Radio.zoneOf[g[2][0]] || {}).n; row("Radio here", zn + " (" + near.k.name + ")");
      if (haveRadio && dl.lastElementChild) { const b = el("button", "lis", "Listen"); b.type = "button"; b.onclick = () => { Radio.setPlaces([near.k.name]); if (!Radio.running) Radio.start(); toast("Listening to " + zn + " around " + near.k.name + " only."); }; dl.lastElementChild.querySelector("dd").append(b); } } }
}

/* ---------- the live scanner (Area Watch's radio, shown to Matt only for now) ---------- */
function radioPlaces() { return towns.map(t => t.name).filter(n => Radio.known(n)); }
function initRadio() {
  const b = $("#listen"); if (!b) return; if (!haveRadio) { b.hidden = true; return; }
  const idle = () => { const k = radioPlaces(); setT("lsT", "Listen live"); setT("lsS", k.length ? (k.length === 1 ? "Police, fire and ambulance near " + k[0] : "Police, fire and ambulance for your " + k.length + " towns") : "No radio channels for " + cur().name + " yet"); b.classList.remove("on"); b.setAttribute("aria-pressed", "false"); };
  Radio.on(st => { const on = st.run; b.classList.toggle("on", !!on); b.setAttribute("aria-pressed", on ? "true" : "false"); if (!on) return idle();
    if (st.s === "connecting") { setT("lsT", "Tuning in"); setT("lsS", "Connecting to the radio"); }
    else if (st.s === "waiting") { setT("lsT", "Listening live"); setT("lsS", st.channels + " channels on. Quiet right now. Tap to stop."); }
    else if (st.s === "call") { setT("lsT", st.kind + ": " + st.title); setT("lsS", "On the air " + tHM(st.at) + ". Tap to stop."); }
    else if (st.s === "none") { setT("lsT", "No radio here yet"); setT("lsS", "This town is not on the radio list. Tap to stop."); }
    else if (st.s === "blocked") { setT("lsT", "Tap once more"); setT("lsS", "Your browser needs a tap to allow sound"); }
    else if (st.s === "lost") { setT("lsT", "Reconnecting"); setT("lsS", "The radio dropped. Trying again."); }
    else if (st.s === "full") { setT("lsT", "Radio is full"); setT("lsS", "Too many listeners right now. Try again soon."); } });
  b.onclick = () => { if (Radio.running) Radio.stop(); else { if (!radioPlaces().length) return toast("No radio channels for " + cur().name + " yet. Try Riverhead, Rocky Point or Hampton Bays."); Radio.setPlaces(radioPlaces()); Radio.start(); } };
  idle(); initRadio.idle = idle;
}

/* ---------- the map: real aerial land, clean water, live layers. No flying camera. It appears in one fade. ---------- */
let map = null, mapOK = false, userMoved = false;
const OCEAN = "#2a8c9b", LI = [[-73.74, 40.56], [-71.86, 41.16]];
/* the sea is colored by its real depth (open elevation data built from NOAA and USGS surveys): bright in the bays, deeper offshore. Land (above 0) stays clear. */
const DEPTH = ["interpolate", ["linear"], ["elevation"], -4000, "#0e566c", -300, "#116079", -80, "#146b84", -40, "#187890", -18, "#1f8a9c", -7, "#37a6ab", -2.5, "#5cc0b8", -0.6, "rgba(120,214,200,0.92)", 0, "rgba(120,214,200,0)", 9000, "rgba(0,0,0,0)"];
const styleSpec = () => ({ version: 8, glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: { omt: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
    /* one evenly toned satellite picture for the whole-island view (Sentinel-2 cloudless 2016, EOX, CC BY 4.0); the sharper USGS aerials take over when you zoom in */
    sat: { type: "raster", tiles: ["https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg"], tileSize: 256, maxzoom: 13 },
    air: { type: "raster", tiles: ["https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}"], tileSize: 256, maxzoom: 16 },
    /* depth tiles stop at zoom 8 on purpose: the engine then smooths them when you zoom in, so the sea never turns into squares */
    dem: { type: "raster-dem", tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"], encoding: "terrarium", tileSize: 256, maxzoom: 8 } },
  layers: [
    { id: "land", type: "background", paint: { "background-color": "#31503f" } },
    { id: "sat", type: "raster", source: "sat", maxzoom: 12.6, paint: { "raster-saturation": 0.7, "raster-contrast": -0.3, "raster-brightness-min": 0.02, "raster-brightness-max": 1, "raster-fade-duration": 260 } },
    { id: "air", type: "raster", source: "air", minzoom: 9.5, paint: { "raster-saturation": 0.42, "raster-contrast": 0.2, "raster-brightness-min": 0.1, "raster-brightness-max": 1, "raster-fade-duration": 260, "raster-opacity": ["interpolate", ["linear"], ["zoom"], 9.5, 0, 10.2, 1] } },
    { id: "water", type: "fill", source: "omt", "source-layer": "water", paint: { "fill-color": OCEAN } },
    { id: "depth", type: "color-relief", source: "dem", paint: { "color-relief-color": DEPTH, "color-relief-opacity": ["interpolate", ["linear"], ["zoom"], 8.9, 1, 9.8, 0.5, 10.6, 0.12, 11.4, 0] } },
    { id: "roads", type: "line", source: "omt", "source-layer": "transportation", filter: ["any", ["match", ["get", "class"], ["motorway", "trunk"], true, false], ["all", [">=", ["zoom"], 10.6], ["==", ["get", "class"], "primary"]], ["all", [">=", ["zoom"], 12.5], ["match", ["get", "class"], ["secondary", "tertiary"], true, false]]], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "rgba(255,255,255,.34)", "line-width": ["interpolate", ["linear"], ["zoom"], 7, 0.25, 10, 0.8, 13, 2, 16, 5] } },
    { id: "wname", type: "symbol", source: "omt", "source-layer": "water_name", layout: { "text-field": ["coalesce", ["get", "name_en"], ["get", "name"]], "text-font": ["Noto Sans Italic"], "text-size": ["interpolate", ["linear"], ["zoom"], 7, 11, 12, 15], "text-letter-spacing": 0.14, "text-max-width": 7 }, paint: { "text-color": "rgba(240,252,252,.86)", "text-halo-color": "rgba(5,44,56,.6)", "text-halo-width": 1 } },
    { id: "place", type: "symbol", source: "omt", "source-layer": "place", filter: ["all", ["within", { type: "Polygon", coordinates: [[[-74.35, 40.45], [-71.6, 40.45], [-71.6, 41.44], [-74.35, 41.44], [-74.35, 40.45]]] }], ["any", ["==", ["get", "class"], "city"], ["all", [">=", ["zoom"], 9.5], ["==", ["get", "class"], "town"]], ["all", [">=", ["zoom"], 10.8], ["==", ["get", "class"], "village"]], ["all", [">=", ["zoom"], 12], ["match", ["get", "class"], ["hamlet", "suburb"], true, false]]]], layout: { "text-field": ["coalesce", ["get", "name_en"], ["get", "name"]], "text-font": ["Noto Sans Bold"], "text-size": ["interpolate", ["linear"], ["zoom"], 7, 10.5, 11, 13.5, 14, 17], "text-transform": "uppercase", "text-letter-spacing": 0.07, "text-max-width": 8, "text-padding": 14, "symbol-sort-key": ["get", "rank"] }, paint: { "text-color": "rgba(255,255,255,.93)", "text-halo-color": "rgba(3,18,27,.8)", "text-halo-width": 1.4 } }
  ] });
function pads() {
  const vw = innerWidth, vh = innerHeight, box = $("#map").getBoundingClientRect(); let p;
  if (appRadar()) { const f = $(".phone").getBoundingClientRect(), a = $(".rlayers"), b = $(".rfoot"), ar = a && a.getBoundingClientRect(), br = b && b.getBoundingClientRect();
    return { top: Math.max(40, Math.round(ar && ar.height ? ar.bottom : f.top + 240) + 14), left: Math.max(8, Math.round(f.left) + 12), right: Math.max(8, Math.round(vw - f.right) + 12), bottom: Math.max(40, Math.round(vh - (br && br.height ? br.top : f.bottom - 160)) + 18) }; }
  if (PAGE === "app") { const f = $(".phone").getBoundingClientRect(), tb = $(".top").getBoundingClientRect(), w = $(".mapwin"), wh = w ? w.offsetHeight : 322; return { top: Math.max(40, Math.round(tb.bottom) - 4), left: Math.round(f.left) + 18, right: Math.round(vw - f.right) + 18, bottom: Math.max(40, Math.round(vh - (f.top + wh)) + 48) }; }
  else if (document.body.classList.contains("explore")) p = { top: 130, left: 44, right: 44, bottom: 110 };
  else if (vw < 900) p = { top: 124, left: 12, right: 12, bottom: Math.round(vh * (document.body.classList.contains("reading") ? 0.7 : 0.56)) };
  else if (document.body.classList.contains("news")) { const n = $(".newsp").getBoundingClientRect(); p = { top: 112, left: Math.max(20, Math.round(n.right) + 14), right: 26, bottom: 84 }; }   /* News: the island sits in the open map beside the stories */
  else { const c = $(".col").getBoundingClientRect(), d = $(".deck").getBoundingClientRect(); p = { top: 112, left: Math.max(20, Math.round(c.right) - 34), right: 26, bottom: Math.max(40, Math.round(vh - d.top) + 26) }; }
  if (p.left + p.right > box.width - 140) { p.left = 20; p.right = 20; } if (p.top + p.bottom > box.height - 110) { p.top = 70; p.bottom = 40; } return p;
}
const view = () => { if (PAGE !== "app" || appRadar()) return LI; const t = cur(); return [[t.lon - 0.6, t.lat - 0.2], [t.lon + 0.6, t.lat + 0.2]]; };
function fit(ms) { if (!map) return; try { map.fitBounds(view(), { padding: pads(), duration: ms || 0, maxZoom: 10.8 }); } catch (e) {} }
const HANDS = ["scrollZoom", "boxZoom", "dragPan", "keyboard", "doubleClickZoom", "touchZoomRotate"];
function hands(on) { if (!map) return; HANDS.forEach(h => { try { map[h][on ? "enable" : "disable"](); } catch (e) {} }); if (on) { try { map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation(); } catch (e) {} } }
function initMap() {
  const box = $("#map"); if (!box || !window.maplibregl) return;
  try { map = new maplibregl.Map({ container: box, style: styleSpec(), interactive: true, bounds: view(), fitBoundsOptions: { padding: pads(), maxZoom: 10.8 }, minZoom: 6.6, maxZoom: 16.4, maxBounds: [[-78.5, 37.8], [-67.5, 44.4]], attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, cooperativeGestures: PAGE === "site", fadeDuration: 180 }); }
  catch (e) { map = null; return; }
  map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation();
  if (PAGE === "app" && !appRadar()) hands(false);        /* the app's home screen map is a picture; its Radar screen map can be moved */
  const show = () => { if (mapOK) return; mapOK = true; box.classList.add("on"); };
  map.once("idle", show); setTimeout(show, 6500);
  map.on("load", () => { if (PAGE === "app" && !appRadar()) map.setLayoutProperty("place", "visibility", "none"); addLiveLayers(); loadRadar(); loadTemps(); mapCams(); drawPins(); });
  map.on("dragstart", () => { userMoved = true; }); map.on("zoomstart", e => { if (e.originalEvent) userMoved = true; });
  map.on("move", () => { cancelAnimationFrame(declutter.raf); declutter.raf = requestAnimationFrame(declutter); });
  let rz = 0; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (!userMoved) fit(0); declutter(); }, 200); });
  const zi = $("#zin"), zo = $("#zout"); if (zi) zi.onclick = () => { userMoved = true; map.zoomIn(); }; if (zo) zo.onclick = () => { userMoved = true; map.zoomOut(); };
}
const fc = f => ({ type: "FeatureCollection", features: f });
const ringPoly = (lat, lon, km) => { const a = 1 / 110.574, b = 1 / (111.32 * Math.cos(lat * Math.PI / 180)), o = []; for (let i = 0; i <= 48; i++) { const t = i / 48 * 2 * Math.PI; o.push([lon + Math.cos(t) * km * b, lat + Math.sin(t) * km * a]); } return o; };
const ZONE = { riverhead: "#ffd95a", pct7: "#7fd4ff", shamp: "#ff9ec4" };
/* the app's home screen has no layer buttons: its small map always shows radar and temperatures only, whatever was picked on the website */
const LAY_HOME = { radar: true, temps: true, cams: false, areas: false, readers: false, sat: false, alerts: false, reports: false };
const LAY = PAGE === "app" ? Object.assign({}, LAY_HOME) : (store.get("lay3", null) || { radar: true, temps: true, cams: true, areas: false, readers: false });
/* added with the Radar piece (Jan 2 2027): the live satellite picture, warning areas and storm reports. Warning areas start on. */
if (PAGE !== "app") { if (LAY.alerts === undefined) LAY.alerts = true; if (LAY.sat === undefined) LAY.sat = false; if (LAY.reports === undefined) LAY.reports = false; }
const appRadar = () => PAGE === "app" && document.body.classList.contains("radarview");
function addLiveLayers() {
  map.addSource("areas", { type: "geojson", data: fc(typeof Radio === "undefined" ? [] : Object.entries(Radio.towns).map(([k, v]) => ({ type: "Feature", geometry: { type: "Polygon", coordinates: [ringPoly(v[0], v[1], 1.8)] }, properties: { n: title(k), c: ZONE[v[2][0]] || "#fff", z: (Radio.zoneOf[v[2][0]] || {}).n || "" } }))) });
  map.addLayer({ id: "areas", type: "fill", source: "areas", layout: { visibility: "none" }, paint: { "fill-color": ["get", "c"], "fill-opacity": 0.26 } });
  map.addLayer({ id: "areasl", type: "line", source: "areas", layout: { visibility: "none" }, paint: { "line-color": ["get", "c"], "line-width": 1.8, "line-opacity": 0.95 } });
  map.addLayer({ id: "areasn", type: "symbol", source: "areas", minzoom: 9.7, layout: { visibility: "none", "text-field": ["get", "n"], "text-font": ["Noto Sans Bold"], "text-size": ["interpolate", ["linear"], ["zoom"], 9.7, 10.5, 12, 13.5], "text-max-width": 7, "text-padding": 0 }, paint: { "text-color": "#fff", "text-halo-color": "rgba(3,26,33,.9)", "text-halo-width": 1.6 } });
  map.addSource("readers", { type: "geojson", data: fc([]), cluster: true, clusterMaxZoom: 10, clusterRadius: 38 });
  map.addLayer({ id: "readersc", type: "circle", source: "readers", filter: ["has", "point_count"], layout: { visibility: "none" }, paint: { "circle-radius": ["step", ["get", "point_count"], 11, 10, 14, 40, 18], "circle-color": "rgba(6,30,36,.86)", "circle-stroke-color": "#ffd95a", "circle-stroke-width": 2 } });
  map.addLayer({ id: "readersn", type: "symbol", source: "readers", filter: ["has", "point_count"], layout: { visibility: "none", "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Bold"], "text-size": 11.5, "text-allow-overlap": true }, paint: { "text-color": "#ffe98f" } });
  map.addLayer({ id: "readers", type: "circle", source: "readers", filter: ["!", ["has", "point_count"]], layout: { visibility: "none" }, paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, 1.5, 12, 4.2, 15, 7], "circle-color": "rgba(7,22,31,.8)", "circle-stroke-color": "#ffd95a", "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 8, 0.9, 12, 1.6] } });
  map.addSource("cams", { type: "geojson", data: fc([]), cluster: true, clusterMaxZoom: 6, clusterRadius: 34 });   /* single dots from the whole-island view in (counts only when zoomed far out): a count bubble hid the island and sat under the temperature tags on small maps */
  map.addSource("camnear", { type: "geojson", data: fc([]) });
  map.addLayer({ id: "camsc", type: "circle", source: "cams", filter: ["has", "point_count"], paint: { "circle-radius": ["step", ["get", "point_count"], 9, 10, 11, 60, 13], "circle-color": "rgba(255,255,255,.92)", "circle-stroke-color": "rgba(4,30,38,.85)", "circle-stroke-width": 1.5 } });
  map.addLayer({ id: "camsn", type: "symbol", source: "cams", filter: ["has", "point_count"], layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Bold"], "text-size": 10.5, "text-allow-overlap": true }, paint: { "text-color": "#06303a" } });
  map.addLayer({ id: "cams", type: "circle", source: "cams", filter: ["!", ["has", "point_count"]], paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, 1.7, 11, 3.4, 14, 6.5], "circle-color": "#fff", "circle-stroke-color": "rgba(4,20,30,.85)", "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 8, 0.6, 12, 1.4], "circle-opacity": 0.95 } });
  map.addLayer({ id: "camnear", type: "circle", source: "camnear", minzoom: 8.2, paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, 4.2, 12, 7, 15, 10], "circle-color": "#ff4b4e", "circle-stroke-color": "#fff", "circle-stroke-width": 1.8 } });
  map.addImage("bxc", { width: 70, height: 48, data: new Uint8Array(70 * 48 * 4) }); map.addImage("bxp", { width: 104, height: 58, data: new Uint8Array(104 * 58 * 4) });
  map.addSource("bxc", { type: "geojson", data: fc([]) }); map.addSource("bxp", { type: "geojson", data: fc([]) });
  map.addLayer({ id: "bxc", type: "symbol", source: "bxc", layout: { "icon-image": "bxc", "icon-anchor": "bottom", "icon-allow-overlap": true } });
  map.addLayer({ id: "bxp", type: "symbol", source: "bxp", layout: { "icon-image": "bxp", "icon-anchor": "bottom", "icon-offset": [0, 12], "icon-allow-overlap": true } });
  const tip = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 10, className: "lwtip" });
  ["cams", "camnear"].forEach(id => { map.on("click", id, e => { const f = e.features && e.features[0]; if (f) openCam(f.properties.id); });
    map.on("mousemove", id, e => { const f = e.features && e.features[0]; if (!f) return; map.getCanvas().style.cursor = "pointer"; tip.setLngLat(f.geometry.coordinates).setText("Watch live: " + f.properties.n).addTo(map); });
    map.on("mouseleave", id, () => { map.getCanvas().style.cursor = ""; tip.remove(); }); });
  map.on("click", "areas", e => { const f = e.features && e.features[0]; if (!f || map.queryRenderedFeatures(e.point, { layers: ["cams", "camnear"] }).length) return; addTown(f.properties.n).then(() => { if (haveRadio) { Radio.setPlaces([f.properties.n]); if (!Radio.running) Radio.start(); toast("Listening to " + f.properties.z + " around " + f.properties.n + " only."); } }); });
  map.on("mousemove", "areas", e => { const f = e.features && e.features[0]; if (f) { map.getCanvas().style.cursor = "pointer"; tip.setLngLat(e.lngLat).setText(f.properties.n + ": " + f.properties.z + ". Click to hear only this area.").addTo(map); } });
  map.on("mouseleave", "areas", () => { map.getCanvas().style.cursor = ""; tip.remove(); });
  map.on("mousemove", "readers", e => { map.getCanvas().style.cursor = "default"; tip.setLngLat(e.lngLat).setText("Plate reader camera (public map data). These have no public live video.").addTo(map); });
  map.on("mouseleave", "readers", () => tip.remove());
  ["camsc", "readersc"].forEach(id => { map.on("click", id, e => { const f = e.features && e.features[0]; if (!f) return; userMoved = true; map.easeTo({ center: f.geometry.coordinates, zoom: Math.min(13, map.getZoom() + 1.6), duration: 700 }); });
    map.on("mouseenter", id, () => { map.getCanvas().style.cursor = "pointer"; }); map.on("mouseleave", id, () => { map.getCanvas().style.cursor = ""; }); });
  try { map.moveLayer("readersc"); map.moveLayer("readersn"); } catch (e) {}
  $$("[data-layer]").forEach(b => { const k = b.dataset.layer; b.setAttribute("aria-pressed", LAY[k] ? "true" : "false"); b.onclick = () => { LAY[k] = !LAY[k]; store.set(PAGE === "app" ? "layApp" : "lay3", LAY); b.setAttribute("aria-pressed", LAY[k] ? "true" : "false"); applyLayers(k); }; });
  applyLayers();
}
let readersLoaded = false;
let COVER = false;
function cover(on) { if (on === COVER) return; COVER = on; document.body.classList.toggle("covered", on); applyLayers();
  /* the map's own words are put away too, so no half word shows between cards */
  if (map) { if (map.getLayer("wname")) map.setLayoutProperty("wname", "visibility", on ? "none" : "visible"); if (PAGE === "site" && map.getLayer("place")) map.setLayoutProperty("place", "visibility", on ? "none" : "visible"); } }
function applyLayers(changed) {
  if (!map || !map.getLayer("cams")) return; const vis = on => on && !COVER ? "visible" : "none";
  ["cams", "camsc", "camsn", "camnear"].forEach(i => map.setLayoutProperty(i, "visibility", vis(LAY.cams))); ["areas", "areasl", "areasn"].forEach(i => map.setLayoutProperty(i, "visibility", vis(LAY.areas))); ["readers", "readersc", "readersn"].forEach(i => map.setLayoutProperty(i, "visibility", vis(LAY.readers))); drawKey();
  $$(".tchip").forEach(e => e.classList.toggle("gone", !LAY.temps)); declutter(); showFrame(R.i);
  if (window.LWLayers) window.LWLayers.apply(COVER, changed);
  if (LAY.readers && !readersLoaded) { readersLoaded = true; J("/li-weather/readers.json", 864e5, 1).then(a => { map.getSource("readers").setData(fc(a.map(p => ({ type: "Feature", geometry: { type: "Point", coordinates: [p[1], p[0]] }, properties: {} })))); toast(a.length + " plate readers from the public map. Spots only: they have no public live video."); }).catch(() => { readersLoaded = false; toast("The plate reader list did not load. Try again."); }); }
  if (changed === "areas" && LAY.areas) { toast("Each color is one radio area. " + (PAGE === "app" ? "Tap" : "Click") + " a circle to hear only that area.");
    /* bring the radio areas up close so each one is big enough to click */
    if (typeof Radio !== "undefined" && map.getZoom() < 10) { const v = Object.values(Radio.towns), lo = v.map(x => x[1]), la = v.map(x => x[0]); userMoved = true; try { map.fitBounds([[Math.min(...lo) - 0.05, Math.min(...la) - 0.04], [Math.max(...lo) + 0.05, Math.max(...la) + 0.04]], { padding: pads(), maxZoom: 11.4, duration: 900 }); } catch (e) {} } }
}
/* a small key for whatever is switched on */
function drawKey() {
  const st = $(".stage"); if (!st) return; let k = $("#lkey"); if (!k) { k = el("div", "lkey"); k.id = "lkey"; st.append(k); } k.replaceChildren();
  const add = (c, t, ring) => { const r = el("span"), i = el("i"); i.style.setProperty("--kc", c); if (ring) i.className = "ring"; r.append(i, document.createTextNode(t)); k.append(r); };
  if (LAY.cams) { add("#fff", "Live road camera"); add("#ff4b4e", "Camera near your town"); }
  if (LAY.areas && typeof Radio !== "undefined") { const seen = {}; Object.values(Radio.towns).forEach(v => { const z = v[2][0]; if (!seen[z] && ZONE[z] && Radio.zoneOf[z]) { seen[z] = 1; add(ZONE[z], Radio.zoneOf[z].n); } }); }
  if (LAY.readers) add("#ffd95a", "Plate reader camera (place only, no video)", true);
  if (LAY.areas) { const nt = el("small", null, "Radio areas are approximate."); k.append(nt); }
  k.hidden = !(LAY.areas || LAY.readers);
}
function mapCams() { if (!map || !map.getSource("cams") || !RC.list.length) return; map.getSource("cams").setData(fc(RC.list.map(c => ({ type: "Feature", geometry: { type: "Point", coordinates: [c.lon, c.lat] }, properties: { id: c.id, n: c.n } })))); drawCams(); }
let pins = [];
function drawPins() { if (!map || !window.maplibregl) return; pins.forEach(p => p.remove()); pins = towns.map((t, i) => { const e = el("div", "pin" + (i === act ? " act" : "")); e.append(el("b", null, t.name)); e.title = t.name; const m = new maplibregl.Marker({ element: e, anchor: "center" }).setLngLat([t.lon, t.lat]).addTo(map); if (i === act) e.style.zIndex = 3; return m; }); cancelAnimationFrame(declutter.raf); declutter.raf = requestAnimationFrame(declutter); }

/* live temperatures on the map: airport weather stations, straight from the National Weather Service */
const TST = ["KFOK", "KHWV", "KISP", "KFRG", "KJPX", "KMTP", "KJFK", "KLGA", "KBDR", "KHVN", "KGON", "KBID", "KWST", "KHPN", "KEWR", "KDXR", "KOXC", "KBLM", "KPVD"];
let chips = [];
async function loadTemps() {
  if (!map) return; const got = [];
  for (let i = 0; i < TST.length; i += 6) got.push(...await Promise.all(TST.slice(i, i + 6).map(async id => { try { const j = await J(`https://api.weather.gov/stations/${id}/observations/latest`, 3e5, 1), p = j.properties; if (!p || !p.temperature || p.temperature.value == null || Date.now() - new Date(p.timestamp) > 3 * 36e5) return null; return { id, f: Math.round(c2f(p.temperature.value)), c: j.geometry.coordinates, at: new Date(p.timestamp), tx: p.textDescription || "" }; } catch (e) { return null; } })));
  chips.forEach(c => c.m.remove());
  chips = got.filter(Boolean).map((o, i) => { const e = el("div", "tchip" + (LAY.temps ? "" : " gone")); e.style.setProperty("--tc", tcol(o.f)); e.append(el("b", null, o.f + "\u00B0"), el("span", null, STN[o.id] || o.id)); e.title = `${STN[o.id] || o.id}: ${o.f}\u00B0 ${o.tx}. Airport reading at ${tHM(o.at)}.`; return { o, e, pr: i, m: new maplibregl.Marker({ element: e, anchor: "bottom", offset: [0, -4] }).setLngLat(o.c).addTo(map) }; });
  declutter();
  /* the Weather Service sometimes refuses a burst of readings: if most are missing, ask again shortly (3 tries) */
  if (chips.length < 6 && (loadTemps.tries = (loadTemps.tries || 0) + 1) <= 3) setTimeout(loadTemps, 15000); else if (chips.length >= 6) loadTemps.tries = 0;
}
function declutter() {
  if (!map || !map.getSource) return; const ui = $$(".nav,.now,.deck,.newsp,.layers,.zoom,.radar,.credit,.lkey,.top,.appnow,.card,.onair,.rinfo,.tabs,[data-page=app] .alert,[data-page=site] .live").filter(e => e.getClientRects().length).map(e => e.getBoundingClientRect()), mb = $("#map").getBoundingClientRect(), taken = [];
  const hit = (a, b, g) => a.left < b.right + g && a.right > b.left - g && a.top < b.bottom + g && a.bottom > b.top - g;
  const tp = towns.map(t => { const p = map.project([t.lon, t.lat]); return { left: mb.left + p.x - 46, right: mb.left + p.x + 46, top: mb.top + p.y - 34, bottom: mb.top + p.y + 12 }; });
  let counts = []; try { if (LAY.cams && !COVER && map.getLayer("camsc")) counts = map.queryRenderedFeatures({ layers: ["camsc"] }).map(f => { const p = map.project(f.geometry.coordinates); return { left: mb.left + p.x - 13, right: mb.left + p.x + 13, top: mb.top + p.y - 13, bottom: mb.top + p.y + 13 }; }); } catch (e) {}
  const frame = PAGE === "app" && innerWidth > 520 ? $(".phone").getBoundingClientRect() : null, cut = r => frame && ((r.left < frame.left + 8 && r.right > frame.left - 12) || (r.left < frame.right + 12 && r.right > frame.right - 8));
  chips.forEach(c => { const p = map.project(c.o.c), w = Math.max(54, c.e.offsetWidth), h = Math.max(38, c.e.offsetHeight), r = { left: mb.left + p.x - w / 2, right: mb.left + p.x + w / 2, top: mb.top + p.y - h - 4, bottom: mb.top + p.y - 4 };
    const fr = PAGE === "app" && innerWidth > 520 ? $(".phone").getBoundingClientRect() : null, edge = fr && ((r.left < fr.left + 10 && r.right > fr.left - 14) || (r.left < fr.right + 14 && r.right > fr.right - 10));
    const bad = edge || !LAY.temps || r.left < mb.left + 6 || r.right > mb.right - 6 || r.top < mb.top + 6 || r.bottom > mb.bottom - 6 || ui.some(u => hit(r, u, 4)) || tp.some(u => hit(r, u, 0)) || counts.some(u => hit(r, u, 0)) || taken.some(u => hit(r, u, 3)); c.e.classList.toggle("off", bad); if (!bad) taken.push(r); });
  { const shown = [], dots = pins.map(p => { const c = p.getElement().getBoundingClientRect(); return { left: c.left - 3, right: c.right + 3, top: c.top - 3, bottom: c.bottom + 3 }; }); const order = pins.map((p, i) => i).sort((a, b) => (b === act) - (a === act));
    order.forEach(i => { const b = pins[i] && pins[i].getElement().querySelector("b"); if (!b) return; b.style.visibility = ""; const r = b.getBoundingClientRect(), bad = cut(r) || (i !== act && (shown.some(u => hit(r, u, 2)) || dots.some((u, j) => j !== i && hit(r, u, 0)))); b.style.visibility = bad ? "hidden" : ""; if (!bad) shown.push(r); }); }
  const key = chips.filter(c => !c.e.classList.contains("off")).map(c => c.o.id).join() + "|" + towns.map(t => t.name).join();
  if (key !== declutter.key && map.getSource("bxc")) { declutter.key = key; const P = (lon, lat) => ({ type: "Feature", geometry: { type: "Point", coordinates: [lon, lat] }, properties: {} });
    map.getSource("bxc").setData(fc(chips.filter(c => !c.e.classList.contains("off")).map(c => P(c.o.c[0], c.o.c[1])))); map.getSource("bxp").setData(fc(towns.map(t => P(t.lon, t.lat)))); }
}

/* NOAA radar loop: the last hour, one picture per frame so it never builds in pieces */
/* the picture is asked for small on purpose (400 px across the whole region): far from the radar its cells are wide, and the map's smoothing turns them into soft shapes instead of squares */
const R = { frames: [], i: 0, play: true, timer: 0, ok: {}, n: 10, built: false, blob: {} };
const merc = (lon, lat) => [lon * 20037508.34 / 180, Math.log(Math.tan((90 + lat) * Math.PI / 360)) * 20037508.34 / Math.PI];
const RB = { w: -79.2, s: 37.4, e: -66.8, n: 44.9 };   /* wider than the map's own limits, so the picture's straight edge can never be in view */
const radarUrl = t => { const a = merc(RB.w, RB.s), b = merc(RB.e, RB.n), wpx = 640, hpx = Math.round(wpx * (b[1] - a[1]) / (b[0] - a[0])); return "https://opengeo.ncep.noaa.gov/geoserver/conus/conus_bref_qcd/ows?service=WMS&request=GetMap&version=1.1.1&layers=conus_bref_qcd&styles=&format=image/png&transparent=true&srs=EPSG:3857&width=" + wpx + "&height=" + hpx + "&time=" + encodeURIComponent(t) + "&bbox=" + [a[0], a[1], b[0], b[1]].map(v => v.toFixed(0)).join(","); };
/* The radar picture is cleaned before it goes on the map (Jan 2 2027, after a reviewer saw "a lavender fog film" on a quiet night):
   NOAA draws its faintest class in grey-lavender; that class is left out, the next one (blue) fades in, everything stronger is untouched,
   and the cell edges are softened. Purple and white (the strongest cores) are never touched. If cleaning fails, NOAA's own picture is used as is. */
async function radarFrame(url) {
  const r = await fetch(url); if (!r.ok) throw new Error("radar " + r.status);
  const bmp = await createImageBitmap(await r.blob()), a = document.createElement("canvas"); a.width = bmp.width; a.height = bmp.height;
  const g = a.getContext("2d", { willReadFrequently: true }); g.drawImage(bmp, 0, 0); const d = g.getImageData(0, 0, a.width, a.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) { if (!p[i + 3]) continue; const k = p[i + 1] - p[i];
    if (p[i + 2] > 150 && p[i] < 150 && k >= 4 && k < 84) p[i + 3] = k < 30 ? 0 : Math.round(p[i + 3] * (0.12 + 0.88 * (k - 30) / 54)); }
  g.putImageData(d, 0, 0);
  const b = document.createElement("canvas"); b.width = a.width; b.height = a.height; const h = b.getContext("2d"); if ("filter" in h) h.filter = "blur(0.9px)"; h.drawImage(a, 0, 0);
  return await new Promise((res, rej) => b.toBlob(x => (x ? res(URL.createObjectURL(x)) : rej(new Error("no picture"))), "image/png"));
}
const PAUSE = '<svg viewBox="0 0 12 12" fill="currentColor"><rect x="1.5" y="1" width="3.2" height="10" rx="1"/><rect x="7.3" y="1" width="3.2" height="10" rx="1"/></svg>', PLAY = '<svg viewBox="0 0 12 12" fill="currentColor"><path d="M2.5 1.2v9.6L10.5 6z"/></svg>';
function radarPlay(on) { R.play = on; const pb = $("#rplay"); if (pb) { pb.setAttribute("aria-label", on ? "Pause the radar" : "Play the radar"); pb.innerHTML = on ? PAUSE : PLAY; } }
async function loadRadar() {
  if (!map) return;
  try { const r = await fetch("https://opengeo.ncep.noaa.gov/geoserver/conus/conus_bref_qcd/ows?service=WMS&request=GetCapabilities&version=1.3.0"); if (!r.ok) throw 0; const m = (await r.text()).match(/<Dimension[^>]*time[^>]*>([^<]*)</i); if (!m) throw 0;
    const all = m[1].split(",").map(s => s.trim()).filter(s => !isNaN(new Date(s))); if (!all.length) throw 0; const pick = []; for (let k = R.n - 1; k >= 0; k--) { const t = all[all.length - 1 - k * 3]; if (t && !pick.includes(t)) pick.push(t); }
    if (pick.join() === R.frames.join()) return; R.frames = pick; R.ok = {};
    const co = [[RB.w, RB.n], [RB.e, RB.n], [RB.e, RB.s], [RB.w, RB.s]];
    pick.forEach((t, i) => { const id = "rad" + i, raw = radarUrl(t);
      const put = url => { if (R.frames[i] !== t) return; if (map.getSource(id)) map.getSource(id).updateImage({ url, coordinates: co }); else { map.addSource(id, { type: "image", url, coordinates: co }); map.addLayer({ id, type: "raster", source: id, paint: { "raster-opacity": 0, "raster-opacity-transition": { duration: 240 }, "raster-fade-duration": 0, "raster-resampling": "linear" } }, map.getLayer("alertsl") ? "alertsl" : "roads"); } if (i === R.i) showFrame(R.i); };
      radarFrame(raw).then(u => { const old = R.blob[i]; R.blob[i] = u; put(u); if (old) setTimeout(() => URL.revokeObjectURL(old), 5000); }, () => put(raw)); });
    if (!R.built) { R.built = true; map.on("sourcedata", e => { if (e.sourceId && /^rad\d+$/.test(e.sourceId) && e.isSourceLoaded) R.ok[e.sourceId] = 1; });
      const tk = $("#ticks"); if (tk) { tk.replaceChildren(); for (let i = 0; i < R.n; i++) tk.append(el("i"));
        /* drag or tap the bar to look at one moment of the last hour */
        const at = e => { const b = tk.getBoundingClientRect(), n = R.frames.length; return Math.max(0, Math.min(n - 1, Math.floor((e.clientX - b.left) / Math.max(1, b.width) * n))); };
        tk.style.touchAction = "none"; tk.title = "Drag to look back over the last hour";
        tk.addEventListener("pointerdown", e => { try { tk.setPointerCapture(e.pointerId); } catch (x) {} radarPlay(false); showFrame(at(e)); });
        tk.addEventListener("pointermove", e => { if (e.buttons) showFrame(at(e)); }); }
      const pb = $("#rplay"); if (pb) pb.onclick = () => { radarPlay(!R.play); if (!R.play) showFrame(R.frames.length - 1); };
      clearInterval(R.timer); R.timer = setInterval(() => { if (!R.play || document.hidden || !LAY.radar) return; let n = R.i; for (let k = 0; k < R.frames.length; k++) { n = (n + 1) % R.frames.length; if (R.ok["rad" + n]) break; } showFrame(n); }, 620); }
    R.i = pick.length - 1; showFrame(R.i);
  } catch (e) { setT("rtime", "no answer"); }
}
function showFrame(i) {
  if (!map || !R.frames.length) return; R.i = i; R.frames.forEach((t, k) => { if (map.getLayer("rad" + k)) map.setPaintProperty("rad" + k, "raster-opacity", LAY.radar && k === i ? 0.82 : 0); });
  setT("rtime", LAY.radar ? tHM(new Date(R.frames[i])) : "off"); $$("#ticks i").forEach((e, k) => e.classList.toggle("on", LAY.radar && k === i)); const rb = $("#radarBar"); if (rb) rb.classList.toggle("is-off", !LAY.radar);
}

/* ---------- when the towns change ---------- */
function townsChanged(moveMap) {
  drawChips(); drawCams(); drawPins(); if (initRadio.idle && haveRadio && !Radio.running) initRadio.idle(); if (haveRadio && Radio.running) Radio.setPlaces(radioPlaces());
  setT("town", cur().name); $$("[data-town]").forEach(e => e.textContent = cur().name); loadWeather();
  if (map && appRadar()) { const t = cur(); userMoved = true; map.easeTo({ center: [t.lon, t.lat], zoom: Math.max(map.getZoom(), 10.4), duration: 1100 }); }
  else if (map && PAGE === "app") fit(1000);
  else if (map && moveMap) { const t = cur(), b = map.getBounds(); if (!b.contains([t.lon, t.lat])) map.easeTo({ center: [t.lon, t.lat], duration: 1100 }); }
  declutter();
}

/* ---------- menu bar, map mode, small things ---------- */
/* a menu link that names a layer switches that layer on for this visit (the saved choice is left alone) */
function layerOn(k) { if (LAY[k]) return; LAY[k] = true; applyLayers(k); $$('[data-layer="' + k + '"]').forEach(b => b.setAttribute("aria-pressed", "true")); }
function explore(on) { document.body.classList.toggle("explore", on); if (map) { try { on ? map.cooperativeGestures.disable() : map.cooperativeGestures.enable(); } catch (e) {} userMoved = false; setTimeout(() => { fit(900); declutter(); }, on ? 60 : 380); } if (on) scrollTo({ top: 0, behavior: "smooth" }); $$(".links a").forEach(a => a.classList.toggle("on", a.dataset.act === (on ? "radar" : "weather"))); }
async function marineNow() {
  const sca = [...new Set(W.marine.map(f => f.properties.event))]; let wt = "";
  try { const j = await J("https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?station=8510560&product=water_temperature&date=latest&units=english&time_zone=lst_ldt&format=json", 6e5, 1); if (j.data && j.data[0]) wt = " Montauk water is " + Math.round(+j.data[0].v) + "\u00B0."; } catch (e) {}
  toast((sca.length ? "On the water now: " + sca.join(", ") + "." : "No marine alerts right now.") + wt + " Tides, buoys and beaches come in the Marine piece.", 6500);
}
function initChrome() {
  const nav = $("#nav"); let last = scrollY;
  if (nav) { nav.classList.add("glassy"); addEventListener("scroll", () => { const y = scrollY; nav.classList.toggle("away", y > last && y > 140); last = y; cancelAnimationFrame(declutter.raf); declutter.raf = requestAnimationFrame(declutter); }, { passive: true }); }
  const ms = $("#msheet"), mb = $("#menuBtn"), shut = () => { if (ms) { ms.hidden = true; mb && mb.setAttribute("aria-expanded", "false"); } };
  if (mb && ms) mb.onclick = () => { ms.hidden = !ms.hidden; mb.setAttribute("aria-expanded", ms.hidden ? "false" : "true"); };
  addEventListener("keydown", e => { if (e.key === "Escape") { closeCam(); shut(); if (document.body.classList.contains("explore")) explore(false); } });
  $$("[data-act]").forEach(a => a.addEventListener("click", e => { const k = a.dataset.act, nw = window.LWNews; e.preventDefault(); shut();
    if (k !== "news" && k !== "marine" && nw) nw.close();
    if (k === "weather") { explore(false); scrollTo({ top: 0, behavior: "smooth" }); }
    else if (k === "radar") { layerOn("radar"); explore(true); }
    else if (k === "cams") { layerOn("cams"); explore(true); toast("Every dot is a live road camera. Click one to watch it."); }
    else if (k === "marine") marineNow();
    else if (k === "news") { if (nw) nw.open(); else window.open(CLIENT.facebook, "_blank", "noopener"); } }));
  const bk = $("#back"); if (bk) bk.onclick = () => explore(false);
  $$("[data-social]").forEach(a => { const u = CLIENT[a.dataset.social]; if (u) a.href = u; else a.closest("li") ? a.closest("li").remove() : a.remove(); });
  const sc = $(".scroll"); if (sc) sc.addEventListener("scroll", () => { cover(sc.scrollTop > 36); cancelAnimationFrame(declutter.raf); declutter.raf = requestAnimationFrame(declutter); }, { passive: true });
  if (PAGE === "site") addEventListener("scroll", () => { const st = $(".stage"); cover(innerWidth < 900 && !!st && scrollY > st.offsetHeight * 0.8); }, { passive: true });
  const cx = $("#camX"), cm = $("#cam"); if (cx) cx.onclick = closeCam; if (cm) cm.addEventListener("click", e => { if (e.target === cm) closeCam(); });
  $$("[data-tab]").forEach(b => b.onclick = () => { const k = b.dataset.tab, nw = window.LWNews, was = appRadar();
    if (k === "weather" || (k === "radar" && $("#vradar")) || (k === "news" && nw)) {
      $$("[data-tab]").forEach(x => { x.classList.toggle("on", x === b); if (x === b) x.setAttribute("aria-current", "page"); else x.removeAttribute("aria-current"); });
      if (was && k !== "radar") window.LW.radarScreen(false);
      if (nw) nw.tab(k === "news");
      if (k === "radar" && !was) window.LW.radarScreen(true);
      if (k === "weather") { const sc = $(".scroll"); if (sc) sc.scrollTo({ top: 0, behavior: "smooth" }); }
      try { history.replaceState(null, "", k === "weather" ? location.pathname : "#" + k); } catch (e) {}
    } else toast(b.dataset.say || "That screen is the next piece."); });
}

/* what the News file (news.js) may use from this one */
window.LW = { toast, explore, cover, refit() { userMoved = false; fit(700); declutter(); }, LAY, PAGE, J, el, esc, tHM, tDow, tH, store, ALERTC, ZONE, openCam, applyLayers,
  get map() { return map; }, get town() { return cur(); },
  moved() { userMoved = true; },
  /* the app's Radar screen: the whole island, a map you can move, and every live layer */
  whole() { userMoved = false; fit(800); setTimeout(declutter, 860); },
  toTown() { if (!map) return; const t = cur(); userMoved = true; map.easeTo({ center: [t.lon, t.lat], zoom: 10.8, duration: 900 }); },
  radarScreen(on) {
    if (PAGE !== "app") return; document.body.classList.toggle("radarview", on);
    Object.assign(LAY, on ? Object.assign({ radar: true, sat: false, temps: true, cams: true, areas: false, readers: false, alerts: true, reports: false }, store.get("layApp", null) || {}) : LAY_HOME);
    $$("[data-layer]").forEach(b => b.setAttribute("aria-pressed", LAY[b.dataset.layer] ? "true" : "false"));
    /* one radar bar: it sits in the small map window on the Weather screen and above the tabs on the Radar screen */
    const bar = $("#radarBar"), slot = $(on ? "#rbarSlot" : ".mapwin"); if (bar && slot) slot.append(bar);
    hands(on); if (map && map.getLayer("place")) map.setLayoutProperty("place", "visibility", on ? "visible" : "none");
    if (on) cover(false);
    applyLayers(); userMoved = false; fit(700); setTimeout(declutter, 760);
  } };

/* ---------- go ---------- */
initChrome(); initFind(); initRadio(); drawChips(); setT("town", cur().name); $$("[data-town]").forEach(e => e.textContent = cur().name);
initMap(); loadWeather(); loadCams();
if (PAGE === "app") document.addEventListener("DOMContentLoaded", () => { const t = $('[data-tab="' + location.hash.slice(1).replace(/[^a-z]/g, "") + '"]'); if (t && t.dataset.tab !== "weather") t.click(); });
setTimeout(() => document.body.classList.add("ready"), 2600);
setInterval(() => { if (!document.hidden) loadWeather(); }, 5 * 6e4);
setInterval(() => { if (!document.hidden) { loadRadar(); } }, 4 * 6e4);
setInterval(() => { if (!document.hidden) { loadTemps(); loadCams(); } }, 10 * 6e4);
setInterval(() => { if (!document.hidden && RC.list.length && $("#cam") && $("#cam").hidden) drawCams(); }, 6e4);
document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - W.at > 4 * 6e4) loadWeather(); });
})();
