import os
# Builds the cinematic Piets site from the live site's own wording (content.json) + hand-set home copy.
# MODE=artifact -> pages not rebuilt yet link to the live site; MODE=site -> every link is root-relative.
import json, html, math, os, re, sys
MODE = os.environ.get("MODE", "artifact")
OUT = os.environ.get("OUT", "/home/claude/work/site")
C = json.load(open("/home/claude/work/content.json"))
# v8.1 (Matt, Nov 30 9:29 PM): no single product brand on the site. Cameras: install + service/repair of all the main systems
# (the brand list sits only in .brands spans). Lighting, smart home and networking stay brand-neutral.
CAM_BRANDS = ["Hikvision", "Ring", "Lorex", "Arlo", "Uniview", "Google Nest", "Reolink", "Eufy", "Ubiquiti", "Dahua", "Swann", "Amcrest", "Night Owl"]   # Matt: "we work on all cameras wifi and hardwired"; he named Hikvision, Lorex, Uniview, Reolink, Ubiquiti; the rest are the other main wired + Wi-Fi brands (research Nov 30). Shown only as a slow scrolling line of names, never logos
CAM_FAQ_A = ("No single brand. We install professional IP camera systems picked for your property, with 4K options, night vision and viewing "
             "from your phone, and no required monthly cloud fees. We also service and repair all cameras, Wi-Fi or hardwired, any brand.")
REWRITE = [
 ("We are an InVid Tech Paramont authorized installer: IP cameras and recorders with 4K options, night vision and viewing from your phone, with no required monthly cloud fees.", CAM_FAQ_A),
 ("We are an InVid Tech Paramont authorized installer: IP cameras and recorders with 4K options, night vision and viewing from your phone — with no required monthly cloud fees.", CAM_FAQ_A),
 ("What camera brand do you install?", "What camera brands do you work with?"),
 ("we diagnose it first and, when it makes sense, replace it with a Paramont system.", "we diagnose it first, fix it when it’s worth fixing, and replace it only when that makes more sense."),
 ("InVid Tech Paramont camera systems with 4K options, night vision and phone viewing. No required cloud fees. Long Island and NYC.", "Security camera installs, service and repair for homes and businesses: 4K options, night vision, phone viewing, no required cloud fees. Long Island and NYC."),
 ("InVid Tech Paramont IP camera systems for homes and businesses: 4K options, night vision and viewing from your phone, with no required monthly cloud fees. Designed, installed and supported by a local installer based in Suffolk County.",
  "IP camera systems for homes and businesses: 4K options, night vision and viewing from your phone, with no required monthly cloud fees. New systems designed, installed and supported by a local team based in Suffolk County, plus service and repair for the one you already have."),
 ("InVid Tech Paramont IP cameras (authorized installer)", "Professional IP cameras picked for your property, not one brand for every job"),
 ("InVid Tech Paramont IP systems with 4K options, night vision and phone viewing.", "IP camera systems with 4K options, night vision and phone viewing, plus service and repair of all cameras, Wi-Fi or hardwired."),
 ("InVid Tech Paramont IP systems with 4K options, night vision and viewing from your phone.", "IP camera systems with 4K options, night vision and viewing from your phone, plus service and repair of all cameras, Wi-Fi or hardwired."),
 ("InVid Tech Paramont camera system status,", "Camera system status,"),
 ("InVid Tech Paramont IP camera systems with 4K resolution, night vision, and remote viewing capabilities.", "IP camera systems with 4K options, night vision and remote viewing, plus service and repair of all cameras, Wi-Fi or hardwired."),
 ("InVid Tech Paramont cameras, IT support,", "Security cameras, IT support,"),
 ("InVid Tech Paramont IP camera systems with crisp 4K video", "IP camera systems with 4K options"),
 ("InVid Tech Paramont cameras with 4K options, night vision and phone viewing. No required cloud fees.", "Cameras with 4K options, night vision and phone viewing, plus service and repair of all cameras, Wi-Fi or hardwired. No required cloud fees."),
 ("Works with InVid Tech Paramont, Home Assistant, RustDesk, Cat6 / Cat6A & fiber,", "Works with the major camera, network and smart home systems, plus Cat6 / Cat6A & fiber,"),
 # v8.3: no product names for the tools Piets uses either; the camera page says install AND repair
 ("Get it free at rustdesk.com, then open it.", "Download it free with the button below, then open it."),
 ("Security Camera Installation on Long Island", "Security Camera Installation & Repair on Long Island"),
 ("Security Camera Install on Long Island | Piets Tech Solutions", "Security Camera Install & Repair on Long Island | Piets Tech Solutions"),
 # v10.1 proofread (Dec 1): Piets now sends a tech to jobs, so "the person who quotes your job installs it" is no longer safe to promise; "team" is true either way
 ("When you work with Piets Technology Solutions, you're dealing directly with the person who quotes, installs, and supports your technology systems. No salespeople — the person who quotes your job installs it.",
  "When you work with Piets Technology Solutions, you're dealing directly with the team that quotes, installs and supports your technology systems. No salespeople."),
 ("designed, installed and supported by the person who quotes your job.", "designed, installed and supported by one local team."),
 ("you deal directly with the installer", "you deal directly with the team doing the work"),
 ("You deal directly with the installer", "You deal directly with the team doing the work"),
 # new systems are wired, but the page also says we service Wi-Fi cameras: the answer has to say both
 ("Wired. Each camera gets one cable that carries power and data, so there are no batteries to charge and no Wi-Fi dropouts.",
  "For a new system, wired. Each camera gets one cable that carries power and data, so there are no batteries to charge and no Wi-Fi dropouts. We still service the Wi-Fi cameras you already have."),
 # v10.2 proofread (Dec 1, 1:15 PM, Matt: "maybe texts, fonts, bad wording"): no "Questions?" tagline inside answers, no made-up hour
 # counts or distances, no product names, plainer sentences
 ("Yes — call or text 631-871-5957 any time. Questions? We're here 24/7.", "Yes. Call or text 631-871-5957 any time, day or night."),
 ("Something down at 11pm on a Saturday? Call or text. Questions? We're here 24/7.", "Something down at 11 PM on a Saturday? Call or text. We're here 24/7."),
 ("Questions? We're here 24/7. Optional managed plans add remote monitoring and regular checkups.", "We're here 24/7 by phone and text. Optional managed plans add remote monitoring and regular checkups."),
 ("Yes. Questions? We're here 24/7, and our managed plans add", "Yes. We're here 24/7, and our managed plans add"),
 ("Timeline varies based on project scope. We provide detailed timelines during the consultation phase and work to minimize disruption to your business operations.",
  "It depends on the size of the job. You get a timeline with your quote, and we schedule the work to keep disruption to your business low."),
 ("We recommend per job.", "We recommend the right one for each job."),
 ("Software fix help", "Software fixes"),
 ("so next year is a two-hour job instead of a six-hour one.", "so next year goes up much faster."),
 ("It reads as open from three blocks away.", "It reads as open from down the street."),
 ("it takes about ten seconds and it settles most arguments.", "it only takes a moment, and it settles most arguments."),
 ("Dusk-to-11, weekends later, off on the dates you pick. Set once and it just runs.", "On at dusk, off at 11, later on weekends and off on the dates you pick. Set it once and it just runs."),
 ("email issues, Microsoft 365/Google Workspace problems.", "email issues, office and cloud account problems."),
 ("Keep your technology systems running smoothly with our monthly managed services plans. Choose from Basic, Pro, or Business tiers, each designed to provide proactive monitoring, priority support, and regular maintenance.",
  "Optional monthly plans that keep your cameras, network and computers running smoothly. Choose Basic, Pro or Business: remote monitoring and 24/7 support on every plan, with priority response and on-site checkups as you move up."),
 ("Long Island and NYC. Free demo: 631-871-5957.", "Long Island and NYC: 631-871-5957."),
 ("Absolutely. While we offer three standard tiers, we can tailor a managed services plan to fit your specific technology environment and business requirements.",
  "Yes. We offer three standard tiers, and we can tailor a plan to fit your technology and your business."),
 ("With remote support you open the remote support tool, read us your ID", "With remote support, you open the support app, read us your ID"),
]
def _rw(o):
    if isinstance(o, dict): return {k: _rw(v) for k, v in o.items()}
    if isinstance(o, list):
        if o == ["InVid Tech Paramont IP camera systems"] + o[1:] and o and o[0] == "InVid Tech Paramont IP camera systems": o = ["IP camera install, service and repair"] + o[1:]
        return [_rw(v) for v in o]
    if isinstance(o, str):
        for a_, b_ in REWRITE: o = o.replace(a_, b_)
        o = o.replace("InVid Tech Paramont IP camera systems", "IP camera install, service and repair")
    return o
C = _rw(C)
_left = [x for x in json.dumps(C, ensure_ascii=False).split('"') if "InVid" in x or "Paramont" in x]
assert not _left, _left
LIVE = "https://pietstechsolutions.com"   # v10.1: the live site, its sitemap and its canonical links all use the address without www
PHONE = "631-871-5957"; TEL = "tel:+16318715957"; SMS = "sms:+16318715957"; EMAIL = "pietstechsolutions@gmail.com"
REBUILT = ["index.html", "services.html", "security-cameras.html", "wifi-networking.html", "it-support.html", "structured-cabling.html",
           "access-control.html", "smart-home.html", "lighting.html", "remote-support.html", "commercial.html", "about.html", "plans.html", "contact.html", "software.html",
           "payments.html", "piet-box.html", "ghost-kitchen.html", "apps.html", "websites.html", "portal.html", "fieldhq.html", "design-studio.html", "business-phones.html", "tech-support.html", "partners.html", "links.html", "locations/index.html", "locations/long-island.html", "locations/nassau-county.html",
           "locations/suffolk-county.html", "locations/nyc.html", "locations/hudson-valley.html", "locations/johnstown-capital-region.html"]
import glob as _g163
REBUILT += ["blog/" + os.path.basename(_f) for _f in sorted(_g163.glob("/home/claude/pts-cine/scripts/site-v3/blog/*.html"))]   # v16.3: the blog is part of the new site
REBUILT += ["fleet.html", "financing.html", "coverage.html", "plan.html", "404.html"]   # v16.3: fronts for the last tool pages + the not-found page
# v15: pages outside the rebuilt set that get the new bar, footer and one colour (scripts/lib/shell14.js in the release repo); the demo carries a copy of each
SKIN15 = [x for x in os.environ.get("SKIN15", "").split(",") if x]
e = lambda s: html.escape(str(s), quote=True)
MAN = json.load(open(os.path.join(OUT, "film", "manifest.json")))   # v7: {"N": frames, "pk": phone step, "t": clip seconds of each frame}
REAL = True                                   # photoreal footage (one continuous shot); the 3D film is retired (piets-cinematic-site)
TS = MAN["t"]; NFR = MAN["N"]; PK = MAN.get("pk", 2)
import bisect
def tf(sec):  # clip second -> nearest film frame
    k = bisect.bisect_left(TS, sec)
    if k <= 0: return 0
    if k >= NFR: return NFR - 1
    return k if TS[k] - sec < sec - TS[k - 1] else k - 1
