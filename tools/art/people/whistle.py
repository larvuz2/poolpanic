# The coaches' whistle (26 December 2026, the creator's camera sees it in every intro): the classic pea whistle, a round barrel with a flat
# mouthpiece, the slot on top with its pea, and a ring for the cord. Built in Blender's bmesh, about 700 triangles; local axes x right, y up,
# z out of the chest, its middle at the barrel's. `build()` gives vertices, triangles and, per vertex, 1 for silver, 0.5 for the dark slot.
import math
import numpy as np

try:  # (Blender's; paint.py reads only where the cord ran)
    import bmesh
    from mathutils import Matrix, Vector
except ImportError:
    bmesh = None

R, T = 0.031, 0.019  # the barrel's radius and half its thickness


def part(make, tone, bevel=0.0):
    bm = bmesh.new()
    make(bm)
    if bevel:
        bmesh.ops.bevel(bm, geom=list(bm.edges) , offset=bevel, segments=2, affect="EDGES", profile=0.6, clamp_overlap=True) if False else None
        sharp = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 0.9]
        bmesh.ops.bevel(bm, geom=sharp, offset=bevel, segments=2, affect="EDGES", profile=0.6, clamp_overlap=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.verts.index_update()
    P = np.array([v.co for v in bm.verts])
    F = np.array([[v.index for v in f.verts] for f in bm.faces])
    bm.free()
    return P, F, np.full(len(P), tone)


def barrel(bm):
    bmesh.ops.create_cone(bm, cap_ends=True, segments=28, radius1=R, radius2=R, depth=2 * T)


def box(x0, x1, y0, y1, z, taper=1.0):
    def make(bm):
        bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            far = v.co.x > 0
            v.co.x = x1 if far else x0
            top = v.co.y > 0
            v.co.y = y1 if top else (y0 + (y1 - y0) * (1 - taper) if far else y0)
            v.co.z *= 2 * z

    return make


def pea(bm):
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.0072)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0.008, R + 0.0008, 0))


def ring(bm):
    major, minor, n, m = 0.0125, 0.0034, 18, 8
    a = math.radians(138)
    centre = Vector((math.cos(a) * (R + 0.009), math.sin(a) * (R + 0.009), 0))
    rows = []
    for i in range(n):
        u = 2 * math.pi * i / n
        out = Vector((math.cos(u), math.sin(u), 0))
        rows.append([bm.verts.new(centre + out * (major + minor * math.cos(2 * math.pi * j / m)) + Vector((0, 0, minor * math.sin(2 * math.pi * j / m)))) for j in range(m)])
    for i in range(n):
        for j in range(m):
            bm.faces.new((rows[i][j], rows[(i + 1) % n][j], rows[(i + 1) % n][(j + 1) % m], rows[i][(j + 1) % m]))


def build():
    parts = [
        part(barrel, 1.0, 0.005),
        part(box(0.0, 0.066, R - 0.019, R + 0.001, T * 0.72, 0.62), 1.0, 0.0028),
        part(box(-0.002, 0.019, R + 0.0002, R + 0.0026, T * 0.5), 0.5),
        part(pea, 1.0),
        part(ring, 1.0),
    ]
    P, F, tone = [], [], []
    base = 0
    for p, f, t in parts:
        P.append(p)
        F.append(f + base)
        tone.append(t)
        base += len(p)
    # hung by its ring: turned so the ring is at the top and the mouthpiece looks down and out to the side
    turn = np.array(Matrix.Rotation(math.radians(-48), 3, "Z"))
    return np.concatenate(P) @ turn.T, np.concatenate(F), np.concatenate(tone)


# Where each coach's old cord and whistle were, read off the old model's chest drawn straight on (a 600 pixel picture, 0.5 m across, its
# middle at height `ty`): the two legs of the cord from the collar's lower edge to the ring, and the old whistle's box.
def cord_path(cord):
    def world(p):
        return np.array([(p[0] / 600 - 0.5) * 0.5, cord["ty"] + (0.5 - p[1] / 600) * 0.5])

    legs = [np.array([world(p) for p in cord[side]]) for side in ("left", "right")]
    box = np.array([world(cord["box"][:2]), world(cord["box"][2:])])
    return legs, box


def along(points, line):
    """Each point's distance, seen from the front, to a polyline."""
    best = np.full(len(points), np.inf)
    for a, b in zip(line[:-1], line[1:]):
        t = np.clip((points - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
        best = np.minimum(best, np.linalg.norm(points - a - t[:, None] * (b - a), axis=1))
    return best


def zone(Q, cord, wide):
    """Which points (x, y, z) lie where the old cord or whistle was, within `wide` metres."""
    legs, box = cord_path(cord)
    top = max(leg[0, 1] for leg in legs)
    near = np.minimum(along(Q[:, :2], legs[0]), along(Q[:, :2], legs[1])) < wide
    boxed = (Q[:, 0] > box[0, 0] - wide) & (Q[:, 0] < box[1, 0] + wide) & (Q[:, 1] < box[0, 1] + wide) & (Q[:, 1] > box[1, 1] - wide)
    return ((near & (Q[:, 1] < top + 0.004)) | boxed) & (Q[:, 2] > 0.02)
