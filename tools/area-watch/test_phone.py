"""Piet Area Watch phone test: the page at phone, tablet and sideways sizes with a touch screen, using the same
FAKE scanner server as test_mock.py. Must end with: PHONE ERRORS: []
It runs in Chrome's engine made to look like a phone. It is NOT a real iPhone and NOT Safari: check those by hand.
Run:  python3 tools/area-watch/test_phone.py"""
from playwright.sync_api import sync_playwright
import test_mock as T
HERE=T.HERE
bad=[]
def need(ok,what):
    if not ok: bad.append(what)
    return ok
BOX="(s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return {x:r.left,y:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height}})"
def box(pg,sel): return pg.evaluate(BOX+"("+repr(sel)+")")
def overflow(pg,tag):
    w=pg.evaluate("[document.documentElement.scrollWidth,innerWidth]")
    need(w[0]<=w[1],f"{tag}: page is wider than the screen ({w[0]} > {w[1]})")
    out=pg.evaluate("""(()=>{const W=innerWidth,o=[];document.querySelectorAll('#bar *,#panel *').forEach(e=>{const r=e.getBoundingClientRect();
      const clipped=()=>{for(let p=e.parentElement;p&&p!==document.body;p=p.parentElement){const ox=getComputedStyle(p).overflowX;if(ox==='auto'||ox==='scroll'||ox==='hidden'){const q=p.getBoundingClientRect();if(q.left>=-1&&q.right<=W+1)return true}}return false};   // inside a sideways-scrolling row that itself fits: not sticking out
      if(r.width&&r.height&&(r.right>W+1||r.left<-1)&&!e.closest('#suggest')&&!e.closest('#sugg')&&getComputedStyle(e).position!=='absolute'&&!clipped())o.push((e.id||e.className||e.tagName)+':'+Math.round(r.left)+'-'+Math.round(r.right))});return o.slice(0,6)})()""")
    need(not out,f"{tag}: sticks out past the screen edge: {out}")

