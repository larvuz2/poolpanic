"""The floors' baked shade under the shared things. A dressed venue's floor has the contact shade of its model's own furniture baked in
(`floor_ao.webp`: tools/venues/common/export_three.py; the Harbourside's its own); the art pass put shared things in the place of some
of it, smaller or on feet, and the old shade lay round them as black squares. This lifts it where a place was cleared (the shade
round the place is carried in over it) and lays the things' own down: dark under a foot, soft under a body, fading out.

    node tools/art/things/floor.cjs places.json            (the places, asked of the game)
    python3 tools/art/things/floor_shade.py places.json [pool…]      writes dist/assets/<venue>/floor_ao.webp (again, the same)
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage, sparse
from scipy.sparse.linalg import spsolve

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, "../../../dist/assets")
DIRS = {
    "club": ("club", "harbourside"), "resort": ("splash", "splash"), "lagoon": ("lagoon", "lagoon"), "aquatic": ("aquatic", "aquatic"),
    "disco": ("disco", "disco"), "kids": ("kids", "kids"), "senior": ("senior-club", "senior"), "river": ("river-club", "river"),
    "wave": ("wave-club", "wave"), "roof": ("roof-club", "roof"), "cruise": ("cruise-club", "cruise"), "onsen": ("onsen-club", "onsen"),
    "dive": ("dive-club", "dive"), "arena": ("arena-club", "arena"),
}
ROUND = 0.34  # how far a thing's shade reached past its place (metres)


def carried_in(a, hole):
    """The picture inside `hole` as smoothly as its rim allows (Laplace)."""
    ids = -np.ones(a.shape, int)
    ids[hole] = np.arange(hole.sum())
    ys, xs = np.nonzero(hole)
    n = len(ys)
    if not n:
        return a
    A, b = sparse.lil_matrix((n, n)), np.zeros(n)
    for k, (y, x) in enumerate(zip(ys, xs)):
        sides = 0
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            j, i = y + dy, x + dx
            if not (0 <= j < a.shape[0] and 0 <= i < a.shape[1]):
                continue
            sides += 1
            if ids[j, i] >= 0:
                A[k, ids[j, i]] = -1
            else:
                b[k] += a[j, i]
        A[k, k] = sides
    out = a.copy()
    out[hole] = spsolve(A.tocsr(), b)
    return out


def main(places, only):
    data = json.load(open(places))
    for pool, d in data.items():
        if only and pool not in only:
            continue
        folder, name = DIRS[pool]
        paint = json.load(open(f"{ASSETS}/{folder}/{name}.json"))["paint"]
        path = f"{ASSETS}/{folder}/floor_ao.webp"
        a = np.asarray(Image.open(path).convert("L")).astype(float) / 255
        size = a.shape[0]
        px = size / paint["span"]
        col, row = lambda x: (x - paint["x0"]) * px, lambda z: (z - paint["z0"]) * px
        yy, xx = np.mgrid[0:size, 0:size] + 0.5
        lifted = a.copy()
        for c in d["cleared"]:
            hole = (abs(xx - col(c["x"])) < (c["hx"] + ROUND) * px) & (abs(yy - row(c["z"])) < (c["hz"] + ROUND) * px)
            # (only what is darker than its rim says: the floor's own shade, a wall's foot, stays)
            lifted = np.where(hole, np.maximum(lifted, carried_in(lifted, hole)), lifted)
        # the things' own: how low what stands over each place hangs
        low = np.full(a.shape, 9.0)
        for t in d["things"]:
            tris = np.array(t["low"]).reshape(-1, 3, 3)
            for tri in tris[np.argsort(-tris[:, :, 1].min(1))]:
                xs, zs = col(tri[:, 0]), row(tri[:, 2])
                x0, x1, z0, z1 = int(xs.min()), int(xs.max()) + 2, int(zs.min()), int(zs.max()) + 2
                if x1 < 0 or z1 < 0 or x0 >= size or z0 >= size:
                    continue
                im = Image.new("1", (x1 - x0, z1 - z0))
                ImageDraw.Draw(im).polygon([(x - x0, z - z0) for x, z in zip(xs, zs)], fill=1, outline=1)
                m = np.asarray(im)
                X0, Z0, X1, Z1 = max(x0, 0), max(z0, 0), min(x1, size), min(z1, size)
                part = low[Z0:Z1, X0:X1]
                np.minimum(part, np.where(m[Z0 - z0:Z1 - z0, X0 - x0:X1 - x0], max(tri[:, 1].min(), 0), 9), out=part)
        near = np.exp(-low / 0.22) * (low < 5)
        shade = (1 - 0.72 * np.clip(ndimage.gaussian_filter(near, 0.06 * px), 0, 1)) * (
            1 - 0.34 * np.clip(ndimage.gaussian_filter(near, 0.22 * px), 0, 1)
        )
        out = np.clip(lifted * shade, 0, 1)
        Image.fromarray((out * 255 + 0.5).astype(np.uint8)).convert("RGB").save(path, "WEBP", quality=88, method=6)
        print(f"{pool:<8} {os.path.getsize(path) / 1e3:.0f} kB, {len(d['cleared'])} places lifted, {len(d['things'])} things laid down")


main(sys.argv[1], sys.argv[2:])