_T160 = [(0, 0), (12, 3.0), (34, 6.4), (40, 8.0), (58, 11.2), (72, 12.6), (84, 14.0), (95, 15.2), (104, 16.4), (124, 18.4), (159, 20.2)]
def _sec(old):  # story beats of the first cut (frame numbers in the old page data) -> clip seconds, picked by eye
    for (a, ta), (b, tb) in zip(_T160, _T160[1:]):
        if old <= b: return ta + (tb - ta) * (old - a) / (b - a)
    return _T160[-1][1]
def nf(old): return tf(_sec(old))
def f128(i): return nf(i * 95 / 75 if i <= 75 else 96 + (i - 76) * 63 / 51)
def fpath(i): return FILM + "d/f%03d.webp" % i
def fimg(old): return fpath(nf(old))
def gT(sec, end=0.88): return "%g" % round(end * tf(sec) / (NFR - 1), 3)   # clip second -> act progress
HOME_F0 = 56   # v9 (Matt, Dec 1): the home film opens on the house with its lights on, not on trees and a street
# v10 (Matt, Dec 1): a second film, the business fly-through (gate, storefront, door, counter), follows the house in the same pinned stage
MC = json.load(open("/home/claude/work/site/film/manifest-c.json")); TC = MC["t"]; N2 = MC["N"]
def tfc(sec):   # clip second -> nearest frame of the business film
    k = bisect.bisect_left(TC, sec)
    if k <= 0: return 0
    if k >= N2: return N2 - 1
    return k if TC[k] - sec < sec - TC[k - 1] else k - 1
PX1, PAUSE, PX2, TAIL = 20, 120, 16, 1500          # scroll px per house frame, a breath on the last house frame, px per business frame, the closing screen
N1 = NFR - HOME_F0
ALEN = N1 * PX1 + PAUSE + N2 * PX2 + TAIL
FILM_END = round(N1 * PX1 / ALEN, 4)                          # the house film ends here (share of the act)
F2A = round((N1 * PX1 + PAUSE) / ALEN, 4); F2B = round((N1 * PX1 + PAUSE + N2 * PX2) / ALEN, 4)   # the business film runs from F2A to F2B
def gC(sec): return "%g" % round(F2A + (F2B - F2A) * tfc(sec) / (N2 - 1), 4)
def gH(sec, end=FILM_END): return "%g" % round(end * (tf(sec) - HOME_F0) / (NFR - 1 - HOME_F0), 3)
PINS = json.load(open("/home/claude/work/v8/pins.json"))   # tracked positions of the technology in the film (scripts/track9.py)
PIN_LAB = {"light": ("Holiday & permanent lighting", "pu"), "cam": ("Security cameras", "pu"), "door": ("Smart locks & access control", "pd"), "bell": ("Doorbell camera & intercom", "pu pl"), "lock": ("Smart lock & keypad", "pd"),
           "ap": ("Wi-Fi & networking", "pr"), "icam": ("Indoor camera", "pr"), "tv": ("Structured cabling| · no wires showing", "pd pl"), "hub": ("Smart home hub", "pq")}
PINS = {k: PINS[k] for k in PIN_LAB}   # the house driveway track is not used: there is no gate in the house film (the business film has a real one)
PINC_LAB = {"c_gatek": ("Gate keypad & intercom", "pq"), "c_gate": ("Driveway gates", "pu"), "c_led": ("Permanent lighting", "pu"),
            "c_cam": ("Security cameras", "pr"), "c_reader": ("Access control", "pr"), "c_menu": ("Digital menu boards", "pu"),
            "c_ap": ("Guest Wi-Fi & networking", "pr"), "c_icam": ("Indoor cameras", "pq"), "c_pos": ("Point of sale", "pq"), "c_pay": ("Payments & merchant services", "pd")}
_pc = json.load(open("/home/claude/work/v8/pins_c.json"))   # tracked on the business film (scripts/track10.py); f: 2 marks them
PINS.update({k: _pc[k] for k in PINC_LAB})
def pins_html(first, last, hi="", labs=None):
    out = ""
    for k, (lab, cls) in (labs or PIN_LAB).items():
        a_ = PINS[k]["a"]; b_ = a_ + len(PINS[k]["t"]) // 2 - 1
        if b_ < first + 2 or a_ > last - 2: continue
        short, _, more = lab.partition("|")   # the part after | is dropped on phones, where a long label cannot fit beside its dot
        out += f'<span class="tpin {cls}{" ph1" if k == hi else ""}" data-pin="{k}"><i></i><b>{e(short)}{("<span class=wide>" + e(more) + "</span>") if more else ""}</b></span>'
    return f'<div class="tpins" aria-hidden="true">{out}</div>'
PINS_JSON = '<script type="application/json" id="pinsdata">' + json.dumps(PINS, separators=(",", ":")) + '</script>'
A = "/assets/cine/" if MODE == "site" else "assets/cine/"
FILM = "/film/" if MODE == "site" else "film/"

def cpath(j):   # one frame of the business film as a still picture (poster, cards); written from the build frames the first time it is asked for
    fp = "/home/claude/work/site/film/c/f%03d.webp" % j
    if not os.path.exists(fp):
        import cv2
        os.makedirs(os.path.dirname(fp), exist_ok=True)
        cv2.imwrite(fp, cv2.imread("/home/claude/work/film/v10tmp/cframes/f%03d.jpg" % j), [cv2.IMWRITE_WEBP_QUALITY, 78])
    return FILM + "c/f%03d.webp" % j
def ACTC(first, last):   # the business film as a page's own film (Commercial)
    return f'data-d="{FILM}cd/" data-p="{FILM}cp/" data-pk="{PK}" data-per="4" data-film="2" data-first="{first}" data-last="{last}" style="--fl:{last - first + 1}"'
def ACT(first, last, end=1.0):  # film attributes for an act (desktop set film/d, phone set film/p, every PK-th frame)
    # v10: frames come 4 to a file (2 x 2 sheets) in film/hd and film/hp; single frames in film/d stay only where a page uses one as a still picture
    return f'data-d="{FILM}hd/" data-p="{FILM}hp/" data-pk="{PK}" data-per="4" data-first="{first}" data-last="{last}"' + (f' data-end="{end}"' if end != 1 else "") + f' style="--fl:{last - first + 1}"'

def L(page, frag=""):
    if MODE == "site": return ("/" if page == "index.html" else "/" + page) + frag
    if page in REBUILT or page.split("#")[0] in SKIN15: return page + frag
    return LIVE + "/" + page + frag

def ext(page):  # class for links that leave the rebuilt set
    return "" if (MODE == "site" or page in REBUILT or page.split("#")[0] in SKIN15) else ' class="ext"'

# ---------------------------------------------------------------- services (wording from the live Services page)
SVC = [
 # key, name, page, line, image
 ("security-cameras", "Security Cameras", "security-cameras.html", "IP camera systems with 4K options, night vision and phone viewing — new installs, plus service and repair of all cameras, Wi-Fi or hardwired.", fimg(58)),
 ("networking-wifi", "Networking & Wi-Fi", "wifi-networking.html", "Kill dead zones for good. Business-grade access points, proper routers and switches, and a network that just works.", fimg(104)),
 ("it-support", "IT Support & Repair", "it-support.html", "Slow PCs, printer headaches, email issues, malware cleanup — on site or remotely.", A + "img/ph-it.webp"),
 ("structured-cabling", "Structured Cabling", "structured-cabling.html", "Clean, labeled, tested Cat6/Cat6A and fiber runs for offices, warehouses, restaurants and homes.", fimg(22)),
 ("access-control", "Access Control & Intercoms", "access-control.html", "Keypads, fobs, mobile credentials and video intercoms. Know who came in, and when.", fimg(84)),
 ("smart-home", "Smart Home", "smart-home.html", "Lights, locks, thermostats, cameras and shades on one local, private smart home setup.", fimg(100)),
 ("lighting", "Holiday & Permanent Lighting", "lighting.html", "Permanent track under the fascia, run from your phone — or a seasonal install we put up and take down.", fimg(34)),
 ("pos", "POS & Merchant", "payments.html", "Restaurant and retail POS installs, payment terminals, kitchen printers and the network behind them.", cpath(214)),
 ("ip-phones", "Business Phones (VoIP)", "business-phones.html", "Auto-attendants, call routing, mobile apps and voicemail-to-email. Keep your existing number.", fimg(122)),
 ("menu-boards", "Digital Menu Boards", "piet-box.html", "Menu boards you update from your phone. Mounted, wired, and looking sharp.", A + "img/sw-pietbox.webp"),
 ("ghost-kitchen", "Ghost Kitchen Setup", "ghost-kitchen.html", "Order tablets, printers, network, cameras and phones for delivery-only kitchens.", cpath(182)),
 ("remote-support", "Remote Support", "remote-support.html", "Secure screen-share help in minutes. You stay in control the whole time.", fimg(150)),
 ("tech-support-247", "24/7 Tech Support", "tech-support.html", "Something down at 11 PM on a Saturday? Call or text. We're here 24/7.", fimg(4)),
 ("managed-services", "Managed Services Plans", "plans.html", "Optional plans with remote monitoring, monthly camera health checks and priority support.", A + "img/ph-nvr.webp"),
]
SVC_OPTS = [(k, n) for k, n, *_ in SVC] + [("other", "Something else")]

NAV = [("Services", "services.html"), ("Commercial", "commercial.html"), ("Software", "software.html"), ("Plans", "plans.html"), ("About", "about.html")]

def laptop(src, alt):
    return f'<div class="dev laptop"><div class="lid"><div class="scr"><img src="{src}" alt="{e(alt)}" loading="lazy"><span class="gl"></span></div></div><div class="base"><i></i></div></div>'
def phone(src, alt):
    return f'<div class="dev phone"><div class="scr"><img src="{src}" alt="{e(alt)}" loading="lazy"><span class="isl"></span><span class="gl"></span></div></div>'
def tv(src, alt):
    return f'<div class="dev tv"><span class="glow"></span><div class="frame"><div class="scr"><img src="{src}" alt="{e(alt)}" loading="lazy"><span class="gl"></span></div></div><div class="stand"></div></div>'

