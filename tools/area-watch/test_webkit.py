"""Piet Area Watch in WebKit, the engine family Safari uses (WebKitGTK on Linux). Must end with: WEBKIT ERRORS: []
It uses the same FAKE scanner server as the other tests. It is a strong hint, NOT proof, for Safari:
it is not Apple's Safari and not an iPhone (no touch, different sound and video parts). Check a real iPhone and Mac by hand.

Needs (Ubuntu):  apt-get install libwebkit2gtk-4.1-0 gir1.2-webkit2-4.1 python3-gi python3-gi-cairo gir1.2-gtk-3.0 gstreamer1.0-plugins-good xvfb
                 npm install --prefix tools/area-watch leaflet maplibre-gl@5.24.2
Run:             xvfb-run -a -s "-screen 0 1500x1100x24" /usr/bin/python3.12 tools/area-watch/test_webkit.py"""
import os, sys, json, pathlib, threading, tempfile, shutil, functools, http.server
os.environ.setdefault("WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS", "1")   # test box only: our own page, fake data
os.environ.setdefault("WEBKIT_DISABLE_DMABUF_RENDERER", "1"); os.environ.setdefault("WEBKIT_DISABLE_COMPOSITING_MODE", "1"); os.environ.setdefault("LIBGL_ALWAYS_SOFTWARE", "1")
import gi
gi.require_version("Gtk", "3.0"); gi.require_version("WebKit2", "4.1")
from gi.repository import Gtk, GLib, WebKit2
HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from mock_server import MOCK
PAGE = pathlib.Path(os.environ.get("AW_PAGE") or HERE.parents[1] / "public" / "area-watch.html")
LEAF = HERE / "node_modules" / "leaflet" / "dist"
MAPL = HERE / "node_modules" / "maplibre-gl" / "dist"
IPHONE_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1"
bad = []
def need(ok, what):
    if not ok: bad.append(what)
    return ok

# a copy of the page that loads the map library from this box (no internet here); nothing else is changed
tmp = pathlib.Path(tempfile.mkdtemp(prefix="paw_wk_"))
html = PAGE.read_text(encoding="utf-8")
M = "https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.2/dist/maplibre-gl"; L = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet"
assert M in html and L in html
html = html.replace(M, "maplibre/maplibre-gl").replace(L, "leaflet/leaflet")     # 3D map library, and the flat map the page falls back to
import re as _re
html = _re.sub(r' integrity="sha384-[^"]+" crossorigin="anonymous"', "", html)    # local files cannot pass a cross-origin fingerprint check: taken out of this test copy only
html, _n = _re.subn(r'SRI=\{[^}]*\}', "SRI={}", html); assert _n == 1
html = "\n".join(l for l in html.split("\n") if "fonts.googleapis.com" not in l)
CENSUS = "https://geocoding.geo.census.gov/geocoder/geographies/coordinates"; assert html.count(CENSUS) == 1
html = html.replace(CENSUS, "census.js")        # the Census answer comes from this box, so the locked frame that reads it can be tested for real
(tmp / "census.js").write_text('/**/cb(' + json.dumps({"result": {"geographies": {"County Subdivisions": [{"BASENAME": "Brook<b>haven", "NAME": "Brook<b>haven town"}], "Census Designated Places": [{"BASENAME": "Yaphank", "NAME": "Yaphank CDP"}], "Counties": [{"BASENAME": "Suffolk", "NAME": "Suffolk County"}]}}}) + ');', encoding="utf-8")
(tmp / "area-watch.html").write_text(html, encoding="utf-8"); shutil.copytree(LEAF, tmp / "leaflet")
(tmp / "maplibre").mkdir()
for f in ("maplibre-gl.js", "maplibre-gl.css"): shutil.copy(MAPL / f, tmp / "maplibre" / f)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(tmp)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{srv.server_address[1]}/area-watch.html"
ERRHOOK = "window.__errs=[];window.addEventListener('error',e=>{window.__errs.push(String(e.message||e.type)+' @'+(e.lineno||''))});window.addEventListener('unhandledrejection',e=>{window.__errs.push('promise: '+String(e.reason))});"

