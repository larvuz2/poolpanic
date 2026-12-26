#!/usr/bin/env python3
"""Every static thing in one file, on one set of pictures: dist/assets/things/atlas.glb, so a pool draws them all in one draw call
(scene/things.mjs, a BatchedMesh) and the card holds one set of maps for them.

    /usr/bin/python3 tools/art/things/atlas.py

Reads each thing's cut mesh and baked maps (make.py: $ART/work/things/raw/NAME-bare.glb, NAME-maps.npz) and the carried fins.
The atlas is 4 by 5 slots of 512 px (2048 x 2560 colour; normal and roughness at half). Roughness's picture holds the occlusion in
red, the roughness in green and in blue the **tint mask**: 255 where a pool's paint goes, 128 where its frame colour goes, 64 its second cloth colour, 0 where
the colour is the thing's own (a red cross, chlorine's yellow). Under a mask the colour is turned to a grey whose linear mean is
a half, and the colour taken out (its mean) rides on the vertices (`_PAINT`, `_FRAME`), so with no palette a thing looks as painted.
"""
import colorsys
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import glbio  # noqa: E402
import parasol  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
ART = os.environ.get("ART", os.path.abspath(os.path.join(REPO, "..", "..")))
RAW = os.path.join(ART, "work", "things", "raw")
COLS, ROWS, CELL = 4, 5, 512

to_linear = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
to_srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 0) ** (1 / 2.4) - 0.055)


