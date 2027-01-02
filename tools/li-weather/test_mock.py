"""Layout and logic test with FAKE answers (never shipped). Ends with ERRORS: []. Real data is checked separately in a real browser."""
import json,datetime as dt,pathlib,http.server,threading,functools,io,re
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
ROOT=pathlib.Path(__file__).resolve().parents[2];NM=pathlib.Path("/tmp/mlt/node_modules");OUT=pathlib.Path("/tmp/shots");OUT.mkdir(exist_ok=True)
now=dt.datetime.now(dt.timezone.utc).replace(minute=0,second=0,microsecond=0);iso=lambda d:d.strftime("%Y-%m-%dT%H:%M:%S+00:00")
hr=[{"startTime":iso(now+dt.timedelta(hours=i)),"endTime":iso(now+dt.timedelta(hours=i+1)),"isDaytime":12<=(now.hour+i)%24<=21,"temperature":38-i%7,"probabilityOfPrecipitation":{"value":0 if i<16 else 70 if i<24 else 10},"windSpeed":"6 mph","windDirection":"NW","shortForecast":"Mostly Cloudy" if i<16 else "Rain And Snow Likely" if i<24 else "Partly Sunny"} for i in range(150)]
dy=[{"name":["Tonight","Saturday"][i] if i<2 else "x","startTime":iso(now+dt.timedelta(hours=12*i)),"isDaytime":i%2==1,"temperature":30+i if i%2==0 else 42-i,"probabilityOfPrecipitation":{"value":60 if i<3 else 0},"shortForecast":"Chance Rain And Snow" if i<3 else "Mostly Sunny"} for i in range(14)]
E=[]
def img(f,c,s=(352,240)):
    im=Image.new("RGB",s,c);ImageDraw.Draw(im).line((0,s[1],s[0],s[1]//2),fill=(200,200,190),width=14);b=io.BytesIO();im.save(b,f);return b.getvalue()
SAT=img("JPEG",(70,86,48),(256,256));CAM=img("JPEG",(120,130,140));CLEAR=io.BytesIO();Image.new("RGBA",(256,256),(0,0,0,0)).save(CLEAR,"PNG");CLEAR=CLEAR.getvalue()
ob=lambda c:{"geometry":{"coordinates":c},"properties":{"timestamp":iso(now),"textDescription":"Mostly Cloudy","temperature":{"value":3},"dewpoint":{"value":-3},"windSpeed":{"value":11},"windGust":{"value":None},"windDirection":{"value":310},"barometricPressure":{"value":101900},"relativeHumidity":{"value":69},"visibility":{"value":16093},"windChill":{"value":0.5},"heatIndex":{"value":None}}}
def route(r):
    u=r.request.url
    def j(o): r.fulfill(status=200,content_type="application/json",headers={"access-control-allow-origin":"*"},body=json.dumps(o))
    def f(b,t): r.fulfill(status=200,content_type=t,headers={"access-control-allow-origin":"*"},body=b)
    if u.startswith("http://127."): return r.continue_()
    if "hls.js" in u: return f((NM/"hls.js/dist/hls.min.js").read_bytes(),"text/javascript")
    if "gibs." in u and not re.search(r"Level(12|8)/\d+/\d+/\d+\.(jpg|png)$",u) or False: E.append(("bad picture address",u[-60:]));return r.abort()
    if "gibs." in u or "nationalmap" in u: return f(SAT,"image/jpeg")
    if "GetCapabilities" in u: return f('<Dimension name="time">'+",".join((now-dt.timedelta(minutes=2*k)).strftime("%Y-%m-%dT%H:%M:%S.000Z") for k in range(59,-1,-1))+"</Dimension>","text/xml")
    if "opengeo" in u: return f(CLEAR,"image/png")
    if "/points/" in u: return j({"properties":{"forecast":"https://api.weather.gov/g/forecast","forecastHourly":"https://api.weather.gov/g/forecast/hourly","observationStations":"https://api.weather.gov/g/stations","gridId":"OKX","timeZone":"America/New_York"}})
    if u.endswith("hourly"): return j({"properties":{"periods":hr}})
    if u.endswith("/forecast"): return j({"properties":{"periods":dy}})
    if u.endswith("g/stations"): return j({"features":[{"id":"https://api.weather.gov/stations/KFOK","properties":{"name":"Westhampton Beach"}}]})
    if "observations/latest" in u: return j(ob([-72.6,40.85]))
    if "observations?limit" in u: return j({"features":[ob([{"KFRG":-73.42,"KISP":-73.1,"KHWV":-72.87,"KFOK":-72.62,"KJPX":-72.25,"KMTP":-71.92,"KJFK":-73.76}[u.split("/")[4]],40.85])]})
    if "alerts" in u: return j({"features":[{"properties":{"status":"Actual","event":"Small Craft Advisory","description":"Winds and seas.","ends":iso(now+dt.timedelta(hours=30)),"geocode":{"UGC":["ANZ350"]}}}]} if "zone=" in u else {"features":[]})
    if "products" in u: return j({"@graph":[]})
    if "carsprogram" in u: return j({"features":[{"geometry":{"coordinates":[-72.68+.03*k,40.9-.012*k]},"properties":{"id":str(k),"name":"NY 25 at Exit %d"%k,"route":"NY 25","views":[{"url":"https://x.example.org/%d.m3u8"%k,"type":"hls","videoPreviewUrl":"https://x.example.org/%d.jpg"%k}]}} for k in range(14)]})
    if "x.example.org" in u and ".jpg" in u: return f(CAM,"image/jpeg")
    if "nominatim" in u: return j([{"name":"Mattituck","lat":"40.99","lon":"-72.53","category":"boundary"}])
    return r.abort()
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
sv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Q,directory=str(ROOT/"public")));threading.Thread(target=sv.serve_forever,daemon=True).start();base="http://127.0.0.1:%d/li-weather-"%sv.server_address[1]
OUTSIDE="""()=>{const r=[],W=document.querySelector('.phone')?document.querySelector('.phone').getBoundingClientRect():{left:0,right:innerWidth};document.querySelectorAll('main *,.foot *,.tabs *,.bar *').forEach(e=>{const b=e.getBoundingClientRect();if(b.width>0&&(b.right>W.right+2||b.left<W.left-2)&&!e.closest('[data-towns],.hours,.shot,#stage'))r.push(e.tagName+'.'+String(e.className).slice(0,20)+Math.round(b.left)+'-'+Math.round(b.right))});return r.slice(0,5)}"""
OVER="""()=>{const q=s=>document.querySelector(s),b=s=>q(s)&&q(s).getBoundingClientRect(),hit=(a,c)=>a&&c&&a.left<c.right-2&&a.right>c.left+2&&a.top<c.bottom-2&&a.bottom>c.top+2,r=[];[['.center','.facts'],['.center','.watch'],['.center','.deck'],['.facts','.deck'],['.watch','.deck']].forEach(p=>{if(hit(b(p[0]),b(p[1])))r.push(p.join(' over '))});return r}"""
with sync_playwright() as p:
    b=p.chromium.launch(channel="chrome",args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    for name,pg_,vp,tc in [("site","site",(1440,780),0),("site-tall","site",(929,917),0),("site-big","site",(1920,1080),0),("site-phone","site",(390,844),1),("app","app",(390,844),1),("app-small","app",(360,660),1),("app-wide","app",(1440,780),0)]:
        c=b.new_context(viewport={"width":vp[0],"height":vp[1]},has_touch=bool(tc),device_scale_factor=2 if name in("site","app") else 1);c.route("**/*",route);g=c.new_page()
        g.on("pageerror",lambda e,n=name:E.append((n,"pageerror",str(e)[:200])))
        g.on("console",lambda m,n=name:E.append((n,"console",m.text[:160])) if m.type=="error" and "ERR_FAILED" not in m.text and "net::" not in m.text else None)
        g.goto(base+pg_+".html");g.wait_for_timeout(5200);g.screenshot(path=str(OUT/f"{name}.png"))
        t=g.inner_text("body")
        for w in ["Riverhead","Rain and snow","Small Craft Advisory","NY 25 at Exit","Piets Technology Solutions","Hour by hour","7 days","Built by Piets","Feels like","Listen live"]:
            if w.lower() not in t.lower():E.append((name,"missing",w))
        if g.evaluate(OUTSIDE):E.append((name,"outside",g.evaluate(OUTSIDE)))
        if g.evaluate(OVER):E.append((name,"overlap",g.evaluate(OVER)))
        if not g.evaluate("ST.ready&&document.querySelector('#stage').classList.contains('hasland')"):E.append((name,"island did not draw"))
        if g.evaluate("document.querySelectorAll('#radar img').length")<5:E.append((name,"radar frames",g.evaluate("document.querySelectorAll('#radar img').length")))
        if g.evaluate("document.querySelectorAll('.flag').length")!=7:E.append((name,"temps",g.evaluate("document.querySelectorAll('.flag').length")))
        g.locator(".search input:visible").first.fill("Wading River, Ridge");g.keyboard.press("Enter");g.wait_for_timeout(1500)
        if g.evaluate("S.towns.map(t=>t.n).join()")!="Wading River,Ridge":E.append((name,"two towns",g.evaluate("S.towns.map(t=>t.n).join()")))
        g.locator(".search input:visible").first.fill("mattit");g.wait_for_timeout(900);g.locator(".opt button:visible").first.click();g.wait_for_timeout(1200)
        if g.evaluate("S.town")!="Mattituck":E.append((name,"typed town",g.evaluate("S.town")))
        g.locator(".shot .pic").click();g.wait_for_timeout(1200);g.screenshot(path=str(OUT/f"{name}-cam.png"))
        if not g.is_visible("#cam"):E.append((name,"camera did not open"))
        g.keyboard.press("Escape");g.wait_for_timeout(300)
        g.locator('.chip[data-layer=areas]').click();g.locator('.chip[data-layer=readers]').click();g.wait_for_timeout(700)
        if g.evaluate("document.querySelectorAll('.zone').length")<10:E.append((name,"scanner areas",g.evaluate("document.querySelectorAll('.zone').length")))
        g.screenshot(path=str(OUT/f"{name}-layers.png"))
        if pg_=="app":
            g.locator('[data-tab=radar]').click();g.wait_for_timeout(900);g.screenshot(path=str(OUT/f"{name}-radar.png"));g.locator('[data-tab=weather]').click();g.wait_for_timeout(500)
            g.evaluate("document.querySelector('.ascroll').scrollTo(0,1e6)")
        else: g.evaluate("scrollTo(0,1e6)")
        g.wait_for_timeout(1300);g.screenshot(path=str(OUT/f"{name}-end.png"))
        if g.evaluate(OUTSIDE):E.append((name,"outside end",g.evaluate(OUTSIDE)))
        c.close()
print("ERRORS:",E)
