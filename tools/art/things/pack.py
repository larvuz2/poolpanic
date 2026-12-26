#!/usr/bin/env python3
"""The second half of make.py: the baked pictures (NAME-maps.npz) put into NAME-bare.glb as WebP, in $ART/work/things/raw/NAME-view.glb (to look at: the game loads the atlas, atlas.py).

    /usr/bin/python3 tools/art/things/pack.py NAME [NAME…]
"""
import json
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import glbio  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
ART = os.environ.get("ART", os.path.abspath(os.path.join(REPO, "..", "..")))
RAW = os.path.join(ART, "work", "things", "raw")

table = json.load(open(os.path.join(HERE, "things.json")))
for name in sys.argv[1:]:
    entry = table[name]
    doc, binary = glbio.read(os.path.join(RAW, name + "-bare.glb"))
    views = glbio.views_of(doc, binary)
    maps = np.load(os.path.join(RAW, name + "-maps.npz"))
    images, textures = [], []
    # (painted toys: full metal goes black wherever nothing is there to mirror, so it is held to a sheen)
    orm = maps["orm"].copy()
    orm[:, :, 2] = (orm[:, :, 2] * 0.3).astype(np.uint8)
    maps = {"color": maps["color"], "normal": maps["normal"], "orm": orm}
    for key, quality, size in (("color", 88, entry.get("map", 1024)), ("normal", 92, entry.get("map", 1024) // 2), ("orm", 85, entry.get("map", 1024) // 4)):
        blob = glbio.webp(Image.fromarray(maps[key]).resize((size, size), Image.LANCZOS), quality)
        doc["bufferViews"].append({"buffer": 0, "byteLength": 0})
        views.append(blob)
        images.append({"bufferView": len(views) - 1, "mimeType": "image/webp"})
        textures.append({"sampler": 0, "extensions": {"EXT_texture_webp": {"source": len(images) - 1}}})
    doc["images"], doc["textures"], doc["samplers"] = images, textures, [{}]
    doc["materials"] = [
        {
            "name": "painted",
            "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicRoughnessTexture": {"index": 2}},
            "normalTexture": {"index": 1},
            "occlusionTexture": {"index": 2, "strength": 0.6},
        }
    ]
    for key in ("extensionsUsed", "extensionsRequired"):
        doc[key] = sorted(set(doc.get(key, [])) | {"EXT_texture_webp"})
    out = os.path.join(RAW, name + "-view.glb")
    glbio.write(out, doc, glbio.rebuild(doc, binary, views))
    print(name, os.path.getsize(out) // 1024, "KB")
