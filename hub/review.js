// Piets Client Hub - demo review (Dec 6 2026).
// A client signs in and looks at their demo page for a set time (24 hours unless the office says otherwise). They point at any
// part of it and say what is wrong, and list what to add, what to change and what is missing. The office can block the review
// at any moment. Every note goes to the office first. Nothing changes for the client until the owner decides: a fixed page is
// held as "the new version" beside the page the client sees (before and after), and the owner picks which one stays.
import crypto from 'node:crypto';
import fs from 'node:fs';
import nodePath from 'node:path';
import { fileURLToPath } from 'node:url';
import { now, log, tell, tellOffice, notifyOwner } from './core.js';

export const NOTE_KINDS = { spot: 'Page Note', add: 'Add', change: 'Change', missing: 'Missing' };
export const WHATS = ['Text', 'Picture', 'Color or Background', 'Layout', 'Something Else'];
export const NOTE_STATES = { new: 'New', approved: 'Approved', declined: 'Declined', done: 'Done' };
export const STATE_NAME = { open: 'Open', closed: 'Not Open Yet', ended: 'Time Is Up', blocked: 'Blocked', paused: 'Paused' };
export const MAX_HTML = 3000000;
const MAX_NOTES = 200;
const clip = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const looksLikePage = (h) => /<(html|body|main|section|div|header)\b/i.test(h);

export function demoState(d, at = Date.now()) {
  if (d.blocked) return 'blocked';
  if (!d.open_until) return 'closed';
  return new Date(d.open_until).getTime() > at ? 'open' : 'ended';
}
/** The owner's rule (Jan 2 2027): a paused account shuts every demo of theirs the same second it pauses (day 14 late, or paused by the office),
 *  like a block. Billing and Support stay open, and paying opens the demos again where time is left. The office always sees the demo's own state. */
export async function accountPaused(db, userId) { const u = await db.get('SELECT status, archived FROM users WHERE id = ?', [Number(userId)]); return !u || !!u.archived || u.status === 'paused'; }
/** What the CLIENT sees of a demo's state: an open demo of a paused account reads Paused. */
const pausedFace = (m, paused) => (paused && m.state === 'open' ? { ...m, state: 'paused', state_name: STATE_NAME.paused } : m);
const meta = (d, more = {}) => ({ id: d.id, user_id: d.user_id, title: d.title, version: d.version, state: demoState(d), state_name: STATE_NAME[demoState(d)],
  open_until: d.open_until, blocked: !!d.blocked, sent_at: d.sent_at, has_next: !!d.next_html, next_note: d.next_note, next_at: d.next_at, site: d.site || '', seen_at: d.seen_at || null, created_at: d.created_at, ...more });
const forClient = (m) => { const { has_next, next_note, next_at, user_id, seen_at, ...rest } = m; return rest; }; // the client never learns that a new version is waiting
const noteOut = (n) => ({ id: n.id, version: n.version, kind: n.kind, kind_name: NOTE_KINDS[n.kind] || n.kind, what: n.what, spot: n.spot ? JSON.parse(n.spot) : null,
  excerpt: n.excerpt, body: n.body, state: n.state, state_name: NOTE_STATES[n.state] || n.state, created_at: n.created_at, shot: n.shot || '' });
/** Dec 8 2026 (Matt: "note status (New, Doing, Done) the client can see"): what the client reads next to each note. */
export const clientStatus = (n, sentAt) => n.state === 'done' ? 'Done' : n.state === 'approved' ? 'Doing' : n.state === 'declined' ? 'Not Doing' : sentAt && n.created_at <= sentAt ? 'New' : 'Draft';

export const getDemo = (db, id) => db.get('SELECT * FROM demos WHERE id = ? AND archived = 0', [Number(id)]);
export async function demoNotes(db, demoId) { return (await db.all("SELECT * FROM demo_notes WHERE demo_id = ? AND state != 'removed' ORDER BY id", [demoId])).map(noteOut); }
export async function listDemos(db, userId, client = false, paused = false) {
  const out = [];
  for (const d of await db.all('SELECT * FROM demos WHERE user_id = ? AND archived = 0 ORDER BY id DESC', [userId])) {
    const n = await db.get("SELECT COUNT(*) AS n, SUM(CASE WHEN state = 'new' AND created_at <= ? THEN 1 ELSE 0 END) AS fresh FROM demo_notes WHERE demo_id = ? AND state != 'removed'", [d.sent_at || '', d.id]); // new = sent and not decided yet
    const m = meta(d, { notes: n.n || 0, notes_new: n.fresh || 0 });
    out.push(client ? pausedFace(forClient(m), paused) : m);
  }
  return out;
}
/** Every demo with notes still waiting for the owner's call, for the office's Today page. */
export async function demosWaiting(db) {
  return db.all("SELECT d.id, d.title, u.first_name, u.last_name, COUNT(n.id) AS notes_new FROM demos d JOIN users u ON u.id = d.user_id JOIN demo_notes n ON n.demo_id = d.id AND n.state = 'new' AND n.created_at <= d.sent_at WHERE d.archived = 0 AND d.sent_at IS NOT NULL GROUP BY d.id ORDER BY d.sent_at DESC");
}

