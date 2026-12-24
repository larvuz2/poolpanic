"""The name options sheet: every candidate on the clean Panic Face art as header and small capsule, then at Steam's small sizes.
usage: python3 name_sheet.py OUT.jpg"""
import sys, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__))
ART = Image.open(HERE + "/../../caps/art/c1-panic.jpg").convert("RGBA")
N = HERE + "/../../brand/names/"
OPTS = [("A", "POOL PATROL", "pool-patrol.png"), ("B", "COACH WATERS", "coach-waters.png"), ("C", "NO RUNNING!", "no-running.png"),
        ("D", "SPLASH SHIFT", "splash-shift.png"), ("E", "LIFEGUARD ON DUTY", "lifeguard-on-duty.png"), ("F", "POOL PANIC (now)", None)]
def logo(f):
    if f: return Image.open(N + f).convert("RGBA")
    l = Image.open(HERE + "/../../brand/logo.webp").convert("RGBA"); return l.crop(l.getbbox())
def fit(lg, bw, bh):
    s = min(bw / lg.width, bh / lg.height); return lg.resize((round(lg.width * s), round(lg.height * s)), Image.LANCZOS)
def shadow(lg):
    pad = 16; can = Image.new("RGBA", (lg.width + 2 * pad, lg.height + 2 * pad), (0, 0, 0, 0))
    sh = Image.new("RGBA", lg.size, (6, 30, 42, 0)); sh.putalpha(lg.getchannel("A").point(lambda a: int(a * .55)))
    can.alpha_composite(sh, (pad, pad + 4)); can = can.filter(ImageFilter.GaussianBlur(5)); can.alpha_composite(lg, (pad, pad)); return can
def band(ratio, cy, zoom=1.0):
    W = ART.width / zoom; H = W / ratio; y0 = min(max(0, ART.height * cy - H / 2), ART.height - H)
    return ART.crop((round((ART.width - W) / 2), round(y0), round((ART.width + W) / 2), round(y0 + H)))
def header(lg):
    h = band(920 / 430, .42).resize((920, 430), Image.LANCZOS); l = shadow(fit(lg, 330, 190)); h.alpha_composite(l, (20, 14)); return h
def small(lg):
    s = band(462 / 174, .45).resize((462, 174), Image.LANCZOS); s.alpha_composite(Image.new("RGBA", s.size, (9, 43, 56, 150)))
    l = fit(lg, 430, 160); s.alpha_composite(l, ((462 - l.width) // 2, (174 - l.height) // 2)); return s
if __name__ == "__main__":
    out = sys.argv[1]; STEAM = (27, 40, 56)
    f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 34)
    f2 = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 16)
    RH = 340; sheet = Image.new("RGB", (1920, 70 + RH * len(OPTS)), (16, 22, 30)); d = ImageDraw.Draw(sheet)
    d.text((24, 18), "Name options on the Panic Face art: header 920x430, small capsule 462x174, and Steam's 184x69 / 120x45 (lettering typeset locally for C, D, E; A, B generated earlier)", font=f2, fill=(200, 210, 220))
    for i, (k, name, fn) in enumerate(OPTS):
        y = 60 + i * RH; lg = logo(fn)
        d.text((20, y + 6), k, font=f, fill=(253, 209, 6)); d.text((20, y + 56), name.replace(" (now)", "\n(now)").replace("LIFEGUARD ON DUTY","LIFEGUARD\nON DUTY"), font=f2, fill=(230, 235, 240))
        h = header(lg).convert("RGB").resize((690, 322), Image.LANCZOS); sheet.paste(h, (170, y))
        s = small(lg).convert("RGB"); sheet.paste(s, (880, y))
        sheet.paste(s.resize((231, 87), Image.LANCZOS), (880, y + 184))
        pnl = Image.new("RGB", (480, 330), STEAM); sheet.paste(pnl, (1380, y)); 
        sheet.paste(s.resize((184, 69), Image.LANCZOS), (1400, y + 20)); sheet.paste(s.resize((120, 45), Image.LANCZOS), (1620, y + 20))
        sheet.paste(s.resize((184, 69), Image.LANCZOS).resize((368, 138), Image.NEAREST), (1400, y + 110))
        d.text((1400, y + 270), "left: 184x69 and 120x45 as shown by Steam;\nbelow: 184x69 enlarged x2", font=f2, fill=(150, 165, 180))
    sheet.save(out, quality=88)
