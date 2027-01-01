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
def _tile(rgba,w=16,h=16):
    """A small but REAL picture for every fake map tile. (Until Jan 1 2027 the fake tile was a broken picture: the flat map did not care, but the
    3D map could not read it, so after 12 seconds the page fell back to the flat map and the rest of each test ran on the flat map.)"""
    import zlib,struct
    raw=b''.join(b'\x00'+bytes(rgba)*w for _ in range(h)); ch=lambda t,d: struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d)&0xffffffff)
    return b'\x89PNG\r\n\x1a\n'+ch(b'IHDR',struct.pack('>IIBBBBB',w,h,8,6,0,0,0))+ch(b'IDAT',zlib.compress(raw))+ch(b'IEND',b'')
TILE=_tile((34,56,44,255)); CLEAR=_tile((0,0,0,0))      # satellite tiles are solid; the place-name layer that lies over them is see-through, as the real one is
def open_page(p,vw,vh,phone=False,hook=None,ready="window.PAW&&PAW.mapok"):
    """Opens the page with the fake server. phone=True: touch screen, phone pixel density, iPhone name (still Chrome's engine).
    hook(pg): lets a script add its own routes before the page loads. ready: what to wait for."""
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=["--autoplay-policy=no-user-gesture-required","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist","--disable-features=IsolateSandboxedIframes"])   # software 3D so the map can draw in the test box; the last switch keeps the locked Census frame where this test tool can answer its request (a real browser isolates it even more)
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
        if 'arcgisonline' in u or 'tile.openstreetmap' in u: return r.fulfill(status=200,content_type='image/png',body=CLEAR if 'World_Boundaries_and_Places' in u else TILE)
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
def flatpics():
    """On the flat map every camera picture must fill its own frame and stay inside it, whatever shape the picture is. (The flat map's own style
    sheet sets marker pictures to their natural width: on Jan 1 2027 real wide pictures spilled out of their frames and covered each other.)"""
    from PIL import Image; import io
    def mk(w,h,c):
        im=Image.new('RGB',(w,h),c); b=io.BytesIO(); im.save(b,'PNG'); return b.getvalue()
    WIDE,NARROW=mk(640,360,(150,120,90)),mk(320,256,(90,120,150))
    def hook(pg):
        pg.route(re.compile(r'arcgisonline'),lambda r:r.abort())
        pg.route(re.compile(r'example\.invalid/.*\.(png|jpg)'),lambda r:r.fulfill(status=200,content_type='image/png',headers=ACAO,body=WIDE if sum(map(ord,r.request.url.split('?')[0]))%2 else NARROW))
    JS="""[...document.querySelectorAll('.pin:not(.wait)')].map(p=>{const i=p.querySelector('img'),f=p.querySelector('.pic'),nm=p.querySelector('.nm'),fr=f.getBoundingClientRect(),nr=nm.getBoundingClientRect(),pr=p.getBoundingClientRect();
      return [f.clientWidth,f.clientHeight,i.offsetWidth,i.offsetHeight,i.naturalWidth+'x'+i.naturalHeight,Math.round(nr.top-fr.bottom),Math.round(pr.bottom-nr.bottom),nm.textContent.length]})"""
    for eng,hk,ready in (('flat',hook,"window.PAW&&PAW.engine==='flat'&&PAW.mapok"),('3d',lambda pg:pg.route(re.compile(r'example\.invalid/.*\.(png|jpg)'),lambda r:r.fulfill(status=200,content_type='image/png',headers=ACAO,body=WIDE if sum(map(ord,r.request.url.split('?')[0]))%2 else NARROW)),"window.PAW&&PAW.mapok")):
        with sync_playwright() as p:
            b,pg=open_page(p,1280,860,hook=hk,ready=ready); pg.wait_for_timeout(4500)
            r=pg.evaluate(JS); bad=[x for x in r if abs(x[2]-x[0])>1 or abs(x[3]-x[1])>1]; shapes=sorted(set(x[4] for x in r))
            print(f'pictures in their frames, {eng} map =>',len(r),'pictures, shapes',shapes,'| wrong size',bad[:3])
            if pg.evaluate("PAW.engine")!=eng or len(r)<3 or len(shapes)<2: errs.append(f'picture frames ({eng} map): the test did not get its pictures or its map: '+str([pg.evaluate("PAW.engine"),len(r),shapes]))
            if bad: errs.append(f'picture frames ({eng} map): a camera picture does not fill its frame or spills out of it: '+str(bad[:3]))
            on=[x for x in r if x[5]<0 or x[6]<0 or x[7]<3]
            if on: errs.append(f'picture names ({eng} map): a camera name sits on its picture, sticks out of its card, or is missing: '+str(on[:3]))
            b.close()
