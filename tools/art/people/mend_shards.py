# The loose dog and the Lazy River's macaws made whole (26 December 2026): Meshy's meshes had been cut down with every island of their atlas loose, so
# they were thousands of shards, a quarter of their edges and more open. At rest the slits showed as dark triangles and pale scratches on his legs, chest and ears; in a clip they opened into holes.
# One closed skin is made over the shards (shards_mesh.py), with the old weights, a new atlas, and the coat painted again from the old one: each texel
# takes what most of the old surface round it was (orange, cream, brown, white, black, red or gold), so no fleck survives, in the old colours.
# Skeleton, clips and material stay.
#   /usr/bin/python3 tools/art/people/mend_shards.py NAME WORKDIR [IN.glb] [OUT.glb]   (NAME in MODELS; IN: the original, from git; OUT: the game's file)
import io, os, subprocess, sys
import numpy as np
import xatlas
from PIL import Image
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from glb import GLB

REPO = os.path.abspath(os.path.join(HERE, "../../.."))
BASE = "96d66ea"  # the commit whose models this starts from (never its own output)
# each model: its file, the voxel, its triangles, how far out the skin is taken round the shards (a bird's feathers are too thin to remesh
# as they are), its colours (sRGB, what a texel of the old picture is told by), how wide a round each texel listens to
MODELS = {
    "dog": dict(file="dog", voxel=0.008, tris=12000, thick=0, k=420,
                palette=[(226, 141, 33), (241, 218, 178), (95, 42, 9), (255, 255, 255), (10, 8, 8), (192, 14, 10), (249, 194, 52)]),
    "macaw-scarlet": dict(file="macaw-scarlet", voxel=0.0035, tris=8000, thick=0.006, k=90,
                          palette=[(220, 11, 10), (13, 84, 176), (248, 213, 85), (30, 26, 26), (247, 242, 235), (223, 210, 165)]),
    "macaw-bluegold": dict(file="macaw-bluegold", voxel=0.0035, tris=8000, thick=0.006, k=90,
                           palette=[(9, 143, 212), (248, 202, 12), (46, 48, 44), (68, 70, 68), (245, 246, 241), (112, 140, 30)]),
}

name = sys.argv[1]
spec = MODELS[name]
FILE = f"dist/assets/models/{spec['file']}.glb"
VOXEL, TRIS, SIZE = spec["voxel"], spec["tris"], 1024
work = sys.argv[2]
os.makedirs(work, exist_ok=True)
source = sys.argv[3] if len(sys.argv) > 3 else subprocess.run(["git", "-C", REPO, "show", f"{BASE}:{FILE}"], capture_output=True, check=True).stdout
out = sys.argv[4] if len(sys.argv) > 4 else f"{REPO}/{FILE}"
g = GLB(source)
prim = g.body()
at = prim["attributes"]
oP = g.array(at["POSITION"]).astype(np.float64)
oF = g.array(prim["indices"]).reshape(-1, 3).astype(np.int64)
oUV = g.array(at["TEXCOORD_0"]).astype(np.float64)
oJ = g.array(at["JOINTS_0"]).astype(int)
oW = g.array(at["WEIGHTS_0"]).astype(np.float64)
oW /= oW.sum(1)[:, None]
joints = len(g.json["skins"][0]["joints"])
dense = np.zeros((len(oP), joints))
for k in range(4):
    np.add.at(dense, (np.arange(len(oP)), oJ[:, k]), oW[:, k])
tex = g.json["textures"][g.json["materials"][prim["material"]]["pbrMetallicRoughness"]["baseColorTexture"]["index"]]
image = tex.get("source", tex.get("extensions", {}).get("EXT_texture_webp", {}).get("source"))
picture = np.asarray(g.image(image), np.float32) / 255

# ---- the new skin ---------------------------------------------------------------------------------------------------
np.savez(f"{work}/shards.npz", P=oP, F=oF)
run = subprocess.run([f"{REPO}/tools/blender/run.sh", f"{HERE}/shards_mesh.py", "--", f"{work}/shards.npz", f"{work}/whole.npz",
                      str(VOXEL), str(TRIS), str(spec["thick"])], capture_output=True, text=True)
print("\n".join(line for line in run.stdout.splitlines() if line.startswith(("SHELLS", "MENDED"))))
new = np.load(f"{work}/whole.npz")
P, F = new["P"].astype(np.float64), new["F"].astype(np.int64)


