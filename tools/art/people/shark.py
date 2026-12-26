# Sharkfin Beach's reef shark as a model (26 December 2026): nano-banana's picture in the coaches' and dog's style, Meshy 7.1's model of it
# (about 9,000 triangles), brought to the game's frame: nose to +z, the waterline at y = 0 (half out of the water), as long as the shark of
# balls it replaces, its dorsal fin drawn up to be read from the overview camera, its blue deeper and painted darker along the back.
#   /usr/bin/python3 tools/art/people/shark.py MESH.glb [OUT.glb]
import io, json, os, struct, sys
import numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation, map_coordinates

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from glb import GLB

NOSE, LENGTH = 1.5, 3.63  # the shark of balls, measured: nose at z +1.50, tail tip at -2.13
WATER = 0.30  # how far the model's middle is raised: the dorsal tip then stands 1.3 m out of the water, as before
FIN = 1.45  # the dorsal fin's height over the back, times this

src = GLB(sys.argv[1])
out = sys.argv[2] if len(sys.argv) > 2 else os.path.abspath(os.path.join(HERE, "../../../dist/assets/models/shark.glb"))
prim = src.json["meshes"][0]["primitives"][0]
P = src.array(prim["attributes"]["POSITION"]).astype(float)
N = src.array(prim["attributes"]["NORMAL"]).astype(float)
UV = src.array(prim["attributes"]["TEXCOORD_0"]).astype(float)
I = src.array(prim["indices"]).reshape(-1).astype(np.int64)

P *= LENGTH / np.ptp(P[:, 2])
P[:, 2] += NOSE - P[:, 2].max()
P[:, 0] -= (P[:, 0].max() + P[:, 0].min()) / 2

# the dorsal fin: what stands over the line of the back, near the middle, is drawn up
back = np.interp(P[:, 2], [-0.7, -0.5, -0.3, 0.1, 0.5], [0.20, 0.30, 0.40, 0.45, 0.43])
near = np.clip((0.22 - np.abs(P[:, 0])) / 0.1, 0, 1) * ((P[:, 2] > -0.75) & (P[:, 2] < 0.4))
over = np.maximum(P[:, 1] - back, 0) * near
grow = 1 + (FIN - 1) * near * (over > 0)
P[:, 1] += over * (FIN - 1)
N[:, 1] /= grow
N /= np.linalg.norm(N, axis=1)[:, None]
P[:, 1] += WATER

mat = src.json["materials"][prim["material"]]


def picture(ref, size):
    t = src.json["textures"][ref["index"]]
    source = t.get("source", t.get("extensions", {}).get("EXT_texture_webp", {}).get("source"))
    return np.asarray(src.image(source).resize((size, size), Image.LANCZOS), np.float32) / 255


SIZE = 1024
col = picture(mat["pbrMetallicRoughness"]["baseColorTexture"], SIZE)
nrm = picture(mat["normalTexture"], SIZE)

# where on the body each pixel of the picture is (the triangles drawn flat in UV space)
where = np.zeros((SIZE, SIZE, 3), np.float32)
done = np.zeros((SIZE, SIZE), bool)
for tri in I.reshape(-1, 3):
    q = UV[tri] * SIZE - 0.5
    lo = np.maximum(np.floor(q.min(0)).astype(int) - 1, 0)
    hi = np.minimum(np.ceil(q.max(0)).astype(int) + 2, SIZE)
    if np.any(hi <= lo):
        continue
    xs, ys = np.meshgrid(np.arange(lo[0], hi[0]), np.arange(lo[1], hi[1]))
    e1, e2 = q[1] - q[0], q[2] - q[0]
    det = e1[0] * e2[1] - e1[1] * e2[0]
    if abs(det) < 1e-9:
        continue
    dx, dy = xs - q[0, 0], ys - q[0, 1]
    b = (dx * e2[1] - dy * e2[0]) / det
    c = (dy * e1[0] - dx * e1[1]) / det
    a = 1 - b - c
    inside = (a > -0.15) & (b > -0.15) & (c > -0.15)
    pos = a[..., None] * P[tri[0]] + b[..., None] * P[tri[1]] + c[..., None] * P[tri[2]]
    where[ys[inside], xs[inside]] = pos[inside]
    done[ys[inside], xs[inside]] = True

