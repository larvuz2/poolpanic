# The crowd's shirt mask without its frayed seams (26 December 2026: white cracks all over the spectators' shirts, seen right behind the coach in
# the intro at the Aquatic Centre and the Arena): a whole triangle is shirt or not, and the paint runs out past the edge of each island of the atlas
# instead of stopping on it. /usr/bin/python3 tools/art/people/crowd_mask.py   (reads and rewrites dist/assets/crowd/crowd_mask.webp; safe to run twice)
import os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from glb import GLB

folder = f"{HERE}/../../../dist/assets/crowd/"
g = GLB(folder + "crowd.glb")
was = Image.open(folder + "crowd_mask.webp").convert("L")
w, h = was.width * 2, was.height * 2
mask = np.asarray(was.resize((w, h), Image.BILINEAR), np.float32) / 255
seen = np.zeros((h, w), bool)  # texels some triangle covers
out = np.zeros((h, w), np.float32)
shirts = mixed = 0
done = set()
for mesh in g.json["meshes"]:
    prim = mesh["primitives"][0]
    uv = g.array(prim["attributes"]["TEXCOORD_0"]).astype(np.float64) * [w, h]
    for tri in g.array(prim["indices"]).reshape(-1, 3):
        p = uv[tri]
        key = tuple(np.round(p, 1).ravel())
        if key in done:
            continue  # (the two poses share the atlas)
        done.add(key)
        x0, y0 = np.floor(p.min(0)).astype(int) - 1
        x1, y1 = np.ceil(p.max(0)).astype(int) + 2
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, w), min(y1, h)
        if x1 <= x0 or y1 <= y0:
            continue
        one = Image.new("L", (x1 - x0, y1 - y0))
        ImageDraw.Draw(one).polygon([tuple(q) for q in p - [x0, y0]], fill=1, outline=1)
        one = np.asarray(one, bool)
        there = mask[y0:y1, x0:x1]
        inside = distance_transform_edt(np.pad(one, 1))[1:-1, 1:-1] > 2.5  # (away from the frayed edge, if it is wide enough to have a middle)
        if inside.sum() < 4:
            inside = one
        share = there[inside].mean() if inside.any() else 0
        cell = out[y0:y1, x0:x1]
        if 0.2 < share < 0.8 and inside.sum() > 60:
            cell[one] = (there[one] > 0.5)  # (a neckline or a sleeve's end crosses it: as painted)
            mixed += 1
        else:
            cell[one] = share > 0.5
            shirts += share > 0.5
        seen[y0:y1, x0:x1] |= one
near = distance_transform_edt(~seen, return_distances=False, return_indices=True)
out = out[near[0], near[1]]
Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).resize(was.size, Image.BOX).save(folder + "crowd_mask.webp", quality=90, method=6)
print("crowd mask:", len(done), "triangles,", shirts, "of a shirt,", mixed, "crossed by an edge;", os.path.getsize(folder + "crowd_mask.webp") // 1024, "KB")
