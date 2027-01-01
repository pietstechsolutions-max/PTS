"""Piet Area Watch self-test: opens public/area-watch.html with a FAKE scanner server and fake map data,
at desktop (1280x860) and phone (390x844) size. Must end with: ERRORS: []
Phone sizes, the phone sheet and the wake-up reconnect are in test_phone.py.
Needs: pip install playwright, Chrome at /usr/bin/google-chrome, and  npm install --prefix tools/area-watch maplibre-gl@5.24.2
This does not prove the real link works: open the real link in a real browser for that."""
from playwright.sync_api import sync_playwright
import json, pathlib
HERE=pathlib.Path(__file__).resolve().parent
import os, re
PAGE=pathlib.Path(os.environ.get('AW_PAGE') or HERE.parents[1]/'public'/'area-watch.html')   # the page people open; AW_PAGE=... tests another copy (the page as the site build leaves it)
TILES={'ok':0,'bad':[]}     # every map picture the page asks for: the address must be a real one (on Jan 1 2027 the site build broke it and nothing here noticed)
TILE_OK=re.compile(r'^https://server\.arcgisonline\.com/ArcGIS/rest/services/(World_Imagery|Reference/World_Boundaries_and_Places)/MapServer/(tile/\d+/\d+/\d+|export\?)')
ACAO={'Access-Control-Allow-Origin':'*'}   # the page checks each library's fingerprint, which needs a cross-origin readable answer
LEAF=HERE/'node_modules'/'leaflet'/'dist'
MAPL=HERE/'node_modules'/'maplibre-gl'/'dist'      # npm install --prefix tools/area-watch maplibre-gl@5.24.2
from mock_server import MOCK   # the fake scanner server + fake map data
errs=[]
def _png(color):
    from PIL import Image; import io
    im=Image.new('RGB',(96,64),color); b=io.BytesIO(); im.save(b,'PNG'); return b.getvalue()
PIC=_png((120,150,170)); BLACK=_png((0,0,0))     # a normal camera picture, and the black "stream not available" one
def pic(r,body=None,cors=True):
    return r.fulfill(status=200,content_type='image/png',headers={'Access-Control-Allow-Origin':'*'} if cors else {},body=body or PIC)
