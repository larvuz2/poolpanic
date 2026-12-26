# mend_shards.py's middle step, in Blender: a mesh come apart into shards (cut down with every island's edge loose, so that a clip opened slits all over
# it) made one closed skin again, by a voxel remesh, and brought back to its triangle budget.
#   tools/blender/run.sh tools/art/people/shards_mesh.py -- in.npz out.npz VOXEL TRIS
import sys
import numpy as np
import bpy, bmesh

src, dst, voxel, tris = sys.argv[sys.argv.index("--") + 1 :]
voxel, tris = float(voxel), int(tris)
d = np.load(src)
P, F = d["P"], d["F"]
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
mesh = bpy.data.meshes.new("shards")
mesh.from_pydata([tuple(p) for p in P], [], [tuple(int(i) for i in f) for f in F])
ob = bpy.data.objects.new("shards", mesh)
bpy.context.scene.collection.objects.link(ob)
bpy.context.view_layer.objects.active = ob
ob.select_set(True)
mod = ob.modifiers.new("v", "REMESH")
mod.mode, mod.voxel_size = "VOXEL", voxel
bpy.ops.object.modifier_apply(modifier="v")


def shells(bm):
    seen, out = set(), []
    for v in bm.verts:
        if v in seen:
            continue
        stack, shell = [v], []
        seen.add(v)
        while stack:
            x = stack.pop()
            shell.append(x)
            for e in x.link_edges:
                y = e.other_vert(x)
                if y not in seen:
                    seen.add(y)
                    stack.append(y)
        out.append(shell)
    return sorted(out, key=len, reverse=True)


# (crumbs and the inside walls of a hollow go: a shell is kept if it is big and faces outwards)
bm = bmesh.new()
bm.from_mesh(ob.data)
bmesh.ops.triangulate(bm, faces=bm.faces)
found = shells(bm)
kept, dropped = [], []
for shell in found:
    faces = {f for v in shell for f in v.link_faces}
    volume = sum(f.verts[0].co.dot(f.verts[1].co.cross(f.verts[2].co)) for f in faces) / 6
    (kept if len(shell) > 150 and volume > 0 else dropped).append((len(shell), round(volume, 6), shell))
print("SHELLS kept", [(n, v) for n, v, _ in kept], "dropped", [(n, v) for n, v, _ in dropped][:12])
bmesh.ops.delete(bm, geom=[v for _, _, s in dropped for v in s], context="VERTS")
bm.to_mesh(ob.data)
bm.free()
# (the voxels' steps eased, then down to the budget)
mod = ob.modifiers.new("s", "CORRECTIVE_SMOOTH") if False else ob.modifiers.new("s", "LAPLACIANSMOOTH")
mod.lambda_factor, mod.iterations, mod.use_volume_preserve = 0.6, 2, True
bpy.ops.object.modifier_apply(modifier="s")
mod = ob.modifiers.new("d", "DECIMATE")
mod.ratio = min(1.0, tris / len(ob.data.polygons))
mod.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier="d")
me = ob.data
P = np.array([v.co for v in me.vertices])
F = np.array([list(p.vertices) for p in me.polygons])
np.savez(dst, P=P, F=F)
print("MENDED tris", len(F), "verts", len(P))
