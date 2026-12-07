#!/usr/bin/env node
// Builds the static site: renders content/blog/*.md → public/blog/<slug>.html,
// regenerates blog index, sitemap.xml and rss.xml. Also (re)generates the
// static marketing pages via ./lib/pages.js so sitemap stays complete.
// Usage: node scripts/build-blog.js   (npm run build)
import { readdirSync, readFileSync, writeFileSync, mkdirSync, statSync, cpSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';
import { SITE, SERVICES, esc, head, banner, nav, footer, breadcrumbLd, slugify, versionAssets, resetAssetVersions } from './lib/site.js';
import { applyShell14 } from './lib/shell14.js';
import { buildPages } from './lib/pages.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT = join(ROOT, 'content', 'blog');
const PUB = join(ROOT, 'public');
const BLOG = join(PUB, 'blog');
mkdirSync(BLOG, { recursive: true });

/* ---- tiny YAML front matter parser (title, description, date, slug, tags, focusKeyword) ---- */
function parseFrontMatter(src) {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { data: {}, body: src };
  const data = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
    if (!kv) continue;
    let v = kv[2].trim();
    if (/^\[.*\]$/.test(v)) v = v.slice(1, -1).split(',').map(s => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
    else v = v.replace(/^["']|["']$/g, '');
    data[kv[1]] = v;
  }
  return { data, body: m[2] };
}

const fmtDate = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
const words = s => s.split(/\s+/).filter(Boolean).length;

marked.use({ gfm: true, headerIds: false, mangle: false });

/* ---- load posts ---- */
const posts = readdirSync(CONTENT).filter(f => f.endsWith('.md')).map(f => {
  const src = readFileSync(join(CONTENT, f), 'utf8');
  const { data, body } = parseFrontMatter(src);
  const slug = data.slug || slugify(f.replace(/\.md$/, ''));
  const html = marked.parse(body);
  const mtime = statSync(join(CONTENT, f)).mtime.toISOString().slice(0, 10);
  return { ...data, slug, tags: Array.isArray(data.tags) ? data.tags : (data.tags ? [data.tags] : []), html, body, file: f,
    readMin: Math.max(1, Math.round(words(body) / 220)), modified: mtime > data.date ? mtime : data.date };
}).sort((a, b) => (a.date < b.date ? 1 : -1));

/* ---- shared blog layout ---- */
function ctaBox() {
  return `<aside class="cta-box"><h3>Want this handled for you?</h3><p>Free demo (in person or video call), references available, and a solution tailored to your place. ${esc(SITE.clientLine)}</p><div class="btn-row"><a class="btn btn-primary" href="tel:${SITE.phoneE164}">Call ${SITE.phone}</a><a class="btn btn-light" href="sms:${SITE.phoneE164}">Text us</a><a class="btn btn-light" href="/#quote">Get a free quote</a></div></aside>`;
}
function authorBox() {
  return `<div class="author"><img src="/assets/brand/logo-mark.png" width="56" height="56" alt="" loading="lazy"><p><strong>${esc(SITE.name)}</strong><br>Low-voltage tech for homes and small businesses — cameras, Wi-Fi, cabling, POS, phones and 24/7 support across Long Island, NYC, the Hudson Valley and the Capital Region. ${esc(SITE.tagline)}</p></div>`;
}
function postCard(p) {
  return `<a class="post-card" href="/blog/${p.slug}.html"><time datetime="${p.date}">${fmtDate(p.date)} · ${p.readMin} min read</time><h3>${esc(p.title)}</h3><p>${esc(p.description)}</p><span>Read more →</span></a>`;
}
function related(p) {
  const score = o => o.tags.filter(t => p.tags.includes(t)).length;
  return posts.filter(o => o.slug !== p.slug).sort((a, b) => score(b) - score(a)).slice(0, 3);
}

function renderPost(p) {
  const path = `/blog/${p.slug}.html`;
  const ld = [
    { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: p.description, datePublished: p.date, dateModified: p.modified,
      image: SITE.url + SITE.banner, url: SITE.url + path, mainEntityOfPage: SITE.url + path, keywords: [p.focusKeyword, ...p.tags].filter(Boolean).join(', '),
      wordCount: words(p.body), author: { '@type': 'Organization', name: SITE.name, url: SITE.url },
      publisher: { '@type': 'Organization', name: SITE.name, logo: { '@type': 'ImageObject', url: SITE.url + '/assets/brand/logo-mark.png' } } },
    breadcrumbLd([{ name: 'Home', path: '/' }, { name: 'Blog', path: '/blog/' }, { name: p.title, path }]),
  ];
  const rel = related(p);
  const body = `${banner()}
${nav('blog')}
<main id="main">
<div class="page-head"><div class="wrap"><nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="/blog/">Blog</a><span>/</span><strong>${esc(p.title)}</strong></nav><h1>${esc(p.title)}</h1><p>${esc(p.description)}</p></div></div>
<section class="section"><div class="wrap">
<article class="article">
  <p class="meta">Published <time datetime="${p.date}">${fmtDate(p.date)}</time> · ${p.readMin} min read · by ${esc(SITE.name)}</p>
  ${p.html}
  ${p.tags.length ? `<ul class="tags" aria-label="Tags">${p.tags.map(t => `<li><a href="/blog/#tag-${slugify(t)}">#${esc(t)}</a></li>`).join('')}</ul>` : ''}
  ${ctaBox()}
  ${authorBox()}
</article>
${rel.length ? `<section class="section" style="padding-bottom:0"><div class="section-head"><div class="eyebrow">Keep reading</div><h2>Related posts</h2></div><div class="grid grid-3">${rel.map(postCard).join('')}</div></section>` : ''}
</div></section>
<section class="section section-soft" id="quote"><div class="wrap"><div class="section-head"><div class="eyebrow">Free quote</div><h2>Ready to talk about your project?</h2><p>Call or text <a href="tel:${SITE.phoneE164}">${SITE.phone}</a>, email <a href="mailto:${SITE.email}">${SITE.email}</a>, or <a href="/#quote">send the quote form</a>. ${esc(SITE.clientLine)}</p></div><div class="btn-row"><a class="btn btn-navy" href="/#quote">Get a free quote</a><a class="btn btn-outline" href="/services.html">See all services</a></div></div></section>
</main>
${footer()}`;
  return head({ title: p.seoTitle || (p.title.length <= 50 ? p.title + ' | Piets Tech' : p.title), description: trimWords(p.description, 158), path, type: 'article', extraLd: ld, published: p.date, modified: p.modified }) + body;
}

function renderIndex() {
  const path = '/blog/';
  const tags = [...new Map(posts.flatMap(p => p.tags).map(t => [slugify(t), t])).values()].sort((a, b) => a.localeCompare(b));
  const ld = [breadcrumbLd([{ name: 'Home', path: '/' }, { name: 'Blog', path }]),
    { '@context': 'https://schema.org', '@type': 'Blog', name: `${SITE.name} Blog`, url: SITE.url + path, blogPost: posts.map(p => ({ '@type': 'BlogPosting', headline: p.title, url: SITE.url + '/blog/' + p.slug + '.html', datePublished: p.date })) }];
  const body = `${banner()}
${nav('blog')}
<main id="main">
<div class="page-head"><div class="wrap"><nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><strong>Blog</strong></nav><h1>Tech tips for New York homes &amp; small businesses</h1><p>Straight answers on cameras, Wi-Fi, cabling, POS and the rest — from the people who install it.</p></div></div>
<section class="section"><div class="wrap">
  <div class="grid grid-3">${posts.map(postCard).join('')}</div>
  ${tags.length ? `<div class="section-head" style="margin-top:2.5rem"><div class="eyebrow">Topics</div></div><ul class="chips">${tags.map(t => `<li id="tag-${slugify(t)}">${esc(t)}</li>`).join('')}</ul>` : ''}
  <p style="margin-top:1.5rem"><a href="/rss.xml">RSS feed</a></p>
</div></section>
<section class="section section-soft" id="quote"><div class="wrap"><div class="section-head"><div class="eyebrow">Free quote</div><h2>Have a project in mind?</h2><p>${esc(SITE.clientLine)} Call or text <a href="tel:${SITE.phoneE164}">${SITE.phone}</a> or <a href="/#quote">request a free quote</a>.</p></div><div class="btn-row"><a class="btn btn-navy" href="/#quote">Get a free quote</a><a class="btn btn-outline" href="sms:${SITE.phoneE164}">Text ${SITE.phone}</a></div></div></section>
</main>
${footer()}`;
  return head({ title: 'Blog — Cameras, Wi-Fi, POS & IT Tips | Piets Tech Solutions', description: 'Practical guides on security cameras, Wi-Fi dead zones, POS costs, cabling and small business IT for Long Island, NYC, Hudson Valley and Capital Region.', path, extraLd: ld }) + body;
}

/* ---- write everything ---- */
const pageFiles = buildPages(PUB);
for (const p of posts) writeFileSync(join(BLOG, `${p.slug}.html`), renderPost(p));
writeFileSync(join(BLOG, 'index.html'), renderIndex());

function trimWords(t, n) { t = String(t || ''); if (t.length <= n) return t; const cut = t.slice(0, n - 1); return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:\s]+$/, '') + '…'; }
const today = new Date().toISOString().slice(0, 10);
    const urls = [
      { loc: '/', priority: '1.0', changefreq: 'weekly' },
      { loc: '/services.html', priority: '0.9', changefreq: 'monthly' },
      { loc: '/plan.html', priority: '0.9', changefreq: 'monthly' },
      { loc: '/commercial.html', priority: '0.8', changefreq: 'monthly' },
      { loc: '/plans.html', priority: '0.8', changefreq: 'monthly' },
      { loc: '/remote-support.html', priority: '0.8', changefreq: 'monthly' },
      { loc: '/about.html', priority: '0.8', changefreq: 'monthly' },
      { loc: '/business-phones.html', priority: '0.8', changefreq: 'monthly' },
      { loc: '/tech-support.html', priority: '0.8', changefreq: 'monthly' },
      { loc: '/websites', priority: '0.8', changefreq: 'monthly' },
      { loc: '/piet-box', priority: '0.8', changefreq: 'monthly' },
      { loc: '/apps', priority: '0.8', changefreq: 'monthly' },
      { loc: '/partners', priority: '0.7', changefreq: 'monthly' },
      ...(SITE.portalLive ? [{ loc: '/portal', priority: '0.5', changefreq: 'yearly' }] : []),
      { loc: '/locations/', priority: '0.7', changefreq: 'monthly' },
      ...pageFiles.filter(f => f.startsWith('locations/') && !f.endsWith('index.html')).map(f => ({ loc: '/' + f, priority: '0.8', changefreq: 'monthly' })),
      { loc: '/blog/', priority: '0.7', changefreq: 'weekly', lastmod: posts[0]?.modified },
      ...posts.map(p => ({ loc: `/blog/${p.slug}.html`, priority: '0.6', changefreq: 'yearly', lastmod: p.modified })),
    ];
writeFileSync(join(PUB, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${SITE.url}${u.loc}</loc><lastmod>${u.lastmod || today}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`).join('\n')}
</urlset>
`);

const cdata = s => `<![CDATA[${String(s).replace(/]]>/g, ']]]]><![CDATA[>')}]]>`;
writeFileSync(join(PUB, 'rss.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>${esc(SITE.name)} Blog</title>
  <link>${SITE.url}/blog/</link>
  <atom:link href="${SITE.url}/rss.xml" rel="self" type="application/rss+xml"/>
  <description>Tech tips on security cameras, Wi-Fi, cabling, POS and IT for New York homes and small businesses.</description>
  <language>en-us</language>
  <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${posts.map(p => `  <item>
    <title>${cdata(p.title)}</title>
    <link>${SITE.url}/blog/${p.slug}.html</link>
    <guid isPermaLink="true">${SITE.url}/blog/${p.slug}.html</guid>
    <pubDate>${new Date(p.date + 'T12:00:00Z').toUTCString()}</pubDate>
    <description>${cdata(p.description)}</description>
    ${p.tags.map(t => `<category>${esc(t)}</category>`).join('')}
  </item>`).join('\n')}
</channel>
</rss>
`);

/* ---- clean URLs: Vercel (cleanUrls:true) and the Node server (extensions:['html']) both serve
   /services for /services.html, and Vercel 308-redirects the .html form. Rewrite every internal
   link, canonical, og:url, sitemap/RSS entry and JSON-LD url so nothing points at a redirect. ---- */
function cleanUrls(s) {
  const site = SITE.url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return s
    .replace(new RegExp(`(${site})?/index\\.html(?=["'#?\\s<])`, 'g'), '$1/')
    .replace(new RegExp(`((?:${site})?/[A-Za-z0-9_\\-/]+?)/index\\.html(?=["'#?\\s<])`, 'g'), '$1/')
    .replace(new RegExp(`((?:${site})?/[A-Za-z0-9_\\-/]+?)\\.html(?=["'#?\\s<])`, 'g'), '$1')
    // trailingSlash:false on Vercel — /blog/ redirects to /blog, so drop trailing slashes (root "/" stays)
    .replace(new RegExp(`((?:${site})?/[A-Za-z0-9_\\-]+(?:/[A-Za-z0-9_\\-]+)*)/(?=["'#?\\s<])`, 'g'), '$1');
}
/* ---- Oct 15 2026: the obsidian look + FieldHQ intake on EVERY page, from one place. ----
   piets-fx.css loads last, piets-fx.js (one ES module: WebGL background, liquid panel, tilt + glow orb,
   terminal fields, magnetic buttons, Lenis) and fieldhq-intake.js (window.sendToFieldHQ) on every .html.
   Pages on the shared shell (main.css) get the full dark theme (fx-theme); pages that wear their own
   shell (Site Studio, Piet Box) get the background + grain only (fx-lite). Remove this block to go back. */
/* Oct 15 2026 (Brain redesign): the site now wears the "Piet's Brain" look (v3.css skin + home-brain.css +
   one brain module on the home page). Two WebGL layers on one page would fight each other and break the
   performance rules, so the piets-fx visual layer is parked: FX_VISUAL = false. fieldhq-intake.js is still
   added to every page. Set FX_VISUAL = true to bring the piets-fx look back (files kept in public/assets/fx). */
const FX_VISUAL = false;
const FX_TAGS = FX_VISUAL
  ? '<link rel="stylesheet" href="/assets/fx/piets-fx.css">\n<script src="/assets/js/fieldhq-intake.js" defer></script>\n<script type="module" src="/assets/fx/piets-fx.js"></script>\n'
  : '<script src="/assets/js/fieldhq-intake.js" defer></script>\n';
function injectFx(html) {
  if (html.includes('/assets/cine/site.js')) return html;   // cinematic pages (scripts/site-cine) carry their own look and scroll
  if (html.includes('/assets/js/fieldhq-intake.js') || html.includes('/assets/fx/piets-fx.js') || !/<\/head>/i.test(html)) return html;
  if (!FX_VISUAL) return html.replace(/<\/head>/i, FX_TAGS + '</head>');
  const mode = /\/assets\/css\/main\.css/.test(html) ? 'fx fx-theme' : 'fx fx-lite';
  html = html.replace(/<html([^>]*)>/i, (m, attrs) => /class="/.test(attrs)
    ? `<html${attrs.replace(/class="([^"]*)"/, (c, v) => `class="${v} ${mode}"`)}>`
    : `<html${attrs} class="${mode}">`);
  return html.replace(/<\/head>/i, FX_TAGS + '</head>');
}
/* FIELDHQ_INTAKE_URL (Vercel env) is written into the one helper file. Empty = not connected yet. */
{
  const fhq = join(PUB, 'assets', 'js', 'fieldhq-intake.js');
  const url = (process.env.FIELDHQ_INTAKE_URL || '').trim();
  if (url && existsSync(fhq)) {
    writeFileSync(fhq, readFileSync(fhq, 'utf8').replace("'__FIELDHQ_INTAKE_URL__'", JSON.stringify(url)));
    console.log('FieldHQ intake URL set');
  }
}
/* v21 (Dec 6 2026): no em or en dashes in the wording of any page (Piets writing rule). Styles and page scripts are left alone;
   the search data blocks (ld+json) are plain wording and get the same rule. One pass at the end of the build covers every page. */
function noDashes(html) {
  const D = '[\u2013\u2014]';
  const title = t => t.replace(new RegExp('\\s+' + D + '\\s+', 'g'), ': ');
  html = html.replace(/<title>([^<]*)<\/title>/gi, (m, t) => '<title>' + title(t) + '</title>')
    .replace(/(<meta[^>]+(?:property|name)="(?:og:title|twitter:title)"[^>]+content=")([^"]*)(")/gi, (m, a, t, z) => a + title(t) + z);
  const fix = t => t
    .replace(/&mdash;|&#8212;|&#x2014;/gi, '\u2014').replace(/&ndash;|&#8211;|&#x2013;/gi, '\u2013')
    .replace(new RegExp('>(\\s*)' + D + '(\\s*)<', 'g'), '>$1-$2<')
    .replace(new RegExp('>(\\s*)' + D + '\\s+', 'g'), '>$1')
    .replace(new RegExp('(\\d)\\s?' + D + '\\s?(\\$?\\d)', 'g'), '$1 to $2')
    .replace(new RegExp('\\s+' + D + '\\s+', 'g'), ', ')
    .replace(/(\w)\u2013(\w)/g, '$1 to $2')
    .replace(new RegExp(D, 'g'), ', ')
    .replace(/ ,/g, ',').replace(/,\s*,/g, ',').replace(/, ([.!?])/g, '$1');
  return html.split(/(<style\b[\s\S]*?<\/style>|<script\b(?![^>]*ld\+json)[\s\S]*?<\/script>)/i).map((part, i) => (i % 2 ? part : fix(part))).join('');
}
function walk(dir) {
  for (const f of readdirSync(dir)) {
    const fp = join(dir, f);
    if (statSync(fp).isDirectory()) walk(fp);
    // .html also gets ?v=<hash> on every /assets/*.css|js link (static pages like piet-box.html and
    // websites.html included) because Vercel caches /assets for a year — see versionAssets in lib/site.js.
    else if (/\.html$/.test(f)) writeFileSync(fp, versionAssets(injectFx(cleanUrls(noDashes(readFileSync(fp, 'utf8'))))));
    else if (/\.xml$/.test(f)) writeFileSync(fp, cleanUrls(readFileSync(fp, 'utf8')));
  }
}
/* ---- v3 site: scripts/site-v3/ is the finished v3 page set (home, services, payments, POS, ghost kitchen,
   fleet, lighting, design studio, financing, apps, Partners, ...) plus its assets. It is laid over public/ just
   before the clean-URL / asset-version pass so v3 pages replace the generated ones. Remove the folder to go back. ---- */
const V3 = join(ROOT, 'scripts', 'site-v3');
if (existsSync(V3)) { cpSync(V3, PUB, { recursive: true, force: true }); console.log('Laid scripts/site-v3 over public'); }
/* ---- Nov 30 2026: cinematic site (scripts/site-cine/) - home + 13 service/company pages with the scroll film,
   laid over v3. Pages it does not include stay v3. Remove the folder to go back. ---- */
const CINE = join(ROOT, 'scripts', 'site-cine');
/* ---- Dec 5 2026 (v16): every tool page gets a front page of the new site (scripts/site-cine/X.html).
   The working tool itself (register, console, wizard, studio) lives on, unchanged, at X-demo.html. ---- */
// v21 (Dec 6 2026): 'websites' and 'design-studio' left this list. Their tools were rebuilt into the new pages themselves (assets/cine/tools21).
const DEMO16 = ['payments', 'piet-box', 'ghost-kitchen', 'apps', 'portal', 'fieldhq',
  'partners', 'fleet', 'financing', 'coverage', 'plan'];   // v16.3 (Dec 5 2026, evening): the last tool pages get fronts of the new site too
const FRONT16_IDS = new Set(['quote', 'demo', 'inside', 'top', 'main', 'apply', 'partner']);
if (existsSync(CINE)) for (const n of DEMO16) {
  const src = join(PUB, n + '.html');
  if (!existsSync(src) || !existsSync(join(CINE, n + '.html'))) continue;
  let h = readFileSync(src, 'utf8');
  h = h.replace(/<meta name="robots"[^>]*>\s*/i, '').replace(/<head>/i, '<head>\n<meta name="robots" content="noindex,follow">');
  writeFileSync(join(PUB, n + '-demo.html'), h);
}
if (existsSync(CINE)) { cpSync(CINE, PUB, { recursive: true, force: true }); console.log('Laid scripts/site-cine over public'); }
/* ---- Dec 5 2026 (v15): the pages site-cine does not include wear its menu bar, footer and one colour (scripts/lib/shell14.js). ---- */
applyShell14(PUB);
/* v16: deep links into a tool (for example /fieldhq.html#console) follow the tool to its -demo page */
{
  const re16 = new RegExp('href="(/?)(' + DEMO16.join('|') + ')\\.html#([A-Za-z0-9_-]+)"', 'g');
  let fixed16 = 0;
  const fix16 = dir => { for (const f of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, f.name);
    if (f.isDirectory()) { if (f.name !== 'assets' && f.name !== 'film') fix16(p); continue; }
    if (!f.name.endsWith('.html')) continue;
    const h = readFileSync(p, 'utf8');
    const o = h.replace(re16, (m, sl, n, frag) => (FRONT16_IDS.has(frag) || !existsSync(join(PUB, n + '-demo.html'))) ? m : (fixed16++, `href="${sl}${n}-demo.html#${frag}"`));
    if (o !== h) writeFileSync(p, o);
  } };
  fix16(PUB); console.log('v16: tool deep links moved to the -demo pages:', fixed16);
  // the two services that got pages of their own join the sitemap that ships (the laid one)
  const sm16 = join(PUB, 'sitemap.xml');
  if (existsSync(sm16)) {
    let x = readFileSync(sm16, 'utf8'); const day16 = new Date().toISOString().slice(0, 10); let add16 = 0;
    for (const n of ['business-phones', 'tech-support']) {
      if (!existsSync(join(PUB, n + '.html')) || x.includes('/' + n + '<') || x.includes('/' + n + '.html<')) continue;
      x = x.replace('</urlset>', `  <url><loc>${SITE.url}/${n}</loc><lastmod>${day16}</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>\n</urlset>`); add16++;
    }
    if (add16) writeFileSync(sm16, x);
    console.log('v16: sitemap entries added:', add16);
  }
}
resetAssetVersions();
walk(PUB);

console.log(`Built ${pageFiles.length} pages, ${posts.length} posts, blog/index.html, sitemap.xml, rss.xml`);
