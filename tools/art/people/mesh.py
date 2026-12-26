# Step 2, in Blender: the body welded, smoothed, rounded (curved midpoints) and brought to its triangle budget, its mitten hands cut off at the
# wrist and the made hand (hand.npz) bridged on, and its ambient occlusion worked out per vertex.
#   tools/blender/run.sh tools/art/people/mesh.py -- NAME WORKDIR
import os, sys, math, random
import numpy as np
import bpy, bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from people import PEOPLE

name, work = sys.argv[sys.argv.index("--") + 1 :]
who = PEOPLE[name]
d = np.load(f"{work}/{name}/in.npz")
names = [str(n) for n in d["names"]]
at = d["at"]
NJ = len(names)
canon = [n.lower().replace(".", "").replace("_", "") for n in names]

def joint(*tries):
    for t in tries:
        if t in canon:
            return canon.index(t)
    raise KeyError(tries)

SIDES = {
    "R": (joint("righthand", "handr"), joint("rightforearm", "forearmr")),
    "L": (joint("lefthand", "handl"), joint("leftforearm", "forearml")),
}

def part_of(n):
    side = "L" if (n.startswith("left") or n.endswith("l") and n[:-1] in ("shin", "thigh", "foot", "hand", "forearm", "upperarm", "shoulder")) else "R"
    if "head" in n:
        return "head"
    if "forearm" in n or (("arm" in n) and "armature" not in n):
        return "arm" + side if "shoulder" not in n else "torso"
    if "hand" in n:
        return "hand" + side
    if "foot" in n or "toe" in n:
        return "foot" + side
    if "leg" in n or "shin" in n or "thigh" in n:
        return "leg" + side
    return "torso"

PARTS = ["head", "torso", "armL", "armR", "handL", "handR", "legL", "legR", "footL", "footR"]
part_joint = np.array([PARTS.index(part_of(n)) for n in canon])

# ---- weld (Meshy's atlas splits every island's edge) ------------------------------------------------------------
P, F, J, W = d["P"].astype(np.float64), d["F"].astype(np.int64), d["J"], d["W"].astype(np.float64)
key = np.round(P * 2e4).astype(np.int64)
_, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
inv = inv.ravel()
P = P[first]
weights = np.zeros((len(P), NJ))
for k in range(4):

    weights[np.arange(len(P)), J[first, k]] += W[first, k]
F = inv[F]
F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
face_pts = d["face"]

# the extra channels carried as vertex groups: weights, then the hand's tint (r, g, b, halved) and whether a vertex is of a made hand
EXTRA = 4

def make(verts, faces, chans):
    bm = bmesh.new()
    layer = bm.verts.layers.deform.verify()
    bv = [bm.verts.new(v) for v in verts]
    for v, c in zip(bv, chans):
        for k in np.nonzero(c > 1e-4)[0]:
            v[layer][int(k)] = float(c[k])
    for f in faces:
        try:
            bm.faces.new([bv[i] for i in f])
        except ValueError:
            pass
    bm.normal_update()
    return bm

def read(bm):
    layer = bm.verts.layers.deform.verify()
    bm.verts.index_update()
    P = np.array([v.co for v in bm.verts])
    C = np.zeros((len(P), NJ + EXTRA))
    for v in bm.verts:
        for k, w in v[layer].items():
            C[v.index, k] = w
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.verts.index_update()
    F = np.array([[v.index for v in f.verts] for f in bm.faces])
    return P, F, C



def open_edges(F):
    e = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), axis=1)
    return (np.unique(e, axis=0, return_counts=True)[1] == 1).sum()


