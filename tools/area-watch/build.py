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
# Only known fields, in known shapes, go into the page (the list started as public map data), and "<" can never appear in it,
# so nothing in the list can close the page's script block.
VEND = set("FAGMXU")
clean = [{"lat": round(float(c["lat"]), 6), "lon": round(float(c["lon"]), 6),
          "d": "".join(ch for ch in str(c.get("d", ""))[:80] if ch in "0123456789;-"),
          "v": c.get("v") if c.get("v") in VEND else "U"} for c in out]
html = t.replace("__CAMS__", json.dumps(clean, separators=(",", ":")).replace("<", "\\u003c"))
OUT.write_text(html, encoding="utf-8")
print("built", len(html), "bytes,", len(out), "built-in plate readers ->", OUT)