def hear():
    """The live view's radio button says what it does ("Hear ...") and does it: the town is on the scanner and the radio plays. The three links that leave the page are not the amber button."""
    with sync_playwright() as p:
        b,pg=open_page(p,1280,860); pg.wait_for_timeout(1500)
        pg.evaluate("PAW.open('cam','1')"); pg.wait_for_timeout(2800)
        t0=pg.evaluate("(()=>{const b=document.querySelector('#dradio button');return b?[b.textContent,b.disabled,getComputedStyle(b).backgroundImage.includes('gradient'),document.querySelector('#dradio .tiny').textContent,[...document.querySelectorAll('#dact a')].filter(a=>getComputedStyle(a).backgroundImage.includes('gradient')).length,document.getElementById('go').textContent]:null})()")
        if not t0 or not t0[0].startswith('Hear Riverhead') or t0[1] or not t0[2] or 'only Riverhead' not in t0[3] or t0[4] or t0[5]!='Listen Live':
            errs.append('live view radio button: wrong before the press: '+str(t0)); b.close(); return
        pg.click('#dradio button'); pg.wait_for_timeout(1800)
        t1=pg.evaluate("(()=>{const b=document.querySelector('#dradio button');return [b.textContent,b.disabled,PAW.tags,document.getElementById('go').textContent,getComputedStyle(b).backgroundImage.includes('gradient')]})()")
        print('live view radio button =>',t0[0],'|',t0[3],'| after:',t1)
        B="{place:'',town:'Town of Brookhaven',county:'Suffolk County'}"
        rt=pg.evaluate("[PAW.radioTown("+B+",40.90387,-72.740505),PAW.radioTown("+B+",40.80,-73.00),PAW.radioTown({place:'Riverhead',town:'Town of Riverhead',county:'Suffolk County'},40.917,-72.662),PAW.radioTown({place:'Brookhaven',town:'Town of Brookhaven',county:'Suffolk County'},40.78,-72.91)]")
        print('live view radio town =>',rt)
        if rt!=['calverton','','riverhead','brookhaven']: errs.append('live view radio town: a spot with no hamlet name must get the nearest listed town when it is close, and a township name must never be read as a hamlet: '+str(rt))
        if t1[0]!='Riverhead Is on Your Scanner' or not t1[1] or t1[2]!=['Riverhead'] or t1[3]!='Stop' or t1[4]: errs.append('live view radio button: the press did not put the town on and start the radio: '+str(t1))
        b.close()
def reveal():
    """Nobody looks at dots on a black screen: the map is out of sight, with a "Loading" line, until its first real picture is in. And it never stays hidden for good."""
    import re,time
    PAT=re.compile(r'arcgisonline'); LOOK="[PAW.shown,+getComputedStyle(document.getElementById('map')).opacity,getComputedStyle(document.getElementById('mapload')).display,PAW.engine]"
    with sync_playwright() as p:
        held=[]
        b,pg=open_page(p,1280,860,hook=lambda pg:pg.route(PAT,lambda r:held.append(r)),ready="window.PAW"); pg.wait_for_timeout(1800)
        a=pg.evaluate(LOOK); pg.unroute(PAT)
        for r in list(held):
            try: r.fallback()
            except Exception: pass
        try: pg.wait_for_function("PAW.shown&&+getComputedStyle(document.getElementById('map')).opacity>0.99",timeout=30000)   # the fade-in takes 0.6 s; the test box draws the first 3D picture slowly
        except Exception: pass
        z=pg.evaluate(LOOK); b.close()
        print('map reveal => while the pictures are on their way',a,'| once they are in',z)
        if a[0] or a[1]>0.01 or a[2]=='none' or not held: errs.append('map reveal: the map showed before its first picture was in (or the test held nothing): '+str([a,len(held)]))
        if not z[0] or z[1]<0.99 or z[2]!='none' or z[3]!='3d': errs.append('map reveal: the map did not come into sight once its pictures were in: '+str(z))
        b,pg=open_page(p,1280,860,hook=lambda pg:pg.route(re.compile(r'arcgisonline|tile\.openstreetmap'),lambda r:r.abort()),ready="window.PAW"); t0=time.time()
        try: pg.wait_for_function("PAW.shown",timeout=16000)
        except Exception: pass
        dt=time.time()-t0; w=pg.evaluate(LOOK); b.close()
        print('map reveal, no map pictures at all => in sight after %.1f s'%dt,w)
        if not w[0]: errs.append('map reveal: with no map pictures at all the map stayed hidden for good: '+str(w))