class Page:
    def __init__(self, w, h, ua=None):
        self.loop = GLib.MainLoop(); ucm = WebKit2.UserContentManager()
        for src in (ERRHOOK, MOCK):
            ucm.add_script(WebKit2.UserScript(src, WebKit2.UserContentInjectedFrames.TOP_FRAME, WebKit2.UserScriptInjectionTime.START, None, None))
        self.view = WebKit2.WebView(web_context=WebKit2.WebContext.new_ephemeral(), user_content_manager=ucm)   # fresh each time: no saved towns from the run before
        st = self.view.get_settings(); st.set_enable_developer_extras(True); st.set_media_playback_requires_user_gesture(False)
        if ua: st.set_user_agent(ua)
        self.win = Gtk.Window(); self.win.set_default_size(w, h); self.win.set_decorated(False); self.win.add(self.view); self.win.show_all(); self.win.resize(w, h)
        self.view.load_uri(URL); self.wait(2500)
        for _ in range(30):                           # the 3D map is tried first (slow in software); if this engine cannot draw it, the flat map loads
            if self.js("return !!(window.PAW&&PAW.mapok)"): break
            self.wait(800)
    def wait(self, ms):
        GLib.timeout_add(ms, self.loop.quit); self.loop.run()
    def js(self, expr):
        out = {}
        def done(view, res):
            try: out["v"] = json.loads(view.evaluate_javascript_finish(res).to_string())
            except Exception as e: out["e"] = str(e)
            self.loop.quit()
        self.view.evaluate_javascript("JSON.stringify((()=>{" + expr + "})())", -1, None, None, None, done); self.loop.run()
        if "e" in out: bad.append("script failed: " + out["e"][:160] + " <= " + expr[:70])
        return out.get("v")
    def shot(self, name):
        def done(view, res):
            try: view.get_snapshot_finish(res).write_to_png(str(HERE / name))
            except Exception as e: bad.append("snapshot failed: " + str(e))
            self.loop.quit()
        self.view.get_snapshot(WebKit2.SnapshotRegion.VISIBLE, WebKit2.SnapshotOptions.NONE, None, done); self.loop.run()
    def close(self): self.win.destroy()

BOX = "const B=s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return {x:r.left,y:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height}};"
OVER = "const W=innerWidth,o=[];document.querySelectorAll('#bar *,#panel *').forEach(e=>{const r=e.getBoundingClientRect();const clipped=()=>{for(let p=e.parentElement;p&&p!==document.body;p=p.parentElement){const ox=getComputedStyle(p).overflowX;if(ox==='auto'||ox==='scroll'||ox==='hidden'){const q=p.getBoundingClientRect();if(q.left>=-1&&q.right<=W+1)return true}}return false};if(r.width&&r.height&&(r.right>W+1||r.left<-1)&&!e.closest('#suggest')&&!e.closest('#sugg')&&getComputedStyle(e).position!=='absolute'&&!clipped())o.push((e.id||e.className||e.tagName)+':'+Math.round(r.left)+'-'+Math.round(r.right))});"

