"""The parasol, built as a clean shape instead of cut from a generated model (25 December 2026: thinned to its budget, the
generated canopy tore into holes): eight panels sagging between their ribs, a scalloped hanging edge, both sides, on a pole with
a stone foot and a brass knob; 800 triangles. Its picture is painted here: cloth in two greys under the two cloth masks (the
pool's paint and its second cloth colour), turned wood, stone and brass. Returns what atlas.py needs of a thing."""
import numpy as np
from PIL import Image, ImageDraw

PANELS, RADIUS, TOP, EDGE, VALANCE = 8, 1.45, 2.82, 2.32, 0.13
# (where each material lies in the slot: u0, v0, u1, v1)
CLOTH_A, CLOTH_B, WOOD, STONE, BRASS = (0, 0, 0.5, 0.75), (0.5, 0, 1, 0.75), (0, 0.75, 0.34, 1), (0.34, 0.75, 0.67, 1), (0.67, 0.75, 1, 1)
ROPE = (0, 0.75, 0.34, 1)  # (the wood patch, lighter, reads as rope)


def picture(size=512):
    rng = np.random.default_rng(3)
    rgb = np.zeros((size, size, 3), np.float32)
    mask = np.zeros((size, size), np.uint8)
    box = lambda b: (slice(int(b[1] * size), int(b[3] * size)), slice(int(b[0] * size), int(b[2] * size)))
    for b, value in ((CLOTH_A, 255), (CLOTH_B, 64)):
        rows, cols = box(b)
        h, w = rows.stop - rows.start, cols.stop - cols.start
        u = np.linspace(0, 1, w)[None, :]
        # (linear mean a half: 0.735 in sRGB; a darker rib at each edge, a weave, a shade toward the crown)
        grey = 0.735 + 0.015 * rng.standard_normal((h, w)) - 0.16 * np.exp(-((np.minimum(u, 1 - u)) / 0.025) ** 2)
        grey = grey * (0.92 + 0.1 * np.linspace(0, 1, h)[:, None])
        grey[int(h * 0.84) : int(h * 0.86)] *= 0.82  # (the seam above the hem)
        rgb[rows, cols] = grey[:, :, None]
        mask[rows, cols] = value
    for b, colour in ((WOOD, (0.66, 0.43, 0.24)), (STONE, (0.62, 0.62, 0.6)), (BRASS, (0.83, 0.64, 0.28))):
        rows, cols = box(b)
        h, w = rows.stop - rows.start, cols.stop - cols.start
        streak = 0.05 * np.sin(np.linspace(0, 40, w))[None, :] + 0.02 * rng.standard_normal((h, w))
        rgb[rows, cols] = np.clip(np.float32(colour) * (1 + streak[:, :, None]), 0, 1)
    return rgb, mask


