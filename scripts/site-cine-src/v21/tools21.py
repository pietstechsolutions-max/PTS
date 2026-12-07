# tools21.py SITE_DIR  -  v21 (Dec 6 2026, Matt: "make everything real ... make sure its just not a test demo").
# The real tools live ON the new pages: the Design Studio on design-studio.html and lighting.html, the Website Builder on websites.html.
# Run on any built folder (work/site for the demo copy, site_release for the release) after build.py + mkshell15.py. Safe to run twice.
import sys, re, os, glob, shutil
SITE = os.path.abspath(sys.argv[1]); SRC = '/home/claude/work/site/assets/cine/tools21'
DST = os.path.join(SITE, 'assets/cine/tools21')
if DST != SRC: shutil.copytree(SRC, DST, dirs_exist_ok=True)
rd = lambda n: open(os.path.join(SITE, n), encoding='utf-8').read()
def wr(n, h): open(os.path.join(SITE, n), 'w', encoding='utf-8').write(h)
DEMO = re.compile(r'<section class="band demo16" id="demo">.*?</section>', re.S)
def wire(h, js):
    p = '/' if 'href="/assets/cine/site.css"' in h else ''
    link = f'<link rel="stylesheet" href="{p}assets/cine/tools21/tools21.css">'; tag = f'<script src="{p}assets/cine/tools21/{js}" defer></script>'
    if link not in h: i = h.index('</head>'); h = h[:i] + link + '\n' + h[i:]
    if tag not in h: i = h.rindex('</body>'); h = h[:i] + tag + '\n' + h[i:]
    return h
def band(id_, label, h2, lede, mount):
    return (f'<section class="band tool21" id="{id_}"><div class="wrap"><p class="label rv"><span class="leds"></span>{label}</p><h2 class="h2 words">{h2}</h2>'
            f'<p class="lede rv">{lede}</p>\n  {mount}</div></section>')
NOJS = '<noscript><p>This tool needs JavaScript. Call or text 631-871-5957 and we do it with you.</p></noscript>'
done = []
# ---- Design Studio page: the studio itself replaces the "open the demo" band
h = rd('design-studio.html')
if 'id="ds21"' not in h:
    h, k = DEMO.subn(lambda m: band('studio', 'The Design Studio', 'Your Photo. Your Cameras. Your Lights.',
        'Use a photo of your own home or business. Place the cameras, draw the lighting, then send it to us for a real layout and quote.',
        '<div class="t21" id="ds21" data-mode="cameras">' + NOJS + '</div>'), h, count=1); assert k == 1, 'design-studio demo band'
    h, k = re.subn(r'href="(?:https://pietstechsolutions\.com)?/?design-studio-demo(?:\.html)?(#[\w-]*)?"', 'href="#studio"', h); assert k >= 1
    old = 'Download the picture you just made and text or email it with the address. That is enough to start.'
    assert old in h; h = h.replace(old, 'Press Send It To Piets. Your picture and your number come straight to our office. That is enough to start.')
    wr('design-studio.html', wire(h, 'studio21.js')); done.append('design-studio')
# ---- Lighting page: the same studio, opened on lighting, right before the quote form
h = rd('lighting.html')
if 'id="ds21"' not in h:
    i = h.index('<section class="band qband" id="quote"')
    h = h[:i] + band('studio', 'Try It On Your Own House', 'Draw The Lights Before You Buy Them.',
        'Use a photo of your own home or business. Tap along the roofline, pick the look, then send it to us for a real quote.',
        '<div class="t21" id="ds21" data-mode="lighting">' + NOJS + '</div>') + '\n' + h[i:]
    wr('lighting.html', wire(h, 'studio21.js')); done.append('lighting')
# ---- Websites page: the builder replaces the "open the demo" band
h = rd('websites.html')
if 'id="wb21"' not in h:
    h, k = DEMO.subn(lambda m: band('build', 'The Website Builder', 'Build Your Demo In About A Minute.',
        'Four short steps and your real photos. Your demo opens right here, and a copy goes to Piets so a real person follows up.',
        '<div class="t21" id="wb21">' + NOJS + '</div>'), h, count=1); assert k == 1, 'websites demo band'
    h, k = re.subn(r'href="(?:https://pietstechsolutions\.com)?/?websites-demo(?:\.html)?(#[\w-]*)?"', 'href="#build"', h); assert k >= 1
    wr('websites.html', wire(h, 'builder21.js')); done.append('websites')
# ---- every other page: old links to the two retired -demo pages go to the real tools
n = 0
PRE = r'href="((?:\.\./)*/?|https://pietstechsolutions\.com/)'
for f in glob.glob(SITE + '/**/*.html', recursive=True):
    s = open(f, encoding='utf-8').read(); up = '../' * os.path.relpath(f, SITE).count(os.sep)
    def fix(m, page, frag):
        pre = m.group(1); ext = '.html' if '.html' in m.group(0) else ''
        if pre.startswith('https://'): pre, ext = up, '.html'      # the demo copy pointed at the live site; the real tool is in the copy now
        return 'href="' + pre + page + ext + '#' + frag + '"'
    s2 = re.sub(PRE + r'design-studio(?:-demo)?(?:\.html)?\?mode=coverage"', lambda m: 'href="' + (up if m.group(1).startswith('https://') else m.group(1)) + ('coverage-demo.html"' if ('.html' in m.group(0) or m.group(1).startswith('https://')) else 'coverage-demo"'), s)   # the floor plan planner has its own page
    o = re.sub(PRE + r'design-studio-demo(?:\.html)?(#[\w-]*)?"', lambda m: fix(m, 'design-studio', 'studio'), s2)
    o = re.sub(PRE + r'websites-demo(?:\.html)?(#[\w-]*)?"', lambda m: fix(m, 'websites', 'build'), o)
    if o != s: open(f, 'w', encoding='utf-8').write(o); n += 1
print('tools21:', ','.join(done) or 'already in', '| pages with old demo links fixed:', n, '|', os.path.relpath(SITE, '/home/claude'))