V3HEAD = json.load(open("/home/claude/work/v3head.json"))   # each live page's own canonical address and share picture (read from the live page set, Dec 1)
# v12.6: the page-to-page fade. Opt in right in the head (so a slow stylesheet cannot make the browser think the page did not opt in),
# and catch a skipped fade before it can show up as an error (slow connection, tab in the background).
VT_HEAD = ('<style>@view-transition{navigation:auto}@media (prefers-reduced-motion:reduce){@view-transition{navigation:none}}</style>'
           '<script>(function(){function q(e){var v=e.viewTransition;if(v)[v.ready,v.finished,v.updateCallbackDone].forEach(function(p){if(p&&p.catch)p.catch(function(){})})}'
           'addEventListener("pagereveal",q);addEventListener("pageswap",q);'
           'addEventListener("unhandledrejection",function(e){var r=e.reason;if(r&&/^Transition was (aborted|skipped)/.test(r.message||""))e.preventDefault()})})();</script>')
def head(title, desc, path):
    v3 = V3HEAD.get(path, {})
    canon = v3.get("canon") or (LIVE + ("/" if path == "index.html" else "/" + path))
    img = v3.get("img") or (LIVE + "/assets/og/og-home.jpg")
    alt = (v3.get("alt") or "Piets Technology Solutions. Call 631-871-5957.").replace("Security Camera Install on Long Island", "Security Camera Install & Repair on Long Island")
    # v10.1: the rebuilt pages had lost what the live pages carry for link previews, phones and feeds (share picture, large-card tags, PNG icons, manifest, RSS)
    live_only = "" if MODE != "site" else ('<link rel="icon" href="/assets/brand/favicon-64.png" type="image/png" sizes="64x64">\n<link rel="apple-touch-icon" href="/assets/brand/logo-mark.png">\n'
                                             '<link rel="manifest" href="/manifest.webmanifest">\n<link rel="alternate" type="application/rss+xml" title="Piets Technology Solutions Blog" href="https://pietstechsolutions.com/rss.xml">\n')
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{canon}">
<meta name="robots" content="index,follow">
<meta name="theme-color" content="#011F5D">
<meta property="og:type" content="website"><meta property="og:site_name" content="Piets Technology Solutions"><meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:url" content="{canon}">
<meta property="og:image" content="{img}"><meta property="og:image:alt" content="{e(alt)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:locale" content="en_US">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{e(title)}"><meta name="twitter:description" content="{e(desc)}"><meta name="twitter:image" content="{img}">
<link rel="icon" href="{A}img/logo-mark.svg" type="image/svg+xml">
{live_only}<link rel="preload" href="{A}fonts/bricolage-800.woff2" as="font" type="font/woff2" crossorigin>
{VT_HEAD}
<link rel="stylesheet" href="{A}site.css">
<script type="application/ld+json">{{"@context":"https://schema.org","@type":"LocalBusiness","name":"Piets Technology Solutions Inc","telephone":"+1-631-871-5957","email":"{EMAIL}","url":"{LIVE}/","areaServed":["Suffolk County","Nassau County","New York City","Hudson Valley","Capital Region"],"slogan":"Wi-Fi, Wires, Whatever — Piet Makes It Better"}}</script>
</head>
"""

AUD_CUR = {("res", "index.html"): ' aria-current="page"', ("com", "commercial.html"): ' aria-current="page"'}   # v12: the Residential / Commercial tabs under the main tabs
NAV_GROUPS = [("Security & smart home", ["security-cameras", "access-control", "lighting", "smart-home"]),
              ("Network & IT", ["networking-wifi", "structured-cabling", "it-support", "remote-support", "tech-support-247", "managed-services"]),
              ("For business", ["pos", "ip-phones", "menu-boards", "ghost-kitchen"])]
NAV_SOFT = [("Piets Apps", "An App Built for Your Trade.", "apps.html", "img/sw-marinavue.webp", "apps"), ("Piet Box", "Your TV, Working for You.", "piet-box.html", "img/sw-pietbox.webp", "pietbox"),
            ("Website Demo Builder", "See Your New Website First.", "websites.html", "img/sw-sitestudio.webp", "sitestudio"), ("Client Portal", "Your Job, in One Place.", "portal.html", "img/sw-portal.webp", "portal")]
NAV_SOFT_MORE = [("Field HQ CRM", "fieldhq.html"), ("Design Studio", "design-studio.html"), ("All Piets software", "software.html")]
NAV_PIC = {"security-cameras": "sc/bullet.webp", "access-control": "sc/lpr2.webp", "smart-home": "sc/phone.webp", "networking-wifi": "sc/ap.webp", "structured-cabling": "sc/cables.webp",
           "it-support": "sc/bench.webp", "remote-support": "sc/remote.webp", "ghost-kitchen": "sc/gk_line.webp", "lighting": "sc/lperm.webp",
           "pos": "sc/pos_reg.webp", "ip-phones": "sc/ph_desk.webp", "menu-boards": "sc/mb_pizza.webp", "tech-support-247": "sc/sup_night.webp", "managed-services": "sc/plan_noc.webp"}   # menu tiles: the clearest picture of each service (scene stills), so the small tiles do not all look alike
def navthumb(key, src, w=480, h=270):
    """v12.6 menu: one small picture per menu tile (cover-cropped), written next to the other cine assets."""
    from PIL import Image
    d = os.path.join(OUT, "assets", "cine", "nav"); os.makedirs(d, exist_ok=True)
    f = os.path.join(d, key + ".webp")
    if not os.path.exists(f):
        im = Image.open(os.path.join("/home/claude/work/site", src.lstrip("/"))).convert("RGB")
        r = max(w / im.width, h / im.height); im = im.resize((round(im.width * r), round(im.height * r)), Image.LANCZOS)
        x = (im.width - w) // 2; y = (im.height - h) // 2; im.crop((x, y, x + w, y + h)).save(f, "WEBP", quality=70, method=6)
    return A + "nav/" + key + ".webp"

def header(active):
    """v12.6 (Matt, Dec 4 10:55 PM: "make a interactive menu bar instead of that basic one"): drop-down panels with pictures. v12.7 (Matt, Dec 5 1:14 AM: "maybe where its up top right above the residential and commercial"): the menu is one visible bar at every screen size, sitting directly above the Residential / Commercial tabs; the round menu button and the phone sheet are gone."""
    S = {k: (n, p, line, (A + NAV_PIC[k]) if k in NAV_PIC else img) for k, n, p, line, img in SVC}
    cur = lambda p: ' aria-current="page"' if p == active else ""
    xc = lambda p, base: f'class="{base}{"" if (MODE == "site" or p in REBUILT) else " ext"}"'   # demo copy only: mark the links that leave the demo
    def trig(n, p, m): return f'<a href="{L(p)}"{cur(p)} data-m="{m}" aria-haspopup="true" aria-expanded="false" aria-controls="mm-{m}">{e(n)}<i class="car" aria-hidden="true"></i></a>'
    nav = "".join(trig(n, p, {"Services": "svc", "Software": "sw"}[n]) if n in ("Services", "Software") else f'<a href="{L(p)}"{cur(p)}>{e(n)}</a>' for n, p in NAV)
    cols = ""; n_i = 0
    for title, keys in NAV_GROUPS:
        items = ""
        for k in keys:
            n, p, line, img = S[k]; t = navthumb(k, img); n_i += 1
            items += f'<a {xc(p, "mi")} href="{L(p)}" style="--i:{n_i}" data-line="{e(line)}"><img data-src="{t}" alt="" width="46" height="46"><span>{e(n)}</span></a>'
        cols += f'<div class="mm-col"><h4>{e(title)}</h4>{items}</div>'
    k0 = NAV_GROUPS[0][1][0]; n0, p0, l0, i0 = S[k0]
    mega_svc = f"""<div class="mega" id="mm-svc" data-m="svc" role="group" aria-label="Services menu"><div class="mm-in">
    <div class="mm-cols">{cols}</div>
    <a class="mm-pv" href="{L(p0)}"><span class="mm-pic"><img data-src="{navthumb(k0, i0)}" alt="" width="480" height="270"></span><b>{e(n0)}</b><span class="mm-line">{e(l0)}</span><span class="go">See this service <span aria-hidden="true">→</span></span></a>
    <div class="mm-foot"><a href="{L('index.html')}">For homes <span aria-hidden="true">→</span></a><a href="{L('commercial.html')}">For businesses <span aria-hidden="true">→</span></a><a href="{L('services.html')}">All services <span aria-hidden="true">→</span></a><a class="mm-tel" href="{TEL}">24/7 · {PHONE}</a></div>
  </div></div>"""
    sw = "".join(f'<a {xc(p, "sw")} href="{L(p)}" style="--i:{i + 1}"><span class="mm-pic"><img data-src="{navthumb("sw-" + key, A + img)}" alt="" width="480" height="270"></span><b>{e(n)}</b><span class="mm-line">{e(line)}</span></a>' for i, (n, line, p, img, key) in enumerate(NAV_SOFT))
    swm = "".join(f'<a href="{L(p)}"{ext(p)}>{e(n)} <span aria-hidden="true">→</span></a>' for n, p in NAV_SOFT_MORE)
    mega_sw = f"""<div class="mega" id="mm-sw" data-m="sw" role="group" aria-label="Software menu"><div class="mm-in">
    <div class="mm-sw">{sw}</div>
    <div class="mm-foot">{swm}<span class="mm-note">Real Piets app screens.</span><a class="mm-tel" href="{TEL}">24/7 · {PHONE}</a></div>
  </div></div>"""
    dsvc = "".join(f'<a {xc(S[k][1], "dw-i")} href="{L(S[k][1])}"><img data-src="{navthumb(k, S[k][3])}" alt="" width="44" height="44"><span>{e(S[k][0])}</span></a>' for _, keys in NAV_GROUPS for k in keys)
    dsw = "".join(f'<a {xc(p, "dw-i")} href="{L(p)}"><img data-src="{navthumb("sw-" + key, A + img)}" alt="" width="44" height="44"><span>{e(n)}</span></a>' for n, line, p, img, key in NAV_SOFT)
    plain = "".join(f'<a class="big" href="{L(p)}"{cur(p)}>{e(n)}</a>' for n, p in [("Plans", "plans.html"), ("About", "about.html"), ("Contact", "contact.html")])
    return f"""<a class="skip" href="#main">Skip to content</a>
