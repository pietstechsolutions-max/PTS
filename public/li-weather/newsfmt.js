/* Long Island Weather & Storm Center: News. ONE file, used by the pages (in the browser) and by the story pages (on the server).
   It turns the National Weather Service's own text bulletins into stories a person can read.
   NOTHING IS WRITTEN OR MADE UP HERE: every word of a story comes out of the bulletin itself.
   Bulletins, or parts of bulletins, that are not about Long Island (Nassau and Suffolk) are left out.
   The client's own stories (written by the page owner) join the same list once their storage is switched on. */
(function (G) {
"use strict";
const API = "https://api.weather.gov";
const TYPES = ["AFD", "HWO", "SPS", "WSW", "NPW", "CFW", "FFA", "PNS", "LSR", "HLS"];
const REPORTS = new Set(["PNS", "LSR"]);     /* totals and storm reports */
const ONE = new Set(["AFD", "HWO"]);          /* sent many times a day: only the newest one is a story */
const LIZ = ["NYZ078", "NYZ079", "NYZ080", "NYZ081", "NYZ177", "NYZ179"];   /* Suffolk (NW, NE, SW, SE), Nassau (north, south) */
const TZ = "America/New_York";
const TIME_RE = /^\s*\d{3,4} (?:AM|PM) [A-Z]{3,4} \w{3} \w{3} \d{1,2} \d{4}\s*$/;
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const one = s => String(s || "").replace(/\s+/g, " ").trim();

/* ---------- ALL CAPS lines from the bulletins, made readable (the words are not changed) ---------- */
const KEEP = { am: "AM", pm: "PM", est: "EST", edt: "EDT", nws: "NWS", noaa: "NOAA", ny: "NY", nj: "NJ", ct: "CT", nyc: "NYC", taf: "TAF", okx: "OKX", li: "LI", mph: "mph" };
const PROPER = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday", "january", "february", "march", "april", "june", "july", "august", "september",
  "october", "november", "december", "long island", "new york", "new jersey", "connecticut", "suffolk", "nassau", "montauk", "atlantic", "fire island", "hudson", "queens", "brooklyn"];
function fixWords(s) {
  s = s.replace(/\b[a-z]{2,4}\b/g, w => KEEP[w] || w).replace(/\b(\d{1,4})z\b/g, "$1Z");
  for (const p of PROPER) s = s.replace(new RegExp("\\b" + p + "\\b", "g"), p.replace(/(^|\s)([a-z])/g, (m, a, b) => a + b.toUpperCase()));
  return s;
}
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const isCaps = s => /[A-Z]/.test(s) && !/[a-z]/.test(s);
/* "WINTER WEATHER ADVISORY IN EFFECT FROM 1 AM TO 10 AM EST SATURDAY" -> "Winter Weather Advisory in effect from 1 AM to 10 AM EST Saturday" */
function nice(s) {
  s = one(s); if (!isCaps(s)) return s;
  const m = s.match(/^(.*?\b(?:WARNING|WATCH|ADVISORY|STATEMENT|OUTLOOK|EMERGENCY))\b(.*)$/);
  if (m && m[1].length < 60) return m[1].toLowerCase().replace(/(^|[\s-])([a-z])/g, (x, a, b) => a + b.toUpperCase()) + fixWords(m[2].toLowerCase());
  return cap(fixWords(s.toLowerCase()));
}
function secName(s) {
  s = one(s.replace(/\/[^/]*\/\s*$/, ""));                       /* ".AVIATION /01Z SATURDAY THROUGH WEDNESDAY/..." -> Aviation */
  if (/^[A-Z]{3} WATCHES\/WARNINGS\/ADVISORIES$/.test(s)) return "Watches, warnings and advisories";
  return isCaps(s) ? cap(fixWords(s.toLowerCase())) : s;
}

/* ---------- which towns a part of a bulletin is for (the zone line at its top) ---------- */
function ugc(lines) {
  if (!lines.length || !/^[A-Z]{2}[CZ]\d{3}[->]/.test(lines[0])) return null;
  let s = "", n = 0;
  while (n < lines.length && n < 14) { s += lines[n].trim(); n++; if (/\d{6}-$/.test(s)) break; }
  const zones = new Set(); let pre = "";
  for (const tok of s.split("-")) {
    if (!tok || /^\d{6}$/.test(tok)) continue;
    let m = tok.match(/^([A-Z]{2}[CZ])(\d{3})(?:>(\d{3}))?$/), a, b;
    if (m) { pre = m[1]; a = +m[2]; b = m[3] ? +m[3] : a; }
    else { m = tok.match(/^(\d{3})(?:>(\d{3}))?$/); if (!m || !pre) continue; a = +m[1]; b = m[2] ? +m[2] : a; }
    for (let i = a; i <= b && i - a < 400; i++) zones.add(pre + String(i).padStart(3, "0"));
  }
  return { zones, used: n };
}
const forLI = z => !!z && LIZ.some(k => z.has(k));

/* a bulletin is cut into its parts (each ends with "$$"); the radio-style header above the first issue time is dropped */
function segments(text) {
  const raw = String(text || "").replace(/\r/g, "").split("\n");
  const i = raw.findIndex(l => TIME_RE.test(l));
  const body = i >= 0 ? raw.slice(i + 1) : raw, segs = []; let cur = [];
  for (const l of body) { if (l.trim() === "$$") { segs.push(cur); cur = []; } else cur.push(l); }
  if (cur.some(l => l.trim())) segs.push(cur);
  return segs.map(ls => {
    while (ls.length && !ls[0].trim()) ls.shift();
    const u = ugc(ls); if (!u) return { zones: null, lines: ls };
    let rest = ls.slice(u.used); const t = rest.findIndex(l => TIME_RE.test(l));
    if (t >= 0 && t < 60) rest = rest.slice(t + 1);
    return { zones: u.zones, lines: rest };
  });
}

/* ---------- lines -> blocks: s = section name, h = headline, p = paragraph, li = list line, pre = table kept as typed, rows = report table ---------- */
function blocksOf(lines) {
  const out = []; let text = [], list = null, pre = false;
  const flush = () => {
    if (list) { out.push({ t: "li", x: one(list.join(" ")) }); list = null; }
    if (!text.length) return;
    const joined = one(text.join(" "));
    if (/^\.\.\..+\.\.\.$/.test(joined) && joined.length < 420) joined.slice(3, -3).split(/\.\.\.\s*\.\.\./).forEach(x => { if (one(x)) out.push({ t: "h", x: nice(x) }); });
    else if (pre && text.length > 1) out.push({ t: "pre", x: text.join("\n").replace(/^\n+|\s+$/g, "") });
    else out.push({ t: "p", x: joined });
    text = []; pre = false;
  };
  let skipMeta = false;
  for (const raw of lines) {
    const l = raw.replace(/\s+$/, "");
    if (!l.trim()) { flush(); skipMeta = false; continue; }
    if (skipMeta) continue;
    if (l.trim() === "&&") { flush(); continue; }
    if (/^\*\*METADATA\*\*/.test(l.trim())) { flush(); skipMeta = true; continue; }
    const sec = l.match(/^\.([A-Z0-9][^.]*?)\.\.\.\s*(.*)$/);
    if (sec && !/^\.\.\./.test(l)) {
      flush(); const name = secName(sec[1]), rest = sec[2].trim();
      if (rest && rest.length < 70 && /^Days? /.test(name)) out.push({ t: "s", x: name + ": " + rest.replace(/\.$/, "") });
      else { out.push({ t: "s", x: name }); if (rest) text.push(rest); }
      continue;
    }
    const st = l.match(/^(CT|NY|NJ|MARINE)\.\.\.(.+)$/);
    if (st) { flush(); list = [(st[1] === "MARINE" ? "Marine" : st[1]) + ": " + st[2].trim()]; continue; }
    const b = l.match(/^\* (.*)$/), nb = l.match(/^(\d{1,2})\) (.*)$/);
    if (b || nb) {
      flush();
      let t = b ? b[1] : nb[2]; const k = t.match(/^([A-Z][A-Z ]{2,28})\.\.\.(.*)$/);
      if (k) t = cap(k[1].toLowerCase()) + ": " + k[2].trim();
      list = [t]; continue;
    }
    if (list) { list.push(l.trim()); continue; }
    if (/\S {2,}\S/.test(l) && !/[.!?:,] {2}[A-Z]/.test(l)) pre = true;
    text.push(pre ? l : l.trim());
  }
  flush();
  return out;
}