def remesh(P, F, weights, voxel):
    """A model torn into flaps (thousands of open edges) made whole again: a voxel skin over it, its weights from the nearest old surface."""
    mesh = bpy.data.meshes.new("torn")
    mesh.from_pydata([tuple(p) for p in P], [], [tuple(int(i) for i in f) for f in F])
    ob = bpy.data.objects.new("torn", mesh)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    mod = ob.modifiers.new("v", "REMESH")
    mod.mode, mod.voxel_size = "VOXEL", voxel
    bpy.ops.object.modifier_apply(modifier="v")
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    # (only the outer skin: the shells inside and the crumbs go)
    seen, shells = set(), []
    for v in bm.verts:
        if v in seen:
            continue
        stack, shell = [v], []
        seen.add(v)
        while stack:
            x = stack.pop()
            shell.append(x)
            for e in x.link_edges:
                y = e.other_vert(x)
                if y not in seen:
                    seen.add(y)
                    stack.append(y)
        shells.append(shell)
    shells.sort(key=len, reverse=True)
    bmesh.ops.delete(bm, geom=[v for s in shells[1:] for v in s], context="VERTS")
    bm.verts.index_update()
    Q = np.array([v.co for v in bm.verts])
    G = np.array([[v.index for v in f.verts] for f in bm.faces])
    bm.free()
    bpy.data.objects.remove(ob)
    bvh = BVHTree.FromPolygons([Vector(p) for p in P], [tuple(int(i) for i in f) for f in F])
    out = np.zeros((len(Q), weights.shape[1]))
    from mathutils.geometry import barycentric_transform

    unit = [Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))]
    for i, q in enumerate(Q):
        hit = bvh.find_nearest(Vector(q))
        f = F[hit[2]]
        b = barycentric_transform(hit[0], *[Vector(P[k]) for k in f], *unit)
        b = np.clip(np.array(b), 0, 1)
        out[i] = (b[:, None] * weights[f]).sum(0) / (b.sum() or 1)
    return Q, G, out


print(name, "open edges", open_edges(F))
remeshed = open_edges(F) > 500 or bool(who.get("remesh"))
if remeshed:
    P, F, weights = remesh(P, F, weights, 0.0045)
    print(name, "remeshed", len(F), "open", open_edges(F))

if who.get("joints"):  # (a knee and an elbow bend by how far down the limb a point is, and by nothing else: stray weights tore the calf)
    for side in ("left", "right"):
        for upper, lower, end in (("upleg", "leg", "foot"), ("arm", "forearm", "hand")):
            u, l, e = (joint(side + n) for n in (upper, lower, end))
            axis = (at[e] - at[u]) / np.linalg.norm(at[e] - at[u])
            t = np.clip(((P - at[l]) @ axis / who["joints"] + 1) / 2, 0, 1)
            both = weights[:, u] + weights[:, l]
            share = t * t * (3 - 2 * t)
            weights[:, u], weights[:, l] = both * (1 - share), both * share

chans = np.zeros((len(P), NJ + EXTRA))
chans[:, :NJ] = weights
chans[:, NJ : NJ + 3] = 0.5
bm = make(P, F, chans)

# ---- hands -------------------------------------------------------------------------------------------------------
H = np.load(f"{HERE}/hand.npz")
HP, HF, HT = H["P"].astype(np.float64), H["F"].astype(np.int64), H["tint"].astype(np.float64)
height = HP[:, 1].max() - HP[:, 1].min()
wrist_y = HP[:, 1].min() + 0.13 * height

def loops(edges):
    """The closed walks of a set of boundary edges, longest first."""
    nb = {}
    for e in edges:
        a, b = e.verts
        nb.setdefault(a, []).append(b)
        nb.setdefault(b, []).append(a)
    done, out = set(), []
    for v in nb:
        if v in done:
            continue
        walk, prev, at_ = [], None, v
        while at_ not in done:
            done.add(at_)
            walk.append(at_)
            nxt = [n for n in nb[at_] if n is not prev and n not in done]
            if not nxt:
                break
            prev, at_ = at_, nxt[0]
        out.append(walk)
    return sorted(out, key=len, reverse=True)