// ---------- the page itself: served on its own address, boxed in, with the pointing helper added ----------
const SHIM = '<script>try{localStorage.getItem("x")}catch(e){(function(){var m={},s={getItem:function(k){return k in m?m[k]:null},setItem:function(k,v){m[k]=String(v)},removeItem:function(k){delete m[k]},clear:function(){m={}}};try{Object.defineProperty(window,"localStorage",{value:s});Object.defineProperty(window,"sessionStorage",{value:s})}catch(x){}})()}</script>';
const AGENT = '<style id="piets-rv">.piets-hot{outline:3px solid #02D7F5!important;outline-offset:2px!important}html.piets-picking,html.piets-picking *{cursor:crosshair!important}.piets-sel{outline:3px solid #7A3DFF!important;outline-offset:3px!important;box-shadow:0 0 0 7px rgba(122,61,255,.25)!important}.piets-pin{position:absolute;z-index:2147483000;box-sizing:border-box;min-width:26px;height:26px;padding:0 6px;border-radius:13px;background:#7A3DFF;color:#fff;font:700 13px/26px system-ui,sans-serif;text-align:center;box-shadow:0 2px 10px rgba(0,0,0,.45),0 0 0 2px #fff;pointer-events:none}</style>'
  + '<script>(function(){var on=false,hot=null,sel0=null,mute=0,pins=[],D=document,SITE=window.__pietsSite||null,PG=SITE?SITE.page:"";'
  + 'function sel(e){var p=[];while(e&&e.nodeType===1&&e!==D.body&&p.length<8){if(e.id){p.unshift("#"+CSS.escape(e.id));break}var i=1,s=e;while((s=s.previousElementSibling))if(s.tagName===e.tagName)i++;p.unshift(e.tagName.toLowerCase()+":nth-of-type("+i+")");e=e.parentElement}return p.join(">")}'
  + 'function txt(e){var t=(e.getAttribute&&(e.getAttribute("alt")||e.getAttribute("aria-label")))||e.innerText||e.textContent||"";return t.replace(/\\s+/g," ").trim().slice(0,160)}'
  + 'function say(m){m.piets=m.piets||"";try{parent.postMessage(m,"*")}catch(x){}}'
  + 'function over(e){if(!on)return;var t=e.target;if(!t||t.nodeType!==1||t===hot||(t.classList&&t.classList.contains("piets-pin")))return;if(hot)hot.classList.remove("piets-hot");hot=t;hot.classList.add("piets-hot")}'
  + 'function click(e){var t=e.target;if(!t||t.nodeType!==1)return;if(!on){var a=t.closest&&t.closest("a[href]");if(a&&SITE){var u;try{u=new URL(a.href)}catch(x){u=null}var f=u?u.pathname.split("/").pop():"";if(u&&u.pathname.indexOf(SITE.base)===0&&SITE.pages.indexOf(f)>=0){e.preventDefault();if(f===SITE.page&&u.hash){var g0=D.getElementById(u.hash.slice(1));if(g0)g0.scrollIntoView({behavior:"smooth"});return}location.href=SITE.gate+f+u.hash;return}}if(a){var h=a.getAttribute("href")||"";if(h.charAt(0)==="#"){e.preventDefault();var g=h.length>1&&(D.getElementById(h.slice(1))||D.querySelector("[name=\\""+h.slice(1).replace(/"/g,"")+"\\"]"));if(g)g.scrollIntoView({behavior:"smooth"});else scrollTo({top:0,behavior:"smooth"})}else if(!/^(tel:|mailto:|sms:)/i.test(h))e.preventDefault()}return}'
  + 'e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();var d=D.documentElement;if(sel0)sel0.classList.remove("piets-sel");if(hot){hot.classList.remove("piets-hot");hot=null}sel0=t;t.classList.add("piets-sel");var rr=t.getBoundingClientRect();say({piets:"picked",page:PG,sel:sel(t),excerpt:txt(t),tag:t.tagName.toLowerCase(),x:Math.round(e.pageX/Math.max(d.scrollWidth,1)*1000),y:Math.round(e.pageY/Math.max(d.scrollHeight,1)*1000),ox:Math.round((e.clientX-rr.left)/Math.max(rr.width,1)*1000),oy:Math.round((e.clientY-rr.top)/Math.max(rr.height,1)*1000),vw:innerWidth,vh:innerHeight});shot(t)}'
  // Dec 8 2026: a picture of the spot goes with the note (html-to-image, MIT, loaded from the hub's own files only when Highlight is on; it draws the page in this same frame)
  + 'function shot(t){var H=window.htmlToImage;if(!H||!SITE)return;var n=t;while(n.parentElement&&n.parentElement!==D.body&&n!==D.body){var b0=n.getBoundingClientRect();if(b0.width>=360&&b0.height>=200)break;n=n.parentElement}var nb=n.getBoundingClientRect();if(nb.height>2400||nb.width<20){n=t;nb=t.getBoundingClientRect()}var tb=t.getBoundingClientRect(),s0=sel(t),pr=Math.min(2,devicePixelRatio||1);var bg=\"#ffffff\",q=n;while(q){var cb=getComputedStyle(q).backgroundColor;if(cb&&cb!==\"transparent\"&&!/rgba\\([^)]*,\\s*0\\)$/.test(cb)){bg=cb;break}q=q.parentElement}H.toCanvas(n,{pixelRatio:pr,cacheBust:false,backgroundColor:bg,imagePlaceholder:"data:image/gif;base64,R0lGODlhAQABAAAAACw=",filter:function(x){return !(x.classList&&x.classList.contains("piets-pin"))}}).then(function(c){var pad=70,x=Math.max(0,tb.left-nb.left-pad),y=Math.max(0,tb.top-nb.top-pad),w=Math.min(nb.width-x,tb.width+pad*2),h=Math.min(nb.height-y,tb.height+pad*2,1100);var k=Math.min(1,720/Math.max(w,1)),o=D.createElement("canvas");o.width=Math.max(1,Math.round(w*k));o.height=Math.max(1,Math.round(h*k));o.getContext("2d").drawImage(c,x*pr,y*pr,w*pr,h*pr,0,0,o.width,o.height);var u="";try{u=o.toDataURL("image/jpeg",.74)}catch(z){}if(u&&u.length<400000)say({piets:"shot",sel:s0,src:u})}).catch(function(){})}'
  + 'function find(s){try{return s?D.querySelector(s):null}catch(x){return null}}'
  + 'function draw(){Array.prototype.forEach.call(D.querySelectorAll(".piets-pin"),function(p){p.remove()});pins.forEach(function(p){var el=find(p.sel),b=D.createElement("span"),d=D.documentElement,x,y;b.className="piets-pin";b.textContent=p.n;if(el&&(p.ox||p.oy)){var r0=el.getBoundingClientRect();x=r0.left+scrollX+p.ox/1000*r0.width-13;y=r0.top+scrollY+p.oy/1000*r0.height-13}else if(el){var r=el.getBoundingClientRect();x=r.left+scrollX-34;y=r.top+scrollY+Math.min(r.height,46)/2-13;if(x<2){x=2;y=r.top+scrollY-30;if(y<2)y=2}}else{x=p.x/1000*d.scrollWidth-13;y=p.y/1000*d.scrollHeight-13}b.style.left=Math.max(2,x)+"px";b.style.top=Math.max(2,y)+"px";D.body.appendChild(b)})}'
  + 'addEventListener("message",function(e){var m=e.data||{};if(m.piets==="pick"){on=!!m.on;if(on&&SITE&&!window.htmlToImage&&!D.getElementById("piets-hti")){var sc=D.createElement("script");sc.id="piets-hti";sc.src="/hub/hti.js";sc.setAttribute("data-piets","");D.head.appendChild(sc)}D.documentElement.classList.toggle("piets-picking",on);if(!on&&hot){hot.classList.remove("piets-hot");hot=null}}if(m.piets==="pins"){pins=m.pins||[];draw()}if(m.piets==="unpick"&&sel0){sel0.classList.remove("piets-sel");sel0=null}if(m.piets==="lift"&&sel0){var q=sel0.getBoundingClientRect();scrollTo({top:Math.max(0,q.top+scrollY-Math.max(8,(innerHeight-q.height)/2)),behavior:"smooth"})}if(m.piets==="scrollto"){mute=Date.now()+250;scrollTo(0,(Number(m.r)||0)*Math.max(0,D.documentElement.scrollHeight-innerHeight))}if(m.piets==="show"){var el=find(m.sel);if(el){var w=el.getBoundingClientRect();scrollTo({top:Math.max(0,w.top+scrollY-Math.max(8,(innerHeight-w.height)/2)),behavior:"smooth"});el.classList.add("piets-hot");setTimeout(function(){el.classList.remove("piets-hot")},1800)}}});'
  + 'D.addEventListener("mouseover",over,true);D.addEventListener("click",click,true);D.addEventListener("submit",function(e){e.preventDefault()},true);addEventListener("resize",draw);addEventListener("scroll",function(){if(Date.now()<mute)return;var max=D.documentElement.scrollHeight-innerHeight;say({piets:"scroll",r:max>0?scrollY/max:0})},{passive:true});addEventListener("load",function(){draw();say({piets:"ready",page:PG})});say({piets:"ready",page:PG})})();</script>';
