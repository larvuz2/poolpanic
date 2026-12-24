"""Makes the Grand Gala Arena's two fal pictures name-free: the GRAND GALA poster (its ribbon said the game's name and SEASON FINALE) and
the red carpet's photograph (its step-and-repeat backdrop carried small gold logos that said the game's name). The words are painted
out (the picture round them filled in by diffusion, so the backdrop's light and the bokeh stay) and the new words painted in, in the
picture's own gold: SEASON FINALE on the poster's ribbon, SEASON / FINALE on each logo, the logos the coach, the duck or the
presenter stand in front of left behind them.

Why a script and not a new generation: the pictures are made once on fal (painted.py reads them from $ARENA_GEN) and a regeneration
would change the people in them; this keeps them and changes the words only. Run it on the picture files before painted.py (it is
idempotent: a picture already name-free comes out the same):

    python3 tools/venues/arena/namefree.py <poster.png> <red_carpet.png>
    python3 tools/venues/arena/namefree.py --atlas dist/assets/arena-club/atlas_signs.webp   (the packed atlas, in place)

Places are given in the pixels of the 2048 atlas the pictures were packed into (REF_*), and mapped onto any picture of the same shape.
"""

import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import scipy.ndimage as ndi

import os

FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
# (the poster's deco capitals are tall and narrow: the repository's Barlow Condensed is the nearest of the faces it has)
DECO = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "godot", "tools", "blender", "fonts", "BarlowCondensed-ExtraBold.ttf")
# the pictures' places in the packed atlas (x0, y0, x1, y1), and the boxes in it (atlas pixels): [x0, y0, x1, y1, haze, draw]
REF_POSTER = (4, 4, 416, 552)
POSTER_PLATE = (46, 497, 373, 527)
REF_CARPET = (424, 4, 1076, 496)
LOGOS = [  # the gold POOL / PANIC blocks of the backdrop
    (433, 25, 474, 48, True),
    (614, 22, 656, 46, False),
    (783, 17, 825, 42, False),
    (975, 16, 1021, 41, False),
    (525, 84, 567, 109, False),
    (977, 153, 1021, 179, False),
    (960, 282, 1003, 306, False),
    (893, 214, 929, 240, False),
    (519, 219, 541, 242, False),
    (913, 338, 934, 359, False, False),  # (behind the presenter's dress: painted out, no letters)
]


def mapper(rect, ref, size=None):
    rx0, ry0, rx1, ry1 = ref
    x0, y0, x1, y1 = rect
    sx, sy = (x1 - x0) / (rx1 - rx0), (y1 - y0) / (ry1 - ry0)
    return lambda ax, ay: (x0 + (ax - rx0) * sx, y0 + (ay - ry0) * sy)


def diffuse(arr, mask):
    """Fills the masked pixels from the unmasked ones round them (normalised blurring, growing inwards)."""
    out = arr.copy()
    valid = (~mask).astype(float)
    for _ in range(60):
        if valid.all():
            break
        num = np.stack([ndi.uniform_filter(out[..., c] * valid, 3) for c in range(3)], -1)
        den = ndi.uniform_filter(valid, 3)
        fill = (den > 0.05) & (valid == 0)
        out[fill] = num[fill] / den[fill][:, None]
        valid[fill] = 1
    for _ in range(3):  # a little smoothing under the new letters, so no outline is left
        sm = np.stack([ndi.uniform_filter(out[..., c], 3) for c in range(3)], -1)
        out[mask] = sm[mask]
    return out


def gold_mask(a, lo=28, hi=125, luma=70):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    y = 0.3 * r + 0.59 * g + 0.11 * b
    return (r - b > lo) & (r - b < hi) & (y > luma)


def text_layer(size, lines, box, colour, grad=None, spacing=0.06, ss=4, face=None, cap=0.73):
    """The lines centred in box on a transparent layer of `size`, drawn at 4x and brought down."""
    w, h = size
    layer = Image.new("L", (w * ss, h * ss), 0)
    d = ImageDraw.Draw(layer)
    x0, y0, x1, y1 = [v * ss for v in box]
    n = len(lines)
    gap = (y1 - y0) * (0.12 if n > 1 else 0)
    lh = ((y1 - y0) - gap * (n - 1)) / n
    face = face or FONT
    fs = int(lh / cap)  # (the face's cap height, as a part of its em)
    # the size every line fits at: as tall as the lines allow, no wider than the box
    for _ in range(40):
        font = ImageFont.truetype(face, fs)
        wide = max(sum(font.getlength(c) for c in ln) + spacing * fs * (len(ln) - 1) for ln in lines)
        if wide <= (x1 - x0) or fs < 8:
            break
        fs = int(fs * 0.95)
    cap = font.getbbox("H")
    for k, line in enumerate(lines):
        tot = sum(font.getlength(c) for c in line) + spacing * fs * (len(line) - 1)
        x = (x0 + x1) / 2 - tot / 2
        top = y0 + k * (lh + gap) + (lh - (cap[3] - cap[1])) / 2
        for c in line:
            d.text((x, top - cap[1]), c, font=font, fill=255)
            x += font.getlength(c) + spacing * fs
    layer = layer.resize((w, h), Image.LANCZOS)
    return layer


