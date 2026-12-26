# Each coach's arm as arrays: the characters' own cartoon hand (hand.npz, a copy of tools/art/people/hand.npz, so what the
# coach sees is the hand on his body), a soft tube of that coach's build drawn out of its wrist, their polo sleeve with a fold
# or two, and the joints and weights to pose it by. build_toon.py makes the GLBs from these.
#
#   /usr/bin/python3 toon_mesh.py WORK_DIR
#
# Frame (metres, glTF axes): the wrist at the origin, the fingers toward -Z, the back of the hand +Y, the left thumb +X.
import json, math, os, sys
import numpy as np
from scipy.spatial import cKDTree

work = sys.argv[1]
here = os.path.dirname(os.path.abspath(__file__))
coaches = json.load(open(here + "/coaches.json"))
d = np.load(here + "/hand.npz")
P, F = d["P"].astype(float), d["F"].astype(np.int64)

# (the hand's own frame: fingers +y, thumb -x, back +z; a mirror of it is a left hand in ours, so the triangles turn over)
CUT = -0.64
F = F[(P[F][:, :, 1].mean(1) > CUT)]
F = F[:, [0, 2, 1]]
used = np.unique(F)
remap = -np.ones(len(P), int)
remap[used] = np.arange(len(used))
P, F = P[used], remap[F]

# The bones, along the fingers: the knuckle and the tip of each, in the hand's own units; z is the finger's own middle.
LINES = {
    "thumb": [(-0.17, -0.55), (-0.36, -0.19), (-0.5, 0.0), (-0.64, 0.14)],
    "index": [(-0.19, -0.03), (-0.23, 0.33), (-0.26, 0.54), (-0.27, 0.74)],
    "middle": [(0.075, 0.0), (0.075, 0.4), (0.07, 0.63), (0.07, 0.84)],
    "ring": [(0.31, -0.02), (0.36, 0.33), (0.39, 0.54), (0.41, 0.74)],
    "pinky": [(0.47, -0.11), (0.56, 0.16), (0.61, 0.33), (0.66, 0.49)],
}
FINGERS = list(LINES)


def middle_z(x, y):
    near = (np.abs(P[:, 0] - x) < 0.09) & (np.abs(P[:, 1] - y) < 0.07)
    return float((P[near, 2].min() + P[near, 2].max()) / 2) if near.any() else 0.0


joints = {f"{f}{k+1}": np.array([x, y, middle_z(x, y)]) for f, line in LINES.items() for k, (x, y) in enumerate(line)}
WRIST = np.array([0.12, -0.6, 0.0])

SCALE = 0.085  # metres to one of the hand's units: a big cartoon hand, 18 cm wrist to the tip
to = lambda q: np.stack([-(q[..., 0] - WRIST[0]), q[..., 2] - WRIST[2], -(q[..., 1] - WRIST[1])], -1) * SCALE
P = to(P)
joints = {k: to(v) for k, v in joints.items()}

# ---- weights: the nearest finger's chain above its knuckle, the palm below, the wrist into the forearm --------------
NAMES = ["upper", "forearm", "twist", "hand"] + [f"{f}{k}" for f in FINGERS for k in (1, 2, 3)]
ease = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))


def along(p, a, b):
    ab = b - a
    t = (p - a) @ ab / (ab @ ab)
    return t, np.linalg.norm(p - a - np.clip(t, 0, 1)[:, None] * ab, axis=1)


dist = np.stack([np.min([along(P, joints[f"{f}{k}"], joints[f"{f}{k+1}"])[1] for k in (1, 2, 3)], 0) for f in FINGERS], 1)
nearest = dist.argmin(1)
W = np.zeros((len(P), len(NAMES)))
for n, f in enumerate(FINGERS):
    mine = nearest == n
    chain = [joints[f"{f}{k}"] for k in (1, 2, 3, 4)]
    axis = (chain[3] - chain[0]) / np.linalg.norm(chain[3] - chain[0])
    s = (P - chain[0]) @ axis
    at = [(c - chain[0]) @ axis for c in chain]
    # how much it is the finger at all, then which of its three bones
    soft = 0.016 if f == "thumb" else 0.012
    is_finger = ease((s + soft) / (2 * soft)) * (dist[:, n] < (0.028 if f != "thumb" else 0.036)) * mine
    second = ease((s - at[1] + 0.008) / 0.016)
    third = ease((s - at[2] + 0.008) / 0.016)
    for k, share in ((1, 1 - second), (2, second * (1 - third)), (3, second * third)):
        W[:, NAMES.index(f"{f}{k}")] = is_finger * share
rest = 1 - W.sum(1)
forearmish = ease((P[:, 2] + 0.012) / 0.04)  # (toward the elbow from the wrist)
W[:, NAMES.index("hand")] = rest * (1 - forearmish)
W[:, NAMES.index("twist")] = rest * forearmish