/* ---------- report tables (snow, rain, wind totals by county): only Nassau and Suffolk are kept ---------- */
function reportBlocks(lines) {
  const out = [], rows = [], tail = []; let keep = false, any = false, headline = "", started = false;
  const ROW = /^(.*?)\s+(T|[\d.]+)\s+(Inch|Inches|In|MPH|Mph|Feet|Ft)\b\.?\s*(\d{3,4} [AP]M)?\s*(\d\d\/\d\d)?\s*(.*)$/;
  const groups = []; let cur = [];
  for (const raw of lines) { const l = raw.trim(); if (!l) { if (cur.length) groups.push(cur); cur = []; } else if (l !== "&&") cur.push(l); }
  if (cur.length) groups.push(cur);
  for (const g of groups) {
    if (/^\*\*METADATA\*\*/.test(g[0])) continue;
    if (started && !/^\.\.\./.test(g[0]) && !g.some(l => ROW.test(l)) && /[a-z]{3}.*\./.test(g.join(" "))) { tail.push(one(g.join(" "))); continue; }   /* the closing note */
    for (const l of g) {
      const hd = l.match(/^\.\.\.(.+?)\.\.\.$/);
      if (hd) {
        const c = hd[1].match(/^(.+?) County$/i);
        if (c) { started = true; keep = /^(Nassau|Suffolk)$/i.test(c[1]); if (keep) { any = true; out.push({ t: "s", x: c[1] + " County" }); out.push({ t: "rows", x: [] }); } }
        else if (!started && !headline) headline = nice(hd[1]);
        else keep = false;                                /* a state line such as ...New York... */
        continue;
      }
      if (!started || !keep) continue;
      const m = l.match(ROW), tbl = out[out.length - 1];
      if (m && tbl && tbl.t === "rows") { const r = [one(m[1]), m[2] + " " + m[3].toLowerCase().replace(/^in$/, "inch"), one((m[4] || "") + " " + (m[5] || "")), one(m[6])]; tbl.x.push(r); rows.push(r); }
      else out.push({ t: "p", x: l });
    }
  }
  if (!started) return null;            /* not a report table */
  if (!any) return { none: true };      /* a report table with nothing for Long Island */
  tail.forEach(x => out.push({ t: "p", x }));
  return { headline, blocks: out, rows };
}