def normals(P, F):
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    N = np.zeros_like(P)
    for k in range(3):
        np.add.at(N, F[:, k], fn)
    return N / (np.linalg.norm(N, axis=1)[:, None] + 1e-20)


N = normals(P, F)

# ---- the old surface as a cloud of points: place, direction, colour, weights ---------------------------------------
rng = np.random.default_rng(3)
fn = np.cross(oP[oF[:, 1]] - oP[oF[:, 0]], oP[oF[:, 2]] - oP[oF[:, 0]])
area = np.linalg.norm(fn, axis=1) / 2
fn /= np.linalg.norm(fn, axis=1)[:, None] + 1e-20
pick = rng.choice(len(oF), 1_200_000, p=area / area.sum())
r1, r2 = np.sqrt(rng.random(len(pick))), rng.random(len(pick))
bary = np.stack([1 - r1, r1 * (1 - r2), r1 * r2], 1)
S = (bary[:, :, None] * oP[oF[pick]]).sum(1)
uv = (bary[:, :, None] * oUV[oF[pick]]).sum(1)
h, w = picture.shape[:2]
colour = picture[np.clip((uv[:, 1] * h).astype(int), 0, h - 1), np.clip((uv[:, 0] * w).astype(int), 0, w - 1)]
SN = fn[pick]
names = range(len(spec["palette"]))
pal = np.array(spec["palette"], np.float32) / 255
kind = np.argmin(((colour[:, None, :] - pal[None]) ** 2).sum(-1), 1)
tree = cKDTree(S)
# (each colour as the old picture has it on the whole: the flat coat, its ears a little deeper where they were)
flat = np.array([np.median(colour[kind == k], 0) if (kind == k).sum() > 50 else pal[k] for k in range(len(names))])

# ---- the weights: from the nearest old surface, eased over the new one ----------------------------------------------
_, near = tree.query(P, k=24, workers=4)
good = (np.einsum("ij,ikj->ik", N, SN[near]) > -0.2).astype(float) + 1e-3
W = np.zeros((len(P), joints))
for k in range(near.shape[1]):
    t = pick[near[:, k]]
    W += good[:, k : k + 1] * (bary[near[:, k]][:, :, None] * dense[oF[t]]).sum(1)
W /= W.sum(1)[:, None]
E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
E = np.concatenate([E, E[:, ::-1]])
count = np.zeros(len(P))
np.add.at(count, E[:, 0], 1)
for _ in range(2):
    mean = np.zeros_like(W)
    np.add.at(mean, E[:, 0], W[E[:, 1]])
    W = (W + mean / np.maximum(count, 1)[:, None]) / 2

# ---- the atlas: the face gets the most texels ------------------------------------------------------------------------
centre = P[F].mean(1)
if name == "dog":
    face_ = (centre[:, 1] > P[:, 1].max() * 0.55) & (centre[:, 2] > P[:, 2].max() * 0.45)
else:  # (a bird's head is at its front)
    face_ = centre[:, 2] > P[:, 2].max() - (P[:, 2].max() - P[:, 2].min()) * 0.28
atlas = xatlas.Atlas()
maps = []
for faces, scale in ((face_, 2.2), (~face_, 1.0)):
    ids, local = np.unique(F[faces], return_inverse=True)
    atlas.add_mesh((P[ids] * scale).astype(np.float32), local.reshape(-1, 3).astype(np.uint32), N[ids].astype(np.float32))
    maps.append(np.nonzero(faces)[0])
chart, pack = xatlas.ChartOptions(), xatlas.PackOptions()
chart.max_cost = 16.0
chart.max_iterations = 4
pack.resolution = SIZE
pack.padding = 6
atlas.generate(chart, pack)
UV = np.zeros((len(F), 3, 2))
for m, faces in enumerate(maps):
    _, indices, uvs = atlas[m]
    UV[faces] = (uvs * [atlas.width, atlas.height] / max(atlas.width, atlas.height))[indices]
print("atlas", atlas.width, atlas.height, "charts", atlas.chart_count)

# ---- every texel -----------------------------------------------------------------------------------------------------
face = np.full((SIZE, SIZE), -1, np.int32)
tb = np.zeros((SIZE, SIZE, 3))
for i, t in enumerate(UV * SIZE):
    x0, y0 = np.floor(t.min(0) - 1).astype(int).clip(0, SIZE - 1)
    x1, y1 = np.ceil(t.max(0) + 1).astype(int).clip(0, SIZE - 1)
    X, Y = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
    (ax, ay), (bx, by), (cx, cy) = t
    den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if abs(den) < 1e-12:
        continue
    l0 = ((by - cy) * (X - cx) + (cx - bx) * (Y - cy)) / den
    l1 = ((cy - ay) * (X - cx) + (ax - cx) * (Y - cy)) / den
    B = np.stack([l0, l1, 1 - l0 - l1], -1)
    inside = B.min(-1) >= -0.02
    ys, xs = (Y[inside] - 0.5).astype(int), (X[inside] - 0.5).astype(int)
    face[ys, xs] = i
    tb[ys, xs] = B[inside]
