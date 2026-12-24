"""Build the NO RUNNING! logo as vector art (SVG), then render it with Playwright's Chromium.

    /usr/bin/python3 build_logo.py            # writes ../../brand/logo-no-running.svg and logo-no-running-b.svg
    node render.cjs                           # PNG masters, the game's webp, previews (see README.md)

Lettering: Bowlby One (SIL OFL 1.1, brand/fonts/), converted to outlines here, so nothing depends on an installed font.
Every letter is its own sticker: a white keyline, a navy outline and extrusion, a yellow face with a real bevel
(highlight and shade are shapes cut from the face with masks, not a blur), set a little turned and overlapping.
The splashes and the pool sign are drawn in code too. One place to change: NAME / LINES / the TUNING block.
Version A: the O of NO is the pool sign itself. Version B: a normal O, the sign is the dot of the "!".
"""
import math, random, sys, os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import RecordingPen

HERE = os.path.dirname(os.path.abspath(__file__))
BRAND = os.path.normpath(os.path.join(HERE, "..", "..", "brand"))
FONT = os.path.join(BRAND, "fonts", "BowlbyOne-Regular.woff")

# ---- palette (the old logo's) ----
YEL_HI, YEL, YEL_LO, ORANGE, ORANGE_DK = "#fff27a", "#fdd106", "#fdb30a", "#f5810a", "#d9600a"
NAVY, NAVY_LT, WHITE = "#022763", "#0a3a8c", "#ffffff"
CYAN, CYAN_LT, CYAN_DK = "#19b1f8", "#6fd6ff", "#0a86d8"
RED, RED_DK = "#e5232b", "#b3121c"

# ---- tuning ----
FS_RUN = 300.0          # font size of RUNNING!
FS_NO = 560.0           # font size of NO
OUT = 17.0              # navy outline, outside the glyph
KEY = 10.0              # white keyline, outside the navy
EXT = 21.0              # extrusion depth (px, straight down)
BEV = 7.0               # bevel width of the face highlight / shade
TRACK_RUN = 0.90        # advance multiplier (tight: neighbours overlap under their outlines)
TRACK_NO = 0.80
RING = 0.20            # the pool sign's red ring and slash, as a fraction of its radius (was 0.15 / 0.14)
SLASH = 0.19

font = TTFont(FONT)
GS = font.getGlyphSet()
CMAP = font.getBestCmap()
UPM = font["head"].unitsPerEm
CAP = font["OS/2"].sCapHeight


def glyph(ch, fs, part=None):
    """-> dict(full=path d, outer=path d without holes, w=advance px, cx, cy centred at 0,0; h=cap px)"""
    g = GS[CMAP[ord(ch)]]
    s = fs / UPM
    bp = BoundsPen(GS)
    g.draw(bp)
    x0, y0, x1, y1 = bp.bounds
    cx, cy = (x0 + x1) / 2, CAP / 2
    # full
    pen = SVGPathPen(GS, lambda v: f"{v:.2f}".rstrip("0").rstrip("."))
    g.draw(TransformPen(pen, (s, 0, 0, -s, -cx * s, cy * s)))
    full = pen.getCommands()
    # outer only: drop contours that lie inside a bigger one
    rec = RecordingPen()
    g.draw(rec)
    contours, cur = [], []
    for op, args in rec.value:
        cur.append((op, args))
        if op in ("closePath", "endPath"):
            contours.append(cur)
            cur = []

    def box(c):
        xs = [p[0] for op, a in c for p in a]
        ys = [p[1] for op, a in c for p in a]
        return min(xs), min(ys), max(xs), max(ys)

    if part:  # '!' split into its bar and its dot
        ordered = sorted(contours, key=lambda c: box(c)[3] - box(c)[1])
        dotc, barc = ordered[0], ordered[-1]
        contours = [barc if part == 'bar' else dotc]
        db = box(dotc)
    keep = []
    for i, c in enumerate(contours):
        b = box(c)
        inside = any(
            j != i and box(d)[0] <= b[0] and box(d)[1] <= b[1] and box(d)[2] >= b[2] and box(d)[3] >= b[3]
            and (box(d)[2] - box(d)[0]) > (b[2] - b[0])
            for j, d in enumerate(contours)
        )
        if not inside:
            keep.append(c)
    pen2 = SVGPathPen(GS, lambda v: f"{v:.2f}".rstrip("0").rstrip("."))
    tp = TransformPen(pen2, (s, 0, 0, -s, -cx * s, cy * s))
    for c in keep:
        for op, args in c:
            getattr(tp, op)(*args)
    outer = pen2.getCommands()
    out = dict(full=full, outer=outer, w=g.width * s, bw=(x1 - x0) * s, h=CAP * s)
    if part:
        out["dot"] = (((db[0] + db[2]) / 2 - cx) * s, (cy - (db[1] + db[3]) / 2) * s, (db[2] - db[0]) / 2 * s)
    return out


