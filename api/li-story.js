// Long Island Weather & Storm Center: ONE PAGE PER STORY, at its own address (/li-weather-news/<id>).
// It is the website's own page with the story already written into it, so a link pasted on Facebook shows the story's
// headline, first lines and its own share picture, and a person who taps the link lands on the full story on the website.
import { N, client, storyById, cleanId, origin, asset } from './_liw/core.js';

const esc = N.esc;
let shell;
const page = () => (shell ||= asset('public', 'li-weather-site.html').toString('utf8'));
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/-->/g, '--\\u003e');

function build(st, req, missing, late) {
  const c = client(), at = origin(req), url = at + (st ? st.url : '/li-weather-site#news');
  const title = st ? st.title + ' | ' + c.name : 'This story is no longer posted | ' + c.name;
  const desc = st ? (st.teaser || st.label) : 'The newest Long Island weather news is on the News page.';
  const img = st ? at + '/li-weather-share/' + st.id + '.png' : '';
  const head = [
    st ? `<link rel="canonical" href="${esc(url)}">` : '',
    `<meta property="og:site_name" content="${esc(c.name)}">`,
    `<meta property="og:type" content="article">`,
    `<meta property="og:title" content="${esc(st ? st.title : 'Long Island weather news')}">`,
    `<meta property="og:description" content="${esc(desc)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    st ? `<meta property="og:image" content="${esc(img)}">\n<meta property="og:image:type" content="image/png">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta property="og:image:alt" content="${esc(st.title)}">` : '',
    st ? `<meta property="article:published_time" content="${esc(st.time)}">` : '',
    `<meta name="twitter:card" content="summary_large_image">`,
  ].filter(Boolean).join('\n');
  const body = st
    ? N.article(st, c.name) + `<script type="application/json" id="storyData">${json(st)}</script>`
    : `<article class="art"><a class="allnews" href="/li-weather-site#news" data-allnews>All news</a><h1>${missing}</h1><p class="when">Bulletins from the National Weather Service stay up for about a week. The newest ones are on the News page.</p></article>`;
  let h = page();
  h = h.replace(/<title>[^<]*<\/title>/, () => `<title>${esc(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, () => `<meta name="description" content="${esc(desc)}">`)
    .replace('</head>', () => head + '\n</head>')
    .replace('<body data-page="site">', () => `<body data-page="site" class="news reading" data-story="${st ? esc(st.id) : late ? esc(late) + '" data-late="1' : 'gone'}">`)
    .replace('<div class="nread" id="nRead"></div>', () => `<div class="nread" id="nRead">${body}</div>`);
  return h;
}

export default async function handler(req, res) {
  const q = new URL(req.url, 'http://x').searchParams, id = cleanId(q.get('id'));
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('X-Robots-Tag', process.env.LIW_PUBLIC === '1' ? 'all' : 'noindex, nofollow');
  try {
    const st = id ? await storyById(id) : null;
    if (q.get('format') === 'json') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.statusCode = st ? 200 : 404;
      res.setHeader('Cache-Control', st ? 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400' : 'no-store');
      return res.end(JSON.stringify(st ? { ok: true, story: st } : { ok: false, error: 'This story is no longer posted.' }));
    }
    res.statusCode = st ? 200 : 404;
    res.setHeader('Cache-Control', st ? 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400' : 'public, max-age=0, s-maxage=60');
    res.end(build(st, req, 'This story is no longer posted'));
  } catch (e) {
    console.error('li-story', e && e.message);
    // The server could not reach the Weather Service. The page still opens: the reader's own browser asks for the story (news.js).
    res.statusCode = id ? 200 : 502; res.setHeader('Cache-Control', 'no-store');
    res.end(build(null, req, 'Getting the story from the National Weather Service', id));
  }
}
