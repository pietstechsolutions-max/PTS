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
      if(r.width&&r.height&&(r.right>W+1||r.left<-1)&&!e.closest('#suggest')&&!e.closest('#sugg')&&getComputedStyle(e).position!=='absolute')o.push((e.id||e.className||e.tagName)+':'+Math.round(r.left)+'-'+Math.round(r.right))});return o.slice(0,6)})()""")
    need(not out,f"{tag}: sticks out past the screen edge: {out}")

def phone(vw,vh,shot):
    tag=f"{vw}x{vh}"
    with sync_playwright() as p:
        b,pg=T.open_page(p,vw,vh,phone=True)
        ih=pg.evaluate("innerHeight"); bar=box(pg,'#bar')
        overflow(pg,tag+" first look")
        need(pg.evaluate("PAW.sheet")=="half",f"{tag}: sheet does not start at half")
        g=box(pg,'#grab'); need(g and g['h']>=40 and g['w']>=200,f"{tag}: handle too small {g}")
        go=box(pg,'#go'); need(go and go['b']<=ih,f"{tag}: Listen live is below the screen at first look (bottom {go and round(go['b'])} of {ih})")
        s=box(pg,'#search'); need(s and s['y']>bar['b'] and s['b']<ih,f"{tag}: search box not on screen")
        lay=box(pg,'.leaflet-control-layers'); pn=box(pg,'#panel')
        need(lay and lay['y']>=bar['b'] and lay['b']<=pn['y'] and lay['r']<=vw,f"{tag}: map picker (satellite / street) is hidden: {lay} panel top {pn['y']}")
        fs=pg.evaluate("['search','host','port','allfilter'].map(i=>parseFloat(getComputedStyle(document.getElementById(i)).fontSize))")
        need(min(fs)>=16,f"{tag}: a text box is under 16px, an iPhone would zoom in on it: {fs}")
        pg.screenshot(path=str(HERE/f"shot_{shot}_half.png"))
        # peek: just the player, most of the screen is map
        pg.tap('#grab'); pg.wait_for_timeout(450)
        need(pg.evaluate("PAW.sheet")=="peek",f"{tag}: tap on the handle did not shrink the sheet")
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
        # a live road camera: the pop-up must sit between the bar and the sheet
        pt=pg.evaluate("""(()=>{const ps=[...document.querySelectorAll('path.leaflet-interactive')].filter(e=>e.getAttribute('fill')==='#7CFF6B');
            const bar=document.getElementById('bar').getBoundingClientRect().bottom,top=document.getElementById('panel').getBoundingClientRect().top;
            for(const e of ps){const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;if(x>8&&x<innerWidth-8&&y>bar+8&&y<top-8&&document.elementFromPoint(x,y)===e)return [x,y]}return null})()""")
        if need(pt is not None,f"{tag}: no live road camera dot on the visible map"):
            pg.tap('#grab'); pg.wait_for_timeout(400)          # back to half, then tap a dot: the sheet must get out of the way
            pt=pg.evaluate("""(()=>{const ps=[...document.querySelectorAll('path.leaflet-interactive')].filter(e=>e.getAttribute('fill')==='#7CFF6B');
              const bar=document.getElementById('bar').getBoundingClientRect().bottom,top=document.getElementById('panel').getBoundingClientRect().top;
              for(const e of ps){const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;if(x>8&&x<innerWidth-8&&y>bar+8&&y<top-8&&document.elementFromPoint(x,y)===e)return [x,y]}return null})()""")
            if need(pt is not None,f"{tag}: no live road camera dot above the half sheet"):
                pg.touchscreen.tap(pt[0],pt[1]); pg.wait_for_timeout(900)
                need(pg.evaluate("PAW.sheet")=="peek",f"{tag}: opening a camera did not shrink the sheet")
                pop=box(pg,'.leaflet-popup-content-wrapper'); pn=box(pg,'#panel')
                cl=pg.evaluate("(()=>{const e=document.querySelector('.leaflet-popup-close-button'),r=e.getBoundingClientRect(),h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return e===h||e.contains(h)})()")
                need(cl,f"{tag}: the pop-up's close button is covered")
                need(pop and pop['x']>=0 and pop['r']<=vw,f"{tag}: camera pop-up is wider than the screen {pop}")
                need(pop and pop['y']>=bar['b']-1 and pop['b']<=pn['y']+1,f"{tag}: camera pop-up is hidden behind the bar or the sheet: {pop and [round(pop['y']),round(pop['b'])]} bar {round(bar['b'])} sheet {round(pn['y'])}")
                pg.screenshot(path=str(HERE/f"shot_{shot}_camera.png"))
                pg.evaluate("document.querySelector('.leaflet-popup-close-button').click()"); pg.wait_for_timeout(200)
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
        pn=box(pg,'#panel'); ih=pg.evaluate("innerHeight"); need(pn['b']<=ih and pn['x']>=0,f"{tag}: panel runs off the screen {pn}")
        for c in ('.leaflet-control-zoom','.leaflet-control-layers'):
            z=box(pg,c); need(z and z['h']>0 and z['b']<=ih and z['r']<=vw,f"{tag}: map button missing {c} {z}")
            top=pg.evaluate("(s=>{const e=document.querySelector(s),r=e.getBoundingClientRect(),h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return e.contains(h)})",c)
            need(top,f"{tag}: map button {c} is covered by something")
        pg.screenshot(path=str(HERE/f"shot_{shot}.png")); b.close()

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

if __name__=='__main__':
    for vw,vh,s in [(320,568,'p320'),(360,740,'p360'),(375,667,'p375'),(390,844,'p390'),(430,932,'p430')]: phone(vw,vh,s)
    wide(844,390,'sideways',True); wide(768,1024,'tablet',True); wide(1280,860,'desk',False)
    wake()
    print('PHONE ERRORS:',bad+T.errs)