# smoothed over the mesh, so that knuckles bend round
E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
E = np.concatenate([E, E[:, ::-1]])
count = np.maximum(np.bincount(E[:, 0], minlength=len(P)), 1)
for _ in range(3):
    mean = np.zeros_like(W)
    np.add.at(mean, E[:, 0], W[E[:, 1]])
    W = 0.45 * W + 0.55 * mean / count[:, None]
W /= W.sum(1)[:, None]

# ---- the wrist's open edge, in order, to draw the arm out of --------------------------------------------------------
directed = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
have = set(map(tuple, directed))
open_edges = {a: b for a, b in directed if (b, a) not in have}
loops = []
while open_edges:
    a = next(iter(open_edges))
    loop = [a]
    b = open_edges.pop(a)
    while b != a and b in open_edges:
        loop.append(b)
        b = open_edges.pop(b)
    loops.append(loop)
loop = max(loops, key=len)
print("wrist loop", len(loop), "other holes", [len(l) for l in loops if l is not loop])
L = np.array(loop)
centre = P[L].mean(0)
angle = np.arctan2(P[L, 1] - centre[1], P[L, 0] - centre[0])
# (the cut's ragged edge made a clean, round one: all at one height, evened along itself, and the ring next to it with it)
P[L, 2] = P[L, 2].mean()
for _ in range(6):
    P[L] = 0.5 * P[L] + 0.25 * (P[np.roll(L, 1)] + P[np.roll(L, -1)])
ragged = (P[:, 2] > P[L, 2].mean() - 0.006) & (P[:, 2] != P[L, 2].mean())
P[ragged, 2] = np.minimum(P[ragged, 2], P[L, 2].mean() - 0.002)
centre = P[L].mean(0)
turning = np.sign(np.sum(np.diff(np.unwrap(angle))))
angle = np.unwrap(angle)
angle = 0.35 * angle + 0.65 * (angle[0] + turning * 2 * np.pi * np.arange(len(L)) / len(L))

