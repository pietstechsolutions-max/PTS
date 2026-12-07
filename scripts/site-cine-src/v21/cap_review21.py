# cap_review21.py BASE W -> window-size pictures of every demo review screen for the blind review (round 2 set).
import asyncio, sys, os
from playwright.async_api import async_playwright
BASE = sys.argv[1]; W = int(sys.argv[2]); OUT = '/home/claude/work/v21/hubrv2'
TOP = "(sel, off) => { const e = document.querySelector(sel); scrollTo({ top: e.getBoundingClientRect().top + scrollY - off, behavior: 'instant' }); }"
async def sign_in(pg, who, shot=None):
    await pg.goto(BASE + '/hub', wait_until='load'); await pg.wait_for_selector('#identifier'); await pg.wait_for_timeout(700)
    if shot: await shot(pg, '0_sign_in')
    await pg.fill('#identifier', who); await pg.click('form[data-do="start"] button')
    await pg.wait_for_selector('input[name="code"]'); code = await pg.evaluate("(document.body.innerText.match(/\\b(\\d{6})\\b/)||[])[1]||''"); await pg.fill('input[name="code"]', code); await pg.click('form[data-do="verify"] button'); await pg.wait_for_timeout(1300)
async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox']); H = 844 if W < 600 else 1024 if W < 1000 else 860
        mk = lambda: b.new_context(viewport={'width': W, 'height': H}, is_mobile=W < 600, has_touch=W < 600, device_scale_factor=1)
        async def shot(pg, n): await pg.wait_for_timeout(5200); await pg.screenshot(path=f'{OUT}/{W}_{n}.png')  # wait out any little message first
        async def top(pg, sel, off=84): await pg.evaluate(f"({TOP})('{sel}', {off})"); await pg.wait_for_timeout(500)
        ctx = await mk(); pg = await ctx.new_page(); await sign_in(pg, '631-555-0100', shot)
        await pg.evaluate("scrollTo({top:0,behavior:'instant'})"); await shot(pg, '1_home_your_demo_first')
        await pg.click('a:has-text("Look At My Demo")'); await pg.wait_for_selector('.rv-frame.main'); await pg.wait_for_timeout(1800); await pg.evaluate("scrollTo({top:0,behavior:'instant'})"); await shot(pg, '2_client_top')
        await top(pg, '.rv-bar'); await shot(pg, '3_client_page_with_pins')
        await top(pg, '#rv-side' if W <= 980 else '.rv-bar'); await shot(pg, '4_client_notes_list')
        await top(pg, '.rv-bar'); await pg.click('[data-act="rv-pick"]'); await pg.wait_for_timeout(300); await pg.frame_locator('.rv-frame.main').locator('.card h3').first.click(); await pg.wait_for_selector('#rv-form form'); await pg.wait_for_timeout(1200); await shot(pg, '5_client_pointed_part_outlined_and_form')
        await pg.fill('#rv-spot-body', 'Call this All Day Breakfast.'); await pg.click('#rv-form button.btn'); await pg.wait_for_timeout(1200); await shot(pg, '6_client_note_saved_new_pin')
        await pg.evaluate("document.querySelector('.rv-send').scrollIntoView({block:'end',behavior:'instant'})"); await pg.wait_for_timeout(300)
        if W <= 640: await pg.evaluate("scrollBy({top:80,behavior:'instant'})")
        await shot(pg, '7_client_notes_and_send')
        await pg.click('[data-act="rv-send"]'); await pg.wait_for_timeout(600); await pg.screenshot(path=f'{OUT}/{W}_8_client_just_sent_with_message.png'); await shot(pg, '9_client_sent')
        await pg.evaluate("scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'})"); await shot(pg, '10_client_footer')
        await ctx.close(); ctx = await mk(); pg = await ctx.new_page(); await sign_in(pg, 'office@example.com')
        await pg.evaluate("scrollTo({top:0,behavior:'instant'})"); await shot(pg, '11_office_today_demo_notes_first')
        await pg.click('a.row:has-text("Example Deli Website")'); await pg.wait_for_selector('.rv-two'); await pg.wait_for_timeout(1600); await pg.evaluate("scrollTo({top:0,behavior:'instant'})"); await shot(pg, '12_office_status_and_notes_waiting')
        await pg.evaluate("document.getElementById('rv-copy').scrollIntoView({block:'center',behavior:'instant'})"); await shot(pg, '13_office_approved_notes_and_copy')
        if W <= 980:
            await top(pg, '.rv-switch'); await shot(pg, '14_office_before_with_buttons'); await pg.click('[data-act="rv-flip"][data-to="after"]'); await shot(pg, '15_office_after_with_buttons')
            await pg.frame_locator('.rv-frame.next').locator('html').evaluate("() => scrollTo(0, 99999)"); await pg.wait_for_timeout(600); await shot(pg, '16_office_after_scrolled_down'); await pg.click('[data-act="rv-flip"][data-to="before"]'); await shot(pg, '17_office_before_followed_the_scroll')
        else:
            await pg.evaluate("document.querySelector('.rv-two').scrollIntoView({block:'center',behavior:'instant'})"); await shot(pg, '14_office_before_after_top')
            await pg.frame_locator('.rv-frame.next').locator('html').evaluate("() => scrollTo(0, 99999)"); await pg.wait_for_timeout(700); await shot(pg, '15_office_before_after_scrolled_together')
        await pg.evaluate("scrollTo({top:0,behavior:'instant'})"); await pg.click('[data-act="rv-block"][data-on="1"]'); await pg.wait_for_timeout(700); await pg.screenshot(path=f'{OUT}/{W}_18_office_just_blocked_with_message.png'); await shot(pg, '19_office_blocked')
        await pg.evaluate("scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'})"); await shot(pg, '20_office_footer')
        await ctx.close(); ctx = await mk(); pg = await ctx.new_page(); await sign_in(pg, '631-555-0100'); await pg.goto(BASE + '/hub/demo/1', wait_until='load'); await pg.wait_for_timeout(1500); await shot(pg, '21_client_closed')
        await b.close(); print('captured', W, len([f for f in os.listdir(OUT) if f.startswith(str(W) + '_')]))
asyncio.run(main())
