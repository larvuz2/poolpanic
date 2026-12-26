# Step 3: paint and write. The new mesh's texture is taken from the concept (four views of the character, painted over the bench's pictures of the old
# one) by projection, what no view sees is filled from its neighbours on the body, the hands are painted from the arm's own skin; then a normal map
# (weave, pores, strands, and the concept's own seams) and an occlusion / roughness / material picture, and the GLB.
#   /usr/bin/python3 tools/art/people/paint.py NAME WORKDIR [OUT.glb]
import io, os, sys
import numpy as np
import cv2
import xatlas
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt, binary_erosion, grey_erosion
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from glb import GLB
from people import PEOPLE

name, work = sys.argv[1], sys.argv[2]
who = PEOPLE[name]
repo = os.path.abspath(os.path.join(HERE, "../../.."))
out = sys.argv[3] if len(sys.argv) > 3 else f"{repo}/dist/assets/{who['file']}"
S = who["tex"]
rng = np.random.default_rng(5)
old = np.load(f"{work}/{name}/in.npz")
new = np.load(f"{work}/{name}/mesh.npz")
P, F, N, W = new["P"], new["F"], new["N"], new["W"]
parts = [str(p) for p in new["parts"]]
SKIN, CLOTH, RUBBER, HAIR = 0, 1, 2, 3
CLASSES = ["skin", "cloth", "rubber", "hair"]


# ---- the atlas ------------------------------------------------------------------------------------------------------
def unwrap():
    """A corner-by-corner UV (faces, 3, 2), v down: the face's front gets the most texels, then the head and hands."""
    part = new["part"][F]
    fpart = np.where(part[:, 0] == part[:, 1], part[:, 0], part[:, 2])
    head, hands = parts.index("head"), (parts.index("handL"), parts.index("handR"))
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    fn /= np.linalg.norm(fn, axis=1)[:, None] + 1e-12
    front = (fpart == head) & (fn[:, 2] > 0.35)
    groups = [(front, 2.7 if who.get("crisp") else 2.1), ((fpart == head) & ~front, 1.25), (np.isin(fpart, hands), 1.2)]
    made = new["whistle"][F].max(1) > 0.25 if "whistle" in new.files else np.zeros(len(F), bool)
    groups = [(g & ~made, k_) for g, k_ in groups] + [(made, 2.2)]
    groups.append((~np.any([g for g, _ in groups], axis=0), 1.0))
    atlas = xatlas.Atlas()
    maps = []
    for faces, scale in groups:
        if not faces.any():
            continue
        ids, local = np.unique(F[faces], return_inverse=True)
        atlas.add_mesh((P[ids] * scale).astype(np.float32), local.reshape(-1, 3).astype(np.uint32), N[ids].astype(np.float32))
        maps.append(np.nonzero(faces)[0])
    chart, pack = xatlas.ChartOptions(), xatlas.PackOptions()
    chart.max_cost = 8.0
    chart.max_iterations = 4
    pack.resolution = S
    pack.padding = 4
    pack.bruteForce = False
    atlas.generate(chart, pack)
    UV = np.zeros((len(F), 3, 2))
    size = np.array([atlas.width, atlas.height]).max()
    for m, faces in enumerate(maps):
        _, indices, uvs = atlas[m]
        UV[faces] = (uvs * [atlas.width, atlas.height] / size)[indices]
    print("atlas", atlas.width, atlas.height, "charts", atlas.chart_count)
    return UV


def raster(tri2d, size, extra=None, z=None):
    """Triangles (m,3,2) in pixels into a size x size picture: the face of every pixel and its barycentrics; with z (m,3), the nearest wins."""
    face = np.full((size, size), -1, np.int32)
    bary = np.zeros((size, size, 3), np.float32)
    depth = np.full((size, size), -np.inf)
    for i, t in enumerate(tri2d):
        x0, y0 = np.floor(t.min(0) - 0.5).astype(int)
        x1, y1 = np.ceil(t.max(0) + 0.5).astype(int)
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, size - 1), min(y1, size - 1)
        if x1 < x0 or y1 < y0:
            continue
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        a, b, c = t
        den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(den) < 1e-12:
            continue
        l0 = ((b[1] - c[1]) * (xs - c[0]) + (c[0] - b[0]) * (ys - c[1])) / den
        l1 = ((c[1] - a[1]) * (xs - c[0]) + (a[0] - c[0]) * (ys - c[1])) / den
        l2 = 1 - l0 - l1
        inside = (l0 >= -1e-4) & (l1 >= -1e-4) & (l2 >= -1e-4)
        if not inside.any():
            continue
        iy, ix = np.nonzero(inside)
        py, px = iy + y0, ix + x0
        L = np.stack([l0[iy, ix], l1[iy, ix], l2[iy, ix]], 1)
        if z is not None:
            d = L @ z[i]
            near = d > depth[py, px]
            py, px, L, d = py[near], px[near], L[near], d[near]
            depth[py, px] = d
        face[py, px] = i
        bary[py, px] = L
    return face, bary, depth


def lerp(face, bary, values, faces):
    return np.einsum("ij,ij...->i...", bary, values[faces[face]])


# ---- the old colour, everywhere on the old surface -----------------------------------------------------------------
oP, oF, oUV = old["P"].astype(float), old["F"], old["UV"]
otex = np.asarray(Image.open(f"{work}/{name}/original.png"), np.float32) / 255
area = np.linalg.norm(np.cross(oP[oF[:, 1]] - oP[oF[:, 0]], oP[oF[:, 2]] - oP[oF[:, 0]]), axis=1)
pick = rng.choice(len(oF), 700000, p=area / area.sum())
r1, r2 = np.sqrt(rng.random(len(pick))), rng.random(len(pick))
B = np.stack([1 - r1, r1 * (1 - r2), r1 * r2], 1)
sP = np.einsum("ij,ijk->ik", B, oP[oF[pick]])
sUV = np.einsum("ij,ijk->ik", B, oUV[oF[pick]])
h, w = otex.shape[:2]
sC = otex[np.clip((sUV[:, 1] * h).astype(int), 0, h - 1), np.clip((sUV[:, 0] * w).astype(int), 0, w - 1)]
kd_old = cKDTree(sP)
# the old texture with its islands' own colours spread into the gaps between them, so a smooth reading at an edge finds no crack
_omask = raster(oUV[oF] * w, w)[0] >= 0 if w == h else None
_idx = distance_transform_edt(~_omask, return_distances=False, return_indices=True)
opad = otex[_idx[0], _idx[1]].astype(np.float32)


