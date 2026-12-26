# Small repairs to the paint of a finished model, by where a thing is on the body (26 December 2026); only the colour picture is rewritten.
#   fish-kid         the pale crumbs round the open ends of his armbands: on each band every texel that is not orange is its orange
#   coach-brooks     orange dashes on his navy cap and its peak
#   official-judge   a grey ring painted on the back of her shirt (no one asked for it) and pale scratches down her trousers
#   karen            the torn orange edge of her top (its neckline and armholes, held a metre from the Coach Cam for eight seconds) and the
#                    yellow smears on her chest: one smooth line, with a hem
#   /usr/bin/python3 tools/art/people/touchups.py NAME [FILE.glb]
import io, os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from glb import GLB

name = sys.argv[1]
FILES = {"fish-kid": "fish-kid.glb", "official-judge": "models/official-judge.glb", "coach-brooks": "coach-brooks.glb", "karen": "models/karen.glb"}
path = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "../../../dist/assets", FILES[name])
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
bone = np.zeros((H, W), int)  # (the joint that moves each texel most)
J, V = g.array(prim["attributes"]["JOINTS_0"]).astype(int), g.array(prim["attributes"]["WEIGHTS_0"]).astype(float)
MOST = J[np.arange(len(J)), V.argmax(1)]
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
    bone[ys, xs] = MOST[f[0]]
T, C = where[mask], pic[mask]
new = C.copy()
total = 0


def repaint(bad, good):
    """The texels in `bad` take what the good ones round each (on the body) have."""
    global total
    if bad.any():
        _, near = cKDTree(T[good]).query(T[bad], k=40, workers=4)
        new[bad] = np.median(C[good][near], 1)
    total += int(bad.sum())


if name == "fish-kid":
    orange = (C[:, 0] > 0.45) & (C[:, 1] > C[:, 0] * 0.2) & (C[:, 1] < C[:, 0] * 0.56) & (C[:, 2] < C[:, 0] * 0.3)
    for side in ("Left", "Right"):
        a, b = at[names.index(side + "Arm")], at[names.index(side + "ForeArm")]
        axis = (b - a) / np.linalg.norm(b - a)
        along = (T - a) @ axis
        off = np.linalg.norm(T - a - along[:, None] * axis, axis=1)
        # (the band stands well out from the arm: anything that far out, over that stretch of the upper arm, is band)
        band_like = orange & (np.abs(along - 0.05) < 0.075) & (off < 0.11) & (off > 0.035)
        lo, hi = np.percentile(along[band_like], [2, 98])
        out_at = np.percentile(off[band_like], 4)
        band = (along > lo) & (along < hi) & (off > max(out_at, 0.043)) & (off < 0.11)
        repaint(band & ~orange, band & orange)
elif name == "coach-brooks":
    luma = C @ np.array([0.3, 0.55, 0.15])
    navy = (luma < 0.22) & (C[:, 2] > C[:, 0] * 0.85)
    warm = (C[:, 0] > 0.2) & (C[:, 0] > C[:, 2] * 1.25)
    # (from the top of his forehead up there is only cap: nothing there is warm but a dash or a red smear)
    repaint(warm & (T[:, 1] > at[names.index("Head")][1] + 0.19), navy)
