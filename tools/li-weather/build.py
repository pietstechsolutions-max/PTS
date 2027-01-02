"""Builds the two LI Weather v2 pages. Run: python3 tools/li-weather/build.py, then node tools/li-weather/check_build.mjs"""
import pathlib,sys
H=pathlib.Path(__file__).resolve().parent;sys.path.insert(0,str(H));import parts as P
ROOT=H.parent.parent;rd=lambda n:(H/n).read_text()
def page(out,title,cls,body,js):
    h='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>'+title+'</title><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#10648a"><link rel="icon" href="data:,"><link rel="preload" href="/li-weather/overpass.woff2" as="font" type="font/woff2" crossorigin><link rel="preconnect" href="https://gibs.earthdata.nasa.gov" crossorigin><link rel="preconnect" href="https://api.weather.gov" crossorigin><style>\n'+rd('look.css')+'</style></head>\n<body class="'+cls+'">\n'+body+'\n<script>\n'
    s=rd('client.js')+'const READERS='+rd('readers.json').strip()+';\n'+rd('core.js')+rd('radio.js')+rd('stage.js')+rd('view.js')+rd(js)
    (ROOT/'public'/out).write_text(h+s+'</script></body></html>\n');print(out,len(h+s))
page('li-weather-site.html','Long Island Weather &amp; Storm Center','site',P.SITE,'site.js')
page('li-weather-app.html','Long Island Weather app','app',P.APP,'app.js')