/**
 * Edit It Myself (Dec 7 2026): the client clicks any words and types, or clicks a photo and picks a new one. Their page is sent
 * back as a suggested version. Nothing on the demo changes until the owner approves it.
 */
const EDITOR = '<style id="piets-ed">html.piets-editing [contenteditable]:focus{outline:3px dashed #7A3DFF!important;outline-offset:3px}html.piets-editing img{cursor:pointer!important}html.piets-editing img:hover{outline:3px solid #02D7F5!important;outline-offset:2px}</style>'
  + '<script>(function(){var D=document,ed=false,dirty=false;'
  + 'function say(m){try{parent.postMessage(m,"*")}catch(x){}}'
  + 'function sel(e){var p=[];while(e&&e.nodeType===1&&e!==D.body&&p.length<10){if(e.id){p.unshift("#"+CSS.escape(e.id));break}var i=1,s=e;while((s=s.previousElementSibling))if(s.tagName===e.tagName)i++;p.unshift(e.tagName.toLowerCase()+":nth-of-type("+i+")");e=e.parentElement}return p.join(">")}'
  + 'function find(s){try{return s?D.querySelector(s):null}catch(x){return null}}'
  + 'D.addEventListener("click",function(e){if(!ed)return;var t=e.target;if(t&&t.tagName==="IMG"){e.preventDefault();e.stopPropagation();say({piets:"img",sel:sel(t)});return}var a=t&&t.closest&&t.closest("a[href]");if(a){e.preventDefault()}},true);'
  + 'D.addEventListener("input",function(){if(ed&&!dirty){dirty=true;say({piets:"dirty"})}},true);'
  + 'addEventListener("message",function(e){var m=e.data||{};'
  + 'if(m.piets==="edit"){ed=!!m.on;D.documentElement.classList.toggle("piets-editing",ed);if(ed)D.body.setAttribute("contenteditable","true");else D.body.removeAttribute("contenteditable")}'
  + 'if(m.piets==="img-set"){var i=find(m.sel);if(i&&i.tagName==="IMG"&&/^data:image\\/(jpeg|png|webp);base64,/.test(m.src||"")){i.removeAttribute("srcset");var pic=i.parentElement;if(pic&&pic.tagName==="PICTURE")Array.prototype.forEach.call(pic.querySelectorAll("source"),function(x){x.remove()});i.src=m.src;if(!dirty){dirty=true;say({piets:"dirty"})}}}'
  + 'if(m.piets==="grab"){var c=D.documentElement.cloneNode(true);Array.prototype.forEach.call(c.querySelectorAll("script[data-piets],#piets-rv,#piets-ed,.piets-pin"),function(x){x.remove()});'
  + 'Array.prototype.forEach.call(c.querySelectorAll("[contenteditable]"),function(x){x.removeAttribute("contenteditable")});Array.prototype.forEach.call(c.querySelectorAll("[class*=piets-]"),function(x){x.className=String(x.className).split(/\\s+/).filter(function(k){return k.indexOf("piets-")!==0}).join(" ");if(!x.className)x.removeAttribute("class")});'
  + 'c.classList.remove("piets-editing","piets-picking");if(!c.className)c.removeAttribute("class");say({piets:"html",html:"<!DOCTYPE html>\\n"+c.outerHTML})}'
  + '});})();</script>';
/** The page as the reviewer's frame gets it: a small storage stand-in first (the frame is boxed in), the pointing and editing helpers last. Our own scripts are marked, so a client's edited page comes back without them. */
export function framed(html) {
  let h = String(html || ''); const mark = (x) => x.replaceAll('<script>', '<script data-piets>');
  h = /<head[^>]*>/i.test(h) ? h.replace(/<head[^>]*>/i, (m) => m + mark(SHIM)) : mark(SHIM) + h;
  const at = h.toLowerCase().lastIndexOf('</body>'); const tail = mark(AGENT + EDITOR);
  return at >= 0 ? h.slice(0, at) + tail + h.slice(at) : h + tail;
}
/** Demo site files (pictures, fonts, styles, scripts) are parts of a demo's pages, never pages of their own. This one header boxes in a file
 *  that is opened by its own address (a .svg or .xml file can carry script): it runs nothing and gets an empty origin, so it can never act
 *  as the person signed in to the hub. Files loaded BY a page (img, style, font, script) are not touched by it. Sent on /hub-files/ here and
 *  set for /hub-sites/ and /hub-files/ in vercel.json (Jan 2 2027). */
export const FILE_BOX = { 'content-security-policy': 'sandbox' };
export const PAGE_HEADERS = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex',
  // boxed in: its own empty origin (it can never read the hub's sign-in), no network except pictures and fonts, no forms, no pop-ups
  'content-security-policy': "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: https:; font-src data: https:; media-src data: https:" };
const sign = (c, text) => crypto.createHmac('sha256', c.pepper).update(text).digest('hex').slice(0, 40);
/** A pass for one page, good for 30 minutes. who: c (the client; only while the review is open) or o (the office). which: now or next. */
export function pagePass(c, d, who, which = 'now') { // which: now, next, or s<id> (a client's suggested version, office only)
  const exp = Date.now() + 30 * 60000; const text = `${d.id}.${who}.${which}.${exp}`;
  return `${text}.${sign(c, text)}`;
}
export async function pageFor(db, c, pass) {
  const m = /^(\d+)\.(c|o)\.(now|next|s\d+)\.(\d+)\.([0-9a-f]{40})$/.exec(String(pass || ''));
  if (!m || Number(m[4]) < Date.now()) return null;
  const want = sign(c, `${m[1]}.${m[2]}.${m[3]}.${m[4]}`);
  if (!crypto.timingSafeEqual(Buffer.from(want), Buffer.from(m[5]))) return null;
  const d = await getDemo(db, m[1]); if (!d) return null;
  if (m[2] === 'c' && (m[3] !== 'now' || demoState(d) !== 'open' || await accountPaused(db, d.user_id))) return null; // a block, the end of the time or a paused account shuts the page at once
  const sug = m[3][0] === 's' ? await db.get('SELECT html FROM demo_suggestions WHERE id = ? AND demo_id = ?', [Number(m[3].slice(1)), d.id]) : null;
  if (m[3][0] === 's' && m[2] !== 'o') return null;
  const html = m[3] === 'next' ? d.next_html : sug ? sug.html : m[3] === 'now' ? d.html : '';
  return html ? framed(html) : null;
}

