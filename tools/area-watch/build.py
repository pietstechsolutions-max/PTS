"""Builds public/area-watch.html from template.html + cams_county.json.
Run from anywhere:  python3 tools/area-watch/build.py"""
import json, pathlib
HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parents[1] / "public" / "area-watch.html"
t = (HERE / "template.html").read_text(encoding="utf-8")
cams = json.loads((HERE / "cams_county.json").read_text(encoding="utf-8"))
seen = set(); out = []
for c in cams:
    k = (c["lat"], c["lon"], c["d"])
    if k in seen: continue
    seen.add(k); out.append(c)
html = t.replace("__CAMS__", json.dumps(out, separators=(",", ":")))
OUT.write_text(html, encoding="utf-8")
print("built", len(html), "bytes,", len(out), "built-in plate readers ->", OUT)