def pick(rgb, rules):
    """The pixels of `rgb` (0..1, sRGB) inside any of the rules [hue from, to (degrees), least saturation, value from, to]."""
    hi, lo = rgb.max(2), rgb.min(2)
    delta = hi - lo
    sat = delta / np.maximum(hi, 1e-6)
    d = np.maximum(delta, 1e-6)
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    hue = np.where(hi == r, ((g - b) / d) % 6, np.where(hi == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    out = np.zeros(hi.shape, bool)
    for h0, h1, smin, v0, v1 in rules:
        out |= (hue >= h0) & (hue <= h1) & (sat >= smin) & (hi >= v0) & (hi <= v1)
    return ndimage.binary_opening(out, iterations=1)


def main():
    table = json.load(open(os.path.join(HERE, "things.json")))
    names = [n for n, e in table.items() if "tint" in e] + ["fin-pair"]
    assert len(names) <= COLS * ROWS, names
    colour = Image.new("RGB", (COLS * CELL, ROWS * CELL), (128, 128, 128))
    normal = Image.new("RGB", (COLS * CELL // 2, ROWS * CELL // 2), (128, 128, 255))
    orm = Image.new("RGB", (COLS * CELL // 2, ROWS * CELL // 2), (255, 180, 0))
    doc = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": []}], "nodes": [], "meshes": [], "accessors": [], "bufferViews": []}
    views = []

    def put(array, kind, component, bounds=False):
        data = np.ascontiguousarray(array)
        doc["bufferViews"].append({"buffer": 0, "byteLength": 0})
        views.append(data.tobytes())
        a = {"bufferView": len(views) - 1, "componentType": component, "count": len(data), "type": kind}
        if bounds:
            a["min"], a["max"] = data.min(0).tolist(), data.max(0).tolist()
        doc["accessors"].append(a)
        return len(doc["accessors"]) - 1

    for slot, name in enumerate(names):
        col, row = slot % COLS, slot // COLS
        paint, frame = np.zeros(3, np.float32), np.zeros(3, np.float32)
        built = table.get(name, {}).get("built")
        if built:
            rgb, mask = getattr(parasol, table[name].get("picture", "picture"))(CELL)
            norm = Image.new("RGB", (CELL, CELL), (128, 128, 255))
            ao_rough = np.dstack([np.full((CELL // 2, CELL // 2), 255, np.uint8), np.full((CELL // 2, CELL // 2), 190, np.uint8)])
        elif name == "fin-pair":
            # (the fins lying in the station: the carried pair, all of it paint, coloured pair by pair in the game)
            src = os.path.join(RAW, "carry-fins-plain.glb")
            mesh, binary = glbio.read(os.path.join(REPO, "dist/assets/props/carry-fins.glb"))
            pictures = [glbio.views_of(mesh, binary)[i["bufferView"]] for i in mesh["images"]]
            mat = mesh["materials"][0]
            source = lambda t: mesh["textures"][t["index"]]["extensions"]["EXT_texture_webp"]["source"]
            rgb = np.asarray(glbio.open_image(pictures[source(mat["pbrMetallicRoughness"]["baseColorTexture"])]).convert("RGB").resize((CELL, CELL)), np.float32) / 255
            norm = glbio.open_image(pictures[source(mat["normalTexture"])]).convert("RGB")
            rough = np.asarray(glbio.open_image(pictures[source(mat["pbrMetallicRoughness"]["metallicRoughnessTexture"])]).convert("RGB").resize((CELL // 2, CELL // 2)))
            ao_rough = np.stack([np.full(rough.shape[:2], 255, np.uint8), rough[:, :, 1]], 2)
            lum = to_linear(rgb) @ np.float32([0.2126, 0.7152, 0.0722])
            rgb = np.repeat(to_srgb(np.clip(lum / max(lum.mean(), 1e-4) * 0.62, 0, 1))[:, :, None], 3, 2)
            mask = np.zeros((CELL, CELL), np.uint8)
            pdoc, pbin = glbio.read(src)
        else:
            maps = np.load(os.path.join(RAW, name + "-maps.npz"))
            rgb = np.asarray(Image.fromarray(maps["color"]).resize((CELL, CELL), Image.LANCZOS), np.float32) / 255
            norm = Image.fromarray(maps["normal"])
            ao_rough = np.asarray(Image.fromarray(maps["orm"][:, :, :3]).resize((CELL // 2, CELL // 2), Image.LANCZOS))[:, :, :2]
            mask = np.zeros((CELL, CELL), np.uint8)
            linear = to_linear(rgb).astype(np.float32)
            for key, value in (("main", 255), ("accent", 128)):
                rules = table[name]["tint"].get(key)
                if not rules:
                    continue
                where = pick(rgb, rules) & (mask == 0)
                if where.sum() < 200:
                    print("  (no", key, "paint found on", name + ")")
                    continue
                mask[where] = value
                lum = linear[where] @ np.float32([0.2126, 0.7152, 0.0722])
                mean = linear[where].mean(0)
                grey = np.clip(lum / max(float(lum.mean()), 1e-4) * 0.5, 0, 1)
                rgb[where] = to_srgb(grey)[:, None]
                (paint if key == "main" else frame)[:] = mean
            pdoc, pbin = glbio.read(os.path.join(RAW, name + "-bare.glb"))
        colour.paste(Image.fromarray((np.clip(rgb, 0, 1) * 255 + 0.5).astype(np.uint8)), (col * CELL, row * CELL))
        half = (CELL // 2, CELL // 2)
        normal.paste(norm.resize(half, Image.LANCZOS), (col * CELL // 2, row * CELL // 2))
        small = np.asarray(Image.fromarray(mask).resize(half, Image.NEAREST))
        orm.paste(Image.fromarray(np.dstack([ao_rough, small])), (col * CELL // 2, row * CELL // 2))
        if built:
            at, nrm, uv, indices = getattr(parasol, built)()
        else:
            prim = pdoc["meshes"][0]["primitives"][0]
            at = glbio.array(pdoc, pbin, prim["attributes"]["POSITION"]).astype(np.float32)
            nrm = glbio.array(pdoc, pbin, prim["attributes"]["NORMAL"]).astype(np.float32)
            uv = glbio.array(pdoc, pbin, prim["attributes"]["TEXCOORD_0"]).astype(np.float32)
            indices = glbio.array(pdoc, pbin, prim["indices"]).astype(np.uint16).reshape(-1)
        for node in [] if built else pdoc["nodes"]:  # (the carried fins keep their turn and quantisation scale on their nodes)
            if name != "fin-pair":
                break
            if "scale" in node:
                at = at * np.float32(node["scale"]) + np.float32(node.get("translation", [0, 0, 0]))
        if name == "fin-pair":  # (laid flat, blades toward the front, a pair 0.55 m long)
            at = (at - (at.min(0) + at.max(0)) / 2)[:, [0, 2, 1]] * np.float32([1, 1, -1]) * (0.55 / np.ptp(at[:, 1]))
            at[:, 1] -= at[:, 1].min()
            nrm = nrm[:, [0, 2, 1]] * np.float32([1, 1, -1])
        # (turned about the up axis, then stretched to the place it takes in the game)
        entry = table.get(name, {})
        a = np.radians(entry.get("spin", 0))
        turn = np.float32([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
        stretch = np.float32(entry.get("stretch", [1, 1, 1]))
        at = (at @ turn.T) * stretch
        nrm = (nrm @ turn.T) / stretch
        nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-6)
        uv = (np.clip(uv, 0, 1) + np.float32([col, row])) / np.float32([COLS, ROWS])
        tri = indices
        assert len(at) < 65536
        if built:
            paint = to_linear(np.float32([0.18, 0.56, 0.56])).astype(np.float32)
        frame = np.clip(frame * np.float32(table.get(name, {}).get("warm", [1, 1, 1])), 0, 1)
        attributes = {
            "POSITION": put(at, "VEC3", 5126, True),
            "NORMAL": put(nrm, "VEC3", 5126),
            "TEXCOORD_0": put(uv, "VEC2", 5126),
            "_PAINT": put(np.tile(paint, (len(at), 1)), "VEC3", 5126),
            "_FRAME": put(np.tile(frame, (len(at), 1)), "VEC3", 5126),
        }
        doc["meshes"].append({"name": name, "primitives": [{"attributes": attributes, "indices": put(tri, "SCALAR", 5123), "material": 0}]})
        doc["nodes"].append({"name": name, "mesh": len(doc["meshes"]) - 1})
        doc["scenes"][0]["nodes"].append(len(doc["nodes"]) - 1)
        print(name, len(tri) // 3, "triangles")
    images, textures = [], []
    for picture, quality in ((colour, 86), (normal, 90), (orm, 90)):
        doc["bufferViews"].append({"buffer": 0, "byteLength": 0})
        views.append(glbio.webp(picture, quality))
        images.append({"bufferView": len(views) - 1, "mimeType": "image/webp"})
        textures.append({"sampler": 0, "extensions": {"EXT_texture_webp": {"source": len(images) - 1}}})
    doc["images"], doc["textures"], doc["samplers"] = images, textures, [{}]
    doc["materials"] = [
        {
            "name": "things",
            "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicRoughnessTexture": {"index": 2}, "metallicFactor": 0},
            "normalTexture": {"index": 1},
            "occlusionTexture": {"index": 2, "strength": 0.6},
        }
    ]
    doc["extensionsUsed"] = doc["extensionsRequired"] = ["EXT_texture_webp"]
    out = os.path.join(REPO, "dist", "assets", "things", "atlas.glb")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    glbio.write(out, doc, glbio.rebuild(doc, b"", views))
    colour.save(os.path.join(RAW, "atlas-colour.png"))
    print(out, os.path.getsize(out) // 1024, "KB")


main()