// ---------- demo sites (Dec 7 2026): a whole website, every page, its film and pictures ----------
// The pages live in hub/sites/<key>/ and are only ever served through a signed pass (below). The pictures, film frames, fonts,
// styles and scripts are copied at build time to /hub-sites/<key>/ (a long random key), so they load fast from the website's
// own file host; without the pages they are just pictures.
const SITES_DIR = nodePath.join(nodePath.dirname(fileURLToPath(import.meta.url)), 'sites');
let upSites = []; // sites the owner uploaded in the office (kept in the database), refreshed on every request
export function listSites() {
  let disk = []; try { disk = (JSON.parse(fs.readFileSync(nodePath.join(SITES_DIR, 'sites.json'), 'utf8')).sites || []); } catch { disk = []; }
  return [...upSites, ...disk].filter((x) => /^[a-z0-9-]{8,80}$/.test(x.key));
}
export async function loadSites(db) {
  try { upSites = (await db.all("SELECT key, title, start, pages, state FROM hub_sites WHERE state IN ('ready', 'archived', 'replaced') ORDER BY created_at DESC")).map((r) => ({ key: r.key, title: r.title, start: r.start || 'index.html', pages: JSON.parse(r.pages || '[]'), uploaded: true, state: r.state })); } catch { upSites = []; }
  return upSites;
}
// ---------- the owner uploads any demo website (a folder or a .zip), Dec 7 2026 ----------
const MIME = { html: 'text/html; charset=utf-8', htm: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', ico: 'image/x-icon', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf', mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', wav: 'audio/wav', txt: 'text/plain; charset=utf-8', xml: 'application/xml', glb: 'model/gltf-binary', gltf: 'model/gltf+json', bin: 'application/octet-stream', wasm: 'application/wasm', md: 'text/plain; charset=utf-8', pdf: 'application/pdf' };
const MEDIA = /\.(mp4|webm|m4v|mov|mp3|m4a|wav|ogg)$/i; // played in pieces, so these may be big (up to about 80 MB)
const mimeOf = (p) => MIME[String(p).split('.').pop().toLowerCase()] || 'application/octet-stream';
const cleanPath = (p) => { const s = String(p || '').replace(/\\/g, '/').replace(/^\/+/, ''); return s && s.length <= 300 && !s.split('/').some((x) => !x || x === '.' || x === '..') && /^[\w .()@+,&'-]+(\/[\w .()@+,&'-]+)*$/.test(s) ? s : ''; };
export async function uploadStart(db, actor, b) {
  const title = clip(b.title, 80); if (!title) return { ok: false, error: 'Give the demo a name.' };
  const key = (title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'demo') + '-' + crypto.randomBytes(10).toString('hex');
  const old = b.replaces ? await db.get("SELECT key, version FROM hub_sites WHERE key = ? AND state IN ('ready', 'archived')", [String(b.replaces)]) : null;
  if (b.replaces && !old) return { ok: false, error: 'That demo website was not found. Refresh and try again.' };
  await db.run("INSERT INTO hub_sites (key, title, start, pages, state, created_at, replaces, version) VALUES (?, ?, 'index.html', '[]', 'uploading', ?, ?, ?)", [key, title, now(), old ? old.key : '', old ? (Number(old.version) || 1) + 1 : 1]);
  await log(db, actor.id, null, old ? 'demo website newer version upload started' : 'demo website upload started', title);
  return { ok: true, key };
}
export async function uploadFile(db, key, b) {
  const site = await db.get("SELECT key FROM hub_sites WHERE key = ? AND state = 'uploading'", [String(key)]); if (!site) return { ok: false, status: 404, error: 'Start the upload again.' };
  const path = cleanPath(b.path); if (!path) return { ok: false, error: 'A file name was not allowed: ' + String(b.path || '').slice(0, 80) };
  const data = String(b.data || ''); if (!/^[A-Za-z0-9+/]*={0,2}$/.test(data) || data.length > 750000) return { ok: false, error: 'That part of the file could not be read.' };
  const seq = Math.trunc(Number(b.seq) || 0); if (seq < 0 || seq > (MEDIA.test(path) ? 160 : 8)) return { ok: false, error: 'That file is too big: ' + path };
  const bytes = Buffer.from(data, 'base64').length;
  await db.run('DELETE FROM hub_site_files WHERE key = ? AND path = ? AND seq = ?', [site.key, path, seq]);
  await db.run('INSERT INTO hub_site_files (key, path, seq, bytes, data, created_at) VALUES (?, ?, ?, ?, ?, ?)', [site.key, path, seq, bytes, data, now()]);
  return { ok: true };
}
export async function uploadDone(db, actor, key) {
  const site = await db.get("SELECT * FROM hub_sites WHERE key = ? AND state = 'uploading'", [String(key)]); if (!site) return { ok: false, status: 404, error: 'Start the upload again.' };
  const files = (await db.all('SELECT DISTINCT path FROM hub_site_files WHERE key = ?', [site.key])).map((r) => r.path);
  const pages = files.filter((p) => !p.includes('/') && /\.html?$/i.test(p)).sort((a, b) => (a === 'index.html' ? -1 : b === 'index.html' ? 1 : a.localeCompare(b)));
  if (!pages.includes('index.html')) return { ok: false, error: 'The website needs an index.html page at the top of the folder or .zip.' };
  const nice = (f) => (f === 'index.html' ? 'Home' : f.replace(/\.html?$/i, '').replace(/[-_]+/g, ' ').replace(/\b\w/g, (x) => x.toUpperCase()));
  const named = [];
  for (const f of pages) {
    const html = await fileText(db, site.key, f); const t = /<title>([^<]*)<\/title>/i.exec(html || '');
    const part = t ? t[1].split(/\s[|·–-]\s/)[0].trim() : '';
    named.push({ file: f, name: f === 'index.html' || !part || part.length > 40 ? nice(f) : part });
  }
  await db.run("UPDATE hub_sites SET pages = ?, state = 'ready' WHERE key = ?", [JSON.stringify(named), site.key]);
  if (site.replaces) { // the newer upload takes over every demo on the old one; the old one is kept as a version, never deleted
    await db.run("UPDATE hub_sites SET state = 'replaced' WHERE key = ?", [site.replaces]);
    const moved = await db.run('UPDATE demos SET site = ?, updated_at = ? WHERE site = ?', [site.key, now(), site.replaces]);
    await log(db, actor.id, null, 'demo website replaced by a newer upload', `${site.title}: version ${site.version}, ${moved.changes || 0} demo(s) moved`);
  }
  await log(db, actor.id, null, 'demo website uploaded', `${site.title}: ${files.length} files, ${pages.length} pages`);
  await loadSites(db);
  return { ok: true, key: site.key, files: files.length, pages: named.length };
}
async function fileBytes(db, key, path) {
  const rows = await db.all('SELECT data FROM hub_site_files WHERE key = ? AND path = ? ORDER BY seq', [key, path]);
  return rows.length ? Buffer.concat(rows.map((r) => Buffer.from(String(r.data), 'base64'))) : null;
}
async function fileText(db, key, path) { const b = await fileBytes(db, key, path); return b ? b.toString('utf8') : null; }
/** A picture, font, style or script of an uploaded site. Pages (.html) never come this way: only through the signed pass. */
export async function siteFile(db, key, path, range) {
  let p; try { p = cleanPath(decodeURIComponent(String(path || '')).split('?')[0]); } catch { return null; }
  if (!p || /\.html?$/i.test(p)) return null;
  const ok = await db.get("SELECT key FROM hub_sites WHERE key = ? AND state IN ('ready', 'archived', 'replaced')", [String(key)]); if (!ok) return null;
  const parts = await db.all('SELECT seq, bytes FROM hub_site_files WHERE key = ? AND path = ? ORDER BY seq', [ok.key, p]); if (!parts.length) return null;
  const total = parts.reduce((n, x) => n + Number(x.bytes || 0), 0); const mime = mimeOf(p);
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(range || '').trim());
  if (!m && total <= 4000000) return { body: await fileBytes(db, ok.key, p), mime, total };
  // a video or a big file: send about 3 MB at a time (the website host answers up to 4.5 MB), the player asks for the next piece
  let start = m ? (m[1] === '' ? Math.max(0, total - Number(m[2] || 0)) : Number(m[1])) : 0;
  if (!(start < total)) return { status: 416, total, mime };
  let at = 0; const want = []; let first = -1; let size = 0;
  for (const x of parts) { const n = Number(x.bytes || 0); if (first < 0 && start < at + n) first = at; if (first >= 0 && size < 3000000) { want.push(x.seq); size += n; } at += n; }
  const rows = await db.all(`SELECT data FROM hub_site_files WHERE key = ? AND path = ? AND seq IN (${want.map(() => '?').join(',')}) ORDER BY seq`, [ok.key, p, ...want]);
  const buf = Buffer.concat(rows.map((r) => Buffer.from(String(r.data), 'base64')));
  let end = first + buf.length - 1; if (m && m[1] !== '' && m[2] !== '') end = Math.min(end, Number(m[2]));
  return { status: 206, body: buf.subarray(start - first, end - first + 1), mime, total, start, end };
}
export const siteOf = (key) => listSites().find((x) => x.key === key) || null;
/** Manage Demo Sites (Dec 8 2026): every demo website, its versions, which client has it and when they last looked. Nothing is ever deleted. */
export async function manageSites(db) {
  await loadSites(db);
  const rows = await db.all("SELECT s.key, s.title, s.state, s.created_at, s.replaces, s.version, (SELECT COUNT(DISTINCT path) FROM hub_site_files f WHERE f.key = s.key) AS files, (SELECT SUM(bytes) FROM hub_site_files f WHERE f.key = s.key) AS bytes FROM hub_sites s WHERE s.state != 'uploading' ORDER BY s.created_at DESC");
  const disk = listSites().filter((x) => !x.uploaded).map((x) => ({ key: x.key, title: x.title, state: 'ready', created_at: null, replaces: '', version: 1, files: null, bytes: null, built_in: true }));
  const out = [];
  for (const s of [...rows, ...disk]) {
    const demos = await db.all("SELECT d.id, d.title, d.open_until, d.blocked, d.seen_at, d.sent_at, u.id AS user_id, u.first_name, u.last_name, u.company FROM demos d JOIN users u ON u.id = d.user_id WHERE d.site = ? AND d.archived = 0 ORDER BY d.id DESC", [s.key]);
    out.push({ ...s, pages: (siteOf(s.key)?.pages || []).length, demos: demos.map((d) => ({ id: d.id, title: d.title, state: demoState(d), state_name: STATE_NAME[demoState(d)], open_until: d.open_until, seen_at: d.seen_at, sent_at: d.sent_at, user_id: d.user_id, client: `${d.first_name || ''} ${d.last_name || ''}`.trim() + (d.company ? `, ${d.company}` : '') })) });
  }
  // older versions sit under the site that replaced them
  const byKey = new Map(out.map((x) => [x.key, x]));
  for (const x of out) { let k = x.replaces; x.older = []; while (k && byKey.has(k)) { const o = byKey.get(k); x.older.push({ key: o.key, title: o.title, version: o.version, created_at: o.created_at, files: o.files }); k = o.replaces; } }
  return out.filter((x) => x.state !== 'replaced');
}
export async function renameSite(db, actor, key, title) {
  const t = clip(title, 80); if (!t) return { ok: false, error: 'Give the demo website a name.' };
  const r = await db.run("UPDATE hub_sites SET title = ? WHERE key = ? AND state != 'uploading'", [t, String(key)]);
  if (!r.changes) return { ok: false, status: 404, error: 'Built-in demo websites keep their name. Upload it again to rename it.' };
  await log(db, actor.id, null, 'demo website renamed', t); await loadSites(db); return { ok: true };
}
export async function archiveSite(db, actor, key, on) {
  const r = await db.run(`UPDATE hub_sites SET state = ? WHERE key = ? AND state = ?`, [on ? 'archived' : 'ready', String(key), on ? 'ready' : 'archived']);
  if (!r.changes) return { ok: false, status: 404, error: 'That demo website was not found.' };
  await log(db, actor.id, null, on ? 'demo website archived' : 'demo website back in the list', String(key)); await loadSites(db); return { ok: true };
}
/** One switch for all of a client's demos (Dec 8 2026). Off blocks every demo of theirs at once; On lets them back in where time is left. */
export async function clientDemosOnOff(db, actor, userId, on) {
  await db.run('UPDATE users SET demos_off = ? WHERE id = ?', [on ? 0 : 1, Number(userId)]);
  const r = await db.run('UPDATE demos SET blocked = ?, updated_at = ? WHERE user_id = ? AND archived = 0', [on ? 0 : 1, now(), Number(userId)]);
  await log(db, actor.id, Number(userId), on ? 'all demos turned on' : 'all demos turned off', `${r.changes || 0} demo(s)`);
  return { ok: true, count: r.changes || 0 };
}
const siteFiles = (site) => (site.pages || []).map((pg) => pg.file);
/** A pass for a whole demo site, carried in the page address. c: the client (the review must be open on every page load), o: the office. */
export function sitePass(c, d, who) {
  const exp = Date.now() + 6 * 3600000; const text = `${d.id}.${who}.site.${exp}`;
  return `${d.id}.${who}.${exp}.${sign(c, text)}`;
}
export const siteGate = (pass) => `/api/hub?__p=site/${pass}/`;
const SITE_CSP = (origin) => `sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline' ${origin}; style-src 'unsafe-inline' ${origin}; img-src data: blob: ${origin}; font-src data: ${origin}; media-src data: blob: ${origin}; connect-src ${origin}; worker-src blob: ${origin}; base-uri ${origin}; form-action 'none'`;
/** One page of a demo site, with the pointing helper added. Null when the pass is wrong or old, or the review is not open. */
export async function sitePage(db, c, pass, file, origin) {
  const m = /^(\d+)\.(c|o)\.(\d+)\.([0-9a-f]{40})$/.exec(String(pass || ''));
  if (!m || Number(m[3]) < Date.now()) return null;
  const want = sign(c, `${m[1]}.${m[2]}.site.${m[3]}`);
  if (!crypto.timingSafeEqual(Buffer.from(want), Buffer.from(m[4]))) return null;
  const d = await getDemo(db, m[1]); if (!d || !d.site) return null;
  if (m[2] === 'c' && (demoState(d) !== 'open' || await accountPaused(db, d.user_id))) return null; // a block, the end of the time or a paused account shuts every page at once
  const site = siteOf(d.site); if (!site) return null;
  const f = String(file || site.start || 'index.html');
  if (!siteFiles(site).includes(f)) return null; // only the site's own pages, by name
  let html; if (site.uploaded) html = await fileText(db, site.key, f); else { try { html = fs.readFileSync(nodePath.join(SITES_DIR, site.key, f), 'utf8'); } catch { html = null; } }
  if (html == null) return null;
  const base = site.uploaded ? `/hub-files/${site.key}/` : `/hub-sites/${site.key}/`;
  const info = `<script data-piets>window.__pietsSite=${JSON.stringify({ base, gate: siteGate(pass), page: f, pages: siteFiles(site) }).replace(/</g, '\\u003c')};</script>`;
  const mark = (x) => x.replaceAll('<script>', '<script data-piets>');
  const top = `<base href="${base}">` + mark(SHIM) + info;
  html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (h) => h + top) : top + html;
  const at = html.toLowerCase().lastIndexOf('</body>'); const tail = mark(AGENT);
  html = at >= 0 ? html.slice(0, at) + tail + html.slice(at) : html + tail;
  return { body: html, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'content-security-policy': SITE_CSP(origin) } };
}
const siteInfo = (c, d, who) => { const site = siteOf(d.site); return site ? { site_url: siteGate(sitePass(c, d, who)), site_start: site.start || 'index.html', site_pages: site.pages } : {}; };

