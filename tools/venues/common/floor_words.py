"""The words painted on the floors of the Jumping Pool, the Rooftop Pool and the Cruise Ship (and Splash Park's and the
Sunset Lagoon's board by lane 5, at the end: `turn_board`), mended in the shipped pictures
(26 December 2026: the venues' `stencil_paint` took the letters' rows upside down, so every word was mirrored in the game). Only
dist/assets/<venue>-club/floor_paint.webp changes, saved losslessly, so every pixel away from the words is the one it was. The
old word is taken off with the paint beside it and laid again the right way round, from the same stencil (Barlow Condensed
Black), colour and strength. Run once; a picture already mended is left alone. The venues' shell.py are right too, so a rebuild
says the same.

    python3 tools/venues/common/floor_words.py          (Pillow, numpy, scipy)
"""

import math, os

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
FONT = os.path.join(REPO, "godot", "tools", "blender", "fonts", "BarlowCondensed-Black.ttf")
PI = math.pi


def words_picture(text, W, H, box, size):
    """A stencil of the venues' signs.py: dark letters on white, as large as the box takes."""
    img = Image.new("L", (W, H), 255)
    d = ImageDraw.Draw(img)
    x0, y0, x1, y1 = box
    while size > 12:
        l, t, r, b = d.textbbox((0, 0), text, font=ImageFont.truetype(FONT, size))
        if r - l <= x1 - x0 and b - t <= (y1 - y0) * 1.05:
            break
        size -= 2
    f = ImageFont.truetype(FONT, size)
    l, t, r, b = d.textbbox((0, 0), text, font=f)
    d.text(((x0 + x1 - (r - l)) / 2 - l, (y0 + y1 - (b - t)) / 2 - t), text, font=f, fill=0)
    return img


def stencil(text, W=1024, H=200, pad=(20, 14), size=160):
    return words_picture(text, W, H, (pad[0], pad[1], W - pad[0], H - pad[1]), size)


def no_diving():
    """The Cruise Ship's plate: a frame and the words (its signs.py `depth`)."""
    img = words_picture("NO DIVING", 320, 160, (20, 16, 300, 144), 120)
    ImageDraw.Draw(img).rectangle((6, 6, 313, 153), outline=20, width=6)
    return img


def places():
    """Every painted word: (picture, width, height, colour, strength, where it was, where it goes), each place as (x, z, turn)."""
    dive, roof, cruise = [], [], []
    deck_ink, red = (0.14, 0.25, 0.37), (0.75, 0.13, 0.15)
    for s in (-1, 1):
        for x in (-1.7, 1.7):
            at = (x, s * 13.6, PI / 2)
            dive.append((stencil("DIVERS QUEUE HERE"), 2.6, 0.5, deck_ink, 0.6, at, at))
        x = s * (5.95 + 0.75)  # (moved clear of the deck's mosaic band)
        dive.append((stencil("DEEP WATER · 4.2 m"), 3.0, 0.58, deck_ink, 0.65, (x, 0.0, PI / 2 if s < 0 else -PI / 2), (s * (5.95 + 1.2), 0.0 if s > 0 else 1.0, PI / 2)))
    for s in (-1, 1):
        turn = 0.0 if s < 0 else PI
        # (a pale gold: the old one was lost on the dark teak)
        roof.append((stencil("SKY POOL · 57", H=220), 3.2, 0.68, (0.95, 0.84, 0.56), 0.75,
                     (-6.2, s * 13.95, turn), (-6.2, s * 12.95, turn)))  # (onto the teak)
        z = s * (10.2 + 0.35 + 0.75)
        roof.append((stencil("MIND THE EDGE"), 2.0, 0.4, (0.72, 0.16, 0.12), 0.7,
                     ((3.7 + 4.95) / 2 - 0.15, z, turn), (4.95 - 1.1, s * (10.2 + 0.35 + 1.8), turn)))  # (whole, on the teak)
    cruise.append((stencil("LIDO DECK 14", pad=(24, 16), size=150), 5.2, 1.0, (0.11, 0.2, 0.34), 0.85, (-4.65, 12.6, 0.0), (-4.65, 12.6, PI)))
    for s in (-1, 1):
        for x in (-1.6, 6.8):
            at = (x, s * (8.3 + 0.3 + 0.55), PI if s > 0 else 0.0)
            # (beyond the mosaic band; on the blocks' side between the two blocks, not under one)
            goes = (0.0 if s < 0 and x < 0 else x, s * (8.3 + 0.3 + 1.5), at[2])
            cruise.append((no_diving(), 1.2, 0.6, red, 0.85, at, goes))
    return {"dive": dive, "roof": roof, "cruise": cruise}


# the venues' floor paint: where the picture lies (their kit.py PAINT), the noise the ink is worn by, and what lies over the paint
VENUE = {
    "dive": dict(x0=-11.0, z0=-17.2, span=34.4, worn=0.8),
    "roof": dict(x0=-15.6, z0=-17.4, span=34.8, worn=0.8, carpet=(-6.9, -5.5, 13.5, 16.6)),
    "cruise": dict(x0=-16.2, z0=-16.8, span=34.4, worn=0.75),
}