class Svg:
    def __init__(self):
        self.defs, self.body, self.n = [], [], 0

    def uid(self, p):
        self.n += 1
        return f"{p}{self.n}"


def rot_off(dx, dy, deg):
    """screen offset (dx,dy) -> offset inside a group rotated by deg"""
    r = math.radians(deg)
    return dx * math.cos(r) + dy * math.sin(r), -dx * math.sin(r) + dy * math.cos(r)


def piece(S, shape, cx, cy, rot, face_extra=None, scale=1.0, hi=None, lo=None):
    hi, lo = hi or YEL_HI, lo or ORANGE_DK
    """One sticker letter. shape: dict(full, outer). Returns (keyline svg, body svg)."""
    gid = S.uid("g")
    oid = S.uid("o")
    S.defs.append(f'<path id="{gid}" d="{shape["full"]}"/>')
    S.defs.append(f'<path id="{oid}" d="{shape["outer"]}"/>')
    tf = f"translate({cx:.2f} {cy:.2f}) rotate({rot:.2f})" + (f" scale({scale})" if scale != 1 else "")
    sc = scale
    # keyline (drawn for all pieces first)
    key = (
        f'<g transform="{tf}"><use href="#{oid}" fill="{WHITE}" stroke="{WHITE}" stroke-width="{2*(OUT+KEY)/sc:.2f}" stroke-linejoin="round"/>'
    )
    for k in range(0, int(EXT) + 1, 4):
        ox, oy = rot_off(0, k, rot)
        key += f'<use href="#{oid}" x="{ox/sc:.2f}" y="{oy/sc:.2f}" fill="{WHITE}" stroke="{WHITE}" stroke-width="{2*(OUT+KEY)/sc:.2f}" stroke-linejoin="round"/>'
    key += "</g>"
    # body
    head = f'<g transform="{tf}">'
    ext = ""
    # extrusion: stacked offset copies, deepest first
    for k in range(int(EXT), -1, -2):
        ox, oy = rot_off(0, k, rot)
        ext += f'<use href="#{oid}" x="{ox/sc:.2f}" y="{oy/sc:.2f}" fill="{NAVY}" stroke="{NAVY}" stroke-width="{2*OUT/sc:.2f}" stroke-linejoin="round"/>'
    grad = S.uid("f")
    S.defs.append(
        f'<linearGradient id="{grad}" x1="0" y1="0" x2="0" y2="1">'
        f'<stop offset="0" stop-color="{YEL_HI}"/><stop offset="0.12" stop-color="{YEL}"/><stop offset="0.58" stop-color="{YEL}"/>'
        f'<stop offset="0.84" stop-color="{YEL_LO}"/><stop offset="1" stop-color="{ORANGE}"/></linearGradient>'
    )
    if face_extra is None:
        faces = {"face": f'<use href="#{gid}" fill="url(#{grad})"/>'}
    else:
        faces = face_extra(S, gid, oid, grad, rot, sc)
    # bevel: highlight on top-left edges, shade on bottom-right edges, as real shapes via masks
    hx, hy = rot_off(BEV * 0.35, BEV, rot)
    sx, sy = rot_off(-BEV * 0.3, -BEV * 1.25, rot)
    mh, ms = S.uid("mh"), S.uid("ms")
    pad = 4000
    S.defs.append(
        f'<mask id="{mh}" maskUnits="userSpaceOnUse" x="-{pad}" y="-{pad}" width="{2*pad}" height="{2*pad}">'
        f'<use href="#{gid}" fill="#fff"/><use href="#{gid}" x="{hx/sc:.2f}" y="{hy/sc:.2f}" fill="#000"/></mask>'
    )
    S.defs.append(
        f'<mask id="{ms}" maskUnits="userSpaceOnUse" x="-{pad}" y="-{pad}" width="{2*pad}" height="{2*pad}">'
        f'<use href="#{gid}" fill="#fff"/><use href="#{gid}" x="{sx/sc:.2f}" y="{sy/sc:.2f}" fill="#000"/></mask>'
    )
    big = 3000
    bevel = f'<rect x="-{big}" y="-{big}" width="{2*big}" height="{2*big}" fill="{lo}" opacity="0.85" mask="url(#{ms})"/>'
    bevel += f'<rect x="-{big}" y="-{big}" width="{2*big}" height="{2*big}" fill="{hi}" mask="url(#{mh})"/>'
    b = head + ext + "".join(faces.values()) + bevel + "</g>"
    if len(faces) > 1:  # the pool sign: separate layers, so the runner and his whistle can move on their own
        layers = {
            "base": head + ext + faces["base"] + "</g>",
            "whistle": head + faces["whistle"] + "</g>",
            "runner": head + faces["runner"] + "</g>",
            "top": head + faces["top"] + bevel + "</g>",
        }
    else:
        layers = {"body": b}
    return key, b, layers