/** Dec 7 2026: a site that names its client gets a ready demo by itself (once): the client, the demo, 24 hours open, a link and a code.
 *  The link and code go to the server log only (Vercel > Logs), never to a page. Nothing is sent to anyone. */
export async function seedSiteDemos(db, c) {
  for (const site of listSites().filter((x) => x.client && x.client.first_name)) {
    if (await db.get('SELECT id FROM demos WHERE site = ? LIMIT 1', [site.key])) continue;
    const owner = (await db.get("SELECT * FROM users WHERE role = 'owner' AND archived = 0 ORDER BY id LIMIT 1")) || { id: null };
    const t = now(); const k = site.client;
    let u = await db.get("SELECT * FROM users WHERE role = 'client' AND first_name = ? AND last_name = ? AND archived = 0", [k.first_name, k.last_name || '']);
    if (!u) { const r = await db.run("INSERT INTO users (role, first_name, last_name, company, phone, email, created_at, updated_at) VALUES ('client', ?, ?, ?, '', '', ?, ?)", [k.first_name, k.last_name || '', k.company || '', t, t]); u = { id: r.id }; }
    const made = await addDemo(db, owner, u.id, { site: site.key }); if (!made.ok) continue;
    const opened = await openDemo(db, c, owner, await getDemo(db, made.id), 24);
    console.log(`[hub] DEMO READY ${site.title} for ${k.first_name} ${k.last_name || ''}: ${opened.link} code ${opened.code}`);
  }
}