def phone(vw,vh,shot):
    tag=f"{vw}x{vh}"
    with sync_playwright() as p:
        b,pg=T.open_page(p,vw,vh,phone=True)
        ih=pg.evaluate("innerHeight"); bar=box(pg,'#bar')
        overflow(pg,tag+" first look")
        need(pg.evaluate("PAW.sheet")=="half",f"{tag}: sheet does not start at half")
        need(box(pg,'#mode') is None or box(pg,'#mode')['h']==0,f"{tag}: the computer view switch shows on a phone")
        g=box(pg,'#grab'); need(g and g['h']>=40 and g['w']>=200,f"{tag}: handle too small {g}")
        go=box(pg,'#go'); need(go and go['b']<=ih,f"{tag}: Listen live is below the screen at first look (bottom {go and round(go['b'])} of {ih})")
        s=box(pg,'#search'); need(s and s['y']>bar['b'] and s['b']<ih,f"{tag}: search box not on screen")
        lay=box(pg,'#basebtn'); pn=box(pg,'#panel')
        need(lay and lay['y']>=bar['b'] and lay['b']<=pn['y'] and lay['r']<=vw,f"{tag}: map picker (satellite / street) is hidden: {lay} panel top {pn['y']}")
        need(pg.evaluate("PAW.engine")=="3d",f"{tag}: the 3D map did not start")
        fs=pg.evaluate("['search','host','port','allfilter'].map(i=>parseFloat(getComputedStyle(document.getElementById(i)).fontSize))")
        need(min(fs)>=16,f"{tag}: a text box is under 16px, an iPhone would zoom in on it: {fs}")
        pg.screenshot(path=str(HERE/f"shot_{shot}_half.png"))
        # peek: just the player, most of the screen is map
        pg.tap('#grab'); pg.wait_for_timeout(450)
        need(pg.evaluate("PAW.sheet")=="peek",f"{tag}: tap on the handle did not shrink the sheet")
        # sheet down = the map is showing: a one-line camera finder sits under the bar, clear of the map buttons and the key
        cf=box(pg,'#camfind'); br=box(pg,'#bar'); bb=box(pg,'#basebtn'); mk=box(pg,'#mapkey')
        need(cf and cf['h']>=40 and cf['y']>=br['b']-1 and cf['x']>=0 and cf['r']<=pg.evaluate('innerWidth')+1,f"{tag}: the phone camera finder is missing or off the screen {cf}")
        need(cf and bb and bb['y']>=cf['b']-1,f"{tag}: the map button sits on the camera finder {bb} {cf}")
        need(cf and mk and (mk['h']==0 or mk['y']>=cf['b']-1),f"{tag}: the map key sits on the camera finder {mk} {cf}")
        pn=box(pg,'#panel'); go=box(pg,'#go')
        need(pn['h']<=170,f"{tag}: mini player is too tall ({round(pn['h'])})")
        need(go and go['y']>=pn['y'] and go['b']<=ih and go['w']>=110,f"{tag}: Listen live not usable in the mini player {go}")
        need(pn['y']-bar['b']>=ih*0.55,f"{tag}: map too small with the mini player ({round(pn['y']-bar['b'])} of {ih})")
        overflow(pg,tag+" mini player")
        pg.tap('#go'); pg.wait_for_timeout(600)
        need(pg.evaluate("PAW.running") and pg.inner_text('#go')=="Stop",f"{tag}: Listen live in the mini player did not start")
        pg.evaluate("window.__lastws.fire(1,103)"); pg.wait_for_timeout(350)     # the fake call is silent and ends at once
        need(pg.evaluate("PAW.recent")==1,f"{tag}: a live call did not play from the mini player")
        pg.screenshot(path=str(HERE/f"shot_{shot}_peek.png"))
        # tap a live road camera on the map: the detail sheet opens with its picture, facts and buttons, all on screen
        pg.tap('#grab'); pg.wait_for_timeout(2400)         # back to half; let the map finish gliding
        FIND="""(()=>{const bar=document.getElementById('bar').getBoundingClientRect().bottom,top=document.getElementById('panel').getBoundingClientRect().top;
            for(const id of ['1','2']){const q=PAW.xy('cam',id);if(q&&q[0]>14&&q[0]<innerWidth-14&&q[1]>bar+14&&q[1]<top-14)return q}return null})()"""
        pt=pg.evaluate(FIND)
        if pt is None:      # the dot is outside the small strip of map above the sheet: drag the map to it, like a person would
            pg.evaluate("""(()=>{const bar=document.getElementById('bar').getBoundingClientRect().bottom,top=document.getElementById('panel').getBoundingClientRect().top,q=PAW.xy('cam','1');
                PAW.gl.panBy([q[0]-innerWidth/2,q[1]-(bar+top)/2],{duration:0})})()"""); pg.wait_for_timeout(700); pt=pg.evaluate(FIND)
        if need(pt is not None,f"{tag}: no live road camera dot above the half sheet"):
            pg.touchscreen.tap(pt[0],pt[1]); pg.wait_for_timeout(3000)
            need(pg.evaluate("PAW.sel").startswith("cam:"),f"{tag}: tapping a camera dot did not open it ({pg.evaluate('PAW.sel')})")
            d=box(pg,'#detail'); need(d and d['y']>=bar['b']-1 and d['b']<=ih+1 and d['x']>=0 and d['r']<=vw,f"{tag}: camera details run off the screen {d}")
            md=box(pg,'#dmedia'); need(md and md['w']>=min(vw*0.8,420) and md['y']>=d['y'],f"{tag}: camera picture box wrong {md}")
            need(float(pg.evaluate("getComputedStyle(document.getElementById('panel')).opacity"))<0.1,f"{tag}: the main sheet still shows under the camera details")
            need(len(pg.inner_text('#dtitle'))>3 and pg.evaluate("document.querySelectorAll('#dact a').length")==3,f"{tag}: camera details are missing the title or the buttons")
            need('Riverhead' in pg.inner_text('#dsub'),f"{tag}: camera details did not find the town: {pg.inner_text('#dsub')}")
            mk=box(pg,'.selmk'); need(mk and mk['y']>bar['b'] and mk['b']<d['y'],f"{tag}: the camera's spot on the map is hidden behind the details {mk}")
            overflow(pg,tag+" camera details")
            pg.screenshot(path=str(HERE/f"shot_{shot}_camera.png"))
            pg.tap('#dclose'); pg.wait_for_timeout(500)
            need(pg.evaluate("PAW.sel")=="" and not pg.evaluate("document.getElementById('detail').classList.contains('open')"),f"{tag}: the close button did not close the camera details")
            pg.evaluate("PAW.open('lpr',3)"); pg.wait_for_timeout(2600)
            need(pg.inner_text('#dkick').lower()=="plate reader" and pg.evaluate("document.querySelectorAll('#dfacts > div').length")>=5,f"{tag}: plate-reader details incomplete")
            overflow(pg,tag+" plate-reader details")
            pg.tap('#dclose'); pg.wait_for_timeout(400)
        # the wall of every live camera
        pg.evaluate("document.getElementById('wallbtn3').click()"); pg.wait_for_timeout(500)
        need(pg.evaluate("document.getElementById('wall').classList.contains('open')") and pg.evaluate("document.querySelectorAll('#wallgrid .tile').length")>=1,f"{tag}: the camera wall did not open")
        wr=pg.evaluate("""(()=>{const t=[...document.querySelectorAll('#wallgrid .tile')].map(e=>e.getBoundingClientRect());let bad=0;for(let i=0;i<t.length;i++)for(let j=i+1;j<t.length;j++){const a=t[i],b=t[j];if(a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)bad++}return [t.length,bad,t.length?Math.round(t[0].height):0]})()""")
        need(wr[0]>=10 and wr[1]==0 and wr[2]>=80,f"{tag}: camera wall pictures overlap or are squeezed flat {wr}")
        overflow(pg,tag+" camera wall")
        pg.tap('#wallclose'); pg.wait_for_timeout(300)
        # search: the sheet goes full so the town list fits above the keyboard, then back to half
        pg.tap('#grab'); pg.wait_for_timeout(350)
        if pg.evaluate("PAW.sheet")!="half": pg.tap('#grab'); pg.wait_for_timeout(350)
        pg.tap('#search'); pg.wait_for_timeout(450)
        need(pg.evaluate("PAW.sheet")=="full",f"{tag}: tapping the search box did not open the sheet fully")
        pg.keyboard.type("port j"); pg.wait_for_timeout(300)
        sg=box(pg,'#sugg'); need(sg and sg['b']<=ih*0.62+60,f"{tag}: town list runs under where the keyboard sits (bottom {sg and round(sg['b'])} of {ih})")
        pg.screenshot(path=str(HERE/f"shot_{shot}_search.png"))
        pg.tap('#sugg button'); pg.wait_for_timeout(800)
        need(pg.evaluate("PAW.sheet")=="half",f"{tag}: sheet did not go back to half after picking a town")
        tg=pg.eval_on_selector_all('#tags .tag','e=>e.map(x=>x.firstChild.textContent)')
        need(any('Port Jefferson' in x for x in tg),f"{tag}: picked town not added: {tg}")
        overflow(pg,tag+" after search")
        # swipe on the handle: up = bigger, down = smaller
        g=box(pg,'#grab'); cx=g['x']+g['w']/2; cy=g['y']+g['h']/2
        pg.evaluate("""([x,y,d])=>{const g=document.getElementById('grab'),ev=(t,yy)=>g.dispatchEvent(new PointerEvent(t,{bubbles:true,clientX:x,clientY:yy,pointerId:7,pointerType:'touch'}));ev('pointerdown',y);ev('pointerup',y+d)}""",[cx,cy,-80]); pg.wait_for_timeout(350)
        need(pg.evaluate("PAW.sheet")=="full",f"{tag}: swipe up on the handle did not grow the sheet")
        pg.evaluate("""([x,y,d])=>{const g=document.getElementById('grab'),ev=(t,yy)=>g.dispatchEvent(new PointerEvent(t,{bubbles:true,clientX:x,clientY:yy,pointerId:8,pointerType:'touch'}));ev('pointerdown',y);ev('pointerup',y+d)}""",[cx,80,90]); pg.wait_for_timeout(350)
        need(pg.evaluate("PAW.sheet")=="half",f"{tag}: swipe down on the handle did not shrink the sheet")
        b.close()