def mesh():
    at, nrm, uv, tri = [], [], [], []

    def grid(points, uvs, flip=False):
        """A sheet of points [rows][cols] with its own smooth normals."""
        p = np.float32(points)
        rows, cols = p.shape[:2]
        du = np.gradient(p, axis=1)
        dv = np.gradient(p, axis=0)
        n = np.cross(dv, du)
        n /= np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-6)
        if flip:
            n = -n
        base = len(at)
        at.extend(p.reshape(-1, 3))
        nrm.extend(n.reshape(-1, 3))
        uv.extend(np.float32(uvs).reshape(-1, 2))
        for j in range(rows - 1):
            for i in range(cols - 1):
                a, b, c, d = base + j * cols + i, base + j * cols + i + 1, base + (j + 1) * cols + i, base + (j + 1) * cols + i + 1
                quad = [(a, c, b), (b, c, d)] if not flip else [(a, b, c), (b, d, c)]
                tri.extend(quad)

    inside = lambda box, u, v: (box[0] + 0.01 + u * (box[2] - box[0] - 0.02), box[1] + 0.01 + v * (box[3] - box[1] - 0.02))
    for k in range(PANELS):
        cloth = CLOTH_A if k % 2 == 0 else CLOTH_B

        def point(t, s, drop=0.0):
            # (t 0 at the crown, 1 at the edge; s across the panel)
            a0, a1 = (k / PANELS) * 2 * np.pi, ((k + 1) / PANELS) * 2 * np.pi
            p0 = np.array([np.sin(a0), np.cos(a0)])
            p1 = np.array([np.sin(a1), np.cos(a1)])
            flat = p0 * (1 - s) + p1 * s
            belly = np.sin(np.pi * s)
            r = RADIUS * (0.04 + 0.96 * t) * (1 - 0.035 * belly * t)
            y = TOP - (TOP - EDGE) * t**1.35 - 0.085 * belly * t - drop
            return [flat[0] * r, y, flat[1] * r]

        ts, ss = [0, 0.3, 0.62, 1.0], np.linspace(0, 1, 5)
        for under in (False, True):
            d = 0.025 if under else 0.0
            grid([[point(t, s, d) for s in ss] for t in ts], [[inside(cloth, s, t * 0.82) for s in ss] for t in ts], under)
            # (the hanging edge, scalloped)
            ss2 = np.linspace(0, 1, 7)
            grid(
                [[point(1, s, d) for s in ss2], [point(1.012, s, d + VALANCE * (0.45 + 0.55 * np.sin(np.pi * s))) for s in ss2]],
                [[inside(cloth, s, 0.86) for s in ss2], [inside(cloth, s, 1.0) for s in ss2]],
                under,
            )

    def turned(profile, sides, box):
        """A shape of revolution: (radius, height) from the bottom up."""
        angles = np.linspace(0, 2 * np.pi, sides + 1)
        grid(
            [[[r * np.sin(a), y, r * np.cos(a)] for a in angles] for r, y in profile],
            [[inside(box, a / (2 * np.pi), j / max(1, len(profile) - 1)) for a in angles] for j in range(len(profile))],
            True,
        )

    turned([(0.4, 0.0), (0.4, 0.1), (0.3, 0.17), (0.001, 0.17)], 12, STONE)
    turned([(0.1, 0.16), (0.1, 0.3), (0.055, 0.32)], 10, BRASS)
    turned([(0.055, 0.3), (0.055, TOP - 0.05)], 8, WOOD)
    turned([(0.001, TOP - 0.03), (0.11, TOP), (0.06, TOP + 0.05), (0.09, TOP + 0.1), (0.001, TOP + 0.16)], 10, BRASS)
    return np.float32(at), np.float32(nrm), np.float32(uv), np.array(tri, np.uint16).reshape(-1)


def pole_mesh():
    """A bunting pole, 3.45 m: a heavy foot with a brass collar, the shaft in eight stripes (the two cloth colours), a rope wound
    under the brass knob."""
    at, nrm, uv, tri = [], [], [], []

    def turned(profile, sides, box):
        angles = np.linspace(0, 2 * np.pi, sides + 1)
        base = len(at)
        for j, (r, y) in enumerate(profile):
            (r0, y0), (r1, y1) = profile[max(j - 1, 0)], profile[min(j + 1, len(profile) - 1)]
            out, up = (y1 - y0), -(r1 - r0)
            for i, a in enumerate(angles):
                at.append([r * np.sin(a), y, r * np.cos(a)])
                n = np.array([out * np.sin(a), up, out * np.cos(a)])
                nrm.append(n / max(np.linalg.norm(n), 1e-6))
                u, v = i / sides, j / max(1, len(profile) - 1)
                uv.append([box[0] + 0.01 + u * (box[2] - box[0] - 0.02), box[1] + 0.01 + v * (box[3] - box[1] - 0.02)])
        row = sides + 1
        for j in range(len(profile) - 1):
            for i in range(sides):
                a = base + j * row + i
                tri.extend([(a, a + 1, a + row), (a + 1, a + row + 1, a + row)])

    turned([(0.33, 0.0), (0.33, 0.08), (0.27, 0.14), (0.14, 0.16)], 12, STONE)
    turned([(0.15, 0.15), (0.15, 0.24), (0.11, 0.3)], 10, BRASS)
    for b in range(8):
        y0, y1 = 0.29 + b * 0.37, 0.29 + (b + 1) * 0.37
        turned([(0.085, y0), (0.085, y1)], 8, CLOTH_A if b % 2 == 0 else CLOTH_B)
    for k in range(3):  # (the rope wound under the knob)
        y = 3.04 + k * 0.07
        turned([(0.088, y - 0.035), (0.118, y), (0.088, y + 0.035)], 8, ROPE)
    turned([(0.085, 3.25), (0.12, 3.28), (0.12, 3.32), (0.07, 3.35), (0.12, 3.42), (0.09, 3.5), (0.001, 3.53)], 10, BRASS)
    return np.float32(at), np.float32(nrm), np.float32(uv), np.array(tri, np.uint16).reshape(-1)