def cut_off(bm, doomed, origin, axis):
    """Removes the doomed vertices and returns the ring left where they were, laid flat on the cut."""
    before = {e for e in bm.edges if e.is_boundary}
    bmesh.ops.delete(bm, geom=list(doomed), context="VERTS")
    rings = loops([e for e in bm.edges if e.is_boundary and e not in before])
    for other in rings[1:]:  # (a second, small hole: closed)
        if len(other) > 2:
            bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary and e.verts[0] in other and e.verts[1] in other])
    for v in rings[0]:
        v.co -= axis * (v.co - origin).dot(axis)
    return rings[0]


def zip_rings(bm, a, b, centre, axis):
    """Triangles between two rings round the same axis, each walked once by its angle."""
    u = axis.orthogonal().normalized()
    w = axis.cross(u)

    def turned(ring):
        ang = [math.atan2((v.co - centre).dot(w), (v.co - centre).dot(u)) for v in ring]
        sweep = sum((ang[(i + 1) % len(ang)] - ang[i] + math.pi) % (2 * math.pi) - math.pi for i in range(len(ang)))
        if sweep < 0:
            ring, ang = ring[::-1], ang[::-1]
        start = min(range(len(ang)), key=lambda i: abs(ang[i]))
        ring, ang = ring[start:] + ring[:start], ang[start:] + ang[:start]
        t, turn = [0.0], 0.0
        for i in range(1, len(ang)):
            turn += (ang[i] - ang[i - 1] + math.pi) % (2 * math.pi) - math.pi
            t.append(max(turn, t[-1]))
        return ring, t + [2 * math.pi]

    a, ta = turned(a)
    b, tb = turned(b)
    i = j = made = 0
    while i < len(a) or j < len(b):
        step_a = j >= len(b) or (i < len(a) and ta[i + 1] <= tb[j + 1])
        tri = (a[i % len(a)], a[(i + 1) % len(a)], b[j % len(b)]) if step_a else (a[i % len(a)], b[(j + 1) % len(b)], b[j % len(b)])
        i, j = (i + 1, j) if step_a else (i, j + 1)
        try:
            bm.faces.new(tri)
            made += 1
        except ValueError:
            pass
    return made