def wide(vw,vh,shot,touch):
    """tablet, phone held sideways, computer: the panel sits on the left, no handle"""
    tag=f"{vw}x{vh}"
    with sync_playwright() as p:
        b,pg=T.open_page(p,vw,vh,phone=touch)
        overflow(pg,tag)
        need(box(pg,'#grab') is None or box(pg,'#grab')['h']==0,f"{tag}: phone handle shows on a wide screen")
        sg=box(pg,'#mode'); br=box(pg,'#bar'); need(sg and sg['h']>=30 and sg['x']>=br['x'] and sg['r']<=br['r'],f"{tag}: the Scanner / Camera map switch is missing or outside the bar {sg}")
        pn=box(pg,'#panel'); ih=pg.evaluate("innerHeight"); need(pn['b']<=ih and pn['x']>=0,f"{tag}: panel runs off the screen {pn}")
        for c in ('.maplibregl-ctrl-zoom-in','#basebtn'):
            z=box(pg,c); need(z and z['h']>0 and z['b']<=ih and z['r']<=vw,f"{tag}: map button missing {c} {z}")
            top=pg.evaluate("(s=>{const e=document.querySelector(s),r=e.getBoundingClientRect(),h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return e.contains(h)})",c)
            need(top,f"{tag}: map button {c} is covered by something")
        pg.screenshot(path=str(HERE/f"shot_{shot}.png"))
        # camera details on a wide screen: the panel on the right, the camera's spot still in view
        pg.evaluate("PAW.open('cam','1')"); pg.wait_for_timeout(3200)
        d=box(pg,'#detail'); mk=box(pg,'.selmk'); pn=box(pg,'#panel'); op=float(pg.evaluate("getComputedStyle(document.getElementById('panel')).opacity"))
        need(d and d['r']<=vw and d['b']<=ih and d['y']>=0,f"{tag}: camera details run off the screen {d}")
        if vw<1000: need(op<0.1,f"{tag}: the left panel is not hidden under the camera details (opacity {op})")
        need(mk and mk['r']<d['x'] and mk['x']>(0 if vw<1000 else pn['r']),f"{tag}: the camera's spot on the map is hidden behind a panel {mk} (details start at {d and d['x']})")
        pg.screenshot(path=str(HERE/f"shot_{shot}_camera.png")); b.close()

