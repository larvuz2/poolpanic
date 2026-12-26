# Step 4, after paint.py: the small tears a finished character still has (26 December 2026: slits in Coach Waters' legs, seen when he scratches his
# head, and specks of his old texture under the hem of his shorts): /usr/bin/python3 mend.py NAME [FILE.glb] [OUT.glb]
# Closes every hole in the body (the cord's and the whistle's open ends are theirs), paints under a hem (people.py `under_hem`: [from, to] metres up,
# the colour) and over green specks (`no_green`). A character with none of it comes out as it went in.
import io, os, sys
import numpy as np
from PIL import Image

from glb import GLB
from people import PEOPLE

name = sys.argv[1]
who = PEOPLE[name]
path = sys.argv[2] if len(sys.argv) > 2 else f"{os.path.dirname(os.path.abspath(__file__))}/../../../dist/assets/{who['file']}"
out = sys.argv[3] if len(sys.argv) > 3 else path
g = GLB(path)
body = g.body()
at = body["attributes"]
P, N, UV = (g.array(at[k]).astype(np.float32) for k in ("POSITION", "NORMAL", "TEXCOORD_0"))
J, W = g.array(at["JOINTS_0"]), g.array(at["WEIGHTS_0"]).astype(np.float32)
F = g.array(body["indices"]).reshape(-1, 3).astype(np.int64)
pictures = {k: g.view(g.json["images"][i]["bufferView"]) for i, k in enumerate(("color", "normal", "orm"))}
colour = np.asarray(g.image(0)).copy()

# ---- the holes: edges with a face on one side only, walked round, filled with the smallest surface ------------------------
_, weld = np.unique(np.round(P * 20000).astype(np.int64), axis=0, return_inverse=True)
weld = weld.ravel()
G = weld[F]
edges = np.concatenate([G[:, [0, 1]], G[:, [1, 2]], G[:, [2, 0]]])
have = set(map(tuple, edges.tolist()))
rim = {}
for a, b in edges.tolist():
    if (b, a) not in have and a != b:
        rim.setdefault(a, []).append(b)
# (which piece of the model a point belongs to: the body is the biggest, the cord and the whistle are small ones of their own)
root = np.arange(weld.max() + 1)


def find(i):
    while root[i] != i:
        root[i] = root[root[i]]
        i = root[i]
    return i


for a, b in edges.tolist():
    root[find(a)] = find(b)
piece = np.array([find(i) for i in range(len(root))])
faces_of = np.bincount(piece[G[:, 0]], minlength=len(root))
corner = np.full(len(root), -1)
corner[weld[::-1]] = np.arange(len(P))[::-1]  # one of the vertices at each point


def smallest(loop):
    """The triangles of the smallest surface over a loop of points (Klincsek's, exact; a hole here has a dozen or two)."""
    q, n = P[corner[loop]].astype(np.float64), len(loop)
    area = lambda i, k, j: 0.5 * np.linalg.norm(np.cross(q[k] - q[i], q[j] - q[i]))
    cost, via = np.zeros((n, n)), np.zeros((n, n), int)
    for span in range(2, n):
        for i in range(n - span):
            j = i + span
            best = min(((cost[i, k] + cost[k, j] + area(i, k, j)), k) for k in range(i + 1, j))
            cost[i, j], via[i, j] = best
    todo, tris = [(0, n - 1)], []
    while todo:
        i, j = todo.pop()
        if j - i < 2:
            continue
        k = via[i, j]
        tris.append((i, k, j))
        todo += [(i, k), (k, j)]
    return tris