# ---------------------------------------------------------------- the pool sign
def runner(S, R):
    """Coach Waters running, in silhouette (cap, moustache, whistle flying), drawn in a 100x100 box centred at 0,0 -> scaled by R/50*0.62."""
    k = R / 50 * 0.92
    P = lambda x, y: (x - 50, y - 52)
    sw = 9.5
    parts = []

    def limb(pts, w=sw):
        d = "M" + " L".join(f"{P(*p)[0]:.1f},{P(*p)[1]:.1f}" for p in pts)
        return f'<path d="{d}" fill="none" stroke="{NAVY}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>'

    # whistle on its cord, flying back and up
    parts.append(
        f'<path d="M{P(52,37)[0]},{P(52,37)[1]} C{P(41,35)[0]},{P(41,35)[1]} {P(36,27)[0]},{P(36,27)[1]} {P(35,18)[0]},{P(35,18)[1]}" fill="none" stroke="{NAVY}" stroke-width="2.6" stroke-linecap="round"/>'
    )
    parts.append(
        f'<g transform="translate({P(34,16)[0]} {P(34,16)[1]}) rotate(-80)"><rect x="-6" y="-3.6" width="11" height="7.2" rx="3.4" fill="{NAVY}"/>'
        f'<circle cx="-1.8" cy="0" r="2.3" fill="{WHITE}"/></g>'
    )
    nwh = len(parts)
    parts.append(limb([(52, 35), (46, 58)], 13))  # torso (leaning in)
    parts.append(limb([(52, 41), (64, 49), (73, 41)]))  # front arm
    parts.append(limb([(50, 41), (38, 47), (31, 38)]))  # back arm
    parts.append(limb([(46, 58), (62, 64), (58, 82)], 10.5))  # front leg
    parts.append(limb([(46, 58), (33, 74), (20, 67)], 10.5))  # back leg
    parts.append(f'<path d="M{P(56,83)[0]},{P(56,83)[1]} L{P(68,85)[0]},{P(68,85)[1]}" stroke="{NAVY}" stroke-width="7" stroke-linecap="round"/>')
    # head, cap and moustache
    hx, hy = P(55, 26)
    parts.append(f'<circle cx="{hx}" cy="{hy}" r="10.6" fill="{NAVY}"/>')
    parts.append(  # chin
        f'<ellipse cx="{P(59,35.5)[0]}" cy="{P(59,35.5)[1]}" rx="5.4" ry="4" fill="{NAVY}"/>'
    )
    parts.append(  # cap crown + a short peak
        f'<path d="M{P(43.5,24)[0]},{P(43.5,24)[1]} C{P(43,9)[0]},{P(43,9)[1]} {P(66,8)[0]},{P(66,8)[1]} {P(66.5,23)[0]},{P(66.5,23)[1]} Z" fill="{NAVY}"/>'
        f'<path d="M{P(59,21)[0]},{P(59,21)[1]} L{P(73,23.5)[0]},{P(73,23.5)[1]} Q{P(74.5,26)[0]},{P(74.5,26)[1]} {P(71,26.5)[0]},{P(71,26.5)[1]} L{P(59,25.5)[0]},{P(59,25.5)[1]} Z" fill="{NAVY}"/>'
        f'<path d="M{P(45,23.2)[0]},{P(45,23.2)[1]} L{P(66,24)[0]},{P(66,24)[1]}" stroke="{WHITE}" stroke-width="1.6" opacity="0.9"/>'
    )
    parts.append(  # round nose, then a small moustache that hugs the face and droops
        f'<circle cx="{P(66.5,29.5)[0]}" cy="{P(66.5,29.5)[1]}" r="4.2" fill="{NAVY}"/>'
        f'<path d="M{P(58,32.5)[0]},{P(58,32.5)[1]} Q{P(65,31)[0]},{P(65,31)[1]} {P(68.5,33.5)[0]},{P(68.5,33.5)[1]} Q{P(69.5,37.5)[0]},{P(69.5,37.5)[1]} {P(66,38.5)[0]},{P(66,38.5)[1]} Q{P(64.5,35)[0]},{P(64.5,35)[1]} {P(58,36.5)[0]},{P(58,36.5)[1]} Z" fill="{NAVY}"/>'
    )
    sc_ = f'<g transform="scale({k:.4f})">'
    return sc_ + "".join(parts[:nwh]) + "</g>", sc_ + "".join(parts[nwh:]) + "</g>"