<header class="top{' jr' if active in ('index.html', 'commercial.html') else ''}">
  <a class="brand" href="{L('index.html')}" aria-label="Piets Technology Solutions, home"><img src="{A}img/logo-mark.svg" alt="" width="38" height="38"><span><b>PIETS</b><small>TECHNOLOGY SOLUTIONS</small></span></a>
  <div class="navwrap"><nav class="nav" aria-label="Main"><span class="nav-ind" aria-hidden="true"></span>{nav}</nav>
  <nav class="aud" aria-label="Homes or businesses"><a href="{L('index.html')}"{AUD_CUR.get(("res", active), "")}>Residential</a><a href="{L('commercial.html')}"{AUD_CUR.get(("com", active), "")}>Commercial</a></nav></div>
  <a class="tel" href="{TEL}"><span>24/7</span>{PHONE}</a>
  <a class="login21" href="/hub" aria-label="Client Login"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.6-3.6 4.6-5.4 8-5.4s6.4 1.8 8 5.4"/></svg><span><span class="w">Client </span>Login</span></a>
  <a class="btn pri sm" href="#quote">Get a quote</a>
  {mega_svc}
  {mega_sw}
</header>
<div class="mm-scrim" aria-hidden="true"></div>
"""

_ICO16 = {
 "call": '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>',
 "text": '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/><path d="M8 10h8M8 13h5"/></svg>',
 "mail": '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></svg>',
 "quote": '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h8l4 4v14H7z"/><path d="M15 3v4h4M10 12h6M10 16h6"/></svg>',
 "clock": '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
 "remote": '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/><path d="m10.5 7.6 4 2.4-4 2.4z"/></svg>',
 "chat": '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/></svg>',
 "pin": '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.6"/></svg>',
}
def reach16(quote_href="#quote", cls="", fourth="quote", hub=False):
    """v16.3 (Matt, Dec 5 8:00 PM: "Text/call/email could be better"): Call / Text / Email / Free quote as four clear tiles.
    The small lines are Matt's own, from his All Piets Links page and the footer.
    v18 (Matt, Dec 5 10:47 PM: "...along with all the info to contact me"): hub=True is the full set that closes every page -
    call, text, email, remote help, where Piets works, free quote. Every word is from Matt's own Contact page."""
    if hub:
        # the fourth tile opens the "Ask Piets" chat that is on every page of the live site (its own words: "Piets Assistant - Questions? We're here 24/7")
        t = [("call", TEL, "Call", PHONE, "Any hour, any day"), ("text", SMS, "Text", PHONE, "Send a photo of the problem"),
             ("mail", "mailto:" + EMAIL, "Email", EMAIL.replace("@", "@<wbr>"), "For quotes, plans and paperwork"),
             ("chat", "#assistant", "Ask Piets", "Piets Assistant", "Questions? We're here 24/7"),
             ("remote", L("remote-support.html"), "Remote Help", "Start a Remote Support Session", "We connect with your permission"),
             ("pin", L("locations/index.html"), "Service Areas", "Based in Suffolk County", "On site across Long Island, New York City, the Hudson Valley and the Capital Region"),
             ("clock", None, "Hours", "24/7", "Call or text any time"),
             ("quote", quote_href, "Free Quote", "Get a Free Quote", "Free demo, in person or video")]
    else:
        t = [("call", TEL, "Call", PHONE, "We answer 24/7"), ("text", SMS, "Text", PHONE, "Send a photo of the problem"),
             ("mail", "mailto:" + EMAIL, "Email", EMAIL.replace("@", "@<wbr>"), "Questions? We're here 24/7"),
             ("clock", None, "Hours", "24/7", "By phone or text") if fourth == "hours" else ("quote", quote_href, "Free Quote", "Get a Free Quote", "Free demo, in person or video")]
    def tile(k_, k, h, a_, b, c):
        d = f"rc16 rv d{k_ % 4 + 1}"; inner = f'<i class="ic16">{_ICO16[k]}</i><small>{e(a_)}</small><b>{b}</b><span>{e(c)}</span>'
        if h == "#assistant": return f'<button type="button" class="{d}" data-open-assistant aria-label="Open the Piets Assistant chat">{inner}</button>'
        return (f'<a class="{d}" href="{h}">' if h else f'<div class="{d}">') + inner + ("</a>" if h else "</div>")
    return f'<div class="reach16{(" " + cls) if cls else ""}">' + "".join(tile(k_, *x) for k_, x in enumerate(t)) + "</div>"

def footer():
    svc = "".join(f'<a href="{L(p)}"{ext(p)}>{e(n)}</a>' for k, n, p, *_ in SVC[:10])
    comp = [("About us", "about.html"), ("Commercial", "commercial.html"), ("Managed plans", "plans.html"), ("Piets software", "software.html"), ("The Piet Box", "piet-box.html"),
            ("Field HQ CRM", "fieldhq.html"), ("Design Studio (free)", "design-studio.html"), ("Website demo (free)", "websites.html"), ("Partners & resellers", "partners.html"), ("Blog", "blog/index.html"), ("Client login", "portal.html")]
    compl = "".join(f'<a href="{L(p)}"{ext(p)}>{e(n)}</a>' for n, p in comp)
    areas = [("Long Island", "locations/long-island.html"), ("Suffolk County", "locations/suffolk-county.html"), ("Nassau County", "locations/nassau-county.html"), ("New York City", "locations/nyc.html"), ("Hudson Valley", "locations/hudson-valley.html"), ("Johnstown & Capital Region", "locations/johnstown-capital-region.html")]
    areal = "".join(f'<a href="{L(p)}"{ext(p)}>{e(n)}</a>' for n, p in areas)
    vid = os.path.exists(os.path.join(os.path.dirname(__file__), "..", "site", "film", "finale.mp4"))
    media = (f'<video data-auto muted playsinline loop preload="none" poster="{FILM}finale-poster.webp" src="{FILM}finale.mp4" aria-hidden="true"></video>' if vid
             else f'<img src="{fpath(f128(5))}" alt="" loading="lazy" decoding="async">')
    roof = ("M0 196 H150 L150 150 L250 150 L250 112 L470 112 L600 30 L730 112 L950 112 L950 150 L1050 150 L1050 196 H1200"
            " M520 112 L600 64 L680 112")
    S_ = {k: (n, p) for k, n, p, *_ in SVC}
    fg = [(t, [S_[k] for k in keys]) for t, keys in NAV_GROUPS]
    fg[2][1].append(("Commercial overview", "commercial.html"))
    fg += [("Software", [("Piets Apps", "apps.html"), ("The Piet Box", "piet-box.html"), ("Website demo (free)", "websites.html"), ("Client login", "portal.html"), ("Field HQ CRM", "fieldhq.html"), ("Design Studio (free)", "design-studio.html")]),
           ("Company", [("About us", "about.html"), ("Partners & resellers", "partners.html"), ("Blog", "blog/index.html"), ("Contact", "contact.html"), ("All Piets links", "links.html")]),
           ("Service areas", areas)]
    fmap = "".join(f'<details class="fg16 rv d{gi % 3 + 1}" open><summary><h4>{e(t)}</h4><i aria-hidden="true"></i></summary><div class="fl16">' + "".join(f'<a href="{L(p)}"{ext(p)}>{e(n)}</a>' for n, p in items) + "</div></details>" for gi, (t, items) in enumerate(fg))
    # v18: Matt's own four lines from the top of his Contact page
    chips = "".join(f"<li>{e(c)}</li>" for c in ("24/7 tech support", "Free demos — in person or video call", "References available", "Licensed & insured"))
    return f"""<footer class="foot">
  <section class="fin{' has-vid' if vid else ''}" data-live aria-label="Talk to Piets">
    <div class="fin-media" aria-hidden="true">{media}</div>
    <svg class="roof" viewBox="0 0 1200 210" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="rg" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#45dcff"/><stop offset=".5" stop-color="#3d8bff"/><stop offset="1" stop-color="#8d72ff"/></linearGradient></defs>
      <path class="r0" d="{roof}"/><path class="r1" d="{roof}"/><path class="r2" d="{roof}"/>
    </svg>
    <div class="wrap fin-in">
      <p class="label rv"><span class="leds"></span>Right now on Long Island: <b data-nytime>day or night</b></p>
      <h2 class="fin-h words">Questions?<br><em>We're Here 24/7.</em></h2>
      <a class="fin-tel rv" href="{TEL}" aria-label="Call {PHONE}">{PHONE}</a>
      <ul class="fchips18 rv d1">{chips}</ul>
      {reach16(cls='fin-reach hub18', hub=True)}
    </div>
  </section>
  <div class="wrap fwrap16">
    <div class="fbrand16 rv"><a class="brand" href="{L('index.html')}" aria-label="Piets Technology Solutions, home"><img src="{A}img/logo-mark.svg" alt="" width="52" height="52"><span><b>PIETS</b><small>TECHNOLOGY SOLUTIONS</small></span></a><p>Wi-Fi, Wires, Whatever — Piet Makes It Better</p></div>
    <nav class="fmap16" aria-label="All pages">{fmap}</nav>
    <div class="fbar16 rv d1"><a href="{L('services.html')}">All services</a><a href="{L('software.html')}">All Piets software</a><a href="{L('locations/index.html')}"{ext('locations/index.html')}>All service areas</a><a class="totop" href="#" data-top>Back to top ↑</a></div>
    <div class="legal rv d2">
      <p>© 2026 Piets Technology Solutions Inc. All rights reserved. Licensed &amp; insured. Questions? We're here 24/7 · {PHONE}</p>
      <p>Some content on this site was drafted with AI assistance. Spot a mistake or have a suggestion? Tell us at {EMAIL} and we'll fix it. {'The pictures on this site are AI-generated examples, not real homes, businesses or people.' if REAL else 'The house and room in the film are a 3D illustration, not a real home; the TV and phone show real Piets app screens.' + (' The night drive-by at the bottom of the page is an AI-generated illustration, not a real home.' if vid else '')}</p>
      {'' if REAL else """<p>Film credits: night sky “Moonless Golf”, Poly Haven (CC0). Sofa “Sheen Wood Leather Sofa” and plants “Diffuse Transmission Plant” © 2024 Darmstadt Graphics Group GmbH, CC BY 4.0, via the Khronos glTF Sample Assets. Brick and hardwood textures from the three.js examples (MIT). Grass texture from OpenGameArt.org, listed by three.js as “Dark grass” by qubodup (CC BY 3.0).</p>"""}
    </div>
  </div>
  <a class="mark" href="{L('index.html')}" aria-label="Piets Technology Solutions, home"><span aria-hidden="true">PIETS</span></a>
</footer>
<nav class="mbar" aria-label="Quick contact"><a href="{TEL}">Call</a><a href="{SMS}">Text</a><a class="q" href="#quote">Get a quote</a></nav>
{PINS_JSON}
<script src="{A}lenis.min.js"></script>
<script src="{A}film.js"></script>
<script src="{A}site.js"></script>
<script src="{A}scene.js"></script>
</body>
</html>
"""

