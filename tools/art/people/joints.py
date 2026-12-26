# Elbows and knees that bend without tearing, on a model already made (26 December 2026: Valentina's elbow folded into loose flaps when she danced,
# pale specks from a metre away): each vertex's share between the two bones of a limb becomes a smooth curve of how far down the limb it is, and of
# nothing else (mesh.py's `joints`, here on the finished file). Only the weights are written, in place: mesh, pictures, skeleton and clips stay.
#   /usr/bin/python3 tools/art/people/joints.py FILE.glb [width, metres, default 0.1] [arms|legs|all, default all]
import sys, os, struct
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glb import GLB, TYPES

path = sys.argv[1]
width = float(sys.argv[2]) if len(sys.argv) > 2 else 0.1
which = sys.argv[3] if len(sys.argv) > 3 else "all"
data = bytearray(open(path, "rb").read())
g = GLB(bytes(data))
names, at = g.joints()
canon = [n.lower().replace(".", "").replace("_", "") for n in names]


def joint(*tries):
    for t in tries:
        if t in canon:
            return canon.index(t)
    return None


attr = g.body()["attributes"]
P = g.array(attr["POSITION"]).astype(float)
J = g.array(attr["JOINTS_0"]).astype(int)
W = g.array(attr["WEIGHTS_0"]).astype(float)
W /= W.sum(1)[:, None]
dense = np.zeros((len(P), len(names)))
for k in range(4):
    np.add.at(dense, (np.arange(len(P)), J[:, k]), W[:, k])
before = dense.copy()
limbs = []
for side, s in (("left", "l"), ("right", "r")):
    if which in ("all", "arms"):
        limbs.append((joint(side + "arm", "upperarm" + s), joint(side + "forearm", "forearm" + s), joint(side + "hand", "hand" + s)))
    if which in ("all", "legs"):
        limbs.append((joint(side + "upleg", "thigh" + s), joint(side + "leg", "shin" + s), joint(side + "foot", "foot" + s)))
for u, l, e in limbs:
    if None in (u, l, e):
        continue
    axis = (at[e] - at[u]) / np.linalg.norm(at[e] - at[u])
    t = np.clip(((P - at[l]) @ axis / width + 1) / 2, 0, 1)
    both = dense[:, u] + dense[:, l]
    share = t * t * (3 - 2 * t)
    dense[:, u], dense[:, l] = both * (1 - share), both * share
order = np.argsort(-dense, axis=1)[:, :4]
wts = np.take_along_axis(dense, order, 1)
wts[wts < 0.005] = 0
wts /= wts.sum(1)[:, None]
order[wts == 0] = 0


def put(accessor, values):
    a = g.json["accessors"][accessor]
    v = g.json["bufferViews"][a["bufferView"]]
    dtype = TYPES[a["componentType"]]
    item = np.dtype(dtype).itemsize * 4
    stride = v.get("byteStride") or item
    start = 28 + struct.unpack("<I", data[12:16])[0] + v.get("byteOffset", 0) + a.get("byteOffset", 0)
    if a.get("normalized"):
        values = np.round(values * np.iinfo(dtype).max)
    raw = values.astype(dtype)
    for i in range(a["count"]):
        data[start + i * stride : start + i * stride + item] = raw[i].tobytes()


put(attr["JOINTS_0"], order)
put(attr["WEIGHTS_0"], wts)
open(path, "wb").write(bytes(data))
print(os.path.basename(path), "vertices re-weighted:", int((np.abs(dense - before).sum(1) > 0.02).sum()))