/* ---------- storm reports: one entry per report; only Nassau and Suffolk are kept ----------
   The Weather Service types them in fixed columns:
   0200 PM     Coastal Flood    Flanders                40.91N 72.60W
   12/28/2026  M65 mph          Suffolk            NY   Fire Dept/Rescue
               what happened, on the lines below                                  */
const LSR_WORD = { Tstm: "Thunderstorm", Wnd: "Wind", Dmg: "Damage", Gst: "Gust", Hvy: "Heavy" };
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function stormReports(lines) {
  const ents = []; let cur = null;
  for (const raw of lines) {
    const l = raw.replace(/\s+$/, "");
    if (/^\d{4} [AP]M {2,}\S/.test(l)) { cur = [l]; ents.push(cur); continue; }
    if (l.trim() === "&&") { cur = null; continue; }
    if (cur && l.trim()) cur.push(l);
  }
  const out = [];
  for (const e of ents) {
    const a = e[0], b = e[1] || ""; if (!/^\d\d\/\d\d\/\d{4}/.test(b)) continue;
    const county = b.slice(29, 48).trim(), st = b.slice(48, 53).trim(); if (st !== "NY" || !/^(Suffolk|Nassau)$/.test(county)) continue;
    const ll = a.slice(53).trim().match(/^([\d.]+)N\s+([\d.]+)W$/), t = a.slice(0, 7).match(/^(\d\d)(\d\d) ([AP]M)$/), d = b.slice(0, 10).match(/^(\d\d)\/(\d\d)\/(\d{4})$/);
    const magRaw = b.slice(12, 29).trim(), mm = magRaw.match(/^([MEU])?\s*(.+)$/);
    out.push({
      ev: a.slice(12, 29).trim().replace(/\b(Tstm|Wnd|Dmg|Gst|Hvy)\b/g, w => LSR_WORD[w]), city: a.slice(29, 53).trim(), county,
      mag: mm && mm[2] ? mm[2] + (mm[1] === "M" ? " (measured)" : mm[1] === "E" ? " (estimated)" : "") : "",
      when: (d ? MON[+d[1] - 1] + " " + (+d[2]) : "") + (t ? ", " + (+t[1] || 12) + ":" + t[2] + " " + t[3] : ""),
      src: b.slice(53).trim(), note: one(e.slice(2).map(x => x.trim()).join(" ")), lat: ll ? +ll[1] : null, lon: ll ? -ll[2] : null
    });
  }
  return out;
}