elif name == "karen":
    from scipy.interpolate import CubicSpline

    def curve(points):
        """A smooth closed curve through (degrees round, metres out)."""
        turn_, out_ = np.array(points, float).T
        return CubicSpline(np.append(turn_, turn_[0] + 360), np.append(out_, out_[0]), bc_type="periodic")

    # Where her top ends, as it was painted, each half a little torn: the neckline goes round her neck (0 in front, 180 behind, both sides
    # the same), the armholes round her arms (0 up, 90 in front, 180 down); how far out along her skin, in metres
    half = [(0, 0.195), (14, 0.195), (27, 0.184), (36, 0.157), (46, 0.125), (56, 0.095), (68, 0.068), (80, 0.049), (100, 0.045), (115, 0.055), (130, 0.074), (145, 0.086), (160, 0.091), (172, 0.093)]
    neckline = curve(half + [(180, 0.093)] + [(360 - d, v) for d, v in half[:0:-1]])
    armhole = curve([(0, 0.064), (25, 0.063), (56, 0.06), (79, 0.061), (101, 0.068), (124, 0.088), (146, 0.101), (169, 0.104), (191, 0.1), (214, 0.08), (236, 0.061), (259, 0.041), (281, 0.027), (304, 0.028), (335, 0.052)])
    x, y, z = np.abs(T[:, 0]), T[:, 1], T[:, 2]
    from_neck = np.hypot(x, z) - (y - 1.2)
    from_arm = x - np.hypot(z, y - 1.16)
    inside = np.minimum(
        from_neck - neckline(np.degrees(np.arctan2(x, z)) % 360), armhole(np.degrees(np.arctan2(z, y - 1.16)) % 360) - from_arm
    ) / 1.25  # (metres inside the cloth; minus: on her skin)
    r, gr, b = C.T
    luma = C @ np.array([0.3, 0.55, 0.15])
    joint = np.array([n.split(".")[0] for n in names])[bone[mask]]
    pink = (r > 0.5) & (r - gr > 0.3) & (b > gr + 0.06)
    warm = ~pink & (luma > 0.36) & (b < r * 0.56)  # (her skin and what is torn on it; not her strap, her shorts, her bag's checks)
    trunk = np.isin(joint, ["spine", "chest", "neck", "shoulder", "upper_arm"]) & (y > 1.0) & (y < 1.26)
    trunk |= (joint == "head") & (y < 1.255) & (np.hypot(x, z) < 0.17)
    trunk &= (T[:, 0] > -0.2) & ((T[:, 0] > -0.165) | (y > 1.1))
    PINK, SKIN = np.median(C[pink & trunk & (inside > 0.03)], 0), np.median(C[warm & trunk & (inside < -0.03)], 0)
    wrong = np.where(inside > 0, warm, np.abs(C - SKIN).max(1) > 0.05)
    these = trunk & (pink | warm) & ((np.abs(inside) < 0.02) | (wrong & (np.abs(inside) < 0.1)))
    d = inside[these][:, None]
    on = np.clip(d / 0.0035 + 0.5, 0, 1)
    hem = 1 - 0.22 * np.clip((0.0125 - d) / 0.002, 0, 1)
    new[these] = SKIN * (1 - on) + PINK * hem * on
    # (and as dull as the rest of it: a strap shone white)
    even = [trunk & (pink | warm) & (inside > 0), trunk & (pink | warm) & (inside <= 0) & (inside > -0.09)]
    total = int(these.sum())
    print("  as painted, this far from the curve lay:", (np.median(np.abs(inside[trunk & (pink | warm) & (np.abs(inside) < 0.02) & wrong])) * 1000).round(1), "mm")
else:
    luma = C @ np.array([0.3, 0.55, 0.15])
    hips, neck = at[names.index("Hips")][1], at[names.index("neck")][1]
    chest = (hips + 0.1 < T[:, 1]) & (T[:, 1] < neck - 0.05) & (np.abs(T[:, 0]) < 0.12) & (T[:, 2] < -0.02)
    white = chest & (luma > 0.72)
    repaint(chest & ~white, white)
    # (her trousers are navy all the way: whatever is not, between the waist and the tops of her shoes, is a scratch)
    legs = (T[:, 1] < hips - 0.01) & (T[:, 1] > 0.14) & (np.abs(T[:, 0]) < 0.2)
    navy = legs & (C[:, 2] > C[:, 0] * 1.25) & (luma < 0.14)
    new[legs] = np.median(C[navy], 0)
    total += int((legs & ~navy).sum())
    flat = chest | legs


def rewritten(picture, values, index):
    """A picture with the texels on the body set to `values`, its spare texels from the nearest, as bytes for `index`."""
    out = picture.copy()
    full = np.zeros((H, W, 3), np.float32)
    full[mask] = values
    h, w = picture.shape[:2]
    pick = mask
    near = distance_transform_edt(~pick, return_distances=False, return_indices=True)
    full = full[near[0], near[1]]
    if (h, w) != (H, W):
        full = np.asarray(Image.fromarray((np.clip(full, 0, 1) * 255 + 0.5).astype(np.uint8)).resize((w, h), Image.LANCZOS), np.float32) / 255
    out = full
    buf = io.BytesIO()
    Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)).save(buf, "WEBP", quality=92, method=6)
    return g.json["images"][index]["bufferView"], buf.getvalue()