mask = face >= 0
tf, b = face[mask], tb[mask]
T = (b[:, :, None] * P[F[tf]]).sum(1)
TN = (b[:, :, None] * N[F[tf]]).sum(1)
share = np.zeros((len(T), len(names)))
K = spec["k"]
top, front = P[:, 1].max(), P[:, 2].max()
for i in range(0, len(T), 40000):
    q, n = T[i : i + 40000], TN[i : i + 40000]
    dist, near = tree.query(q, k=K, workers=4)
    ks = kind[near]
    ok = np.einsum("ij,ikj->ik", n, SN[near]) > 0.1
    weight = ok * np.exp(-((dist / (dist[:, -1:] * 0.7 + 1e-6)) ** 2)) + 1e-6
    # (the eyes, nose and brows are small and crisp: there a texel listens only to what is right by it)
    small = (q[:, 1] > top * 0.62) & (q[:, 2] > front * 0.45) if name == "dog" else q[:, 2] > front - (front - P[:, 2].min()) * 0.28
    weight[small, 48:] = 0
    for k in range(len(names)):
        share[i : i + 40000, k] = (weight * (ks == k)).sum(1)
    share[i : i + 40000] /= share[i : i + 40000].sum(1)[:, None]
# (the edges between two colours crisp but not stepped)
share = share**5
share /= share.sum(1)[:, None]
paint = share @ flat
# the coat's soft shade from the old picture, seen from far enough that no fleck is in it
step = slice(None, None, 6)
soft_tree = cKDTree(S[step])
soft_colour, soft_kind = colour[step], kind[step]
vc = np.zeros((len(P), 3))
_, near = soft_tree.query(P, k=200, workers=4)
mine = np.argmax(np.array([(soft_kind[near] == k).sum(1) for k in range(len(names))]).T, 1)
ok = soft_kind[near] == mine[:, None]
vc = (soft_colour[near] * ok[:, :, None]).sum(1) / np.maximum(ok.sum(1), 1)[:, None]
ratio = np.clip((vc + 0.02) / (flat[mine] + 0.02), 0.9, 1.08)
for _ in range(4):
    mean = np.zeros_like(ratio)
    np.add.at(mean, E[:, 0], ratio[E[:, 1]])
    ratio = (ratio + mean / np.maximum(count, 1)[:, None]) / 2
paint = np.clip(paint * (b[:, :, None] * ratio[F[tf]]).sum(1), 0, 1)
full = np.zeros((SIZE, SIZE, 3), np.float32)
full[mask] = paint
idx = distance_transform_edt(~mask, return_distances=False, return_indices=True)
full = full[idx[0], idx[1]]
buf = io.BytesIO()
Image.fromarray((full * 255 + 0.5).astype(np.uint8)).save(buf, "WEBP", quality=92, method=6)
Image.fromarray((full * 255 + 0.5).astype(np.uint8)).save(f"{work}/color.png")

# ---- written: the mesh's vertices split where the atlas cuts it, the weights the same on both sides ----------------
corner = F.reshape(-1)
cuv = UV.reshape(-1, 2)
keys = np.concatenate([corner[:, None], np.round(cuv * 8192).astype(np.int64)], 1)
_, first, inv = np.unique(keys, axis=0, return_index=True, return_inverse=True)
vert = corner[first]
order = np.argsort(-W[vert], axis=1)[:, :4]
wts = np.take_along_axis(W[vert], order, 1)
wts[wts < 0.01] = 0
wts /= wts.sum(1)[:, None]
order[wts == 0] = 0
g.write(out, mesh={"POSITION": P[vert], "NORMAL": N[vert], "TEXCOORD_0": cuv[first], "JOINTS_0": order, "WEIGHTS_0": wts, "indices": inv.ravel()},
        images={"color": buf.getvalue()})
print(name, "->", out, "tris", len(F), "verts", len(vert), "KB", os.path.getsize(out) // 1024, "picture KB", len(buf.getvalue()) // 1024)