def sign_face(R):
    """The pool sign as the face of a letter, in layers: white disc, the whistle, the runner, the red ring and slash."""
    def make(S, gid, oid, grad, rot, sc):
        ring = RING * R
        sl = SLASH * R
        a = R - ring / 2
        d = a * 0.707
        wh, run = runner(S, R)
        top = f'<circle r="{a:.2f}" fill="none" stroke="{RED}" stroke-width="{ring:.2f}"/>'
        top += f'<line x1="{-d:.2f}" y1="{-d:.2f}" x2="{d:.2f}" y2="{d:.2f}" stroke="{RED}" stroke-width="{sl:.2f}" stroke-linecap="butt"/>'
        return {"base": f'<use href="#{oid}" fill="{WHITE}"/>', "whistle": wh, "runner": run, "top": top}
    return make


def circle_shape(R):
    d = f"M{-R},0 A{R},{R} 0 1,0 {R},0 A{R},{R} 0 1,0 {-R},0 Z"
    return dict(full=d, outer=d, w=2 * R, bw=2 * R, h=2 * R)


# ---------------------------------------------------------------- splashes
def tear(L, r, bend=0.0):
    """water drop with its tip at (0,0) and its bulb centred about (L,0); `bend` curves the spine (fraction of L)."""
    n = 90
    tb = 0.72  # where the round end begins
    up, dn = [], []
    for i in range(n + 1):
        t = i / n
        if t < tb:
            hw = r * (t / tb) ** 1.35
        else:
            u = (t - tb) / (1 - tb)
            hw = r * math.sqrt(max(0.0, 1 - u * u))
        x = t * L
        y = bend * L * math.sin(math.pi * t * 0.9) * 0.55
        # normal of the spine
        dy = bend * L * math.cos(math.pi * t * 0.9) * 0.55 * math.pi * 0.9 / L * L / L
        nx, ny = -dy, 1.0
        nl = math.hypot(nx, ny)
        nx, ny = nx / nl, ny / nl
        up.append((x + nx * hw, y + ny * hw))
        dn.append((x - nx * hw, y - ny * hw))
    pts = up + dn[::-1]
    return "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in pts) + " Z"


