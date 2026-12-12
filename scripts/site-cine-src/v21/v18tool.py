# v18tool.py  - run by release15.py. Writes the 13 working-tool pages (X-demo.html) into the release repo's scripts/site-cine,
# from Matt's own tool pages in scripts/site-v3. The tool itself is not touched; the page around it joins the new site:
#   its opening block sits on the tool's own picture, heads are centered, headings and buttons are in title case.
# The release build (build-blog.js) lays site-cine over public AFTER it makes its own X-demo copies, so these files win;
# the shared bar and footer are then added to them like to every other older page.
import os, re, sys
exec(open("/home/claude/work/scripts/tc18lib.py").read())
V3 = "/home/claude/pts-cine/scripts/site-v3"; CINE = "/home/claude/pts-cine/scripts/site-cine"; SC = "/home/claude/work/site/assets/cine/sc/"
PIC18 = {"payments": "pos_tap", "piet-box": "mb_box", "ghost-kitchen": "gk_kds", "apps": "app_kennel", "websites": "web_phone", "portal": "por_phone", "fieldhq": "fhq_van",
         "design-studio": "ds_laptop", "partners": "par_counter", "fleet": "fleet_lot", "financing": "fin_desk", "coverage": "cov_model", "plan": "plan_table"}
def tool18(name):
    h = open(os.path.join(V3, name + ".html")).read(); pic = PIC18[name]; assert os.path.exists(SC + pic + "-m.webp"), pic
    h = re.sub(r'<meta name="robots"[^>]*>\s*', "", h, flags=re.I); h, k = re.subn(r"<head>", '<head>\n<meta name="robots" content="noindex,follow">', h, count=1, flags=re.I); assert k == 1, name
    def body(m):
        tag = m.group(0); assert "data-tool18" not in tag
        return tag[:-1] + f' data-tool18="{name}">'
    h, k = re.subn(r"<body\b[^>]*>", body, h, count=1); assert k == 1, name
    # the picture is named in the page itself, so the same address works on the live site and in the demo copy
    st = ('<style id="tool18">body[data-tool18] .phero::before,body[data-tool18] .page-head::before,body[data-tool18] .hero::before{background-image:'
          'linear-gradient(180deg,rgba(5,13,36,.58) 0%,rgba(5,13,36,.7) 46%,rgba(5,13,36,.93) 84%,#050d24 100%),url(/assets/cine/sc/' + pic + '-m.webp)!important}</style>\n')
    h, k = re.subn(r"</head>", lambda _m: st + "</head>", h, count=1, flags=re.I); assert k == 1, name
    n = [0]
    def head(m):
        new = tc18_html(m.group(3)); n[0] += new != m.group(3); return m.group(1) + new + m.group(4)
    main_a = h.find("<main"); main_b = h.rfind("</main>"); assert 0 < main_a < main_b, name
    mid = h[main_a:main_b]
    mid = re.sub(r"(<(h1|h2|h3|h4)\b[^>]*>)(.*?)(</\2>)", head, mid, flags=re.S)
    mid = re.sub(r'(<(a|button)\b[^>]*\bclass="[^"]*\bbtn\b[^"]*"[^>]*>)(.*?)(</\2>)', lambda m: head(m) if len(m.group(3)) < 160 and "<svg" not in m.group(3) else m.group(0), mid, flags=re.S)
    h = h[:main_a] + mid + h[main_b:]
    open(os.path.join(CINE, name + "-demo.html"), "w").write(h); return n[0]
if __name__ == "__main__":
    tot = 0
    RETIRED21 = {'websites', 'design-studio'}   # v21 (Dec 6 2026): these two tools were rebuilt INTO their new pages (scripts/tools21.py)
    for nm in PIC18:
        if nm not in RETIRED21: tot += tool18(nm)
    print("v18tool:", len(PIC18) - 2, "tool pages written to site-cine;", tot, "headings and buttons put in title case")
