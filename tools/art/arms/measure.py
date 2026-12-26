# Each coach's own arm, measured off their model: how thick it is from the shoulder to the wrist, where the sleeve ends, and
# the colours of their skin, sleeve and its band. Writes coaches.json, which build_toon.py and paint_toon.py read.
#
#   tools/blender/run.sh tools/art/arms/measure.py -- dist/assets tools/art/arms/coaches.json
import bpy, json, sys
import numpy as np

ASSETS, OUT = sys.argv[sys.argv.index("--") + 1 :][:2]
FILES = {"waters": "coach-panic", "brooks": "coach-brooks", "rivers": "coach-rivers", "storm": "coach-storm", "fontaine": "coach-fontaine", "marsh": "coach-marsh"}
out = {}
for who, file in FILES.items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=f"{ASSETS}/{file}.glb")
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    mesh = next(o for o in bpy.data.objects if o.type == "MESH" and o.name.startswith("char"))
    bone = {b.name: np.array(rig.matrix_world @ b.head_local) for b in rig.data.bones}
    me = mesh.data
    mw = np.array(mesh.matrix_world)
    V = np.array([v.co for v in me.vertices]) @ mw[:3, :3].T + mw[:3, 3]
    names = [g.name for g in mesh.vertex_groups]
    W = np.zeros(len(V))
    for v in me.vertices:
        W[v.index] = sum(g.weight for g in v.groups if names[g.group] in ("LeftArm", "LeftForeArm", "LeftHand"))
    # the base colour at each vertex
    img = None
    for m in me.materials:
        if m.name != "CoachFace":
            for n in m.node_tree.nodes:
                if n.type == "TEX_IMAGE" and n.image.name.startswith("color"):
                    img = n.image
    img = img or next(i for i in bpy.data.images if i.size[0] >= 1024)
    w, h = img.size
    px = np.array(img.pixels[:], np.float32).reshape(h, w, 4)[..., :3]
    uv = me.uv_layers.active.data
    col = np.zeros((len(V), 3))
    for loop in me.loops:
        u, t = uv[loop.index].uv
        col[loop.vertex_index] = px[int(t % 1 * (h - 1)), int(u % 1 * (w - 1))]
    S, E, H = bone["LeftArm"], bone["LeftForeArm"], bone["LeftHand"]
    arm = W > 0.6
    segs = []
    for a, b in ((S, E), (E, H)):
        L = np.linalg.norm(b - a)
        d = (b - a) / L
        t = (V - a) @ d / L
        r = np.linalg.norm(V - a - np.outer(t * L, d), axis=1)
        segs.append((t, r, L))
    # along the whole arm, 0 the shoulder, 1 the elbow, 2 the wrist
    prof = []
    for k in range(40):
        s = (k + 0.5) / 20
        t, r, L = segs[0 if s < 1 else 1]
        sel = arm & (np.abs(t - (s % 1)) < 0.04) & (r < 0.14)
        if sel.sum() < 4:
            prof.append(None)
            continue
        c = col[sel]
        prof.append({"s": round(s, 3), "r": float(np.percentile(r[sel], 60)), "col": [float(x) for x in np.median(c, 0)], "n": int(sel.sum())})
    hand = (np.array([sum(g.weight for g in v.groups if names[g.group] == "LeftHand") for v in me.vertices]) > 0.6)
    hl = float(np.percentile(np.linalg.norm(V[hand] - H, axis=1), 97))
    skin = col[arm & (segs[1][0] > 0.5) & (segs[1][0] < 1.0)]
    out[who] = {"upper": float(segs[0][2]), "fore": float(segs[1][2]), "hand": hl, "height": float(V[:, 2].max()), "skin": [float(x) for x in np.median(skin, 0)],
                "hand_col": [float(x) for x in np.median(col[hand], 0)], "profile": prof}
    print(who, {k: out[who][k] for k in ("upper", "fore", "hand", "height", "skin")})
json.dump(out, open(OUT, "w"), indent=1)
