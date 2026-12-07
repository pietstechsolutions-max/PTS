# t_review21.py BASE W -> drives the demo review in a real browser: client points at the page and leaves notes, sends; the owner decides, compares before and after, blocks.
import asyncio, sys, io
from PIL import Image
from playwright.async_api import async_playwright
BASE = sys.argv[1]; W = int(sys.argv[2]); OUT = '/home/claude/work/v21/hub'; fails = []
def ok(c, name, extra=''):
    print(('PASS ' if c else 'FAIL ') + name + (' ' + str(extra) if extra != '' else ''))
    if not c: fails.append(name)
async def sign_in(pg, who):
    await pg.goto(BASE + '/hub', wait_until='load'); await pg.wait_for_selector('#identifier'); await pg.fill('#identifier', who); await pg.click('form[data-do="start"] button')
    await pg.wait_for_selector('input[name="code"]'); code = await pg.evaluate("(document.body.innerText.match(/\\b(\\d{6})\\b/)||[])[1]||''"); await pg.fill('input[name="code"]', code); await pg.click('form[data-do="verify"] button'); await pg.wait_for_timeout(1200)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox']); errs = []
        ctx = await b.new_context(viewport={'width': W, 'height': 844 if W < 600 else 860}, is_mobile=W < 600, has_touch=W < 600); pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:140]))
        await sign_in(pg, '631-555-0100')
        ok(await pg.locator('text=Your Demo').count() > 0, 'home shows Your Demo'); await pg.click('a:has-text("Look At My Demo")'); await pg.wait_for_selector('.rv-frame.main'); await pg.wait_for_timeout(1500)
        fr = pg.frame_locator('.rv-frame.main'); ok('Fresh Food' in await fr.locator('#hero-title').inner_text(), 'the demo page shows inside the boxed-in frame')
        ok(await fr.locator('.piets-pin').count() == 2, 'numbered pins sit on the two page notes', await fr.locator('.piets-pin').count())
        n0 = await pg.locator('.rv-note').count()
        await pg.click('[data-act="rv-pick"]'); await pg.wait_for_timeout(300); await fr.locator('.card h3').first.click(); await pg.wait_for_selector('#rv-form form'); 
        ok('Breakfast' in await pg.inner_text('#rv-form'), 'tapping the page fills in what was pointed at', (await pg.inner_text('#rv-form'))[:60].replace('\n', ' '))
        await pg.click('#rv-form label:has-text("Text")'); await pg.fill('#rv-spot-body', 'Call this All Day Breakfast.'); await pg.click('#rv-form button.btn'); await pg.wait_for_timeout(1200)
        ok(await pg.locator('.rv-note').count() == n0 + 1, 'the page note is saved and listed'); ok(await fr.locator('.piets-pin').count() == 3, 'a third pin appears on the page')
        await pg.click('.rv-picks label:has-text("This Is Missing")'); await pg.fill('#rv-body', 'A photo of the store front.'); await pg.click('form[data-do="rv-note"] button'); await pg.wait_for_timeout(1200)
        ok(await pg.locator('.rv-note').count() == n0 + 2, 'the general note is saved')
        over = await pg.evaluate('document.documentElement.scrollWidth > innerWidth + 1'); ok(not over, 'nothing wider than the window')
        shot1 = await pg.screenshot()
        await pg.click('[data-act="rv-send"]'); await pg.wait_for_timeout(1200); ok('Piets has your notes' in await pg.inner_text('.rv-send'), 'Send tells the client it went')
        await ctx.close()
        ctx = await b.new_context(viewport={'width': W, 'height': 844 if W < 600 else 860}, is_mobile=W < 600, has_touch=W < 600); pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:140]))
        await sign_in(pg, 'office@example.com')
        ok(await pg.locator('text=Demo Notes Waiting For Your Call').count() > 0, 'the office Today page lists the demo'); await pg.click('a.row:has-text("Example Deli Website")'); await pg.wait_for_selector('.rv-two'); await pg.wait_for_timeout(1500)
        ok(await pg.locator('[data-act="rv-decide"][data-state="approved"]').count() >= 3, 'new notes wait with Approve and Decline', await pg.locator('[data-act="rv-decide"][data-state="approved"]').count())
        ok('Fresh Food' in await pg.frame_locator('.rv-frame.main').locator('#hero-title').inner_text() and 'Hot Heroes' in await pg.frame_locator('.rv-frame.next').locator('#hero-title').inner_text(), 'Before and After show the two pages side by side')
        shot2 = await pg.screenshot(full_page=True)
        await pg.locator('.rv-two').scroll_into_view_if_needed(); await pg.evaluate("document.querySelector('.rv-two').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(900); shotBA = await pg.screenshot()  # the frames only paint in a window-size capture
        await pg.locator('[data-act="rv-decide"][data-state="approved"]').first.click(); await pg.wait_for_timeout(1300)
        await pg.click('[data-act="rv-use"][data-use="1"]'); await pg.wait_for_timeout(1500)
        ok(await pg.locator('.rv-two').count() == 0 and 'Hot Heroes' in await pg.frame_locator('.rv-frame.main').locator('#hero-title').inner_text(), 'Use The New Version makes After the page the client sees')
        await pg.click('[data-act="rv-block"][data-on="1"]'); await pg.wait_for_timeout(1300); ok('Blocked' in await pg.inner_text('#view'), 'Block Access Now shows as blocked')
        await ctx.close()
        ctx = await b.new_context(viewport={'width': W, 'height': 860}); pg = await ctx.new_page(); await sign_in(pg, '631-555-0100'); await pg.goto(BASE + '/hub/demo/1', wait_until='load'); await pg.wait_for_timeout(1500)
        ok('This Review Is Closed' in await pg.inner_text('#view'), 'the blocked client sees a closed screen with the phone number'); shot3 = await pg.screenshot()
        ok(not errs, 'no page errors', errs[:2])
        for i, s in enumerate([shot1, shot2, shot3]): Image.open(io.BytesIO(s)).convert('RGB').save(f'{OUT}/review_{W}_{i + 1}.png')
        Image.open(io.BytesIO(shotBA)).convert('RGB').save(f'{OUT}/review_{W}_ba.png')
        await b.close(); print('RESULT ' + ('ALL PASS' if not fails else 'FAILED: ' + '; '.join(fails)))
asyncio.run(main())