def closest(Q, tri):
    """Barycentrics of the point of each triangle (n,3,3) nearest to each point (n,3), and how far it is."""
    a, b, c = tri[:, 0], tri[:, 1], tri[:, 2]
    ab, ac, ap = b - a, c - a, Q - a
    d00, d01, d11 = (ab * ab).sum(1), (ab * ac).sum(1), (ac * ac).sum(1)
    d20, d21 = (ap * ab).sum(1), (ap * ac).sum(1)
    den = np.maximum(d00 * d11 - d01 * d01, 1e-18)
    v, u = (d11 * d20 - d01 * d21) / den, (d00 * d21 - d01 * d20) / den
    B = np.clip(np.stack([1 - v - u, v, u], 1), 0, 1)
    B /= B.sum(1)[:, None] + 1e-12
    return B, np.linalg.norm((B[:, :, None] * tri).sum(1) - Q, axis=1)


def read(uv):
    x, y = np.clip(uv[:, 0] * w - 0.5, 0, w - 1.001), np.clip(uv[:, 1] * h - 0.5, 0, h - 1.001)
    i, j = x.astype(int), y.astype(int)
    fx, fy = (x - i)[:, None], (y - j)[:, None]
    return (opad[j, i] * (1 - fx) + opad[j, i + 1] * fx) * (1 - fy) + (opad[j + 1, i] * (1 - fx) + opad[j + 1, i + 1] * fx) * fy


def exact(Q, N, spread=0.0007):
    """The old colour at each point, as the old model shows it there, read at four places a hair apart (so an edge is smooth)."""
    out = np.zeros((len(Q), 3), np.float32)
    for s0 in range(0, len(Q), 100000):
        q, n = Q[s0 : s0 + 100000], N[s0 : s0 + 100000]
        near = pick[kd_old.query(q, k=12, workers=4)[1]]
        t1 = np.cross(n, [0.0, 1.0, 0.0001])
        t1 /= np.linalg.norm(t1, axis=1)[:, None] + 1e-12
        t2 = np.cross(n, t1)
        for off in (t1 + t2, t1 - t2, -t1 + t2, -t1 - t2):
            p = q + off * spread
            best, bary_, face_ = np.full(len(q), np.inf), np.zeros((len(q), 3)), np.zeros(len(q), int)
            for k in range(near.shape[1]):
                B, d = closest(p, oP[oF[near[:, k]]])
                m = d < best
                best[m], bary_[m], face_[m] = d[m], B[m], near[m, k]
            out[s0 : s0 + 100000] += read((bary_[:, :, None] * oUV[oF[face_]]).sum(1)) / 4
    return out


# ---- every texel of the new atlas ----------------------------------------------------------------------------------
UV = unwrap()
face, bary, _ = raster(UV * S, S)
mask = face >= 0
tf, tb = face[mask], bary[mask]
T = lerp(tf, tb, P, F)
TN = lerp(tf, tb, N, F)
TN /= np.linalg.norm(TN, axis=1)[:, None] + 1e-9
AO = lerp(tf, tb, new["AO"], F)
TINT = lerp(tf, tb, new["tint"], F)
HAND = np.clip(lerp(tf, tb, new["hand"], F), 0, 1)
PART = new["part"][F[tf, tb.argmax(1)]]
# (the middle of the nearest few: the old atlas's own cracks, dark or pale lines along every island, are not carried over)
base = np.concatenate([np.median(sC[kd_old.query(T[i : i + 200000], k=21, workers=4)[1]], 1) for i in range(0, len(T), 200000)])

# ---- what each texel is made of (from the old texture's flat colours) -----------------------------------------------
refs, kinds = [], []
for k, key in enumerate(CLASSES):
    for c in who["ref"][key]:
        refs.append(np.array(c) / 255)
        kinds.append(k)


def chroma(c):
    y = c @ np.array([0.3, 0.55, 0.15])
    return np.concatenate([y[..., None] * 0.55, c - y[..., None]], -1)


R = chroma(np.array(refs))
kind = np.array(kinds)[np.argmin(((chroma(base)[:, None, :] - R[None]) ** 2).sum(-1), 1)]
if who.get("pattern"):
    # a printed swimsuit (leopard spots): its own sharp colours, and inside its band only what is clearly skin is skin
    raw = sC[kd_old.query(T, workers=4)[1]]
    low, high = who["pattern"]
    band = (T[:, 1] > low) & (T[:, 1] < high) & (PART != parts.index("head")) & (np.abs(T[:, 0]) < 0.45)
    printed = band & (np.abs(chroma(base) - chroma(np.array(who["ref"]["skin"][0]) / 255)).max(1) > 0.07)
    base[printed] = raw[printed]
    kind[printed] = CLOTH
kind[HAND > 0.5] = SKIN
if who.get("bare"):
    # a bare chest and back: all of the trunk above the trunks is skin (the old hairs and pale dots painted on it go)
    kind[(PART == parts.index("torso")) & (T[:, 1] > who["bare"]) & (T[:, 1] < who["bare"] + 0.3)] = SKIN
# (specks taken out: each texel is what most of its neighbours on the body are)
some = rng.choice(len(T), min(len(T), 200000), replace=False)
tree_some = cKDTree(T[some])
for i in range(0, len(T), 200000):
    around = kind[some][tree_some.query(T[i : i + 200000], k=31, workers=4)[1]]
    votes = np.stack([(around == k).sum(1) for k in range(4)], 1)
    strong = votes.max(1) > 19
    kind[i : i + 200000] = np.where(strong, votes.argmax(1), kind[i : i + 200000])
if len(old["face"]):
    # round a coach's eyes and brows everything that is warm is skin (the old brows were painted out there in patches)
    gap = cKDTree(old["face"]).query(T, workers=4)[0]
    red = (base[:, 0] > 0.4) & (base[:, 1] < base[:, 0] * 0.4)  # (the cap)
    warm = (base[:, 0] > 0.45) & (base[:, 1] > base[:, 0] * 0.45) & (base[:, 2] < base[:, 1] * 0.85)
    in_front = T[:, 2] > 0.055
    cloth = red
    if who.get("face_skin", 1) < 0.06:  # (a yellow cap or an orange collar is warm too: what matches a cloth colour stays cloth)
        cloth = red | ((kind == CLOTH) & (np.sqrt(((base[:, None, :] - (np.array(who["ref"]["cloth"]) / 255)[None]) ** 2).sum(-1).min(1)) < 0.22))
    kind[(gap < 0.075) & warm & ~cloth] = SKIN
    # (under and close round the eyes, the brows and the moustache it is all skin, whatever the old texture had there)
    top = old["face"][:, 1].max() - 0.012
    kind[(gap < who.get("face_skin", 0.085)) & in_front & (T[:, 1] < top) & ~cloth & ~red] = SKIN
    # (his moustache is the body's own, moved by its three bones: hair)
    stache = [i for i, n in enumerate(old["names"]) if str(n).lower().startswith("stache")]
    if stache:
        moves = lerp(tf, tb, W[:, stache].sum(1), F)
        kind[(moves > 0.35) & (base @ np.array([0.3, 0.55, 0.15]) < 0.36)] = HAIR
        kind[(moves > 0.75)] = HAIR