BACK = who.get("cut", 0.045)  # how far up the forearm the old hand is cut off, metres
for side, (hand, fore) in SIDES.items():
    w = Vector(at[hand])
    axis = (w - Vector(at[fore])).normalized()
    layer = bm.verts.layers.deform.verify()
    region = [v for v in bm.verts if v[layer].get(hand, 0) + v[layer].get(fore, 0) > 0.5 and (v.co - w).dot(axis) > -0.13]
    rset = set(region)
    old_tip = max((v.co - w).dot(axis) for v in region)
    cut = w - axis * BACK
    doomed = [v for v in region if (v.co - cut).dot(axis) > 0]
    arm_loop = cut_off(bm, doomed, cut, axis)
    centre = sum((v.co for v in arm_loop), Vector()) / len(arm_loop)
    r_arm = sum((v.co - centre).length for v in arm_loop) / len(arm_loop)
    arm_chan = np.zeros(NJ + EXTRA)
    for v in arm_loop:
        for k, x in v[layer].items():
            arm_chan[k] += x
    arm_chan[:NJ] /= arm_chan[:NJ].sum()

    # the made hand, put on: fingers along the arm, its back up, its thumb to the front
    up = Vector((0, 1, 0))
    back = (up - axis * up.dot(axis)).normalized()
    front = Vector((0, 0, 1))
    thumb = (front - axis * front.dot(axis) - back * front.dot(back)).normalized()
    ring = HP[np.abs(HP[:, 1] - wrist_y) < 0.03 * height]
    cx, cz = (ring[:, 0].max() + ring[:, 0].min()) / 2, (ring[:, 2].max() + ring[:, 2].min()) / 2
    r_hand = np.mean(np.hypot(ring[:, 0] - cx, ring[:, 2] - cz))
    reach = old_tip + BACK
    s = reach * who.get("hand_size", 1.04) / (HP[:, 1].max() - wrist_y)
    along = (HP[:, 1] - wrist_y) * s
    k = r_arm / (r_hand * s)
    t = np.clip(1 - along / (0.35 * reach), 0, 1) ** 2
    radial = 1 + (k - 1) * t
    Q = (np.array(centre)
         + along[:, None] * np.array(axis)
         + ((HP[:, 2] - cz) * s * radial)[:, None] * np.array(back)
         + (-(HP[:, 0] - cx) * s * radial)[:, None] * np.array(thumb))
    flip = np.linalg.det(np.array([axis, back, thumb])) > 0  # (fingers, back, thumb from (y, z, -x): a mirrored hand turns its faces)
    flip = np.linalg.det(np.column_stack([-np.array(thumb), np.array(axis), np.array(back)])) < 0
    hf = HF[:, ::-1] if flip else HF
    hc = np.zeros((len(Q), NJ + EXTRA))
    blend = np.clip(along / (0.22 * reach), 0, 1)[:, None]
    hc[:, :NJ] = arm_chan[:NJ] * (1 - blend)
    hc[:, hand] += blend[:, 0]
    hc[:, NJ : NJ + 3] = np.clip(HT * 0.5, 0.01, 1)
    hc[:, NJ + 3] = 1
    hb = make(Q, hf, hc)
    plane = centre + axis * 0.006
    hand_ring = cut_off(hb, [v for v in hb.verts if (v.co - plane).dot(axis) < 0], plane, axis)
    ids = {v: i for i, v in enumerate(hand_ring)}
    hb.verts.index_update()
    order = [v.index for v in hand_ring]
    hP, hF, hC = read(hb)
    hb.free()
    layer = bm.verts.layers.deform.verify()
    new = [bm.verts.new(v) for v in hP]
    for v, c in zip(new, hC):
        for kk in np.nonzero(c > 1e-4)[0]:
            v[layer][int(kk)] = float(c[kk])
    for f in hF:
        bm.faces.new([new[i] for i in f])
    made = zip_rings(bm, arm_loop, [new[i] for i in order], centre, axis)
    print(name, side, "hand: arm ring", len(arm_loop), "hand ring", len(order), "zipped", made, "open", sum(e.is_boundary for e in bm.edges),
          "r_arm %.3f k %.2f reach %.3f" % (r_arm, k, reach))
bm.normal_update()
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
P, F, C = read(bm)
bm.free()

# ---- smooth, then round (curved midpoints) ------------------------------------------------------------------------
def normals(P, F):
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    N = np.zeros_like(P)
    for k in range(3):
        np.add.at(N, F[:, k], fn)
    return N / (np.linalg.norm(N, axis=1)[:, None] + 1e-20)

def neighbours(n, F):
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    return np.concatenate([e, e[:, ::-1]])

def near_face(P):
    """0 where the body lies under a coach's face parts (it must not move), 1 away from them."""
    if not len(face_pts):
        return np.ones(len(P))
    from mathutils.kdtree import KDTree

    kd = KDTree(len(face_pts))
    for i, p in enumerate(face_pts):
        kd.insert(p, i)
    kd.balance()
    return np.clip(np.array([kd.find(p)[2] for p in P]) / 0.03 - 0.3, 0, 1)

# (the join at the wrist eased first, harder than the rest)
E = neighbours(len(P), F)
count = np.zeros(len(P))
np.add.at(count, E[:, 0], 1)
join = np.zeros(len(P))
for side, (hand, fore) in SIDES.items():
    w = at[hand]
    axis = (w - at[fore]) / np.linalg.norm(w - at[fore])
    off = P - (w - axis * BACK)
    join = np.maximum(join, np.clip(1 - np.abs(off @ axis) / 0.035, 0, 1) * (np.linalg.norm(off, axis=1) < 0.11))