def source(holder):
    return g.json["textures"][holder["index"]]["extensions"]["EXT_texture_webp"]["source"]


views = dict([rewritten(pic, new, image)])
j = g.json
if name == "karen":
    k = source(j["materials"][prim["material"]]["pbrMetallicRoughness"]["metallicRoughnessTexture"])
    other = np.asarray(g.image(k), np.float32) / 255
    values = (np.asarray(Image.fromarray((other * 255).astype(np.uint8)).resize((W, H), Image.LANCZOS), np.float32) / 255)[mask]
    for some in even:
        print("  roughness", np.percentile(values[some, 1], [1, 10, 50, 90]).round(2))
        values[some, 1] = np.maximum(values[some, 1], np.median(values[some, 1]))
    view, data = rewritten(other, values, k)
    views[view] = data
if name == "official-judge":
    # (the ring on her back stands out of the shirt too, and the scratches are in the relief and the shade: there the relief is flat,
    # the shade even, and the back's shape eased)
    mat = j["materials"][prim["material"]]
    for holder, value in ((mat["normalTexture"], None), (mat["occlusionTexture"], 0)):
        k = source(holder)
        other = np.asarray(g.image(k), np.float32) / 255
        big = np.asarray(Image.fromarray((other * 255).astype(np.uint8)).resize((W, H), Image.LANCZOS), np.float32) / 255
        values = big[mask]
        if value is None:
            values[flat] = (0.5, 0.5, 1.0)
        else:
            values[flat, value] = 0.95
        view, data = rewritten(other, values, k)
        views[view] = data
    _, first, weld = np.unique(np.round(P * 1e5).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    weld = weld.ravel()
    Q = P[first]
    faces = weld[F]
    edges = np.concatenate([faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]])
    edges = np.concatenate([edges, edges[:, ::-1]])
    count = np.zeros(len(Q))
    np.add.at(count, edges[:, 0], 1)
    ease = np.clip(2 - 2 * np.hypot(Q[:, 0] / 0.13, (Q[:, 1] - (hips + neck) / 2 - 0.01) / 0.12), 0, 1) * (Q[:, 2] < -0.02)
    for _ in range(350):
        mean = np.zeros_like(Q)
        np.add.at(mean, edges[:, 0], Q[edges[:, 1]])
        Q = Q + 0.5 * ease[:, None] * (mean / np.maximum(count, 1)[:, None] - Q)
    fn = np.cross(Q[faces[:, 1]] - Q[faces[:, 0]], Q[faces[:, 2]] - Q[faces[:, 0]])
    N = np.zeros_like(Q)
    for k in range(3):
        np.add.at(N, faces[:, k], fn)
    N /= np.linalg.norm(N, axis=1)[:, None] + 1e-20
    normals = g.array(prim["attributes"]["NORMAL"]).astype(np.float32)
    moved = ease[weld] > 0
    normals[moved] = N[weld][moved]
    for accessor, values in ((prim["attributes"]["POSITION"], Q[weld].astype(np.float32)), (prim["attributes"]["NORMAL"], normals)):
        a = j["accessors"][accessor]
        v = j["bufferViews"][a["bufferView"]]
        assert a["componentType"] == 5126 and not v.get("byteStride")
        piece = bytearray(views.get(a["bufferView"], g.view(a["bufferView"])))
        o = a.get("byteOffset", 0)
        piece[o : o + values.nbytes] = values.tobytes()
        views[a["bufferView"]] = bytes(piece)
chunks, size = [], 0
for n, v in enumerate(j["bufferViews"]):
    piece = views.get(n) or g.view(n)
    v["byteOffset"], v["byteLength"] = size, len(piece)
    piece += b"\0" * (-len(piece) % 4)
    chunks.append(piece)
    size += len(piece)
g.pack(path, j, j["bufferViews"], chunks, size)
print("painted", total, "texels;", os.path.getsize(path), "bytes")