def quote(title="Get a Tailored Plan — and a Free Demo.", lede="Tell us about your project. You deal directly with the team doing the work, start to finish.", service=""):
    opts = '<option value="">Choose a service…</option>' + "".join(f'<option value="{k}"{" selected" if k == service else ""}>{e(n)}</option>' for k, n in SVC_OPTS)
    return f"""<section class="band qband" id="quote" data-live>
  <div class="qbg" aria-hidden="true"><img src="{fpath(f128(35))}" alt="" loading="lazy" decoding="async"></div>
  <div class="wrap quote">
    <div>
      <p class="label rv"><span class="leds"></span>Ready when you are</p>
      <h2 class="h2 words">{e(title)}</h2>
      <p class="lede rv">{e(lede)}</p>
      <p class="qcall18 rv d1">Call or text <a href="{TEL}">{PHONE}</a> any time. We’re here 24/7.</p>
    </div>
    <form class="form lead rv d1" novalidate>
      <h3>Request a quote</h3>
      <p class="note">Free on-site or video demo. No spam, no pressure. We don't share your info.</p>
      <div class="fgrid">
        <div class="field"><label for="q-name">Name *</label><input id="q-name" name="name" autocomplete="name" required></div>
        <div class="field"><label for="q-phone">Phone *</label><input id="q-phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" required></div>
        <div class="field"><label for="q-email">Email</label><input id="q-email" name="email" type="email" autocomplete="email"></div>
        <div class="field"><label for="q-town">Town / ZIP</label><input id="q-town" name="town" autocomplete="postal-code"></div>
        <div class="field full"><label for="q-svc">What do you need?</label><select id="q-svc" name="service">{opts}</select></div>
        <div class="field full"><label for="q-msg">Notes (optional)</label><textarea id="q-msg" name="message" rows="4"></textarea></div>
      </div>
      <div class="hp" aria-hidden="true"><label for="q-web">Leave this empty</label><input id="q-web" name="website" tabindex="-1" autocomplete="off"></div>
      <p class="consent">By sending this you agree we can call or text you about your project. Msg &amp; data rates may apply. Reply STOP to opt out.</p>
      <button class="btn pri" type="submit">Send my request <span class="arr">→</span></button>
      <p class="msg" role="status" aria-live="polite"></p>
    </form>
  </div>
</section>
"""

STEPS = [("Free Walkthrough or Video Demo", "We look at your space and your goals — in person or on a video call."),
         ("Tailored Design & Quote", "A plan built for your site: what goes where, and why. No one-size packages."),
         ("Clean, Labeled Install", "Neat runs, labeled cables and a documented system you can find your way around."),
         ("Training & 24/7 Support", "We show you how everything works. Questions later? Call or text any time.")]

def steps(title="From First Call to Fully Running.", items=STEPS):
    li = "".join(f"<li><h3>{e(a)}</h3><p>{e(b)}</p></li>" for a, b in items)
    return f"""<section class="band">
  <div class="wrap steps">
    <div class="sticky"><p class="label rv"><span class="leds"></span>How it works</p><h2 class="h2 words">{e(title)}</h2></div>
    <ol class="steplist"><span class="fill" aria-hidden="true"></span>{li}</ol>
  </div>
</section>
"""

def faq(items, title="Frequently Asked Questions"):
    def link_guides(a):
        return e(a)
    d = "".join(f'<details><summary>{e(q)}<i aria-hidden="true"></i></summary><div class="a">{link_guides(a)}</div></details>' for q, a in items)
    # v9: the questions sit beside a real picture and the phone number, so this part of the page is not a bare list
    return f"""<section class="band faqband">
  <div class="wrap faqg">
    <div class="faqside">
      <p class="label rv"><span class="leds"></span>FAQ</p>
      <h2 class="h2 words">{e(title)}</h2>
      <div class="faqdev rv">{phone(A + "img/ph-phone.webp", "Piets camera app on a phone")}</div>
      <p class="faqcall rv">Rather talk it through? <a href="{TEL}">Call or text {PHONE}</a>. We're here 24/7.</p>
    </div>
    <div class="faq rv">{d}</div>
  </div>
</section>
"""

def mini_act(first, last, crumbs, h1, lead, chips=(), cta=True, fx="", hi="", still=False, cfilm=None):
    chip = "".join(f"<li>{e(c)}</li>" for c in chips)
    btns = f'<div class="cta"><a class="btn pri" href="#quote">Get a free quote <span class="arr">→</span></a><a class="btn ghost" href="{TEL}">Call {PHONE}</a></div>' if cta else ""
    poster = fpath(first)
    if cfilm:   # v10: the Commercial page opens on the business film (its own frames and labels)
        c0, c1 = cfilm
        head = f'''<section class="act mini" {ACTC(c0, c1)} data-open="0.30,0.62" aria-label="{e(h1)}">'''
        pic = f'''<img class="poster" src="{cpath(c0)}" alt="AI-generated illustration of a storefront at dusk with roofline lighting and a security camera" fetchpriority="high">
    <canvas aria-hidden="true"></canvas>
    <div class="vig"></div>
    {pins_html(c0, c1, hi, PINC_LAB)}'''
        still = True
    elif still:   # v9: one still that drifts as you scroll, with its own labels (no longer used)
        head = f'<section class="act mini bizact" style="--fl:60" data-open="0.30,0.62" aria-label="{e(h1)}">'
        pic = (f'<div class="biz" data-a="0" data-b="1" data-pa="640" data-pb="1100"><img src="{A}img/biz-2.webp" alt="A camera view of a back parking lot at night with a fenced gate" fetchpriority="high">'
               f'<span class="osd"><i></i>Night-vision camera view</span></div>'
               f'<div class="tpins bz" aria-hidden="true"><span class="tpin pu pl" data-s="0" data-x="1097" data-y="376"><i></i><b>Gates &amp; access control</b></span></div>')
    else:
        head = f"""<section class="act mini" {ACT(first, last)} data-open="0.30,0.62"{' data-fx="' + fx + '"' if fx else ''} aria-label="{e(h1)}">"""
        pic = f"""<img class="poster" src="{poster}" alt="" fetchpriority="high">
    <canvas aria-hidden="true"></canvas>
    <div class="vig"></div>
    {pins_html(first, last, hi)}"""
    return f"""{head}
  <div class="ftrack" aria-hidden="true"></div>
  <div class="stage">
    {pic}
    <div class="open-c">
      <p class="crumbs">{crumbs}</p>
      <h1 class="page words now">{e(h1)}</h1>
      <p class="sub rv in">{e(lead)}</p>
      {btns}
      {('<ul class="ticks">' + chip + '</ul>') if chips else ''}
    </div>
    <p class="credit">{'AI-generated illustration, not a real business.' if still else 'AI-generated illustration, not a real home.' if REAL else '3D illustration, not a real home.'}</p>
    <div class="prog"><i></i></div>
  </div>
</section>
"""

def page(path, title, desc, active, body):
    return head(title, desc, path) + "<body>\n" + header(active) + '<main id="main">\n' + body + "</main>\n" + footer()

SMALL = set("a an and as at but by for from in into nor of on or over per the to vs via with".split())
def tc(text):
    out = []; prev = ""
    for i, w in enumerate(text.split(" ")):
        core = w.strip("\"'(“‘")
        first = i == 0 or prev.endswith((".", ":", "?", "!"))
        if not core or any(c.isupper() for c in core[1:]) or any(c.isdigit() for c in core[:1]): out.append(w)
        elif core.lower() in SMALL and not first: out.append(w)
        else:
            parts = core.split("-"); cap = "-".join(x[:1].upper() + x[1:] if x else x for x in parts)
            out.append(w.replace(core, cap))
        prev = w
    return " ".join(out)
def titlecase_html(s):
    def fix(m):
        inner = m.group(3)
        if "<" in inner: return m.group(0)
        return m.group(1) + html.escape(tc(html.unescape(inner)), quote=False) + m.group(4)
    return re.sub(r'(<(h1|h2|h3)\b[^>]*>)(.*?)(</\2>)', fix, s, flags=re.S)
def linkify(s):
    ds = L("design-studio.html"); x = ext("design-studio.html")
    s = s.replace("in the Design Studio.", f'in the <a href="{ds}"{x}>Design Studio</a>.')
    s = s.replace("Try the free Coverage Planner", f'Try the free <a href="{ds}"{x}>Coverage Planner</a>')
    # v10.1 proofread: the live pages link these words; the rebuilt pages had dropped the links
    def lk(page): return f'href="{L(page)}"{ext(page)}'
    for words, page in (("How many security cameras does a Long Island home need?", "blog/how-many-security-cameras-long-island-home.html"),
                        ("Do you need a permit for security cameras in Suffolk County?", "blog/permit-for-security-cameras-suffolk-county.html"),
                        ("Wi-Fi dead zones: why your router isn’t enough", "blog/wifi-dead-zones-why-your-router-isnt-enough.html")):
        s = s.replace("Our guide " + words, f'Our guide <a {lk(page)}>{words}</a>').replace("More in " + words, f'More in <a {lk(page)}>{words}</a>')
    s = s.replace("See restaurant Wi-Fi setup.", f'See <a {lk("blog/restaurant-wifi-setup-hudson-valley.html")}>restaurant Wi-Fi setup</a>.')
    s = s.replace("See commercial projects.", f'See <a {lk("commercial.html")}>commercial projects</a>.')
    s = s.replace("With remote support, you open", f'With <a {lk("remote-support.html")}>remote support</a>, you open')
    s = s.replace("cameras together with access control and the network", f'cameras together with <a {lk("access-control.html")}>access control</a> and the network')
    # the old brochure link went to a form the rebuilt home page no longer has: send it to the quote form on the same page
    s = s.replace("room by room. Get the Smart-Home Brochure.", 'room by room. <a href="#quote">Ask for the smart home brochure</a> with your quote request.')
    return s
def nbh(s):  # keep "Wi-Fi" on one line
    i = s.find("<body"); head_, body = s[:i], s[i:]
    parts = re.split(r'(<[^>]+>)', body)
    return head_ + "".join(p if p.startswith("<") else p.replace("Wi-Fi", "Wi\u2011Fi") for p in parts)
def write(path, s):
    s = s.replace(' loading="lazy">', ' loading="lazy" decoding="async">')   # v8: decode off the main thread
    s = s.replace("[[BRANDS]]", '<span class="brands">' + ", ".join(CAM_BRANDS) + '</span>')
    open(os.path.join(OUT, path), "w").write(nbh(linkify(titlecase_html(s))))

# ================================================================ HOME
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "v8parts.py")).read())
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "v11parts.py")).read())
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "v12parts.py")).read())   # v12: Residential and Commercial journeys

