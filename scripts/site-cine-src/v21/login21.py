# login21.py BASE OUT -> the Client Login link in the top bar: on every width nothing in the bar overlaps or leaves the window; pictures at 1440, 1100 and 390; where the link goes
import asyncio, sys, io
from PIL import Image
from playwright.async_api import async_playwright
BASE, OUT = sys.argv[1], sys.argv[2]
JS = '''(shadow) => { const root = shadow ? document.getElementById('p14-top').shadowRoot : document; const top = root.querySelector('header.top, .top'); const vis = e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 2 && r.height > 2 && c.display !== 'none' && c.visibility !== 'hidden' && +c.opacity > .05; };
  const els = ['.brand', '.navwrap .nav', '.tel', '.login21', '.btn.pri'].map(s => [s, top.querySelector(s)]).filter(x => x[1] && vis(x[1])).map(x => [x[0], x[1].getBoundingClientRect()]);
  const bad = []; for (const [s, r] of els) if (r.right > innerWidth + 1 || r.left < -1) bad.push(s + ' outside');
  for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) { const a = els[i][1], b = els[j][1]; if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) bad.push(els[i][0] + ' over ' + els[j][0]); }
  if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('page wider than the window');
  const lg = top.querySelector('.login21'); return { bad, login: !!(lg && vis(lg)), text: lg ? lg.innerText.trim() : '', href: lg ? lg.getAttribute('href') : '' }; }'''
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']); probs = 0; shots = []
        for path, shadow in [('/security-cameras', False), ('/payments-demo', True), ('/blog/', False)]:
            for w in [320, 360, 375, 390, 430, 600, 768, 1024, 1080, 1081, 1100, 1160, 1240, 1241, 1300, 1366, 1400, 1401, 1440, 1600]:
                ctx = await b.new_context(viewport={'width': w, 'height': 760}); pg = await ctx.new_page()
                await pg.goto(BASE + path, wait_until='load'); await pg.wait_for_timeout(1500)
                r = await pg.evaluate(JS, shadow)
                if r['bad'] or not r['login']: probs += 1; print('PROBLEM', path, w, r)
                if path == '/security-cameras' and w in (1440, 1100, 390): shots.append((w, await pg.screenshot(clip={'x': 0, 'y': 0, 'width': w, 'height': 150})))
                if path == '/security-cameras' and w == 1440: print('link:', r['text'], '->', r['href'])
                await ctx.close()
        H = sum(150 for _ in shots) + 12; sheet = Image.new('RGB', (1440, H), (255, 0, 160)); y = 0
        for w, s in shots: sheet.paste(Image.open(io.BytesIO(s)).convert('RGB'), (0, y)); y += 156
        sheet.save(OUT + '/login_bar.png')
        ctx = await b.new_context(viewport={'width': 1280, 'height': 760}); pg = await ctx.new_page(); await pg.goto(BASE + '/security-cameras', wait_until='load'); await pg.wait_for_timeout(1500)
        await pg.click('header.top .login21'); await pg.wait_for_timeout(3000); print('after click:', pg.url.replace(BASE, ''), '|', (await pg.inner_text('body'))[:260].replace('\n', ' | '))
        await pg.screenshot(path=OUT + '/hub_shut.png'); await b.close(); print('login21: 3 pages x 20 widths;', probs, 'problems')
asyncio.run(main())
