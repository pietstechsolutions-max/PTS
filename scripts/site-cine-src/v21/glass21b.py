# glass21b.py BASE OUT -> the scrolled band and the open menu over a bright photo (computer), and the phone views
import asyncio, sys, io
from PIL import Image
from playwright.async_api import async_playwright
BASE, OUT = sys.argv[1], sys.argv[2]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width': 1440, 'height': 760}); pg = await ctx.new_page(); tiles = []
        await pg.goto(BASE + '/', wait_until='load'); await pg.wait_for_timeout(2600)
        # find a bright spot: step down the home film and keep the brightest band-height strip
        best = (0, 0)
        for y in range(900, 9000, 450):
            await pg.evaluate('scrollTo(0, %d)' % (y + 260)); await pg.wait_for_timeout(350); await pg.mouse.wheel(0, -260); await pg.wait_for_timeout(900)
            im = Image.open(io.BytesIO(await pg.screenshot(clip={'x': 0, 'y': 120, 'width': 1440, 'height': 300}))).convert('L').resize((48, 10))
            v = sum(im.getdata()) / 480
            if v > best[0]: best = (v, y)
        y = best[1]; print('brightest stop', y, round(best[0]))
        await pg.evaluate('scrollTo(0, %d)' % (y + 260)); await pg.wait_for_timeout(400); await pg.mouse.wheel(0, -260); await pg.wait_for_timeout(1300); tiles.append(await pg.screenshot())
        await pg.hover('header.top .nav a[data-m="svc"]', force=True); await pg.wait_for_timeout(1200); tiles.append(await pg.screenshot())
        ims = [Image.open(io.BytesIO(x)).convert('RGB').crop((0, 0, 1440, 620)) for x in tiles]; sheet = Image.new('RGB', (1440, 2 * 626), (255, 0, 160))
        for i, t in enumerate(ims): sheet.paste(t, (0, i * 626))
        sheet.save(OUT + '/glass_bright_1440.png'); await b.close(); print('saved')
asyncio.run(main())