for it in range(16):
    for lam in (0.5, -0.52):
        mean = np.zeros_like(P)
        np.add.at(mean, E[:, 0], P[E[:, 1]])
        P = P + lam * join[:, None] * (mean / np.maximum(count, 1)[:, None] - P)
if who.get("wrist"):  # (a fine mesh keeps a ledge there: eased over more of the forearm, metres up it and passes)
    up, passes = who["wrist"]
    ease = np.zeros(len(P))
    for side, (hand, fore) in SIDES.items():
        w = at[hand]
        axis = (w - at[fore]) / np.linalg.norm(w - at[fore])
        off = P - (w - axis * BACK)
        s = off @ axis
        near = np.linalg.norm(off - s[:, None] * axis, axis=1) < 0.09
        ease = np.maximum(ease, near * np.clip(np.where(s < 0, 1 + s / up, 1 - s / 0.045), 0, 1) ** 0.5)
    for it in range(passes):
        mean = np.zeros_like(P)
        np.add.at(mean, E[:, 0], P[E[:, 1]])
        P = P + 0.5 * ease[:, None] * (mean / np.maximum(count, 1)[:, None] - P)
count = np.zeros(len(P))
np.add.at(count, E[:, 0], 1)
amount = near_face(P)
for it in range(10):
    for lam in (0.5, -0.53):  # Taubin: smooths without shrinking
        mean = np.zeros_like(P)
        np.add.at(mean, E[:, 0], P[E[:, 1]])
        P = P + lam * amount[:, None] * (mean / np.maximum(count, 1)[:, None] - P)

def round_out(P, F, C, alpha=0.7):
    N = normals(P, F)
    e = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), axis=1)
    edges, inv = np.unique(e, axis=0, return_inverse=True)
    inv = inv.reshape(3, -1).T + len(P)
    a, b = edges[:, 0], edges[:, 1]
    mid = (P[a] + P[b]) / 2
    pa = mid - np.einsum("ij,ij->i", mid - P[a], N[a])[:, None] * N[a]
    pb = mid - np.einsum("ij,ij->i", mid - P[b], N[b])[:, None] * N[b]
    amt = alpha * np.clip((np.einsum("ij,ij->i", N[a], N[b]) - 0.2) / 0.5, 0, 1)
    mid = mid + amt[:, None] * ((pa + pb) / 2 - mid)
    m01, m12, m20 = inv[:, 0], inv[:, 1], inv[:, 2]
    f0, f1, f2 = F[:, 0], F[:, 1], F[:, 2]
    F = np.concatenate([np.stack(t, 1) for t in ((f0, m01, m20), (m01, f1, m12), (m20, m12, f2), (m01, m12, m20))])
    return np.concatenate([P, mid]), F, np.concatenate([C, (C[a] + C[b]) / 2])

if len(F) < who["tris"] * 1.3:
    P, F, C = round_out(P, F, C)

# ---- down to the budget (Blender's collapse keeps the groups and keeps what is curved) ------------------------------
def as_object(P, F, C):
    mesh = bpy.data.meshes.new("body")
    mesh.from_pydata([tuple(p) for p in P], [], [tuple(int(i) for i in f) for f in F])
    ob = bpy.data.objects.new("body", mesh)
    bpy.context.scene.collection.objects.link(ob)
    groups = [ob.vertex_groups.new(name=str(i)) for i in range(C.shape[1])]
    for i, row in enumerate(C):
        for k in np.nonzero(row > 1e-4)[0]:
            groups[k].add([i], float(row[k]), "REPLACE")
    return ob

ob = as_object(P, F, C)
if who.get("even"):
    limb = C[:, [k for k in range(NJ) if PARTS[part_joint[k]][:3] in ("arm", "leg")]].sum(1)
    even = ob.vertex_groups.new(name="even")
    for i, w in enumerate(1 - 0.5 * np.clip(limb, 0, 1)):
        even.add([i], float(w), "REPLACE")