def phone(w, h, name):
    tag = f"webkit {w}x{h}"; pg = Page(w, h, IPHONE_UA)
    a = pg.js(BOX + OVER + "return {ver:navigator.userAgent,iw:innerWidth,ih:innerHeight,sw:document.documentElement.scrollWidth,errs:window.__errs,paw:typeof PAW,engine:window.PAW&&PAW.engine,mapok:window.PAW&&PAW.mapok,sheet:window.PAW&&PAW.sheet,cfg:window.PAW&&PAW.cfg,cams:window.PAW&&PAW.cams,road:window.PAW&&PAW.road,names:window.PAW&&PAW.names,"
              "tags:[...document.querySelectorAll('#tags .tag')].map(x=>x.firstChild.textContent),net:document.getElementById('net').textContent,bar:B('#bar'),panel:B('#panel'),grab:B('#grab'),go:B('#go'),search:B('#search'),lay:B('#basebtn'),"
              "fs:['search','host','port','allfilter'].map(i=>parseFloat(getComputedStyle(document.getElementById(i)).fontSize)),ff:getComputedStyle(document.getElementById('search')).fontFamily,over:o.slice(0,6),"
              "blur:getComputedStyle(document.getElementById('panel')).webkitBackdropFilter||getComputedStyle(document.getElementById('panel')).backdropFilter}")
    if not need(a is not None, tag + ": page did not answer"): pg.close(); return
    print(tag, "| window", a["iw"], "x", a["ih"], "| script errors", a["errs"], "| channels systems", a["cfg"], "| plate readers", a["cams"], "| road cams", a["road"], "| map:", a["engine"], "| glass blur:", a["blur"])
    need(a["iw"] == w, f"{tag}: window is {a['iw']} wide, not {w}")
    need(a["paw"] == "object" and a["mapok"] and a["engine"] in ("3d", "flat"), f"{tag}: the page script or the map did not start ({a['paw']}, map {a['engine']})")
    need(not a["errs"], f"{tag}: script errors {a['errs']}")
    need(a["sw"] <= a["iw"] and not a["over"], f"{tag}: wider than the screen {a['sw']} {a['over']}")
    need(a["sheet"] == "half" and a["grab"] and a["grab"]["h"] >= 40, f"{tag}: phone sheet/handle wrong {a['sheet']} {a['grab']}")
    need(a["cfg"] == 5 and a["tags"] == ["All My Towns"] and a["net"] == "ready", f"{tag}: did not load the channel list / towns: {a['cfg']} {a['tags']} {a['net']}")
    need(a["go"] and a["go"]["b"] <= a["ih"], f"{tag}: Listen live is below the screen at first look")
    need(a["lay"] and a["lay"]["y"] >= a["bar"]["b"] and a["lay"]["b"] <= a["panel"]["y"], f"{tag}: map picker hidden {a['lay']}")
    need(min(a["fs"]) >= 16, f"{tag}: text box under 16px {a['fs']}")
    need(a["blur"] and "blur" in a["blur"], f"{tag}: glass blur not applied ({a['blur']})")
    need(a["cams"] > 300 and a["road"] >= 2, f"{tag}: cameras not loaded ({a['cams']} plate readers, {a['road']} road cameras)")
    pg.shot(f"shot_wk_{name}_half.png")
    pg.js("document.getElementById('grab').click();return 1"); pg.wait(500)
    b = pg.js(BOX + "return {sheet:PAW.sheet,panel:B('#panel'),go:B('#go'),now:B('#now'),bar:B('#bar'),ih:innerHeight}")
    need(b["sheet"] == "peek" and b["panel"]["h"] <= 170, f"{tag}: mini player wrong: {b['sheet']} height {round(b['panel']['h'])}")
    need(b["go"] and b["go"]["w"] >= 110 and b["go"]["b"] <= b["ih"] and b["go"]["x"] > b["now"]["x"] + 40, f"{tag}: mini player layout wrong (button {b['go']}, title {b['now']})")
    pg.js("document.getElementById('go').click();return 1"); pg.wait(700)
    c = pg.js("window.__lastws.fire(1,103);return {run:PAW.running,net:document.getElementById('net').textContent,go:document.getElementById('go').textContent}"); pg.wait(500)
    d = pg.js("return {recent:PAW.recent,errs:window.__errs}")
    need(c["run"] and c["net"] == "live" and c["go"] == "Stop", f"{tag}: Listen live did not start {c}")
    need(d["recent"] == 1 and not d["errs"], f"{tag}: a live call did not go through the player {d}")
    pg.shot(f"shot_wk_{name}_peek.png")
    pg.js("document.getElementById('grab').click();return 1"); pg.wait(400)
    pg.js("const s=document.getElementById('search');s.focus();s.value='port j';s.dispatchEvent(new Event('input',{bubbles:true}));return 1"); pg.wait(500)
    e = pg.js(BOX + "return {sheet:PAW.sheet,n:document.querySelectorAll('#sugg button').length,sugg:B('#sugg'),ih:innerHeight}")
    need(e["sheet"] == "full" and e["n"] == 2, f"{tag}: search did not open the sheet or list towns {e}")
    pg.shot(f"shot_wk_{name}_search.png")
    pg.js("document.querySelector('#sugg button').click();return 1"); pg.wait(900)
    f = pg.js("return {sheet:PAW.sheet,tags:[...document.querySelectorAll('#tags .tag')].map(x=>x.firstChild.textContent)}")
    need(f["sheet"] == "half" and "Port Jefferson" in f["tags"], f"{tag}: picking a town failed {f}")
    pg.js("PAW.open('cam','1');return 1"); pg.wait(2600)       # the camera detail sheet
    k = pg.js(BOX + "return {sel:PAW.sel,open:document.getElementById('detail').classList.contains('open'),d:B('#detail'),title:document.getElementById('dtitle').textContent,sub:document.getElementById('dsub').textContent,acts:document.querySelectorAll('#dact a').length,panelop:getComputedStyle(document.getElementById('panel')).opacity,ih:innerHeight,iw:innerWidth,errs:window.__errs}")
    need(k["sel"] == "cam:1" and k["open"] and k["acts"] == 3 and "Riverhead" in k["sub"], f"{tag}: camera details did not open right {k}")
    need(k["d"] and k["d"]["b"] <= k["ih"] + 1 and k["d"]["r"] <= k["iw"] + 1 and k["d"]["y"] > 50, f"{tag}: camera details off the screen {k['d']}")
    need(float(k["panelop"]) < 0.1 and not k["errs"], f"{tag}: the main sheet still shows under the camera details, or a script error {k['panelop']} {k['errs']}")
    pg.shot(f"shot_wk_{name}_camera.png")
    pg.js("document.getElementById('dclose').click();return 1"); pg.wait(500)
    pg.js("document.querySelector('#histcard > summary').click();return 1"); pg.wait(900)
    g = pg.js("return {hist:PAW.hist,msg:document.getElementById('histmsg').textContent,errs:window.__errs}")
    need(g["hist"] >= 3 and not g["errs"], f"{tag}: Missed something did not list calls {g}")
    pg.close()