measured = lambda c, lo, hi: float(np.median([p["r"] for p in c["profile"] if p and lo <= p["s"] <= hi] or [np.nan]))
ELBOW_Z = 0.28
for who, c in coaches.items():
    stout = {"waters": 1.0, "brooks": 1.14, "rivers": 0.88, "storm": 1.36, "fontaine": 0.87, "marsh": 1.36}[who]
    hand = {"waters": 1.0, "brooks": 1.0, "rivers": 0.9, "storm": 1.14, "fontaine": 0.95, "marsh": 1.12}[who]
    length = {"waters": 1.06, "brooks": 0.9, "rivers": 0.98, "storm": 1.06, "fontaine": 1.1, "marsh": 0.93}[who]
    r0 = 0.023 * stout
    r1 = r0 * {"storm": 1.42, "marsh": 1.36, "brooks": 1.28, "fontaine": 1.1, "rivers": 1.14}.get(who, 1.14)
    hp = P * hand
    hj = {k: v * hand for k, v in joints.items()}
    elbow = np.array([0, 0, ELBOW_Z * length])
    edge = 0.14 * length  # where the sleeve's mouth is: a long bare forearm, more than the hand's length

    # the tube: rings from the wrist's own edge to inside the sleeve, rounding as they go
    z_from = hp[L, 2].mean()
    zs = np.linspace(z_from + 0.008, edge + 0.035, 13)
    rings = []
    cx, cy = centre[0] * hand, centre[1] * hand
    order = np.argsort(angle)
    sm_angle = angle
    for z in zs:
        u = ease((z - z_from) / 0.06)
        r = np.interp(z, [0.0, edge], [r0, r1])
        circle = np.stack([cx * (1 - ease(z / 0.1)) + r * np.cos(sm_angle), cy * (1 - ease(z / 0.1)) + r * 0.9 * np.sin(sm_angle), np.full(len(L), z)], 1)
        own = hp[L].copy()
        own[:, 2] = z
        rings.append(own * (1 - u) + circle * u)
    AP = np.concatenate([hp] + rings)
    AF = [tuple(f) for f in F]
    n = len(L)
    ids = [L] + [len(hp) + k * n + np.arange(n) for k in range(len(zs))]
    for a, b in zip(ids, ids[1:]):
        for i in range(n):
            j = (i + 1) % n
            # (the hole's edge runs a->b against the faces: the tube's faces run along it reversed)
            AF += [(a[j], a[i], b[i]), (a[j], b[i], b[j])]
    AW = np.concatenate([W, np.zeros((n * len(zs), len(NAMES)))])
    for k, z in enumerate(zs):
        sel = len(hp) + k * n + np.arange(n)
        twist = float(1 - ease((z - 0.03) / 0.1))
        keep = 1 - ease(z / 0.035)
        AW[sel] = W[L] * keep
        AW[sel, NAMES.index("twist")] += (1 - keep) * twist
        AW[sel, NAMES.index("forearm")] += (1 - keep) * (1 - twist)
    AW /= AW.sum(1)[:, None]
    AF = np.array(AF)
    # the wrist smoothed: no dimple where the tube was drawn out, no kink at the hand's edge (Taubin, which does not shrink)
    e = np.concatenate([AF[:, [0, 1]], AF[:, [1, 2]], AF[:, [2, 0]]])
    e = np.concatenate([e, e[:, ::-1]])
    deg = np.maximum(np.bincount(e[:, 0], minlength=len(AP)), 1)
    how = ease((AP[:, 2] + 0.045) / 0.02) * (1 - ease((AP[:, 2] - 0.035) / 0.02))
    for k in range(36):
        mean = np.zeros_like(AP)
        np.add.at(mean, e[:, 0], AP[e[:, 1]])
        AP = AP + (mean / deg[:, None] - AP) * ((0.55 if k % 2 == 0 else -0.57) * how)[:, None]
    # the end closed (inside the sleeve)
    last = len(hp) + (len(zs) - 1) * n + np.arange(n)
    AP = np.concatenate([AP, AP[last].mean(0)[None]])
    AW = np.concatenate([AW, AW[last[0]][None]])
    AF = np.concatenate([AF, [(last[(i + 1) % n], last[i], len(AP) - 1) for i in range(n)]])

    # ---- the sleeve: soft cloth with its thick band, a fold or two -------------------------------------------------
    rs = r1 * {"storm": 1.3, "marsh": 1.3, "brooks": 1.3}.get(who, 1.38)
    profile = [  # (z past the mouth, radius, part: 0 inside, 1 band, 2 cloth)
        (0.016, r1 * 0.9, 0), (0.003, r1 * 1.03, 0), (0.0, rs * 0.93, 1), (0.003, rs * 1.05, 1), (0.011, rs * 1.1, 1),
        (0.022, rs * 1.08, 1), (0.029, rs * 1.01, 1), (0.032, rs * 0.95, 2), (0.044, rs * 1.04, 2), (0.06, rs * 1.0, 2),
        (0.078, rs * 1.11, 2), (0.1, rs * 1.07, 2), (0.135, rs * 1.13, 2), (0.175, rs * 1.0, 2), (0.19, 0.002, 2),
    ]
    SEG = 24
    SP, SF, Suv, SW, Sz = [], [], [], [], []
    run = [0.0]
    for (a, b) in zip(profile, profile[1:]):
        run.append(run[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    rng = np.random.default_rng(7)
    ripple = rng.uniform(0, 6.3, 6)
    for i, (dz, r, part) in enumerate(profile):
        for k in range(SEG + 1):
            a = 2 * math.pi * (k % SEG) / SEG
            # the cloth never a turned part: its mouth a little oval and uneven, folds gathering up the arm
            soft = 0.028 * math.sin(2 * a + ripple[0]) + 0.018 * math.sin(3 * a + ripple[1])
            fold = 0.0
            if part == 2:
                fold = (0.075 * math.sin(3 * a + dz * 75 + ripple[2]) + 0.045 * math.sin(5 * a - dz * 130 + ripple[3])) * ease((dz - 0.03) / 0.03) * (dz < 0.17)
            wave = (0.004 * math.sin(2 * a + ripple[4])) * (part != 0)
            rr = r * (1 + soft + fold)
            SP.append((math.cos(a) * rr, math.sin(a) * rr * 0.93, edge + dz + wave))
            Suv.append((k / SEG, 0.005 + 0.23 * min(1.0, run[i] / 0.3)))
            w = np.zeros(len(NAMES))
            up = float(ease((edge + dz - elbow[2] + 0.04) / 0.09))
            w[NAMES.index("forearm")], w[NAMES.index("upper")] = 1 - up, up
            SW.append(w)
    for i in range(len(profile) - 1):
        for k in range(SEG):
            q = i * (SEG + 1) + k
            SF += [(q, q + 1, q + SEG + 2), (q, q + SEG + 2, q + SEG + 1)]
    SP = np.array(SP)
    j = dict(hj)
    j["elbow"], j["wrist"] = elbow, np.zeros(3)
    np.savez_compressed(f"{work}/{who}-mesh.npz", P=AP, F=AF, W=AW, SP=SP, SF=np.array(SF), SW=np.array(SW), Suv=np.array(Suv),
                        edge=edge, names=NAMES, **{"J_" + k: v for k, v in j.items()})
    print(who, "arm", len(AF), "sleeve", len(SF), "triangles")