def noise(WX, WZ, P, scale, seed, octaves=3):
    """The shells' `vnoise`."""
    out = np.zeros_like(WX)
    amp, tot = 1.0, 0.0
    r = np.random.default_rng(seed)
    for o in range(octaves):
        n = int(P["span"] / scale * 2**o) + 2
        grid = r.random((n, n)).astype(np.float32)
        u = (WX - P["x0"]) / P["span"] * (n - 1)
        v = (WZ - P["z0"]) / P["span"] * (n - 1)
        i, j = np.floor(u).astype(int), np.floor(v).astype(int)
        fu, fv = u - i, v - j
        fu, fv = fu * fu * (3 - 2 * fu), fv * fv * (3 - 2 * fv)
        i1, j1 = np.clip(i + 1, 0, n - 1), np.clip(j + 1, 0, n - 1)
        a = grid[j, i] * (1 - fu) + grid[j, i1] * fu
        b = grid[j1, i] * (1 - fu) + grid[j1, i1] * fu
        out += amp * (a * (1 - fv) + b * fv)
        tot += amp
        amp *= 0.5
    return out / tot


def ink(WX, WZ, picture, at, w, h, mirrored=False, soft=0.0):
    """How dark the stencil is at each point of the floor: `mirrored`, as it was painted before."""
    lum = np.asarray(picture, np.float32)[::-1] / 255.0  # (rows bottom to top, as Blender holds them)
    ih, iw = lum.shape
    if soft:  # (a floor pixel is several of the stencil's: smoothed first, so the small letters come out whole)
        lum = ndimage.gaussian_filter(lum, soft * iw / (w / (WX[0, 1] - WX[0, 0])))
    cx, cz, turn = at
    dx, dz = WX - cx, WZ - cz
    c, s = math.cos(turn), math.sin(turn)
    u = (dx * c + dz * s) / w + 0.5
    v = (-dx * s + dz * c) / h * (1 if mirrored else -1) + 0.5
    inside = (u > 0) & (u < 1) & (v > 0) & (v < 1)
    ui = np.clip((u * (iw - 1)).astype(int), 0, iw - 1)
    vi = np.clip((v * (ih - 1)).astype(int), 0, ih - 1)
    return np.clip(((1 - lum[vi, ui]) * inside - 0.25) * 2.0, 0, 1)


def fill(layers, mask):
    """The masked pixels from the paint round them (a smooth fill), in every layer."""
    near = ndimage.distance_transform_edt(mask, return_distances=False, return_indices=True)
    for a in layers:
        a[mask] = a[near[0][mask], near[1][mask]]
        for _ in range(200):
            around = (np.roll(a, 1, 0) + np.roll(a, -1, 0) + np.roll(a, 1, 1) + np.roll(a, -1, 1)) / 4
            a[mask] = around[mask]


def fill_along_z(layers, mask):
    """The masked pixels from above and below, so what runs down the picture (the carpet's gold edge) stays."""
    rows = np.arange(mask.shape[0])
    for col in np.nonzero(mask.any(axis=0))[0]:
        m = mask[:, col]
        for a in layers:
            a[m, col] = np.interp(rows[m], rows[~m], a[~m, col])