const firstSentence = s => { const m = one(s).match(/^(.{12,140}?[.!?])(\s|$)/); return m ? m[1] : one(s); };
const clip = (s, n) => { s = one(s); if (s.length <= n) return s; const c = s.slice(0, n), d = Math.max(c.lastIndexOf(". "), c.lastIndexOf("! "), c.lastIndexOf("? ")); return d > n * 0.45 ? c.slice(0, d + 1) : c.slice(0, c.lastIndexOf(" ")).replace(/[,;:\s]+$/, "") + "..."; };
const BOILER = /^(This Hazardous Weather Outlook|Please (listen|refer)|Spotter activation|Observations are collected)/;

/* ---------- one bulletin -> one story (or nothing, when it is not about Long Island) ---------- */
function story(d) {
  if (!d || !d.productText || !d.id) return null;
  const kind = String(d.productCode || "").toUpperCase(), label = d.productName || kind, segs = segments(d.productText);
  let blocks = [], title = "", teaser = "";
  const zoned = segs.filter(s => s.zones);
  if (kind === "PNS") {
    const first = segs[0] ? segs[0].lines : [], r = reportBlocks(first);
    if (r && r.none) return null;
    if (r) {
      blocks = r.blocks; title = (r.headline || label) + " on Long Island";
      const top = r.rows.slice().sort((a, b) => (parseFloat(b[1]) || 0) - (parseFloat(a[1]) || 0)).slice(0, 3).map(x => x[0] + " " + x[1]);
      teaser = top.join(", ") + (r.rows.length > 3 ? ", and " + (r.rows.length - 3) + " more reports from Nassau and Suffolk." : ".");
    } else blocks = blocksOf(first);
  } else if (kind === "LSR") {
    const r = stormReports(segs[0] ? segs[0].lines : []); if (!r.length) return null;
    blocks = r.map(x => ({ t: "rep", x }));
    title = r.length === 1 ? r[0].ev + (r[0].mag ? " " + r[0].mag.replace(/ \(.*\)$/, "") : "") + ", " + r[0].city : r.length + " storm reports from Nassau and Suffolk";
    teaser = r.slice(0, 2).map(x => x.city + ": " + (x.note || x.ev + (x.mag ? " " + x.mag : "") + ".")).join(" ");
  } else if (zoned.length) {
    const mine = zoned.filter(s => forLI(s.zones)); if (!mine.length) return null;
    mine.forEach(s => { blocks = blocks.concat(blocksOf(s.lines)); });
  } else {
    blocks = blocksOf(segs[0] ? segs[0].lines : []);
    if (!ONE.has(kind) && !/Long Island|Suffolk|Nassau/i.test(d.productText)) return null;
  }
  if (!blocks.length) return null;
  const paras = blocks.filter(b => (b.t === "p" || b.t === "li") && !BOILER.test(b.x));
  const spots = blocks.filter(b => b.t === "rep" && b.x.lat != null).map(b => ({ lat: b.x.lat, lon: b.x.lon, ev: b.x.ev, mag: b.x.mag, city: b.x.city, when: b.x.when, note: b.x.note }));
  if (!title) {
    const s1 = blocks.findIndex(b => b.t === "s"), hi = blocks.findIndex(b => b.t === "h");
    const h = hi >= 0 && (s1 < 0 || hi < s1) ? blocks[hi] : null;      /* a headline sits at the top of a bulletin, above its first section */
    const ki = blocks.findIndex(b => b.t === "s" && /^Key messages?$/i.test(b.x));
    const keys = []; if (ki >= 0) for (let i = ki + 1; i < blocks.length && blocks[i].t === "li"; i++) keys.push(blocks[i].x);
    if (keys.length) { title = keys[0].replace(/\.$/, ""); teaser = keys.slice(1).join(" "); }
    else if (h) title = h.x;
    else if (paras.length) title = firstSentence(paras[0].x).replace(/\.$/, "");
    else title = label;
    if (title.length > 150) title = clip(title, 150);
  }
  if (!teaser) { const rest = paras.map(b => b.x).filter(x => one(x).replace(/\.$/, "") !== title); teaser = clip(rest.slice(0, 2).join(" "), 260); }
  return { id: "nws-" + d.id, src: "nws", kind, label, by: "National Weather Service", time: d.issuanceTime, title, teaser: clip(teaser, 260), blocks, spots,
    url: "/li-weather-news/nws-" + d.id, official: "https://forecast.weather.gov/product.php?site=OKX&issuedby=OKX&product=" + kind };
}

