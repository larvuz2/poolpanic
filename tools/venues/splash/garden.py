"""Splash Park's garden: the ground round the tabletop and the three planters on the deck.

The planting itself (the pines, cypresses, palms and shrubs round the park, the palms in the planters) is the game's plant library
since the art pass (26 December 2026): dist/scene/splash-planting.mjs. A model built before then still holds the old trees; the game
takes them out as it loads (plants.mjs `uproot`).

    blender -b -P tools/venues/splash/garden.py [-- --look]
"""

import os, sys, math

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: F401,F403

reset()
LOOK = "--look" in args()
GROUND = -1.95
M = dict(
    ground=tmat_tile("groundcover", "#2f4a2c", 0.95),
    pot=sm("clay_pot"),
    soil=sm("soil"),
    pebble=sm("pebble"),
)
parts = []


from trees import use, lathe  # noqa: E402  (tools/venues/common/trees.py)

use(M)


# ---- the ground: dark planting from the plinth's foot out to the fog ------------------------------------------------------------
def ground():
    big = 140.0
    x0, x1, z0, z1 = ROOM["x0"] - 0.1, ROOM["x1"] + 0.1, ROOM["z0"] - 0.7, ROOM["z1"] + 0.1
    bm = bmesh.new()
    vo = [bm.verts.new(g(x, GROUND, zz)) for x, zz in [(-big, -big), (big, -big), (big, big), (-big, big)]]
    vi = [bm.verts.new(g(x, GROUND, zz)) for x, zz in [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]]
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new([vo[i], vo[j], vi[j], vi[i]])
    bm.normal_update()  # (without it every normal reads zero and the faces stayed wound downwards: the sky showed through)
    for f in bm.faces:
        if f.normal.z < 0:
            f.normal_flip()
    me = bpy.data.meshes.new("Ground")
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("Ground", me)
    bpy.context.scene.collection.objects.link(o)
    set_mat(o, M["ground"])
    return o


parts.append(ground())

# ---- the palms on the deck, in big terracotta planters ----------------------------------------------------------------------------------
for x, z in DECK_PALMS:
    parts.append(lathe("Planter", [(0.5, 0.0), (0.56, 0.08), (0.62, 0.62), (0.68, 0.7), (0.66, 0.78)], 20, M["pot"], tuple(g(x, 0, z))))
    parts.append(cyl("PlanterSoil", 0.6, 0.04, g(x, 0.7, z), M["soil"], 20))
    for j in range(7):
        a = j * math.tau / 7
        parts.append(sphere("Pebble", 0.07, g(x + math.cos(a) * 0.4, 0.73, z + math.sin(a) * 0.4), M["pebble"], 6, 4, (1, 1, 0.6)))

if LOOK:
    look("garden_high", g(0, 0, -2), 46, 50, -90, (1280, 720), 16, 30)
    look("garden_side", g(18, 3, 4), 26, 18, 120, (1280, 720), 16, 30)
    look("garden_palm", g(-14.7, 3, 11.5), 9, 20, -60, (960, 640), 16, 35)
save_part("garden", parts)
