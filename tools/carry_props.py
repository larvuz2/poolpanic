#!/usr/bin/env python3
"""The carried items' models (29 November 2026): a Meshy model made light for the game, turned the way the item it replaces lay.

    python3 tools/carry_props.py RAW.glb OUT.glb --turn RX,RY,RZ [--size 512] [--quality 82]

The creator: "I want the actual assets… not 3D generated [code-built] … generated from Meshy or one of those. Very well optimized.
I don't want heavy assets." Each of the thirteen things a coach carries (fins, the river's tube, the life ring, the flashlight,
the first-aid kit, the chlorine bucket, eye relief, goggles, the dog's treats, the mop, the fish net, the skimmer, the bar's tray)
was drawn by GPT Image 2.5 on fal in the game's chunky toy style on white, then made 3D by Meshy 7.1 (image-to-3D, about 3,000
triangles, a base colour texture, no PBR). This takes Meshy's file (+y up, its front +z) and:
  - turns it (`--turn`, degrees about x, then y, then z: three.js's XYZ order) into the pose of the code-built item it replaces,
    so the game's holds (the life ring ahead in the water, the mop's head on the floor, the net and the skimmer reaching forward,
    the flashlight's beam ahead) work as they did: the turn is a new root node, the mesh is not touched;
  - makes its texture `--size` pixels at most, a JPEG (glb_shrink.py: Meshy's are 2,048);
and writes OUT. Then `npx gltfpack@1.3.0 -i OUT -o OUT` quantizes the mesh (KHR_mesh_quantization, which three.js reads by
itself; no meshopt compression, as tools/venues/common/pack.sh) — tools/carry_props.sh does both for all thirteen. The game
fits each model to the box of the item it replaces (scene.mjs `carryObject`, prop-models.mjs `fit.center`), so the size and
place in the hands come from there, not from the file."""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glb_shrink import read_glb, write_glb, shrink  # noqa: E402  (shrink: path to path)


def quat_xyz(rx, ry, rz):
    """three.js Euler XYZ (degrees) as a glTF quaternion [x, y, z, w]."""
    a, b, c = (math.radians(v) / 2 for v in (rx, ry, rz))
    ca, sa, cb, sb, cc, sc = math.cos(a), math.sin(a), math.cos(b), math.sin(b), math.cos(c), math.sin(c)
    return [
        sa * cb * cc + ca * sb * sc,
        ca * sb * cc - sa * cb * sc,
        ca * cb * sc + sa * sb * cc,
        ca * cb * cc - sa * sb * sc,
    ]


def main():
    argv = sys.argv[1:]
    args = [a for i, a in enumerate(argv) if not a.startswith("--") and (i == 0 or not argv[i - 1].startswith("--"))]
    if len(args) != 2:
        raise SystemExit(__doc__)
    opts = {argv[i]: argv[i + 1] for i in range(len(argv) - 1) if argv[i].startswith("--")}
    turn = [float(v) for v in opts.get("--turn", "0,0,0").split(",")]
    size = int(opts.get("--size", 512))
    quality = int(opts.get("--quality", 82))
    src, dst = args[0], args[1]
    doc, binary = read_glb(src)
    name = os.path.splitext(os.path.basename(dst))[0]
    scene = doc["scenes"][doc.get("scene", 0)]
    doc["nodes"].append({"name": name, "rotation": quat_xyz(*turn), "children": list(scene["nodes"])})
    scene["nodes"] = [len(doc["nodes"]) - 1]
    write_glb(dst, doc, binary)
    shrink(dst, dst, size, quality)
    doc, _ = read_glb(dst)
    tris = sum(doc["accessors"][p["indices"]]["count"] // 3 for m in doc["meshes"] for p in m["primitives"] if "indices" in p)
    print(f"{name}: {tris} triangles, turned {turn}, {os.path.getsize(dst) // 1024} KB before quantizing")


if __name__ == "__main__":
    main()
