import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await (await b.new_context(viewport={'width':1440,'height':760})).new_page()
        await pg.goto(sys.argv[1] + sys.argv[2], wait_until='load'); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelector('#ds21, #wb21').scrollIntoView({block:'start'}); scrollBy(0, 500)"); await pg.wait_for_timeout(600); await pg.mouse.wheel(0, -200); await pg.wait_for_timeout(float(sys.argv[3]))
        r = await pg.evaluate('''() => { const out=[]; let e=document.querySelector('header.top .nav'); while(e && e!==document.documentElement){ const c=getComputedStyle(e); out.push((e.tagName+'.'+(e.className||'').toString().slice(0,50))+' | op='+c.opacity+' | vt='+c.viewTransitionName+' | filter='+c.filter+' | wc='+c.willChange+' | bf='+c.backdropFilter.slice(0,30)+' | mask='+c.maskImage.slice(0,20)+' | clip='+c.clipPath+' | blend='+c.mixBlendMode); e=e.parentElement; } const b=getComputedStyle(document.querySelector('header.top'),'::before'); out.push('::before bf='+b.backdropFilter.slice(0,40)+' op='+b.opacity+' bg='+b.backgroundColor); out.push('html class='+document.documentElement.className.slice(0,120)); return out.join('\\n'); }''')
        print(r); await pg.screenshot(path=sys.argv[4], clip={'x':0,'y':0,'width':1440,'height':130}); await b.close()
asyncio.run(main())
