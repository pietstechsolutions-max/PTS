# cap_hub22.py BASE W OUT -> window-size pictures of the hub's main screens (look check).
import asyncio, sys, os
from playwright.async_api import async_playwright
BASE = sys.argv[1]; W = int(sys.argv[2]); OUT = sys.argv[3]
async def sign_in(pg, who, shot=None):
    await pg.goto(BASE + '/hub', wait_until='load'); await pg.wait_for_selector('#identifier'); await pg.wait_for_timeout(1500)
    if shot: await shot('00_sign_in')
    await pg.fill('#identifier', who); await pg.click('form[data-do="start"] button')
    await pg.wait_for_selector('input[name="code"]'); code = await pg.evaluate("(document.body.innerText.match(/\\b(\\d{6})\\b/)||[])[1]||''"); await pg.fill('input[name="code"]', code); await pg.click('form[data-do="verify"] button'); await pg.wait_for_timeout(1500)
async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); H = 844 if W < 600 else 860
        ctx = await b.new_context(viewport={'width': W, 'height': H}, is_mobile=W < 600, has_touch=W < 600); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
        async def shot(n): await pg.wait_for_timeout(1300); await pg.screenshot(path=f'{OUT}/{W}_{n}.png')
        async def go(path, n, scroll=0):
            await pg.goto(BASE + '/hub' + path, wait_until='load'); await pg.wait_for_timeout(900)
            if scroll: await pg.evaluate(f"scrollTo({{top:{scroll},behavior:'instant'}})")
            await shot(n)
        await sign_in(pg, '631-555-0100', shot); await shot('01_home'); print('world on:', await pg.evaluate("document.documentElement.className"))
        await go('', '02_home_lower', 520); await go('/cameras', '03_cameras'); await go('/website', '04_website'); await go('/billing', '05_billing')
        bid = await pg.evaluate("(document.querySelector('a[href*=\"/billing/\"]')||{}).getAttribute ? document.querySelector('a[href*=\"/billing/\"]').getAttribute('href') : ''")
        if bid: await go(bid.replace('/hub', ''), '06_bill'); await go(bid.replace('/hub', ''), '07_bill_lower', 620)
        await go('/help', '08_help'); await go('/account', '09_account'); await go('/demo/1', '10_demo_review')
        await ctx.close(); ctx = await b.new_context(viewport={'width': W, 'height': H}, is_mobile=W < 600, has_touch=W < 600); pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
        await sign_in(pg, 'office@example.com'); await shot('11_office_today'); await go('/office', '12_office_today_lower', 560); await go('/office/clients', '13_office_clients')
        cid = await pg.evaluate("(document.querySelector('a[href*=\"/office/clients/\"]')||{getAttribute(){return ''}}).getAttribute('href')")
        if cid: await go(cid.replace('/hub', ''), '14_office_client'); await go(cid.replace('/hub', ''), '15_office_client_lower', 700)
        await go('/office/tickets', '16_office_tickets'); await go('/office/billing', '17_office_billing'); await go('/office/settings', '18_office_settings'); await go('/office/demos/1', '19_office_demo')
        await b.close(); print('captured', W, 'errors', errs[:3])
asyncio.run(main())
