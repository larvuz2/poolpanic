# Paints each coach's arms as their character is painted: one matte skin colour (measured off their model, coaches.json), a
# little redder at the fingertips, knuckles and elbow and lighter on top, their polo sleeve with its band, and Coach Storm's
# tattoos (storm-ink.webp, a flat sheet wrapped round his forearms).
#
#   /usr/bin/python3 paint_toon.py WORK_DIR OUT_DIR
#
# Writes OUT_DIR/skin-<coach>.webp (1024) and toon-orm.webp (occlusion, roughness, what it is made of: skin.mjs's blue code),
# which all six share (the same UVs).
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage
from raster import raster

work, out = sys.argv[1:3]
here = os.path.dirname(os.path.abspath(__file__))
S = 1024
coaches = json.load(open(here + "/coaches.json"))
ink = np.asarray(Image.open(here + "/storm-ink.webp").convert("RGB"), np.float32) / 255
rgb = lambda h: np.array([int(h[i : i + 2], 16) for i in (0, 2, 4)], float) / 255
# the sleeve's cloth, its band, the thin stripes on the band
SLEEVE = {
    "waters": ("e5ddd3", "bc3b35", None),
    "brooks": ("262f4c", "262f4c", "e6e8f0"),
    "rivers": ("eec140", "2f7560", None),
    "storm": ("25231f", "abb94a", None),
    "fontaine": ("6a3a88", "94c09a", None),
    "marsh": ("2b4d33", "da6a28", None),
}
FINGERS = ["thumb", "index", "middle", "ring", "pinky"]
ease = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))


