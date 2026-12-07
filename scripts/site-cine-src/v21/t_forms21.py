# t_forms21.py PORT -> submits the quote form on EVERY page that has one, on the real-site host rule, and counts the emails that reach the office (local mail catcher)
import asyncio, sys, os, glob, email, time
from playwright.async_api import async_playwright
PORT = sys.argv[1]; PUB = '/home/claude/pts-cine/public'; MAIL = '/tmp/v21_mail'; HOST = f'http://test.pietstechsolutions.com:{PORT}'
pages = [os.path.relpath(p, PUB) for p in sorted(glob.glob(PUB + '/*.html') + glob.glob(PUB + '/locations/*.html') + glob.glob(PUB + '/blog/*.html')) if 'class="form lead' in open(p, errors='ignore').read()]
async def main():
    before = len(glob.glob(MAIL + '/*.eml')); bad = []; sent = 0
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox', '--host-resolver-rules=MAP test.pietstechsolutions.com 127.0.0.1', '--no-proxy-server'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 800}); pg = await ctx.new_page()
        for i, page in enumerate(pages):
            try:
                await pg.goto(f'{HOST}/{page}', wait_until='domcontentloaded'); f = pg.locator('form.lead').first; await f.wait_for(state='attached', timeout=8000)
                if i == 0:
                    await f.locator('button[type=submit]').evaluate('b => b.click()'); await pg.wait_for_timeout(300); t = await f.locator('.msg').inner_text()
                    if 'name' not in t.lower(): bad.append((page, 'empty form not stopped', t[:60]))
                await f.locator('[name=name]').fill('Form Test ' + page[:40]); await f.locator('[name=phone]').fill('631-555-0199')
                if await f.locator('[name=town]').count(): await f.locator('[name=town]').fill('Riverhead')
                await f.locator('button[type=submit]').evaluate('b => b.click()')
                await pg.wait_for_function("(() => { const m = document.querySelector('form.lead .msg'); return m && /You're in|did not|not sent|preview/i.test(m.textContent); })()", timeout=12000)
                t = await f.locator('.msg').inner_text()
                if "You're in" in t: sent += 1
                else: bad.append((page, 'not sent', t[:80]))
            except Exception as e: bad.append((page, 'error', str(e)[:90]))
        await b.close()
    time.sleep(.8); got = len(glob.glob(MAIL + '/*.eml')) - before
    print('pages with a quote form:', len(pages), '| page said sent:', sent, '| emails in the office inbox:', got)
    for x in bad[:12]: print('  BAD', x)
    print('RESULT', 'ALL PASS' if not bad and sent == len(pages) == got else 'FAILED')
asyncio.run(main())
