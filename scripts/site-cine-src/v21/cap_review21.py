# cap_review21.py BASE W -> window-size pictures of every demo review screen for the blind review.
import asyncio, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1]; W = int(sys.argv[2]); OUT = '/home/claude/work/v21/hubrv'
async def sign_in(pg, who):
    await pg.goto(BASE + '/hub', wait_until='load'); await pg.wait_for_selector('#identifier'); await pg.fill('#identifier', who); await pg.click('form[data-do="start"] button')
    await pg.wait_for_selector('input[name="code"]'); code = await pg.evaluate("(document.body.innerText.match(/\\b(\\d{6})\\b/)||[])[1]||''"); await pg.fill('input[name="code"]', code); await pg.click('form[data-do="verify"] button'); await pg.wait_for_timeout(1300)
async def main():
    import os; os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox']); H = 844 if W < 600 else 1024 if W < 1000 else 860
        mk = lambda: b.new_context(viewport={'width': W, 'height': H}, is_mobile=W < 600, has_touch=W < 600, device_scale_factor=1)
        shot = lambda pg, n: pg.screenshot(path=f'{OUT}/{W}_{n}.png')
        ctx = await mk(); pg = await ctx.new_page(); await sign_in(pg, '631-555-0100')
        await pg.locator('text=Your Demo').scroll_into_view_if_needed(); await pg.wait_for_timeout(500); await shot(pg, '1_home_your_demo')
        await pg.click('a:has-text("Look At My Demo")'); await pg.wait_for_selector('.rv-frame.main'); await pg.wait_for_timeout(1800); await pg.evaluate('scrollTo(0,0)'); await pg.wait_for_timeout(400); await shot(pg, '2_client_top')
        await pg.evaluate("document.querySelector('.rv-frame.main').scrollIntoView({block:'start'}); scrollBy(0,-90)"); await pg.wait_for_timeout(500); await shot(pg, '3_client_page_with_pins')
        await pg.click('[data-act="rv-pick"]'); await pg.wait_for_timeout(300); await pg.frame_locator('.rv-frame.main').locator('.card h3').first.click(); await pg.wait_for_selector('#rv-form form'); await pg.wait_for_timeout(900); await shot(pg, '4_client_pointed_form')
        await pg.fill('#rv-spot-body', 'Call this All Day Breakfast.'); await pg.click('#rv-form button.btn'); await pg.wait_for_timeout(2600)
        await pg.evaluate("document.querySelector('.rv-send').scrollIntoView({block:'end'})"); await pg.wait_for_timeout(600); await shot(pg, '5_client_notes_and_send')
        await pg.click('[data-act="rv-send"]'); await pg.wait_for_timeout(2600); await shot(pg, '6_client_sent')
        await ctx.close(); ctx = await mk(); pg = await ctx.new_page(); await sign_in(pg, 'office@example.com')
        await pg.locator('text=Demo Notes Waiting For Your Call').scroll_into_view_if_needed(); await pg.wait_for_timeout(500); await shot(pg, '7_office_today')
        await pg.click('a.row:has-text("Example Deli Website")'); await pg.wait_for_selector('.rv-two'); await pg.wait_for_timeout(1600); await pg.evaluate('scrollTo(0,0)'); await pg.wait_for_timeout(300); await shot(pg, '8_office_top_notes_waiting')
        await pg.evaluate("document.querySelector('.rv-copy').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(500); await shot(pg, '9_office_approved_and_text')
        await pg.evaluate("document.querySelector('.rv-two').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(900); await shot(pg, '10_office_before_after')
        await pg.click('[data-act="rv-block"][data-on="1"]'); await pg.wait_for_timeout(1400); await pg.evaluate('scrollTo(0,0)'); await pg.wait_for_timeout(300); await shot(pg, '11_office_blocked')
        await ctx.close(); ctx = await mk(); pg = await ctx.new_page(); await sign_in(pg, '631-555-0100'); await pg.goto(BASE + '/hub/demo/1', wait_until='load'); await pg.wait_for_timeout(1500); await shot(pg, '12_client_closed')
        await b.close(); print('captured', W)
asyncio.run(main())