def keys():
    """The page must work with the keyboard alone: the Tab key goes in the order of the screen, never into a panel that is out of sight, and a camera
    opened with the keyboard takes the keyboard with it and gives it back."""
    STOP="""(()=>{const e=document.activeElement;if(!e||e===document.body)return 'BODY';let op=1;for(let k=e;k&&k.nodeType===1;k=k.parentElement)op*=+getComputedStyle(k).opacity;
      return (e.id?'#'+e.id:e.tagName.toLowerCase()+'.'+String(e.className).split(' ')[0])+(e.closest('#panel')?'|panel':'')+(e.closest('#map')?'|map':'')+(op<.05?'|INVISIBLE':'')})()"""
    with sync_playwright() as p:
        b,pg=open_page(p,1280,860); pg.wait_for_timeout(3200)
        def need(ok,what):
            if not ok: errs.append('keyboard: '+what)
        need(pg.evaluate("document.querySelectorAll('h1').length")==1,'the page must have one main heading (h1)')
        need(pg.evaluate("document.querySelectorAll('#map [aria-label=\"Map marker\"]').length")==0,'a map marker still carries the empty "Map marker" label')
        def stop():                                   # a picture that is just fading in counts as seen: only a stop that STAYS invisible is a problem
            x=pg.evaluate(STOP)
            if 'INVISIBLE' in x: pg.wait_for_timeout(500); x=pg.evaluate(STOP)
            return x
        order=[]
        for i in range(90):
            pg.keyboard.press('Tab'); order.append(stop())
        first=order[0]; si=next((i for i,x in enumerate(order) if x.startswith('#search')),-1); mi=next((i for i,x in enumerate(order) if '|map' in x),-1)
        print('keyboard, scanner view => first stop',first,'| search box is stop',si+1,'| first map stop',mi+1,'| invisible stops',[x for x in order if 'INVISIBLE' in x][:3])
        need(first.startswith('#home'),'the first Tab stop must be the logo, it is '+first)
        need(0<=si<8,'the town search must be within the first 8 Tab stops, it is stop '+str(si+1))
        need(mi<0 or mi>si,'the map comes before the town search in the Tab order')
        need(not [x for x in order if 'INVISIBLE' in x],'the Tab key lands on something that cannot be seen: '+str([x for x in order if 'INVISIBLE' in x][:3]))
        # a camera opened with the keyboard: the keyboard goes to the close button, Escape gives it back
        pg.evaluate("document.activeElement&&document.activeElement.blur()")
        t=-1
        for i in range(140):
            pg.keyboard.press('Tab')
            if pg.evaluate("!!document.activeElement&&document.activeElement.classList.contains('tile')&&!!document.activeElement.closest('#strip')"): t=i; break
        if t<0: errs.append('keyboard: could not reach a live camera tile with the Tab key')
        else:
            name=pg.evaluate("document.activeElement.getAttribute('aria-label')"); pg.keyboard.press('Enter'); pg.wait_for_timeout(900)
            at=pg.evaluate("[document.activeElement.id,document.getElementById('detail').classList.contains('open'),document.getElementById('panel').inert===(getComputedStyle(document.getElementById('panel')).pointerEvents==='none')]")
            pg.keyboard.press('Escape'); pg.wait_for_timeout(700)
            back=pg.evaluate("[document.activeElement.getAttribute('aria-label'),document.getElementById('detail').classList.contains('open'),document.getElementById('panel').inert]")
            print('keyboard, open a camera =>',name,'| focus went to',at,'| after Escape',back)
            need(at==['dclose',True,True],'opening a camera with the keyboard must move the keyboard to its close button (and a panel that is hidden must be out of reach): '+str(at))
            need(back==[name,False,False],'Escape must close the camera and give the keyboard back to where it was: '+str(back))
        # Camera Map view: the panel is out of sight, so it is out of reach; the camera finder comes before the map
        pg.evaluate("document.activeElement&&document.activeElement.blur();PAW.setMode('map')"); pg.wait_for_timeout(1800); order=[]
        for i in range(45):
            pg.keyboard.press('Tab'); order.append(stop())
        ci=next((i for i,x in enumerate(order) if x.startswith('#camq')),-1); mi=next((i for i,x in enumerate(order) if '|map' in x),-1)
        print('keyboard, camera map => camera finder is stop',ci+1,'| first map stop',mi+1,'| stops inside the hidden panel',len([x for x in order if '|panel' in x]))
        need(not [x for x in order if '|panel' in x or 'INVISIBLE' in x],'in the Camera Map view the Tab key goes into the hidden panel: '+str([x for x in order if '|panel' in x or 'INVISIBLE' in x][:3]))
        need(0<=ci<8 and (mi<0 or mi>ci),'in the Camera Map view the camera finder must come early and before the map: finder stop '+str(ci+1)+', map stop '+str(mi+1))
        # chips that are off must still be easy to read (4.5 to 1 on the dark glass)
        pg.evaluate("PAW.setMode('scan')"); pg.wait_for_timeout(900)
        cr=pg.evaluate("""(()=>{const P=c=>{const a=c.match(/[0-9.]+/g).map(Number);return {r:a[0],g:a[1],b:a[2],a:a.length>3?a[3]:1}},L=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b)};
          const bg={r:35,g:28,b:23};return [...document.querySelectorAll('.chip[aria-pressed=false]')].filter(e=>e.offsetParent).map(e=>{const s=getComputedStyle(e);let op=1;for(let k=e;k&&k.nodeType===1;k=k.parentElement)op*=+getComputedStyle(k).opacity;const f=P(s.color),al=f.a*op,m={r:f.r*al+bg.r*(1-al),g:f.g*al+bg.g*(1-al),b:f.b*al+bg.b*(1-al)};return [e.textContent.trim().slice(0,20),Math.round((L(m)+.05)/(L(bg)+.05)*100)/100]})})()""")
        print('chips that are off => contrast',cr[:5])
        need(len(cr)>=1 and all(x[1]>=4.5 for x in cr),'a chip that is off is hard to read (needs 4.5 to 1): '+str([x for x in cr if x[1]<4.5][:3]))
        b.close()
