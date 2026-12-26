#!/usr/bin/env python3
"""The surface library (art pass, 25 December 2026; docs/art/LOOK.md): the painted sources (generate.mjs) finished into seamless sets in
dist/assets/surfaces/: colour (c), normal (n, OpenGL, from a height), roughness (r), and manifest.json (metres covered, the tile grid,
roughness, how it takes water). Tiled sets are composed here so joints are exact and every tile is its own piece of the painted face.

    /usr/bin/python3 tools/art/surfaces/build.py SOURCES_DIR [names…]      (names: build only those, the manifest is kept whole)
"""

import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

SRC = sys.argv[1]
ONLY = sys.argv[2:]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../dist/assets/surfaces")
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(1927)


# ---- basics ---------------------------------------------------------------------------------------------------------------------
def load(name, size=1024):
    im = Image.open(os.path.join(SRC, name + "-1.png")).convert("RGB")
    return np.asarray(im.resize((size, size), Image.LANCZOS), np.float32) / 255


def lum(a):
    return a @ np.array([0.299, 0.587, 0.114], np.float32)


def delight(a, sigma=96, keep=0.25):
    """Takes the big lights and shadows out of a painting, keeping a quarter of them (flat colour is dead colour)."""
    low = ndimage.gaussian_filter(lum(a), sigma, mode="wrap")
    k = (low.mean() / np.maximum(low, 0.02)) ** (1 - keep)
    return np.clip(a * k[..., None], 0, 1)


def seamless(a, edge=0.12):
    """Cross-fades the borders with the picture moved half a turn, whose own seams lie in the middle where it is not used."""
    h, w = a.shape[:2]
    y = np.minimum(np.arange(h), h - 1 - np.arange(h)) / (h * edge)
    x = np.minimum(np.arange(w), w - 1 - np.arange(w)) / (w * edge)
    m = np.clip(np.minimum(y[:, None], x[None, :]), 0, 1)
    m = m * m * (3 - 2 * m)
    b = np.roll(a, (h // 2, w // 2), (0, 1))
    mm = m[..., None] if a.ndim == 3 else m
    return a * mm + b * (1 - mm)


def noise(h, w, scale, seed=None):
    """Periodic smooth noise in 0..1, features about `scale` pixels."""
    r = rng if seed is None else np.random.default_rng(seed)
    n = ndimage.gaussian_filter(r.random((h, w)).astype(np.float32), scale * 0.5, mode="wrap")
    n -= n.min()
    return n / max(n.max(), 1e-6)


def normal_from(height_mm, metres_w, metres_h, strength=1.0):
    h, w = height_mm.shape
    px, py = metres_w * 1000 / w, metres_h * 1000 / h
    dx = (np.roll(height_mm, -1, 1) - np.roll(height_mm, 1, 1)) / (2 * px)
    dy = (np.roll(height_mm, 1, 0) - np.roll(height_mm, -1, 0)) / (2 * py)  # (up in the picture is +v)
    n = np.stack([-dx * strength, -dy * strength, np.ones_like(dx)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n * 0.5 + 0.5


def resize(a, w, h):
    mode = "L" if a.ndim == 2 else "RGB"
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), mode)
    return im if im.size == (w, h) else im.resize((w, h), Image.LANCZOS)


def tint(a, colour, amount=1.0):
    """Repaints by luminance: the picture's lights and darks in another colour."""
    c = np.array([int(colour[i : i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
    l = lum(a)
    k = (l / max(l.mean(), 1e-3))[..., None]
    return np.clip(a * (1 - amount) + (c * k) * amount, 0, 1)


def mix(a, b, k):
    return a * (1 - k) + b * k


def rgb(colour):
    return np.array([int(colour[i : i + 2], 16) for i in (1, 3, 5)], np.float32) / 255


# ---- composing ------------------------------------------------------------------------------------------------------------------
def sample(face, h, w, flips=True, rot=True):
    """A random h x w piece of a seamless face."""
    s = face.shape[0]
    f = face
    if rot:
        f = np.rot90(f, int(rng.integers(4)))
    if flips and rng.random() < 0.5:
        f = f[:, ::-1]
    ys = (np.arange(h) + int(rng.integers(s))) % s
    xs = (np.arange(w) + int(rng.integers(s))) % s
    return f[np.ix_(ys, xs)]


def tiles(face, W, H, mw, mh, cols, rows, bond=0.0, joint=4.0, bevel=8.0, depth=4.0, grout="#8a7a66", r_face=0.3,
          r_grout=0.95, tones=None, jitter=0.05, edge_light=0.1, crease=0.18, rot=True, flips=True, wear=0.0, wobble=0.0):
    """A field of `cols` x `rows` tiles over mw x mh metres, joints `joint` mm, a rounded bevel, each tile its own piece of the face
    and its own shade (`tones`: colours each tile picks among, a repaint by luminance)."""
    col = np.zeros((H, W, 3), np.float32)
    height = np.zeros((H, W), np.float32)
    rough = np.zeros((H, W), np.float32)
    pxm = W / (mw * 1000)  # px per mm
    g = rgb(grout)
    gn = noise(H, W, 3)[..., None]
    col[:] = g * (0.85 + 0.3 * gn)
    rough[:] = r_grout
    tw, th = W / cols, H / rows
    for j in range(rows):
        off = (bond * j) % 1
        for i in range(cols):
            x0, x1 = round((i + off) * tw), round((i + 1 + off) * tw)
            y0, y1 = round(j * th), round((j + 1) * th)
            w, h = x1 - x0, y1 - y0
            piece = sample(face, h, w, flips, rot and w == h)
            if tones is not None:
                piece = tint(piece, tones[int(rng.integers(len(tones)))], 0.75)
            piece = piece * (1 + float(rng.uniform(-jitter, jitter)))
            piece = piece * (1 + rng.uniform(-jitter, jitter, 3) * 0.3)
            # distance into the tile from its joint, in mm (rounded corners)
            yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
            dx = np.minimum(xx + 0.5, w - xx - 0.5) / pxm - joint / 2
            dy = np.minimum(yy + 0.5, h - yy - 0.5) / pxm - joint / 2
            if wobble:
                dx = dx + (sample(wob, h, w)[..., 0] - 0.5) * wobble
                dy = dy + (sample(wob, h, w)[..., 0] - 0.5) * wobble
            r = bevel * 1.2
            corner = np.sqrt(np.maximum(r - dx, 0) ** 2 + np.maximum(r - dy, 0) ** 2)
            d = np.where((dx < r) & (dy < r), r - corner, np.minimum(dx, dy))
            inside = np.clip(d * pxm + 0.5, 0, 1)
            t = np.clip(d / max(bevel, 0.1), 0, 1)
            prof = np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1))
            dome = (sample(wob, h, w)[..., 0] - 0.5) * depth * 0.25
            tile_h = depth * prof + dome
            light = 1 + edge_light * np.clip(1 - np.abs(t - 0.75) * 2.2, 0, 1) - crease * np.clip(1 - d / (bevel * 0.45), 0, 1)
            piece = piece * light[..., None]
            rr = r_face + (sample(wob, h, w)[..., 0] - 0.5) * 0.16 + wear * np.clip(1 - d / (bevel * 2), 0, 1)
            ys = np.arange(y0, y1) % H
            xs = np.arange(x0, x1) % W
            ix = np.ix_(ys, xs)
            k = inside[..., None]
            col[ix] = col[ix] * (1 - k) + np.clip(piece, 0, 1) * k
            height[ix] = np.maximum(height[ix], tile_h * inside)
            rough[ix] = rough[ix] * (1 - inside) + rr * inside
    return col, height, rough


def planks(face, W, H, mw, mh, rows, lengths=(0.7, 1.6), joint=5.0, bevel=6.0, depth=5.0, grout="#2a1a10", r_face=0.45,
           tones=None, jitter=0.1, nails=True):
    """Boards along u: each row cut into boards of random length, each its own piece of grain."""
    col = np.zeros((H, W, 3), np.float32) + rgb(grout)
    height = np.zeros((H, W), np.float32)
    rough = np.zeros((H, W), np.float32) + 0.9
    pxm = W / (mw * 1000)
    th = H / rows
    for j in range(rows):
        y0, y1 = round(j * th), round((j + 1) * th)
        h = y1 - y0
        x = int(rng.integers(W))
        done = 0
        while done < W:
            n = int(rng.uniform(*lengths) / mw * W)
            if W - done - n < lengths[0] / mw * W:
                n = W - done
            w = n
            piece = sample(face, h, w, flips=True, rot=False)
            if tones is not None:
                piece = tint(piece, tones[int(rng.integers(len(tones)))], 0.6)
            piece = piece * (1 + float(rng.uniform(-jitter, jitter)))
            yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
            dx = np.minimum(xx + 0.5, w - xx - 0.5) / pxm - joint / 2
            dy = np.minimum(yy + 0.5, h - yy - 0.5) / pxm - joint / 2
            d = np.minimum(dx, dy)
            inside = np.clip(d * pxm + 0.5, 0, 1)
            t = np.clip(d / bevel, 0, 1)
            piece = piece * (1 + 0.1 * np.clip(1 - np.abs(t - 0.7) * 2, 0, 1) - 0.25 * np.clip(1 - d / (bevel * 0.5), 0, 1))[..., None]
            if nails and w > 40:
                for nx in (14 * pxm * 2, w - 14 * pxm * 2):
                    for ny in (h * 0.28, h * 0.72):
                        rr2 = np.sqrt((xx - nx) ** 2 + (yy - ny) ** 2) / (5 * pxm)
                        dot = np.clip(1.6 - rr2 * 1.6, 0, 1)
                        piece = piece * (1 - 0.55 * dot[..., None])
            ix = np.ix_(np.arange(y0, y1), np.arange(x + done, x + done + w) % W)
            k = inside[..., None]
            col[ix] = col[ix] * (1 - k) + np.clip(piece, 0, 1) * k
            height[ix] = depth * np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)) * inside + lum(piece) * 1.2
            rough[ix] = np.where(inside > 0.5, r_face + (lum(piece) - lum(piece).mean()) * -0.3, 0.9)
            done += w
    return col, height, rough


def tesserae(colours_of, W, H, mw, mh, cell_mm, grout="#c9bea6", r=0.28, gap=2.2, depth=2.0, jitter=0.1):
    """A mosaic: square tesserae on a grid; `colours_of(cx, cy, ncols, nrows)` gives each one's colour."""
    nx, ny = max(1, round(mw * 1000 / cell_mm)), max(1, round(mh * 1000 / cell_mm))
    col = np.zeros((H, W, 3), np.float32) + rgb(grout)
    height = np.zeros((H, W), np.float32)
    rough = np.zeros((H, W), np.float32) + 0.85
    pxm = W / (mw * 1000)
    paint = noise(H, W, 6)[..., None]
    for j in range(ny):
        for i in range(nx):
            x0, x1 = round(i * W / nx), round((i + 1) * W / nx)
            y0, y1 = round(j * H / ny), round((j + 1) * H / ny)
            c = rgb(colours_of(i, j, nx, ny)) * (1 + float(rng.uniform(-jitter, jitter)))
            h, w = y1 - y0, x1 - x0
            ox, oy = rng.uniform(-0.6, 0.6, 2) * pxm
            yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
            d = np.minimum(np.minimum(xx + ox, w - 1 - xx - ox), np.minimum(yy + oy, h - 1 - yy - oy)) / pxm - gap / 2
            inside = np.clip(d * pxm + 0.5, 0, 1)
            t = np.clip(d / (cell_mm * 0.12), 0, 1)
            piece = c * (0.86 + 0.28 * paint[y0:y1, x0:x1]) * (1 + 0.12 * np.clip(1 - np.abs(t - 0.7) * 2, 0, 1))[..., None]
            k = inside[..., None]
            col[y0:y1, x0:x1] = col[y0:y1, x0:x1] * (1 - k) + np.clip(piece, 0, 1) * k
            height[y0:y1, x0:x1] = depth * np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)) * inside + rng.uniform(-0.3, 0.3)
            rough[y0:y1, x0:x1] = np.where(inside > 0.5, r + rng.uniform(-0.08, 0.08), 0.85)
    return col, height, rough


