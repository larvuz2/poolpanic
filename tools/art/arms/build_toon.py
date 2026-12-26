# The coaches' arms into GLBs: toon_mesh.py's arrays skinned on the bones coach-cam.mjs poses, the arm's UVs unwrapped (back
# and palm, the sleeve's strip below), one mesh a coach, dist/assets/arms/arm-<coach>.glb, and the triangles for paint_toon.py.
#
#   tools/blender/run.sh tools/art/arms/build_toon.py -- WORK_DIR dist/assets/arms
import bpy, bmesh, os, sys
import numpy as np
from mathutils import Vector

WORK, OUT = sys.argv[sys.argv.index("--") + 1 :][:2]
FINGERS = ["thumb", "index", "middle", "ring", "pinky"]
bl = lambda p: Vector((float(p[0]), float(-p[2]), float(p[1])))  # (Blender is Z up)
gl = lambda v: (v.x, v.z, -v.y)
UVS = None  # the arm's UVs, unwrapped once and the same for every coach


def make(name, P, F, W, names):
    m = bpy.data.meshes.new(name)
    m.from_pydata([bl(p) for p in P], [], [[int(i) for i in f] for f in F])
    m.update()
    o = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(o)
    groups = [o.vertex_groups.new(name=str(n)) for n in names]
    for i, w in enumerate(W):
        top = np.argsort(-w)[:4]
        total = w[top].sum()
        for g in top:
            if w[g] > 0.001:
                groups[g].add([i], float(w[g] / total), "REPLACE")
    for p in m.polygons:
        p.use_smooth = True
    return o


for who in ["waters", "brooks", "rivers", "storm", "fontaine", "marsh"]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    d = np.load(f"{WORK}/{who}-mesh.npz")
    names = [str(n) for n in d["names"]]
    arm_obj = make("arm", d["P"], d["F"], d["W"], names)
    bpy.context.view_layer.objects.active = arm_obj
    mesh = arm_obj.data
    mesh.uv_layers.new(name="UVMap")
    if UVS is None:
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bm.normal_update()
        side = {f.index: f.normal.z for f in bm.faces}
        for _ in range(8):
            side = {f.index: (side[f.index] + sum(side[g.index] for e in f.edges for g in e.link_faces if g != f) / 3) / 2 for f in bm.faces}
        for e in bm.edges:
            if len(e.link_faces) == 2:
                a, b = (side[f.index] > 0 for f in e.link_faces)
                e.seam = a != b
        bm.to_mesh(mesh)
        bm.free()
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.unwrap(method="ANGLE_BASED", margin=0.008)
        bpy.ops.uv.select_all(action="SELECT")
        bpy.ops.uv.pack_islands(margin=0.008, rotate=True)
        bpy.ops.object.mode_set(mode="OBJECT")
        UVS = [(d_.uv[0], 0.26 + d_.uv[1] * 0.74) for d_ in mesh.uv_layers.active.data]
    for slot, uv in zip(mesh.uv_layers.active.data, UVS):
        slot.uv = uv
    sleeve = make("sleeve", d["SP"], d["SF"], d["SW"], names)
    sm = sleeve.data
    layer = sm.uv_layers.new(name="UVMap")
    for poly in sm.polygons:
        for li in poly.loop_indices:
            layer.data[li].uv = tuple(float(x) for x in d["Suv"][sm.loops[li].vertex_index])
    bpy.ops.object.select_all(action="DESELECT")
    sleeve.select_set(True)
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.join()
    arm_obj.data.materials.clear()
    arm_obj.data.materials.append(bpy.data.materials.new("skin"))
    for p in arm_obj.data.polygons:
        p.material_index = 0

    arm = bpy.data.armatures.new("rig")
    rig = bpy.data.objects.new("rig", arm)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")

    def bone(name, a, b, parent=None):
        e = arm.edit_bones.new(name)
        e.head, e.tail = bl(a), bl(b)
        if parent:
            e.parent = arm.edit_bones[parent]

    J = {k[2:]: d[k] for k in d.files if k.startswith("J_")}
    elbow = J["elbow"]
    bone("upper", elbow * 1.3, elbow)
    bone("forearm", elbow, elbow * 0.5, "upper")
    bone("twist", elbow * 0.5, (0, 0, 0), "forearm")
    bone("hand", (0, 0, 0), J["middle1"], "twist")
    for f in FINGERS:
        parent = "hand"
        for k in (1, 2, 3):
            bone(f"{f}{k}", J[f"{f}{k}"], J[f"{f}{k+1}"], parent)
            parent = f"{f}{k}"
    bpy.ops.object.mode_set(mode="OBJECT")
    arm_obj.parent = rig
    arm_obj.modifiers.new("skin", "ARMATURE").object = rig
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f"arm-{who}.glb"), export_format="GLB", export_yup=True, export_materials="EXPORT", export_normals=True, export_tangents=False, export_skins=True, export_animations=False, export_apply=False)

    md = arm_obj.data
    md.calc_loop_triangles()
    uvl = md.uv_layers.active.data
    tri_p = np.array([[gl(md.vertices[md.loops[l].vertex_index].co) for l in t.loops] for t in md.loop_triangles], np.float32)
    tri_n = np.array([[gl(md.vertices[md.loops[l].vertex_index].normal) for l in t.loops] for t in md.loop_triangles], np.float32)
    tri_uv = np.array([[tuple(uvl[l].uv) for l in t.loops] for t in md.loop_triangles], np.float32)
    np.savez_compressed(os.path.join(WORK, f"{who}.npz"), p=tri_p, n=tri_n, uv=tri_uv, edge=d["edge"], axis=np.zeros(2), **J)
    print(who, "triangles", len(md.loop_triangles), "bytes", os.path.getsize(os.path.join(OUT, f"arm-{who}.glb")))
