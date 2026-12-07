# vt21.py BASE -> proves the bar's page-change name is let go after load (so the glass can blur), on a new-style page and a tool page, and comes back for a page change
import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await (await b.new_context(viewport={'width':1440,'height':760})).new_page(); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)[:120]))
        for path, js in [('/security-cameras', "getComputedStyle(document.querySelector('header.top')).viewTransitionName"), ('/payments-demo', "getComputedStyle(document.getElementById('p14-top').shadowRoot.querySelector('.top')).viewTransitionName")]:
            await pg.goto(sys.argv[1] + path, wait_until='load'); await pg.wait_for_timeout(1600)
            print(path, '| name after load:', await pg.evaluate(js))
        await pg.goto(sys.argv[1] + '/security-cameras', wait_until='load'); await pg.wait_for_timeout(1500)
        await pg.evaluate("window.__n=[]; addEventListener('pageswap', e => { try { sessionStorage.setItem('vt21', (e.viewTransition ? 'vt ' : 'no-vt ') + getComputedStyle(document.querySelector('header.top')).viewTransitionName); } catch (x) {} })")
        await pg.click('header.top .nav a[href*="commercial"]'); await pg.wait_for_timeout(2500)
        print('page change | old page at swap:', await pg.evaluate("sessionStorage.getItem('vt21')"), '| new page after:', await pg.evaluate("getComputedStyle(document.querySelector('header.top')).viewTransitionName"), '| url', pg.url.split('/')[-1])
        print('page errors:', errs); await b.close()
asyncio.run(main())