def also_line(home_only=False):   # v9: the services a camera cannot point at still get named inside the cinematic
    pages = {k: pg for k, n, pg, line, img in SVC}
    items = [("it-support", "IT support &amp; repair"), ("remote-support", "Remote support"), ("ip-phones", "Business phones"),
             ("ghost-kitchen", "Ghost kitchen setup"), ("tech-support-247", "24/7 tech support"), ("managed-services", "Managed plans")]
    if home_only: items = [x for x in items if x[0] not in ("ip-phones", "ghost-kitchen")]   # v12: the Residential film names only home services
    for k, _ in items: assert k in pages, k
    return '<p class="also"><span>Also</span>' + "".join(f'<a href="{L(pages[k])}"{ext(pages[k])}>{n}</a>' for k, n in items) + '</p>'

def home():
    cards = "".join(f"""<a class="svc" href="{L(p)}"><img src="{img}" alt="" loading="lazy"><span class="bar"></span><div class="t"><h3>{e(n)}</h3><p>{e(line)}</p><span class="go">See details →</span></div></a>""" for k, n, p, line, img in SVC)
    inds = [("Restaurants", "Our biggest segment. POS, kitchen printers, TV menu boards, cameras over the register and Wi-Fi that holds up during the rush.", ["POS", "Menu boards", "Cameras", "Guest Wi-Fi"]),
            ("Offices & Retail", "A clean network closet, Wi-Fi with no dead zones, VoIP phones, door access and cameras.", ["Networking", "VoIP", "Access", "IT support"]),
            ("Property Managers", "Video intercoms, fob access, common-area cameras and building Wi-Fi.", ["Intercoms", "Fobs", "Cameras"]),
            ("Builders & GCs", "Your low-voltage partner on new builds: structured cabling, pre-wire, network rough-in and finish.", ["Cabling", "Pre-wire", "Rough-in"]),
            ("Dental & Medical", "Secure, separated networks, door access for staff areas, phones and cameras.", ["Networks", "Doors", "Phones"]),
            ("Auto Shops", "Cameras over bays, lots and the counter, office Wi-Fi and phones that reach you in the shop.", ["Bay cameras", "Wi-Fi", "Phones"]),
            ("Stores & Bodegas", "Cameras over registers, doors and aisles, POS and card terminals, remote viewing from your phone.", ["Registers", "POS", "Remote view"]),
            ("Homes", "Whole-home Wi-Fi, cameras on your phone, and private smart home automation with no required cloud fees.", ["Wi-Fi", "Cameras", "Smart Home"])]
    rows = "".join(f'<div class="rowi rv"><h3>{e(a)}</h3><p>{e(b)}</p><div class="tags">{"".join(f"<span class=tag>{e(t)}</span>" for t in tags)}</div></div>' for a, b, tags in inds)
    soft = [
     ("big", "Piets Apps", "An App Built for Your Trade.", "MarinaVue, StableVue, PuppyVue and more — staff app, customer portal and cameras in one place, with your name on it.", "Open the Live App Demos", "apps.html", A + "img/sw-marinavue.webp"),
     ("big", "Piet Box", "Your TV, Working for You.", "One small box turns any TV into a menu board, an ad screen and a photo wall customers fill by QR.", "Build Your Screen Demo", "piet-box.html", A + "img/sw-pietbox.webp"),
     ("", "Field HQ CRM", "Quote It, Schedule It, Get Paid.", "The CRM Piets runs its own jobs on. Pipeline, quotes, photos, invoices and a client portal.", "Open the Live Console", "fieldhq.html", ""),
     ("", "Design Studio", "See It on Your Own House.", "Upload a photo and place the cameras yourself, or run the roofline in warm white and see what the street sees.", "Open the Design Studio", "design-studio.html", ""),
     ("", "Payments & POS", "Ring It Up, Keep the Margin.", "Merchant processing, a register built around your menu, and an honest read of what your statement is costing you.", "Open the Live Register", "payments.html", ""),
     ("wide", "Website Demo Builder", "See Your New Website First.", "Answer five questions, add your logo and photos, and watch a demo of your new site get built.", "Build My Free Demo", "websites.html", A + "img/sw-sitestudio.webp"),
     ("", "Ghost Kitchen", "Your Customer, Their Driver.", "Your own ordering page, every platform on one menu, delivery handled — and a desk that fights the chargebacks.", "Dispatch a Sample Order", "ghost-kitchen.html", ""),
     ("wide", "Client Portal", "Your Job, in One Place.", "Approve quotes, see visits and photos, pay invoices and message Piets from your phone.", "Take the Portal Tour", "portal.html", ""),
     ("", "Lighting", "Lights On All Year, One Install.", "Permanent track under the fascia that changes color from your phone for every holiday — or a seasonal install with takedown.", "See the Lighting", "lighting.html", ""),
    ]
    DEV = {"Piets Apps": '<div class="combo">' + laptop(A + "img/sw-marinavue.webp", "MarinaVue web app on a laptop") + phone(A + "img/ph-app-marinavue.webp", "MarinaVue staff app on a phone") + '</div>',
           "Piet Box": '<div class="combo">' + tv(A + "img/ph-tv-pietbox.webp", "Piet Box welcome screen on a TV") + phone(A + "img/ph-app-pietbox.webp", "Piet Box app on a phone") + '</div>',
           "Website Demo Builder": laptop(A + "img/sw-sitestudio.webp", "Site Studio website demo builder on a laptop"),
           "Client Portal": laptop(A + "img/sw-portal.webp", "Piets client portal on a laptop")}
    tiles = ""
    for i, (cls, k, h, p, go, pg, img) in enumerate(soft):
        scr = DEV.get(k, "")
        tiles += f'<a class="tile {cls} rv{" d1" if i % 3 == 1 else (" d2" if i % 3 == 2 else "")}" href="{L(pg)}"><p class="k">{e(k)}</p><h3>{e(h)}</h3><p>{e(p)}</p><span class="go">{e(go)}</span>{scr}</a>'
    areas = [("Long Island", "Suffolk & Nassau County", "locations/long-island.html"), ("New York City", "All five boroughs", "locations/nyc.html"),
             ("Hudson Valley", "Westchester, Putnam, Dutchess & Orange", "locations/hudson-valley.html"), ("Johnstown & Capital Region", "Johnstown, Gloversville, Amsterdam, Albany & Saratoga", "locations/johnstown-capital-region.html")]
    arh = "".join(f'<a class="area rv{" d" + str(i) if i else ""}" href="{L(p)}"><h3>{e(a)}</h3><p>{e(b)}</p><span class="go">See {e(a.split(" & ")[0] if "Capital" in a else a)} →</span></a>' for i, (a, b, p) in enumerate(areas))
    hf = [(f["q"], f["a"]) for s in C["index.html"]["sections"] for f in s["faq"]]
    hf = [x for x in hf if not x[0].startswith("What is the Piet Box")][:8]
    body = f"""
<section class="act home" id="film" data-d="{FILM}hd/" data-p="{FILM}hp/" data-pk="{PK}" data-per="4" data-first="{HOME_F0}" data-last="{NFR - 1}" data-end="{FILM_END}" data-seam="{round(F2A + 0.004, 4)}" style="--fl:{N1};--alen:{ALEN};--e1:{FILM_END};--f2a:{F2A};--f2b:{F2B}" aria-label="A short film in two parts: a Long Island house at dusk, from the lawn to the living room, then a business, from its driveway gate to the register, with labels on the technology Piets installs">
  <div class="ftrack" aria-hidden="true"></div>
  <div class="ftrack f2" aria-hidden="true" data-d="{FILM}cd/" data-p="{FILM}cp/" data-pk="{PK}" data-per="4" data-first="0" data-last="{N2 - 1}" data-a="{F2A}" data-b="{F2B}"></div>
  <div class="stage">
    <img class="poster" src="{fpath(HOME_F0)}" alt="AI-generated illustration of a two-story house at dusk with roofline lights and a security camera" fetchpriority="high">
    <canvas aria-hidden="true"></canvas>
    <img class="poster p2" data-src="{cpath(0)}" alt="" aria-hidden="true">
    <canvas class="c2" aria-hidden="true"></canvas>
    <div class="seam"></div>
    <div class="vig"></div>
    {pins_html(HOME_F0, NFR - 1)}
    {pins_html(0, N2 - 1, labs=PINC_LAB)}

    <div class="open-c">
      <p class="where"><span class="leds glow"></span>Homes &amp; businesses<span class="wide"> · Long Island</span> · 24/7</p>
      <h1 class="hero words now">Security, Networks &amp; Building Tech. <em>One Partner for New York.</em></h1>
      <p class="sub rv in">Cameras, lighting, gates, access control, Wi-Fi, cabling, phones, POS and smart home, for homes and businesses. Designed, installed and supported by one local team.</p>
      <div class="cta"><a class="btn pri" href="#quote">Book a Free Demo <span class="arr">→</span></a><a class="btn ghost" href="{TEL}">Call {PHONE}</a></div>
      <ul class="ticks"><li>Licensed &amp; insured</li><li>Free demos</li><li>No required cloud fees</li></ul>
      <div class="hdeck" aria-label="Some of what we do">
        <a class="hd hd-tv" href="{L('piet-box.html')}"{ext('piet-box.html')}>{tv(A + "img/ph-tv-pietbox.webp", "Digital menu board on a TV")}<span class="hl">Menu boards on any TV</span></a>
        <a class="hd hd-lap" href="{L('it-support.html')}"{ext('it-support.html')}>{laptop(A + "img/ph-it.webp", "IT support dashboard showing every device running")}<span class="hl">IT support, on site or remote</span></a>
        <a class="hd hd-ph" href="{L('security-cameras.html')}"{ext('security-cameras.html')}>{phone(A + "img/ph-phone.webp", "Security cameras app on a phone")}<span class="hl">Cameras live on your phone</span></a>
      </div>
    </div>
    <div class="cue" aria-hidden="true">Scroll<i></i></div>

    <div class="cap" data-a="{gH(6.4)}" data-b="{gH(8.4)}" data-x="-1"><div class="card"><p class="label"><span class="leds"></span>Lighting</p><h2>Lights on the roofline, run from your phone.</h2><p>Permanent track under the fascia that changes color for every holiday, or a seasonal install with takedown. Homes and storefronts.</p><a class="more" href="{L('lighting.html')}"{ext('lighting.html')}>Holiday &amp; permanent lighting <span class="arr">→</span></a></div></div>
    <div class="cap r mob-low" data-a="{gH(9.4)}" data-b="{gH(11.8)}" data-x="1"><div class="card"><p class="label"><span class="leds"></span>Security cameras</p><h2>Cameras that work, day and night.</h2><p>New systems with 4K options and night vision, plus service and repair of all cameras, Wi-Fi or hardwired. No required cloud fees.</p><a class="more" href="{L('security-cameras.html')}"{ext('security-cameras.html')}>Security cameras <span class="arr">→</span></a></div></div>
    <div class="cap c" data-a="{gH(12.9)}" data-b="{gH(14.3)}" data-x="0"><p class="big-line">Come in.</p></div>
    <div class="cap r sky mob-low" data-a="{gH(14.5)}" data-am="{gH(15.3)}" data-b="{gH(15.9)}" data-x="1"><div class="card"><p class="label"><span class="leds"></span>Doors, gates &amp; access</p><h2>Know who's at the door, and let them in.</h2><p>Doorbell cameras, smart locks, keypads, driveway gates and intercoms, planned with your cameras.</p><a class="more" href="{L('access-control.html')}"{ext('access-control.html')}>Access control <span class="arr">→</span></a></div></div>
    <div class="cap mob-low" data-a="{gH(16.4)}" data-b="{gH(18.0)}" data-x="-1"><div class="card"><p class="label"><span class="leds"></span>Networking &amp; Wi-Fi</p><h2>Whole-home Wi-Fi. Dead zones gone.</h2><p>Business-grade access points, routers and switches on clean, labeled cable runs.</p><a class="more" href="{L('wifi-networking.html')}"{ext('wifi-networking.html')}>Networking &amp; Wi-Fi <span class="arr">→</span></a></div></div>
    <div class="cap r mob-low" data-a="{gH(18.2)}" data-b="{gH(20.0)}" data-x="1"><div class="card"><p class="label"><span class="leds"></span>Smart home</p><h2>One app for the whole house.</h2><p>Lights, locks, shades, thermostats and cameras together, running at home with no required monthly fee.</p><a class="more" href="{L('smart-home.html')}"{ext('smart-home.html')}>Smart home <span class="arr">→</span></a></div></div>
    <div class="cap sky mob-low" data-a="{gC(0.25)}" data-am="{gC(1.5)}" data-b="{gC(3.4)}" data-x="-1"><div class="card"><p class="label"><span class="leds"></span>At work</p><h2>The same team, at your business.</h2><p>Driveway gates, cameras, access control, Wi-Fi, registers and menu boards<span class="wide">, for restaurants, stores, offices and franchises</span>.</p><a class="more" href="{L('commercial.html')}"{ext('commercial.html')}>Commercial <span class="arr">→</span></a></div></div>
    <div class="cap low mob-low" data-a="{gC(4.9)}" data-b="{gC(9.0)}" data-x="-1"><div class="card"><p class="label"><span class="leds"></span>On the building</p><h2>Cameras, lighting and access, planned together.</h2><p>Night-vision cameras, permanent lighting on the roofline and a reader at the door, with every entry on record.</p></div></div>
    <div class="cap low mob-low" data-a="{gC(14.9)}" data-b="{gC(17.5)}" data-x="-1"><div class="card"><p class="label"><span class="leds"></span>Inside</p><h2>Registers, menu boards and Wi-Fi that hold up through the rush.</h2><p>Point of sale and payments, digital menu boards, guest Wi-Fi and cameras over the counter.</p></div></div>
    <div class="cap c low" data-a="{round(F2B + 0.004, 4)}" data-b="1.2" data-x="0"><div class="endcap"><h2>Home or Business: One Partner for Every Wire and Signal.</h2><p>Questions? We're here 24/7.</p>{also_line()}<div class="cta"><a class="btn pri" href="#quote">Get a quote <span class="arr">→</span></a><a class="btn ghost" href="{TEL}">Call {PHONE}</a></div></div></div>
    <a class="skipf" href="#tour">Skip the film <span aria-hidden="true">↓</span></a>

    <p class="credit">AI-generated illustration, not a real home or business.</p>
    <span class="load" aria-hidden="true"></span>
    <div class="prog"><i></i></div>
  </div>
</section>

<div class="after">
{tour_intro()}
{lights_block()}
{scene(("turret2", "ptz2"), "Permanent lighting", "Lit All Year, <em>Home or Business.</em>", over=LIGHT_CAP)}
{cams_story()}
{scene(("bullet", "turret", "ptz", "lpr"), "Every kind of camera", "Bullet, Turret, PTZ and LPR. <em>Each One Has a Job.</em>")}
{door_block()}
{inside_story()}
{scene(("phone",), "On your phone", "The Real App, <em>in Your Hand.</em>")}
{net_block()}
{scene(("rack", "cables", "ap"), "Behind the walls", "The Part Nobody Sees, <em>Done Right.</em>")}
{svc_grid()}

<section class="still" aria-label="Piets in numbers">
  <img src="{fimg(24)}" alt="" data-par loading="lazy">
  <div class="wrap" style="width:100%;padding-bottom:clamp(40px,6vw,80px)">
    <h2 class="h2 words" style="margin-bottom:34px">Wi-Fi, Wires, Whatever — Piet Makes It Better.</h2>
    <div class="stats">
      <div class="stat rv"><b>24/7</b><span>Support by phone &amp; text</span></div>
      <div class="stat rv d1"><b data-count="14">14</b><span>Services under one roof</span></div>
      <div class="stat rv d2"><b data-count="4">4</b><span>On-site service regions</span></div>
      <div class="stat rv d3"><b data-count="0">0</b><span>Required cloud fees</span></div>
    </div>
  </div>
</section>

<section class="band" id="software">
  <div class="wrap">
    <div class="head"><div><p class="label rv"><span class="leds"></span>New from Piets · free demos</p><h2 class="h2 words">Nine Ways We Take Tech Off Your Plate.</h2></div><p class="lede rv">Try every one of them. Each demo is free and takes about a minute — no form, no sign-up.</p></div>
    <div class="bento">{tiles}</div>
  </div>
</section>

{steps()}

{scene(("kitchen", "office"), "At work", "Kitchen Tickets <em>and Office Printers.</em>")}

{duo()}
<section class="band tight">
  <div class="wrap">
    <div class="head"><div><p class="label rv"><span class="leds"></span>Built for how you work</p><h2 class="h2 words">Pick Your Industry.</h2></div><p class="lede rv">Bigger building? Multiple sites? Cameras, access, cabling, Wi-Fi and phones planned together. <a href="{L('commercial.html')}" style="color:#fff;text-decoration:underline;text-underline-offset:3px">Explore commercial →</a></p></div>
    <div class="rows">{rows}</div>
  </div>
</section>

<section class="band">
  <div class="wrap">
    <div class="head"><div><p class="label rv"><span class="leds"></span>Service area</p><h2 class="h2 words">Based in Suffolk County. Serving New York.</h2></div><p class="lede rv">On-site across Long Island, NYC, the Hudson Valley and the Johnstown / Capital Region. Remote support anywhere.</p></div>
    <div class="areas">{arh}</div>
    <p class="fine rv">Larger commercial projects anywhere in the US on request. Grown by word of mouth — <a href="#quote">ask us for references</a> from jobs like yours.</p>
  </div>
</section>

{faq(hf)}
{quote()}
</div>
"""
    write("index.html", page("index.html", "Security Cameras, IT & Wi-Fi Support | Piets Tech Solutions", "Cameras, Wi-Fi, cabling, access control, phones, POS and smart home on Long Island and across New York, from one local team. Here 24/7: 631-871-5957.", "index.html", body))