# ---- the concept, projected ----------------------------------------------------------------------------------------
SPAN, TY, CELL = 1.92, 0.9, 1024
allP = np.concatenate([oP, old["face"]]) if len(old["face"]) else oP
centre = (allP.max(0) + allP.min(0)) / 2
target = np.array([centre[0], TY, centre[2]])
sheet = np.asarray(Image.open(f"{HERE}/concepts/{name}.webp").convert("RGB").resize((2048, 2048), Image.LANCZOS)).copy()
for x0, y0, x1, y1 in who.get("erase", []):
    m = np.zeros(sheet.shape[:2], np.uint8)
    m[y0:y1, x0:x1] = 255
    sheet = cv2.inpaint(sheet, m, 6, cv2.INPAINT_TELEA)
fP, fF = old["face"].astype(float), old["face_tri"]
total = np.zeros(len(T))
acc = np.zeros((len(T), 3))
for v, az in enumerate((0, 180, 90, -90)):
    a = np.radians(az)
    d = np.array([np.sin(a), 0, np.cos(a)])
    right = np.array([np.cos(a), 0, -np.sin(a)])
    up = np.array([0, 1.0, 0])

    def project(Q):
        q = Q - target
        return np.stack([(q @ right / SPAN + 0.5) * CELL, (0.5 - q @ up / SPAN) * CELL], -1)

    allv = np.concatenate([P, fP]) if len(fP) else P
    allf = np.concatenate([F, fF + len(P)]) if len(fP) else F
    vf, vb, depth = raster(project(allv)[allf], CELL, z=(allv @ d)[allf])
    # our own picture of the old colours from here, to line the concept up with
    seen = vf >= 0
    mine = np.full((CELL, CELL, 3), 0.77, np.float32)
    pts = np.einsum("ij,ijk->ik", vb[seen], allv[allf[vf[seen]]])
    mine[seen] = sC[kd_old.query(pts, workers=4)[1]]
    cell = sheet[(v // 2) * CELL :, (v % 2) * CELL :][:CELL, :CELL].astype(np.float32) / 255
    bg = np.median(np.concatenate([cell[:20].reshape(-1, 3), cell[:, :20].reshape(-1, 3)]), 0)
    fg = (np.abs(cell - bg).max(-1) > 0.07).astype(np.uint8)
    fg = cv2.morphologyEx(cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((3, 3))), cv2.MORPH_CLOSE, np.ones((9, 9)))
    # the whole figure's box first, then the small differences by optical flow
    ys, xs = np.nonzero(seen)
    cys, cxs = np.nonzero(fg)
    sx = (cxs.max() - cxs.min()) / (xs.max() - xs.min())
    sy = (cys.max() - cys.min()) / (ys.max() - ys.min())
    M = np.float32([[sx, 0, cxs.min() - sx * xs.min()], [0, sy, cys.min() - sy * ys.min()]])
    aligned = cv2.warpAffine(cell, M, (CELL, CELL), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderValue=tuple(map(float, bg)))
    afg = cv2.warpAffine(fg, M, (CELL, CELL), flags=cv2.INTER_NEAREST | cv2.WARP_INVERSE_MAP)

    def edges(img, m):
        g = cv2.cvtColor((img * 255).astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32)
        return np.clip(g * 0.6 + m * 100, 0, 255).astype(np.uint8)

    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    dis.setFinestScale(1)
    dis.setVariationalRefinementIterations(20)
    flow = dis.calc(edges(mine, seen), edges(aligned, afg), None)
    size = np.linalg.norm(flow, axis=2)
    flow *= np.minimum(1, 14 / (size + 1e-6))[..., None]
    flow = gaussian_filter(flow, (3, 3, 0))
    gx, gy = np.meshgrid(np.arange(CELL, dtype=np.float32), np.arange(CELL, dtype=np.float32))
    warped = cv2.remap(aligned, gx + flow[..., 0], gy + flow[..., 1], cv2.INTER_LINEAR, borderValue=tuple(map(float, bg)))
    wfg = cv2.remap(afg, gx + flow[..., 0], gy + flow[..., 1], cv2.INTER_NEAREST)
    wfg = cv2.erode(wfg, np.ones((3, 3)))
    Image.fromarray((np.concatenate([mine, warped], 1) * 255).astype(np.uint8)).save(f"{work}/{name}/view{v}.png")
    # what the face parts cover is not to be taken (nor a margin round them)
    covered = ((vf >= len(F)).astype(np.uint8)) if len(fP) else np.zeros((CELL, CELL), np.uint8)
    covered = cv2.dilate(covered, np.ones((13, 13)))
    q = project(T)
    ix, iy = np.clip(q[:, 0].astype(int), 0, CELL - 1), np.clip(q[:, 1].astype(int), 0, CELL - 1)
    front = gaussian_filter(np.where(seen, depth, -9), 0.6)
    visible = (T @ d > depth[iy, ix] - 0.012) & (wfg[iy, ix] > 0) & (covered[iy, ix] == 0)
    facing = np.clip((TN @ d - 0.25) / 0.75, 0, 1) ** 3
    weight = facing * visible
    if v == 0:
        weight *= np.where(PART == 0, 3.0, 1.3)
    sample = cv2.remap(warped, q[:, 0].astype(np.float32)[None] - 0.5, q[:, 1].astype(np.float32)[None] - 0.5, cv2.INTER_CUBIC)[0] if len(q) < 32000 else np.concatenate(
        [cv2.remap(warped, chunk[:, 0].astype(np.float32)[None] - 0.5, chunk[:, 1].astype(np.float32)[None] - 0.5, cv2.INTER_CUBIC)[0] for chunk in np.array_split(q, len(q) // 30000 + 1)])
    w2 = weight**2
    total += w2
    acc += w2[:, None] * np.clip(sample, 0, 1)
seen_colour = acc / np.maximum(total, 1e-9)[:, None]
trust = np.clip((np.sqrt(total) - 0.02) / 0.18, 0, 1) * (1 - HAND)
if len(fP):
    # under and round a coach's face parts (his brows move) the skin is only skin: what the concept painted there is not taken
    near_parts = cKDTree(fP).query(T, workers=4)[0]
    trust *= np.where(kind == SKIN, np.clip((near_parts - who.get("face_clear", 0.028)) / 0.012, 0, 1), 1)

# what no view saw well: from the nearest texels that one did of the same old colour (place and colour in one space, so a red cap is filled
# from red cap and not from the white shirt under it)
def chunks(n, size=200000):
    return [slice(i, min(i + size, n)) for i in range(0, n, size)]


# (cloth, rubber and hair: their old flat colour, brought to what the concept made of that colour where it was well seen)
filled = base.copy()
shade = np.argmin(((chroma(base)[:, None, :] - R[None]) ** 2).sum(-1), 1) if len(T) < 500000 else np.concatenate(
    [np.argmin(((chroma(base[c])[:, None, :] - R[None]) ** 2).sum(-1), 1) for c in chunks(len(T))])
for k in range(len(R)):
    group = shade == k
    good = group & (trust > 0.8)
    if good.sum() > 500:
        filled[group] = np.clip(base[group] * (np.median(seen_colour[good], 0) / np.maximum(np.median(base[good], 0), 0.04)), 0, 1)
soft = np.nonzero(trust < 1)[0]
colour = seen_colour.copy()
colour[soft] = seen_colour[soft] * trust[soft, None] + filled[soft] * (1 - trust[soft, None])
luma = np.array([0.3, 0.55, 0.15])

if who.get("prints"):
    # printed cloth (daisies, stripes, a badge's letters) is the old texture's own, sharp: a concept never gets a print exactly in place
    pale = base @ np.array([0.3, 0.55, 0.15]) > 0.7  # (white letters and stripes told as rubber too)
    cloth = np.nonzero((kind == CLOTH) | ((kind == RUBBER) & pale) | ((kind == HAIR) if who.get("white_hair") else False))[0]
    colour[cloth] = exact(T[cloth], TN[cloth])
if not len(old["face"]):
    # (what is not skin keeps the depth of colour it had: the concept's caps and suits came out paler)
    for k in range(len(R)):
        group = (shade == k) & (kind != SKIN) & (PART != parts.index("head") if who.get("eyes") else True)
        cap = (shade == k) & (kind != SKIN) & (PART == parts.index("head")) & (T[:, 1] > who.get("eyes", 9) + 0.08)
        group = group | cap
        if group.sum() > 500:
            gain = np.clip(np.median(base[group] @ luma) / max(np.median(colour[group] @ luma), 0.02), 0.5, 1.3) ** 0.8
            colour[group] = np.clip(colour[group] * gain, 0, 1)

# skin: one clean colour, the character's own (`skin` in people.py), from face to finger tips, as the cartoon has it; only a soft warmth on the
# nose, cheeks, knees and elbows (and the shade of a shaved jaw where `stubble` asks for it). Nothing of the concept's painting is on it: what
# light and shade there is comes from the shape.
def spot(at_, radius):
    return np.clip(1 - np.linalg.norm(T - at_, axis=1) / radius, 0, 1) ** 1.5


skin = kind == SKIN
rosy = np.zeros(len(T))
canon = [str(n).lower().replace(".", "").replace("_", "") for n in old["names"]]
for names, radius in ((("leftleg", "rightleg", "shinl", "shinr"), 0.08), (("leftforearm", "rightforearm", "forearml", "forearmr"), 0.065)):
    for i, n in enumerate(canon):
        if n in names:
            rosy = np.maximum(rosy, spot(old["at"][i], radius) * 0.8)
middle_front = (PART == parts.index("head")) & skin & (np.abs(T[:, 0]) < 0.015) & (TN[:, 2] > 0.3)
if middle_front.any():
    low = T[middle_front, 1] < np.percentile(T[middle_front, 1], 75)
    nose = T[middle_front][low][np.argmax(T[middle_front][low, 2])]
    rosy = np.maximum(rosy, spot(nose, 0.05))
    for side in (-1, 1):
        rosy = np.maximum(rosy, spot(nose + np.array([side * 0.095, -0.015, -0.05]), 0.07) * 0.9)
    if who.get("stubble"):
        jaw = (PART == parts.index("head")) & (TN[:, 2] > -0.1)
        shade = np.clip((nose[1] - 0.045 - T[:, 1]) / 0.03, 0, 1) * np.clip((T[:, 2] - 0.02) / 0.05, 0, 1) * jaw
    else:
        shade = np.zeros(len(T))
else:
    shade = np.zeros(len(T))
tone = np.array(who["skin"]) / 255 * (1 - rosy[:, None] * np.array([0.0, 0.13, 0.1])) * (1 - shade[:, None] * np.array([0.09, 0.12, 0.1]))
if who.get("tattoos"):
    # the tattoo sleeves (and the swallow on his neck) are the old texture's own, sharp; the skin between the pictures takes his tone
    raw = sC[kd_old.query(T, workers=4)[1]]
    arm = np.isin(PART, [parts.index("armL"), parts.index("armR")]) & (HAND < 0.3) & (kind != CLOTH)
    neck = (np.abs(T[:, 0]) < 0.14) & (raw[:, 2] > raw[:, 0] * 0.9) & (raw[:, 0] < 0.45) & (PART <= 1) & (kind == SKIN)
    ink = arm | neck
    plain = np.clip(1 - (np.abs(chroma(raw) - chroma(np.array(who["ref"]["skin"][0]) / 255)).max(1) - 0.06) / 0.08, 0, 1)
    inked = raw * (1 - plain[:, None]) + tone * plain[:, None]
    colour[ink] = np.clip(inked[ink], 0, 1)
    kind[ink] = SKIN
    skin = skin & ~ink
colour[skin] = np.clip(tone[skin], 0, 1)

clean = np.zeros(len(T), bool)
if who.get("crisp") and not who.get("own_paint"):
    # the head is the old model's own paint, read exactly (clean pupils, rims, brows, hair and caps, each one even colour), and what of it
    # is the skin's colour takes the clean skin, with a soft edge between
    at_ = np.nonzero(PART == parts.index("head"))[0]
    ex = exact(T[at_], TN[at_])
    off = np.abs(chroma(ex) - chroma(np.array(who["ref"]["skin"][0]) / 255)).max(1)
    a_ = np.clip((off - 0.055) / 0.09, 0, 1)
    a_ = a_ * a_ * (3 - 2 * a_)
    colour[at_] = np.clip(tone[at_] * (1 - a_[:, None]) + ex * a_[:, None], 0, 1)
    others = [i for i in range(len(R)) if kinds[i] != SKIN]
    best = np.array(others)[np.argmin(((chroma(ex)[:, None, :] - R[others][None]) ** 2).sum(-1), 1)]
    kind[at_] = np.where(a_ > 0.5, np.array(kinds)[best], SKIN)
    clean[at_] = a_ > 0.05
    AO[clean] = np.maximum(AO[clean], 0.92)

if who.get("own_paint"):
    # a character whose old paint is clean, with blonde hair close to the skin's colour: the old colours themselves everywhere,
    # and only the one flat colour the old skin was painted in takes the new skin (so the hair stays the same blonde, and a top
    # and a strap keep their own edges)
    at_ = np.nonzero(HAND < 0.5)[0]
    ex = exact(T[at_], TN[at_])
    was = np.array(who["ref"]["skin"][0]) / 255
    face_ = (PART[at_] == parts.index("head")) & (T[at_, 2] > 0.06)
    near_ = np.abs(ex[face_] - was).max(1) < 0.12
    was = np.median(ex[face_][near_], 0)
    s_ = (np.abs(ex - was).max(1) < 0.045).astype(np.float32)
    tree_ = cKDTree(T[at_])
    s_ = np.concatenate([s_[tree_.query(T[at_][i : i + 100000], k=40, workers=4)[1]].mean(1) for i in range(0, len(at_), 100000)])
    s_ = np.clip((s_ - 0.35) / 0.3, 0, 1)
    colour[at_] = np.clip(tone[at_] * s_[:, None] + ex * (1 - s_[:, None]), 0, 1)
    head_ = PART[at_] == parts.index("head")
    for mine_, allowed in ((head_, (HAIR, RUBBER)), (~head_, (CLOTH, RUBBER))):
        ids = [i for i in range(len(R)) if kinds[i] in allowed]
        best = np.array(ids)[np.argmin(((chroma(ex[mine_])[:, None, :] - R[ids][None]) ** 2).sum(-1), 1)]
        # (the whites of her shorts, shoes and eyes are not hair)
        white_ = (ex[mine_].min(1) > 0.75)
        kind[at_[mine_]] = np.where(s_[mine_] > 0.5, SKIN, np.where(white_, CLOTH, np.array(kinds)[best]))
    clean[at_] = s_ < 0.95
    AO[clean] = np.maximum(AO[clean], 0.9)
    print("own paint: skin was", (was * 255).astype(int).tolist(), "skin texels", int((s_ > 0.5).sum()), "of", len(at_))

# the made hands: the arm's own skin, with the made hand's knuckles and nails
if HAND.max() > 0:
    for part in ("armL", "armR"):
        hp = "hand" + part[-1]
        hands = (PART == parts.index(hp)) | ((PART == parts.index(part)) & (HAND > 0))
        if not hands.any():
            continue
        skin_colour = np.array(who["skin"]) / 255
        strength = np.clip(HAND[hands], 0, 1)[:, None]
        tint = 1 + (TINT[hands] - 1) * 0.85
        colour[hands] = colour[hands] * (1 - strength) + np.clip(skin_colour * tint, 0, 1) * strength
        kind[hands] = SKIN
    # (and the arm eases into it)
    hand_pts = T[HAND > 0.9]
    if len(hand_pts):
        dist, _ = cKDTree(hand_pts).query(T, workers=4)
        ease = np.clip(1 - dist / 0.05, 0, 1) * (kind == SKIN) * (HAND < 0.9)
        nbr = cKDTree(T[HAND > 0.9]).query(T[ease > 0], k=40)[1]
        colour[ease > 0] = colour[ease > 0] * (1 - ease[ease > 0, None]) + np.median(colour[HAND > 0.9][nbr], 1) * ease[ease > 0, None]


# ---- metal and trim -----------------------------------------------------------------------------------------------
metal = np.zeros(len(T), bool)
if who.get("cord") and "whistle" in new.files:
    from whistle import zone

    tone_ = lerp(tf, tb, new["whistle"], F)
    metal = tone_ > 0.75
    cord_ = (tone_ > 0.57) & ~metal
    slot = (tone_ > 0.25) & (tone_ <= 0.57)
    made = tone_ > 0.25
    # the whole trunk's cloth in even colours, told from the old picture read exactly (whole collars, clean trims); where the old cord and
    # whistle were, from what is round them
    before = colour.copy(), kind.copy(), AO.copy()
    stache = [i for i, n in enumerate(old["names"]) if str(n).lower().startswith("stache")]
    moves = lerp(tf, tb, W[:, stache].sum(1), F) if stache else np.zeros(len(T))
    # (the shirt goes on into the sleeves and the shorts into the legs' bones: all of one cloth is painted as one, or a patch of another
    # tone shows at each seam between bones; on an arm up to the cuff, on a leg what the old picture shows as cloth)
    ids_ = [k for k in range(len(R)) if kinds[k] not in (HAIR, RUBBER)]
    arm_ = np.isin(PART, [parts.index("armL"), parts.index("armR")]) & (np.abs(T[:, 0]) < who["cuff"]) & (HAND < 0.5)
    leg_ = np.isin(PART, [parts.index("legL"), parts.index("legR")]) & (T[:, 1] > who["hem"])
    limb = np.nonzero((arm_ | leg_) & ~made)[0]
    was_ = np.array(ids_)[np.argmin(((chroma(exact(T[limb], TN[limb]))[:, None, :] - R[ids_][None]) ** 2).sum(-1), 1)]
    limb = limb[(np.array(kinds)[was_] == CLOTH) & (before[1][limb] != HAIR)]
    trunk = np.union1d(np.nonzero((PART == parts.index("torso")) & ~made)[0], limb)
    # (under the collar some of the chest hangs from the neck's bone: what the old cord lay on there is shirt too)
    from whistle import cord_path

    from whistle import along

    under = np.minimum(*[along(T[:, :2], leg) for leg in cord_path(who["cord"])[0]]) < 0.035  # (the crevice under the collar is set far back)
    under &= (T[:, 1] < max(leg[0, 1] for leg in cord_path(who["cord"])[0]) + 0.006) & (T[:, 2] > 0.005) & (moves < 0.05) & ~made
    under = np.nonzero(under & ((before[1] != SKIN) | (before[0] @ np.array([0.3, 0.55, 0.15]) < 0.34)))[0]
    trunk = np.union1d(trunk, under)
    ex = exact(T[trunk], TN[trunk])
    gap = ((chroma(ex)[:, None, :] - R[None]) ** 2).sum(-1)
    # (a polo and its trims: there is no hair and no rubber on the trunk, so a shaded pixel is never read as one)
    gap[:, np.isin(kinds, (HAIR, RUBBER))] = 1e3
    share = np.exp(-(gap - gap.min(1)[:, None]) / 0.004)
    share /= share.sum(1)[:, None]
    # (only the cord's and whistle's own pixels, dark or grey, and the fringe round them: a placket or a collar beside them stays as drawn)
    hi, lo = ex.max(1), ex.min(1)
    red = (ex[:, 0] > 0.35) & (ex[:, 0] > ex[:, 1] * 2.2)
    theirs = (((ex @ luma < 0.22) & ~red) | ((hi - lo < 0.09) & (hi > 0.25) & (hi < 0.8))) & (zone(T[trunk], who["cord"], 0.022) | zone(T[trunk] - [0, 0.04, 0], who["cord"], 0.018))
    old_ = np.zeros(len(trunk), bool)
    if theirs.any():
        old_ = (cKDTree(T[trunk][theirs]).query(T[trunk], workers=4)[0] < 0.0055) & zone(T[trunk] - [0, 0.04, 0], who["cord"], 0.03)
        old_ |= theirs
    keep = np.nonzero(~old_)[0]
    from whistle import cord_path

    cord_top = max(leg[0, 1] for leg in cord_path(who["cord"])[0])
    at_ = np.nonzero(old_)[0]
    tree_ = cKDTree(T[trunk][keep])
    for i in range(0, len(at_), 20000):
        d_, near_ = tree_.query(T[trunk][at_[i : i + 20000]], k=120, workers=4)
        w_ = 1 / (d_ + 0.004) ** 4
        got = (share[keep][near_] * w_[..., None]).sum(1) / w_.sum(1)[:, None]
        # (one cloth, never a mix of two; and no skin or hair below the collar)
        below = T[trunk][at_[i : i + 20000], 1] < cord_top - 0.004
        for k in range(len(R)):
            if kinds[k] == SKIN:
                got[below, k] = 0
        AO[trunk[at_[i : i + 20000]]] = (AO[trunk][keep][near_] * w_).sum(1) / w_.sum(1)
        share[at_[i : i + 20000]] = np.eye(len(R))[got.argmax(1)]
    best = share.argmax(1)
    flat = np.zeros((len(R), 3))
    for k in range(len(R)):
        mine = (best == k) & ~old_ & (share[:, k] > 0.9)
        flat[k] = np.median(colour[trunk][mine], 0) if mine.sum() > 300 else np.array(refs[k])
        if kinds[k] == SKIN:
            flat[k] = np.array(who["skin"]) / 255
    # (a second shade of a cloth that only caught shadow and the cord, far darker than it was drawn, is that cloth again)
    R_ = np.array(refs)
    for k in range(len(R)):
        if kinds[k] == CLOTH and flat[k] @ luma < 0.6 * (R_[k] @ luma):
            others = [j for j in range(len(R)) if j != k and kinds[j] == CLOTH]
            j = min(others, key=lambda j: ((R[j] - R[k]) ** 2).sum())
            share[:, j] += share[:, k]
            share[:, k] = 0
    # (no skin below the collar's top; and each texel as its neighbours are, so a placket's edge runs clean and no fleck is left)
    low_ = T[trunk, 1] < cord_top - 0.045
    share[np.ix_(low_, np.array(kinds) == SKIN)] = 0
    tree_ = cKDTree(T[trunk])
    share = np.concatenate([share[tree_.query(T[trunk][i : i + 100000], k=60, workers=4)[1]].mean(1) for i in range(0, len(trunk), 100000)])
    share /= share.sum(1)[:, None] + 1e-9
    # (sharpened, so the line between two cloths is a clean one)
    share = share**6
    share /= share.sum(1)[:, None]
    colour[trunk] = share @ flat
    kind[trunk] = np.array(kinds)[best]
    # where the old picture's collar and placket were too broken by the cord to be read, their outline as it was drawn (in cord_path's
    # 600 pixel picture of the chest): inside it the trim, a finger round it the shirt
    trim = who["cord"].get("trim")
    if trim:
        px = np.clip(((T[trunk, 0] / 0.5 + 0.5) * 2400).astype(int), 0, 2399)
        py = np.clip(((0.5 - (T[trunk, 1] - who["cord"]["ty"]) / 0.5) * 2400).astype(int), 0, 2399)
        inside = np.zeros((2400, 2400), np.uint8)
        for poly in trim["polys"]:
            cv2.fillPoly(inside, [np.array(poly) * 4], 1)
        for x, y, r in trim.get("dots", []):
            cv2.circle(inside, (x * 4, y * 4), r * 4, 1, -1)
        round_ = cv2.dilate(inside, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (trim.get("wide", 22) * 8 + 1,) * 2))
        cloth_ = np.nonzero(np.array(kinds) == CLOTH)[0]
        pick_ = lambda rgb: flat[cloth_[np.argmin(((R_[cloth_] * 255 - rgb) ** 2).sum(1))]]
        here = (round_[py, px] > 0) & (T[trunk, 2] > 0.035) & (kind[trunk] == CLOTH)
        within = inside[py, px] > 0
        colour[trunk[here & within]] = pick_(trim["colour"])
        ring = ~within & (kind[trunk] == CLOTH) & (old_ | (here & trim.get("all", False)))
        if trim.get("neck"):  # (a torn collar: the whole outline the trim, whatever was painted on its points, and the neck's V skin)
            neck = np.zeros_like(inside)
            cv2.fillPoly(neck, [np.array(trim["neck"]) * 4], 1)
            full = within & ((neck[py, px] == 0) | (kind[trunk] == CLOTH)) & (T[trunk, 2] > 0.035)
            colour[trunk[full]] = pick_(trim["colour"])
            kind[trunk[full]] = CLOTH
            # (its edge softened by a hair, or the atlas's texels show as teeth along it)
            soft_ = gaussian_filter(inside.astype(np.float32), 7)[py, px]
            rim_ = np.nonzero((soft_ > 0.02) & (soft_ < 0.98) & (T[trunk, 2] > 0.035) & (kind[trunk] == CLOTH))[0]
            colour[trunk[rim_]] = pick_(trim["shirt"]) * (1 - soft_[rim_, None]) + pick_(trim["colour"]) * soft_[rim_, None]
        for poly in trim.get("clear", []):  # (a placket whose smudges are wider than the ring: all of it the shirt, but the dots)
            wipe = np.zeros_like(inside)
            cv2.fillPoly(wipe, [np.array(poly) * 4], 1)
            ring |= ~within & (kind[trunk] == CLOTH) & (T[trunk, 2] > 0.035) & (wipe[py, px] > 0)
        colour[trunk[ring]] = pick_(trim["shirt"])
    clean_cloth = np.zeros(len(T), bool)
    clean_cloth[trunk] = True
    brushed = 0.94 + np.sin(T[:, 1] * 1900) * 0.035 + np.sin(T[:, 1] * 4300 + 1.7) * 0.025
    colour[metal] = np.array(who["whistle"]) / 255 * brushed[metal][:, None]
    colour[slot] = (0.07, 0.07, 0.08)
    colour[cord_] = (0.055, 0.055, 0.065)
    kind[made] = RUBBER
    # ONLY the shirt, its sleeves and collar, the shorts above their hem and the old cord's own pixels keep what was just done: never the
    # head (a moustache's bones count as the torso's), the neck's skin, arms past the cuff, hands or legs, which are put back
    may = np.zeros(len(T), bool)
    cloth_was = before[1] == CLOTH
    may[trunk] = cloth_was[trunk]
    may[trunk[old_]] = True
    if trim and trim.get("neck"):
        may[trunk[full]] = True
    # (round the old cord everything that is not skin was healed: its shaded pixels read as hair)
    may[trunk[zone(T[trunk], who["cord"], 0.035) & (before[1][trunk] != SKIN) & (T[trunk, 2] > 0.02)]] = True
    top = cord_top + 0.05
    may &= (moves < 0.05) & (T[:, 1] < top) & (PART != parts.index("head")) & (HAND < 0.5)
    may[limb] = cloth_was[limb]
    may[under] = True
    back = ~may & ~made
    colour[back], kind[back], AO[back] = before[0][back], before[1][back], before[2][back]
    clean_cloth &= ~back
    AO[metal] = np.maximum(AO[metal], 0.85)
if who.get("brim"):
    # a cap's peak in one colour, top and bottom, with its edge in the trim's
    cap, edge = [np.array(c) / 255 for c in who["brim"]]
    head = (PART == parts.index("head"))
    brow = old["face"][:, 1].max()
    axis = np.median(T[head][:, [0, 2]], 0)
    peak = head & (T[:, 1] > brow - 0.03) & (T[:, 2] > old["face"][:, 2].max() - 0.03) & (np.abs(base - cap).max(1) < 0.45) & (base[:, 2] < 0.45) & (base[:, 1] > 0.3)
    colour[peak] = cap
    kind[peak] = CLOTH
    if peak.any():
        ang = np.round(np.arctan2(T[peak, 0] - axis[0], T[peak, 2] - axis[1]) * 12).astype(int)
        r = np.hypot(T[peak, 0] - axis[0], T[peak, 2] - axis[1])
        far = {a: r[ang == a].max() for a in np.unique(ang)}
        rim = r > np.array([far[a] for a in ang]) - 0.014
        at_ = np.nonzero(peak)[0][rim]
        colour[at_] = edge


# ---- the pictures ---------------------------------------------------------------------------------------------------
def atlas(values, fill=0.0):
    a = np.full((S, S) + values.shape[1:], fill, np.float32)
    a[mask] = values
    idx = distance_transform_edt(~mask, return_distances=False, return_indices=True)
    return a[idx[0], idx[1]]


def noise(Q, scale, seed=0):
    """Smooth value noise at 3D points."""
    q = Q * scale + seed * 17.13
    i = np.floor(q).astype(np.int64)
    f = q - i
    f = f * f * (3 - 2 * f)

    def rnd(o):
        k = (i[:, 0] + o[0]) * 73856093 ^ (i[:, 1] + o[1]) * 19349663 ^ (i[:, 2] + o[2]) * 83492791
        return ((k % 10007) / 10007.0).astype(np.float32)

    v = 0
    for o in [(x, y, z) for x in (0, 1) for y in (0, 1) for z in (0, 1)]:
        v = v + rnd(o) * np.prod(np.where(np.array(o), f, 1 - f), axis=1)
    return v


# the colour: a touch of variation by hand, and the creases a little darker
var = (noise(T, 26) - 0.5) * 0.5 + (noise(T, 90, 3) - 0.5) * 0.5
amount = np.select([kind == SKIN, kind == CLOTH, kind == HAIR], [0.0, 0.06, 0.16], 0.02)
colour = colour * (1 + var * amount * ~clean)[:, None]
warm = np.clip((noise(T, 14, 7) - 0.45) * 2, 0, 1) * (kind == SKIN)
colour = colour * (1 + warm[:, None] * np.array([0.0, -0.012, -0.02]))
occl = np.clip(AO, 0, 1)
crease = (1 - occl)[:, None] * np.where((kind == SKIN)[:, None], np.array([0.08, 0.16, 0.2]), np.array([0.24, 0.26, 0.24]))
colour = np.clip(colour * (1 - crease), 0, 1)
# A coach's head, hands, legs and everything else that is not the healed shirt is painted exactly as the approved model has it (KEPT, a
# commit): read off that model point for point, so another layout of the atlas cannot move an edge there.
KEPT = "980b36b"
if who.get("cord") or who.get("keep"):  # (`keep`: somebody whose paint was right and only the mesh is new: all of it, from the committed model)
    import subprocess

    from glb import GLB

    of = lambda commit: subprocess.run(["git", "-C", HERE, "show", f"{commit}:dist/assets/{who['file']}"], capture_output=True)
    g_ = of(KEPT) if who.get("cord") and of(KEPT).returncode == 0 else of("HEAD")  # (a clone without that commit: the model as it is, those parts are the same)
    g_ = GLB(g_.stdout)
    at_ = g_.body()["attributes"]
    kP, kUV = g_.array(at_["POSITION"]), g_.array(at_["TEXCOORD_0"])
    kF = g_.array(g_.body()["indices"]).reshape(-1, 3).astype(int)
    t_ = g_.json["textures"][g_.json["materials"][g_.body()["material"]]["pbrMetallicRoughness"]["baseColorTexture"]["index"]]
    pic = np.asarray(g_.image(t_["extensions"]["EXT_texture_webp"]["source"]), np.float32) / 255
    kN = np.cross(kP[kF[:, 1]] - kP[kF[:, 0]], kP[kF[:, 2]] - kP[kF[:, 0]])
    kN /= np.linalg.norm(kN, axis=1)[:, None] + 1e-12
    kd_kept = cKDTree(kP[kF].mean(1))
    at_ = np.nonzero(back)[0] if who.get("cord") else np.arange(len(T))
    for i in range(0, len(at_), 100000):
        q = T[at_[i : i + 100000]]
        near = kd_kept.query(q, k=24, workers=4)[1]
        best, bary_, face_ = np.full(len(q), np.inf), np.zeros((len(q), 3)), np.zeros(len(q), int)
        for k in range(near.shape[1]):
            B, d = closest(q, kP[kF[near[:, k]]])
            # (never the other side of a thin peak or a collar)
            d = d + 0.0001 * (np.einsum("ij,ij->i", kN[near[:, k]], TN[at_[i : i + 100000]]) < 0)
            m = d < best
            best[m], bary_[m], face_[m] = d[m], B[m], near[m, k]
        uv_ = (bary_[:, :, None] * kUV[kF[face_]]).sum(1)
        h_, w_ = pic.shape[:2]
        x_, y_ = np.clip(uv_[:, 0] * w_ - 0.5, 0, w_ - 1.001), np.clip(uv_[:, 1] * h_ - 0.5, 0, h_ - 1.001)
        ix, iy = x_.astype(int), y_.astype(int)
        fx, fy = (x_ - ix)[:, None], (y_ - iy)[:, None]
        colour[at_[i : i + 100000]] = (pic[iy, ix] * (1 - fx) + pic[iy, ix + 1] * fx) * (1 - fy) + (pic[iy + 1, ix] * (1 - fx) + pic[iy + 1, ix + 1] * fx) * fy
col = atlas(colour)

# the height, for the normal map: weave, pores, strands, and what the concept painted (seams, folds, locks of hair)
period = 0.011 if S <= 1024 else 0.008
weave = (np.sin(T[:, 0] * 2 * np.pi / period) * np.sin(T[:, 1] * 2 * np.pi / period) + np.sin(T[:, 2] * 2 * np.pi / period) * np.sin(T[:, 1] * 2 * np.pi / period))
height_cloth = weave * 0.16 + (noise(T, 35, 1) - 0.5) * 1.6
height_skin = 0.0 * T[:, 0]
height_hair = (noise(T * np.array([1, 0.18, 1]), 150, 4) - 0.5) * 3.0
height_cloth[metal] = 0
height = np.select([kind == CLOTH, kind == SKIN, kind == HAIR], [height_cloth, height_skin, height_hair], 0.0) * np.where(clean, 0.15, 1.0)
lum = atlas(colour @ np.array([0.3, 0.55, 0.15]))
detail = (lum - gaussian_filter(lum, 2.5 * S / 1024)) * np.where(atlas(kind.astype(float)) == SKIN, 0.0, 9.0) * (1 - atlas(clean.astype(float))) * (1 - atlas((clean_cloth if "clean_cloth" in globals() else np.zeros(len(T), bool)).astype(float)))
H = atlas(height) * 0.9 + np.clip(detail, -1.2, 1.2)
H = gaussian_filter(H, 0.7)
gy, gx = np.gradient(H)
gx, gy = np.clip(gx, -1.5, 1.5), np.clip(gy, -1.5, 1.5)
inner = binary_erosion(mask, iterations=2)
nx, ny = -gx * 0.55 * inner, gy * 0.55 * inner
nz = np.ones_like(nx)
nrm = np.stack([nx, ny, nz], -1)
nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)

lumt = colour @ np.array([0.3, 0.55, 0.15])
rough = np.select([kind == SKIN, kind == CLOTH, kind == RUBBER, kind == HAIR], [0.68, 0.86, 0.32, 0.5], 0.6)
rough = np.clip(rough + (noise(T, 45, 5) - 0.5) * 0.12, 0.05, 1)
rough[cord_ if "cord_" in globals() else []] = 0.5
rough[metal] = 0.18  # (scene/skin.mjs: a rubber this glossy is metal; brushed, not a mirror)
code = np.select([kind == SKIN, kind == CLOTH, kind == RUBBER, kind == HAIR], [1.0, 0.66, 0.33, 0.0], 0.66)
orm = np.stack([atlas(0.25 + 0.75 * occl), atlas(rough), atlas(code)], -1)


def webp(a, size, quality, lossless=False):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))
    if size != a.shape[0]:
        im = im.resize((size, size), Image.LANCZOS)
    b = io.BytesIO()
    im.save(b, "WEBP", quality=quality, method=6)
    im.save(f"{work}/{name}/{['color','normal','orm'][webp.n]}.png")
    webp.n += 1
    return b.getvalue()