bpy.context.view_layer.objects.active = ob
for attempt in range(3):
    n = len(ob.data.polygons)
    if n <= who["tris"] * 1.01:
        break
    mod = ob.modifiers.new("d", "DECIMATE")
    mod.ratio = who["tris"] / n
    mod.use_collapse_triangulate = True
    if who.get("even"):  # (straight limbs lose every ring, a knee or an elbow then breaks into shards: there long edges cost more)
        mod.vertex_group, mod.vertex_group_factor = "even", float(os.environ.get("EVEN", who["even"]))
    bpy.ops.object.modifier_apply(modifier="d")
me = ob.data
_bm = bmesh.new()
_bm.from_mesh(me)
bmesh.ops.delete(_bm, geom=[v for v in _bm.verts if not v.link_faces], context="VERTS")
_bm.to_mesh(me)
_bm.free()
P = np.array([v.co for v in me.vertices])
F = np.array([list(p.vertices) for p in me.polygons])
C = np.zeros((len(P), NJ + EXTRA))
for v in me.vertices:
    for g in v.groups:
        if g.group < NJ + EXTRA:
            C[v.index, g.group] = g.weight
C[:, :NJ] /= C[:, :NJ].sum(1)[:, None]
print(name, "tris", len(F), "verts", len(P))

# (the atlas is laid out in paint.py, by xatlas)
dom = part_joint[C[:, :NJ].argmax(1)]
if remeshed:  # (the voxel skin keeps the old facets: eased once more at the final size)
    E = neighbours(len(P), F)
    count = np.zeros(len(P))
    np.add.at(count, E[:, 0], 1)
    amount = near_face(P)
    for it in range(5):
        for lam in (0.5, -0.53):
            mean = np.zeros_like(P)
            np.add.at(mean, E[:, 0], P[E[:, 1]])
            P = P + lam * amount[:, None] * (mean / np.maximum(count, 1)[:, None] - P)
if len(face_pts):
    # round the eyes, brows and moustache the head is exactly where it was (a hair lower): a rounded or collapsed triangle would poke
    # through a shut lid
    was = BVHTree.FromPolygons([Vector(p) for p in d["P"]], [tuple(int(i) for i in f) for f in d["F"]])
    stay = 1 - near_face(P)
    N = normals(P, F)
    for i in np.nonzero(stay > 0)[0]:
        hit = was.find_nearest(Vector(P[i]), 0.02)
        if hit[0] is not None:
            P[i] += stay[i] * (np.array(hit[0]) - N[i] * 0.0025 - P[i])
N = normals(P, F)

# the soles stay exactly as deep as they were (the clips are grounded to them: rig-check.mjs)
for side in (-1, 1):
    was = d["P"][(d["P"][:, 0] * side > 0) & (d["P"][:, 1] < 0.12), 1].min()
    mine = (P[:, 0] * side > 0) & (P[:, 1] < 0.12)
    was -= who.get("sole", 0.002 if remeshed else 0.0)
    P[mine, 1] += (was - P[mine, 1].min()) * np.clip((0.12 - P[mine, 1]) / 0.1, 0, 1)

# ---- torn places the old model had (a collar's points, a placket): small holes closed, the relief there eased --------------------------
if who.get("heal"):
    half = {}
    for f in F:
        for a_, b_ in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0])):
            half[(int(a_), int(b_))] = True
    edge = {a_: b_ for a_, b_ in half if (b_, a_) not in half}
    shut = []
    while edge:
        loop = [next(iter(edge))]
        while loop[-1] in edge:
            loop.append(edge.pop(loop[-1]))
        if loop[0] == loop[-1] and len(loop) < 40:
            shut += [(loop[0], loop[i + 1], loop[i]) for i in range(1, len(loop) - 2)]
    if shut:
        F = np.concatenate([F, np.array(shut)])
    ease = np.zeros(len(P))
    for x, y, r in who["heal"]:
        d_ = np.hypot(P[:, 0] - x, P[:, 1] - y) / r
        ease = np.maximum(ease, np.clip(2 - 2 * d_, 0, 1) * (P[:, 2] > 0.02))
    E_ = neighbours(len(P), F)
    cnt_ = np.zeros(len(P))
    np.add.at(cnt_, E_[:, 0], 1)
    for it in range(40):
        mean_ = np.zeros_like(P)
        np.add.at(mean_, E_[:, 0], P[E_[:, 1]])
        P = P + 0.5 * ease[:, None] * (mean_ / np.maximum(cnt_, 1)[:, None] - P)
    N = normals(P, F)
    print(name, "healed: faces closing holes", len(shut), "vertices eased", int((ease > 0).sum()))

