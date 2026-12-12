# cap_signin25.py BASE OUT name[,name...] -> the sign-in screen on each candidate picture, wide and phone.
import asyncio, sys, os
from playwright.async_api import async_playwright
BASE, OUT, NAMES = sys.argv[1], sys.argv[2], sys.argv[3].split(',')
async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        for n in NAMES:
            for W, H in ((1440, 860), (390, 844)):
                ctx = await b.new_context(viewport={'width': W, 'height': H}, is_mobile=W < 600, has_touch=W < 600); pg = await ctx.new_page()
                async def swap(route):
                    r = await route.fetch(); t = await r.text(); await route.fulfill(response=r, body=t.replace("return 'track'", f"return '{n}'"))
                await pg.route('**/field.js', swap)
                await pg.goto(BASE + '/hub', wait_until='load'); await pg.wait_for_selector('#identifier'); await pg.wait_for_timeout(2600)
                await pg.screenshot(path=f'{OUT}/{n}_{W}.png'); await ctx.close()
        await b.close()
asyncio.run(main())
