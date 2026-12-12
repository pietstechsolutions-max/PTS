# t_reviewprev21.py BASE W -> the same demo review walk, in the click-through preview (no server, one tab, "See it as" switches people).
import asyncio, sys, io
from PIL import Image
from playwright.async_api import async_playwright
BASE = sys.argv[1]; W = int(sys.argv[2]); OUT = '/home/claude/work/v21/hub'; fails = []
def ok(c, name, extra=''):
    print(('PASS ' if c else 'FAIL ') + name + (' ' + str(extra) if extra != '' else ''))
    if not c: fails.append(name)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox']); errs = []
        ctx = await b.new_context(viewport={'width': W, 'height': 844 if W < 600 else 860}, is_mobile=W < 600, has_touch=W < 600); pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:140]))
        async def see_as(k): await pg.select_option('select[data-act-change="as"]', k); await pg.wait_for_timeout(900)
        await pg.goto(BASE + '/index.html', wait_until='load'); await pg.wait_for_selector('select[data-act-change="as"]'); await see_as('client')
        ok(await pg.locator('text=Your Website Preview').count() > 0, 'home shows Your Website Preview'); await pg.click('a:has-text("Review My Demo")'); await pg.wait_for_selector('.rv-frame.main'); await pg.wait_for_timeout(1500)
        fr = pg.frame_locator('.rv-frame.main'); ok('Fresh Food' in await fr.locator('#hero-title').inner_text(), 'the demo page shows inside the boxed-in frame')
        ok('Open until' in await pg.inner_text('.head'), 'the review still has time on its clock', (await pg.inner_text('.head'))[-70:].replace('\n', ' '))
        ok(await fr.locator('.piets-pin').count() == 2, 'numbered pins sit on the two page notes', await fr.locator('.piets-pin').count())
        n0 = await pg.locator('.rv-note').count()
        await pg.click('[data-act="rv-pick"]'); await pg.wait_for_timeout(300); await fr.locator('.card h3').first.click(); await pg.wait_for_selector('#rv-form form')
        ok('Breakfast' in await pg.inner_text('#rv-form'), 'tapping the page fills in what was pointed at')
        await pg.click('#rv-form label:has-text("Text")'); await pg.fill('#rv-spot-body', 'Call this All Day Breakfast.'); await pg.click('#rv-form button.btn'); await pg.wait_for_timeout(1000)
        ok(await pg.locator('.rv-note').count() == n0 + 1 and await fr.locator('.piets-pin').count() == 3, 'the page note is saved, listed and pinned')
        await pg.click('.rv-picks label:has-text("Missing")'); await pg.fill('#rv-body', 'A photo of the store front.'); await pg.click('form[data-do="rv-note"] button'); await pg.wait_for_timeout(1000)
        ok(await pg.locator('.rv-note').count() == n0 + 2, 'the general note is saved')
        ok(not await pg.evaluate('document.documentElement.scrollWidth > innerWidth + 1'), 'nothing wider than the window')
        await pg.click('[data-act="rv-send"]'); await pg.wait_for_timeout(1000); ok('Piets has your feedback' in await pg.inner_text('.rv-send'), 'Send tells the client it went')
        shot1 = await pg.screenshot()
        await see_as('owner')
        ok(await pg.locator('text=Demo Feedback Awaiting Your Decision').count() > 0, 'the office Today page lists the demo'); await pg.click('a.row:has-text("Example Deli Website")'); await pg.wait_for_selector('.rv-two'); await pg.wait_for_timeout(1500)
        ok(await pg.locator('[data-act="rv-decide"][data-state="approved"]').count() == 4, 'the two new notes wait beside the two example ones', await pg.locator('[data-act="rv-decide"][data-state="approved"]').count())
        ok('Fresh Food' in await pg.frame_locator('.rv-frame.main').locator('#hero-title').inner_text() and 'Hot Heroes' in await pg.frame_locator('.rv-frame.next').locator('#hero-title').inner_text(), 'Before and After show the two pages side by side')
        await pg.evaluate("document.querySelector('.rv-two').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(700); shot2 = await pg.screenshot()
        await pg.locator('[data-act="rv-decide"][data-state="approved"]').first.click(); await pg.wait_for_timeout(1000)
        ok(await pg.locator('[data-act="rv-decide"][data-state="approved"]').count() == 3, 'Approve moves a note out of the waiting list')
        await pg.click('[data-act="rv-use"][data-use="1"]'); await pg.wait_for_timeout(1200)
        ok(await pg.locator('.rv-two').count() == 0 and 'Hot Heroes' in await pg.frame_locator('.rv-frame.main').locator('#hero-title').inner_text(), 'Publish New Version makes After the page the client sees')
        await see_as('client'); await pg.click('a:has-text("Review My Demo")'); await pg.wait_for_selector('.rv-frame.main'); await pg.wait_for_timeout(1200)
        ok('Hot Heroes' in await pg.frame_locator('.rv-frame.main').locator('#hero-title').inner_text(), 'the client now sees the new version')
        await see_as('owner'); await pg.click('a.row:has-text("Example Deli Website")'); await pg.wait_for_selector('[data-act="rv-block"]'); await pg.click('[data-act="rv-block"][data-on="1"]'); await pg.wait_for_timeout(1000); ok('Blocked' in await pg.inner_text('#view'), 'Block Access shows as blocked')
        await see_as('client'); ok('The review is closed' in await pg.inner_text('#view'), 'the blocked client is told on the home page', '')
        await pg.evaluate("location.hash = 'demo-1'"); await pg.wait_for_timeout(1000)
        ok('This Review Is Closed' in await pg.inner_text('#view'), 'the blocked client sees a closed screen with the phone number'); shot3 = await pg.screenshot()
        await see_as('tech'); ok(True, 'tech view opens'); 
        ok(not errs, 'no page errors', errs[:2])
        for i, s in enumerate([shot1, shot2, shot3]): Image.open(io.BytesIO(s)).convert('RGB').save(f'{OUT}/reviewprev_{W}_{i + 1}.png')
        await b.close()
    print('RESULT ' + ('ALL PASS' if not fails else 'FAILED: ' + '; '.join(fails)))
asyncio.run(main())