/* ---------- the list: the newest bulletins that are about Long Island ---------- */
async function loadFeed(getJSON, max) {
  const list = await getJSON(API + "/products?location=OKX&type=" + TYPES.join(",") + "&limit=60");
  const g = (list && (list["@graph"] || list.products)) || [], seen = new Set(), pick = [], now = Date.now(), week = now - 7 * 864e5, twoDays = now - 48 * 36e5;
  for (const p of g) {
    const k = p.productCode, t = new Date(p.issuanceTime).getTime(); if (!TYPES.includes(k)) continue;
    if (ONE.has(k)) { if (seen.has(k)) continue; seen.add(k); }
    else if (t < (REPORTS.has(k) ? week : twoDays)) continue;      /* a warning or statement is news for two days; totals and storm reports for a week */
    pick.push(p); if (pick.length >= (max || 18)) break;
  }
  const got = (await Promise.all(pick.map(p => getJSON(API + "/products/" + p.id).then(story).catch(() => null)))).filter(Boolean).sort((a, b) => (a.time < b.time ? 1 : -1));
  const titles = new Set();                                           /* an updated bulletin repeats its headline: the newest one stays */
  return got.filter(s => { const k = s.kind + "|" + s.title; if (titles.has(k)) return false; titles.add(k); return true; }).slice(0, 12);
}