def wake():
    """phone wakes up: a live link answers and is kept; a dead link is replaced; no link at all reconnects at once"""
    with sync_playwright() as p:
        b,pg=T.open_page(p,390,844,phone=True)
        pg.tap('#go'); pg.wait_for_timeout(600)
        hide="(h=>{Object.defineProperty(document,'hidden',{value:h,configurable:true});document.dispatchEvent(new Event('visibilitychange'))})"
        pg.evaluate("window.__n0=Date.now;"+hide+"(true)"); pg.evaluate("Date.now=()=>window.__n0()+60000"); n0=pg.evaluate("window.__urls.length")
        pg.evaluate(hide+"(false)"); pg.wait_for_timeout(4600)
        need('["VER"]' in pg.evaluate("window.__sent.slice(-3)"),"wake: did not ask the server if it is still there")
        need(pg.evaluate("window.__urls.length")==n0,"wake: replaced a link that was still alive")
        pg.evaluate("window.__nover=1;"+hide+"(true)"); pg.evaluate("Date.now=()=>window.__n0()+130000"); pg.evaluate(hide+"(false)"); pg.wait_for_timeout(4800)
        need(pg.evaluate("window.__urls.length")==n0+1,"wake: a dead link was not replaced")
        need(pg.inner_text('#net')=="live","wake: not live again after replacing the link: "+pg.inner_text('#net'))
        pg.evaluate("window.__lastws.fire(1,103)"); pg.wait_for_timeout(300)
        need(pg.evaluate("PAW.recent")==1,"wake: no call plays after the new link")
        b.close()

