# glass21.py BASE OUT -> pictures of the glass menu and bars: top of page, scrolled, menu open (computer); scrolled with the bottom bar (phone); a tool page
import asyncio, sys, io
from PIL import Image
from playwright.async_api import async_playwright
BASE, OUT = sys.argv[1], sys.argv[2]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']); tiles = []
        ctx = await b.new_context(viewport={'width': 1440, 'height': 760}); pg = await ctx.new_page()
        await pg.goto(BASE + '/security-cameras', wait_until='load'); await pg.wait_for_timeout(2500); tiles.append(('top', await pg.screenshot()))
        await pg.evaluate('scrollTo(0, 1700)'); await pg.wait_for_timeout(700); await pg.mouse.wheel(0, -260); await pg.wait_for_timeout(1300); tiles.append(('scrolled', await pg.screenshot()))
        await pg.hover('header.top .nav a[data-m="svc"]', force=True); await pg.wait_for_timeout(1100); tiles.append(('menu open', await pg.screenshot()))
        await pg.goto(BASE + '/payments-demo', wait_until='load'); await pg.wait_for_timeout(2200); await pg.evaluate('scrollTo(0, 500)'); await pg.wait_for_timeout(700); tiles.append(('tool page', await pg.screenshot()))
        await ctx.close()
        ims = [Image.open(io.BytesIO(x)).convert('RGB').crop((0, 0, 1440, 560)).resize((960, 373)) for _, x in tiles]
        sheet = Image.new('RGB', (2 * 966, 2 * 379), (255, 0, 160))
        for i, t in enumerate(ims): sheet.paste(t, ((i % 2) * 966, (i // 2) * 379))
        sheet.save(OUT + '/glass_1440.png')
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2); pg = await ctx.new_page(); ph = []
        await pg.goto(BASE + '/security-cameras', wait_until='load'); await pg.wait_for_timeout(2500); ph.append(await pg.screenshot())
        await pg.evaluate('scrollTo(0, 1900)'); await pg.wait_for_timeout(600); await pg.evaluate('scrollTo(0, 1700)'); await pg.wait_for_timeout(1300); ph.append(await pg.screenshot())
        await pg.goto(BASE + '/', wait_until='load'); await pg.wait_for_timeout(2500); await pg.evaluate('scrollTo(0, 5200)'); await pg.wait_for_timeout(1300); ph.append(await pg.screenshot())
        ims = [Image.open(io.BytesIO(x)).convert('RGB').resize((390, 844)) for x in ph]; sheet = Image.new('RGB', (3 * 396, 844), (255, 0, 160))
        for i, t in enumerate(ims): sheet.paste(t, (i * 396, 0))
        sheet.save(OUT + '/glass_390.png'); await b.close(); print('saved')
asyncio.run(main())
