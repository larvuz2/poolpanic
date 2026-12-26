# The fish kid's armbands without the pale crumbs round their open ends (26 December 2026): on the band itself (the ring standing out round each upper
# arm) every texel that is not orange is painted the orange of the band at that place. Only the colour picture is rewritten.
#   /usr/bin/python3 tools/art/people/armbands.py [FILE.glb]
import io, os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from glb import GLB

path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "../../../dist/assets/fish-kid.glb")
g = GLB(path)
prim = g.body()
names, at = g.joints()
P = g.array(prim["attributes"]["POSITION"]).astype(float)
UV = g.array(prim["attributes"]["TEXCOORD_0"]).astype(float)
F = g.array(prim["indices"]).reshape(-1, 3).astype(int)
tex = g.json["textures"][g.json["materials"][prim["material"]]["pbrMetallicRoughness"]["baseColorTexture"]["index"]]
image = tex["extensions"]["EXT_texture_webp"]["source"]
pic = np.asarray(g.image(image), np.float32) / 255
H, W = pic.shape[:2]
where = np.zeros((H, W, 3))
mask = np.zeros((H, W), bool)
for f in F:
    t = UV[f] * [W, H]
    x0, y0 = np.floor(t.min(0) - 1).astype(int).clip(0, [W - 1, H - 1])
    x1, y1 = np.ceil(t.max(0) + 1).astype(int).clip(0, [W - 1, H - 1])
    X, Y = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
    (ax, ay), (bx, by), (cx, cy) = t
    den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if abs(den) < 1e-12:
        continue
    l0 = ((by - cy) * (X - cx) + (cx - bx) * (Y - cy)) / den
    l1 = ((cy - ay) * (X - cx) + (ax - cx) * (Y - cy)) / den
    B = np.stack([l0, l1, 1 - l0 - l1], -1)
    inside = B.min(-1) >= -0.01
    ys, xs = (Y[inside] - 0.5).astype(int), (X[inside] - 0.5).astype(int)
    where[ys, xs] = B[inside] @ P[f]
    mask[ys, xs] = True
T, C = where[mask], pic[mask]
orange = (C[:, 0] > 0.45) & (C[:, 1] > C[:, 0] * 0.2) & (C[:, 1] < C[:, 0] * 0.56) & (C[:, 2] < C[:, 0] * 0.3)
new = C.copy()
total = 0
for side in ("Left", "Right"):
    a, b = at[names.index(side + "Arm")], at[names.index(side + "ForeArm")]
    axis = (b - a) / np.linalg.norm(b - a)
    along = (T - a) @ axis
    off = np.linalg.norm(T - a - along[:, None] * axis, axis=1)
    # (the band stands well out from the arm: anything that far out, that side, over that stretch of the upper arm, is band)
    band_like = orange & (np.abs(along - 0.05) < 0.075) & (off < 0.11) & (off > 0.035)
    lo, hi = np.percentile(along[band_like], [2, 98])
    out_at = np.percentile(off[band_like], 4)
    band = (along > lo) & (along < hi) & (off > max(out_at, 0.043)) & (off < 0.11)
    bad = band & ~orange
    good = band & orange
    _, near = cKDTree(T[good]).query(T[bad], k=40, workers=4)
    new[bad] = np.median(C[good][near], 1)
    total += int(bad.sum())
    print(side, "band", round(float(lo), 3), round(float(hi), 3), "from the arm", round(float(out_at), 3), "crumbs", int(bad.sum()), "of", int(band.sum()))
out = pic.copy()
out[mask] = new
idx = distance_transform_edt(~mask, return_distances=False, return_indices=True)
out = np.where(mask[:, :, None], out, out[idx[0], idx[1]])
buf = io.BytesIO()
Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)).save(buf, "WEBP", quality=92, method=6)
j = g.json
target = j["images"][image]["bufferView"]
chunks, size = [], 0
for n, v in enumerate(j["bufferViews"]):
    piece = buf.getvalue() if n == target else g.view(n)
    v["byteOffset"], v["byteLength"] = size, len(piece)
    piece += b"\0" * (-len(piece) % 4)
    chunks.append(piece)
    size += len(piece)
g.pack(path, j, j["bufferViews"], chunks, size)
print("painted", total, "texels;", os.path.getsize(path), "bytes")
