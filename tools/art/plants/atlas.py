#!/usr/bin/env python3
"""The plant library's leaf atlas (dist/assets/plants/leaves.webp, 2048 px, 4 × 4 cells of 512): the sixteen painted leaf clumps of
dist/scene/plants.mjs, from four pictures made once on fal (GPT Image 2.5, a transparent background; the prompts are in
prompts.json beside this script, made with tools/art/fal.mjs). Each clump is cut to its own box, centred in its cell with a margin
(mip levels never bleed into the next), and the colour of the leaves is bled out into the clear pixels round them, so a thin edge
never fringes pale.

    /usr/bin/python3 tools/art/plants/atlas.py <folder of a-1.png … d-1.png>
"""

import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage

CELL, SIZE, MARGIN = 512, 2048, 12
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "../../../dist/assets/plants/leaves.webp")
# the cells in the order plants.mjs reads them (CELLS), row by row: sheet letter, quadrant (column, row)
ORDER = [
    ("a", 0, 0), ("a", 1, 0), ("b", 0, 0), ("b", 1, 0),
    ("a", 0, 1), ("a", 1, 1), ("b", 0, 1), ("b", 1, 1),
    ("c", 0, 0), ("c", 1, 0), ("d", 0, 0), ("d", 1, 0),
    ("c", 0, 1), ("c", 1, 1), ("d", 0, 1), ("d", 1, 1),
]


def main(folder):
    sheets = {k: Image.open(os.path.join(folder, k + "-1.png")).convert("RGBA") for k in "abcd"}
    atlas = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    for i, (k, qx, qy) in enumerate(ORDER):
        s = sheets[k]
        w, h = s.width // 2, s.height // 2
        q = np.array(s.crop((qx * w, qy * h, (qx + 1) * w, (qy + 1) * h)))
        # (only the clump itself: specks of a neighbour at the quadrant's edge go)
        lab, n = ndimage.label(q[..., 3] > 40)
        if n:
            sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
            keep = np.isin(lab, 1 + np.flatnonzero(sizes > sizes.max() * 0.02))
            q[..., 3] = np.where(ndimage.binary_dilation(keep, iterations=3), q[..., 3], 0)
        ys, xs = np.nonzero(q[..., 3] > 40)
        clump = Image.fromarray(q).crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
        side = max(clump.width, clump.height)
        square = Image.new("RGBA", (side, side), (0, 0, 0, 0))
        square.paste(clump, ((side - clump.width) // 2, (side - clump.height) // 2))
        inner = CELL - 2 * MARGIN
        atlas.paste(square.resize((inner, inner), Image.LANCZOS), ((i % 4) * CELL + MARGIN, (i // 4) * CELL + MARGIN))
    a = np.array(atlas)
    solid = a[..., 3] > 160
    # the nearest solid pixel's colour under every clear or faint one, cell by cell
    for i in range(16):
        x, y = (i % 4) * CELL, (i // 4) * CELL
        c, m = a[y : y + CELL, x : x + CELL], solid[y : y + CELL, x : x + CELL]
        idx = ndimage.distance_transform_edt(~m, return_distances=False, return_indices=True)
        c[..., :3] = c[..., :3][idx[0], idx[1]]
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    Image.fromarray(a).save(OUT, "WEBP", quality=88, alpha_quality=92, method=6, exact=True)
    print(OUT, os.path.getsize(OUT))


main(sys.argv[1])