def whole(a, mw, r=0.6, height=None, strength=1.0, r_dark=0.0):
    """A painting used as it is (already tiled by the model): its height from its own lights and darks."""
    h = height if height is not None else (ndimage.gaussian_filter(lum(a), 2, mode="wrap") * 4 * strength)
    l = lum(a)
    rough = np.clip(r + (l.mean() - l) * r_dark, 0.05, 1)
    return a, h, rough


# ---- the sets ---------------------------------------------------------------------------------------------------------------------
wob = None
SETS = {}


def surface(name, px, metres, grid=(0, 0), wet=(1.0, 1.0), var=(0.05, 0.03, 0.1), npx=None, rpx=512, nstrength=1.0):
    def keep(fn):
        SETS[name] = dict(fn=fn, px=px, metres=metres, grid=grid, wet=wet, var=var, npx=npx, rpx=rpx, ns=nstrength)
        return fn

    return keep


def calm(a, k):
    """Less contrast round the picture's own mean: mottling that reads as stains from above made quiet."""
    m = a.reshape(-1, 3).mean(0)
    return np.clip(m + (a - m) * k, 0, 1)


def face(name, **kw):
    a = load(name)
    return seamless(delight(a, **kw))


@surface("quarry", (1024, 1024), (2.4, 2.4), grid=(6, 6), wet=(1.0, 1.0), var=(0.045, 0.03, 0.14), npx=1024)
def quarry():
    f = calm(face("clay", keep=0.3), 0.55)
    return tiles(f, 1024, 1024, 2.4, 2.4, 6, 6, joint=9, bevel=12, depth=5, grout="#a8845e", r_face=0.43, r_grout=0.9,
                 tones=["#cf9d74", "#cf9d74", "#c7936b", "#d6aa82", "#bd8863", "#e0bf98", "#cb9970"], jitter=0.04, edge_light=0.14, wobble=2.0)


@surface("pool_aqua", (1024, 1024), (2.0, 2.0), grid=(8, 8), var=(0.04, 0.015, 0.1), npx=1024)
def pool_aqua():
    f = face("aqua", keep=0.6)
    return tiles(f, 1024, 1024, 2.0, 2.0, 8, 8, joint=7, bevel=8, depth=3, grout="#6fa9a6", r_face=0.16, r_grout=0.7,
                 tones=["#a6e4e0", "#a6e4e0", "#8fd9d8", "#b8ebe4", "#98dede"], jitter=0.05, edge_light=0.18, crease=0.1)


def brick(colour, grout="#d9ceb4", r=0.1, jit=0.11, mix_=0.9):
    f = face("glaze", keep=0.6)
    f = tint(f, colour, mix_)
    return tiles(f, 512, 512, 1.0, 0.96, 4, 8, bond=0.5, joint=6, bevel=14, depth=6, grout=grout, r_face=r, r_grout=0.9,
                 jitter=jit, edge_light=0.28, crease=0.2, rot=False)


for _n, _c, _g in (("brick_green", "#2a7c60", "#c9c0a4"), ("brick_navy", "#213b69", "#aab0b8"), ("brick_coral", "#d9664c", "#e6d8c0")):
    surface(_n, (512, 512), (1.0, 0.96), grid=(4, 8), var=(0.05, 0.02, 0.1))(lambda c=_c, g=_g: brick(c, g))


@surface("brick_cream", (512, 512), (1.0, 0.96), grid=(4, 8), var=(0.03, 0.02, 0.1))
def brick_cream():
    f = tint(face("limestone", keep=0.3), "#f2e4bf", 0.9)
    return tiles(f, 512, 512, 1.0, 0.96, 4, 8, bond=0.5, joint=6, bevel=14, depth=6, grout="#c4b28c", r_face=0.12, jitter=0.05,
                 edge_light=0.2, crease=0.18, rot=False)


@surface("plaster", (512, 512), (3.0, 3.0), var=(0.03, 0.02, 0.05))
def plaster():
    a = face("stucco", keep=0.8)
    return whole(a, 3.0, r=0.85, strength=2.5)


@surface("stucco_warm", (512, 512), (3.0, 3.0), var=(0.03, 0.02, 0.05))
def stucco_warm():
    a = tint(face("stucco", keep=0.8), "#f2e4c6", 0.7)
    return whole(a, 3.0, r=0.85, strength=3)


