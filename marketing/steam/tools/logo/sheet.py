"""Contact sheet: both logo versions at Steam's capsule sizes on key art, on Steam's dark ground, on white, (and in the game's menu if a
menu screenshot is given), next to the old logo.   /usr/bin/python3 sheet.py out.jpg [menu.png]"""
import os, sys
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__))
ST = os.path.normpath(os.path.join(HERE, "..", ".."))
BR, OLD = ST + "/brand", os.environ.get("OLD_LOGO", "/tmp/claude-0/-home-user-poolpanic/f9da28c2-d63a-53dc-bbde-2b0f72760653/scratchpad/logo/old.webp")
A = Image.open(BR + "/logo-master.png"); B = Image.open(BR + "/logo-no-running-b.png")
ART = Image.open(ST + "/posters/harbour-chaos-hero.jpg").convert("RGB")
SIZES = [(920, 430), (462, 174), (184, 69), (120, 45)]
GROUNDS = {"key art": None, "Steam dark": (27, 40, 56), "white": (255, 255, 255)}

def frame(size, ground):
    w, h = size
    if ground is None:
        s = max(w / ART.width, h / ART.height); a = ART.resize((int(ART.width * s) + 1, int(ART.height * s) + 1), Image.LANCZOS)
        return a.crop(((a.width - w) // 2, (a.height - h) // 2, (a.width - w) // 2 + w, (a.height - h) // 2 + h)).convert("RGBA")
    return Image.new("RGBA", size, ground + (255,))

def put(fr, logo, fill=0.80):
    w, h = fr.size
    s = min(w * fill / logo.width, h * 0.86 / logo.height)
    lg = logo.resize((max(1, round(logo.width * s)), max(1, round(logo.height * s))), Image.LANCZOS)
    fr.alpha_composite(lg, ((w - lg.width) // 2, (h - lg.height) // 2)); return fr

font = ImageFont.load_default(size=16)
cols = [("A  sign as the O", A), ("B  sign as the dot", B)]
W = 2 * 940 + 60; rows = []
for g, col in GROUNDS.items():
    for name, lg in cols:
        pass
sheet_h = 60
blocks = []
for g, col in GROUNDS.items():
    blk = Image.new("RGB", (W, 40 + 430 + 20 + 174 + 20 + 69 + 20 + 45 + 20), (12, 14, 18))
    d = ImageDraw.Draw(blk); d.text((10, 8), f"on {g}", fill=(255, 255, 255), font=font)
    for ci, (name, lg) in enumerate(cols):
        x0 = 20 + ci * 960; y = 40
        d.text((x0, y - 18), name, fill=(180, 190, 210), font=font)
        for sz in SIZES:
            fr = put(frame(sz, col), lg)
            blk.paste(fr.convert("RGB"), (x0, y)); y += sz[1] + 20
    blocks.append(blk)
if len(sys.argv) > 2 and os.path.exists(sys.argv[2]):
    m = Image.open(sys.argv[2]).convert("RGB"); m.thumbnail((W, 760)); blocks.append(m)
H = sum(b.height for b in blocks)
out = Image.new("RGB", (W, H)); y = 0
for b in blocks: out.paste(b, (0, y)); y += b.height
out.save(sys.argv[1], quality=90); print(out.size)