# ---- the little box of goggles beside the fins ------------------------------------------------------------------------------
BOX_PAINT, BOX_RIM, LENS = (0, 0, 0.5, 0.5), (0.5, 0, 1, 0.5), [(0, 0.5, 0.33, 1), (0.33, 0.5, 0.66, 1), (0.66, 0.5, 1, 1)]


def box_picture(size=512):
    rgb, mask = np.zeros((size, size, 3), np.float32), np.zeros((size, size), np.uint8)
    rng = np.random.default_rng(5)
    for b, colour, value in (
        (BOX_PAINT, (0.735, 0.735, 0.735), 255),
        (BOX_RIM, (0.09, 0.13, 0.22), 0),
        (LENS[0], (0.2, 0.78, 0.82), 0),
        (LENS[1], (0.98, 0.78, 0.2), 0),
        (LENS[2], (0.95, 0.4, 0.34), 0),
    ):
        rows = slice(int(b[1] * size), int(b[3] * size))
        cols = slice(int(b[0] * size), int(b[2] * size))
        noise = 0.02 * rng.standard_normal((rows.stop - rows.start, cols.stop - cols.start))
        rgb[rows, cols] = np.clip(np.float32(colour) + noise[:, :, None], 0, 1)
        mask[rows, cols] = value
    return rgb, mask


def box_mesh():
    """An open box, 0.36 by 0.46 and 0.17 high, three pairs of goggles lying in and over it (their lenses three colours)."""
    at, nrm, uv, tri = [], [], [], []
    mid = lambda b: [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]

    def face(corners, normal, patch):
        base = len(at)
        for c in corners:
            at.append(c)
            nrm.append(normal)
            uv.append(mid(patch))
        tri.extend([(base, base + 1, base + 2), (base, base + 2, base + 3)])

    def box(cx, cy, cz, sx, sy, sz, patch):
        for axis in range(3):
            for sign in (-1, 1):
                n = np.zeros(3)
                n[axis] = sign
                a, b = (axis + 1) % 3, (axis + 2) % 3
                half = np.array([sx, sy, sz]) / 2
                corners = []
                for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1)) if sign > 0 else ((-1, -1), (-1, 1), (1, 1), (1, -1)):
                    p = np.array([cx, cy, cz], float)
                    p[axis] += sign * half[axis]
                    p[a] += u * half[a]
                    p[b] += v * half[b]
                    corners.append(p)
                face(corners, n, patch)

    box(0, 0.012, 0, 0.36, 0.024, 0.46, BOX_PAINT)
    for x in (-0.17, 0.17):
        box(x, 0.085, 0, 0.028, 0.17, 0.46, BOX_PAINT)
    for z in (-0.22, 0.22):
        box(0, 0.085, z, 0.32, 0.17, 0.028, BOX_PAINT)
    for k, (x, y, z, turn) in enumerate(((-0.03, 0.15, -0.11, 0.3), (0.03, 0.17, 0.04, -0.4), (-0.01, 0.16, 0.15, 0.1))):
        c, s = np.cos(turn), np.sin(turn)
        for side in (-0.065, 0.065):
            px, pz = x + side * c, z - side * s
            # (a lens in its seal: a low eight-sided drum)
            ring = [np.array([px + 0.055 * np.cos(a), y, pz + 0.042 * np.sin(a)]) for a in np.linspace(0, 2 * np.pi, 9)[:-1]]
            inner = [np.array([px + 0.038 * np.cos(a), y + 0.022, pz + 0.028 * np.sin(a)]) for a in np.linspace(0, 2 * np.pi, 9)[:-1]]
            for i in range(8):
                j = (i + 1) % 8
                face([ring[i], inner[i], inner[j], ring[j]], np.array([0, 1, 0]), BOX_RIM)
                face([inner[i], np.array([px, y + 0.028, pz]), np.array([px, y + 0.028, pz]), inner[j]], np.array([0, 1, 0]), LENS[k])
        box(x, y + 0.008, z, 0.04, 0.012, 0.02, BOX_RIM)
    return np.float32(at), np.float32(nrm), np.float32(uv), np.array(tri, np.uint16).reshape(-1)