new = {"P": [], "N": [], "UV": [], "J": [], "W": [], "F": []}
holes = 0
for start in list(rim):
    while rim.get(start):
        loop, here = [start], rim[start].pop()
        while here != start and rim.get(here):
            loop.append(here)
            here = rim[here].pop()
        if here != start or len(loop) < 3 or faces_of[piece[start]] < 2000:
            continue
        holes += 1
        loop = loop[::-1]  # (the other way round: the new faces look out as their neighbours do)
        # one clean colour for all of it, from the middle of the neighbouring face nearest the usual
        near = np.nonzero(np.isin(G, loop).sum(1) >= 2)[0]
        mid = UV[F[near]].mean(1)
        h, w = colour.shape[:2]
        seen = colour[np.clip((mid[:, 1] * h).astype(int), 0, h - 1), np.clip((mid[:, 0] * w).astype(int), 0, w - 1)].astype(float)
        uv = mid[np.argmin(np.abs(seen - np.median(seen, 0)).sum(1))]
        base = len(P) + len(new["P"])
        tris = smallest(loop)
        q = P[corner[loop]]
        # the way the surface looks at each point, with the new faces counted in: no crease down the mend
        look = np.zeros((len(loop), 3))
        for t in tris:
            look[list(t)] += np.cross(q[t[1]] - q[t[0]], q[t[2]] - q[t[0]])
        for i, v in enumerate(loop):
            f = F[(G == v).any(1)]
            look[i] += np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]]).sum(0)
        look /= np.linalg.norm(look, axis=1)[:, None] + 1e-12
        for i, v in enumerate(loop):
            N[weld == v] = look[i]
            new["P"].append(P[corner[v]])
            new["N"].append(look[i])
            new["UV"].append(uv)
            new["J"].append(J[corner[v]])
            new["W"].append(W[corner[v]])
        new["F"] += [[base + i for i in t] for t in tris]

# ---- under the hem ---------------------------------------------------------------------------------------------------
specks = 0
if who.get("under_hem"):
    (low, high), paint = who["under_hem"]
    h, w = colour.shape[:2]
    for i in np.nonzero(((P[F][:, :, 1] > low) & (P[F][:, :, 1] < high)).any(1))[0]:
        t = UV[F[i]] * [w, h] - 0.5
        lo, hi = np.floor(t.min(0)).astype(int) - 1, np.ceil(t.max(0)).astype(int) + 2
        X, Y = np.meshgrid(np.arange(max(lo[0], 0), min(hi[0], w)), np.arange(max(lo[1], 0), min(hi[1], h)))
        d = (t[1, 1] - t[2, 1]) * (t[0, 0] - t[2, 0]) + (t[2, 0] - t[1, 0]) * (t[0, 1] - t[2, 1])
        if abs(d) < 1e-9:
            continue
        a = ((t[1, 1] - t[2, 1]) * (X - t[2, 0]) + (t[2, 0] - t[1, 0]) * (Y - t[2, 1])) / d
        b = ((t[2, 1] - t[0, 1]) * (X - t[2, 0]) + (t[0, 0] - t[2, 0]) * (Y - t[2, 1])) / d
        c = 1 - a - b
        inside = np.minimum(np.minimum(a, b), c) > -0.25
        up = a * P[F[i, 0], 1] + b * P[F[i, 1], 1] + c * P[F[i, 2], 1]
        X, Y = X[inside & (up > low) & (up < high)], Y[inside & (up > low) & (up < high)]
        r, green, blue = colour[Y, X].astype(int).T
        cloth = (r > 60) & (green < r * 0.42) & (blue < r * 0.42)
        pale = (blue > r * 0.48) & (np.minimum(np.minimum(r, green), blue) < 0.8 * np.maximum(np.maximum(r, green), blue))
        odd = ((green > r + 4) | pale) & ~cloth  # (skin has far less blue in it; the white stripe is left white)
        colour[Y[odd], X[odd]] = paint
        specks += int(odd.sum())
# (a character with nothing green on them: every green texel is the old texture showing through, and takes the paint beside it)
if who.get("no_green"):
    from scipy.ndimage import distance_transform_edt

    r, green, blue = colour.astype(int).transpose(2, 0, 1)
    stray = (green > r + 4) & (green > blue)
    beside = distance_transform_edt(stray, return_distances=False, return_indices=True)
    colour = colour[beside[0], beside[1]]
    specks += int(stray.sum())
if specks:
    b = io.BytesIO()
    Image.fromarray(colour).save(b, "WEBP", quality=93, method=6)
    pictures["color"] = b.getvalue()

if holes:
    P, N, UV, J, W = (np.concatenate([was, np.array(new[k], was.dtype)]) for was, k in ((P, "P"), (N, "N"), (UV, "UV"), (J, "J"), (W, "W")))
    F = np.concatenate([F, np.array(new["F"])])
if holes or specks:
    mesh = {"POSITION": P, "NORMAL": N, "TEXCOORD_0": UV, "JOINTS_0": J, "WEIGHTS_0": W, "indices": F.reshape(-1)}
    g.write(out, mesh=mesh, images=pictures)
print(f"{name}: {holes} holes closed with {len(new['F'])} triangles, {specks} texels of the old paint covered")