webp.n = 0
images = {
    "color": webp(col, S, 90),
    "normal": webp(nrm * 0.5 + 0.5, 1024, 90),
    "orm": webp(orm, 512, 88),
}

# ---- the mesh, its vertices split where the atlas cuts it ------------------------------------------------------------
corner = F.reshape(-1)
cuv = UV.reshape(-1, 2)
keys = np.concatenate([corner[:, None], np.round(cuv * 8192).astype(np.int64)], 1)
uq, first, inv = np.unique(keys, axis=0, return_index=True, return_inverse=True)
vert = corner[first]
order = np.argsort(-W[vert], axis=1)[:, :4]
wts = np.take_along_axis(W[vert], order, 1)
wts[wts < 0.01] = 0
wts /= wts.sum(1)[:, None]
order[wts == 0] = 0
g = GLB(f"{work}/{name}/original.glb")
lids = g.face_colour()
if lids is not None:
    # the lids in the colour of the new skin round the eyes (they were the old texture's orange)
    near = (kind == SKIN) & (near_parts > 0.028) & (near_parts < 0.06) & (T[:, 2] > centre[2])
    skin = np.median(colour[near], 0) ** 2.2
    old_skin = (lids[:, 0] > 0.3) & (lids[:, 1] > 0.1) & (lids[:, 1] < lids[:, 0] * 0.75) & (lids[:, 2] < lids[:, 1] * 0.6)
    lids[old_skin, :3] = skin
g.write(out, face_colour=lids, mesh={"POSITION": P[vert], "NORMAL": N[vert], "TEXCOORD_0": cuv[first], "JOINTS_0": order, "WEIGHTS_0": wts, "indices": inv.ravel()}, images=images)
print(name, "->", out, "tris", len(F), "verts", len(vert), "MB %.2f" % (os.path.getsize(out) / 1e6), {k: len(v) // 1024 for k, v in images.items()})
