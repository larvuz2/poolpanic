#!/usr/bin/env python3
"""Repaint a model of the game on its own UVs (meshy/v7/retexture), and put the new colour, normal and roughness/metal pictures
into it, its mesh untouched: the fit, the origins and the checks keep their numbers.

    /usr/bin/python3 tools/art/things/retexture.py NAME [NAME…] [--work DIR] [--reuse]

NAME is a key of repaint.json (the model and what to paint on it). The raw answers stay in DIR (default $ART/work/things/raw);
--reuse takes what is there instead of paying again. The colour is 1024 px, the normal 512, roughness and metal 256, WebP (a fifth of the card's memory of all at 1024).
"""
import json
import os
import subprocess
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import glbio  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", "..", ".."))


def plain(src, dst):
    """The file as floats with no KHR_texture_transform (what the service reads)."""
    doc, binary = glbio.read(src)
    transforms = {}
    for m in doc.get("materials", []):
        t = m.get("pbrMetallicRoughness", {}).get("baseColorTexture", {}).get("extensions", {}).pop("KHR_texture_transform", None)
        transforms[id(m)] = t or {}
    arrays = {}
    for mesh in doc["meshes"]:
        for p in mesh["primitives"]:
            t = transforms[id(doc["materials"][p["material"]])]
            for name, i in p["attributes"].items():
                a = glbio.array(doc, binary, i).astype(np.float32)
                if name == "TEXCOORD_0":
                    a = a * np.float32(t.get("scale", [1, 1])) + np.float32(t.get("offset", [0, 0]))
                arrays[i] = a
    views = glbio.views_of(doc, binary)
    for i, a in arrays.items():
        acc = doc["accessors"][i]
        acc.update(componentType=5126, byteOffset=0)
        acc.pop("normalized", None)
        if "min" in acc:
            acc["min"], acc["max"] = a.min(0).tolist(), a.max(0).tolist()
        views[acc["bufferView"]] = np.ascontiguousarray(a).tobytes()
        doc["bufferViews"][acc["bufferView"]].pop("byteStride", None)
    for key in ("extensionsUsed", "extensionsRequired"):
        doc[key] = [e for e in doc.get(key, []) if e not in ("KHR_mesh_quantization", "KHR_texture_transform")]
        if not doc[key]:
            del doc[key]
    glbio.write(dst, doc, glbio.rebuild(doc, binary, views))


def paint(target, maps, size=1024, out=None):
    """Put `maps` (files: color, normal, roughness, metallic) into the model at `target`, on the UVs it has."""
    doc, binary = glbio.read(target)
    views = glbio.views_of(doc, binary)
    old = doc["materials"][0]["pbrMetallicRoughness"]["baseColorTexture"]
    ext = old.get("extensions")
    used = {img.get("bufferView") for img in doc.get("images", [])}
    images, textures = [], []

    def add(picture, quality):
        blob = glbio.webp(picture, quality)
        for k in sorted(used):
            if k is not None:
                views[k] = blob
                used.remove(k)
                view = k
                break
        else:
            doc["bufferViews"].append({"buffer": 0, "byteLength": 0})
            views.append(blob)
            view = len(views) - 1
        images.append({"bufferView": view, "mimeType": "image/webp"})
        textures.append({"sampler": 0, "extensions": {"EXT_texture_webp": {"source": len(images) - 1}}})
        ref = {"index": len(textures) - 1}
        if ext:
            ref["extensions"] = ext
        return ref

    colour = Image.open(maps["color"]).convert("RGB").resize((size, size), Image.LANCZOS)
    pbr = {"baseColorTexture": add(colour, 88), "metallicFactor": 0, "roughnessFactor": 0.7}
    material = {"name": doc["materials"][0].get("name", "painted"), "pbrMetallicRoughness": pbr, "doubleSided": True}
    if maps.get("roughness"):
        rough = Image.open(maps["roughness"]).convert("L").resize((size // 4, size // 4), Image.LANCZOS)
        metal = Image.open(maps["metallic"]).convert("L").resize((size // 4, size // 4), Image.LANCZOS) if maps.get("metallic") else Image.new("L", (size // 4, size // 4), 0)
        metal = metal.point(lambda v: v * 0.35)  # (full metal goes black with nothing to mirror: a sheen)
        pbr["metallicRoughnessTexture"] = add(Image.merge("RGB", (Image.new("L", (size // 4, size // 4), 255), rough, metal)), 86)
        pbr["metallicFactor"], pbr["roughnessFactor"] = 1.0, 1.0
    if maps.get("normal"):
        material["normalTexture"] = add(Image.open(maps["normal"]).convert("RGB").resize((size // 2, size // 2), Image.LANCZOS), 92)
    glbio.soften(doc, views)
    doc["materials"] = [material]
    doc["images"], doc["textures"] = images, textures
    doc.setdefault("samplers", [{}])
    for key in ("extensionsUsed", "extensionsRequired"):
        doc[key] = sorted(set(doc.get(key, [])) | {"EXT_texture_webp"})
    glbio.write(out or target, doc, glbio.rebuild(doc, binary, views))


def main():
    argv = sys.argv[1:]
    art = os.environ.get("ART", os.path.join(REPO, "..", ".."))
    work = argv[argv.index("--work") + 1] if "--work" in argv else os.path.join(art, "work", "things", "raw")
    reuse = "--reuse" in argv
    names = [a for i, a in enumerate(argv) if not a.startswith("--") and (i == 0 or argv[i - 1] != "--work")]
    table = json.load(open(os.path.join(HERE, "repaint.json")))
    for name in names:
        entry = table[name]
        target = os.path.join(REPO, entry["file"])
        raw = os.path.join(work, name)
        log = raw + "-retex.txt"
        if not (reuse and os.path.exists(log)):
            # (the source is the model as committed, so a second run repaints the same mesh, not an already painted one)
            source = subprocess.run(["git", "-C", REPO, "show", "eabe58b:" + entry["file"]], check=True, capture_output=True).stdout
            open(raw + "-source.glb", "wb").write(source)
            plain(raw + "-source.glb", raw + "-plain.glb")
            body = {
                "text_style_prompt": table["_style"] + " " + entry["paint"],
                "enable_original_uv": True,
                "enable_pbr": True,
                "texture_resolution": "2k",
            }
            out = subprocess.run(
                ["node", os.path.join(REPO, "tools/art/fal.mjs"), "meshy/v7/retexture", raw + "-retex", json.dumps(body),
                 "--image", raw + "-plain.glb", "--field", "model_url", "--tag", "things"],
                check=True, capture_output=True, text=True,
            ).stdout
            open(log, "w").write(out)
        maps = {}
        for line in open(log).read().split("\n"):
            if line.startswith("saved "):
                path, _, key = line[6:].rpartition(" (")
                key = key.rstrip(")")
                for k in ("base_color", "normal", "roughness", "metallic"):
                    if key == k:
                        maps["color" if k == "base_color" else k] = path
        print(name, sorted(maps))
        if name.startswith("carry-"):
            # (the rack and the coach on his feet: half the size; the Coach Cam's hands: the whole of it)
            paint(target, maps, 1024, target[:-4] + "-hd.glb")
            paint(target, maps, 512)
        else:
            paint(target, maps)
        print(name, os.path.getsize(target) // 1024, "KB")


if __name__ == "__main__":
    main()