def labels():
    """A radio zone's name tag must never sit under a panel, the bar, the key or an open camera, at rest, in either view, after the map moves."""
    JS="""(()=>{const vis=e=>{if(!e||e.hidden)return null;const s=getComputedStyle(e);if(s.display==='none'||s.visibility==='hidden'||+s.opacity<.05)return null;const r=e.getBoundingClientRect();return r.width>1&&r.height>1?r:null};
      const obs=['bar','panel','camfind','mapkey','detail','strip'].map(i=>[i,vis(document.getElementById(i))]).filter(x=>x[1]).concat([...document.querySelectorAll('.pin:not(.wait)')].flatMap(p=>{const r=vis(p);if(!r)return[];const cx=(r.left+r.right)/2;return[['a camera picture',r],['the line under a camera picture',{left:cx-1,right:cx+1,top:r.bottom,bottom:r.bottom+(parseFloat(p.style.getPropertyValue('--lift'))||0)+11}]]})),out=[];let shown=0;
      document.querySelectorAll('#map .maplibregl-ctrl,#map .leaflet-control').forEach(e=>{const r=vis(e);if(r)obs.push(['a map button',r])});const tags=[];
      document.querySelectorAll('.zlab').forEach(b=>{const r=vis(b);if(!r)return;shown++;obs.concat(tags).forEach(([i,o])=>{if(r.left<o.right&&r.right>o.left&&r.top<o.bottom&&r.bottom>o.top)out.push(b.textContent+' under '+i)});tags.push(['the name tag '+b.textContent,r]);if(r.left<0||r.right>innerWidth||r.bottom>innerHeight)out.push(b.textContent+' off the screen')});
      return [document.querySelectorAll('.zlab').length,shown,out]})()"""
    for vw,vh in ((1440,900),(1280,860),(1024,768)):
        with sync_playwright() as p:
            b,pg=open_page(p,vw,vh); pg.wait_for_timeout(2600); seen=[]
            def look(what):
                r=pg.evaluate(JS)
                if r[2]:                           # a picture that pops in can sit on a tag for a blink (the tag moves within half a second): only a problem that STAYS counts
                    pg.wait_for_timeout(900); r2=pg.evaluate(JS); r[2]=[x for x in r[2] if x in r2[2]]; r[1]=r2[1]
                seen.append((what,r[1]))
                if r[0]!=3: errs.append(f'{vw}x{vh} zone name tags: expected 3 on the map, found {r[0]} ({what})')
                if r[2]: errs.append(f'{vw}x{vh} zone name tag hidden or cut ({what}): '+'; '.join(r[2][:4]))
            look('scanner view')
            pg.evaluate("PAW.setMode('map')"); pg.wait_for_timeout(2600); look('camera map')
            for dx,dy in ((260,0),(-420,80),(0,-160)):
                pg.evaluate(f"PAW.gl?PAW.gl.panBy([{dx},{dy}],{{duration:0}}):0"); pg.wait_for_timeout(1900); look(f'camera map moved {dx},{dy}')
            pg.evaluate("PAW.open('cam','1')"); pg.wait_for_timeout(3400); look('camera open')      # the map takes 2.2 seconds to fly to the camera: look once it has arrived
            pg.evaluate("document.getElementById('dclose').click();PAW.setMode('scan')"); pg.wait_for_timeout(2600); look('back in the scanner view')
            print(f'zone name tags {vw}x{vh} => shown per step',[n for _,n in seen])
            if not any(n for _,n in seen): errs.append(f'{vw}x{vh} zone name tags: none showed in any view (the fit hides too much)')
            b.close()
    for vw,vh in ((360,740),(390,844),(430,932)):        # phones: the name tags show when the sheet is down (the map is showing)
        with sync_playwright() as p:
            b,pg=open_page(p,vw,vh,phone=True); pg.wait_for_timeout(2600)
            k0=pg.evaluate("(()=>{const R=e=>e?e.getBoundingClientRect():null,k=R(document.getElementById('mapkey')),c=R(document.getElementById('basebtn'));return !!(k&&c&&k.width>1&&c.width>1&&k.left<c.right&&k.right>c.left&&k.top<c.bottom&&k.bottom>c.top)})()")
            if k0: errs.append(f'phone {vw}x{vh}: the map key runs into the Street Map button (first look)')
            fl=pg.evaluate("(()=>{const p=document.getElementById('panel').getBoundingClientRect(),g=document.getElementById('go').getBoundingClientRect();return [Math.round(p.top),innerHeight,Math.round(g.bottom)]})()")
            if fl[0]<fl[1]*(0.45 if vh>=800 else 0.40) or fl[2]>fl[1]-4: errs.append(f'phone {vw}x{vh} first look: the sheet must leave the map about half of the screen and show the whole Listen Live button: sheet top {fl[0]} of {fl[1]}, button bottom {fl[2]}')
            print(f'phone {vw}x{vh} first look => sheet top {fl[0]} of {fl[1]} ({round(100*fl[0]/fl[1])}% map), Listen Live ends at {fl[2]}')
            pg.evaluate("document.getElementById('grab').click()"); pg.wait_for_timeout(2600)
            r=pg.evaluate(JS)
            if r[2]: pg.wait_for_timeout(900); r2=pg.evaluate(JS); r[2]=[x for x in r[2] if x in r2[2]]
            print(f'zone name tags, phone {vw}x{vh} => sheet',pg.evaluate("PAW.sheet"),'| tags on the map',r[0],'| shown',r[1],'| problems',r[2])
            if pg.evaluate("PAW.sheet")!='peek' or r[0]!=3: errs.append(f'phone {vw}x{vh} zone name tags: sheet not down or tags missing: '+str(r[:2]))
            KEY="""(()=>{const R=e=>{if(!e)return null;const s=getComputedStyle(e);if(s.display==='none'||s.visibility==='hidden')return null;const r=e.getBoundingClientRect();return r.width>1?r:null},k=R(document.getElementById('mapkey'));
              return k?[['the Street Map button',document.getElementById('basebtn')],['the map buttons',document.querySelector('#map .maplibregl-ctrl-top-right')||document.querySelector('#map .leaflet-top.leaflet-right')],['the camera finder',document.getElementById('camfind')],['the bar',document.getElementById('bar')]].filter(([n,e])=>{const r=R(e);return r&&k.left<r.right&&k.right>r.left&&k.top<r.bottom&&k.bottom>r.top}).map(x=>x[0]):['no key']})()"""
            hit=pg.evaluate(KEY)
            if hit: errs.append(f'phone {vw}x{vh}: the map key runs into '+', '.join(hit)+' (sheet down)')
            if r[2]: errs.append(f'phone {vw}x{vh} zone name tag hidden or cut: '+'; '.join(r[2][:4]))
            pg.evaluate("PAW.setMode('map')"); pg.wait_for_timeout(2600); r=pg.evaluate(JS)
            if r[2]: pg.wait_for_timeout(900); r2=pg.evaluate(JS); r[2]=[x for x in r[2] if x in r2[2]]
            if r[2]: errs.append(f'phone {vw}x{vh} zone name tag hidden or cut (camera map): '+'; '.join(r[2][:4]))
            b.close()