@surface("limestone", (1024, 1024), (2.4, 2.4), grid=(4, 4), var=(0.05, 0.02, 0.1), npx=512)
def limestone():
    f = face("limestone", keep=0.7)
    return tiles(f, 1024, 1024, 2.4, 2.4, 4, 4, joint=6, bevel=10, depth=4, grout="#a99a7c", r_face=0.5, jitter=0.05, edge_light=0.1, wobble=1.5)


@surface("limestone_warm", (1024, 1024), (2.4, 2.4), grid=(4, 4), var=(0.045, 0.02, 0.1), npx=512)
def limestone_warm():
    f = tint(face("limestone", keep=0.6), "#d9c497", 0.7)
    return tiles(f, 1024, 1024, 2.4, 2.4, 4, 4, joint=11, bevel=12, depth=5, grout="#8d744c", r_face=0.5, jitter=0.03, edge_light=0.12,
                 wobble=1.5, tones=["#dcc79a", "#e2cfa6", "#d3bc8e", "#d9c497"])


@surface("travertine", (1024, 1024), (2.4, 2.4), grid=(4, 4), var=(0.05, 0.02, 0.1), npx=512)
def travertine():
    f = tint(face("travertine", keep=0.45), "#ddc397", 0.55)
    f = calm(f, 0.85)
    # (each slab picks its own shade among warm ivory and pale honey, no chequer; the veins and pits are the painting's)
    return tiles(f, 1024, 1024, 2.4, 2.4, 4, 4, joint=9, bevel=12, depth=5, grout="#8f7550", r_face=0.42, jitter=0.02,
                 edge_light=0.1, crease=0.22, rot=False,
                 tones=["#dcc193", "#e2c99e", "#d8bb8c", "#e6cfa6", "#d5b584"])


@surface("coping", (1024, 256), (2.4, 0.6), grid=(4, 1), var=(0.04, 0.015, 0.1), npx=512)
def coping():
    f = tint(face("limestone", keep=0.6), "#ecdfbf", 0.55)
    return tiles(f, 1024, 256, 2.4, 0.6, 4, 1, joint=7, bevel=22, depth=7, grout="#8d7d60", r_face=0.35, jitter=0.05, edge_light=0.14, wobble=1.0)


@surface("porcelain", (512, 512), (1.6, 1.6), grid=(4, 4), var=(0.025, 0.01, 0.08))
def porcelain():
    f = tint(face("aqua", keep=0.3), "#dbe4e8", 0.95)
    return tiles(f, 512, 512, 1.6, 1.6, 4, 4, joint=7, bevel=7, depth=2.5, grout="#8ea4b0", r_face=0.14, jitter=0.025, edge_light=0.08, crease=0.08)


@surface("porcelain_warm", (1024, 1024), (2.4, 2.4), grid=(6, 6), var=(0.035, 0.015, 0.1), npx=512)
def porcelain_warm():
    f = tint(face("aqua", keep=0.3), "#e2ddd0", 0.96)
    return tiles(f, 1024, 1024, 2.4, 2.4, 6, 6, joint=11, bevel=9, depth=3, grout="#968d7e", r_face=0.15, jitter=0.02,
                 edge_light=0.09, crease=0.12, tones=["#e2ddd0", "#e2ddd0", "#dcdcd6", "#e8e2d4", "#d8dad8"])


@surface("porcelain_ice", (512, 512), (1.6, 1.6), grid=(4, 4), var=(0.03, 0.01, 0.08))
def porcelain_ice():
    f = tint(face("aqua", keep=0.3), "#cfe6ef", 0.95)
    return tiles(f, 512, 512, 1.6, 1.6, 4, 4, joint=5, bevel=7, depth=2.5, grout="#8fa9b8", r_face=0.14, jitter=0.03, edge_light=0.1)


@surface("marble_cream", (1024, 1024), (2.4, 2.4), grid=(2, 2), var=(0.03, 0.01, 0.06), npx=512)
def marble_cream():
    f = face("marble_cream", keep=0.7)
    return tiles(f, 1024, 1024, 2.4, 2.4, 2, 2, joint=4, bevel=5, depth=2, grout="#b7a98a", r_face=0.08, jitter=0.03, edge_light=0.06, crease=0.08)


@surface("marble_black", (512, 512), (2.4, 2.4), grid=(2, 2), var=(0.04, 0.01, 0.06))
def marble_black():
    f = face("marble_black", keep=0.8)
    return tiles(f, 512, 512, 2.4, 2.4, 2, 2, joint=4, bevel=5, depth=2, grout="#1a1716", r_face=0.07, jitter=0.03, edge_light=0.2, crease=0.1)


@surface("terrazzo", (512, 512), (1.6, 1.6), var=(0.03, 0.02, 0.08))
def terrazzo():
    a = face("terrazzo", keep=0.8)
    return a, lum(a) * 0.4, np.full(a.shape[:2], 0.22, np.float32)


@surface("teak", (1024, 1024), (2.4, 2.4), grid=(0, 16), var=(0.08, 0.04, 0.12), npx=512, nstrength=1.0)
def teak():
    f = face("wood", keep=0.5)
    return planks(f, 1024, 1024, 2.4, 2.4, 16, grout="#241409", r_face=0.42, tones=["#b5713c", "#a5622f", "#c48348", "#96582c"], jitter=0.09)


@surface("teak_weathered", (512, 512), (2.4, 2.4), grid=(0, 16), var=(0.1, 0.04, 0.12))
def teak_weathered():
    f = tint(face("wood", keep=0.7), "#a89078", 0.55)
    return planks(f, 512, 512, 2.4, 2.4, 16, grout="#2a2018", r_face=0.65, jitter=0.14)


@surface("paint_timber", (512, 512), (1.2, 1.2), grid=(0, 8), var=(0.06, 0.02, 0.1))
def paint_timber():
    f = tint(face("paintwood", keep=0.6), "#e9e3d3", 0.3)
    return planks(f, 512, 512, 1.2, 1.2, 8, lengths=(0.5, 1.2), grout="#6d6253", r_face=0.38, jitter=0.05, nails=False)


@surface("timber", (512, 512), (1.2, 1.2), var=(0.06, 0.03, 0.08))
def timber():
    a = tint(face("wood", keep=0.6), "#9a5b2e", 0.45)
    return whole(a, 1.2, r=0.4, strength=1.2, r_dark=0.5)


@surface("flags", (1024, 1024), (3.6, 3.6), var=(0.06, 0.04, 0.12), npx=512)
def flags():
    a = seamless(delight(load("flags"), keep=0.8), 0.05)
    l = ndimage.gaussian_filter(lum(a), 3, mode="wrap")
    stone = np.clip((l - 0.25) / 0.3, 0, 1)
    h = ndimage.gaussian_filter(stone, 4, mode="wrap") * 14 + lum(a) * 3
    return a, h, np.where(stone > 0.5, 0.72, 0.95)


@surface("ice_stone", (512, 512), (3.6, 3.6), var=(0.05, 0.03, 0.12))
def ice_stone():
    a = seamless(delight(load("flags"), keep=0.4), 0.05)
    l = lum(a)
    stone = ndimage.gaussian_filter(np.clip((l - 0.25) / 0.3, 0, 1), 3, mode="wrap")
    c = mix(np.array([0.82, 0.88, 0.95]), rgb("#56697e") * (l / l.mean())[..., None], stone[..., None] * 0.92)
    frost = noise(1024, 1024, 60)
    c = mix(c, rgb("#d8e6f4"), np.clip((frost - 0.6) * 2.5, 0, 0.55)[..., None])
    return c, stone * 10 + l * 2, np.clip(0.12 + (frost - 0.5) * 0.8, 0.06, 0.9)


@surface("snow", (512, 512), (4.0, 4.0), var=(0.02, 0.01, 0.0))
def snow():
    a = face("snow", keep=1.0)
    return a, ndimage.gaussian_filter(lum(a), 6, mode="wrap") * 200, np.clip(0.55 + (noise(1024, 1024, 4) - 0.5) * 0.5, 0, 1)


@surface("sand", (1024, 1024), (4.0, 4.0), var=(0.05, 0.02, 0.0), npx=512)
def sand():
    a = seamless(delight(load("sand"), keep=0.6), 0.08)
    h = ndimage.gaussian_filter(lum(a), 8, mode="wrap") * 55 + noise(1024, 1024, 2) * 4
    a = calm(a, 0.45)
    return a, h, np.full(a.shape[:2], 0.9, np.float32)


