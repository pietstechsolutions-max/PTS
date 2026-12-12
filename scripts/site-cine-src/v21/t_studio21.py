# t_studio21.py BASE PAGE [W] -> drives the Design Studio from the first tap to the email in the office inbox (local mail catcher). Prints PASS/FAIL lines.
import asyncio, sys, io, os, glob, email, time
from PIL import Image
from playwright.async_api import async_playwright
BASE = sys.argv[1]; PAGE = sys.argv[2]; W = int(sys.argv[3]) if len(sys.argv) > 3 else 1440; MAIL = '/tmp/v21_mail'; OUT = '/home/claude/work/v21/test'; os.makedirs(OUT, exist_ok=True)
fails = []
def ok(c, name, extra=''):
    print(('PASS ' if c else 'FAIL ') + name + (' ' + str(extra) if extra else '')); 
    if not c: fails.append(name)
async def main():
    im = Image.open('/home/claude/pts-cine/scripts/site-cine/assets/cine/sc/bullet.webp').convert('RGB'); im.thumbnail((1800, 1800)); im.save('/tmp/v21_own.jpg', quality=88)
    before = len(glob.glob(MAIL + '/*.eml'))
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox'])
        H = 900 if W > 700 else 844; phone = W < 700
        ctx = await b.new_context(viewport={'width': W, 'height': H}, is_mobile=phone, has_touch=phone); pg = await ctx.new_page(); errs = []
        pg.on('console', lambda m: errs.append(m.text[:160]) if m.type == 'error' and 'fonts.g' not in m.text else None); pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)[:200]))
        await pg.goto(BASE + PAGE, wait_until='load'); await pg.wait_for_selector('#ds21 canvas'); await pg.wait_for_timeout(1500)
        st = lambda: pg.evaluate('window.__ds21.state()')
        s = await st(); lighting_page = 'lighting' in PAGE
        ok(s['mode'] == ('lighting' if lighting_page else 'cameras'), 'opens in the right mode', s['mode'])
        lit = await pg.evaluate("(() => { const c = document.querySelector('#ds21 canvas'); const d = c.getContext('2d').getImageData(c.width>>1, c.height>>3, 8, 8).data; let t = 0; for (let i = 0; i < d.length; i += 4) t += d[i] + d[i+1] + d[i+2]; return t; })()")
        ok(lit > 500, 'the photo is painted (not a black box)', lit)
        await pg.locator('#ds21 canvas').scroll_into_view_if_needed(); await pg.wait_for_timeout(400)
        box = await pg.locator('#ds21 canvas').bounding_box()
        async def tap(fx, fy):
            cvs = pg.locator('#ds21 canvas'); await cvs.scroll_into_view_if_needed(); box = await cvs.bounding_box()
            x, y = box['x'] + box['width'] * fx, box['y'] + box['height'] * fy
            if phone: await pg.touchscreen.tap(x, y)
            else: await pg.mouse.click(x, y)
            await pg.wait_for_timeout(120)
        async def press(sel): await pg.locator(sel).first.click(); await pg.wait_for_timeout(200)
        await press('#ds21 [data-act=clear]'); s = await st(); ok(len(s['cams']) == 0 and sum(len(r) for r in s['runs']) == 0, 'Start Over clears it')
        await press('#ds21 [data-mode=cameras]')
        await tap(.25, .4); await tap(.5, .45); await tap(.78, .4); s = await st(); ok(len(s['cams']) == 3, 'three taps place three cameras', len(s['cams']))
        if not phone:   # drag the aim dot of camera 3
            box = await pg.locator('#ds21 canvas').bounding_box(); k = s['cams'][2]; x0, y0 = box['x'] + box['width'] * k['ax'], box['y'] + box['height'] * k['ay']
            await pg.mouse.move(x0, y0); await pg.mouse.down(); await pg.mouse.move(x0 + 60, y0 + 30, steps=6); await pg.mouse.up(); await pg.wait_for_timeout(200)
            s2 = await st(); ok(abs(s2['cams'][2]['ax'] - k['ax']) > .02, 'dragging the blue dot aims the camera')
        await press('#ds21 [data-type=doorbell]'); s = await st(); ok(s['cams'][s['sel']]['t'] == 'doorbell', 'camera type changes')
        await press('#ds21 [data-del="0"]'); s = await st(); ok(len(s['cams']) == 2, 'Remove takes a camera off')
        await press('#ds21 [data-mode=lighting]')
        box = await pg.locator('#ds21 canvas').bounding_box()
        for fx, fy in [(.2, .3), (.4, .22), (.6, .22), (.8, .3)]: await tap(fx, fy)
        await press('#ds21 [data-act=run]'); await tap(.3, .6); await tap(.7, .6)
        s = await st(); ok([len(r) for r in s['runs']] == [4, 2], 'two light runs drawn', [len(r) for r in s['runs']])
        await press('#ds21 [data-look="2"]'); s = await st(); ok(s['look'] == 2, 'look changes to Christmas')
        await press('#ds21 [data-act=undo]'); s = await st(); ok([len(r) for r in s['runs']] == [4, 1], 'Undo removes the last point')
        await pg.screenshot(path=f'{OUT}/studio_{PAGE.strip("/")}_{W}_lights.png')
        # the visitor's own photo
        await pg.set_input_files('#ds21 [data-file]', '/tmp/v21_own.jpg'); await pg.wait_for_timeout(900); s = await st()
        ok(s['photo'] == 'mine' and not s['cams'], 'own photo loads and starts clean', s['photo'])
        ok('your photo' in (await pg.inner_text('#ds21 [data-tag]')).lower(), 'the picture is labelled Your Photo')
        await press('#ds21 [data-mode=cameras]'); box = await pg.locator('#ds21 canvas').bounding_box(); await tap(.3, .35); await tap(.7, .4)
        await press('#ds21 [data-mode=lighting]'); await tap(.15, .2); await tap(.5, .12); await tap(.85, .2)
        await press('#ds21 [data-act=save]'); await pg.wait_for_selector('#ds21 [data-shot] img'); dims = await pg.evaluate("(() => { const i = document.querySelector('#ds21 [data-shot] img'); return [i.naturalWidth, i.naturalHeight]; })()")
        ok(dims[0] >= 900 and dims[1] > dims[0] * .5, 'Save the Picture makes a real picture', dims)
        await press('#ds21 [data-act=send]'); await pg.wait_for_selector('#ds21 form.t21-form')
        await press('#ds21 form.t21-form button[type=submit]'); ok('name and a phone' in await pg.inner_text('#ds21 .t21-msg'), 'empty form is stopped with a plain message')
        await pg.fill('#ds21n', 'Test Visitor'); await pg.fill('#ds21p', '631-555-0177'); await pg.fill('#ds21t', '12 Example Rd, Riverhead'); await pg.fill('#ds21m', 'Front and driveway please.')
        await press('#ds21 form.t21-form button[type=submit]'); await pg.wait_for_selector('#ds21 .t21-done', timeout=15000)
        ok('Sent. We Have Your Design.' in await pg.inner_text('#ds21 .t21-done'), 'the page says it was sent only after the server said yes')
        await pg.screenshot(path=f'{OUT}/studio_{PAGE.strip("/")}_{W}_sent.png')
        ok(not errs, 'no page errors', errs[:3]); await b.close()
    time.sleep(.5); mails = sorted(glob.glob(MAIL + '/*.eml'), key=lambda p: int(os.path.basename(p)[:-4])); ok(len(mails) == before + 1, 'exactly one email reached the office inbox', len(mails) - before)
    if len(mails) > before:
        m = email.message_from_string(open(mails[-1], encoding='latin1').read()); parts = [x for x in m.walk()]
        img = [x for x in parts if x.get_content_type() in ('image/jpeg', 'image/png')]; text = ''.join(x.get_payload(decode=True).decode('utf8', 'replace') for x in parts if x.get_content_type() == 'text/plain')
        ok(m['To'] == 'pietstechsolutions@gmail.com', 'it is addressed to the office', m['To']); ok('Test Visitor' in (m['Subject'] or ''), 'subject names the visitor', m['Subject'])
        ok('Cameras placed: 2' in text and 'Light runs drawn: 1' in text and "visitor's own photo" in text and 'Front and driveway' in text, 'the email lists what was designed', text[text.find('DESIGN'):][:160].replace('\n', ' | '))
        if img: pic = Image.open(io.BytesIO(img[0].get_payload(decode=True))); ok(pic.size[0] >= 900, 'the design picture is attached and opens', pic.size); pic.save(f'{OUT}/emailed_{PAGE.strip("/")}_{W}.jpg')
        else: ok(False, 'the design picture is attached')
    print('RESULT', 'ALL PASS' if not fails else 'FAILED: ' + '; '.join(fails))
asyncio.run(main())
