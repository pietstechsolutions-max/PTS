# release15.py - build the release set (root-absolute links) and lay it into the release repo's scripts/site-cine (no git here)
import os, shutil, subprocess, glob, sys
W = '/home/claude/work'; REL = W + '/site_release'; CINE = '/home/claude/pts-cine/scripts/site-cine'
SKIP = {'v13-camera.webp'}
n = 0
for root, _, files in os.walk(W + '/site/assets'):
    for f in files:
        if f in SKIP: continue
        src = os.path.join(root, f); dst = os.path.join(REL, os.path.relpath(src, W + '/site'))
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        if not os.path.exists(dst) or os.path.getmtime(src) > os.path.getmtime(dst) or os.path.getsize(src) != os.path.getsize(dst): shutil.copy2(src, dst); n += 1
print('assets copied to site_release:', n)
env = dict(os.environ, V14='1', MODE='site', OUT=REL); env.pop('SKIN15', None)
r = subprocess.run(['python3', W + '/scripts/build.py'], capture_output=True, text=True, env=env, cwd=W); print(r.stdout.strip().splitlines()[-1] if r.stdout.strip() else r.stderr[-600:])
assert r.returncode == 0, r.stderr[-800:]
r = subprocess.run(['python3', W + '/scripts/mkshell15.py', REL], capture_output=True, text=True); print(r.stdout.strip() or r.stderr[-400:]); assert r.returncode == 0
r = subprocess.run(['python3', W + '/scripts/tools21.py', REL], capture_output=True, text=True); print(r.stdout.strip() or r.stderr[-600:]); assert r.returncode == 0   # v21: the real tools live on the new pages
h = 0
for f in glob.glob(REL + '/*.html'): shutil.copy2(f, CINE + '/' + os.path.basename(f)); h += 1
for sub in ('blog', 'locations'):   # v16.3: the blog and the service-area pages are pages of the new site too
    os.makedirs(CINE + '/' + sub, exist_ok=True)
    for f in glob.glob(REL + '/' + sub + '/*.html'): shutil.copy2(f, CINE + '/' + sub + '/' + os.path.basename(f)); h += 1
a = 0
for root, _, files in os.walk(REL + '/assets/cine'):
    for f in files:
        src = os.path.join(root, f); dst = os.path.join(CINE, 'assets', 'cine', os.path.relpath(src, REL + '/assets/cine'))
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        if not os.path.exists(dst) or open(src, 'rb').read() != open(dst, 'rb').read(): shutil.copy2(src, dst); a += 1
print('release pages laid:', h, '| cine assets changed:', a)
r = subprocess.run(['python3', W + '/scripts/v18tool.py'], capture_output=True, text=True); print(r.stdout.strip() or r.stderr[-600:]); assert r.returncode == 0   # v18: the 13 working-tool pages join the new site
