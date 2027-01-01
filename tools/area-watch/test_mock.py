"""Piet Area Watch self-test: opens public/area-watch.html with a FAKE scanner server and fake map data,
at desktop (1280x860) and phone (390x844) size. Must end with: ERRORS: []
Needs: pip install playwright, Chrome at /usr/bin/google-chrome, and  npm install --prefix tools/area-watch leaflet
This does not prove the real link works: open the real link in a real browser for that."""
from playwright.sync_api import sync_playwright
import json, pathlib
HERE=pathlib.Path(__file__).resolve().parent
PAGE=HERE.parents[1]/'public'/'area-watch.html'   # the page people open
LEAF=HERE/'node_modules'/'leaflet'/'dist'          # npm install --prefix tools/area-watch leaflet
MOCK = r"""
(() => {
  const CFG_DEFAULT={systems:[
    {id:1,label:"Suffolk County P25",talkgroups:[
      {id:103,label:"RPD",name:"Riverhead Police",group:"East End PD",tag:"Law Dispatch"},
      {id:105,label:"RPD C2C",name:"Riverhead PD Car-Car",group:"East End PD",tag:"Law Tac"},
      {id:10301,label:"RFD1",name:"Riverhead 1",group:"Fire East",tag:"Fire Dispatch"},
      {id:10303,label:"RFD2",name:"Riverhead 2",group:"Fire East",tag:"EMS Dispatch"},
      {id:111,label:"SPD",name:"Southold Police",group:"East End PD",tag:"Law Dispatch"},
      {id:10351,label:"SFD1",name:"Southold Fire 1",group:"Fire East",tag:"Fire Dispatch"},
      {id:3711,label:"7PCT",name:"7th Precinct",group:"SCPD",tag:"Law Dispatch"},
      {id:10401,label:"SHFD1",name:"Southampton 1",group:"Fire East",tag:"Fire Dispatch"},
      {id:3511,label:"SCPD 5th Pct",name:"5th Precinct Dispatch",group:"County Police",tag:"Law Dispatch"},
      {id:3611,label:"SCPD 6th Pct",name:"6th Precinct Dispatch",group:"County Police",tag:"Law Dispatch"},
      {id:3211,label:"SCPD 2nd Pct",name:"2nd Precinct Dispatch",group:"County Police",tag:"Law Dispatch"},
      {id:3411,label:"SCPD 4th Pct",name:"4th Precinct Dispatch",group:"County Police",tag:"Law Dispatch"},
      {id:85,label:"FRES Dispatch",name:"Fire/Rescue/Emergency Services - Dispatch",group:"County Fire",tag:"Fire Dispatch"},
      {id:67,label:"Northport PD",name:"Police",group:"Northport",tag:"Law Dispatch"},
      {id:19,label:"Babylon Bus",name:"Babylon Area Buses",group:"County Transit",tag:"Transportation"},
      {id:999,label:"<img src=x onerror=window.__xss=1>",name:"<b>Bus</b> Ops",group:"Transit",tag:"Transportation"}]},
    {id:5,label:"Division 5",talkgroups:[{id:483450,label:"Patchogue Ambulance",name:"Patchogue Ambulance",group:"Patchogue",tag:"EMS-Talk"},{id:3945,label:"5th Division Scan",name:"5th Division Scan",group:"Suffolk",tag:"Multi-Dispatch"},{id:2529,label:"N Patchogue FD",name:"North Patchogue FD",group:"Suffolk",tag:"Fire Dispatch"}]},
    {id:2,label:"Division 2",talkgroups:[{id:470975,label:"Commack FD Page",name:"Commack FD Page",group:"Commack",tag:"Fire Dispatch"},{id:2020,label:"2nd Div Scan",name:"2nd Div",group:"Miscellaneous",tag:"Multi-Dispatch"}]},
    {id:7,label:"Southampton",talkgroups:[{id:2523,label:"SHPD",name:"SH Town PD",group:"PD",tag:"Law Dispatch"},{id:2524,label:"967",name:"PD 967",group:"PD",tag:"Law"},{id:2525,label:"EMS",name:"SH EMS",group:"EMS",tag:"EMS Dispatch"},{id:2527,label:"WHA",name:"Westhampton Amb",group:"EMS",tag:"EMS"}]},
    {id:51,label:"Brookhaven 51",talkgroups:[{id:2522,label:"RPFD",name:"Rocky Point Fire",group:"Fire",tag:"Fire Dispatch"}]}]};
  const CFG_OTHER={systems:[{id:5,label:"Somewhere County",talkgroups:[{id:1,label:"FD",name:"Springfield Fire Dispatch",group:"Fire",tag:"Fire Dispatch"},{id:2,label:"PD",name:"Springfield Police",group:"Law",tag:"Law Dispatch"}]}]};
  window.__sent=[];window.__urls=[];
  class FakeWS{constructor(u){this.url=u;this.readyState=0;window.__urls.push(u);window.__lastws=this;
     const bad=/^ws:\/\/insecure-only/.test(u)?false:/^wss:\/\/insecure-only/.test(u);
     setTimeout(()=>{ if(bad||/unreachable/.test(u)){this.readyState=3;this.onclose&&this.onclose({code:1006});return}
        this.readyState=1;this.onopen&&this.onopen({})},30)}
   send(d){window.__sent.push(d);const x=JSON.parse(d);
     if(x[0]==="CFG")setTimeout(()=>this.onmessage&&this.onmessage({data:JSON.stringify(["CFG",/suffolkscanner/.test(this.url)?CFG_DEFAULT:CFG_OTHER])}),20);
     if(x[0]==="LFM"){this.map=x[1];}
     if(x[0]==="LCL"){const o=x[1],mk=(id,sys,tg,ago)=>({id,dateTime:new Date(Date.now()-ago*60000).toISOString(),system:sys,talkgroup:tg});
       const res=o.offset?[]:[mk(9001,1,103,1),mk(9002,1,999,2),mk(9003,7,2523,3),mk(9004,1,3711,4),mk(9005,1,10301,5),mk(9006,51,2522,1500),mk(9007,1,3511,7),mk(9008,1,103,9),mk(9009,7,2525,11),mk(9010,1,105,12),mk(9011,1,3711,13),mk(9012,1,103,14),mk(9013,1,3711,15),mk(9014,1,3711,16)];
       setTimeout(()=>this.onmessage&&this.onmessage({data:JSON.stringify(["LCL",{count:14,dateStart:"2026-07-10T00:00:00Z",dateStop:new Date().toISOString(),options:o,results:res}])}),15)}
     if(x[0]==="CAL"&&typeof x[1]==="number"){const id=x[1];window.__calreq=(window.__calreq||0)+1;setTimeout(()=>this.onmessage&&this.onmessage({data:JSON.stringify(["CAL",{id,system:Math.floor(id/100000),talkgroup:id%100000,dateTime:new Date().toISOString(),audioType:"audio/wav",audio:{type:"Buffer",data:Array.from(atob("UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=")).map(c=>c.charCodeAt(0))}},"p"])}),15)}}
   close(){this.readyState=3;const f=this.onclose;setTimeout(()=>f&&f({code:1000}),0)}
   fire(sys,tg){this.onmessage&&this.onmessage({data:JSON.stringify(["CAL",{id:Math.random(),system:sys,talkgroup:tg,dateTime:new Date().toISOString(),audioType:"audio/wav",audio:{type:"Buffer",data:Array.from(atob("UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=")).map(c=>c.charCodeAt(0))}}])})}}
  window.WebSocket=FakeWS;
  const of=window.fetch;
  window.fetch=(u,o)=>{u=String(u);window.__fetches=(window.__fetches||[]).concat(u.slice(0,80));
    if(u.includes("nominatim"))return Promise.resolve(new Response(JSON.stringify(/zzzz/.test(u)?[]:/bellport/i.test(u)?[{lat:"40.7570",lon:"-72.9393",address:{village:"Bellport",town:"Town of Brookhaven",county:"Suffolk County"}}]:[{lat:"41.0648",lon:"-72.4262"}]),{status:200}));
    if(u.includes("carsprogram"))return Promise.resolve(new Response(JSON.stringify({type:"FeatureCollection",features:[
      {type:"Feature",geometry:{type:"Point",coordinates:[-72.66,40.92]},properties:{id:1,name:"NY25 at <b>Test</b> Rd",public:true,cameraOwner:"NYSDOT",views:[{type:"WMP",url:"https://example.invalid/a/playlist.m3u8",broken:false}]}},
      {type:"Feature",geometry:{type:"Point",coordinates:[-72.70,40.93]},properties:{id:2,name:"Still cam",public:true,cameraOwner:"NYSDOT",views:[{type:"STILL_IMAGE",url:"https://example.invalid/b.jpg",broken:false}]}},
      {type:"Feature",geometry:{type:"Point",coordinates:[-73.97,40.78]},properties:{id:3,name:"Far away",public:true,cameraOwner:"NYC DOT",views:[{type:"STILL_IMAGE",url:"https://example.invalid/c.jpg",broken:false}]}}]}),{status:200}));
    if(u.includes("overpass"))return Promise.resolve(new Response(JSON.stringify({elements:[{type:"node",id:1,lat:41.07,lon:-72.43,tags:{manufacturer:"Flock Safety",direction:"90"}},{type:"node",id:2,lat:41.071,lon:-72.431,tags:{"surveillance:brand":"<img onerror=window.__xss=1 src=x>"}}]}),{status:200}));
    return of(u,o)};
})();
"""
errs=[]
def run(vw,vh,shot,extra=None):
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=["--autoplay-policy=no-user-gesture-required"])
        pg=b.new_page(viewport={'width':vw,'height':vh})
        pg.on('pageerror',lambda e:errs.append('PAGEERROR '+str(e)))
        pg.on('console',lambda m:(m.type=='error' and 'net::' not in m.text and 'Failed to load resource' not in m.text) and errs.append('console:'+m.text))
        pg.add_init_script(MOCK)
        def route(r):
            u=r.request.url
            if 'leaflet.min.js' in u and LEAF.exists(): return r.fulfill(path=str(LEAF/'leaflet.js'),content_type='application/javascript')
            if 'leaflet.min.css' in u and LEAF.exists(): return r.fulfill(path=str(LEAF/'leaflet.css'),content_type='text/css')
            if 'arcgisonline' in u or 'tile.openstreetmap' in u: return r.fulfill(status=200,content_type='image/png',body=bytes.fromhex('89504e470d0a1a0a0000000d4948445200000001000000010806000000'+'1f15c489'+'0000000d49444154789c6360f8cfc0000003010100c9fe92ef0000000049454e44ae426082'))
            if 'fonts.g' in u: return r.abort()
            return r.continue_()
        pg.route('**/*',route)
        pg.goto(PAGE.as_uri()); pg.wait_for_timeout(1200)
        R={}
        R['tags0']=pg.eval_on_selector_all('#tags .tag','e=>e.map(x=>x.firstChild.textContent)')
        R['net0']=pg.inner_text('#net'); R['srv']=pg.inner_text('#srvline'); R['cam']=pg.inner_text('#camcount')
        R['markers']=pg.eval_on_selector_all('path.leaflet-interactive','e=>e.length')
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
        # reload: persistence
        pg.reload(); pg.wait_for_timeout(1000); R['tags_after_reload']=pg.eval_on_selector_all('#tags .tag','e=>e.map(x=>x.firstChild.textContent)')
        b.close(); return R
R=run(1280,860,'shot_desktop.png')
for k,v in R.items(): print(k,'=>',v)
R2=run(390,844,'shot_phone.png'); print('phone ok tags:',R2['tags1'],'| now:',R2['now2'])
print('ERRORS:',errs)
