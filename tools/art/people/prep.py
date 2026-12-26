# Step 1: the original character (from git, never our own output) as arrays for Blender: /usr/bin/python3 prep.py NAME WORKDIR
import subprocess, sys, os
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glb import GLB
from people import BASE, PEOPLE

name, work = sys.argv[1], sys.argv[2]
repo = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../.."))
data = subprocess.check_output(["git", "-C", repo, "show", f"{BASE}:dist/assets/{PEOPLE[name]['file']}"])
os.makedirs(f"{work}/{name}", exist_ok=True)
open(f"{work}/{name}/original.glb", "wb").write(data)
g = GLB(data)
prim = g.body()
a = prim["attributes"]
names, at = g.joints()
face = np.zeros((0, 3))
face_tri = np.zeros((0, 3), int)
for p in g.json["meshes"][0]["primitives"][1:]:
    face = g.array(p["attributes"]["POSITION"])
    face_tri = g.array(p["indices"]).reshape(-1, 3)
np.savez(
    f"{work}/{name}/in.npz",
    P=g.array(a["POSITION"]), F=g.array(prim["indices"]).reshape(-1, 3), UV=g.array(a["TEXCOORD_0"]),
    J=g.array(a["JOINTS_0"]), W=g.array(a["WEIGHTS_0"]), names=np.array(names), at=at, face=face, face_tri=face_tri,
)
g.image(0).save(f"{work}/{name}/original.png")
