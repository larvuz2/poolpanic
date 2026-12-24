"""Builds the name options: brand/names/*.png (2048 wide, transparent) and the comparison sheet.
usage: python3 name_options.py"""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import typeset_logo as T
HERE = os.path.dirname(os.path.abspath(__file__))
B = HERE + "/../../brand/"
N = B + "names/"
os.makedirs(N, exist_ok=True)

def no_running(img, bbox):
    # a red prohibition sign with a running figure, where the top-right splash would be
    cx0, cy0, cx1, cy1 = bbox
    d = int((cx1 - cx0) * 0.24)
    ox, oy = cx1 - int(d * 0.62), cy0 - int(d * 0.30)
    sc = 3
    s = Image.new("RGBA", (d * sc, d * sc), (0, 0, 0, 0)); g = ImageDraw.Draw(s); D = d * sc
    g.ellipse((0, 0, D - 1, D - 1), fill=(255, 255, 255, 255))
    g.ellipse((D * .04, D * .04, D * .96, D * .96), fill=(236, 40, 40, 255))
    g.ellipse((D * .16, D * .16, D * .84, D * .84), fill=(255, 255, 255, 255))
    k = (20, 20, 40, 255); w = int(D * .075)
    P = lambda x, y: (D * x, D * y)
    g.ellipse((D * .50, D * .24, D * .62, D * .36), fill=k)               # head
    g.line([P(.46, .40), P(.40, .58)], fill=k, width=w)                      # body, leaning
    g.line([P(.46, .42), P(.60, .50), P(.66, .44)], fill=k, width=w)         # arm
    g.line([P(.46, .44), P(.34, .50), P(.30, .42)], fill=k, width=w)         # arm back
    g.line([P(.40, .58), P(.54, .64), P(.60, .78)], fill=k, width=w)         # leg
    g.line([P(.40, .58), P(.30, .68), P(.20, .72)], fill=k, width=w)         # leg back
    g.line([P(.20, .20), P(.80, .80)], fill=(236, 40, 40, 255), width=int(D * .09))
    s = s.resize((d, d), Image.LANCZOS)
    # navy edge like the letters
    sh = Image.new("RGBA", (d + 40, d + 40), (0, 0, 0, 0)); m = Image.new("L", sh.size, 0)
    m.paste(s.getchannel("A"), (20, 20)); m = m.filter(ImageFilter.MaxFilter(15))
    ring = Image.new("RGBA", sh.size, T.NAVY + (255,)); ring.putalpha(m)
    img.alpha_composite(ring, (ox - 20, oy - 20)); img.alpha_composite(s, (ox, oy))

if __name__ == "__main__":
    T.build([("SPLASH", 1), ("SHIFT", .78)], N + "splash-shift.png")
    T.build([("NO", .46), ("RUNNING!", 1)], N + "no-running.png", extra=no_running)
    T.build([("LIFEGUARD", 1), ("ON DUTY", .62)], N + "lifeguard-on-duty.png")
    for a, b in (("alt-pool-patrol", "pool-patrol"), ("alt-coach-waters", "coach-waters")):
        im = Image.open(B + a + ".png").convert("RGBA"); im = im.crop(im.getbbox())
        im.resize((2048, round(im.height * 2048 / im.width)), Image.LANCZOS).save(N + b + ".png")
    Image.open(B + "logo-2048.png").save(N + "pool-panic.png") if os.path.exists(B + "logo-2048.png") else None