def repaint_logos(img, rect):
    a = np.array(img.convert("RGB")).astype(float)
    m = mapper(rect, REF_CARPET)
    # the gold of the logos, taken from the logos themselves
    allgold = []
    for ax0, ay0, ax1, ay1, haze, *_ in LOGOS:
        (x0, y0), (x1, y1) = m(ax0, ay0), m(ax1, ay1)
        sub = a[int(y0) : int(y1), int(x0) : int(x1)]
        gm = gold_mask(sub)
        if gm.sum() > 20:
            allgold.append(np.median(sub[gm], axis=0))
    colour = tuple(int(v) for v in np.median(np.array(allgold), axis=0)) if allgold else (196, 156, 104)
    scale = (rect[2] - rect[0]) / (REF_CARPET[2] - REF_CARPET[0])
    out = a.copy()
    for ax0, ay0, ax1, ay1, haze, *rest in LOGOS:
        (x0, y0), (x1, y1) = m(ax0, ay0), m(ax1, ay1)
        x0, y0, x1, y1 = int(x0), int(y0), int(x1), int(y1)
        sub = out[y0:y1, x0:x1]
        r, g, b = sub[..., 0], sub[..., 1], sub[..., 2]
        text = gold_mask(sub, lo=(10 if haze else 28))
        # what stands in front (the duck, an arm, a white sleeve) is kept as it is, and gets no letters
        occl = (r - b >= 125) | ((np.minimum(np.minimum(r, g), b) > 170) & (r - b < 25) & (not haze))
        occl = ndi.binary_dilation(occl, iterations=1)
        text = ndi.binary_dilation(text & ~occl, iterations=2) & ~occl
        full = diffuse(sub, text)
        sub[...] = full
        if rest and rest[0] is False:
            continue
        layer = text_layer(
            (x1 - x0, y1 - y0),
            ["SEASON", "FINALE"],
            (2 * scale, 2 * scale, (x1 - x0) - 2 * scale, (y1 - y0) - 2 * scale),
            colour,
            spacing=0.1,
        )
        lm = np.array(layer.filter(ImageFilter.GaussianBlur(0.6 * max(scale, 0.5)))).astype(float) / 255
        lm = lm * (~occl)
        # the lettering as the logos have it: soft gold, a little darker at its foot
        h = y1 - y0
        shade = np.linspace(1.08, 0.9, h)[:, None, None]
        col = np.clip(np.array(colour, dtype=float)[None, None, :] * shade, 0, 255)
        sub[...] = sub * (1 - lm[..., None] * 0.92) + col * (lm[..., None] * 0.92)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


def repaint_poster(img, rect):
    a = np.array(img.convert("RGB")).astype(float)
    m = mapper(rect, REF_POSTER)
    (x0, y0), (x1, y1) = m(POSTER_PLATE[0], POSTER_PLATE[1]), m(POSTER_PLATE[2], POSTER_PLATE[3])
    x0, y0, x1, y1 = int(x0), int(y0), int(round(x1)), int(round(y1))
    sub = a[y0:y1, x0:x1]
    y = 0.3 * sub[..., 0] + 0.59 * sub[..., 1] + 0.11 * sub[..., 2]
    gold = gold_mask(sub, lo=40, hi=140, luma=110)
    # the old words' gold, for the new: lighter at the letters' head, deeper at their foot
    h = y1 - y0
    top = np.median(sub[: h // 2][gold[: h // 2]], axis=0) if gold[: h // 2].sum() > 20 else np.array([244.0, 206, 120])
    bot = np.median(sub[h // 2 :][gold[h // 2 :]], axis=0) if gold[h // 2 :].sum() > 20 else np.array([205.0, 150, 62])
    # the plate inside is flat navy: the old words are wiped by filling it with the plate's own colour and a little grain
    plate = np.median(sub[y < 60], axis=0)
    rng = np.random.default_rng(7)
    sub[...] = plate + rng.normal(0, 2.2, sub.shape)
    cw = x1 - x0
    layer = text_layer((cw, h), ["SEASON FINALE"], (cw * 0.17, 1, cw * 0.83, h - 1), (0, 0, 0), spacing=0.1, face=DECO if os.path.exists(DECO) else None, cap=0.7)
    lm = np.array(layer.filter(ImageFilter.GaussianBlur(0.45))).astype(float) / 255
    t = np.linspace(0, 1, h)[:, None, None]
    col = top * (1 - t) + bot * t
    sub[...] = sub * (1 - lm[..., None]) + col * lm[..., None]
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


if __name__ == "__main__":
    args = sys.argv[1:]
    if args[:1] == ["--atlas"]:
        path = args[1]
        im = Image.open(path).convert("RGB")
        im = repaint_poster(im, REF_POSTER)
        im = repaint_logos(im, REF_CARPET)
        im.save(path.replace(".webp", "_namefree.png"))
    else:
        poster, carpet = args
        p = Image.open(poster).convert("RGB")
        p = repaint_poster(p, (0, 0, p.width, p.height))
        p.save(poster)
        c = Image.open(carpet).convert("RGB")
        c = repaint_logos(c, (0, 0, c.width, c.height))
        c.save(carpet)