# ================================================================ service pages (identical structure on the live site)
HERO = {  # first,last frame for the scrubbed hero, portrait focus keys
 "security-cameras.html": (40, 72, "0,.35;1,.25"), "wifi-networking.html": (96, 124, ""), "it-support.html": (128, 159, ""),
 "structured-cabling.html": (0, 34, ""), "access-control.html": (70, 95, ""), "smart-home.html": (100, 136, ""),
 "lighting.html": (12, 48, ""), "remote-support.html": (132, 159, ""), "commercial.html": (0, 30, ""), "about.html": (0, 44, ""),
 "plans.html": (136, 159, ""), "services.html": (0, 60, ""), "contact.html": (76, 95, ""),
}
SHOT = {"security-cameras.html": (A + "img/ph-nvr.webp", "Piets NVR screen with four camera views"), "wifi-networking.html": (A + "img/ph-it.webp", "Piets IT dashboard showing Wi-Fi and network status"),
        "it-support.html": (A + "img/ph-it.webp", "Piets IT dashboard showing computers, printers and backups"), "access-control.html": (A + "img/ph-frontdoor.webp", "Front door camera view"),
        "smart-home.html": (A + "img/ph-phone.webp", "Piets cameras app on a phone"), "structured-cabling.html": (A + "img/ph-nvr.webp", "Piets NVR screen with four camera views")}
KEY = {"security-cameras.html": "security-cameras", "wifi-networking.html": "networking-wifi", "it-support.html": "it-support", "structured-cabling.html": "structured-cabling",
       "access-control.html": "access-control", "smart-home.html": "smart-home", "lighting.html": "lighting", "remote-support.html": "remote-support", "plans.html": "managed-services"}
SKIP_H2 = re.compile(r"^(Get |Service Areas|Plan your|Find the right plan|Send us a message|Ready to talk|Related services)", re.I)
FOOTLINE = re.compile(r"^Piets Technology Solutions Inc · ")

HERO_T = {  # photoreal clip: seconds shown by each page's hero
 "security-cameras.html": (8.6, 12.8), "wifi-networking.html": (15.0, 20.2), "it-support.html": (16.0, 20.2), "structured-cabling.html": (3.0, 8.5),
 "access-control.html": (11.8, 15.6), "smart-home.html": (13.6, 19.4), "lighting.html": (4.2, 9.6), "remote-support.html": (16.6, 20.2),
 "commercial.html": (0, 5.0), "about.html": (0, 6.5), "plans.html": (17.0, 20.2), "services.html": (0, 9.0), "contact.html": (11.0, 15.4)}
def hero(fn):
    first, last, fx = HERO[fn]
    if REAL:
        a, b = HERO_T[fn]; return tf(a), tf(b), ""
    return nf(first), nf(last), fx

def crumbs(name):
    return f'<a href="{L("index.html")}">Home</a> / <a href="{L("services.html")}">Services</a> / <span>{e(name)}</span>'