def splash(S, ox, oy, direction, seed, scale=1.0, flip=1, n_loose=6):
    """A burst: a crown of curved fat drops fanned round `direction` (degrees, 0 = right, -90 = up) from the origin, plus loose drops
    (none touching another). -> list of items: dict(kind 'crown'|'drop', key, body, at=(x, y), ang, r)"""
    rnd = random.Random(seed)
    fan, spines = [], []
    for da, ls, rs in [(-72, 0.66, 0.27), (-40, 0.95, 0.25), (-8, 1.15, 0.24), (24, 0.98, 0.25), (56, 0.7, 0.27)]:
        a = direction + da * flip + rnd.uniform(-4, 4)
        L = 265 * ls * scale * rnd.uniform(0.94, 1.06)
        fan.append((ox, oy, a, L, L * rs, da / 70 * 0.42 * flip))
        for t in (0.3, 0.45, 0.6, 0.75, 0.9, 1.0):  # points along the petal's spine, with its half width there
            hw = L * rs * (min(1.0, t / 0.72) ** 1.35 if t < 0.72 else 1.0)
            spines.append((ox + L * t * math.cos(math.radians(a)), oy + L * t * math.sin(math.radians(a)), hw))
    loose = []
    tries = 0
    while len(loose) < n_loose and tries < 400:
        tries += 1
        a = direction + rnd.uniform(-80, 80)
        dist = rnd.uniform(250, 400) * scale
        r = rnd.uniform(14, 26) * scale
        x, y = ox + dist * math.cos(math.radians(a)), oy + dist * math.sin(math.radians(a))
        mx, my = x + r * 1.7 * math.cos(math.radians(a)), y + r * 1.7 * math.sin(math.radians(a))  # middle of the drop
        if any(math.hypot(mx - sx, my - sy) < hw + r * 2.2 + 24 for sx, sy, hw in spines):
            continue
        if any(math.hypot(mx - px, my - py) < (r + pr) * 3.4 + 24 for px, py, pr, *_ in loose):
            continue
        loose.append((mx, my, r))
        loose[-1] = (mx, my, r, x, y, a)
    kw = 2 * (6 + 10)

    def draw(x, y, a, L, r, bend):
        d = tear(L, r, bend)
        tfm = f"translate({x:.1f} {y:.1f}) rotate({a:.1f})"
        k = f'<path d="{d}" transform="{tfm}" fill="{WHITE}" stroke="{WHITE}" stroke-width="{kw}" stroke-linejoin="round"/>'
        b = f'<path d="{d}" transform="{tfm}" fill="url(#cy)" stroke="{CYAN_DK}" stroke-width="5" stroke-linejoin="round"/>'
        by = bend * L * math.sin(math.pi * 0.81) * 0.55
        g = (
            f'<g transform="{tfm} translate({L*0.9:.1f} {by:.1f})">'
            f'<path d="M{-r*1.05:.1f},{-r*0.3:.1f} Q{-r*0.4:.1f},{-r*0.8:.1f} {r*0.55:.1f},{-r*0.5:.1f} Q{-r*0.3:.1f},{-r*0.44:.1f} {-r*1.05:.1f},{-r*0.3:.1f} Z" fill="{WHITE}" opacity="0.95"/>'
            f'<circle cx="{r*0.1:.1f}" cy="{r*0.45:.1f}" r="{max(2.2, r*0.12):.1f}" fill="{WHITE}" opacity="0.9"/></g>'
        )
        return k, b + g

    ck = cb = ""
    for (x, y, a, L, r, bend) in fan:
        k, b = draw(x, y, a, L, r, bend)
        ck += k
        cb += b
    items = [dict(kind="crown", key=ck, body=cb, at=(ox, oy), ang=direction, r=0)]
    for (mx, my, r, x, y, a) in loose:
        k, b = draw(x, y, a, r * 3.4, r, 0.0)
        items.append(dict(kind="drop", key=k, body=b, at=(mx, my), ang=a, r=r, origin=(ox, oy)))
    return items


