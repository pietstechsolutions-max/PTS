import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await (await b.new_context(viewport={'width':1440,'height':760})).new_page()
        await pg.goto(sys.argv[1] + sys.argv[2], wait_until='load'); await pg.wait_for_timeout(2500)
        await pg.evaluate('scrollTo(0, %s)' % sys.argv[3]); await pg.wait_for_timeout(700); await pg.mouse.wheel(0, -260); await pg.wait_for_timeout(1300)
        await pg.hover('header.top .nav a[data-m="svc"]', force=True); await pg.wait_for_timeout(1200)
        await pg.screenshot(path=sys.argv[4], clip={'x':60,'y':60,'width':1320,'height':520})
        info = await pg.evaluate('''() => { const m=[...document.querySelectorAll('.mm-in')].find(x=>x.getBoundingClientRect().height>50); const r=m.getBoundingClientRect(); const els=document.elementsFromPoint(r.left+r.width/2, r.bottom-40).slice(0,8).map(e=>e.tagName+'.'+(e.className||'').toString().slice(0,30)+'['+getComputedStyle(e).position+' z='+getComputedStyle(e).zIndex+']'); return els.join(' > '); }''')
        print(info); await b.close()
asyncio.run(main())
