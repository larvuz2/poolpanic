"""The Grand Gala Arena's set pieces, added by the art pass (26 December 2026) beside the hall of shell.py, to match its painting
(docs/art/targets/arena-wide.webp, arena-eye.webp):

- `finale` (every camera): the stage's wall dressed in heavy pleated crimson velvet, great tied-back drapes with rope, tassels and
  gold fringe, a swagged valance, carved gilt frames with a second row of bulbs round the game's screens (the screens and their
  chasing marquee stay the game's), a deco fan over the main one, brass shell footlights along the wall's foot, and little
  red-shaded lamps along the end stand's rail.
- `ceiling` (the Coach Cam only, kit.COACH_PARTS): fluted gilt columns, lit opera boxes with velvet swags, gilt medallions and
  red-shaded lamps on their fronts, gilt mouldings on the stands' back walls, and crystal chandeliers hung low enough to be seen.

A second small model (dist/assets/arena-club/finale.glb, finale.sh) with the hall's own material classes, so that the hall itself
(whose painted sources are not kept) is not made again. Plan and materials: kit.py.

    tools/venues/arena/finale.sh
"""

import os, sys, math

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: F401,F403

reset()

# (smooth cloth, its folds drawn by the light: the library's velvet pile read as noise at the player's distance)
velvet = sm("gala_velvet", "#9c1a2e", 0.7)
velvet_dark = sm("gala_velvet_dark", "#5e0f20", 0.75)
gold, brass, dark = sm("gold"), sm("brass"), sm("black")
rose = sm("crimson")
bulb = lamp_mat("gala_bulb", "#ffd27a", 4.0)
foot = lamp_mat("gala_foot", "#ffc061", 4.0)
shade = lamp_mat("gala_shade", "#d0432c", 2.0)
glow_box = lamp_mat("box_glow", "#3c1c0c", 1.0)
candle = lamp_mat("gala_candle", "#fff0c8", 6.0)
crystal = sm("crystal_glass", "#f2f8ff", 0.04, alpha=0.55)

FZ = FACE_Z
HX0, HX1, HZ0, HZ1 = HALL["x0"], HALL["x1"], HALL["z0"], HALL["z1"]
stage, hall = [], []


def sheet(name, cols, rows, at, m, turn=False):
    """A smooth open sheet: at(u, v) -> game (x, y, z), u along the front from left to right, v upward (it faces +z)."""
    me = bpy.data.meshes.new(name)
    verts = [g(*at(i / cols, j / rows)) for j in range(rows + 1) for i in range(cols + 1)]
    faces = []
    for j in range(rows):
        for i in range(cols):
            a = j * (cols + 1) + i
            f = [a, a + 1, a + cols + 2, a + cols + 1]
            faces.append(f[::-1] if turn else f)
    me.from_pydata(verts, [], faces)
    me.update()
    for p in me.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(m)
    return o


def cord(name, pts, r, m, sides=5):
    """A rope or a gilt cord along game points: one ring of `sides` at each, open ended (a light tube of our own)."""
    P = [g(*p) for p in pts]
    verts, faces = [], []
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        a = d.orthogonal().normalized() if i == 0 else (a - d * a.dot(d)).normalized()
        b = d.cross(a)
        verts += [p + (a * math.cos(k * math.tau / sides) + b * math.sin(k * math.tau / sides)) * r for k in range(sides)]
    for i in range(len(P) - 1):
        for k in range(sides):
            n = (k + 1) % sides
            faces.append([i * sides + k, i * sides + n, (i + 1) * sides + n, (i + 1) * sides + k])
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    for poly in me.polygons:
        poly.use_smooth = True
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(m)
    return o


def rod(name, a, b, r, m, sides=6):
    return cord(name, [a, b], r, m, sides)


def ball(name, r, p, m, scale=(1, 1, 1)):
    return sphere(name, r, p, m, 6, 4, scale=scale)


def tassel(x, y, z, s=1.0):
    return [
        ball("Knot", 0.09 * s, g(x, y, z), gold),
        cyl("Skirt", 0.13 * s, 0.34 * s, g(x, y - 0.22 * s, z), gold, 6, r2=0.05 * s),
    ]