# ---- a coach's whistle: the old one and its cord pressed back into the shirt, the made ones hung there ------------------
whistle = np.zeros(len(P))
if who.get("cord"):
    from whistle import build, cord_path, zone

    legs, box = cord_path(who["cord"])
    dom_ = part_joint[C[:, :NJ].argmax(1)]
    torso = (dom_ == PARTS.index("torso")) | (dom_ == PARTS.index("head")) & (P[:, 1] < legs[0][0, 1] + 0.05)
    old_zone = zone(P, who["cord"], 0.02)
    front = torso & ~old_zone & (P[:, 2] > 0.02)

    def surface(x, y, around=None):
        """The shirt's height at (x, y), from what stands round the old cord and whistle (a plane through the near points)."""
        Q = P[front] if around is None else around
        d2 = (Q[:, 0] - x) ** 2 + (Q[:, 1] - y) ** 2
        near = np.argsort(d2)[:60]
        w = 1 / (d2[near] + 0.0004)
        A = np.stack([np.ones(len(near)), Q[near, 0] - x, Q[near, 1] - y], 1)
        fit = np.linalg.lstsq(A * w[:, None], Q[near, 2] * w, rcond=None)[0]
        for _ in range(2):  # (without what stands proud of the shirt: a collar, a button)
            w2 = w * np.where(Q[near, 2] - A @ fit > 0.005, 0.02, 1)
            fit = np.linalg.lstsq(A * w2[:, None], Q[near, 2] * w2, rcond=None)[0]
        return float(fit[0])

    pressed = 0
    for i in np.nonzero(old_zone & torso)[0]:
        flat = surface(P[i, 0], P[i, 1])
        if 0.0015 < P[i, 2] - flat < 0.14:
            P[i, 2] = flat
            pressed += 1
    E_ = neighbours(len(P), F)
    cnt_ = np.zeros(len(P))
    np.add.at(cnt_, E_[:, 0], 1)
    ease = (old_zone & torso).astype(float)
    for it in range(8):
        mean_ = np.zeros_like(P)
        np.add.at(mean_, E_[:, 0], P[E_[:, 1]])
        P = P + 0.5 * ease[:, None] * (mean_ / np.maximum(cnt_, 1)[:, None] - P)

    shirt = np.nonzero(torso & (P[:, 2] > 0.02))[0]

    def weights_at(q):
        i = shirt[np.argmin(((P[shirt] - q) ** 2).sum(1))]
        c = C[i].copy()
        c[NJ:] = 0
        c[NJ : NJ + 3] = 0.5
        return c

    join = (legs[0][-1] + legs[1][-1]) / 2
    on = P[torso & (P[:, 2] > 0.02)]
    wP, wF, tone = build()
    low = join[1] - 0.04  # (the barrel hangs below its ring)
    out = max(surface(join[0], y, on) for y in (join[1], low, low - 0.02))
    wP = wP + np.array([join[0], low, out + 0.022])
    add = [(wP, wF, tone, [weights_at(np.array([join[0], low, out]))] * len(wP))]
    # the cord: from under each side of the collar down the shirt to the ring
    for leg in legs:
        up = leg[0] - leg[1]
        pts = np.concatenate([[leg[0] + up / np.linalg.norm(up) * 0.002], leg])
        pts[-1] = join + [0, 0.004]
        t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
        u = np.linspace(0, t[-1], 13)
        path = np.stack([np.interp(u, t, pts[:, 0]), np.interp(u, t, pts[:, 1])], 1)
        z = np.array([surface(x, y, on) for x, y in path]) + 0.0055
        z[0] -= 0.008
        z[1] -= 0.004
        z[-1] = out + 0.022
        z[-2] = max(z[-2], (z[-3] + z[-1]) / 2)
        for _ in range(2):
            z[1:-1] = np.maximum(z[1:-1], (z[:-2] + z[1:-1] + z[2:]) / 3)
        c3 = np.concatenate([path, z[:, None]], 1)
        verts, faces, held = [], [], []
        for k, q in enumerate(c3):
            d = c3[min(k + 1, len(c3) - 1)] - c3[max(k - 1, 0)]
            d /= np.linalg.norm(d)
            side = np.cross(d, [0, 0, 1.0])
            side /= np.linalg.norm(side)
            over = np.cross(side, d)
            w = weights_at(q)
            for j in range(8):
                a_ = 2 * math.pi * j / 8
                verts.append(q + 0.0032 * (math.cos(a_) * side + math.sin(a_) * over))
                held.append(w)
            if k:
                for j in range(8):
                    p0, p1, q0, q1 = (k - 1) * 8 + j, (k - 1) * 8 + (j + 1) % 8, k * 8 + j, k * 8 + (j + 1) % 8
                    faces += [(p0, p1, q1), (p0, q1, q0)]
        verts, faces = np.array(verts), np.array(faces)
        # (outward, whichever way the leg runs)
        f0 = faces[0]
        n0 = np.cross(verts[f0[1]] - verts[f0[0]], verts[f0[2]] - verts[f0[0]])
        if n0 @ (verts[f0].mean(0) - c3[:2].mean(0)) < 0:
            faces = faces[:, ::-1]
        add.append((verts, faces, np.full(len(verts), 0.65), held))
    for verts, faces, tone_, held in add:
        F = np.concatenate([F, faces + len(P)])
        P = np.concatenate([P, verts])
        C = np.concatenate([C, np.array(held)])
        whistle = np.concatenate([whistle, tone_])
        dom = np.concatenate([dom, np.full(len(verts), PARTS.index("torso"))])
    N = normals(P, F)
    print(name, "whistle and cord: pressed", pressed, "cord and whistle tris", sum(len(a[1]) for a in add))