def noise(p, scale, seed):
    table = np.random.default_rng(seed).random(4096)
    q = p / scale
    i = np.floor(q).astype(np.int64)
    f = q - i
    f = f * f * (3 - 2 * f)
    total = np.zeros(len(p))
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                h = ((i[:, 0] + dx) * 73856093 ^ (i[:, 1] + dy) * 19349663 ^ (i[:, 2] + dz) * 83492791) & 4095
                total += table[h] * (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
    return total


for who, c in coaches.items():
    d = np.load(f"{work}/{who}.npz")
    tp, tn, tuv = d["p"].astype(float), d["n"].astype(float), d["uv"].astype(float)
    px = np.stack([tuv[..., 0] * S, (1 - tuv[..., 1]) * S], -1)
    tex, _, mask = raster(px, np.zeros(px.shape[:2]), np.concatenate([tp, tn], -1), S, S)
    P, N = tex[mask][:, :3].astype(float), tex[mask][:, 3:6]
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6)
    rows = np.nonzero(mask)[0]
    cloth = rows > S * (1 - 0.248)  # (the strip below: v < 0.248)
    edge, axis = float(d["edge"]), d["axis"]

    skin = np.array(c["skin"])
    warm = skin * np.array([0.97, 0.8, 0.74])
    colour = np.tile(skin, (len(P), 1))

    def toward(tone, amount):
        global colour
        colour = colour + (tone - colour) * np.clip(amount, 0, 1)[:, None]

    blush = np.zeros(len(P))
    for f in FINGERS:
        blush = np.maximum(blush, 0.85 * np.exp(-(((P - d[f + "4"]) ** 2).sum(1) / 0.017**2)))
        blush = np.maximum(blush, 0.45 * np.exp(-(((P - d[f + "1"] - np.array([0, 0.012, 0])) ** 2).sum(1) / 0.012**2)))
    toward(warm, blush)
    toward(warm, 0.45 * ease((P[:, 2] - edge + 0.035) / 0.03))  # toward the elbow
    # a soft painted shade between the fingers, so that each one reads on its own: where another finger is close by, faced
    near = []
    for f in FINGERS:
        best, dist = None, np.full(len(P), 1e9)
        for k in (1, 2, 3):
            a, ab = d[f + str(k)], d[f + str(k + 1)] - d[f + str(k)]
            t = np.clip((P - a) @ ab / (ab @ ab), 0, 1)
            q = a + t[:, None] * ab
            r = np.linalg.norm(P - q, axis=1)
            best = q if best is None else np.where((r < dist)[:, None], q, best)
            dist = np.minimum(dist, r)
        near.append((best, dist))
    own = np.argmin(np.stack([n[1] for n in near], 1), 1)
    crease = np.zeros(len(P))
    for j, (q, r) in enumerate(near):
        toward_it = (q - P) / np.maximum(r, 1e-6)[:, None]
        facing = ease(((N * toward_it).sum(1) - 0.25) / 0.5)
        crease = np.maximum(crease, np.where(own != j, facing * ease((0.024 - r) / 0.012), 0))
    colour = colour * (1 - crease[:, None] * np.array([0.2, 0.32, 0.36]))
    # lighter on top, a paler palm (more so on darker skin)
    colour = colour * (1 + 0.055 * np.clip(N[:, 1], 0, 1) - 0.04 * np.clip(-N[:, 1], 0, 1))[:, None]
    palm = np.clip(-N[:, 1], 0, 1) * ease((0.0 - P[:, 2]) / 0.02)
    toward(np.clip(skin * 1.22 + 0.04, 0, 1) * np.array([1.0, 0.95, 0.93]), palm * np.clip(0.95 - skin.mean(), 0.15, 0.55))
    colour = colour * (1 + (noise(P, 0.022, 1) - 0.5) * 0.06 + (noise(P, 0.006, 2) - 0.5) * 0.025)[:, None]

    if who == "storm":
        z0 = 0.004
        a = np.arctan2(P[:, 0] - axis[0], P[:, 1] - axis[1]) / (2 * np.pi)
        x = ((a + 0.25) % 1.0) * (ink.shape[1] - 1)
        y = (1 - np.clip((P[:, 2] - z0) / (edge - z0), 0, 1)) * (ink.shape[0] - 1)
        t = np.stack([ndimage.map_coordinates(ink[..., k], [y, x], order=1) for k in range(3)], -1)
        paper = ease((t.min(1) - 0.8) / 0.14)
        # the white of the sheet is his skin; ink takes a little of the skin's warmth, as a tattoo does
        inked = t * (0.55 + 0.45 * np.clip(skin * 1.15, 0, 1))
        # a clean edge at the wrist
        cover = (1 - paper) * ease((P[:, 2] - z0 - 0.004) / 0.004)
        toward(inked, cover * 0.96)
        band = np.exp(-(((P[:, 2] - z0 - 0.004) / 0.0022) ** 2))
        toward(rgb("1d3150"), band * 0.9)

    # the sleeve and its band
    main, band, stripe = SLEEVE[who]
    z = P[:, 2] - edge
    on_band = ease((z + 0.006) / 0.002) * (1 - ease((z - 0.0315) / 0.0015))
    sleeve = np.tile(rgb(main), (len(P), 1))
    sleeve += (rgb(band) - sleeve) * on_band[:, None]
    if stripe:
        for at in (0.009, 0.0215):
            line = 1 - ease((np.abs(z - at) - 0.0022) / 0.0008)
            sleeve += (rgb(stripe) - sleeve) * line[:, None]
    # painted: a soft shade in the fold under the band, the cloth's own gentle tone
    seam = np.exp(-(((z - 0.034) / 0.0035) ** 2))
    sleeve *= (1 - 0.2 * seam)[:, None]
    sleeve *= (1 + (noise(P, 0.03, 3) - 0.5) * 0.07 + (noise(P, 0.004, 4) - 0.5) * 0.04)[:, None]
    mouth = (z < -0.0005) & cloth
    sleeve[mouth] *= 0.55
    colour = np.where(cloth[:, None], sleeve, colour)
    # (the sleeve's shadow on the arm just in front of its mouth)
    colour *= np.where(cloth, 1.0, 1 - 0.22 * ease((P[:, 2] - edge + 0.018) / 0.016))[:, None]

    def picture(values, channels):
        img = np.zeros((S, S, channels), np.float32)
        img[mask] = values.reshape(len(P), channels)
        _, (iy, ix) = ndimage.distance_transform_edt(~mask, return_indices=True)
        return (np.clip(img[iy, ix], 0, 1) * 255 + 0.5).astype(np.uint8)

    Image.fromarray(picture(colour, 3)).save(f"{out}/skin-{who}.webp", quality=90, method=6)
    if who == "waters":
        rough = np.where(cloth, 0.85, 0.6)
        code = np.where(cloth, 0.66, 1.0)
        orm = picture(np.stack([np.ones(len(P)), rough, code], -1), 3)
        Image.fromarray(orm).resize((S // 4, S // 4), Image.NEAREST).save(f"{out}/toon-orm.webp", lossless=True)
    print("painted", who)
