"""Builds the two LI Weather v2 pages. Run: python3 tools/li-weather/build.py, then node tools/li-weather/check_build.mjs"""
import pathlib,sys
H=pathlib.Path(__file__).resolve().parent;sys.path.insert(0,str(H));import parts as P
ROOT=H.parent.parent;rd=lambda n:(H/n).read_text()
ML='<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.2/dist/maplibre-gl.css" integrity="sha384-uTttxo/aOKbdE5RlD/SPzSDoDmNvGlUYPjONi2MN/b7c9HPSvW07OIuyP7uL6jxK" crossorigin="anonymous"><script src="https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.2/dist/maplibre-gl.js" integrity="sha384-X6kbdejl82fAIaiA17OIV7LfhWyT6rQvwuUjE6h1+vcrMM+DMjVkzy6lgHDrNksF" crossorigin="anonymous"></script>'
def page(out,title,css,body,js):
    b=rd(body)
    for k in('MARK','BRAND','SEARCH','RADIO','CHIPS','TIME','SRC','AI'): b=b.replace('{{'+k+'}}',getattr(P,k))
    h='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>'+title+'</title><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#1a343d"><link rel="icon" href="data:,"><link rel="preload" href="/li-weather/display.woff2" as="font" type="font/woff2" crossorigin>'+ML+'<style>\n'+rd('core.css')+rd(css)+'</style></head>\n<body>\n<div id="world" aria-label="Live map of Long Island"></div><div id="shade"></div>\n'+b+P.CAM+'<div id="toast" role="status"></div>\n<script>\n'
    s=rd('client.js')+'const READERS='+rd('readers.json').strip()+';\n'+rd('core.js')+rd('radio.js')+rd('world.js')+rd('ui.js')+rd(js)
    (ROOT/'public'/out).write_text(h+s+'</script></body></html>\n');print(out,len(h+s))
page('li-weather-site.html','Long Island Weather &amp; Storm Center','site.css','site.html','site.js')
page('li-weather-app.html','Long Island Weather app','app.css','app.html','app.js')