def related(fn):
    p = C[fn]
    for s in p["sections"]:
        if s["h2"].startswith("Related"):
            out = ""
            for it in s["items"]:
                name = it["h3"]; match = [x for x in SVC if x[1].split(" (")[0].split(" &")[0].lower() in name.lower() or name.lower().split(" &")[0] in x[1].lower()]
                pg = match[0][2] if match else "services.html"
                out += f'<a class="gcard rv" href="{L(pg)}"{ext(pg)}><h3>{e(name)}</h3><p>{e(" ".join(it["p"]))}</p><span class="go">See details →</span></a>'
            return f'<section class="band tight"><div class="wrap"><p class="label rv"><span class="leds"></span>Related services</p><div class="cards">{out}</div></div></section>'
    return ""

def service_page(fn):
    p = C[fn]; first, last, fx = hero(fn)
    name = p["h1"].replace(" on Long Island", "")
    body = mini_act(first, last, crumbs(name.split(":")[0]), p["h1"], p["lead"], p["trust"], fx=fx, hi={"security-cameras.html": "cam", "wifi-networking.html": "ap", "smart-home.html": "hub", "access-control.html": "lock", "structured-cabling.html": "tv"}.get(fn, ""))
    body += '<div class="after">' + sc_top(fn)
    body += {"security-cameras.html": lambda: brands_band("cams") + cams_story(True), "wifi-networking.html": lambda: net_block(True),
             "smart-home.html": lambda: inside_story(True) + brands_band("smart") + door_block(True), "access-control.html": lambda: door_block(True)}.get(fn, lambda: "")()   # v8 explainers
    for s in p["sections"]:
        if SKIP_H2.match(s["h2"]): continue
        if s["faq"]:
            body += faq([(f["q"], f["a"]) for f in s["faq"]], s["h2"]); continue
        if s["h2"].startswith("From first call"):
            body += steps(s["h2"].rstrip(".") + ".", [(it["h3"], " ".join(it["p"])) for it in s["items"]]); continue
        inc = "".join(f"<li>{e(x)}</li>" for x in s["lis"])
        shot = ""
        if s["h2"].startswith("What") and fn in SHOT:
            im, alt = SHOT[fn]
            d = phone(im, alt) if "ph-phone" in im else (laptop(im, alt) if "ph-it" in im else tv(im, alt))
            shot = f'<figure class="shotdev rv{" ph" if "ph-phone" in im else ""}">{d}<figcaption>Real Piets screen</figcaption></figure>'
        cards = "".join(f'<div class="gcard rv"><h3>{e(it["h3"])}</h3>{"".join(f"<p>{e(x)}</p>" for x in it["p"])}</div>' for it in s["items"])
        body += f"""<section class="band"><div class="wrap split">
  <div class="sticky"><p class="label rv"><span class="leds"></span>{e(name.split(":")[0])}</p><h2 class="h2 words">{e(s["h2"])}</h2>{"".join(f'<p class="lede rv">{e(x)}</p>' for x in s["intro"] if not FOOTLINE.match(x))}{shot}</div>
  <div>{('<ul class="inc rv">' + inc + '</ul>') if inc else ''}{('<div class="cards">' + cards + '</div>') if cards else ''}</div>
</div></section>"""
    body += sc_mid(fn) + related(fn)
    qt = [x["h2"] for x in p["sections"] if x["h2"].startswith("Get ")]
    qt = (qt[0].rstrip(".") + ".") if qt else "Get a Free Quote."
    qt = qt[0] + qt[1:].replace(" free ", " Free ").replace(" quote", " Quote")
    body += duo()
    body += quote(title=qt, lede="Tell us what you need and we'll follow up with a straight answer and a free demo, in person or on a video call. References available.", service=KEY.get(fn, ""))
    body += "</div>"
    write(fn, page(fn, p["title"], p["desc"] or p["lead"], "services.html", body))

# ================================================================ generic pages (lighting, remote support, commercial, about, plans)
def generic_page(fn, active, name, h1=None, lead=None, extra_top=""):
    p = C[fn]; first, last, fx = hero(fn)
    cr = f'<a href="{L("index.html")}">Home</a> / <span>{e(name)}</span>'
    if active == "services.html": cr = crumbs(name)
    body = mini_act(first, last, cr, h1 or p["h1"], lead or p["lead"], p["trust"], fx=fx, hi={"lighting.html": "light"}.get(fn, ""), cfilm=((44, 112) if fn == "commercial.html" else None))
    body += '<div class="after">' + extra_top + sc_top(fn)
    for s in p["sections"]:
        if SKIP_H2.match(s["h2"]): continue
        if s["faq"]:
            body += faq([(f["q"], f["a"]) for f in s["faq"]], s["h2"]); continue
        intro = [x for x in s["intro"] if not FOOTLINE.match(x)]
        lis = "".join(f"<li>{e(x)}</li>" for x in s["lis"])
        cards = ""
        for it in s["items"]:
            if it["h3"].startswith("You're in"): continue
            hl = " hl" if any(x == "Most Popular" for x in it["p"]) else ""
            ul = ("<ul>" + "".join(f"<li>{e(x)}</li>" for x in it.get("lis", [])) + "</ul>") if it.get("lis") else ""
            cards += f'<div class="gcard rv{hl}"><h3>{e(it["h3"])}</h3>{"".join(f"<p>{e(x)}</p>" for x in it["p"])}{ul}</div>'
        if s["h2"].startswith("Try the colors"):
            cards += f'<a class="gcard rv hl" href="{L("design-studio.html")}"{ext("design-studio.html")}><h3>Open the Design Studio</h3><p>Upload a photo of your house and try warm white or color on your own roofline.</p><span class="go">Open it →</span></a>'
        if not (intro or lis or cards): continue
        wide = len(s["items"]) >= 5
        if wide:
            body += f"""<section class="band"><div class="wrap"><div class="head"><div><p class="label rv"><span class="leds"></span>{e(name)}</p><h2 class="h2 words">{e(s["h2"])}</h2></div>{"".join(f'<p class="lede rv">{e(x)}</p>' for x in intro[:1])}</div>
  <div class="cards">{cards}</div></div></section>"""
        else:
            body += f"""<section class="band"><div class="wrap split">
  <div class="sticky"><p class="label rv"><span class="leds"></span>{e(name)}</p><h2 class="h2 words">{e(s["h2"])}</h2></div>
  <div>{('<div class="prose rv">' + "".join(f"<p>{e(x)}</p>" for x in intro) + '</div>') if intro else ''}{('<ul class="inc rv">' + lis + '</ul>') if lis else ''}{('<div class="cards">' + cards + '</div>') if cards else ''}</div>
</div></section>"""
    if fn == "remote-support.html":
        body += f'<section class="band tight"><div class="wrap"><div class="cards"><a class="gcard rv hl" href="https://rustdesk.com/" target="_blank" rel="noopener"><h3>Get Remote Support</h3><p>Download the free remote support app (this opens its download page), open it, then call or text {PHONE} and read us your ID.</p><span class="go">Download the app ↗</span></a></div></div></section>'
    body += sc_mid(fn) + duo()
    body += quote(service=KEY.get(fn, ""))
    body += "</div>"
    write(fn, page(fn, p["title"], p["desc"] or p["lead"], active, body))

def services_hub():
    p = C["services.html"]; first, last, fx = hero("services.html")
    body = mini_act(first, last, f'<a href="{L("index.html")}">Home</a> / <span>Services</span>', "Everything low-voltage, from one local team.", "Every service comes with a free demo, references and a solution tailored to your space.", ["24/7 tech support", "Free demos — in person or video call", "Licensed & insured"])
    secs = {s["h2"]: s for s in p["sections"]}
    order = [("Security Camera Systems", 0), ("Networking & Wi-Fi Upgrades", 1), ("IT Support & Computer/Printer Repair", 2), ("Structured Cabling", 3), ("Access Control & Intercoms", 4), ("Smart Home Automation", 5),
             ("Holiday & Permanent Lighting", 6), ("Point of Sale & Merchant Solutions", 7), ("Business Phone Systems (VoIP)", 8), ("Digital Menu Boards", 9), ("Ghost Kitchen Setup", 10), ("Remote Support", 11), ("24/7 Tech Support", 12), ("Managed Services Plans", 13)]
    cards = ""
    for h2, i in order:
        s = secs[h2]; k, n, pg, line, img = SVC[i]
        tags = "".join(f'<li class="tag">{e(x)}</li>' for x in s["lis"][:4])
        cards += f'<a class="hubc rv" href="{L(pg)}"{ext(pg)}><div class="ph"><img src="{img}" alt="" loading="lazy"></div><div class="tx"><h3>{e(h2)}</h3><p>{e(" ".join(s["intro"]))}</p><ul>{tags}</ul><span class="go">See details →</span></div></a>'
    body += '<div class="after">' + sc_top("services.html") + f'<section class="band"><div class="wrap"><div class="head"><div><p class="label rv"><span class="leds"></span>All services</p><h2 class="h2 words">Fourteen Services, One Point of Contact.</h2></div><p class="lede rv">Pick one to see what is included, how we work and the questions people ask. Or skip ahead and get a quote.</p></div><div class="hub">{cards}</div></div></section>'
    body += steps() + duo() + quote() + "</div>"
    write("services.html", page("services.html", p["title"] if "Piets Tech Solutions" in p["title"] else p["title"] + " | Piets Tech Solutions", p["desc"] or "Everything low-voltage, from one local team.", "services.html", body))

def contact_page():
    p = C["contact.html"]; first, last, fx = hero("contact.html")
    body = mini_act(first, last, f'<a href="{L("index.html")}">Home</a> / <span>Contact</span>', "Talk to Piets.", "Tell us what you need and we'll follow up with a straight answer and a free demo — in person or on a video call. References available.", ["Questions? We're here 24/7"], cta=False)
    body += '<div class="after">' + sc_top("contact.html") + quote(title="Send Us a Message.", lede="Call, text, email or use the form. You deal directly with the team doing the work, start to finish.") + "</div>"
    write("contact.html", page("contact.html", p["title"], p["desc"] or p["lead"], "contact.html", body))

journey("res")   # v12 (Matt, Dec 4): Residential journey on the home page; the old two-film home() is kept above for reference
for fn in ["security-cameras.html", "wifi-networking.html", "it-support.html", "structured-cabling.html", "access-control.html", "smart-home.html"]:
    service_page(fn)
generic_page("lighting.html", "services.html", "Lighting", extra_top=lights_block(True))
generic_page("remote-support.html", "services.html", "Remote Support")
journey("com")   # v12: Commercial journey (was generic_page with a short business film)
generic_page("about.html", "about.html", "About")
generic_page("plans.html", "plans.html", "Managed Plans")
services_hub()
contact_page()
print("built", len(REBUILT), "pages in", MODE, "mode")
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "v13parts.py")).read())
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "v14parts.py")).read())   # v14 (V14=1 only): the home trip with the gear working, giant words and live overlays on every tab, one colour   # v13 (V13=1 only): the 3D home; without V13 nothing changes
