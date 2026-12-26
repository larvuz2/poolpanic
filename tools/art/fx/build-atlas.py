#!/usr/bin/env python3
"""The effects' atlas (dist/assets/fx/atlas.webp, 2048 x 512: 8 x 2 cells of 256), from the painted sheet `sheet.webp` (16 white
sprites on black, fal google/nano-banana-3, 26 December 2026) and a few shapes drawn here. Every cell is white and grey with a real
alpha: the game tints it. `/usr/bin/python3 tools/art/fx/build-atlas.py` from the repository's root.
Cells (dist/scene/effects.mjs CELL, in this order): drop bead sheet foam mist puff star twinkle heart sweat anger bubble crown ring
splat glow."""
import os
import numpy as np
from PIL import Image
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "../../../dist/assets/fx/atlas.webp")
CELL, COLS = 256, 8
SOFT = {4, 15}  # (alpha is the light itself: mist and glow)
OPEN = {3, 10, 13}  # (holes between the parts stay holes)


def cut(sheet, i):
    """Cell i of the painted 4 x 4, grey, cropped to what is in it and centred in a square with a margin."""
    s = sheet.width // 4
    g = np.asarray(sheet.crop((i % 4 * s, i // 4 * s, i % 4 * s + s, i // 4 * s + s)), np.float32)
    g = np.clip(g - 4, 0, 255)
    ys, xs = np.nonzero(g > (6 if i in SOFT else 30))
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    part = g[y0:y1, x0:x1]
    side = int(max(part.shape) * 1.1)
    out = np.zeros((side, side), np.float32)
    oy, ox = (side - part.shape[0]) // 2, (side - part.shape[1]) // 2
    out[oy : oy + part.shape[0], ox : ox + part.shape[1]] = part
    return out


def rgba(grey, i):
    if i in SOFT:
        a = grey / max(1.0, np.percentile(grey[grey > 6], 99.5))
        lum = np.full_like(grey, 255)
    else:
        solid = grey > 34
        if i not in OPEN:
            solid = ndimage.binary_fill_holes(solid)
        solid = ndimage.binary_opening(solid, iterations=1)
        a = ndimage.gaussian_filter(solid.astype(np.float32), 1.2)
        # the colour is the painted grey, lifted: white at the lights, a soft grey in the shade; the edge takes its neighbours'
        lum = np.clip(95 + (grey - 60) * 0.95, 95, 255)
        near = ndimage.distance_transform_edt(~ndimage.binary_erosion(solid, iterations=3), return_distances=False, return_indices=True)
        lum = lum[near[0], near[1]]
        if i == 11:  # a soap bubble is a skin: nearly empty in the middle
            a = a * np.clip((grey - 40) / 170, 0.16, 1)
    px = np.dstack([lum, lum, lum, np.clip(a, 0, 1) * 255]).astype(np.uint8)
    return Image.fromarray(px, "RGBA").resize((CELL, CELL), Image.LANCZOS)


def main():
    sheet = Image.open(os.path.join(HERE, "sheet.webp")).convert("L")
    atlas = Image.new("RGBA", (CELL * COLS, CELL * 2), (255, 255, 255, 0))
    for i in range(16):
        atlas.paste(rgba(cut(sheet, i), i), (i % COLS * CELL, i // COLS * CELL))
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    atlas.save(OUT, quality=88, alpha_quality=95, method=6, exact=True)
    print(OUT, os.path.getsize(OUT) // 1024, "KB")
    bg = Image.new("RGBA", atlas.size, (30, 90, 140, 255))
    bg.alpha_composite(atlas)
    if os.environ.get("PREVIEW"):
        bg.convert("RGB").save(os.environ["PREVIEW"])


main()
