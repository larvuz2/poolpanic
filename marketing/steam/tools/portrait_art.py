#!/usr/bin/python3
"""portrait_art.py: the two portrait capsules' clean art (no logo) recomposed from the key art itself, caps/art/c1-panic.jpg
(Waters' panicked face, Carl in the air, the dog, the splash). Nobody is stretched or redrawn: the frame is cropped to the
portrait window, the street lamp is painted out, and the sky is extended upward (a gradient continued from the picture's own
sky, soft clouds) to leave calm space for a two-line logo. For the library capsule Carl is cut out of the sky and set above
Waters' shoulder. Writes caps/art/c1-vertical-clean.png (1496x1792) and c1-library-clean.png (1200x1800)."""
import os
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.join(os.path.dirname(HERE), "caps", "art")
src = Image.open(os.path.join(ART, "c1-panic.jpg")).convert("RGB")


def paint_out_lamp(im):
    a = np.asarray(im).astype(np.float32)
    h, w, _ = a.shape
    x0, x1 = 1622, 1742
    for y in range(0, 128):
        l, r = a[y, x0 - 6:x0].mean(axis=0), a[y, x1:x1 + 6].mean(axis=0)
        t = np.linspace(0, 1, x1 - x0)[:, None]
        a[y, x0:x1] = l * (1 - t) + r * t
    # the pole's lower part, only its grey pixels (the hand stays)
    for y in range(128, 172):
        row = a[y, 1670:1715]
        sat = row.max(axis=1) - row.min(axis=1)
        grey = sat < 34
        l, r = a[y, 1664:1670].mean(axis=0), a[y, 1716:1722].mean(axis=0)
        for i in np.nonzero(grey)[0]:
            t = i / 45.0
            a[y, 1670 + i] = l * (1 - t) + r * t
    out = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    # the repaint is soft, like the picture's own background
    soft = out.crop((x0 - 8, 0, x1 + 8, 176)).filter(ImageFilter.GaussianBlur(2.5))
    m = Image.new("L", soft.size, 0)
    m.paste(255, (8, 0, soft.width - 8, 172))
    out.paste(soft, (x0 - 8, 0), m.filter(ImageFilter.GaussianBlur(3)))
    return out


def extend_sky(scaled, W, H, x0, seam_row):
    """scaled: the (cropped) picture, bottom-aligned on a W x H canvas; the rows above it are sky continued from its row seam_row."""
    ph = scaled.height
    top = H - ph
    base = np.asarray(scaled).astype(np.float32)
    row = base[seam_row].copy()
    row = ndimage.gaussian_filter1d(row, 70, axis=0, mode="nearest")
    deep = np.array([34, 118, 226], np.float32)
    canvas = np.zeros((H, W, 3), np.float32)
    ys = np.arange(top + seam_row)
    t = (1 - ys / max(1, top + seam_row - 1))[:, None, None]  # 1 at the very top
    canvas[: top + seam_row] = row[None] * (1 - 0.85 * t ** 1.4) + deep[None, None] * (0.85 * t ** 1.4)
    canvas[top + seam_row:] = base[seam_row:] if False else 0
    img = Image.fromarray(np.clip(canvas, 0, 255).astype(np.uint8))
    # soft clouds in the new sky, kept off the very top where the logo sits
    cl = Image.new("L", (W, H), 0)
    from PIL import ImageDraw
    d = ImageDraw.Draw(cl)
    rng = np.random.default_rng(4)
    for cx, cy, s in [(0.18, 0.2, 0.2), (0.78, 0.15, 0.17), (0.5, 0.3, 0.16), (0.9, 0.34, 0.13), (0.08, 0.36, 0.12)]:
        for i in range(8):
            r = s * W * (0.28 + 0.2 * rng.random())
            x = cx * W + (i - 4) * s * W * 0.33 + rng.normal(0, 8)
            y = cy * (top + seam_row) + rng.normal(0, 10) - abs(i - 4) * s * W * 0.03
            d.ellipse([x - r, y - r * 0.6, x + r, y + r * 0.6], fill=int(150 + 60 * rng.random()))
    cl = cl.filter(ImageFilter.GaussianBlur(26))
    clm = np.asarray(cl).astype(np.float32) / 255 * 0.55
    clm[top + seam_row - 160:] *= np.linspace(1, 0, 160)[:, None].repeat(1, 1) if False else 1
    a = np.asarray(img).astype(np.float32)
    fade = np.ones(H, np.float32)
    fade[: int(H * 0.08)] = np.linspace(0, 1, int(H * 0.08))  # calm at the very top
    fade[top + seam_row - 120: top + seam_row] = np.linspace(1, 0, 120)
    fade[top + seam_row:] = 0
    a = a * (1 - (clm * fade[:, None])[..., None]) + 255 * (clm * fade[:, None])[..., None]
    out = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    # the extension runs on 90 rows under the seam and the picture fades in over them, so no cloud ends in a line
    ext = Image.fromarray(np.clip(np.repeat(np.asarray(out)[top + seam_row - 1: top + seam_row], 36, axis=0), 0, 255).astype(np.uint8))
    out.paste(ext, (0, top + seam_row))
    ramp = Image.fromarray((np.linspace(0, 255, 36)[:, None] * np.ones((1, W))).astype(np.uint8))
    out.paste(scaled.crop((0, seam_row, W, seam_row + 36)), (0, top + seam_row), ramp)
    out.paste(scaled.crop((0, seam_row + 36, W, ph)), (0, top + seam_row + 36))
    return out


def carl_cutout():
    box = (440, 210, 760, 560)
    c = src.crop(box)
    a = np.asarray(c).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    diff = b - r
    alpha = np.clip((62 - diff) / 26, 0, 1)
    solid = alpha > 0.5
    lab, n = ndimage.label(solid)
    if n:
        sizes = ndimage.sum(solid, lab, range(1, n + 1))
        keep = lab == (1 + int(np.argmax(sizes)))
        keep = ndimage.binary_fill_holes(ndimage.binary_closing(keep, iterations=3))
        keep = ndimage.binary_erosion(keep, iterations=1)
        alpha = ndimage.gaussian_filter(keep.astype(np.float32), 1.0)
    out = c.convert("RGBA")
    out.putalpha(Image.fromarray((np.clip(alpha, 0, 1) * 255).astype(np.uint8)))
    return out


def make(W, H, s, win_x0, name, carl=None):
    im = paint_out_lamp(src)
    sc = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    x0 = round(win_x0 * s)
    sc = sc.crop((x0, 0, x0 + W, sc.height))
    assert sc.width == W, sc.size
    seam = 10
    out = extend_sky(sc, W, H, x0, seam)
    if carl is not None:
        k, px, py = carl
        cw = carl_cutout()
        cw = cw.resize((round(cw.width * k), round(cw.height * k)), Image.LANCZOS)
        out = out.convert("RGBA"); out.alpha_composite(cw, (px, py)); out = out.convert("RGB")
    out.save(os.path.join(ART, name), optimize=True)
    print(name, out.size)


make(1496, 1792, 1.10, 480, "c1-vertical-clean.png")
make(1200, 1800, 1.30, 917, "c1-library-clean.png", carl=(0.78, -34, 500))