def desk(w, h, name):
    tag = f"webkit {w}x{h}"; pg = Page(w, h)
    a = pg.js(BOX + OVER + "return {iw:innerWidth,ih:innerHeight,sw:document.documentElement.scrollWidth,errs:window.__errs,paw:typeof PAW,grab:B('#grab'),panel:B('#panel'),zoom:B('.leaflet-control-zoom')||B('.maplibregl-ctrl-zoom-in'),lay:B('#basebtn'),strip:B('#strip'),over:o.slice(0,6),cfg:window.PAW&&PAW.cfg,engine:window.PAW&&PAW.engine,mapok:window.PAW&&PAW.mapok}")
    if not need(a is not None, tag + ": page did not answer"): pg.close(); return
    print(tag, "| window", a["iw"], "x", a["ih"], "| script errors", a["errs"], "| map:", a["engine"])
    need(a["paw"] == "object" and not a["errs"] and a["cfg"] == 5 and a["mapok"], f"{tag}: page did not start clean {a['paw']} {a['errs']} {a['cfg']} map {a['engine']}")
    need(a["sw"] <= a["iw"] and not a["over"], f"{tag}: wider than the screen {a['over']}")
    need(a["grab"] is None or a["grab"]["h"] == 0, f"{tag}: phone handle shows on a computer")
    need(a["panel"]["b"] <= a["ih"] and abs(a["panel"]["w"] - 380) < 2, f"{tag}: panel size wrong {a['panel']}")
    need(a["zoom"] and a["lay"] and a["zoom"]["b"] <= a["lay"]["y"] + 1 and a["lay"]["r"] <= a["iw"], f"{tag}: map buttons overlap or are off the screen {a['zoom']} {a['lay']}")
    need(a["strip"] and a["strip"]["x"] >= a["panel"]["r"] and a["strip"]["b"] <= a["ih"] and a["strip"]["r"] <= a["iw"], f"{tag}: the live camera strip is hidden or overlaps the panel {a['strip']}")
    pg.shot(f"shot_wk_{name}.png")
    pg.js("PAW.open('cam','1');return 1"); pg.wait(2600)
    k = pg.js(BOX + "return {sel:PAW.sel,d:B('#detail'),strip:B('#strip'),sub:document.getElementById('dsub').textContent,errs:window.__errs}")
    need(k["sel"] == "cam:1" and k["d"] and k["d"]["r"] <= a["iw"] and k["d"]["b"] <= a["ih"] and "Riverhead" in k["sub"] and not k["errs"], f"{tag}: camera details wrong {k}")
    need(k["strip"]["r"] <= k["d"]["x"], f"{tag}: the camera strip runs under the details {k['strip']} {k['d']}")
    pg.shot(f"shot_wk_{name}_camera.png")
    pg.js("window.__nonom=1;PAW.open('lpr',7);return 1"); pg.wait(3000)      # the first town lookup is down: the Census answer must come through the locked frame
    c = pg.js("return {sub:document.getElementById('dsub').textContent,frames:document.querySelectorAll('iframe').length,bold:document.querySelectorAll('#dsub b').length,errs:window.__errs}")
    print(tag, "| town from the locked Census frame:", c["sub"])
    need("Yaphank" in c["sub"] and "Town of Brook<b>haven" in c["sub"] and "Suffolk County" in c["sub"] and c["bold"] == 0, f"{tag}: the Census town lookup through the locked frame did not fill in (or its text was read as code): {c}")
    need(c["frames"] == 0 and not c["errs"], f"{tag}: the locked frame was left behind, or a script error: {c}")
    pg.close()

if __name__ == "__main__":
    print("engine: WebKitGTK", WebKit2.get_major_version(), WebKit2.get_minor_version(), WebKit2.get_micro_version())
    phone(390, 844, "p390"); phone(375, 667, "p375"); desk(1280, 860, "desk")
    shutil.rmtree(tmp, ignore_errors=True)
    print("WEBKIT ERRORS:", bad)