def fringe(name, pts, drop=0.14, step=0.1):
    """Gold fringe hung along a line of game points: a saw-toothed strip, a strand to each tooth."""
    top, verts, faces = [], [], []
    for (ax, ay, az), (bx, by, bz) in zip(pts, pts[1:]):
        n = max(1, round(math.hypot(bx - ax, by - ay) / step))
        for k in range(n):
            a, mid, b = [(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t) for t in (k / n, (k + 0.5) / n, (k + 1) / n)]
            i = len(verts)
            verts += [a, b, (mid[0], mid[1] - drop, mid[2] + 0.01)]
            faces.append([i, i + 2, i + 1])
    me = bpy.data.meshes.new(name)
    me.from_pydata([g(*v) for v in verts], [], faces)
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(gold)
    return [o]


def mesh_quads(name, verts, faces):
    bm = bmesh.new()
    vs = [bm.verts.new(g(*v)) for v in verts]
    for f in faces:
        bm.faces.new([vs[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(gold)
    return o


# ---- the backdrop: pleated velvet over the whole stage wall, but for the doorways --------------------------------------------------
def pleats(x0, x1, y0, y1, z, period=0.46, amp=0.07):
    n = max(2, round((x1 - x0) / period))
    stage.append(
        sheet("Pleats", n * 4, 2, lambda u, v: (x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, z + amp * abs(math.sin(u * n * PI)) * (1.0 - 0.3 * v)), velvet_dark)
    )


DOOR = (DOORS_X - 0.95, DOORS_X + 0.95)
for x0, x1 in ((-16.6, -DOOR[1]), (-DOOR[0], DOOR[0]), (DOOR[1], 17.0)):
    pleats(x0, x1, 0.45, 5.95, FZ + 0.03)


# ---- the great drapes: heavy folds, gathered by a gold rope to one side, a fringed hem ----------------------------------------------
def drape(cx, w, out, top=6.1, bottom=0.12, tie=2.0, folds=6, z=FZ + 0.34):
    """`out`: which side (-1, +1) the cloth is gathered to; 0 hangs straight."""

    def width(v):  # (the cloth's share of its width at height v of 0..1)
        y = bottom + (top - bottom) * v
        if out == 0:
            return 1.0
        if y >= tie:
            t = (y - tie) / (top - tie)
            return 0.42 + 0.58 * (1 - (1 - t) ** 2.2)
        t = (tie - y) / (tie - bottom)
        return 0.42 + 0.34 * math.sin(t * PI / 2)

    def at(u, v):
        k = width(v)
        x = cx + out * (w / 2) * (1 - k) + (u - 0.5) * w * k
        y = bottom + (top - bottom) * v
        fold = math.sin(u * folds * 2 * PI)
        fold = math.copysign(abs(fold) ** 0.7, fold)
        return (x, y, z + fold * (0.13 + 0.06 * (1 - k)) + 0.08 * (1 - k))

    stage.append(sheet("Drape", folds * 6, 12, at, velvet))
    hem = [at(i / (folds * 3), 0.012) for i in range(folds * 3 + 1)]
    stage.extend(fringe("Hem", [(x, y + 0.02, zz + 0.02) for x, y, zz in hem], 0.18, 0.12))
    stage.append(cord("HemCord", [(x, y + 0.03, zz + 0.035) for x, y, zz in hem], 0.03, gold, 3))
    if out:
        v = (tie - bottom) / (top - bottom)
        band = [at(i / 16, v) for i in range(17)]
        band = [(x, y - 0.1 * math.sin(i / 16 * PI), cz_ + 0.12) for i, (x, y, cz_) in enumerate(band)]
        stage.append(cord("TieRope", band, 0.075, gold, 8))
        x, y, zz = band[-1] if out < 0 else band[0]
        x, y, zz = band[5 if out < 0 else 11]
        stage.append(cord("TieDrop", [(x, y, zz), (x, y - 0.45, zz + 0.06)], 0.035, gold, 6))
        stage.extend(tassel(x, y - 0.5, zz + 0.06, 1.3))


# (the gaps between the game's screens and the doors, and the two ends of the stage)
drape(-8.85, 1.6, -1, folds=5)
drape(9.3, 1.1, 1, folds=4)
drape(-13.35, 3.2, -1, folds=7)
drape(13.6, 3.2, 1, folds=7)


# ---- the valance: swags from rosette to rosette, fringed, with a tassel at each --------------------------------------------------
def swag(x0, x1, y=6.55, sag=0.95, z=FZ + 0.42):
    def at(u, v):  # (v 0: the lower edge)
        s = math.sin(u * PI)
        hang = (0.34 + sag * s) * (1 - v)
        ripple = math.sin(v * 4 * PI) * 0.07 * s
        return (x0 + (x1 - x0) * u, y - hang, z + ripple + 0.1 * s * math.sin(v * PI))

    stage.append(sheet("Swag", 12, 8, at, velvet))
    hem = [at(i / 10, 0.0) for i in range(11)]
    stage.append(cord("SwagCord", [(x, yy + 0.02, zz + 0.04) for x, yy, zz in hem], 0.04, gold, 4))
    stage.extend(fringe("SwagFringe", [(x, yy, zz + 0.04) for x, yy, zz in hem], 0.19, 0.13))


def rosette(x, y=6.45, z=FZ + 0.52):
    out = [cyl("Rosette", 0.26, 0.08, g(x, y, z), gold, 10, rot=(PI / 2, 0, 0)), ball("Boss", 0.12, g(x, y, z + 0.06), brass)]
    out += tassel(x, y - 0.42, z + 0.03, 1.0)
    stage.extend(out)


STOPS = [-16.4, -13.2, -10.7, -8.1, -5.45]  # (left of the main screen; mirrored to its right round CX)
for side in (STOPS, [2 * CX - x for x in STOPS][::-1]):
    for a, b in zip(side, side[1:]):
        swag(a, b)
    for x in side:
        rosette(x)
stage.append(xbox("ValanceRail", -16.6, 17.0, 6.5, 6.72, FZ, FZ + 0.34, gold, 0.06))
stage.append(cord("ValanceCord", [(-16.6, 6.74, FZ + 0.3), (17.0, 6.74, FZ + 0.3)], 0.06, brass, 8))


# ---- the gilt frames round the screens, a second row of bulbs, the deco fan over the main one -------------------------------------
def rect(cx, cy, w, h):
    a, b, c, d = cx - w / 2, cx + w / 2, cy - h / 2, cy + h / 2
    return [(a, d), (b, d), (b, c), (a, c), (a, d)]


def moulding(cx, cy, w, h, r, z, m):
    pts = rect(cx, cy, w, h)
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        stage.append(rod("Moulding", (ax, ay, z), (bx, by, z), r, m, 10))
    for x, y in pts[:4]:
        stage.append(ball("MouldingCorner", r * 1.5, g(x, y, z), m))


def bulbs_round(cx, cy, w, h, z, step, r):
    pts = rect(cx, cy, w, h)
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        n = max(1, round(math.hypot(bx - ax, by - ay) / step))
        for k in range(n):
            t = k / n
            x, y = ax + (bx - ax) * t, ay + (by - ay) * t
            stage.append(ball("FrameBulb", r, g(x, y, z + 0.01), bulb))


def scroll(x, y, sx, sy, z, s=0.55):
    pts = []
    for k in range(14):
        a = k / 13 * 2.6 * PI
        rr = s * (1 - k / 16)
        pts.append((x + sx * (rr * math.cos(a) - s * 0.3), y + sy * (rr * math.sin(a) - s * 0.3), z))
    stage.append(cord("Scroll", pts, 0.05, gold, 6))


S_ = SCREEN
MW, MH = 10.25, 4.95
stage.append(xbox("FrameBedT", S_["x"] - MW / 2, S_["x"] + MW / 2, S_["y"] + 2.1, S_["y"] + MH / 2, FZ, FZ + 0.2, velvet_dark, 0.0))
stage.append(xbox("FrameBedB", S_["x"] - MW / 2, S_["x"] + MW / 2, S_["y"] - MH / 2, S_["y"] - 2.1, FZ, FZ + 0.2, velvet_dark, 0.0))
for x0, x1 in ((-MW / 2, -4.68), (4.68, MW / 2)):
    stage.append(xbox("FrameBedS", S_["x"] + x0, S_["x"] + x1, S_["y"] - 2.1, S_["y"] + 2.1, FZ, FZ + 0.2, velvet_dark, 0.0))
moulding(S_["x"], S_["y"], 9.42, 4.28, 0.075, FZ + 0.24, gold)
moulding(S_["x"], S_["y"], MW + 0.1, MH + 0.1, 0.16, FZ + 0.2, gold)
moulding(S_["x"], S_["y"], MW - 0.22, MH - 0.22, 0.045, FZ + 0.3, brass)
bulbs_round(S_["x"], S_["y"], 9.84, 4.56, FZ + 0.27, 0.42, 0.1)
for sx in (-1, 1):
    for sy in (-1, 1):
        scroll(S_["x"] + sx * MW / 2, S_["y"] + sy * MH / 2, sx, sy, FZ + 0.34)
top = S_["y"] + MH / 2 + 0.1
for k in range(11):  # the fan: rays with a bead at each end
    a = PI * (k + 0.5) / 11
    r1 = 1.15 if k % 2 == 0 else 0.85
    p0 = (S_["x"] + math.cos(a) * 0.35, top + math.sin(a) * 0.3, FZ + 0.6)
    p1 = (S_["x"] + math.cos(a) * r1 * 1.35, top + math.sin(a) * r1, FZ + 0.6)
    stage.append(rod("FanRay", p0, p1, 0.06, gold, 6))
    stage.append(ball("FanBead", 0.085, g(*p1), gold))
stage.append(cyl("FanHub", 0.42, 0.14, g(S_["x"], top, FZ + 0.55), gold, 20, rot=(PI / 2, 0, 0)))
stage.append(sphere("FanBoss", 0.2, g(S_["x"], top, FZ + 0.65), bulb, 12, 8))
for x in SIDE_SCREENS:
    moulding(x, S_["y"], 2.98, 4.18, 0.11, FZ + 0.2, gold)
    moulding(x, S_["y"], 2.5, 3.7, 0.04, FZ + 0.22, brass)
    bulbs_round(x, S_["y"], 2.73, 3.93, FZ + 0.22, 0.46, 0.075)
    for k in range(5):
        a = PI * (k + 0.5) / 5
        p1 = (x + math.cos(a) * 0.75, 5.7 + math.sin(a) * 0.45, FZ + 0.5)
        stage.append(rod("SideRay", (x, 5.68, FZ + 0.5), p1, 0.04, gold, 6))
        stage.append(ball("SideBead", 0.06, g(*p1), gold))

# ---- brass shell footlights along the foot of the wall ---------------------------------------------------------------------------
x = -16.0
while x < 16.8:
    if not (DOOR[0] - 0.15 < abs(x) < DOOR[1] + 0.15):
        stage.append(ball("Shell", 0.17, g(x, 0.5, FZ + 0.19), brass, (1.25, 0.7, 0.9)))
        stage.append(ball("Flame", 0.085, g(x, 0.62, FZ + 0.2), foot))
    x += 1.05
stage.append(xbox("FootLedge", -16.6, -DOOR[1], 0.36, 0.46, FZ, FZ + 0.26, gold, 0.03))
stage.append(xbox("FootLedge", -DOOR[0], DOOR[0], 0.36, 0.46, FZ, FZ + 0.26, gold, 0.03))
stage.append(xbox("FootLedge", DOOR[1], 17.0, 0.36, 0.46, FZ, FZ + 0.26, gold, 0.03))


# ---- the red carpet along the stage (painted flat on the deck by shell.py): its pile, a gold border down both sides, wear ---------
def laid(name, x0, x1, z0, z1, y, m):
    o = mesh_quads(name, [(x0, y, z1), (x1, y, z1), (x1, y, z0), (x0, y, z0)], [[0, 1, 2, 3]])
    o.data.materials[0] = m
    if o.data.polygons[0].normal.z < 0:
        o.data.flip_normals()
    return o


CW = DOORS_X + 0.9
paint = sm("gold_paint")  # (painted gold reads on the red; a metal there only mirrors the dark)
CZ0, CZ1 = DECK["z0"] + 0.05, -13.4
pile = tmat_tile("velvet", "#9c1d30", 0.95)
worn = tmat_tile("velvet", "#9c1d30", 0.95, tint="#d0a9ac")
stage.append(laid("Pile", -CW, CW, CZ0 + 0.09, CZ1 - 0.09, 0.008, pile))
for x, w_, d_ in ((-7.4, 2.6, 0.8), (-2.2, 1.7, 1.0), (3.1, 3.2, 0.7), (8.3, 2.0, 0.9)):  # trodden patches
    zm = (CZ0 + CZ1) / 2 + (0.2 if x > 0 else -0.15)
    pts = [(x + math.cos(k * PI / 6) * w_ / 2 * (1 + 0.16 * math.sin(k * 2.3 + x)), 0.0095, zm - math.sin(k * PI / 6) * d_ / 2) for k in range(12)]
    o = mesh_quads("Wear", pts, [list(range(12))])
    o.data.materials[0] = worn
    if o.data.polygons[0].normal.z < 0:
        o.data.flip_normals()
    stage.append(o)
for edge, inward in ((CZ0, 1), (CZ1, -1)):
    for d0, d1 in ((0.0, 0.17), (0.34, 0.41)):
        za, zb = sorted((edge + inward * d0, edge + inward * d1))
        stage.append(laid("CarpetGold", -CW, CW, za, zb, 0.011, paint))
    x = -CW + 0.25
    while x < CW - 0.2:
        zc = edge + inward * 0.255
        stage.append(laid("CarpetBead", x - 0.065, x + 0.065, zc - 0.065, zc + 0.065, 0.011, paint))
        x += 0.42
for x0, x1 in ((-CW, -CW + 0.17), (CW - 0.17, CW)):
    stage.append(laid("CarpetEnd", x0, x1, CZ0, CZ1, 0.012, paint))


# ---- little red-shaded lamps along the end stand's rail -------------------------------------------------------------------------
def lamp(out, x, y, z, s=1.0):
    out.append(cyl("LampFoot", 0.1 * s, 0.04 * s, g(x, y + 0.02 * s, z), brass, 6))
    out.append(cyl("LampStem", 0.025 * s, 0.3 * s, g(x, y + 0.18 * s, z), brass, 6))
    out.append(cyl("Shade", 0.2 * s, 0.2 * s, g(x, y + 0.4 * s, z), shade, 10, r2=0.11 * s))
    out.append(cyl("ShadeHem", 0.215 * s, 0.03 * s, g(x, y + 0.3 * s, z), gold, 10))


end = STANDS[1]
x = end["a0"] + 1.2
while x < end["a1"] - 0.8:
    lamp(stage, x, -0.48, end["front"] + 0.07, 1.15)
    x += 2.6

# ---- the Coach Cam's hall -------------------------------------------------------------------------------------------------------
BOX_Y1 = BOX_Y0 + 2.6


def wall_fn(axis, fixed, face_):
    """(u along the wall, y, d out from its face) -> game coordinates."""
    if axis == "x":
        return lambda u, y, d: (fixed - face_ * d, y, u)
    return lambda u, y, d: (u, y, fixed - face_ * d)


def column(p, y0, y1, r=0.3):
    """A fluted half column standing out of the wall: p(y, a) -> a point round its axis."""
    n = 18
    verts, faces = [], []
    ys = (y0, y1)
    for y in ys:
        for i in range(n + 1):
            a = PI * i / n
            rr = r * (1.0 if i % 3 == 0 else 0.86)
            verts.append(p(y, math.cos(a) * rr, 0.14 + math.sin(a) * rr))
    for i in range(n):
        faces.append([i, i + 1, i + n + 2, i + n + 1])
    o = mesh_quads("Column", verts, faces)
    return o


def hall_wall(axis, fixed, a0, a1, face_, n_bays):
    at = wall_fn(axis, fixed, face_)
    step = (a1 - a0) / n_bays
    y0, y1 = BOX_Y0 - 0.4, EAVE - 1.0
    for k in range(n_bays + 1):
        u = a0 + k * step
        if k in (0, n_bays):
            continue
        hall.append(column(lambda y, du, d: at(u + du, y, d), y0 + 0.5, y1 - 0.5, 0.34))
        for y, h, wide in ((y0 + 0.25, 0.5, 0.95), (y1 - 0.25, 0.5, 1.0)):
            a, b = at(u - wide / 2, y - h / 2, 0), at(u + wide / 2, y + h / 2, 0.56)
            hall.append(xbox("Capital", a[0], b[0], a[1], b[1], a[2], b[2], gold, 0.08))
        # a sconce with three flames on every other column
        if k % 2:
            y = BOX_Y1 + 1.0
            hall.append(ball("ArmBoss", 0.14, g(*at(u, y, 0.55)), brass))
            for du in (-0.36, 0.0, 0.36):
                p = at(u + du, y + (0.3 if du else 0.45), 0.78)
                hall.append(rod("Arm", at(u, y, 0.55), p, 0.028, brass, 5))
                hall.append(ball("SconceFlame", 0.11, g(p[0], p[1] + 0.12, p[2]), candle, (1, 1, 1.4)))
    for k in range(n_bays):
        c = a0 + (k + 0.5) * step
        w_ = step * 0.72
        # inner curtains drawn to the box's sides
        for s_ in (-1, 1):
            pts = [at(c + s_ * (w_ / 2 - 0.55) + s_ * 0.14 * i / 6, 0, 0)[0] for i in range(7)]
            verts, faces = [], []
            for i in range(13):
                t = i / 12
                u = c + s_ * (w_ / 2 - 0.15 - 0.75 * t)
                d = 0.1 + (0.09 if i % 2 else 0.0)
                verts += [at(u, BOX_Y0, d), at(u, BOX_Y1 + 0.3, d)]
            for i in range(12):
                faces.append([i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1])
            o = mesh_quads("BoxDrape", verts, faces)
            o.data.materials[0] = velvet
            hall.append(o)
        # the warm light in the box, behind the chairs
        hall.append(sheet_on(at, c - w_ / 2 + 0.5, c + w_ / 2 - 0.5, BOX_Y0 + 0.9, BOX_Y1 - 0.2, 0.035, glow_box, axis, face_))
        # a velvet swag over its head and one draped over its front, fringed
        for yy, sag, d in ((BOX_Y1 + 0.38, 0.5, 0.46), (BOX_Y0 + 0.82, 0.62, 1.34)):
            pts = []
            n = 10
            verts, faces = [], []
            for i in range(n + 1):
                t = i / n
                u = c - w_ / 2 + w_ * t
                low = yy - 0.14 - sag * math.sin(t * PI)
                mid = (yy + low) / 2
                verts += [at(u, low, d), at(u, mid, d + 0.1 * math.sin(t * PI)), at(u, yy, d)]
                pts.append(at(u, low, d + 0.02))
            for i in range(n):
                a = i * 3
                faces += [[a, a + 3, a + 4, a + 1], [a + 1, a + 4, a + 5, a + 2]]
            o = mesh_quads("BoxSwag", verts, faces)
            o.data.materials[0] = velvet
            hall.append(o)
            hall.append(cord("BoxSwagCord", pts, 0.045, gold, 5))
        p = at(c, BOX_Y0 - 0.25, 1.36)
        hall.append(sphere("Medal", 0.3, g(*p), gold, 10, 5, scale=(1, 0.5, 1) if axis == "z" else (0.5, 1, 1)))
        for s in (-1, 1):
            a, b = at(c + s * 0.45, BOX_Y0 - 0.45, 1.34), at(c + s * (w_ / 2 - 0.25), BOX_Y0 - 0.35, 1.34)
            hall.append(rod("Garland", a, b, 0.05, gold, 6))
            hall.append(ball("GarlandEnd", 0.1, g(*b), gold))
            p = at(c + s * (w_ / 2 - 0.2), BOX_Y0 + 0.86, 1.2)
            lamp(hall, p[0], p[1], p[2], 1.3)
        # gilt panels on the dado behind the stands' top rows
        for (u0, u1, v0, v1) in ((c - step * 0.34, c + step * 0.34, 2.75, 3.95),):
            ring_ = [(u0, v0), (u1, v0), (u1, v1), (u0, v1), (u0, v0)]
            for (au, av), (bu, bv) in zip(ring_, ring_[1:]):
                hall.append(rod("Panel", at(au, av, 0.09), at(bu, bv, 0.09), 0.05, gold, 6))
            hall.append(ball("PanelBoss", 0.16, g(*at((u0 + u1) / 2, (v0 + v1) / 2, 0.1)), gold))


def sheet_on(at, u0, u1, y0, y1, d, m, axis, face_):
    o = mesh_quads("BoxLight", [at(u0, y0, d), at(u1, y0, d), at(u1, y1, d), at(u0, y1, d)], [[0, 1, 2, 3]])
    o.data.materials[0] = m
    return o


hall_wall("x", HX1, HZ0, HZ1, 1, 8)
hall_wall("z", HZ1, HX0, HX1, 1, 10)

# gilt mouldings on the stands' back walls
for s in STANDS:
    if s["coach"]:
        continue
    back = s["front"] + s["dir"] * STAND["tiers"] * STAND["depth"]
    top = HALL_Y + STAND["rise"] * STAND["tiers"]
    u = s["a0"] + 0.3
    while u < s["a1"] - 2.6:
        ring_ = [(u, top + 0.15), (u + 2.2, top + 0.15), (u + 2.2, top + 0.8), (u, top + 0.8), (u, top + 0.15)]
        for (au, av), (bu, bv) in zip(ring_, ring_[1:]):
            d = back - s["dir"] * 0.03
            a, b = ((d, av, au), (d, bv, bu)) if s["axis"] == "x" else ((au, av, d), (bu, bv, d))
            hall.append(rod("BackPanel", a, b, 0.04, gold, 5))
        u += 2.7


def chandelier(cx_, cy_, cz_, s=1.0):
    out = [cyl("Chain", 0.04, EAVE + 4 - cy_, g(cx_, cy_ + 1.3 * s, cz_), gold, 6)]
    for r, y in ((1.35, 0.0), (0.9, 0.62), (0.45, 1.12)):
        r, y = r * s, y * s
        out.append(torus("ChRing", r, 0.055 * s, g(cx_, cy_ + y, cz_), gold, 18, 4))
        n = int(r * 6)
        for j in range(n):
            a = j * 2 * PI / n
            px, pz = cx_ + math.cos(a) * r, cz_ + math.sin(a) * r
            out.append(ball("Drop", 0.09 * s, g(px, cy_ + y - 0.3 * s, pz), crystal, (1, 1, 1.9)))
            out.append(ball("Flame", 0.1 * s, g(px, cy_ + y + 0.14 * s, pz), candle, (1, 1, 1.5)))
    out.append(sphere("ChBowl", 0.45 * s, g(cx_, cy_ - 0.15 * s, cz_), gold, 14, 8, scale=(1, 1, 0.6)))
    out.append(sphere("ChCore", 0.3 * s, g(cx_, cy_ + 0.55 * s, cz_), candle, 10, 6, scale=(1, 1, 1.6)))
    return out


for x, y, z in ((13.0, 10.4, -8.5), (13.0, 10.4, 1.0), (13.0, 10.4, 10.5), (-2.0, 11.6, 12.0), (-12.0, 11.6, 6.0)):
    hall += chandelier(x, y, z, 1.15)

save_part("finale", stage)
save_part("ceiling", hall)
