# t_builder21.py BASE [W] [block] -> drives the Website Builder from step 1 to the office email (local mail catcher). "block" cuts the office API to prove the page says so.
import asyncio, sys, io, os, glob, email, time
from PIL import Image
from playwright.async_api import async_playwright
BASE = sys.argv[1]; W = int(sys.argv[2]) if len(sys.argv) > 2 else 1440; BLOCK = 'block' in sys.argv; MAIL = '/tmp/v21_mail'; OUT = '/home/claude/work/v21/test'; os.makedirs(OUT, exist_ok=True)
fails = []
def ok(c, name, extra=''):
    print(('PASS ' if c else 'FAIL ') + name + (' ' + str(extra) if extra else ''))
    if not c: fails.append(name)
SC = '/home/claude/pts-cine/scripts/site-cine/assets/cine/sc/'
async def main():
    ups = []
    for i, n in enumerate(['aerial', 'camwifi', 'lperm']):
        im = Image.open(SC + n + '.webp').convert('RGB'); im.thumbnail((2000, 2000)); f = f'/tmp/v21_up{i}.jpg'; im.save(f, quality=88); ups.append(f)
    lg = Image.new('RGBA', (400, 400), (0, 0, 0, 0)); 
    from PIL import ImageDraw
    d = ImageDraw.Draw(lg); d.ellipse((20, 20, 380, 380), fill=(22, 140, 70, 255)); d.rectangle((150, 120, 250, 280), fill=(255, 255, 255, 255)); lg.save('/tmp/v21_logo.png')
    before = len(glob.glob(MAIL + '/*.eml'))
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox'])
        H = 900 if W > 700 else 844; phone = W < 700
        ctx = await b.new_context(viewport={'width': W, 'height': H}, is_mobile=phone, has_touch=phone); pg = await ctx.new_page(); errs = []
        pg.on('console', lambda m: errs.append(m.text[:160]) if m.type == 'error' and 'fonts.g' not in m.text and 'Failed to load resource' not in m.text else None); pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)[:200]))
        if BLOCK: await pg.route('**/api/site-intake', lambda r: r.abort())
        await pg.goto(BASE + '/websites', wait_until='load'); await pg.evaluate("document.querySelector('#wb21').scrollIntoView()"); await pg.wait_for_selector('#wb21 form.t21-form', timeout=15000)
        nxt = '#wb21 button[type=submit]'
        async def shot(n): await pg.wait_for_timeout(350); await pg.screenshot(path=f'{OUT}/builder_{W}_{n}.png')
        await pg.click(nxt); ok('star' in await pg.inner_text('#wb21 .t21-msg'), 'step 1 will not pass empty')
        await pg.fill('#wb21-biz', 'North Fork Lawn Co'); await pg.fill('#wb21-phone', '631-555-0142'); await pg.fill('#wb21-town', 'Mattituck'); await pg.fill('#wb21-owner', 'Sam')
        await pg.click(nxt); ok('kind of business' in await pg.inner_text('#wb21 .t21-msg'), 'step 1 asks for the kind of business')
        await pg.click('#wb21 [data-trade=landscaping]'); await shot('s1'); await pg.click(nxt); await pg.wait_for_selector('#wb21 [data-svc]')
        n_on = await pg.locator('#wb21 [data-svc][aria-pressed=true]').count(); ok(n_on >= 3, 'step 2 starts with the usual services picked', n_on)
        await pg.fill('#wb21 [data-add]', 'Patio lighting'); await pg.click('#wb21 [data-act=add]'); await pg.wait_for_timeout(200)
        ok(await pg.locator('#wb21 [data-svc="Patio lighting"][aria-pressed=true]').count() == 1, 'own service is added'); await pg.fill('#wb21-years', '12'); await pg.fill('#wb21-diff', 'Same crew every week.')
        await shot('s2'); await pg.click(nxt); await pg.wait_for_selector('#wb21 [data-photos]')
        await pg.set_input_files('#wb21 [data-logo]', '/tmp/v21_logo.png'); await pg.wait_for_selector('#wb21 [data-logothumb] img'); ok('brand color' in await pg.inner_text('#wb21 .t21-msg'), 'the logo color is picked up')
        await pg.set_input_files('#wb21 [data-photos]', ups); await pg.wait_for_function("document.querySelectorAll('#wb21 [data-nophoto]').length === 3", timeout=20000); ok(True, 'three photos added')
        await shot('s3'); await pg.click(nxt); await pg.wait_for_selector('#wb21-cname')
        await pg.fill('#wb21-cname', 'Sam Test'); await pg.fill('#wb21-cmobile', '631-555-0143'); await pg.click(nxt); ok('tick the box' in await pg.inner_text('#wb21 .t21-msg'), 'step 4 needs the consent box')
        await pg.check('#wb21 [data-ok]'); await shot('s4'); await pg.click(nxt)
        await pg.wait_for_selector('#wb21 iframe', timeout=60000); await pg.wait_for_timeout(1500); st = await pg.evaluate('window.__wb21.state()')
        ok(st['built'] and st['photos'] == 3, 'the demo is built with the photos', st)
        fr = pg.frame_locator('#wb21 iframe'); txt = await fr.locator('body').inner_text(); ok('North Fork Lawn Co' in txt and 'Mattituck' in txt and '631-555-0142' in txt, 'the demo is about THIS business (name, town, phone)')
        ok('Patio lighting' in txt, 'the demo lists the service the owner added'); imgs = await fr.locator('img[src^="data:image"]').count(); ok(imgs >= 2, 'their own photos are in the demo', imgs)
        note = await pg.inner_text('#wb21 .t21-msg')
        if BLOCK: ok('did not reach our office' in note and await pg.locator('#wb21 .t21-msg a[href^="sms:"]').count() == 1, 'when the office cannot be reached the page says so and offers a text', note[:70])
        else: ok('Sent to Piets' in note, 'the page says it was sent only after the server said yes', note[:60])
        await pg.evaluate("document.querySelector('#wb21').scrollIntoView()"); await shot('demo')
        await pg.click('#wb21 [data-view=phone]'); await pg.wait_for_timeout(500); wv = await pg.evaluate("document.querySelector('#wb21 iframe').clientWidth"); ok(wv <= 400, 'Phone view narrows the demo', wv)
        if not BLOCK:
            await pg.locator('#wb21 [data-tier=pro]').scroll_into_view_if_needed(); await pg.click('#wb21 [data-tier=pro]'); await pg.wait_for_function("document.querySelector('#wb21 [data-tier=pro]').textContent.includes('Asked')", timeout=20000); ok(True, 'asking about a plan is confirmed'); await shot('tiers')
        await pg.reload(); await pg.evaluate("document.querySelector('#wb21').scrollIntoView()"); await pg.wait_for_selector('#wb21 form.t21-form'); ok(await pg.input_value('#wb21-cname') == 'Sam Test', 'answers are still there after a reload (kept on this device)')
        ok(not errs, 'no page errors', errs[:3]); await b.close()
    time.sleep(.6); mails = sorted(glob.glob(MAIL + '/*.eml'), key=lambda p: int(os.path.basename(p)[:-4]))[before:]
    if BLOCK: ok(len(mails) == 0, 'nothing was emailed while the office API was cut', len(mails))
    else:
        ok(len(mails) == 2, 'two emails reached the office: the demo and the plan request', len(mails))
        if mails:
            m = email.message_from_string(open(mails[0], encoding='latin1').read()); names = [x.get_filename() for x in m.walk() if x.get_filename()]
            ok('North Fork Lawn Co' in (m['Subject'] or ''), 'demo email names the business', m['Subject']); ok(set(['logo.png', 'photo-1.jpg', 'photo-2.jpg', 'photo-3.jpg']).issubset(set(names)) and any(n.endswith('.html') for n in names), 'logo, photos and the demo itself are attached', names)
        if len(mails) > 1: m2 = email.message_from_string(open(mails[1], encoding='latin1').read()); ok('INVOICE' in (m2['Subject'] or '').upper() or 'Pro' in (m2['Subject'] or ''), 'plan request email names the plan', m2['Subject'])
    print('RESULT', 'ALL PASS' if not fails else 'FAILED: ' + '; '.join(fails))
asyncio.run(main())