# ---------------------------------------------------------------- the logo
def build():
    """-> (Svg with defs, ordered items). Each item is a layer of the picture: its svg, its group ('splash' under 'key' under 'body'),
    a name and a centre (where it turns, in logo units). Drawing every item in order gives the still logo; the idle animation
    moves the same items about with CSS."""
    S = Svg()
    S.defs.append(
        f'<linearGradient id="cy" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{CYAN_LT}"/><stop offset="0.45" stop-color="{CYAN}"/>'
        f'<stop offset="1" stop-color="{CYAN_DK}"/></linearGradient>'
    )
    # ---- line 2: RUNNING! ----
    run = "RUNNING!"
    jr = {0: (-4.5, 5), 1: (3.5, -9), 2: (-3, 4), 3: (3.5, -6), 4: (-5, 5), 5: (2.5, -7), 6: (-3.5, 5), 7: (7, -6)}
    gl = [glyph(c, FS_RUN) for c in run]
    adv = [g["w"] * TRACK_RUN for g in gl]
    total = sum(adv[:-1]) + gl[-1]["bw"] * 0.98
    x = -total / 2
    run_pieces = []
    base_y = 0.0
    for i, g in enumerate(gl):
        cx = x + g["w"] * TRACK_RUN / 2
        rot, dy = jr[i]
        run_pieces.append((run[i], g, cx, base_y + dy, rot))
        x += adv[i]
    run_w = total

    # ---- line 1: NO (the O is the pool sign) ----
    ng = [glyph("N", FS_NO), glyph("O", FS_NO)]
    nadv = [ng[0]["w"] * TRACK_NO, ng[1]["w"] * TRACK_NO]
    ntot = nadv[0] + ng[1]["bw"] * 0.98
    nx = -ntot / 2
    capN = ng[0]["h"]
    capR = gl[0]["h"]
    no_y = -(capR / 2 + capN / 2) - capR * 0.02
    Rsign = capN * 0.54
    n_cx = nx + ng[0]["w"] * TRACK_NO / 2
    o_cx = n_cx + ng[0]["w"] * TRACK_NO / 2 + Rsign * 0.97
    no_pieces = [
        ("N", ng[0], n_cx, no_y - 4, -5.5, None),
        ("sign", circle_shape(Rsign), o_cx, no_y - 2, 5.0, sign_face(Rsign)),
    ] + [("N" if c == "N" else c, g, cx, cy, rot, None) for (c, g, cx, cy, rot) in []]

    items = []
    # ---- splashes, behind everything, at both ends of the lettering ----
    half = run_w / 2
    splashes = [
        ("sl", splash(S, -half + 50, base_y + 10, 180, 7, 0.95, -1)),
        ("sr", splash(S, half - 40, base_y - 20, -12, 11, 1.0, 1)),
        ("sl2", splash(S, -half + 110, base_y + capR * 0.5, 140, 5, 0.42, -1, 3)),
        ("sr2", splash(S, half - 110, base_y + capR * 0.5, 40, 3, 0.4, 1, 3)),
    ]
    for tag, its in splashes:
        nd = 0
        for it in its:
            name = f"{tag}-crown" if it["kind"] == "crown" else f"{tag}-drop{nd}"
            nd += it["kind"] == "drop"
            items.append(dict(name=name, group="splash", svg=it["key"] + it["body"], c=it["at"], kind=it["kind"], ang=it["ang"],
                              r=it["r"], origin=it.get("origin", it["at"]), side=tag))
    # ---- the letters: every keyline first (one white edge under all), then the bodies in order ----
    keys, bodies = [], []
    allp = [(n, g, cx, cy, rot, fe) for (n, g, cx, cy, rot, fe) in no_pieces] + [(c, g, cx, cy, rot, None) for (c, g, cx, cy, rot) in run_pieces]
    cnt = {}
    for (n, g, cx, cy, rot, fe) in allp:
        cnt[n] = cnt.get(n, 0) + 1
        name = n if n == "sign" else f"{n.replace('!', 'bang')}{cnt[n]}"
        key, body, layers = piece(S, g, cx, cy, rot, fe, 1.0, "#ffe9e0" if fe else None, "#8f0f17" if fe else None)
        keys.append(dict(name="key-" + name, group="key", svg=key, c=(cx, cy), kind="letter", of=name))
        for ln, sv in layers.items():
            if name == "N1":  # navy filler so the gap between the N's legs joins the second line cleanly (under the N's own face)
                fw = g["bw"] * 0.40
                fill = f'<rect x="{cx-fw:.1f}" y="{cy-capN/2:.1f}" width="{2*fw:.1f}" height="{capN+capR*0.35:.1f}" fill="{NAVY}"/>'
                fill = f'<g transform="rotate(0)">' + fill + "</g>"
                sv = fill + sv
            bodies.append(dict(name=name if ln == "body" else f"{name}-{ln}", group="body", layer=ln, svg=sv, c=(cx, cy), kind="sign" if name == "sign" else "letter", of=name))
    items += keys + bodies
    return S, items