def mend(venue, words):
    P = VENUE[venue]
    path = os.path.join(REPO, "dist", "assets", venue + "-club", "floor_paint.webp")
    px = np.array(Image.open(path).convert("RGBA"))
    size = px.shape[0]
    xs = P["x0"] + (np.arange(size) + 0.5) / size * P["span"]
    zs = P["z0"] + (np.arange(size) + 0.5) / size * P["span"]
    A = px[..., 3].astype(np.float32) / 255
    layers = [px[..., k].astype(np.float32) / 255 * A for k in range(3)] + [A.copy()]  # (premultiplied)
    worn = P["worn"]
    jobs = []
    for picture, w, h, colour, strength, was, goes in words:
        reach = max(w, h) / 2 + 0.3
        box = []
        for at in (was, goes):
            box.append((np.searchsorted(xs, at[0] - reach), np.searchsorted(xs, at[0] + reach),
                        np.searchsorted(zs, at[1] - reach), np.searchsorted(zs, at[1] + reach)))
        jobs.append((picture, w, h, colour, strength, was, goes, box))

    def grid(b):
        return np.meshgrid(xs[b[0] : b[1]], zs[b[2] : b[3]])

    # already mended? Then the paint is where the word goes, not where it was.
    old_score = new_score = 0.0
    for picture, w, h, colour, strength, was, goes, box in jobs:
        for b in box:
            X, Z = grid(b)
            old = ink(X, Z, picture, was, w, h, True) > 0.8
            new = ink(X, Z, picture, goes, w, h) > 0.8
            a = A[b[2] : b[3], b[0] : b[1]]
            if (old & ~new).any() and (new & ~old).any():
                old_score += a[old & ~new].mean()
                new_score += a[new & ~old].mean()
    if new_score > old_score:
        print(venue, "is mended already")
        return
    changed = np.zeros(A.shape, bool)
    # every old word off first, then every new one on
    for picture, w, h, colour, strength, was, goes, box in jobs:
        b = box[0]
        X, Z = grid(b)
        mask = ndimage.binary_dilation(ink(X, Z, picture, was, w, h, True) > 0, iterations=6)
        under = np.zeros_like(mask)
        if "carpet" in P:
            x0, x1, z0, z1 = P["carpet"]
            under = mask & (X > x0 - 0.05) & (X < x1 + 0.05) & (Z > z0 - 0.05) & (Z < z1)
        views = [a[b[2] : b[3], b[0] : b[1]] for a in layers]
        if under.any():  # (first: the rest is filled from what is round it)
            fill_along_z(views, under)
        if (mask & ~under).any():
            fill(views, mask & ~under)
        changed[b[2] : b[3], b[0] : b[1]] |= mask
    for picture, w, h, colour, strength, was, goes, box in jobs:
        b = box[1]
        X, Z = grid(b)
        a = ink(X, Z, picture, goes, w, h, soft=0.35) * strength * (worn + (1 - worn) * noise(X, Z, P, 0.25, 5))
        views = [layer[b[2] : b[3], b[0] : b[1]] for layer in layers]
        for k in range(3):
            views[k][:] = colour[k] * a + views[k] * (1 - a)
        views[3][:] = a + views[3] * (1 - a)
        changed[b[2] : b[3], b[0] : b[1]] |= a > 0
    alpha = layers[3]
    out = px.copy()
    for k in range(3):
        out[..., k][changed] = np.round(np.clip(layers[k][changed] / np.maximum(alpha[changed], 1e-4), 0, 1) * 255)
    out[..., 3][changed] = np.round(np.clip(alpha[changed], 0, 1) * 255)
    Image.fromarray(out, "RGBA").save(path, "WEBP", lossless=True, method=6, exact=True)
    print(venue, "mended:", len(jobs), "words,", int(changed.sum()), "pixels,", os.path.getsize(path), "bytes")


def hazard_board():
    """Splash Park's and the Lagoon's board on the deck (their signs.py `splash_zone`), its two colours as light and dark."""
    W, H = 1024, 256
    img = Image.new("L", (W, H), 200)
    d = ImageDraw.Draw(img)
    for x in range(-H, W + H, 64):
        d.polygon([(x, 0), (x + 32, 0), (x + 32 + H, H), (x + H, H)], fill=30)
    d.rectangle((40, 40, W - 40, H - 40), fill=200)
    f = ImageFont.truetype(FONT, 100)
    words = "SPLASH ZONE · LANE 5"
    l, t, r, b = d.textbbox((0, 0), words, font=f)
    d.text(((W - (r - l)) / 2 - l, (H - (b - t)) / 2 - t), words, font=f, fill=30)
    return img


def turn_board(venue):
    """The board by lane 5 read upside down from the player's camera (which looks from -x): turned half round where it lies
    (x 12.35, z -9.4, 4.6 m along z by 1.15 m), pixel for pixel. It stays as it is when it already reads."""
    path = os.path.join(REPO, "dist", "assets", venue, "floor_paint.webp")
    px = np.array(Image.open(path).convert("RGBA"))
    k = px.shape[0] / 34.4  # (their kit.py PAINT: x0 -16.6, z0 -17.2, span 34.4)
    col, row = int((12.35 + 16.6) * k), int((-9.4 + 17.2) * k)
    near = px[row - 160 : row + 160, col - 60 : col + 60, 3] > 0
    ys, xs = np.nonzero(near)
    box = (slice(row - 160 + ys.min(), row - 160 + ys.max() + 1), slice(col - 60 + xs.min(), col - 60 + xs.max() + 1))
    there = px[box]
    h, w = there.shape[:2]
    # upright for the player: the letters' tops toward +x (the picture's right), running toward +z (its foot)
    want = np.asarray(hazard_board().rotate(-90, expand=True).resize((w, h), Image.LANCZOS), np.float32)
    want -= want.mean()
    seen = there[..., :3].astype(np.float32).mean(axis=2)
    seen -= seen.mean()
    if (seen * want).sum() > (seen[::-1, ::-1] * want).sum():
        print(venue, "board reads already")
        return
    px[box] = there[::-1, ::-1].copy()
    Image.fromarray(px, "RGBA").save(path, "WEBP", lossless=True, method=6, exact=True)
    print(venue, "board turned:", w, "x", h, "pixels,", os.path.getsize(path), "bytes")


if __name__ == "__main__":
    for venue, words in places().items():
        mend(venue, words)
    for venue in ("splash", "lagoon"):
        turn_board(venue)