def flat():
    """a device with no 3D graphics: the flat map must take over with the same dots and the same taps"""
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=["--autoplay-policy=no-user-gesture-required"])
        pg=b.new_page(viewport={'width':1280,'height':860})
        pg.on('pageerror',lambda e:bad.append('flat PAGEERROR '+str(e)))
        pg.add_init_script("const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t){return /webgl/i.test(t)?null:g.apply(this,arguments)};"+T.MOCK)
        def route(r):
            u=r.request.url
            if 'maplibre-gl' in u and u.endswith('.js'): return r.fulfill(path=str(T.MAPL/'maplibre-gl.js'),content_type='application/javascript',headers=T.ACAO)
            if 'maplibre-gl' in u and u.endswith('.css'): return r.fulfill(path=str(T.MAPL/'maplibre-gl.css'),content_type='text/css',headers=T.ACAO)
            if '/leaflet@' in u and u.endswith('.js'): return r.fulfill(path=str(T.LEAF/'leaflet.js'),content_type='application/javascript',headers=T.ACAO)
            if '/leaflet@' in u and u.endswith('.css'): return r.fulfill(path=str(T.LEAF/'leaflet.css'),content_type='text/css',headers=T.ACAO)
            if 'arcgisonline' in u or 'tile.openstreetmap' in u or 'fonts.g' in u: return r.abort()
            if T.is_pic(u): return T.pic(r)
            return r.continue_()
        pg.route('**/*',route); pg.goto(T.PAGE.as_uri()); pg.wait_for_timeout(3000)
        need(pg.evaluate("PAW.engine")=="flat" and pg.evaluate("PAW.mapok"),"flat: the flat map did not take over: "+str(pg.evaluate("PAW.engine")))
        pg.wait_for_timeout(1500); n=pg.evaluate("document.querySelectorAll('.leaflet-marker-icon .pin:not(.wait)').length")
        need(n>=1,"flat: no live picture is pinned on the flat map")
        pt=pg.evaluate("PAW.xy('cam','1')")
        if need(pt is not None,"flat: no camera dot"):
            pg.mouse.click(pt[0],pt[1]); pg.wait_for_timeout(1800)
            need(pg.evaluate("PAW.sel")=="cam:1","flat: clicking a camera dot did not open it: "+pg.evaluate("PAW.sel"))
            pg.click('#dclose'); pg.wait_for_timeout(300)
        need(box(pg,'#basebtn') is not None and box(pg,'.leaflet-control-zoom') is not None,"flat: map buttons missing")
        pg.screenshot(path=str(HERE/"shot_flat.png")); b.close()

if __name__=='__main__':
    for vw,vh,s in [(320,568,'p320'),(360,740,'p360'),(375,667,'p375'),(390,844,'p390'),(430,932,'p430')]: phone(vw,vh,s)
    phone(768,1024,'tablet')      # a tablet held upright uses the phone layout
    wide(844,390,'sideways',True); wide(1024,768,'tabletwide',True); wide(1280,860,'desk',False)
    wake(); flat()
    print('PHONE ERRORS:',bad+T.errs)
