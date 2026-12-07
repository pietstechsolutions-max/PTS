# pub21extra.py DST -> the demo copy (512-file limit) carries the Site Studio engine the new Website Builder loads as ONE file:
# the 11 engine scripts and the 6 language packs joined in order. The release keeps them as the separate files already in the repo.
import sys, os, re
DST = sys.argv[1]; PUB = '/home/claude/pts-cine/public/assets/site-studio'
need = ['trades.js', 'scenes.js', 'heroes-core.js', 'hero-photo.js', 'hero-plumbing.js', 'hero-xray.js', 'hero-auto.js', 'hero-shine.js', 'hero-cabinet.js', 'engine.js', 'studio-config.js'] + ['lang/' + c + '.js' for c in ('es', 'fr', 'de', 'pt', 'it', 'pl')]
out = os.path.join(DST, 'assets/site-studio/engine-all.js'); os.makedirs(os.path.dirname(out), exist_ok=True)
open(out, 'w', encoding='utf-8').write('\n;'.join('/* ' + f + ' */\n' + open(os.path.join(PUB, f), encoding='utf-8').read() for f in need) + '\n')
b = os.path.join(DST, 'assets/cine/tools21/builder21.js'); s = open(b, encoding='utf-8').read()
s, k = re.subn(r"var FILES = \[[^\]]*\];", "var FILES = ['engine-all.js'];", s, count=1); assert k == 1; open(b, 'w', encoding='utf-8').write(s)
tot = sum(len(fs) for _, _, fs in os.walk(DST)); print('pub21extra: engine joined into one file,', os.path.getsize(out) // 1024, 'KB | DEMO FILES', tot); assert tot <= 512, 'over the artifact limit'
# demo copy only: the Client Login link opens the hub preview (the real site uses /hub)
HUBPREV = 'https://claude.ai/artifact/FKjcBeEMj2rKNeHekrMuzt'; n21 = 0
for dp, _, fs in os.walk(DST):
    for f in fs:
        if f.endswith('.html'):
            p = os.path.join(dp, f); h = open(p, encoding='utf-8').read()
            h2 = re.sub(r'class="login21" href="[^"]*"', 'class="login21" href="' + HUBPREV + '" target="_blank" rel="noopener"', h)
            if h2 != h: open(p, 'w', encoding='utf-8').write(h2); n21 += 1
print('pub21extra: Client Login points at the hub preview on', n21, 'pages')
