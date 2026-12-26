#!/usr/bin/env python3
"""The cruise ship's lounger painted from its own shape (26 December 2026): the painted stripes of its repaint were torn and
smeared over the backrest and the frame. Every triangle is drawn into the picture at its own UVs and coloured by where it is on
the lounger: the two cushions (the seat and the backrest, both faces) in navy and cream stripes running along them, everything
else the white of its frame. Its normal and roughness pictures carried the same smears, so they go.

    /usr/bin/python3 tools/art/things/lounger_paint.py
"""
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import glbio  # noqa: E402

FILE = os.path.join(HERE, "../../../dist/assets/props/cruise-lounger.glb")
SIZE, OVER = 1024, 2
NAVY, CREAM, FRAME = (24, 44, 92), (244, 239, 224), (236, 238, 240)
HALF, STRIPES = 0.357, 7  # (the cushions' half width, inside the side rails)


def cushion(t):
    """Is this triangle (3 corners x, y, z as modelled) a face or an edge of the seat's cushion or the backrest's?"""
    if np.abs(t[:, 0]).max() > HALF + 0.012:
        return False
    y, z = t[:, 1], t[:, 2]
    if z.min() > -0.40 and z.max() < 0.93 and y.min() > -0.14 and y.max() < -0.04:
        return True
    # the backrest: a slab along the line from its foot (z -0.34, y -0.08) to its head (z -0.99, y 0.41)
    a, b = np.array([-0.34, -0.085]), np.array([-0.985, 0.41])
    u = (b - a) / np.linalg.norm(b - a)
    d = np.stack([z, y], 1) - a
    along, off = d @ u, d @ np.array([-u[1], u[0]])
    return bool((along > -0.08).all() and (np.abs(off) < 0.05).all())


def main():
    doc, binary = glbio.read(FILE)
    p = doc["meshes"][0]["primitives"][0]
    P = glbio.array(doc, binary, p["attributes"]["POSITION"]).astype(np.float64)
    U = glbio.array(doc, binary, p["attributes"]["TEXCOORD_0"]).astype(np.float64)
    I = glbio.array(doc, binary, p["indices"]).astype(np.int64).reshape(-1, 3)
    n = SIZE * OVER
    picture = np.zeros((n, n, 3), np.uint8)
    painted = np.zeros((n, n), bool)
    fabric = 0
    for tri in I:
        t, uv = P[tri], U[tri] * n
        is_fabric = cushion(t)
        fabric += is_fabric
        lo = np.clip(np.floor(uv.min(0)).astype(int) - 2, 0, n - 1)
        hi = np.clip(np.ceil(uv.max(0)).astype(int) + 2, 0, n - 1)
        x, y = np.meshgrid(np.arange(lo[0], hi[0] + 1) + 0.5, np.arange(lo[1], hi[1] + 1) + 0.5)
        (ax, ay), (bx, by), (cx, cy) = uv
        area = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(area) < 1e-9:
            continue
        w0 = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / area
        w1 = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / area
        w2 = 1 - w0 - w1
        inside = (w0 >= -1e-6) & (w1 >= -1e-6) & (w2 >= -1e-6)
        # (a pixel and a half of bleed round each triangle where nothing is painted yet: no seams at the islands' edges)
        near = (w0 >= -0.2) & (w1 >= -0.2) & (w2 >= -0.2)
        if is_fabric:
            across = w0 * t[0, 0] + w1 * t[1, 0] + w2 * t[2, 0]
            band = np.floor((across + HALF) / (2 * HALF) * STRIPES).astype(int)
            colour = np.where((np.clip(band, 0, STRIPES - 1) % 2 == 0)[..., None], NAVY, CREAM)
        else:
            colour = np.broadcast_to(FRAME, x.shape + (3,))
        px, py = (x - 0.5).astype(int), (y - 0.5).astype(int)
        take = inside | (near & ~painted[py, px])
        picture[py[take], px[take]] = colour[take]
        painted[py[inside], px[inside]] = True
    # the empty ground between the islands takes its neighbours' colour, or the frame's
    from scipy import ndimage

    filled = painted | (picture.sum(2) > 0)
    _, (iy, ix) = ndimage.distance_transform_edt(~filled, return_indices=True)
    picture = picture[iy, ix]
    image = Image.fromarray(picture).resize((SIZE, SIZE), Image.LANCZOS)

    views = glbio.views_of(doc, binary)
    keep = doc["images"][0]["bufferView"]
    for other in doc["images"][1:]:
        views[other["bufferView"]] = b"\0\0\0\0"
    views[keep] = glbio.webp(image, 92)
    doc["images"], doc["textures"] = doc["images"][:1], doc["textures"][:1]
    material = doc["materials"][0]
    material.pop("normalTexture", None)
    material["pbrMetallicRoughness"] = {"baseColorTexture": {"index": 0}, "metallicFactor": 0, "roughnessFactor": 0.75}
    glbio.write(FILE, doc, glbio.rebuild(doc, binary, views))
    print("cushion triangles", fabric, "of", len(I), "file", os.path.getsize(FILE), "bytes")


if __name__ == "__main__":
    main()