// ---------- the office ----------
export async function addDemo(db, actor, userId, b) {
  const site = b.site ? siteOf(String(b.site)) : null;
  if (b.site && !site) return { ok: false, error: 'Pick a demo site from the list.' };
  const title = clip(b.title, 80) || (site ? site.title : '') || 'Website Demo'; const html = site ? '' : String(b.html || '');
  if (!site && !looksLikePage(html)) return { ok: false, error: 'Pick a demo site, or a demo page (one .html file).' };
  if (html.length > MAX_HTML) return { ok: false, error: 'That page is too big (3 MB at most). Make its pictures smaller and try again.' };
  const t = now();
  const off = (await db.get('SELECT demos_off FROM users WHERE id = ?', [userId]))?.demos_off ? 1 : 0; // the client's demos are switched off: a new one starts blocked too
  const r = await db.run('INSERT INTO demos (user_id, title, html, site, blocked, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [userId, title, html, site ? site.key : '', off, t, t]);
  await log(db, actor.id, userId, 'demo added', title);
  return { ok: true, id: r.id };
}
export async function openDemo(db, c, actor, d, hours = 24) {
  hours = Math.min(168, Math.max(1, Math.round(Number(hours) || 24)));
  const from = demoState(d) === 'open' ? new Date(d.open_until).getTime() : Date.now();
  const until = new Date(from + hours * 3600000).toISOString();
  await db.run('UPDATE demos SET open_until = ?, blocked = 0, reminded_at = NULL, updated_at = ? WHERE id = ?', [until, now(), d.id]); // a new window gets its own reminder
  await log(db, actor.id, d.user_id, 'demo review opened', `${d.title}: ${hours} hours`);
  // Dec 7 2026: the owner sends the link and the code himself (no texts or emails needed). A first opening makes them; later ones keep the same link and code.
  const live = await db.get('SELECT id FROM demo_links WHERE demo_id = ? AND revoked = 0 AND code_hash != ?', [d.id, '']);
  return { ok: true, open_until: until, ...(live ? {} : await newCode(db, c, actor, d)) };
}
/** A fresh link and a 6-digit code. Every older link for this demo stops working. The code is shown once and kept only as a fingerprint. */
export async function newCode(db, c, actor, d) {
  await db.run('UPDATE demo_links SET revoked = 1 WHERE demo_id = ?', [d.id]);
  const t = crypto.randomBytes(18).toString('base64url'); const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  await db.run('INSERT INTO demo_links (demo_id, user_id, token_hash, code_hash, created_at) VALUES (?, ?, ?, ?, ?)', [d.id, d.user_id, crypto.createHash('sha256').update(t + c.pepper).digest('hex'), codeHash(c, code), now()]);
  await log(db, actor.id, d.user_id, 'demo link and code made', d.title);
  return { link: `${c.base}/hub/review/${t}`, code };
}
export const codeHash = (c, code) => crypto.createHmac('sha256', c.pepper).update('demo-code:' + String(code)).digest('hex');
export async function blockDemo(db, actor, d, on) {
  await db.run('UPDATE demos SET blocked = ?, updated_at = ? WHERE id = ?', [on ? 1 : 0, now(), d.id]);
  await log(db, actor.id, d.user_id, on ? 'demo review blocked' : 'demo review allowed again', d.title);
  return { ok: true };
}
export async function decideNote(db, actor, noteId, state) {
  if (!['approved', 'declined', 'done', 'new'].includes(state)) return { ok: false, error: 'Pick approve, decline or done.' };
  const n = await db.get("SELECT * FROM demo_notes WHERE id = ? AND state != 'removed'", [Number(noteId)]);
  if (!n) return { ok: false, status: 404, error: 'Not found.' };
  await db.run('UPDATE demo_notes SET state = ?, decided_at = ? WHERE id = ?', [state, now(), n.id]);
  return { ok: true, demo_id: n.demo_id };
}
/** The fixed page waits beside the one the client sees. The client sees nothing new until the owner says so. */
export async function proposeNext(db, actor, d, b) {
  const html = String(b.html || '');
  if (!looksLikePage(html)) return { ok: false, error: 'Pick the fixed page (one .html file).' };
  if (html.length > MAX_HTML) return { ok: false, error: 'That page is too big (3 MB at most).' };
  if (d.next_html) await db.run('INSERT INTO demo_old (demo_id, version, why, html, created_at) VALUES (?, ?, ?, ?, ?)', [d.id, d.version, 'replaced before a decision', d.next_html, now()]);
  await db.run('UPDATE demos SET next_html = ?, next_note = ?, next_at = ?, updated_at = ? WHERE id = ?', [html, String(b.note || '').trim().slice(0, 800), now(), now(), d.id]);
  await log(db, actor.id, d.user_id, 'demo new version waiting', d.title);
  return { ok: true };
}
/** The owner's call. Either way the page that loses is kept in demo_old, never thrown away. */
export async function decideNext(db, actor, d, use) {
  if (!d.next_html) return { ok: false, error: 'No new version is waiting.' };
  const t = now();
  if (use) {
    await db.run('INSERT INTO demo_old (demo_id, version, why, html, created_at) VALUES (?, ?, ?, ?, ?)', [d.id, d.version, 'replaced by a new version', d.html, t]);
    await db.run("UPDATE demos SET html = next_html, version = version + 1, next_html = '', next_note = '', next_at = NULL, updated_at = ? WHERE id = ?", [t, d.id]);
    await db.run("UPDATE demo_notes SET state = 'done', decided_at = ? WHERE demo_id = ? AND state = 'approved'", [t, d.id]);
    await log(db, actor.id, d.user_id, 'demo new version in use', `${d.title}: version ${d.version + 1}`);
  } else {
    await db.run('INSERT INTO demo_old (demo_id, version, why, html, created_at) VALUES (?, ?, ?, ?, ?)', [d.id, d.version, 'new version turned down', d.next_html, t]);
    await db.run("UPDATE demos SET next_html = '', next_note = '', next_at = NULL, updated_at = ? WHERE id = ?", [t, d.id]);
    await log(db, actor.id, d.user_id, 'demo new version turned down', d.title);
  }
  return { ok: true };
}
export async function officeView(db, c, d) {
  const u = await db.get('SELECT id, first_name, last_name, company, phone, email FROM users WHERE id = ?', [d.user_id]);
  const sugs = (await db.all('SELECT s.id, s.state, s.note, s.created_at, u.first_name, u.last_name FROM demo_suggestions s LEFT JOIN users u ON u.id = s.by_id WHERE s.demo_id = ? ORDER BY s.id DESC LIMIT 10', [d.id]))
    .map((x) => ({ id: x.id, state: x.state, note: x.note, created_at: x.created_at, by: `${x.first_name || ''} ${x.last_name || ''}`.trim(), page: pagePass(c, d, 'o', 's' + x.id) }));
  return { ok: true, demo: meta(d), client: u, client_paused: await accountPaused(db, d.user_id), suggestions: sugs, notes: (await demoNotes(db, d.id)).map((n) => ({ ...n, sent: !!(d.sent_at && n.created_at <= d.sent_at) })), page: d.site ? '' : pagePass(c, d, 'o', 'now'), next_page: d.next_html ? pagePass(c, d, 'o', 'next') : '', ...(d.site ? siteInfo(c, d, 'o') : {}), has_code: !!(await db.get('SELECT id FROM demo_links WHERE demo_id = ? AND revoked = 0 AND code_hash != ?', [d.id, ''])), kinds: NOTE_KINDS, whats: WHATS };
}
/** What a reseller sees of a demo of one of their own clients (Jan 2 2027): the page the client sees and the client's notes, to read.
 *  Never the new version that waits for the owner's call, never a client's own edited version, and nothing to decide: every note is still the owner's call. */
export const forReseller = (m) => { const { has_next, next_note, next_at, ...rest } = m; return { ...rest, has_next: false }; };
export async function resellerView(db, c, d) {
  const u = await db.get('SELECT id, first_name, last_name, company, phone FROM users WHERE id = ?', [d.user_id]);
  return { ok: true, demo: forReseller(meta(d)), client: u, client_paused: await accountPaused(db, d.user_id), suggestions: [],
    notes: (await demoNotes(db, d.id)).map((n) => ({ ...n, sent: !!(d.sent_at && n.created_at <= d.sent_at) })), page: d.site ? '' : pagePass(c, d, 'o', 'now'), next_page: '', ...(d.site ? siteInfo(c, d, 'o') : {}),
    has_code: !!(await db.get('SELECT id FROM demo_links WHERE demo_id = ? AND revoked = 0 AND code_hash != ?', [d.id, ''])), kinds: NOTE_KINDS, whats: WHATS };
}

// ---------- the client ----------
const CLOSED = 'This review is closed. Call or text 631-871-5957.';
export async function clientView(db, c, d, paused = false) {
  const open = demoState(d) === 'open' && !paused; // a paused account: closed, no page pass, no notes, until the bill is paid
  if (open) await db.run('UPDATE demos SET seen_at = ? WHERE id = ?', [now(), d.id]); // the office sees when the client last looked
  const notes = open ? (await demoNotes(db, d.id)).map((n) => ({ id: n.id, kind: n.kind, kind_name: n.kind_name, what: n.what, spot: n.spot, excerpt: n.excerpt, body: n.body, created_at: n.created_at, status: clientStatus(n, d.sent_at), mine: n.state === 'new' && !(d.sent_at && n.created_at <= d.sent_at) })) : [];
  const mine = (await db.get("SELECT COUNT(*) AS n FROM demo_suggestions WHERE demo_id = ? AND state = 'new'", [d.id])).n;
  return { ok: true, demo: pausedFace(forClient(meta(d)), paused), closed: !open, paused: !!paused, notes, page: open && !d.site ? pagePass(c, d, 'c', 'now') : '', ...(open && d.site ? siteInfo(c, d, 'c') : {}), kinds: NOTE_KINDS, whats: WHATS, my_versions: mine };
}
export async function addNote(db, user, d, b) {
  if (demoState(d) !== 'open') return { ok: false, status: 403, error: CLOSED };
  const kind = NOTE_KINDS[b.kind] ? b.kind : ''; const body = String(b.body || '').trim().slice(0, 1000);
  if (!kind) return { ok: false, error: 'Pick what kind of note this is.' };
  if (body.length < 3) return { ok: false, error: 'Tell us a little more. A few words is enough.' };
  if ((await db.get('SELECT COUNT(*) AS n FROM demo_notes WHERE demo_id = ?', [d.id])).n >= MAX_NOTES) return { ok: false, error: 'That is a lot of notes. Send these first, or call us.' };
  const s = kind === 'spot' && b.spot && typeof b.spot === 'object' ? b.spot : null;
  const k1 = (v) => Math.max(0, Math.min(1000, Math.round(Number(v) || 0))); const px = (v) => Math.max(0, Math.min(10000, Math.round(Number(v) || 0)));
  // Dec 8 2026: the pin keeps its spot inside the element (ox, oy per mille of the element), so it stays put on any screen size; the page and the screen it was made on are kept
  const spot = s ? JSON.stringify({ page: clip(s.page, 60), sel: clip(s.sel, 300), x: k1(s.x), y: k1(s.y), ox: k1(s.ox), oy: k1(s.oy), vw: px(s.vw), vh: px(s.vh), fw: px(s.fw), dev: s.dev === 'phone' ? 'phone' : 'computer', tag: clip(s.tag, 12) }) : '';
  const shot = kind === 'spot' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(String(b.shot || '')) && String(b.shot).length <= 400000 ? String(b.shot) : '';
  const r = await db.run('INSERT INTO demo_notes (demo_id, version, kind, what, spot, excerpt, body, shot, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [d.id, d.version, kind, kind === 'spot' ? (WHATS.includes(b.what) ? b.what : 'Something Else') : '', spot, kind === 'spot' ? clip(b.excerpt, 160) : '', body, shot, now()]);
  await db.run('UPDATE demos SET updated_at = ? WHERE id = ?', [now(), d.id]); // a new note waits for the next Send (it is newer than sent_at)
  return { ok: true, id: r.id };
}
/** A client can take back a note the office has not decided on yet. It is kept, marked removed. */
export async function removeNote(db, d, noteId) {
  if (demoState(d) !== 'open') return { ok: false, status: 403, error: CLOSED };
  // once a note is sent it is the owner's call: the client can only take back a note that was not sent yet
  const r = await db.run("UPDATE demo_notes SET state = 'removed', decided_at = ? WHERE id = ? AND demo_id = ? AND state = 'new' AND created_at > ?", [now(), Number(noteId), d.id, d.sent_at || '']);
  return r.changes ? { ok: true } : { ok: false, status: 404, error: 'That note is already with Piets.' };
}
/** Edit It Myself: the client's edited page is kept as a suggestion. The owner looks at it beside the demo and decides. */
export async function suggest(db, c, user, d, b) {
  if (demoState(d) !== 'open') return { ok: false, status: 403, error: CLOSED };
  const html = String(b.html || '');
  if (!looksLikePage(html)) return { ok: false, error: 'That did not save. Try again, or call 631-871-5957.' };
  if (html.length > MAX_HTML) return { ok: false, error: 'That is too big to save. Use fewer or smaller photos, or call 631-871-5957.' };
  if ((await db.get("SELECT COUNT(*) AS n FROM demo_suggestions WHERE demo_id = ? AND state = 'new'", [d.id])).n >= 5) return { ok: false, error: 'Piets has 5 of your versions waiting already. Give us a moment to look, or call 631-871-5957.' };
  const r = await db.run('INSERT INTO demo_suggestions (demo_id, by_id, html, note, created_at) VALUES (?, ?, ?, ?, ?)', [d.id, user.id, html, clip(b.note, 400), now()]);
  await log(db, user.id, d.user_id, 'demo version suggested', d.title);
  await tellOffice(db, c, `${`${user.first_name} ${user.last_name}`.trim()} made their own changes to the demo "${d.title}" and saved them as a suggestion. Nothing changes until you decide: ${c.base}/hub/office/demos/${d.id}`, 'demo');
  return { ok: true, id: r.id };
}
/** The owner's call on a client's own version: use it as the waiting new version (Before and After still applies), or turn it down. Both are kept. */
export async function decideSuggestion(db, actor, d, sid, use) {
  const s = await db.get("SELECT * FROM demo_suggestions WHERE id = ? AND demo_id = ? AND state = 'new'", [Number(sid), d.id]);
  if (!s) return { ok: false, status: 404, error: 'That version is not waiting.' };
  if (use) { const r = await proposeNext(db, actor, d, { html: s.html, note: 'The client\'s own edits' + (s.note ? ': ' + s.note : '') }); if (!r.ok) return r; }
  await db.run('UPDATE demo_suggestions SET state = ?, decided_at = ? WHERE id = ?', [use ? 'used' : 'declined', now(), s.id]);
  await log(db, actor.id, d.user_id, use ? 'client version moved to after' : 'client version turned down', d.title);
  return { ok: true };
}
// ---------- sharing: one link per demo, one code, then that demo and nothing else ----------
export async function shareLink(db, c, d) {
  const t = crypto.randomBytes(18).toString('base64url');
  await db.run('INSERT INTO demo_links (demo_id, user_id, token_hash, created_at) VALUES (?, ?, ?, ?)', [d.id, d.user_id, crypto.createHash('sha256').update(t + c.pepper).digest('hex'), now()]);
  return `${c.base}/hub/review/${t}`;
}
export async function linkDemo(db, c, t) {
  if (!/^[\w-]{20,40}$/.test(String(t || ''))) return null;
  const row = await db.get('SELECT * FROM demo_links WHERE token_hash = ? AND revoked = 0', [crypto.createHash('sha256').update(t + c.pepper).digest('hex')]);
  const d = row ? await getDemo(db, row.demo_id) : null; const u = row ? await db.get('SELECT * FROM users WHERE id = ? AND archived = 0', [row.user_id]) : null;
  return d && u ? { d, u, row } : null;
}
/** Reminders before the time runs out: once, when 3 hours or less are left. Runs from the daily timer and from any hub visit. */
export async function remindDemos(db, c) {
  const soon = new Date(Date.now() + 3 * 3600000).toISOString(); const t = now();
  let n = 0;
  for (const d of await db.all('SELECT * FROM demos WHERE archived = 0 AND blocked = 0 AND reminded_at IS NULL AND open_until > ? AND open_until <= ?', [t, soon])) {
    const u = await db.get('SELECT * FROM users WHERE id = ?', [d.user_id]);
    if (u && u.status === 'paused') continue; // a paused account cannot open its demos: no "closes soon" message (it goes out if they pay while time is left)
    await db.run('UPDATE demos SET reminded_at = ? WHERE id = ?', [t, d.id]);
    const left = Math.max(1, Math.round((new Date(d.open_until).getTime() - Date.now()) / 3600000));
    if (u) { await tell(db, c, u, 'Your demo closes soon', `${c.name}: your demo "${d.title}" closes in about ${left} hour${left === 1 ? '' : 's'}. Any notes or changes? Add them now: ${c.base}/hub/demo/${d.id}`, 'demo'); n++; }
  }
  return n;
}
export async function sendNotes(db, c, user, d) {
  if (demoState(d) !== 'open') return { ok: false, status: 403, error: CLOSED };
  const fresh = (await demoNotes(db, d.id)).filter((n) => n.state === 'new' && !(d.sent_at && n.created_at <= d.sent_at)); // only what was added since the last Send
  if (!fresh.length) return { ok: false, error: 'Add at least one note first.' };
  await db.run('UPDATE demos SET sent_at = ?, updated_at = ? WHERE id = ?', [now(), now(), d.id]);
  await log(db, user.id, user.id, 'demo notes sent', `${d.title}: ${fresh.length}`);
  const who = `${user.first_name} ${user.last_name}`.trim() || 'A client';
  const list = fresh.map((n, i) => `${i + 1}. ${n.kind === 'spot' ? n.what : n.kind_name}${n.spot && n.spot.page ? ` (${n.spot.page}${n.spot.vw ? `, ${n.spot.dev === 'phone' ? 'phone' : 'computer'} ${n.spot.vw}x${n.spot.vh}` : ''})` : ''}${n.excerpt ? ` at "${n.excerpt}"` : ''}: ${n.body}`).join('\n');
  const text = `${who} sent ${fresh.length} note${fresh.length === 1 ? '' : 's'} on the demo "${d.title}". Nothing changes until you decide: ${c.base}/hub/office/demos/${d.id}`;
  await notifyOwner(db, c, `Demo notes from ${who}: ${d.title}`, `${text}\n\n${list}`, text);
  return { ok: true, count: fresh.length };
}