def is_pic(u): return 'example.invalid' in u and ('.png' in u or '.jpg' in u)
IPHONE_UA='Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
def open_page(p,vw,vh,phone=False,hook=None,ready="window.PAW&&PAW.mapok"):
    """Opens the page with the fake server. phone=True: touch screen, phone pixel density, iPhone name (still Chrome's engine).
    hook(pg): lets a script add its own routes before the page loads. ready: what to wait for."""
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=["--autoplay-policy=no-user-gesture-required","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])   # software 3D so the map can draw in the test box
    if phone: ctx=b.new_context(viewport={'width':vw,'height':vh},device_scale_factor=2,is_mobile=True,has_touch=True,user_agent=IPHONE_UA)
    else: ctx=b.new_context(viewport={'width':vw,'height':vh})
    pg=ctx.new_page()
    pg.on('pageerror',lambda e:errs.append('PAGEERROR '+str(e)))
    pg.on('console',lambda m:(m.type=='error' and 'net::' not in m.text and 'Failed to load resource' not in m.text) and errs.append('console:'+m.text))
    pg.add_init_script(MOCK)
    def route(r):
        u=r.request.url
        if 'maplibre-gl' in u and u.endswith('.js') and MAPL.exists(): return r.fulfill(path=str(MAPL/'maplibre-gl.js'),content_type='application/javascript',headers=ACAO)
        if 'maplibre-gl' in u and u.endswith('.css') and MAPL.exists(): return r.fulfill(path=str(MAPL/'maplibre-gl.css'),content_type='text/css',headers=ACAO)
        if '/leaflet@' in u and u.endswith('.js'): return r.fulfill(path=str(LEAF/'leaflet.js'),content_type='application/javascript',headers=ACAO)
        if '/leaflet@' in u and u.endswith('.css'): return r.fulfill(path=str(LEAF/'leaflet.css'),content_type='text/css',headers=ACAO)
        if 'arcgisonline' in u:
            if TILE_OK.match(u): TILES['ok']+=1
            else: TILES['bad'].append(u)
        if 'arcgisonline' in u or 'tile.openstreetmap' in u: return r.fulfill(status=200,content_type='image/png',body=bytes.fromhex('89504e470d0a1a0a0000000d4948445200000001000000010806000000'+'1f15c489'+'0000000d49444154789c6360f8cfc0000003010100c9fe92ef0000000049454e44ae426082'))
        if 'fonts.g' in u: return r.abort()
        if is_pic(u): return pic(r)          # every fake camera has a real-looking picture
        if 'geocoding.geo.census.gov' in u:      # the fake Census answer (a script that calls the page back)
            cb=u.split('callback=')[-1].split('&')[0]
            return r.fulfill(status=200,content_type='application/javascript',body='/**/'+cb+'('+json.dumps({"result":{"geographies":{"County Subdivisions":[{"BASENAME":"Brook<b>haven","NAME":"Brook<b>haven town"}],"Census Designated Places":[{"BASENAME":"Yaphank","NAME":"Yaphank CDP"}],"Counties":[{"BASENAME":"Suffolk","NAME":"Suffolk County"}]}}})+');')
        return r.continue_()
    pg.route('**/*',route)
    if hook: hook(pg)
    pg.goto(PAGE.as_uri()); pg.wait_for_timeout(1200)
    try: pg.wait_for_function(ready,timeout=25000)    # the 3D map has drawn its first frame (software 3D is slow)
    except Exception: errs.append(f'the map did not start ({vw}x{vh})')
    pg.wait_for_timeout(400)
    return b,pg
def run(vw,vh,shot,extra=None):
    with sync_playwright() as p:
        b,pg=open_page(p,vw,vh)
        R={}
        def need(ok,what):
            if not ok: errs.append(f'{vw}x{vh} '+what)
            return ok
        R['tags0']=pg.eval_on_selector_all('#tags .tag','e=>e.map(x=>x.firstChild.textContent)')
        R['net0']=pg.inner_text('#net'); R['srv']=pg.inner_text('#srvline'); R['cam']=pg.inner_text('#camcount')
        R['map']=pg.evaluate('[PAW.mapok,PAW.cams,PAW.road,PAW.strip]')
        pg.wait_for_timeout(3000); R['pins']=pg.evaluate("PAW.pins")      # live pictures pinned on the map at first look
        if R['pins']<1: errs.append(f'{vw}x{vh} no live picture is pinned on the map at first look')
        # radio areas: a coloured circle for each town the radio covers. Click one: only that town plays. "+ All my towns" brings them all back.
        low=lambda l:[x.lower() for x in l]
        R['areas']=pg.evaluate("[PAW.areas,PAW.zones]"); need(R['areas'][0]>=19 and R['areas'][1]==3,'radio areas: the circles are not on the map: '+str(R['areas']))
        free=pg.evaluate("""(()=>{const out=[];for(const k of ['calverton','ridge','manorville','flanders','quogue','jamesport','shoreham','east quogue','northville','wading river','hampton bays']){const p=PAW.areaXY(k);if(!p)continue;
          const e=document.elementFromPoint(p[0],p[1]);if(!e||!e.closest('#map')||e.closest('.pin,.zlab,.maplibregl-ctrl,.leaflet-control'))continue;
          if(PAW.gl&&PAW.gl.queryRenderedFeatures([[p[0]-16,p[1]-16],[p[0]+16,p[1]+16]],{layers:['cams','lpr']}).length)continue;out.push([k,p[0],p[1]])}return out})()""")
        need(len(free)>0,'radio areas: no town circle is free to click on the map')
        allbtn="[...document.querySelectorAll('#suggest button')].find(b=>/all my towns/i.test(b.textContent)).click()"
        if free:
            k,x,y=free[0]; pg.mouse.click(x,y); pg.wait_for_timeout(900)
            R['area_pick']=pg.evaluate("PAW.tags"); need(low(R['area_pick'])==[k],f'radio areas: a click on the {k} circle did not leave only that town: '+str(R['area_pick']))
            need('only' in pg.inner_text('#msg').lower(),'radio areas: no line says what is playing now')
            pg.evaluate(allbtn); pg.wait_for_timeout(600); need(low(pg.evaluate("PAW.tags"))==['all my towns'],'radio areas: "+ All my towns" did not bring every town back: '+str(pg.evaluate("PAW.tags")))
        pg.evaluate("document.querySelectorAll('#arealeg .chip')[1].click()"); pg.wait_for_timeout(600)
        z=pg.evaluate("PAW.tags"); need(len(z)>=6 and 'rocky point' in low(z) and 'riverhead' not in low(z),'radio areas: the 7th Precinct name did not pick just its towns: '+str(z))
        pg.evaluate(allbtn); pg.wait_for_timeout(400)
        pg.fill('#search','Riverhead'); pg.keyboard.press('Enter'); pg.wait_for_timeout(700)
        need(low(pg.evaluate("PAW.tags"))==['riverhead'],'typing one of the towns did not narrow to it: '+str(pg.evaluate("PAW.tags")))
        pg.evaluate(allbtn); pg.wait_for_timeout(2600); need(low(pg.evaluate("PAW.tags"))==['all my towns'],'could not get back to all the towns')
        R['urls0']=pg.evaluate('window.__urls')
        pg.fill('#search','quogue, rocky point'); pg.press('#search','Enter'); pg.wait_for_timeout(500)
        R['tags1']=pg.eval_on_selector_all('#tags .tag','e=>e.map(x=>x.firstChild.textContent)')
        pg.click('#chanwrap > summary'); R['chans1']=pg.eval_on_selector_all('#chanchips .chip','e=>e.map(x=>x.textContent+(x.disabled?"(off-feed)":""))')
        pg.fill('#search','southold'); pg.click('#add'); pg.wait_for_timeout(600)
        R['tags2']=pg.eval_on_selector_all('#tags .tag','e=>e.map(x=>x.textContent)')
        pg.fill('#search','zzzz'); pg.press('#search','Enter'); pg.wait_for_timeout(500); R['msg_zzzz']=pg.inner_text('#msg')
        pg.click('#go'); pg.wait_for_timeout(600)
        R['net_live']=pg.inner_text('#net'); R['go']=pg.inner_text('#go')
        lfm=pg.evaluate('(()=>{const l=window.__sent.filter(s=>s.startsWith(\'["LFM"\')).pop();const m=JSON.parse(l)[1];const on=[];for(const s in m)for(const g in m[s])if(m[s][g])on.push(s+"/"+g);return on})()')
        R['lfm_on']=lfm
        pg.evaluate('window.__lastws.fire(1,103)'); pg.wait_for_timeout(400)
        R['now']=pg.inner_text('#now'); R['recent']=pg.eval_on_selector_all('#recent li','e=>e.map(x=>x.textContent)')
        pg.evaluate('window.__lastws.fire(1,999)'); pg.wait_for_timeout(200)  # not selected -> must be ignored
        R['recent_after_unselected']=len(pg.query_selector_all('#recent li'))
        pg.evaluate('window.__lastws.fire(7,2523)'); pg.wait_for_timeout(400)
        R['now2']=pg.inner_text('#now')
        pg.screenshot(path=str(HERE/shot))
        # mute a channel chip & kind
        pg.click('#kindchips .chip:has-text("Fire")'); pg.wait_for_timeout(200)
        R['lfm_nofire']=pg.evaluate('(()=>{const l=window.__sent.filter(s=>s.startsWith(\'["LFM"\')).pop();const m=JSON.parse(l)[1];const on=[];for(const s in m)for(const g in m[s])if(m[s][g])on.push(s+"/"+g);return on})()')
        pg.click('#go'); pg.wait_for_timeout(200); R['net_stop']=pg.inner_text('#net')
        # all channels + XSS check
        pg.click('#srv > summary'); pg.click('#allwrap > summary'); pg.wait_for_timeout(300)
        R['all_n']=len(pg.query_selector_all('#alllist button')); 
        pg.fill('#allfilter','bus'); pg.wait_for_timeout(200); R['all_bus']=pg.eval_on_selector_all('#alllist button','e=>e.map(x=>x.textContent)')
        # other server with port (file:// page -> tries wss then ws)
        pg.fill('#host','insecure-only.example.org'); pg.fill('#port','3000'); pg.click('#conn'); pg.wait_for_timeout(900)
        R['urls_other']=pg.evaluate('window.__urls.slice(-2)'); R['srv_other']=pg.inner_text('#srvline'); R['sugg_other']=len(pg.query_selector_all('#suggest button'))
        pg.fill('#search','springfield fire'); pg.press('#search','Enter'); pg.wait_for_timeout(600)
        R['tags_other']=pg.eval_on_selector_all('#tags .tag','e=>e.map(x=>x.textContent)'); R['chans_other']=pg.eval_on_selector_all('#chanchips .chip','e=>e.map(x=>x.textContent)')
        pg.fill('#host','unreachable.example.org'); pg.fill('#port','9'); pg.click('#conn'); pg.wait_for_timeout(700); R['srv_bad']=pg.inner_text('#srvline')
        pg.click('#reset'); pg.wait_for_timeout(900); R['after_reset']=[pg.inner_text('#srvline'),pg.eval_on_selector_all('#tags .tag','e=>e.map(x=>x.firstChild.textContent)')]
        # county: official precinct list, name matches, split precincts, a place found by the map search, type-ahead, history, hold, road cameras
        pg.fill('#search','patchogue, commack'); pg.press('#search','Enter'); pg.wait_for_timeout(700)
        R['cty_tags']=pg.eval_on_selector_all('#tags .tag','e=>e.map(x=>x.firstChild.textContent)'); R['cty_msg']=pg.inner_text('#msg')
        R['cty_chans']=pg.eval_on_selector_all('#chanchips .chip','e=>e.map(x=>x.textContent+"["+x.getAttribute("aria-pressed")+(x.disabled?",off-feed":"")+"]")')
        pg.fill('#search','bellport'); pg.press('#search','Enter'); pg.wait_for_timeout(700); R['bellport_msg']=pg.inner_text('#msg'); R['bellport_tags']=pg.eval_on_selector_all('#tags .tag','e=>e.map(x=>x.firstChild.textContent)')
        pg.fill('#search','shelter island'); pg.press('#search','Enter'); pg.wait_for_timeout(600); R['shelter_msg']=pg.inner_text('#msg')
        pg.fill('#search','port j'); pg.wait_for_timeout(200); R['sugg']=pg.eval_on_selector_all('#sugg button','e=>e.map(x=>x.textContent)')
        pg.keyboard.press('ArrowDown'); pg.keyboard.press('Enter'); pg.wait_for_timeout(600); R['sugg_pick_tags']=pg.eval_on_selector_all('#tags .tag','e=>e.map(x=>x.firstChild.textContent)')
        pg.click('#histcard > summary'); pg.wait_for_timeout(700); R['hist_n']=len(pg.query_selector_all('#hist li')); R['hist_first']=pg.eval_on_selector_all('#hist li','e=>e.slice(0,3).map(x=>x.textContent)'); R['hist_msg']=pg.inner_text('#histmsg')
        pg.click('#hist li button'); pg.wait_for_timeout(500); R['hist_play']=[pg.evaluate('window.__calreq||0'),pg.inner_text('#now')]
        pg.click('#go'); pg.wait_for_timeout(500); pg.evaluate('window.__lastws.fire(1,103)'); pg.wait_for_timeout(250)
        R['hold_before']=pg.inner_text('#hold'); R['hold_now']=pg.evaluate('(()=>{window.__lastws.fire(1,103);const b=document.getElementById("hold");const dis=b.disabled;b.click();return [dis,PAW.hold,b.textContent]})()'); pg.wait_for_timeout(200); R['hold_after']=[pg.inner_text('#hold'),pg.evaluate('PAW.hold'),pg.inner_text('#nowsub')]
        R['lfm_hold']=pg.evaluate('(()=>{const l=window.__sent.filter(s=>s.startsWith(\'["LFM"\')).pop();const m=JSON.parse(l)[1];const on=[];for(const s in m)for(const g in m[s])if(m[s][g])on.push(s+"/"+g);return on})()')
        pg.evaluate('document.getElementById("hold").click()'); pg.click('#go'); pg.wait_for_timeout(200)
        R['road']=[pg.evaluate('PAW.road'),pg.inner_text('#roadline'),pg.inner_text('#camcount')]
        R['xss']=pg.evaluate('window.__xss||0'); R['fetches']=pg.evaluate('window.__fetches')
        # the detail panel: a camera, then a plate reader; the town comes from the US Census when the first lookup is down
        def need(ok,what):
            if not ok: errs.append(f'{vw}x{vh} {what}')
        pg.evaluate("PAW.open('cam','1')"); pg.wait_for_timeout(2600)
        need(pg.evaluate("!!document.querySelector('#dmedia .bigbtn')") and len(pg.inner_text('#dage'))>5,'camera details: no Full Screen button or no line saying how fresh the picture is: '+repr(pg.inner_text('#dage')))
        R['detail_cam']=[pg.inner_text('#dkick'),pg.inner_text('#dtitle'),pg.inner_text('#dsub'),pg.eval_on_selector_all('#dfacts dd','e=>e.map(x=>x.textContent)'),pg.inner_text('#dnote')[:70]]
        need(R['detail_cam'][2]=='Riverhead \u00B7 Suffolk County','camera details: wrong town line (the town must not be said twice): '+R['detail_cam'][2])
        need(R['detail_cam'][3]==['New York State DOT \u00B7 NY 511 feed'],'camera details: fact boxes wrong (the road is already in the name, so only "Run by" should show): '+str(R['detail_cam'][3]))
        need(pg.inner_text('#dlivetxt')=='LIVE PICTURE','camera details: the badge does not say it fell back to a picture')
        need(len(pg.query_selector_all('#dact a'))==3 and len(pg.query_selector_all('#dnear .tile'))>=1,'camera details: buttons or close-by cameras missing')
        pg.evaluate("window.__nonom=1;PAW.open('lpr',7)"); pg.wait_for_timeout(2600)
        R['detail_lpr']=[pg.inner_text('#dkick'),pg.inner_text('#dtitle'),pg.inner_text('#dsub'),len(pg.query_selector_all('#dfacts > div'))]
        need('Yaphank' in R['detail_lpr'][2] and 'Town of Brook<b>haven' in R['detail_lpr'][2] and 'Suffolk County' in R['detail_lpr'][2],'plate-reader details: the Census town lookup did not fill in: '+R['detail_lpr'][2])
        pg.keyboard.press('Escape'); pg.wait_for_timeout(300); need(pg.evaluate("PAW.sel")=="",'Escape did not close the details')
        R['local']=[pg.inner_text('#localn'),len(pg.query_selector_all('#localcams a'))]; need(R['local'][1]==12,'local live cams: expected 11 cams + the all-cams link, got '+str(R['local'][1]))
        pg.evaluate("document.getElementById('wallbtn3').click()"); pg.wait_for_timeout(400); R['wall']=[pg.inner_text('#wallcount'),len(pg.query_selector_all('#wallgrid .tile'))]
        R['wall_rows']=pg.evaluate("""(()=>{const t=[...document.querySelectorAll('#wallgrid .tile')].map(e=>e.getBoundingClientRect());let bad=0;for(let i=0;i<t.length;i++)for(let j=i+1;j<t.length;j++){const a=t[i],b=t[j];if(a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)bad++}return [t.length,bad,t.length?Math.round(t[0].height):0]})()""")
        need(R['wall'][1]>=10 and R['wall_rows'][1]==0 and R['wall_rows'][2]>=80,'camera wall: empty, or its pictures overlap or are squeezed flat: '+str(R['wall_rows'])); pg.keyboard.press('Escape'); pg.wait_for_timeout(200); need(not pg.evaluate("document.getElementById('wall').classList.contains('open')"),'Escape did not close the camera wall')
        # live pictures pinned on the map, and the Camera map view (computer only: phones use the sheet handle)
        if vw>=1000:
            pg.click('#mode [data-m="map"]'); pg.wait_for_timeout(900)
            pn=pg.evaluate("(()=>{const r=document.getElementById('panel').getBoundingClientRect(),f=document.getElementById('camfind').getBoundingClientRect(),st=getComputedStyle(document.getElementById('strip')).display;return [Math.round(r.right),Math.round(f.width),st,document.body.classList.contains('mapmode'),PAW.mode]})()")
            R['mapmode']=pn; need(pn[0]<=0 and pn[1]>200 and pn[2]=='none' and pn[3] and pn[4]=='map','Camera map view: the panel, strip or finder is wrong: '+str(pn))
            pg.fill('#camq','extra cam 7'); pg.wait_for_timeout(300); n=len(pg.query_selector_all('#camres button')); need(n==1,'Camera map view: the finder did not list the camera ('+str(n)+')')
            pg.keyboard.press('Enter'); pg.wait_for_timeout(2600); need(pg.evaluate("PAW.sel")=='cam:17','Camera map view: picking a found camera did not open it: '+pg.evaluate("PAW.sel"))
            pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
            pg.fill('#camq','zzzz nothing'); pg.wait_for_timeout(250); need('No live camera' in pg.inner_text('#camres'),'Camera map view: no message when nothing matches'); pg.fill('#camq','')
            pg.click('#mode [data-m="scan"]'); pg.wait_for_timeout(900)
            need(pg.evaluate("document.getElementById('panel').getBoundingClientRect().left")>=0 and pg.evaluate("PAW.mode")=='scan','Scanner view did not come back')
        # reload: persistence
        pg.reload(); pg.wait_for_timeout(1000); R['tags_after_reload']=pg.eval_on_selector_all('#tags .tag','e=>e.map(x=>x.firstChild.textContent)')
        b.close(); return R
def wallfull(vw,vh,phone=False):
    """a full camera wall (hundreds of cameras): the pictures must keep their shape and never overlap"""
    global MOCK
    keep=MOCK; MOCK='window.__manycams=400;'+MOCK
    try:
        with sync_playwright() as p:
            b,pg=open_page(p,vw,vh,phone=phone)
            pg.evaluate("document.getElementById('wallbtn3').click()"); pg.wait_for_timeout(700)
            w=pg.evaluate("""(()=>{const t=[...document.querySelectorAll('#wallgrid .tile')].map(e=>e.getBoundingClientRect());let bad=0;for(let i=0;i<t.length;i++)for(let j=i+1;j<t.length;j++){const a=t[i],b=t[j];if(a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)bad++}return [t.length,bad,t.length?Math.round(t[0].height):0,document.getElementById('wallcount').textContent]})()""")
            print(f'full wall {vw}x{vh} =>',w)
            if not (w[0]==360 and w[1]==0 and w[2]>=80 and 'first 360' in w[3]): errs.append(f'{vw}x{vh} full camera wall: pictures overlap or are squeezed flat: {w}')
            pg.fill('#wallq','extra cam 7'); pg.wait_for_timeout(400); n=len(pg.query_selector_all('#wallgrid .tile'))
            if not 1<=n<40: errs.append(f'{vw}x{vh} full camera wall: the search box did not narrow the list ({n})')
            pg.screenshot(path=str(HERE/f'shot_wall_{vw}.png')); b.close()
    finally: MOCK=keep
def pinpics():
    """Pictures pinned on the map: a camera that sends a black 'stream not available' picture is never pinned, the others are;
    and pins still show when the picture host does not let the page read its pictures."""
    import re
    LAB="[...document.querySelectorAll('.pin:not(.wait)')].map(b=>b.getAttribute('aria-label'))"
    with sync_playwright() as p:
        b,pg=open_page(p,1440,900); pg.wait_for_timeout(3500); base=pg.evaluate(LAB); b.close()
        if not any('NY25 at' in n for n in base): errs.append('pinned pictures: the Riverhead test camera is not pinned in the normal run: '+str(base))
        b,pg=open_page(p,1440,900,hook=lambda pg:pg.route(re.compile(r'example\.invalid/a\.png'),lambda r:pic(r,BLACK))); pg.wait_for_timeout(3500)
        dark=pg.evaluate(LAB); b.close()
        if any('NY25 at' in n for n in dark) or not dark: errs.append('pinned pictures: a black "stream not available" picture was pinned, or nothing was: '+str(dark))
        b,pg=open_page(p,1440,900,hook=lambda pg:pg.route(re.compile(r'example\.invalid/.*\.(png|jpg)'),lambda r:pic(r,cors=False))); pg.wait_for_timeout(3500)
        nocors=pg.evaluate(LAB); b.close()
        if not nocors: errs.append('pinned pictures: nothing is pinned when the picture host does not allow reading pictures')
        print('pinned pictures =>',len(base),len(dark),len(nocors))
def fallbacks():
    """A map must always show. No satellite pictures in the 3D map: the flat map takes over by itself. None there either: the street map shows."""
    global MOCK
    keep=MOCK; MOCK='window.__satWait=2500;'+MOCK
    try:
        with sync_playwright() as p:
            b,pg=open_page(p,1280,860,hook=lambda pg:pg.route(re.compile(r'arcgisonline'),lambda r:r.abort()))
            try: pg.wait_for_function("PAW.engine==='flat'&&PAW.mapok",timeout=25000)
            except Exception: errs.append('fall-back: with no satellite pictures the 3D map stayed up (engine '+str(pg.evaluate("PAW.engine"))+', pictures seen '+str(pg.evaluate("PAW.sat"))+')')
            try: pg.wait_for_function("document.getElementById('basebtn')&&document.getElementById('basebtn').textContent==='Satellite'",timeout=20000)
            except Exception: errs.append('fall-back: the flat map did not switch to the street map when no satellite picture loaded')
            pg.wait_for_timeout(1500); n=pg.evaluate("[PAW.areas,PAW.road,PAW.pins]"); print('fall-back =>',pg.evaluate("PAW.engine"),n)
            if not (n[0]>=19 and n[1]>0): errs.append('fall-back: the flat map came up without its circles or cameras: '+str(n))
            b.close()
    finally: MOCK=keep
if __name__=='__main__':
    R=run(1280,860,'shot_desktop.png')
    for k,v in R.items(): print(k,'=>',v)
    R2=run(390,844,'shot_phone.png'); print('phone ok tags:',R2['tags1'],'| now:',R2['now2'])
    wallfull(1440,900); wallfull(390,844,phone=True)
    pinpics(); fallbacks()
    if TILES['bad'] or not TILES['ok']: errs.append('map pictures: a wrong address was asked for, or none at all: ok '+str(TILES['ok'])+' bad '+str(TILES['bad'][:2]))
    print('map picture addresses =>',TILES['ok'],'right,',len(TILES['bad']),'wrong')
    print('ERRORS:',errs)
