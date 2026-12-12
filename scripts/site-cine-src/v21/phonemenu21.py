# phonemenu21.py BASE OUT -> the phone menu open at 390 wide, the band right after the bar comes back (computer), and the hub sign-in
import asyncio, sys, io
from PIL import Image
from playwright.async_api import async_playwright
BASE, OUT = sys.argv[1], sys.argv[2]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2); pg = await ctx.new_page()
        await pg.goto(BASE + '/security-cameras', wait_until='load'); await pg.wait_for_timeout(2500)
        await pg.tap('header.top .nav a[data-m="svc"], header.top .nav button'); await pg.wait_for_timeout(1500); a = await pg.screenshot()
        await ctx.close()
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2); pg = await ctx.new_page()
        await pg.goto(BASE + '/hub', wait_until='load'); await pg.wait_for_timeout(2500); c = await pg.screenshot(); await ctx.close()
        ims = [Image.open(io.BytesIO(x)).convert('RGB').resize((390, 844)) for x in (a, c)]; sheet = Image.new('RGB', (2 * 396, 844), (255, 0, 160))
        for i, t in enumerate(ims): sheet.paste(t, (i * 396, 0))
        sheet.save(OUT + '/phone_menu_and_hub.png'); await b.close(); print('saved')
asyncio.run(main())