/* ---------- blocks -> HTML (used by the server page and by the app's reader) ---------- */
function html(blocks) {
  let h = "", inList = false;
  const end = () => { if (inList) { h += "</ul>"; inList = false; } };
  for (const b of blocks || []) {
    if (b.t === "li") { if (!inList) { h += "<ul>"; inList = true; } h += "<li>" + esc(b.x).replace(/^([A-Z][a-z ]{2,28}:)/, "<b>$1</b>") + "</li>"; continue; }
    end();
    if (b.t === "s") h += "<h3>" + esc(b.x) + "</h3>";
    else if (b.t === "h") h += '<p class="hl">' + esc(b.x) + "</p>";
    else if (b.t === "pre") h += "<pre>" + esc(b.x) + "</pre>";
    else if (b.t === "rep") h += '<div class="rep"><b>' + esc(b.x.ev) + (b.x.mag ? " <i>" + esc(b.x.mag) + "</i>" : "") + "</b><span>" + esc([b.x.city, b.x.county + " County", b.x.when, b.x.src].filter(Boolean).join(" \u00B7 ")) + "</span>" + (b.x.note ? "<p>" + esc(b.x.note) + "</p>" : "") + "</div>";
    else if (b.t === "rows") h += '<div class="tbl"><table><tbody>' + b.x.map(r => "<tr><th>" + esc(r[0]) + "</th><td>" + esc(r[1]) + "</td><td>" + esc(r[2]) + "</td><td>" + esc(r[3]) + "</td></tr>").join("") + "</tbody></table></div>";
    else h += "<p>" + esc(b.x) + "</p>";
  }
  end(); return h;
}

const when = iso => { const d = new Date(iso); if (isNaN(d)) return ""; const f = o => new Intl.DateTimeFormat("en-US", Object.assign({ timeZone: TZ }, o)).format(d);
  return f({ weekday: "short" }) + ", " + f({ month: "short", day: "numeric" }) + " at " + f({ hour: "numeric", minute: "2-digit" }); };

/* ---------- the short Facebook post: the headline, a line or two, and the link back to the full story ---------- */
function fbPost(st, url) {
  const lead = st.teaser ? clip(st.teaser, 210) : "";
  return st.title + (/[.!?]$/.test(st.title) ? "" : ".") + (lead ? "\n\n" + lead : "") + "\n\nRead the full story: " + url;
}

/* ---------- one story as a page block (the server page and the in-page reader print the very same thing) ---------- */
const ARROW = '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3L2.5 8 7 13M3 8h11"/></svg>';
function article(st, clientName) {
  const nws = st.src === "nws";
  return '<article class="art" data-id="' + esc(st.id) + '">' +
    '<a class="allnews" href="/li-weather-site#news" data-allnews>' + ARROW + 'All news</a>' +
    '<p class="kick"><b>' + esc(st.by) + '</b><span>' + esc(st.label) + '</span></p>' +
    '<h1>' + esc(st.title) + '</h1>' +
    '<p class="when"><time datetime="' + esc(st.time) + '">' + esc(when(st.time)) + '</time>' + (nws ? ' &middot; Official bulletin for Long Island. Not written by ' + esc(clientName) + '.' : '') + '</p>' +
    '<div class="abody">' + html(st.blocks) + '</div>' +
    (!nws ? '' : st.url ? '<p class="src">Every word above is the National Weather Service&#39;s own. Only the parts for Nassau and Suffolk are shown. <a href="' + esc(st.official) + '" target="_blank" rel="noopener">See the newest one on weather.gov</a></p>'
      : '<p class="src">Every word above is the National Weather Service&#39;s own. <a href="' + esc(st.official) + '" target="_blank" rel="noopener">See every warning on weather.gov</a></p>') +
    (st.url ? '<div class="sharerow"><a class="btn go" data-fbshare target="_blank" rel="noopener" href="#">Share on Facebook</a><button class="btn ghost" type="button" data-copylink>Copy the link</button></div>' : '') +
    '</article>';
}
/* the short form of a story that a list needs (and the share picture) */
const brief = st => ({ id: st.id, src: st.src, kind: st.kind, label: st.label, by: st.by, time: st.time, title: st.title, teaser: st.teaser, url: st.url });

G.LIWNews = { API, TYPES, story, loadFeed, html, article, brief, when, fbPost, clip, esc, segments, ugc, blocksOf, nice, stormReports };
})(typeof globalThis !== "undefined" ? globalThis : window);