@surface("thatch", (512, 512), (1.6, 1.6), var=(0.08, 0.04, 0.0))
def thatch():
    a = seamless(delight(load("thatch"), keep=0.9), 0.06)
    return a, ndimage.gaussian_filter(lum(a), 2, mode="wrap") * 30, np.full(a.shape[:2], 0.9, np.float32)


@surface("bamboo", (512, 512), (0.8, 0.8), grid=(8, 0), var=(0.08, 0.03, 0.1))
def bamboo():
    f = tint(np.rot90(face("wood", keep=0.4)), "#d3a756", 0.75)
    W = 512
    x = (np.arange(W) % 64 + 0.5) / 64 * 2 - 1
    prof = np.sqrt(np.clip(1 - x**2 * 0.96, 0, 1))
    col = f[::2, ::2] * (0.55 + 0.55 * prof)[None, :, None]
    h = np.tile(prof * 22, (W, 1))
    for k in range(8):
        for y in (int(rng.integers(W)), int(rng.integers(W))):
            band = np.zeros(W)
            band[(np.arange(W) - y) % W < 7] = 1
            sel = slice(k * 64, (k + 1) * 64)
            col[:, sel] *= (1 - 0.3 * band)[:, None, None]
            h[:, sel] += (band * 5)[:, None]
    return np.clip(col, 0, 1), h, np.full((W, W), 0.35, np.float32)


@surface("brass", (512, 512), (1.0, 1.0), var=(0.06, 0.02, 0.1))
def brass():
    a = face("brass", keep=0.5)
    return a, noise(1024, 1024, 1.0) * 0.1, np.clip(0.26 + (noise(1024, 1024, 40) - 0.5) * 0.3, 0.05, 1)


def paint_coat(colour, r, bump, orange=12):
    a = tint(face("stucco", keep=0.3), colour, 1.0)
    return a, noise(1024, 1024, orange) * bump, np.clip(r + (noise(1024, 1024, 50) - 0.5) * 0.25, 0.05, 1)


surface("painted_steel", (512, 512), (1.2, 1.2), var=(0.05, 0.02, 0.1))(lambda: paint_coat("#e6e9ea", 0.3, 0.4, 20))
surface("enamel", (512, 512), (1.2, 1.2), var=(0.02, 0.01, 0.05))(lambda: paint_coat("#f4f1ea", 0.1, 0.2, 40))


@surface("velvet", (512, 512), (1.0, 1.0), var=(0.1, 0.02, 0.1))
def velvet():
    f = tint(face("aqua", keep=0.6), "#8c1226", 1.0)
    fold = noise(1024, 1024, 90)
    return np.clip(f * (0.7 + 0.6 * fold)[..., None], 0, 1), fold * 60 + noise(1024, 1024, 1.5) * 0.6, np.full((1024, 1024), 0.85, np.float32)


def weave(px, threads):
    y, x = np.mgrid[0:px, 0:px]
    k = px / threads
    return (np.sin(x / k * np.pi * 2) * np.sign(np.sin(y / k * np.pi)) + np.sin(y / k * np.pi * 2) * np.sign(np.sin(x / k * np.pi))) * 0.25 + 0.5


@surface("towelling", (512, 512), (0.6, 0.6), var=(0.02, 0.01, 0.0))
def towelling():
    w = weave(512, 112)
    folds = noise(512, 512, 90)
    a = np.ones((512, 512, 3), np.float32) * (0.86 + 0.09 * w + 0.08 * folds)[..., None] * np.array([1.0, 0.985, 0.96])
    return np.clip(a, 0, 1), w * 0.35 + folds * 7, np.full((512, 512), 0.82, np.float32)


