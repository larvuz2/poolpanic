# The snow monkey made again (26 December 2026): a new model (nano-banana's picture of the old one finished, Meshy 7.1's model of that) put on the
# old monkey's skeleton, its weights taken from the old one's nearest surface; clips, skeleton, size and file name stay.
#   /usr/bin/python3 tools/art/people/monkey.py NEW.glb [OUT.glb]
import io, os, subprocess, sys
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import binary_dilation, gaussian_filter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from glb import GLB
from people import BASE

repo = os.path.abspath(os.path.join(HERE, "../../.."))
out = sys.argv[2] if len(sys.argv) > 2 else f"{repo}/dist/assets/models/snow-monkey.glb"
old = GLB(subprocess.check_output(["git", "-C", repo, "show", f"{BASE}:dist/assets/models/snow-monkey.glb"]))
new = GLB(sys.argv[1])
op, np_ = old.body(), new.json["meshes"][0]["primitives"][0]
oP = old.array(op["attributes"]["POSITION"]).astype(float)
oF = old.array(op["indices"]).reshape(-1, 3).astype(int)
oJ, oW = old.array(op["attributes"]["JOINTS_0"]).astype(int), old.array(op["attributes"]["WEIGHTS_0"]).astype(float)
P = new.array(np_["attributes"]["POSITION"]).astype(float)
N = new.array(np_["attributes"]["NORMAL"]).astype(float)
UV = new.array(np_["attributes"]["TEXCOORD_0"]).astype(float)
I = new.array(np_["indices"]).reshape(-1).astype(int)

# the old one's size and place: as tall, standing where it stood, its trunk over the same spot
P *= (oP[:, 1].max() - oP[:, 1].min()) / (P[:, 1].max() - P[:, 1].min())
P[:, 1] += oP[:, 1].min() - P[:, 1].min()
for k in (0, 2):
    trunk = lambda Q: np.median(Q[(np.abs(Q[:, 1] - 0.35) < 0.08) & (np.abs(Q[:, 0]) < 0.18), k])
    P[:, k] += trunk(oP) - trunk(P)

# weights: from points all over the old surface
joints = len(old.json["skins"][0]["joints"])
dense = np.zeros((len(oP), joints))
for k in range(4):
    np.add.at(dense, (np.arange(len(oP)), oJ[:, k]), oW[:, k])
rng = np.random.default_rng(3)
area = np.linalg.norm(np.cross(oP[oF[:, 1]] - oP[oF[:, 0]], oP[oF[:, 2]] - oP[oF[:, 0]]), axis=1)
pick = rng.choice(len(oF), 200000, p=area / area.sum())
r1, r2 = np.sqrt(rng.random(len(pick))), rng.random(len(pick))
B = np.stack([1 - r1, r1 * (1 - r2), r1 * r2], 1)
sP = np.einsum("ij,ijk->ik", B, oP[oF[pick]])
sW = np.einsum("ij,ijk->ik", B, dense[oF[pick]])
d, near = cKDTree(sP).query(P, k=64)
k = 1 / (d + 0.012) ** 2
W = np.einsum("ij,ijk->ik", k, sW[near]) / k.sum(1)[:, None]
order = np.argsort(-W, axis=1)[:, :4]
wts = np.take_along_axis(W, order, 1)
wts[wts < 0.01] = 0
wts /= wts.sum(1)[:, None]
order[wts == 0] = 0

# the pictures: its own colour and normals; what is pink is skin, the rest fur (the cloth's soft sheen), the eyes glossy
mats = new.json["materials"][np_["material"]]


def picture(ref, size):
    t = new.json["textures"][ref["index"]]
    source = t.get("source", t.get("extensions", {}).get("EXT_texture_webp", {}).get("source"))
    return np.asarray(new.image(source).resize((size, size), Image.LANCZOS), np.float32) / 255


col = picture(mats["pbrMetallicRoughness"]["baseColorTexture"], 1024)
nrm = picture(mats["normalTexture"], 1024) if "normalTexture" in mats else np.zeros((1024, 1024, 3)) + [0.5, 0.5, 1]
r, g, b = col[..., 0], col[..., 1], col[..., 2]
pink = (r > 0.45) & (r > g * 1.32) & (r > b * 1.2)
white = (np.minimum(np.minimum(r, g), b) > 0.82) & (r - b < 0.06)
black = r + g + b < 0.55
# the fur a paler, cooler grey than the venue's warm light would leave it, the face a softer pink than red
luma = col @ np.array([0.3, 0.55, 0.15])
soft = gaussian_filter(pink.astype(float), 1.5)[..., None]
black_ = (col.sum(-1) < 0.55)[..., None]
fur = luma[..., None] + (col - luma[..., None]) * 0.6
fur = np.clip(fur * 1.04 * np.array([0.98, 1.0, 1.02]), 0, 1)
face = np.clip((luma[..., None] + (col - luma[..., None]) * 0.82) * np.array([0.98, 1.04, 1.08]), 0, 1)
col = np.where(black_, col, fur * (1 - soft) + face * soft)
rough = np.where(pink, 0.62, 0.88)
rough[white & binary_dilation(black, iterations=6)] = 0.2
rough[black] = 0.24
code = np.where(pink, 1.0, 0.66)
code[black] = 0.33
orm = np.stack([np.ones_like(r), rough, code], -1)


def webp(a, size, q):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))
    if size != im.width:
        im = im.resize((size, size), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, "WEBP", quality=q, method=6)
    return buf.getvalue()


old.write(
    out,
    {"POSITION": P, "NORMAL": N, "TEXCOORD_0": UV, "JOINTS_0": order, "WEIGHTS_0": wts, "indices": I},
    {"color": webp(col, 1024, 88), "normal": webp(nrm, 1024, 90), "orm": webp(orm, 512, 88)},
)
print("monkey tris", len(I) // 3, "verts", len(P), "MB %.2f" % (os.path.getsize(out) / 1e6))