def hostile():
    """Data from outside must not be able to freeze or take over the page: a wild camera direction on the public map (the fake map data always
    holds two: see mock_server.py), a channel list with giant names or the wrong shapes, audio that claims a giant size, a message that is not
    a list, and an old call the page never asked for on the history line."""
    with sync_playwright() as p:
        b,pg=open_page(p,1280,860); pg.wait_for_timeout(2500)
        def need(ok,what):
            if not ok: errs.append('hostile data: '+what)
        # 1. camera directions from the public map
        n=pg.evaluate("[PAW.wedgeN('0-999999999'),PAW.wedgeN('1e9;-5;400;10;20;30;40;50;60;70;80'),PAW.wedgeN('0-360'),PAW.wedgeN('350-10'),PAW.wedgeN('90'),PAW.wedgeN('90;270'),PAW.wedgeN('-90'),PAW.wedgeN('9'.repeat(5000)),PAW.wedgeN('1-2;'.repeat(3000))]")
        print('hostile directions => points',n)
        need(n[0]==0 and n[6]==0 and n[7]==0,'a direction that is not a plain compass number was drawn: '+str(n))
        need(0<n[1]<=6*10 and 0<n[2]<=62 and 0<n[3]<=12 and 0<n[4]<=10 and n[5]==2*n[4] and 0<n[8]<=6*6,'the fan shapes are not bounded: '+str(n))
        t0=pg.evaluate("(()=>{const t=performance.now();for(let i=0;i<2000;i++)PAW.wedgeN('0-360;0-360;0-360;0-360;0-360;0-360;0-360');return performance.now()-t})()")
        need(t0<1500,'drawing directions is slow: %d ms for 2000 cameras'%t0)
        need(pg.evaluate("PAW.mapok")==True and pg.evaluate("PAW.cams")>=402,'the map did not take the fake plate readers: '+str(pg.evaluate("PAW.cams")))
        rc=pg.evaluate("[PAW.road,['901','902','903','904','905','906','907','908'].filter(i=>PAW.xy('cam',i)).length]")
        print('hostile road cameras => kept',rc)
        need(rc==[15,0],'a road camera with a bad address or place was kept (15 good ones, 8 bad ones in the fake feed): '+str(rc))
        # 2. the radio server: listening, then hostile messages on the live line
        pg.click('#go'); pg.wait_for_timeout(700)
        need(pg.evaluate("PAW.running")==True and pg.evaluate("!!(window.__lastws&&window.__lastws.onmessage)"),'could not start listening for the test')
        r=pg.evaluate("""(()=>{const W=window.__lastws,t=performance.now(),out=[];const send=o=>{try{W.onmessage({data:typeof o==='string'?o:JSON.stringify(o)});out.push('ok')}catch(e){out.push('threw '+e)}};
            send({not:'a list'}); send('x'.repeat(41000000)); send(['CFG',null]); send(['CFG',{systems:'no'}]); send(['CFG',{systems:[null,7,'x',{id:{a:1},label:{b:2},talkgroups:'zz'},{id:1,label:'S',talkgroups:[null,3,{id:[1],label:5,name:{},group:[],tag:9}]}]}]);
            send(['CFG',{systems:[{id:1,label:'X'.repeat(50000),talkgroups:[{id:103,label:'('.repeat(40000),name:'('.repeat(40000),group:'('.repeat(40000),tag:'Law Dispatch'}]}]}]);
            send(['CAL',{id:5,system:1,talkgroup:103,dateTime:new Date().toISOString(),audioType:'audio/wav',audio:{type:'Buffer',data:{length:4e9}}}]);
            send(['CAL',{id:6,system:1,talkgroup:103,dateTime:new Date().toISOString(),audioType:'audio/wav',audio:'A'.repeat(17000000)}]);
            return [out,Math.round(performance.now()-t)]})()""")
        pg.wait_for_timeout(500)
        alive=pg.evaluate("[typeof PAW,PAW.cfg,PAW.running,document.getElementById('now').textContent.length>=0]")
        print('hostile server =>',r,alive)
        need(all(x=='ok' for x in r[0]) and r[1]<3000,'a bad message from the radio server broke or froze the page: '+str(r))
        need(alive[0]=='object' and alive[1]==1,'the page did not survive the bad channel list: '+str(alive))
        z=pg.evaluate("[PAW.bytesN({type:'Buffer',data:{length:4e9}}),PAW.bytesN({type:'Buffer',data:[82,73,70,70]}),PAW.bytesN('A'.repeat(17000000)),PAW.bytesN('UklGRg=='),PAW.bytesN(null),PAW.bytesN({data:'abc'})]")
        print('hostile audio sizes =>',z)
        need(z==[-1,4,-1,4,-1,-1],'audio that claims a giant or wrong size is not refused: '+str(z))
        # 3. the history line: a call nobody asked for must not play, and Stop closes that line
        pg.click('#go'); pg.wait_for_timeout(300)                       # stop listening
        pg.evaluate("window.__lastws.onmessage&&window.__lastws.onmessage({data:JSON.stringify(['CFG',{systems:[{id:1,label:'Suffolk',talkgroups:[{id:103,label:'RPD',name:'Riverhead Police',group:'Riverhead',tag:'Law Dispatch'}]}]}])})")
        pg.evaluate("document.getElementById('histcard').open=true;document.getElementById('histcard').dispatchEvent(new Event('toggle'))"); pg.wait_for_timeout(900)
        h=pg.evaluate("""(()=>{const W=window.__lastws;if(!W||!W.onmessage)return ['no history line'];const before=PAW.au.src.slice(0,40),c0=window.__calreq||0;
            W.onmessage({data:JSON.stringify(['CAL',{id:777,system:1,talkgroup:103,dateTime:new Date().toISOString(),audioType:'audio/wav',audio:{type:'Buffer',data:[82,73,70,70]}},'p'])});
            return [before,PAW.au.src.slice(0,40),c0,document.getElementById('now').textContent.slice(0,60)]})()""")
        print('hostile history =>',h)
        need(len(h)==4 and h[0]==h[1],'the history line played a call nobody asked for: '+str(h))
        b.close()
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
    # the quick way: every satellite picture fails at once (blocked). The flat map must take over in a few seconds, not after the full 12.
    with sync_playwright() as p:
        import time; t0=time.time()
        b,pg=open_page(p,1280,860,hook=lambda pg:pg.route(re.compile(r'arcgisonline'),lambda r:r.abort()),ready="window.PAW&&PAW.engine==='flat'&&PAW.mapok")
        dt=time.time()-t0; print('fall-back, quick way => flat after %.1f s'%dt, pg.evaluate("PAW.engine"))
        if pg.evaluate("PAW.engine")!='flat' or dt>9: errs.append('fall-back: with every satellite picture failing, the flat map took %.1f s to take over (engine %s)'%(dt,pg.evaluate("PAW.engine")))
        b.close()
if __name__=='__main__':
    R=run(1280,860,'shot_desktop.png')
    for k,v in R.items(): print(k,'=>',v)
    R2=run(390,844,'shot_phone.png'); print('phone ok tags:',R2['tags1'],'| now:',R2['now2'])
    wallfull(1440,900); wallfull(390,844,phone=True)
    pinpics(); fallbacks(); hostile(); labels(); flatpics(); keys(); hear(); reveal()
    if TILES['bad'] or not TILES['ok']: errs.append('map pictures: a wrong address was asked for, or none at all: ok '+str(TILES['ok'])+' bad '+str(TILES['bad'][:2]))
    print('map picture addresses =>',TILES['ok'],'right,',len(TILES['bad']),'wrong')
    print('ERRORS:',errs)