def tighten(path, pad=6):
    """render once, find the artwork's pixel box, and rewrite the viewBox to hug it (a tight crop, in SVG units)"""
    import subprocess, re, tempfile
    from PIL import Image
    svg = open(path).read()
    vb = [float(v) for v in re.search(r'viewBox="([^"]+)"', svg).group(1).split()]
    tmp = tempfile.mktemp(suffix=".png")
    W = 2600
    env = dict(os.environ, NODE_PATH=subprocess.check_output(["npm", "root", "-g"]).decode().strip())
    subprocess.check_call(["node", os.path.join(HERE, "render.cjs"), path, tmp, str(W)], env=env)
    im = Image.open(tmp)
    bb = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    os.remove(tmp)
    k = vb[2] / W
    x0, y0, x1, y1 = vb[0] + bb[0] * k - pad, vb[1] + bb[1] * k - pad, vb[0] + bb[2] * k + pad, vb[1] + bb[3] * k + pad
    w, h = x1 - x0, y1 - y0
    svg = re.sub(r'viewBox="[^"]+" width="[^"]*" height="[^"]*"', f'viewBox="{x0:.0f} {y0:.0f} {w:.0f} {h:.0f}" width="{w:.0f}" height="{h:.0f}"', svg, count=1)
    open(path, "w").write(svg)


def write(name, splashes=True):
    S, items = build()
    inner = "".join(it["svg"] for it in items if splashes or it["group"] != "splash")
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1300 -1000 2600 2000" width="2600" height="2000">\n'
        f"<title>No Running!</title>\n<defs>{''.join(S.defs)}</defs>\n"
        f'<g id="logo">{inner}</g>\n</svg>\n'
    )
    path = os.path.join(BRAND, name)
    with open(path, "w") as f:
        f.write(svg)
    tighten(path)
    print("wrote", path, os.path.getsize(path) // 1024, "KB")


if __name__ == "__main__":
    write("logo-no-running.svg")
    write("logo-tight.svg", False)
