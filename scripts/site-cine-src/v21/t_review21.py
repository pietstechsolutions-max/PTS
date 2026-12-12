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
        ok(await pg.locator('text=Your Website Preview').count() > 0, 'home shows Your Website Preview')
        ok(await pg.evaluate("document.querySelector('.tiles').getBoundingClientRect().top > [...document.querySelectorAll('.panel h2')].find(h => h.textContent.includes('Your Website Preview')).getBoundingClientRect().top"), 'Your Website Preview sits above the number tiles')
        await pg.click('a:has-text("Review My Demo")'); await pg.wait_for_selector('.rv-frame.main'); await pg.wait_for_timeout(1500)
        fr = pg.frame_locator('.rv-frame.main'); ok('Fresh Food' in await fr.locator('#hero-title').inner_text(), 'the demo page shows inside the boxed-in frame')
        ok(await fr.locator('.piets-pin').count() == 2, 'numbered pins sit on the two page notes', await fr.locator('.piets-pin').count())
        clear = await fr.locator('html').evaluate("""() => { const hit = (a, b) => !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom); const words = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (!n.textContent.trim() || n.parentElement.closest('.piets-pin, script, style')) continue; const r = document.createRange(); r.selectNodeContents(n); words.push(...r.getClientRects()); } return [...document.querySelectorAll('.piets-pin')].every((p) => !words.some((t) => hit(p.getBoundingClientRect(), t))); }""")
        ok(clear, 'no pin sits on any words of the page')
        n0 = await pg.locator('.rv-note').count()
        await pg.click('[data-act="rv-pick"]'); await pg.wait_for_timeout(300); await fr.locator('.card h3').first.click(); await pg.wait_for_selector('#rv-form form'); 
        ok('Breakfast' in await pg.inner_text('#rv-form'), 'tapping the page fills in what was pointed at', (await pg.inner_text('#rv-form'))[:60].replace('\n', ' '))
        await pg.wait_for_timeout(900)
        ok(await fr.locator('.piets-sel').count() == 1, 'the picked part is outlined on the page')
        box = await pg.evaluate("(() => { const b = document.querySelector('#rv-form button.btn').getBoundingClientRect(); const bar = innerWidth <= 640 ? document.querySelector('.tabs').getBoundingClientRect().top : innerHeight; return b.top >= 60 && b.bottom <= bar; })()")
        ok(box, 'Save Note is on screen, clear of the top bar and the bottom bar')
        if W <= 980:
            ok(await fr.locator('.piets-sel').evaluate("(e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }"), 'on a small screen the picked part is fully in view inside the page box')
            ok(await pg.evaluate("document.querySelector('.rv-frame.main').getBoundingClientRect().bottom <= document.getElementById('rv-form').getBoundingClientRect().top + 1 && document.querySelector('.rv-frame.main').getBoundingClientRect().top >= document.querySelector('.rv-bar').getBoundingClientRect().bottom - 1"), 'and the page box ends above the form sheet, under the tool bar')
        await pg.click('#rv-form label:has-text("Text")'); await pg.fill('#rv-spot-body', 'Call this All Day Breakfast.'); await pg.click('#rv-form button.btn'); await pg.wait_for_timeout(1200)
        ok(await pg.locator('.rv-note').count() == n0 + 1, 'the page note is saved and listed'); ok(await fr.locator('.piets-pin').count() == 3, 'a third pin appears on the page')
        ok(await fr.locator('.piets-sel').count() == 0, 'the outline goes away once the note is saved')
        await pg.click('.rv-picks label:has-text("Missing")'); await pg.fill('#rv-body', 'A photo of the store front.'); await pg.click('form[data-do="rv-note"] button'); await pg.wait_for_timeout(1200)
        ok(await pg.locator('.rv-note').count() == n0 + 2, 'the general note is saved')
        ok('Submit 2 Notes' in await pg.inner_text('.rv-bar') and await pg.evaluate("(() => { const b = document.querySelector('.rv-sendnow').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; })()"), 'a Send button for the unsent notes is in view in the tool bar')
        over = await pg.evaluate('document.documentElement.scrollWidth > innerWidth + 1'); ok(not over, 'nothing wider than the window')
        shot1 = await pg.screenshot()
        await pg.click('[data-act="rv-send"]'); await pg.wait_for_timeout(1200); ok('Piets has your feedback' in await pg.inner_text('.rv-send'), 'Send tells the client it went')
        over = await pg.evaluate("""(() => { const t = document.querySelector('.toast.on'); if (!t) return 'no message'; const a = t.getBoundingClientRect(), b = document.querySelector('.top').getBoundingClientRect(); return Math.abs(a.top - Math.max(0, b.top)) <= 2 && a.bottom <= b.bottom + 4 ? '' : 'message ' + Math.round(a.top) + '..' + Math.round(a.bottom) + ' bar ' + Math.round(b.top) + '..' + Math.round(b.bottom); })()""")
        ok(over == '', 'the little message lies over the top bar only, never on a button', over)
        await ctx.close()
        ctx = await b.new_context(viewport={'width': W, 'height': 844 if W < 600 else 860}, is_mobile=W < 600, has_touch=W < 600); pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:140]))
        await sign_in(pg, 'office@example.com')
        ok(await pg.locator('text=Demo Feedback Awaiting Your Decision').count() > 0, 'the office Today page lists the demo')
        ok('demo note' in await pg.inner_text('.status') and await pg.evaluate("document.querySelector('.tiles').getBoundingClientRect().top > [...document.querySelectorAll('.panel h2')].find(h => h.textContent.includes('Demo Feedback')).getBoundingClientRect().top"), 'Today counts the demo notes and shows them above the tiles')
        await pg.click('a.row:has-text("Example Deli Website")'); await pg.wait_for_selector('.rv-two'); await pg.wait_for_timeout(1500)
        ok(await pg.locator('[data-act="rv-decide"][data-state="approved"]').count() >= 3, 'new notes wait with Approve and Decline', await pg.locator('[data-act="rv-decide"][data-state="approved"]').count())
        ok('Fresh Food' in await pg.frame_locator('.rv-frame.main').locator('#hero-title').inner_text() and 'Hot Heroes' in await pg.frame_locator('.rv-frame.next').locator('#hero-title').inner_text(), 'Before and After show the two pages side by side')
        shot2 = await pg.screenshot(full_page=True)
        ok(await pg.evaluate("(() => { const c = document.getElementById('rv-copy'); return c.scrollHeight <= c.clientHeight + 1 && !!document.querySelector('[data-act=\"rv-copy\"]'); })()"), 'the approved notes box shows all of its text and has a Copy button')
        await pg.evaluate("document.querySelector('.rv-two').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(600)  # a frame that is off screen does not report its scrolling
        await pg.frame_locator('.rv-frame.main').locator('html').evaluate("() => scrollTo(0, 99999)"); await pg.wait_for_timeout(700)
        ok(await pg.frame_locator('.rv-frame.next').locator('html').evaluate("() => scrollY > 20"), 'scrolling Before moves After too')
        await pg.frame_locator('.rv-frame.next').locator('html').evaluate("() => scrollTo(0, 0)"); await pg.wait_for_timeout(700)
        ok(await pg.frame_locator('.rv-frame.main').locator('html').evaluate("() => scrollY < 5"), 'and After moves Before back')
        if W <= 980:
            await pg.evaluate("scrollTo({top: document.querySelector('.rv-switch').getBoundingClientRect().top + scrollY - 84, behavior: 'instant'})"); await pg.wait_for_timeout(500)
            fit = await pg.evaluate("""(() => { const b = document.querySelector('[data-act="rv-use"][data-use="0"]').getBoundingClientRect(); const f = document.querySelector('.rv-frame.main').getBoundingClientRect(); const bar = innerWidth <= 640 ? document.querySelector('.tabs').getBoundingClientRect().top : innerHeight; return [Math.round(f.top), Math.round(f.bottom), Math.round(b.bottom), Math.round(bar)]; })()""")
            ok(fit[0] >= 60 and fit[2] <= fit[3], 'on a small screen the page and the two decision buttons are in view together', fit)
            await pg.click('[data-act="rv-flip"][data-to="after"]'); await pg.wait_for_timeout(400)
            ok(await pg.evaluate("getComputedStyle(document.querySelector('.rv-frame.next').closest('figure')).visibility === 'visible' && getComputedStyle(document.querySelector('.rv-frame.main').closest('figure')).visibility === 'hidden'"), 'the Before / After switch flips the page in place')
            await pg.click('[data-act="rv-flip"][data-to="before"]'); await pg.wait_for_timeout(300)
        await pg.locator('.rv-two').scroll_into_view_if_needed(); await pg.evaluate("document.querySelector('.rv-two').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(900); shotBA = await pg.screenshot()  # the frames only paint in a window-size capture
        await pg.locator('[data-act="rv-decide"][data-state="approved"]').first.click(); await pg.wait_for_timeout(1300)
        await pg.click('[data-act="rv-use"][data-use="1"]'); await pg.wait_for_timeout(1500)
        ok(await pg.locator('.rv-two').count() == 0 and 'Hot Heroes' in await pg.frame_locator('.rv-frame.main').locator('#hero-title').inner_text(), 'Publish New Version makes After the page the client sees')
        await pg.click('[data-act="rv-block"][data-on="1"]'); await pg.wait_for_timeout(1300); ok('Blocked' in await pg.inner_text('#view'), 'Block Access shows as blocked')
        await ctx.close()
        ctx = await b.new_context(viewport={'width': W, 'height': 860}); pg = await ctx.new_page(); await sign_in(pg, '631-555-0100'); await pg.goto(BASE + '/hub/demo/1', wait_until='load'); await pg.wait_for_timeout(1500)
        ok('This Review Is Closed' in await pg.inner_text('#view'), 'the blocked client sees a closed screen with the phone number'); shot3 = await pg.screenshot()
        ok(not errs, 'no page errors', errs[:2])
        for i, s in enumerate([shot1, shot2, shot3]): Image.open(io.BytesIO(s)).convert('RGB').save(f'{OUT}/review_{W}_{i + 1}.png')
        Image.open(io.BytesIO(shotBA)).convert('RGB').save(f'{OUT}/review_{W}_ba.png')
        await b.close(); print('RESULT ' + ('ALL PASS' if not fails else 'FAILED: ' + '; '.join(fails)))
asyncio.run(main())
