# The hand every character is given (made once: nano-banana's picture of a hand, Meshy 7.1's model of it): /usr/bin/python3 hand_asset.py HAND.glb
# Keeps its shape and, per vertex, how its colour differs from the middle skin tone (knuckles, nails, finger tips), in hand.npz.
import os, sys
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glb import GLB

g = GLB(sys.argv[1])
print([n.get("rotation") or n.get("matrix") or n.get("scale") for n in g.json["nodes"]])
p = g.json["meshes"][0]["primitives"][0]
P = g.array(p["attributes"]["POSITION"])
F = g.array(p["indices"]).reshape(-1, 3)
UV = g.array(p["attributes"]["TEXCOORD_0"])
img = np.asarray(g.image(0), np.float32) / 255
h, w = img.shape[:2]
C = img[np.clip((UV[:, 1] * h).astype(int), 0, h - 1), np.clip((UV[:, 0] * w).astype(int), 0, w - 1)]
tint = C / np.median(C, 0)
# welded: the model's atlas splits its own edges, and a cut or a collapse would tear them open
_, first, inv = np.unique(np.round(P * 2e4).astype(np.int64), axis=0, return_index=True, return_inverse=True)
count = np.bincount(inv.ravel())
tint = np.stack([np.bincount(inv.ravel(), tint[:, k]) / count for k in range(3)], 1)
P, F = P[first], inv.ravel()[F]
F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]


def normals(P, F):
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    N = np.zeros_like(P)
    for k in range(3):
        np.add.at(N, F[:, k], fn)
    return N / (np.linalg.norm(N, axis=1)[:, None] + 1e-20)


# the cartoon's hand, not a person's (the creator, 26 December 2026): the nails and creases smoothed away, the fingers a little shorter and fatter
E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
E = np.concatenate([E, E[:, ::-1]])
count = np.bincount(E[:, 0], minlength=len(P))
for it in range(14):
    for lam in (0.55, -0.56):
        mean = np.zeros_like(P)
        np.add.at(mean, E[:, 0], P[E[:, 1]])
        P = P + lam * (mean / np.maximum(count, 1)[:, None] - P)
fingers = np.clip((P[:, 1] + 0.2) / 0.35, 0, 1)
P = P + normals(P, F) * (0.024 * fingers)[:, None]
P[:, 1] = np.where(P[:, 1] > 0.1, 0.1 + (P[:, 1] - 0.1) * 0.9, P[:, 1])
# the only colour of its own: finger tips a touch rosier
tips = np.clip((P[:, 1] - 0.55) / 0.3, 0, 1)
tint = 1 - tips[:, None] * np.array([0.0, 0.06, 0.05])
np.savez_compressed(os.path.join(os.path.dirname(os.path.abspath(__file__)), "hand.npz"), P=P.astype(np.float32), F=F.astype(np.int32), tint=tint.astype(np.float16))
print(P.min(0), P.max(0), len(P), len(F))
