"""A generated model (seed3d's or meshy's, hundreds of thousands of triangles) made into the game's prop: stood on the floor at
its size, cut to its budget, and its detail baked into one colour, one normal and one roughness/metal picture (the ambient
occlusion in the colour and the roughness picture's red), WebP, in dist/assets/props/NAME.glb.

    tools/blender/run.sh tools/art/things/make.py -- NAME [NAME…]

The table is things.json: raw (the file in $ART/work/things/raw), tris, map (1024 or 512), and the size in metres it is fitted
to, `height`, or `width`/`depth` (the largest scale that fits all the given ones); turn (degrees about the up axis, so its front
looks to +z in the game).
"""
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
ART = os.environ.get("ART", os.path.abspath(os.path.join(REPO, "..", "..")))
RAW = os.path.join(ART, "work", "things", "raw")


def select(*objects):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def load(entry):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(RAW, entry["raw"]))
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    for o in meshes:
        m = o.matrix_world.copy()
        o.parent = None
        o.data.transform(m)
        o.matrix_world = Matrix()
    select(*meshes)
    if len(meshes) > 1:
        bpy.ops.object.join()
    high = bpy.context.view_layer.objects.active
    for o in list(bpy.data.objects):
        if o != high:
            bpy.data.objects.remove(o)
    # (Blender's up is z; the game's front, +z, is Blender's -y)
    high.data.transform(Matrix.Rotation(math.radians(entry.get("turn", 0)), 4, "Z"))
    co = np.array([v.co for v in high.data.vertices])
    lo, hi = co.min(0), co.max(0)
    size = hi - lo
    ks = [entry[k] / size[i] for k, i in (("width", 0), ("depth", 1), ("height", 2)) if k in entry]
    k = min(ks)
    high.data.transform(Matrix.Scale(k, 4) @ Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])))
    return high


def cut(high, tris, remesh=0):
    low = high.copy()
    low.data = high.data.copy()
    bpy.context.collection.objects.link(low)
    low.data.materials.clear()
    select(low)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=0.0005)
    bpy.ops.object.mode_set(mode="OBJECT")
    # (a model of many overlapping skins tears as it is cut down: made one skin first, its detail baked back from the original)
    if remesh:
        mod = low.modifiers.new("skin", "REMESH")
        mod.mode, mod.voxel_size = "VOXEL", remesh
        bpy.ops.object.modifier_apply(modifier="skin")
    have = sum(len(p.vertices) - 2 for p in low.data.polygons)
    mod = low.modifiers.new("cut", "DECIMATE")
    mod.ratio = min(1.0, tris / have)
    bpy.ops.object.modifier_apply(modifier="cut")
    for uv in list(low.data.uv_layers):
        low.data.uv_layers.remove(uv)
    low.data.uv_layers.new(name="UVMap")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.006)
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.ops.object.shade_auto_smooth(angle=math.radians(50))
    return low


def image(name, size, colour):
    img = bpy.data.images.new(name, size, size, alpha=False, float_buffer=False)
    img.colorspace_settings.name = "sRGB" if colour else "Non-Color"
    return img


def bake(high, low, size, reach):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 16
    scene.cycles.device = "CPU"
    scene.world = bpy.data.worlds.new("w")
    scene.world.light_settings.distance = reach * 8
    mat = bpy.data.materials.new("low")
    mat.use_nodes = True
    low.data.materials.append(mat)
    nodes = mat.node_tree.nodes
    target = nodes.new("ShaderNodeTexImage")
    nodes.active = target
    out = {}

    def run(key, kind, colour, **kw):
        img = image(key, size, colour)
        target.image = img
        nodes.active = target
        select(low)
        if kind != "AO":
            high.select_set(True)
        bpy.context.view_layer.objects.active = low
        bpy.ops.object.bake(type=kind, use_selected_to_active=kind != "AO", cage_extrusion=reach, max_ray_distance=reach * 3, margin=8, **kw)
        a = np.empty(size * size * 4, np.float32)
        img.pixels.foreach_get(a)
        out[key] = a.reshape(size, size, 4)[::-1, :, :3]

    # The colour and the metal are read through an emission shader, so no light is in them.
    def route(socket_name):
        for m in high.data.materials:
            tree = m.node_tree
            p = tree.nodes.get("Principled BSDF")
            o = next(n for n in tree.nodes if n.type == "OUTPUT_MATERIAL")
            e = tree.nodes.get("probe") or tree.nodes.new("ShaderNodeEmission")
            e.name = "probe"
            s = p.inputs[socket_name]
            for l in list(e.inputs["Color"].links):
                tree.links.remove(l)
            if s.is_linked:
                tree.links.new(s.links[0].from_socket, e.inputs["Color"])
            else:
                v = s.default_value
                e.inputs["Color"].default_value = list(v) if hasattr(v, "__len__") else (v, v, v, 1)
            tree.links.new(e.outputs[0], o.inputs["Surface"])

    def unroute():
        for m in high.data.materials:
            tree = m.node_tree
            p = tree.nodes.get("Principled BSDF")
            o = next(n for n in tree.nodes if n.type == "OUTPUT_MATERIAL")
            tree.links.new(p.outputs[0], o.inputs["Surface"])

    route("Base Color")
    run("color", "EMIT", True)
    route("Metallic")
    run("metal", "EMIT", False)
    unroute()
    run("normal", "NORMAL", False)
    run("rough", "ROUGHNESS", False)
    high.hide_render = True
    run("ao", "AO", False)
    return out


def pictures(maps, work, name):
    from_ = lambda a: np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)
    ao = maps["ao"][:, :, :1]
    # (the pictures come out of Blender as they are saved: colour already in sRGB)
    # (a little of the occlusion painted into the colour, for the contact between parts under any light)
    colour = maps["color"] * (0.62 + 0.38 * ao)
    orm = np.concatenate([ao, np.clip(maps["rough"][:, :, :1], 0.25, 1), maps["metal"][:, :, :1]], 2)
    np.savez_compressed(os.path.join(work, name + "-maps.npz"), color=from_(colour), normal=from_(maps["normal"]), orm=from_(orm))


def export(low, path):
    low.data.materials.clear()
    mat = bpy.data.materials.new("painted")
    mat.use_nodes = True
    low.data.materials.append(mat)
    select(low)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_yup=True, export_tangents=False, export_materials="EXPORT")


def main():
    names = sys.argv[sys.argv.index("--") + 1 :]
    table = json.load(open(os.path.join(HERE, "things.json")))
    for name in names:
        entry = table[name]
        high = load(entry)
        low = cut(high, entry.get("tris", 3000), entry.get("remesh", 0))
        maps = bake(high, low, entry.get("map", 1024), max(0.012, max(low.dimensions) * 0.012))
        pictures(maps, RAW, name)
        low.name = name
        low.data.name = name
        export(low, os.path.join(RAW, name + "-bare.glb"))
        print("MADE", name, sum(len(p.vertices) - 2 for p in low.data.polygons), "triangles", [round(v, 2) for v in low.dimensions])


main()
