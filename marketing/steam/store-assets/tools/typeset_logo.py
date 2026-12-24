"""Typeset a logo candidate in the shipped logo's style (chunky yellow, orange lip, navy outline, white sticker edge, cyan splashes).
Concept lettering for the NAME OPTIONS only: set locally in Lilita One (OFL) with the splashes cut from brand/alt-pool-patrol.png,
not generated. usage: python3 typeset_logo.py "POOL:0.6" "PATROL:1" -o out.png   (line:width as a fraction of the lettering width)"""
import argparse, math, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
FONT = "/tmp/pipt/lilita.woff"
HERE = __file__.rsplit("/", 1)[0]
ALT = HERE + "/../../brand/alt-pool-patrol.png"
YEL_T, YEL_B, LIP, NAVY, WHITE = (255, 226, 50), (253, 190, 8), (196, 98, 6), (6, 38, 110), (255, 255, 255)

def line_mask(text, target_w, arch, font=FONT):
    size = 400
    f = ImageFont.truetype(font, size)
    bb = f.getbbox(text)
    size = int(size * target_w / (bb[2] - bb[0]))
    f = ImageFont.truetype(font, size)
    bb = f.getbbox(text)
    w, h = bb[2] - bb[0], bb[3] - bb[1]
    pad = 40
    m = Image.new("L", (w + pad * 2, h + pad * 2 + int(arch)), 0)
    ImageDraw.Draw(m).text((pad - bb[0], pad - bb[1] + int(arch)), text, font=f, fill=255)
    # arch the line: columns lifted by a half sine
    a = np.array(m); out = np.zeros_like(a)
    W = a.shape[1]
    for x in range(W):
        t = (x - pad) / max(1, w)
        dy = int(round(-arch * math.sin(math.pi * min(1, max(0, t)))))
        col = a[:, x]
        out[:, x] = np.roll(col, dy) if dy else col
    return Image.fromarray(out)

def grow(m, r):
    # round dilation by r px
    k = r * 2 + 1
    big = m.filter(ImageFilter.MaxFilter(k if k % 2 else k + 1)) if r < 8 else None
    if big is None:
        big = m
        step = 7
        done = 0
        while done < r:
            s = min(step, r - done)
            big = big.filter(ImageFilter.MaxFilter(s * 2 + 1)); done += s
    return big.filter(ImageFilter.GaussianBlur(1.2)).point(lambda v: 255 if v > 110 else 0)

def splashes():
    from scipy import ndimage as ndi
    im = Image.open(ALT).convert("RGBA"); a = np.array(im).astype(int)
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    cy = (b > r + 70) & (b > 150) & (al > 200) & (g > 110)
    lab, n = ndi.label(ndi.binary_closing(cy, iterations=2))
    W = im.width; sides = {"L": np.zeros(cy.shape, bool), "R": np.zeros(cy.shape, bool)}
    for i in range(1, n + 1):
        comp = lab == i
        if comp.sum() < 250: continue
        cx = np.nonzero(comp)[1].mean()
        if cx < W * 0.3: sides["L"] |= comp
        elif cx > W * 0.62: sides["R"] |= comp
    navy = (r < 60) & (g < 90) & (b < 170) & (al > 200)
    out = []
    for k in "LR":
        m = ndi.binary_dilation(sides[k], iterations=7) & (al > 128) & ~ndi.binary_dilation(navy, iterations=1)
        sp = im.copy(); sp.putalpha(Image.fromarray((m * 255).astype(np.uint8)))
        out.append(sp.crop(sp.getbbox()))
    rr = out[1]; rr = rr.crop((0, 0, rr.width, int(rr.height * 0.6)))
    return out[0], rr

def build(lines, out, W=2048, extra=None):
    text_w = int(W * 0.74)
    masks = []
    for i, (t, fr) in enumerate(lines):
        masks.append(line_mask(t, int(text_w * fr), arch=text_w * 0.025 * (1 if i else 0.6)))
    gap = -int(masks[0].height * 0.20)
    H = sum(m.height for m in masks) + gap * (len(masks) - 1)
    canvas_w = max(m.width for m in masks)
    Mk = Image.new("L", (canvas_w, H), 0)
    y = 0
    for i, m in enumerate(masks):
        # the lines lean a touch, as the logo's do
        m = m.rotate(2.5 if i == 0 else -2.0, resample=Image.BICUBIC, expand=True)
        x = (canvas_w - m.width) // 2 + (int(canvas_w * 0.03) * (-1 if i % 2 else 1))
        Mk.paste(m, (x, y), m) if False else Mk.paste(ImageChops.lighter(Mk.crop((x, y, x + m.width, y + m.height)), m), (x, y))
        y += masks[i].height + gap
    pad = int(W * 0.2)
    Cn = Image.new("L", (canvas_w + pad * 2, H + pad * 2), 0); Cn.paste(Mk, (pad, pad))
    r = int(W * 0.0125)
    lipm = ImageChops.lighter(Cn, ImageChops.offset(Cn, 0, int(r * 0.7)))
    navy = grow(lipm, r)
    white = grow(navy, int(r * 0.55))
    lw, rw = splashes()
    sc = text_w / 1400
    lw = lw.resize((int(lw.width * sc * 1.9), int(lw.height * sc * 1.9)), Image.LANCZOS)
    rw = rw.resize((int(rw.width * sc * 1.9), int(rw.height * sc * 1.9)), Image.LANCZOS)
    img = Image.new("RGBA", Cn.size, (0, 0, 0, 0))
    bbox = white.getbbox()
    cx0, cy0, cx1, cy1 = bbox
    img.alpha_composite(lw, (cx0 - int(lw.width * 0.55), cy0 + (cy1 - cy0) // 2 - lw.height // 3))
    img.alpha_composite(rw, (cx1 - int(rw.width * 0.45), cy0 - int(rw.height * 0.05)))
    def solid(mask, col): 
        l = Image.new("RGBA", Cn.size, col + (255,)); l.putalpha(mask); return l
    img.alpha_composite(solid(white, WHITE)); img.alpha_composite(solid(navy, NAVY))
    # yellow: vertical gradient inside the letters, orange lip below
    ys = np.linspace(0, 1, Cn.height)[:, None, None]
    grad = (np.array(YEL_T)[None, None, :] * (1 - ys) + np.array(YEL_B)[None, None, :] * ys)
    grad = np.broadcast_to(grad, (Cn.height, Cn.width, 3)).astype(np.uint8)
    yel = Image.fromarray(grad, "RGB").convert("RGBA"); yel.putalpha(Cn)
    img.alpha_composite(solid(lipm, LIP)); img.alpha_composite(yel)
    # a soft highlight on the top edge of the letters
    hl = ImageChops.subtract(Cn, ImageChops.offset(Cn, 0, int(r * 0.45)))
    h = Image.new("RGBA", Cn.size, (255, 250, 190, 255)); h.putalpha(hl.filter(ImageFilter.GaussianBlur(1.5)).point(lambda v: int(v * 0.8)))
    img.alpha_composite(h)
    if extra: extra(img, bbox)
    img = img.crop(img.getbbox())
    img = img.resize((W, round(img.height * W / img.width)), Image.LANCZOS)
    img.save(out, optimize=True)
    return img

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("lines", nargs="+"); ap.add_argument("-o", required=True)
    a = ap.parse_args()
    build([(l.split(":")[0], float(l.split(":")[1])) for l in a.lines], a.o)