# the eyes: Meshy painted the pupils looking dead ahead, so from the side the eyes were blank; painted out and again, bigger, turned
# three quarters outward (the glint up and in front), for both the overview and a coach beside it
for side in (-1, 1):
    centre = np.array([0.27 * side, 0.38 + WATER - 0.30, 0.88])
    rel = where - centre
    # (the white and the old black pupil: grey, while the brows are dark brown and the skin blue)
    ball = done & (np.linalg.norm(rel, axis=-1) < 0.215) & (where[..., 1] > 0.29) & (where[..., 0] * side > 0.14)
    warm = col[..., 0] - col[..., 2]
    ball &= (np.where(col.max(-1) < 0.5, warm < 0.02, warm < 0.07)) & (warm > -0.07) & (where[..., 2] > 0.7)
    ball &= ~binary_dilation((col.max(-1) < 0.5) & (col[..., 0] - col[..., 2] >= 0.02), iterations=3)  # (not the brows' edges)
    col[ball] = [0.94, 0.94, 0.92]
    nrm[ball] = [0.5, 0.5, 1]
    look = np.array([0.4 * side, 0.08, 0.91])
    look /= np.linalg.norm(look)
    along = rel @ look
    off = np.linalg.norm(rel - along[..., None] * look, axis=-1)
    pupil = np.clip((0.082 - off) / 0.008, 0, 1) * (ball & (along > 0.06))
    col = col * (1 - pupil[..., None]) + np.array([0.05, 0.04, 0.05]) * pupil[..., None]
    glint = rel - (along[..., None] * look) - np.array([0, 0.032, 0]) - np.array([-look[2] * side, 0, look[0] * side]) * 0.022
    spot = ball & (along > 0.06) & (np.linalg.norm(glint, axis=-1) < 0.022)
    col[spot] = 1

# the blue of the back: deeper and truer, darker along the spine and the fins' tops, lighter on the flanks, dabbed like paint
r, g, b = col[..., 0], col[..., 1], col[..., 2]
blue = np.clip((b - r - 0.04) / 0.08, 0, 1)[..., None]
rng = np.random.default_rng(5)
grid = rng.random((24, 24, 24)).astype(np.float32)
dab = map_coordinates(grid, ((where + 2.5) * 4.5).reshape(-1, 3).T, order=1, mode="nearest").reshape(SIZE, SIZE)
high = np.clip((where[..., 1] - 0.15) / 0.85, 0, 1)
shade = (1.12 - 0.34 * high + (dab - 0.5) * 0.16)[..., None]
paint = np.clip(col * np.array([0.82, 0.98, 1.14]) * np.where(done[..., None], shade, 1), 0, 1)
col = col * (1 - blue) + paint * blue


def webp(a, q):
    buf = io.BytesIO()
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(buf, "WEBP", quality=q, method=6)
    return buf.getvalue()


views, accessors, chunks, size = [], [], [], 0


def view(data, target=None):
    global size
    v = {"buffer": 0, "byteOffset": size, "byteLength": len(data)}
    if target:
        v["target"] = target
    views.append(v)
    data += b"\0" * (-len(data) % 4)
    chunks.append(data)
    size += len(data)
    return len(views) - 1


def accessor(a, kind, target=34962, bounds=False):
    code = {np.float32: 5126, np.uint16: 5123}[a.dtype.type]
    d = {"bufferView": view(a.tobytes(), target), "componentType": code, "count": len(a), "type": kind}
    if bounds:
        d["min"], d["max"] = a.min(0).tolist(), a.max(0).tolist()
    accessors.append(d)
    return len(accessors) - 1


attributes = {
    "POSITION": accessor(P.astype(np.float32), "VEC3", bounds=True),
    "NORMAL": accessor(N.astype(np.float32), "VEC3"),
    "TEXCOORD_0": accessor(UV.astype(np.float32), "VEC2"),
}
indices = accessor(I.astype(np.uint16), "SCALAR", 34963)
pictures = [view(webp(col, 88)), view(webp(nrm, 86))]
j = {
    "asset": {"version": "2.0"},
    "scene": 0,
    "scenes": [{"nodes": [0]}],
    "nodes": [{"name": "Shark", "mesh": 0}],
    "meshes": [{"primitives": [{"attributes": attributes, "indices": indices, "material": 0}]}],
    "materials": [
        {
            "name": "Shark",
            "normalTexture": {"index": 1},
            "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0, "roughnessFactor": 0.62},
        }
    ],
    "textures": [{"sampler": 0, "extensions": {"EXT_texture_webp": {"source": i}}} for i in (0, 1)],
    "samplers": [{"magFilter": 9729, "minFilter": 9987}],
    "images": [{"bufferView": v, "mimeType": "image/webp"} for v in pictures],
    "accessors": accessors,
    "bufferViews": views,
    "buffers": [{"byteLength": size}],
    "extensionsUsed": ["EXT_texture_webp"],
    "extensionsRequired": ["EXT_texture_webp"],
}
text = json.dumps(j, separators=(",", ":")).encode()
text += b" " * (-len(text) % 4)
body = b"".join(chunks)
with open(out, "wb") as f:
    f.write(struct.pack("<III", 0x46546C67, 2, 28 + len(text) + len(body)))
    f.write(struct.pack("<II", len(text), 0x4E4F534A) + text)
    f.write(struct.pack("<II", len(body), 0x004E4942) + body)
print("shark tris", len(I) // 3, "verts", len(P), "KB %.0f" % (os.path.getsize(out) / 1024), "box", P.min(0).round(2), P.max(0).round(2))