@surface("canvas_stripes", (512, 512), (1.0, 1.0), var=(0.05, 0.02, 0.05))
def canvas_stripes():
    x = np.arange(512)
    s = ((x // 64) % 2).astype(np.float32)
    c = mix(rgb("#f3ead6"), rgb("#1f7f8c"), s[None, :, None])
    w = weave(512, 96)
    c = c * (0.9 + 0.16 * w)[..., None] * (0.94 + 0.12 * noise(512, 512, 60))[..., None]
    return np.clip(c, 0, 1), w * 0.35 + noise(512, 512, 90) * 7, np.full((512, 512), 0.8, np.float32)


@surface("rubber", (512, 512), (1.6, 1.6), grid=(4, 4), var=(0.04, 0.02, 0.0))
def rubber():
    a = tint(face("aqua", keep=0.3), "#e8d5b4", 0.9)
    speck = noise(1024, 1024, 4)
    a = mix(a, rgb("#e8a478"), (speck > 0.72)[..., None] * 0.55)
    a = mix(a, rgb("#8fc8c4"), (noise(1024, 1024, 4) > 0.74)[..., None] * 0.55)
    return tiles(a, 512, 512, 1.6, 1.6, 4, 4, joint=3, bevel=5, depth=1.5, grout="#c2ae8c", r_face=0.75, jitter=0.02, edge_light=0.04, crease=0.08, rot=True)


@surface("rubber_panels", (1024, 1024), (4.8, 4.8), grid=(4, 4), var=(0.025, 0.01, 0.0), npx=512)
def rubber_panels():
    a = tint(face("aqua", keep=0.3), "#f2ece0", 0.9)
    speck = noise(1024, 1024, 3)
    a = mix(a, rgb("#e7b9a0"), (speck > 0.75)[..., None] * 0.4)
    a = mix(a, rgb("#a9d6cc"), (noise(1024, 1024, 3) > 0.76)[..., None] * 0.4)
    col, h, r = tiles(a, 1024, 1024, 4.8, 4.8, 4, 4, joint=14, bevel=22, depth=3, grout="#c9b89c", r_face=0.72, jitter=0.012,
                      edge_light=0.05, crease=0.07, rot=False)
    # (mostly cream, here and there a peach or a mint panel)
    order = ["c", "p", "c", "c", "c", "c", "c", "m", "m", "c", "c", "c", "c", "c", "p", "c"]
    paint = {"c": np.array([0.975, 0.945, 0.875]), "p": np.array([0.985, 0.84, 0.74]), "m": np.array([0.8, 0.925, 0.85])}
    for k, c in enumerate(order):
        y, x = k // 4, k % 4
        col[y * 256 + 4 : (y + 1) * 256 - 4, x * 256 + 4 : (x + 1) * 256 - 4] *= paint[c]
    return col, h, r


@surface("terrazzo_surf", (1024, 1024), (2.4, 2.4), grid=(4, 4), var=(0.03, 0.02, 0.1), npx=512)
def terrazzo_surf():
    # (the painting's chips at twice their size, in 60 cm slabs of cream, peach and sage)
    a = calm(face("terrazzo", keep=0.8), 0.85)
    big = np.asarray(Image.fromarray((a[:512, :512] * 255).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS), np.float32) / 255
    big = np.clip((seamless(big, 0.06) - 0.86) * 1.5 + 0.82, 0, 1)
    col, h, r = tiles(big, 1024, 1024, 2.4, 2.4, 4, 4, joint=8, bevel=8, depth=3, grout="#b59a6c", r_face=0.2, jitter=0.02, edge_light=0.07,
                      crease=0.12, rot=True)
    order = [0, 1, 0, 2, 2, 0, 1, 0, 0, 2, 0, 1, 1, 0, 2, 0]
    paint = [np.array([1.0, 0.97, 0.9]), np.array([1.0, 0.86, 0.76]), np.array([0.84, 0.95, 0.89])]
    for k, c in enumerate(order):
        y, x = k // 4, k % 4
        col[y * 256 + 2 : (y + 1) * 256 - 2, x * 256 + 2 : (x + 1) * 256 - 2] *= paint[c]
    return np.clip(col, 0, 1), h, r


@surface("lawn", (512, 512), (2.4, 2.4), var=(0.08, 0.05, 0.0))
def lawn():
    a = face("lawn", keep=0.8)
    return a, lum(a) * 25 + noise(1024, 1024, 3) * 10, np.full(a.shape[:2], 0.95, np.float32)


@surface("hedge", (512, 512), (1.2, 1.2), var=(0.08, 0.05, 0.0))
def hedge():
    a = seamless(delight(load("leaves"), keep=0.9), 0.06)
    return a, ndimage.gaussian_filter(lum(a), 3, mode="wrap") * 90, np.full(a.shape[:2], 0.6, np.float32)


@surface("roof_tiles", (1024, 1024), (2.0, 2.0), grid=(8, 0), var=(0.08, 0.04, 0.12), npx=512)
def roof_tiles():
    a = seamless(delight(load("roof"), keep=0.9), 0.04)
    return a, ndimage.gaussian_filter(lum(a), 5, mode="wrap") * 90, np.full(a.shape[:2], 0.6, np.float32)


@surface("brick", (512, 512), (1.0, 0.96), grid=(4, 12), var=(0.08, 0.04, 0.0))
def brick_red():
    f = tint(face("clay", keep=0.9), "#b0593c", 0.7)
    return tiles(f, 512, 512, 1.0, 0.96, 4, 12, bond=0.5, joint=9, bevel=6, depth=5, grout="#cbb89c", r_face=0.82, jitter=0.14, wobble=4)


@surface("stone_blocks", (512, 512), (2.0, 2.0), grid=(3, 6), var=(0.06, 0.03, 0.1))
def stone_blocks():
    f = face("stone", keep=0.6)
    return tiles(f, 512, 512, 2.0, 2.0, 3, 6, bond=0.5, joint=10, bevel=20, depth=14, grout="#6f5d46", r_face=0.82, jitter=0.1, wobble=9, rot=False)


# mosaics: the long way along u (the band's length), across v
def band(name, w_m, colours, cell, px=(512, 512), grout="#cfc3a8"):
    @surface(name, px, w_m, grid=(0, 0), var=(0.03, 0.02, 0.1))
    def make():
        return tesserae(colours, px[0], px[1], w_m[0], w_m[1], cell, grout=grout)


def harbour(i, j, nx, ny):
    # navy, cream, two rows of green and cream chequers, cream, green
    if j == 0:
        return "#2c4f8e"
    if j == ny - 1:
        return "#2b7a63"
    if j in (1, ny - 2):
        return "#efe3c0"
    return "#3b9a7c" if (i + j) % 2 == 0 else "#e9ddb8"


band("mosaic_harbour", (0.6, 0.45), harbour, 75)


def waves(a, b, c, edge):
    def f(i, j, nx, ny):
        if j in (0, ny - 1):
            return edge
        wave = (np.sin(i / nx * np.pi * 4) * 0.5 + 0.5) * (ny - 4) + 1.5
        return a if j < wave else (b if j < wave + 2 else c)

    return f


band("mosaic_navy_wave", (1.2, 0.5), waves("#1f4f86", "#2f8f8a", "#eee3c2", "#16294a"), 40)


def diamonds(ground, gem, edge, rim):
    def f(i, j, nx, ny):
        if j in (0, ny - 1):
            return edge
        if j in (1, ny - 2):
            return rim
        p = nx // 2
        u, v = (i % p) - p / 2 + 0.5, j - (ny - 1) / 2
        d = abs(u) + abs(v)
        return gem if d < 2 or (ny * 0.3 < d < ny * 0.3 + 1) else ground

    return f


band("mosaic_emerald_gold", (0.9, 0.45), diamonds("#146b52", "#e9bb45", "#d9a93a", "#0d4535"), 32)
band("mosaic_lapis_gold", (0.9, 0.45), diamonds("#1b3a86", "#eec04a", "#d9a93a", "#10245a"), 32)


@surface("mosaic_cobalt_lemon", (1024, 512), (1.4, 0.7), var=(0.03, 0.01, 0.1), npx=512)
def majolica_band():
    # two hand-painted majolica tiles in a row, a cream line then a cobalt line on either side
    W, H, px = 1024, 512, 512 / 0.7
    line, rule = int(0.085 * px), int(0.026 * px)
    inner = H - 2 * (line + rule)
    a = np.asarray(Image.fromarray((load("majolica", 1024) * 255).astype(np.uint8)).resize((inner, inner), Image.LANCZOS), np.float32) / 255
    # (the painting turned round: a cobalt ground, its scrolls cream, its lemon kept)
    lm = lum(a)
    ground = np.clip((lm - 0.72) * 6, 0, 1)[..., None] * np.clip(1 - (a.max(-1) - a.min(-1) - 0.12) * 5, 0, 1)[..., None]
    blue = np.clip((a[..., 2] - a[..., 0] - 0.05) * 6, 0, 1)[..., None]
    a = mix(a, rgb("#0a6cb4") * (0.85 + 0.3 * lm)[..., None], ground)
    a = mix(a, rgb("#fbfaf4") * (0.8 + 0.3 * lm)[..., None], blue * (1 - ground))
    n = round(W / inner)
    row = np.concatenate([a] * n, 1)
    row = np.asarray(resize(row, W, inner), np.float32) / 255
    col = np.zeros((H, W, 3), np.float32)
    col[:] = rgb("#fdfcf8")
    col[line:line + rule] = rgb("#0a5c9e")
    col[H - line - rule:H - line] = rgb("#0a5c9e")
    col[line + rule:line + rule + inner] = np.clip(row * 1.02, 0, 1)
    height = np.full((H, W), 2.0, np.float32)
    for k in range(n + 1):
        x = int(k * W / n) % W
        col[line + rule:line + rule + inner, max(x - 2, 0):x + 3] = rgb("#c9bc9c")
        height[:, max(x - 2, 0):x + 3] = 0
    for y in (0, line, H - line, H - 1):
        col[max(y - 1, 0):y + 2] = rgb("#b7aa8c")
        height[max(y - 1, 0):y + 2] = 0
    height = ndimage.gaussian_filter(height, 2) * 1.5
    return col, height, np.full((H, W), 0.2, np.float32)


@surface("majolica", (512, 512), (1.2, 1.2), grid=(2, 2), var=(0.03, 0.01, 0.1))
def majolica():
    a = load("majolica", 512)
    a = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((256, 256), Image.LANCZOS), np.float32) / 255
    col = np.tile(a, (2, 2, 1))
    f = col.copy()
    flat = tiles(np.ones((1024, 1024, 3), np.float32), 512, 512, 1.2, 1.2, 2, 2, joint=6, bevel=10, depth=3, grout="#000000", r_face=0.14, jitter=0, edge_light=0, crease=0.15, rot=False)
    k = flat[0]
    return np.clip(f * k + rgb("#b9ab8c") * (1 - np.clip(k * 2, 0, 1)), 0, 1), flat[1], flat[2]


# ---- the other pools' own floors ----------------------------------------------------------------------------------------------------
def key_pattern(ground, gold, edge):
    def f(i, j, nx, ny):
        if j in (0, ny - 1):
            return edge
        # a Greek key, eight tesserae to a turn
        rows = ["#######.", "#.......", "#.#####.", "#.#...#.", "#.#.#.#.", "#.#.###.", "#.#.....", "#.######"]
        u, v = i % 8, j - 1
        return gold if v < 8 and rows[v][u] == "#" else ground

    return f


band("mosaic_key", (0.8, 0.5), key_pattern("#56682f", "#e9dfbd", "#6d7a3a"), 50, grout="#b9ac86")


def waves_light(i, j, nx, ny):
    if j in (0, ny - 1):
        return "#7fc4da"
    u = (i % (nx // 2)) / (nx // 2)
    crest = 0.5 + 0.32 * np.sin(u * np.pi * 2)
    v = j / ny
    if v < crest - 0.14:
        return "#f4f1e4"
    if v < crest:
        return "#9fd8e6"
    return "#4fb0d0" if v < crest + 0.2 else "#eef0e6"


band("mosaic_waves", (1.2, 0.5), waves_light, 42, grout="#dcd8c8")


def blue_frame(i, j, nx, ny):
    if j in (0, ny - 1):
        return "#1d3563"
    if j in (1, ny - 2):
        return "#e8eef0"
    tones = ["#2c5796", "#3f6fae", "#5b8cc4", "#88b2d8", "#c3d9e8", "#eef2f2", "#30609f", "#4a7bb8"]
    return tones[int(rng.integers(len(tones)))]


band("mosaic_blue", (1.2, 0.75), blue_frame, 40, grout="#aab4bc")


def copper(i, j, nx, ny):
    if j in (0, ny - 1):
        return "#d9a94a"
    if j in (1, ny - 2):
        return "#2a1a20"
    p = nx // 4
    d = abs((i % p) - p / 2 + 0.5) + abs(j - (ny - 1) / 2)
    if d < 2:
        return "#e8b85a"
    if d < 4:
        return "#2f6f78"
    return ["#b8683a", "#a95a32", "#c87844", "#96492c"][int(rng.integers(4))]


band("mosaic_copper", (1.2, 0.6), copper, 40, grout="#4a2c1c")


@surface("mosaic_scroll", (1024, 512), (1.4, 0.7), var=(0.02, 0.01, 0.1), npx=512)
def mosaic_scroll():
    """The rolling wave of a seaside floor (a running scroll), laid in small tesserae."""
    from PIL import ImageDraw

    n = 4  # (supersampled drawing)
    W, H = 1024 * n, 512 * n
    im = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(im)
    unit = W // 2
    for k in range(-1, 3):
        x0 = k * unit
        pts = []
        # up out of the sea, over, and curling in on itself
        for t in np.linspace(0, 1, 40):
            pts.append((x0 + unit * 0.55 * t, H * (0.82 - 0.62 * np.sin(t * np.pi / 2) ** 1.4)))
        cx, cy, r0 = x0 + unit * 0.6, H * 0.46, H * 0.27
        for t in np.linspace(0, 1, 80):
            a = -np.pi / 2 + t * np.pi * 2.6
            r = r0 * (1 - 0.68 * t)
            pts.append((cx + r * np.cos(a), cy + r * np.sin(a)))
        d.line(pts, fill=255, width=int(H * 0.14), joint="curve")
    d.rectangle([0, int(H * 0.78), W, H], fill=255)
    mask = np.asarray(im.resize((1024, 512), Image.LANCZOS), np.float32) / 255

    def colour(i, j, nx, ny):
        if j == 0 or j == ny - 1:
            return "#4fb3d0"
        v = mask[int((j + 0.5) / ny * 512), int((i + 0.5) / nx * 1024)]
        if v > 0.5:
            return "#3fb1d2" if j < ny * 0.82 else "#2f97c2"
        return "#f4f1e6"

    return tesserae(colour, 1024, 512, 1.4, 0.7, 35, grout="#dcd6c6")


def surf_rays(i, j, nx, ny):
    # brass lines, a cream ground, coral and teal sun rays turn about
    if j in (0, ny - 1):
        return "#c99a45"
    if j in (1, ny - 2):
        return "#f3e7cc"
    p = nx // 4
    u, v = (i % p + 0.5) / p, (j - 1.5) / (ny - 3)
    k = (i // p) % 2
    if abs(u - 0.5) < 0.5 * (1 - v if k == 0 else v):
        return "#e0644c" if k == 0 else "#1f8f8a"
    return "#f3e7cc"


band("mosaic_surf", (1.6, 0.6), surf_rays, 33, grout="#c9b58c")


def deco(i, j, nx, ny):
    if j in (0, ny - 1):
        return "#c99a3c"
    if j in (1, ny - 2):
        return "#1a1624"
    p = nx // 3
    u, v = (i % p) - p / 2 + 0.5, j - (ny - 1) / 2
    d = abs(u) + abs(v) * 0.9
    return "#e6b84c" if 2.2 < d < 3.6 else ("#8f4fc0" if d <= 1.2 else "#241c34")


band("mosaic_deco", (1.2, 0.5), deco, 40, grout="#4a3a2a")


@surface("carved_band", (1024, 256), (2.0, 0.6), var=(0.05, 0.02, 0.08), npx=512)
def carved_band():
    a = load("d_carved_band", 1024)
    # (one run of the carving: the rope edges and one row of waves and leaves between them)
    top, mid = a[0:76], a[76:300]
    strip = np.concatenate([top, mid, top[::-1]], 0)
    strip = np.asarray(resize(seamless(delight(np.concatenate([strip] * 3, 0), keep=0.8), 0.04)[: strip.shape[0]], 1024, 256), np.float32) / 255
    h = ndimage.gaussian_filter(lum(strip), 1.5) * 9
    return strip, h, np.full((256, 1024), 0.38, np.float32)


@surface("disco_glass", (512, 512), (2.0, 2.0), grid=(4, 4), var=(0.03, 0.01, 0.1))
def disco_glass():
    f = tint(face("aqua", keep=0.3), "#171226", 1.0)
    return tiles(f, 512, 512, 2.0, 2.0, 4, 4, joint=9, bevel=10, depth=3, grout="#7d6440", r_face=0.06, r_grout=0.3, jitter=0.08,
                 edge_light=0.5, crease=0.1)


@surface("marble_checker", (1024, 1024), (2.4, 2.4), grid=(4, 4), var=(0.03, 0.01, 0.08), npx=512)
def marble_checker():
    cream, black = face("marble_cream", keep=0.6), face("marble_black", keep=0.7)
    a = tiles(cream, 1024, 1024, 2.4, 2.4, 4, 4, joint=10, bevel=4, depth=1.5, grout="#c9a24a", r_face=0.08, r_grout=0.25, jitter=0.03,
              edge_light=0.05, crease=0.05, rot=False)
    b = tiles(black, 1024, 1024, 2.4, 2.4, 4, 4, joint=10, bevel=4, depth=1.5, grout="#c9a24a", r_face=0.08, r_grout=0.25, jitter=0.03,
              edge_light=0.25, crease=0.05, rot=False)
    y, x = np.mgrid[0:1024, 0:1024]
    dark = ((x // 256 + y // 256) % 2).astype(np.float32)[..., None]
    return mix(a[0], b[0], dark), a[1], a[2]


@surface("marble_grid", (1024, 1024), (3.2, 3.2), grid=(2, 2), var=(0.025, 0.01, 0.08), npx=512)
def marble_grid():
    # (cream marble slabs framed by a band of black marble, a gilt diamond where the bands cross)
    cream, black = face("marble_cream", keep=0.6), face("marble_black", keep=0.7)
    col, h, r = tiles(cream, 1024, 1024, 3.2, 3.2, 2, 2, joint=6, bevel=4, depth=1.5, grout="#c9a24a", r_face=0.08, r_grout=0.25,
                      jitter=0.02, edge_light=0.04, crease=0.04, rot=False)
    y, x = np.mgrid[0:1024, 0:1024]
    dx, dy = np.minimum(x % 512, 512 - x % 512), np.minimum(y % 512, 512 - y % 512)
    band_ = np.minimum(dx, dy) < 22
    col = np.where(band_[..., None], black, col)
    gilt = rgb("#d2a94c")
    edge = (np.abs(np.minimum(dx, dy) - 24) < 2)
    diamond = (dx + dy < 46) & (dx + dy > 0)
    col = np.where((edge & ~diamond)[..., None], gilt * (0.9 + 0.2 * noise(1024, 1024, 8))[..., None], col)
    col = np.where(diamond[..., None], gilt * (0.85 + 0.3 * noise(1024, 1024, 5))[..., None], col)
    r = np.where(diamond | edge, 0.22, r)
    return np.clip(col, 0, 1), h, r


@surface("teak_deck", (1024, 1024), (2.4, 2.4), grid=(8, 0), var=(0.09, 0.04, 0.12), npx=512)
def teak_deck():
    f = face("wood", keep=0.5)
    col, h, r = planks(f, 1024, 1024, 2.4, 2.4, 8, lengths=(1.1, 2.2), joint=12, bevel=12, depth=6, grout="#1f130c", r_face=0.32,
                       tones=["#a8774e", "#94633f", "#bd8d62", "#85573a", "#b1825a", "#9f6f49"], jitter=0.09, nails=True)
    # (turned: the boards run across the screen)
    return np.rot90(col).copy(), np.rot90(h).copy(), np.rot90(r).copy()


def flagging(face_, W, H, mw, mh, joint, bevel, depth, grout, r_face, tones, jitter):
    """Crazy paving in rows: courses of random height, each cut into slabs of random width, edges wandering (never a honeycomb)."""
    col = np.zeros((H, W, 3), np.float32) + rgb(grout)
    col *= (0.8 + 0.4 * noise(H, W, 5))[..., None]
    height = np.zeros((H, W), np.float32)
    rough = np.zeros((H, W), np.float32) + 0.95
    pxm = W / (mw * 1000)
    wander = (noise(H, W, 34, seed=21) - 0.5) * 60 + (noise(H, W, 9, seed=22) - 0.5) * 14  # mm
    heights = []
    while sum(heights) < H - 120:
        heights.append(int(rng.uniform(0.5, 0.95) * 1000 * pxm))
    heights = (np.array(heights) * H / sum(heights)).astype(int)
    heights[-1] = H - heights[:-1].sum()
    y0 = 0
    for h in heights:
        x, start = 0, int(rng.integers(W))
        while x < W:
            w = int(rng.uniform(0.45, 1.25) * 1000 * pxm)
            if W - x - w < 0.45 * 1000 * pxm:
                w = W - x
            yy, xx = np.mgrid[-30 : h + 30, -30 : w + 30].astype(np.float32)
            ys, xs = (np.arange(-30, h + 30) + y0) % H, (np.arange(-30, w + 30) + start + x) % W
            ix = np.ix_(ys, xs)
            dx = np.minimum(xx + 0.5, w - xx - 0.5) / pxm - joint / 2
            dy = np.minimum(yy + 0.5, h - yy - 0.5) / pxm - joint / 2
            r = bevel * 2.2
            corner = np.sqrt(np.maximum(r - dx, 0) ** 2 + np.maximum(r - dy, 0) ** 2)
            d = np.where((dx < r) & (dy < r), r - corner, np.minimum(dx, dy)) + wander[ix] * 0.45
            inside = np.clip(d * pxm + 0.5, 0, 1)
            t = np.clip(d / bevel, 0, 1)
            piece = sample(face_, h + 60, w + 60)
            piece = tint(piece, tones[int(rng.integers(len(tones)))], 0.7) * (1 + float(rng.uniform(-jitter, jitter)))
            piece = piece * (1 + 0.12 * np.clip(1 - np.abs(t - 0.7) * 2, 0, 1) - 0.22 * np.clip(1 - d / (bevel * 0.5), 0, 1))[..., None]
            k = inside[..., None]
            col[ix] = col[ix] * (1 - k) + np.clip(piece, 0, 1) * k
            height[ix] = np.maximum(height[ix], (depth * np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)) + lum(piece) * 3) * inside)
            rough[ix] = rough[ix] * (1 - inside) + (r_face + (lum(piece) - 0.5) * 0.1) * inside
            x += w
        y0 += h
    return col, height, rough


@surface("herringbone", (1024, 1024), (3.6, 3.6), grid=(12, 12), var=(0.03, 0.02, 0.1), npx=512)
def herringbone():
    """Golden sandstone blocks, two to one, laid in a herringbone (a period of four cells, twelve to the picture)."""
    f = face("stone", keep=0.3)
    W, n = 1024, 12
    col = np.zeros((W, W, 3), np.float32) + rgb("#8c6b3e")
    col *= (0.85 + 0.3 * noise(W, W, 5))[..., None]
    height, rough = np.zeros((W, W), np.float32), np.zeros((W, W), np.float32) + 0.95
    pxm = W / 3600
    joint, bevel, depth = 11, 16, 8
    tones = ["#d9b06a", "#d2a761", "#e0ba76", "#c99d5a", "#dcb470"]
    edge = lambda k: round(k * W / n)
    for j in range(n):
        for i in range(n):
            m = (i - j) % 4
            if m == 0:
                x0, y0, w, h = edge(i), edge(j), edge(i + 2) - edge(i), edge(j + 1) - edge(j)
            elif m == 3:
                x0, y0, w, h = edge(i), edge(j), edge(i + 1) - edge(i), edge(j + 2) - edge(j)
            else:
                continue
            yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
            dx = np.minimum(xx + 0.5, w - xx - 0.5) / pxm - joint / 2
            dy = np.minimum(yy + 0.5, h - yy - 0.5) / pxm - joint / 2
            r = bevel * 1.5
            corner = np.sqrt(np.maximum(r - dx, 0) ** 2 + np.maximum(r - dy, 0) ** 2)
            d = np.where((dx < r) & (dy < r), r - corner, np.minimum(dx, dy))
            inside = np.clip(d * pxm + 0.5, 0, 1)
            t = np.clip(d / bevel, 0, 1)
            piece = tint(sample(f, h, w), tones[int(rng.integers(len(tones)))], 0.72) * (1 + float(rng.uniform(-0.05, 0.05)))
            piece = piece * (1 + 0.1 * np.clip(1 - np.abs(t - 0.7) * 2, 0, 1) - 0.18 * np.clip(1 - d / (bevel * 0.5), 0, 1))[..., None]
            ix = np.ix_(np.arange(y0, y0 + h) % W, np.arange(x0, x0 + w) % W)
            k = inside[..., None]
            col[ix] = col[ix] * (1 - k) + np.clip(piece, 0, 1) * k
            height[ix] = np.maximum(height[ix], (depth * np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)) + lum(piece) * 2) * inside)
            rough[ix] = rough[ix] * (1 - inside) + 0.66 * inside
    return col, height, rough


@surface("travertine_big", (1024, 1024), (3.2, 3.2), grid=(4, 4), var=(0.05, 0.035, 0.1), npx=512)
def travertine_big():
    # (80 cm slabs, each its own warmth, the stone's soft veins showing, rounded darker joints)
    f = face("travertine", keep=0.65)
    return tiles(f, 1024, 1024, 3.2, 3.2, 4, 4, joint=14, bevel=20, depth=7, grout="#8a6c44", r_face=0.45, jitter=0.035,
                 edge_light=0.12, crease=0.2, rot=False, wobble=2.0,
                 tones=["#d8b783", "#cfa972", "#e2c696", "#c9a577", "#dcbc8a", "#d3ae7e"])


@surface("ice_flags", (1024, 1024), (3.6, 3.6), var=(0.04, 0.02, 0.12), npx=512)
def ice_flags():
    c, h, r = flagging(face("stone", keep=0.3), 1024, 1024, 3.6, 3.6, 22, 24, 9, "#c9dcf2", 0.14,
                       ["#3a5380", "#344a74", "#45608c", "#2f446c"], 0.05)
    frost = noise(1024, 1024, 50)
    c = mix(c, rgb("#b9d4f6"), np.clip((frost - 0.62) * 0.4, 0, 0.07)[..., None])
    # (an even glaze on the slabs: blotches of roughness broke the low sun into leopard spots; the joints stay rough)
    return c, h, np.clip(np.where(r < 0.6, 0.2 + (r - 0.2) * 0.06 + (frost - 0.5) * 0.04, r), 0.07, 0.85)


# the detail every flat-coloured thing gets (dressed.mjs's matte, satin, gloss, metal, leaf): R and G the slope of fine brushwork,
# B its lights and darks; one small picture, mapped by the box in the shader
def detail():
    n = 512
    strokes = ndimage.gaussian_filter(np.random.default_rng(5).random((n, n)), (1.2, 7), mode="wrap")
    fine = ndimage.gaussian_filter(np.random.default_rng(6).random((n, n)), 1.4, mode="wrap")
    soft = noise(n, n, 40, seed=7)
    blot = noise(n, n, 14, seed=8)

    def norm(a):
        a = a - a.mean()
        return a / a.std()

    h = norm(strokes) * 0.7 + norm(fine) * 0.25 + norm(blot) * 0.2
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5
    dy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * 0.5
    v = norm(soft) * 0.5 + norm(blot) * 0.35 + norm(strokes) * 0.3
    out = np.stack([0.5 - dx * 0.4, 0.5 - dy * 0.4, 0.5 + v * 0.17], -1)
    resize(out, n, n).save(os.path.join(OUT, "detail.webp"), quality=92, method=6)


# ---- decals: each venue's floor pictures in one atlas (surface-designs.mjs `decals`), cells left to right, top to bottom ------------
def cut(name, key, size):
    """A decal's picture: "circle" cuts a round medallion out of its black ground; "magenta" keys a magenta ground away."""
    a = load(name, 1024)
    if key == "circle":
        ys, xs = np.nonzero(ndimage.binary_opening(lum(a) > 0.12, iterations=3))
        box = (xs.min(), ys.min(), xs.max(), ys.max())
        a = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).crop(box).resize((size, size), Image.LANCZOS), np.float32) / 255
        y, x = (np.mgrid[0:size, 0:size] + 0.5) / (size / 2) - 1
        return a, np.clip((0.992 - np.hypot(x, y)) * (size / 2), 0, 1)
    pink = np.minimum(a[..., 0], a[..., 2]) - a[..., 1]
    alpha = 1 - np.clip((pink - 0.18) * 4, 0, 1)
    alpha = ndimage.grey_erosion(alpha, size=3)
    spill = np.clip(pink, 0, None) * (alpha < 0.999)
    a = np.clip(a - np.stack([spill, spill * 0, spill], -1), 0, 1)
    ys, xs = np.nonzero(alpha > 0.5)
    box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    w, h = box[2] - box[0], box[3] - box[1]
    k = size * 0.98 / max(w, h)
    rgba = Image.fromarray((np.dstack([a, alpha]) * 255 + 0.5).astype(np.uint8), "RGBA").crop(box)
    rgba = rgba.resize((max(1, int(w * k)), max(1, int(h * k))), Image.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.paste(rgba, ((size - rgba.width) // 2, (size - rgba.height) // 2))
    out = np.asarray(canvas, np.float32) / 255
    return out[..., :3], out[..., 3]


def atlas(file, cols, rows, cells, size=512, soften=0.0):
    """`cells`: per cell (source name, key) or a function returning (colour, alpha)."""
    out = np.zeros((rows * size, cols * size, 4), np.float32)
    for i, c in enumerate(cells):
        if c is None:
            continue
        if callable(c):
            col, alpha = c(size)  # (may be wider than a cell)
        elif not os.path.exists(os.path.join(SRC, c[0] + "-1.png")):
            return
        else:
            col, alpha = cut(c[0], c[1], size)
        if soften:
            # (inlaid rubber: a tone softer, scuffed here and there)
            col = mix(col, np.array([0.95, 0.91, 0.84], np.float32), soften)
            scuff = np.clip((noise(col.shape[0], col.shape[1], 22, seed=31 + i) - 0.68) * 4, 0, 1) * noise(col.shape[0], col.shape[1], 2, seed=9)
            col = mix(col, np.array([0.96, 0.93, 0.87], np.float32), scuff[..., None] * 0.8)
        y, x = i // cols, i % cols
        if col.shape[1] > size:  # (a picture as wide as the atlas)
            out[y * size : (y + 1) * size, x * size : x * size + col.shape[1]] = np.dstack([col, alpha])
            continue
        out[y * size : (y + 1) * size, x * size : (x + 1) * size] = np.dstack([col, alpha])
    # (colour bled into the clear parts, so no dark fringe at any mip)
    clear = out[..., 3] < 0.02
    _, idx = ndimage.distance_transform_edt(clear, return_indices=True)
    out[..., :3] = out[..., :3][idx[0], idx[1]]
    Image.fromarray((out * 255 + 0.5).astype(np.uint8), "RGBA").save(os.path.join(OUT, file + ".webp"), quality=88, method=6, exact=True)
    print("atlas", file)


def path(size):
    """One winding path of three rubber bands (sea, foam, sand) along the near side, running into a hopscotch of eight."""
    from PIL import ImageDraw, ImageFont

    n = 2
    W, H = size * 4 * n, size * n
    mx, my = 22.0, 2.8  # metres the picture covers (surface-designs.mjs)
    px, py = W / mx, H / my
    ss = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(ss)
    xs = np.linspace(0.4, 15.4, 500)
    centre = 1.4 + 0.55 * np.sin(xs * 0.75) * np.clip((15.4 - xs) / 3, 0, 1)
    for off, wide, colour in ((0, 1.25, "#f2dfb8"), (0, 0.92, "#f8f4e8"), (0, 0.7, "#6fc3d8"), (0, 0.26, "#a8dde6")):
        for x, y in zip(xs, centre):
            r = wide / 2
            d.ellipse([(x - r) * px, (y + off - r) * py, (x + r) * px, (y + off + r) * py], fill=colour)
    for x, y in zip(xs[::14], centre[::14]):
        d.ellipse([(x - 0.07) * px, (y - 0.05) * py, (x + 0.07) * px, (y + 0.05) * py], fill="#f8f4e8")
    font = ImageFont.truetype(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../godot/tools/blender/fonts/BarlowCondensed-Black.ttf"), int(0.5 * py))
    colours = ["#ee9a88", "#f4c566", "#7cc7d3", "#9fd08f", "#c7a6dc", "#ee9a88", "#7cc7d3", "#f4c566"]
    x = 15.9
    cells = [(1,), (2,), (3, 4), (5,), (6, 7), (8,)]
    for row in cells:
        for k, num in enumerate(row):
            y = 1.4 + (0 if len(row) == 1 else (-0.46 if k == 0 else 0.46))
            box = [(x - 0.44) * px, (y - 0.43) * py, (x + 0.44) * px, (y + 0.43) * py]
            d.rounded_rectangle(box, radius=0.14 * py, fill=colours[num - 1], outline="#fbf7ec", width=int(0.06 * py))
            digit = Image.new("RGBA", (int(0.6 * py), int(0.6 * py)), (0, 0, 0, 0))
            ImageDraw.Draw(digit).text((digit.width / 2, digit.height / 2), str(num), font=font, fill="#fbf7ec", anchor="mm")
            digit = digit.rotate(-90).resize((int(0.6 * px), int(0.6 * py)))
            ss.alpha_composite(digit, (int((x - 0.3) * px), int((y - 0.3) * py)))
        x += 0.94
    out = np.asarray(ss.resize((size * 4, size), Image.LANCZOS), np.float32) / 255
    return out[..., :3], out[..., 3]


def decals():
    atlas("decals_club", 2, 1, [("medal_anchor", "circle"), ("medal_compass", "circle")])
    atlas("decals_lagoon", 2, 1, [("d_carved_turtle", "magenta"), ("d_compass_brass", "circle")])
    atlas("decals_aquatic", 1, 1, [("d_crest", "circle")])
    atlas("decals_kids", 4, 2, [path, None, None, None, ("d_octopus", "magenta"), ("d_turtle", "magenta"), ("d_sun", "magenta"),
                                ("d_fish", "magenta")], soften=0.16)
    atlas("decals_dive", 1, 1, [("d_rosette_dive", "circle")])
    atlas("decals_arena", 1, 1, [("d_rosette_arena", "circle")])
    atlas("decals_river", 2, 1, [("d_idol", "magenta"), ("d_rosette_dive", "circle")])
    atlas("decals_wave", 1, 1, [("d_sunburst", "circle")])
    atlas("decals_cruise", 1, 1, [("d_compass_brass", "circle")])


def main():
    global wob
    wob = np.stack([noise(1024, 1024, 40, seed=3)] * 3, -1).astype(np.float32)
    path = os.path.join(OUT, "manifest.json")
    manifest = json.load(open(path))["sets"] if os.path.exists(path) else {}
    for name, s in SETS.items():
        if ONLY and name not in ONLY:
            continue
        global rng
        rng = np.random.default_rng(abs(hash_(name)))
        col, height, rough = s["fn"]()
        W, H = s["px"]
        mw, mh = s["metres"]
        if col.shape[:2] != (H, W):
            col = np.asarray(resize(col, W, H), np.float32) / 255
        nW, nH = (s["npx"] or min(512, W)), None
        nH = max(64, round(nW * H / W))
        hh = height
        n = normal_from(hh, mw, mh, s["ns"])
        rw = min(s["rpx"], W)
        rh = max(64, round(rw * H / W))
        resize(col, W, H).save(os.path.join(OUT, name + "_c.webp"), quality=86, method=6)
        resize(n, nW, nH).save(os.path.join(OUT, name + "_n.webp"), quality=90, method=6)
        resize(np.clip(rough, 0.02, 1), rw, rh).save(os.path.join(OUT, name + "_r.webp"), quality=85, method=6)
        r = np.clip(rough, 0.02, 1)
        manifest[name] = {
            "size": [W, H],
            "metres": [mw, mh],
            "grid": list(s["grid"]),
            "rough": [round(float(np.percentile(r, 5)), 2), round(float(np.percentile(r, 95)), 2)],
            "var": list(s["var"]),
            "wet": list(s["wet"]),
            "mean": "#%02x%02x%02x" % tuple(int(v * 255) for v in col.reshape(-1, 3).mean(0)),
        }
        print("built", name)
    if not ONLY or "detail" in ONLY:
        detail()
    if not ONLY or "decals" in ONLY:
        decals()
    json.dump({"made": "tools/art/surfaces/build.py", "detail": "detail.webp", "sets": manifest}, open(path, "w"), indent=1)


def hash_(s):
    h = 2166136261
    for c in s.encode():
        h = ((h ^ c) * 16777619) % (2**32)
    return h


main()