# ---- ambient occlusion: rays from every vertex over its half of the sky --------------------------------------------
bvh = BVHTree.FromPolygons([Vector(p) for p in P], [tuple(int(i) for i in f) for f in F])
random.seed(1)
dirs = []
while len(dirs) < 48:
    v = Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-1, 1)))
    if 0.05 < v.length < 1:
        dirs.append(v.normalized())
AO = np.ones(len(P))
for i, p in enumerate(P):
    n = Vector(N[i])
    origin = Vector(p) + n * 0.003
    hits = total = 0.0
    for dd in dirs:
        if dd.dot(n) < 0:
            dd = -dd
        w = dd.dot(n)
        total += w + 1e-9
        h = bvh.ray_cast(origin, dd, 0.22)
        if h[0] is not None:
            hits += w * (1 - h[3] / 0.22) ** 0.5
    AO[i] = 1 - hits / total
for it in range(2):
    E = neighbours(len(P), F)
    mean, count = np.zeros(len(P)), np.zeros(len(P))
    np.add.at(mean, E[:, 0], AO[E[:, 1]])
    np.add.at(count, E[:, 0], 1)
    AO = 0.5 * AO + 0.5 * mean / np.maximum(count, 1)
np.savez_compressed(
    f"{work}/{name}/mesh.npz", P=P, F=F, N=N, W=C[:, :NJ], tint=C[:, NJ : NJ + 3] * 2, hand=C[:, NJ + 3], AO=AO,
    part=dom, parts=np.array(PARTS), whistle=whistle,
)
