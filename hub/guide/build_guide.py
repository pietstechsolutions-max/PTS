# The one-page sign-in guide (job 9). Screens are taken from the practice hub at phone size (390 wide), cropped, then laid out here.
# Logo: piets_logo-lockup.png from Google Drive. Output: Piets_Client_Hub_Sign_In_Guide_<date>.pdf (sent to Matt, not kept in the repo).
import base64, html, subprocess
from pathlib import Path
NAVY, NAVY2, CYAN, BLUE, PURPLE = "#011F5D", "#1B0B55", "#02D7F5", "#016FD6", "#7A3DFF"
FONT_DIR = "/mnt/skills/examples/canvas-design/canvas-fonts"
AI_LINE = "Much of this was prepared with AI. Matt does his best to keep it perfect. Spot a mistake or have a question? Tell Matt (631-871-5957) so he can fix it."
def font(name, file, w):
    p = Path(FONT_DIR) / file
    return f"@font-face{{font-family:'{name}';src:url(data:font/ttf;base64,{base64.b64encode(p.read_bytes()).decode()});font-weight:{w}}}" if p.exists() else ""
def img(p): q = Path(p); return f"data:image/{q.suffix[1:]};base64,{base64.b64encode(q.read_bytes()).decode()}"
steps = [("s1c.png", "Sign in", "Go to <b>pietstechsolutions.com/hub</b>. Type your mobile number or email and your password. Tap <b>Sign In</b>."),
         ("s2c.png", "Pick where the code goes", "First time on this phone or computer? Pick <b>Text</b>, <b>Call</b> or <b>Email</b>."),
         ("s3c.png", "Type the 6-digit code", "Tick <b>Remember This Device</b> on your own phone or computer. Next time it skips the code."),
         ("s4c.png", "You are in", "Your cameras, website, bills and support, all in one place. Tap a tab at the bottom to move around.")]
cards = "".join(f"<div class='card'><div class='cap'><span>{i}</span><div><b>{html.escape(t)}</b><p>{d}</p></div></div><img src='{img(f)}'></div>" for i, (f, t, d) in enumerate(steps, 1))
css = font("Brico", "BricolageGrotesque-Bold.ttf", 700) + font("JBM", "JetBrainsMono-Regular.ttf", 400) + f"""
@page{{size:Letter;margin:0}}*{{box-sizing:border-box}}body{{margin:0;font-family:Inter,sans-serif;color:#0c1530}}
.page{{width:8.5in;height:11in;padding:.42in .5in .75in;position:relative;overflow:hidden}}
header{{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid {CYAN};padding-bottom:8px}}
.logo{{height:54px}}.kick{{font:400 10.5px JBM,monospace;letter-spacing:.18em;color:{BLUE};text-align:right}}
h1{{font:700 30px/1.1 Brico,Inter;color:{NAVY};margin:.16in 0 .04in;text-align:center}}
.sub{{text-align:center;font:500 15px Inter;color:#33415f;margin:0 0 .14in}}.sub b{{color:{BLUE}}}
.grid{{display:grid;grid-template-columns:1fr 1fr;gap:.16in .22in}}
.card{{border:2px solid #e3e9f5;border-radius:16px;padding:10px;background:#f7f9fd}}
.cap{{display:flex;gap:10px;align-items:flex-start;margin-bottom:8px;min-height:.62in}}
.cap span{{flex:0 0 30px;height:30px;border-radius:50%;background:{NAVY};color:{CYAN};font:700 16px/30px Inter;text-align:center}}
.cap b{{font:700 15.5px Inter;color:{NAVY}}}.cap p{{margin:2px 0 0;font:500 12.5px/1.35 Inter;color:#33415f}}
.card img{{width:2.45in;height:auto;border-radius:10px;display:block;margin:0 auto}}
.boxes{{display:grid;grid-template-columns:1fr 1fr;gap:.18in;margin-top:.16in}}
.tip,.warn{{padding:11px 14px;border-radius:14px;font:500 12.5px/1.4 Inter}}.tip .t,.warn .t{{display:block;font:700 13.5px Inter;margin-bottom:3px}}
.tip{{background:#e6fbff;border-left:6px solid {CYAN}}}.warn{{background:#f3ecff;border-left:6px solid {PURPLE}}}
.stuck{{margin-top:.14in;text-align:center;font:700 17px Inter;color:{NAVY}}}.stuck span{{color:{BLUE}}}
footer{{position:absolute;left:.5in;right:.5in;bottom:.3in;font:400 10.5px Inter;color:#55607a;border-top:1px solid #dfe5f0;padding-top:6px;text-align:center}}.ai{{font-size:8.5px;opacity:.8;margin-top:3px}}"""
doc = f"""<html><head><meta charset='utf-8'><style>{css}</style></head><body><section class='page'>
<header><img class='logo' src='{img("logo-clean.png")}'><div class='kick'>CLIENT HUB<br>SIGN-IN GUIDE</div></header>
<h1>Sign In To Your Piets Client Hub</h1><p class='sub'>About one minute. Works the same on a phone and a computer: <b>pietstechsolutions.com/hub</b></p>
<div class='grid'>{cards}</div>
<div class='boxes'><div class='tip'><strong class='t'>First time, or forgot your password?</strong>Tap <b>First Time or Forgot Password</b> under the Sign In button. We send a code, then you pick a new password. 8 characters or more.</div>
<div class='warn'><strong class='t'>Keep it safe</strong>Piets will never call or text to ask for your password or your code. Do not tick Remember This Device on a shared computer.</div></div>
<p class='stuck'>Stuck? Call or text <span>631-871-5957</span>. We are here 24/7.</p>
<footer><b>Piets Technology Solutions Inc</b> &middot; 631-871-5957 &middot; pietstechsolutions.com<div class='ai'>{AI_LINE}</div></footer></section></body></html>"""
out = Path("Piets_Client_Hub_Sign_In_Guide_2026-12-07.pdf").resolve(); src = out.with_suffix(".html"); src.write_text(doc)
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=['--no-sandbox']); pg = b.new_page(); pg.goto(src.as_uri()); pg.wait_for_timeout(400)
    pg.pdf(path=str(out), format="Letter", print_background=True); b.close()
subprocess.run(["pdftoppm", "-png", "-r", "70", str(out), str(out.with_suffix("")) + "_preview"], check=True)
print(out, subprocess.run(["pdfinfo", str(out)], capture_output=True, text=True).stdout.split("Pages:")[1].split()[0], "page(s)")
