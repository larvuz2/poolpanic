#!/usr/bin/python3
"""hero_wide.py [--size 960x310] [--out DIR] [--cams a,b]: writes a studio.cjs job (hero-wide-job.json) for the library hero:
Splash Park at golden hour with the full cast in three planes, the venue's sign pictures blanked (no words at all). The cast comes
from make.py's F (every character's file) and the same poster-lib.js; its places are in HERO below (x to the camera's right, z toward
it, the group's middle C = [0, -11.6] as in the posters). Run: NODE_PATH=$(npm root -g) node studio.cjs <out>/hero-wide-job.json"""
import json, os, sys, argparse
HERE = os.path.dirname(os.path.abspath(__file__))
_argv = sys.argv; sys.argv = [_argv[0]]
sys.path.insert(0, HERE)
import make as M  # noqa: E402  (importing runs nothing with no arguments)
sys.argv = _argv
from PIL import Image  # noqa: E402

D = M.D
POSES = {  # id: (x, z, pose)
    # the front plane: Waters at the pool's edge, the dog and the kid on his right, the monkey at their feet
    "waters": (0.0, 3.0, dict(clip="FreakOut", t=0.4, face="panic", turn=0.0, s=1.25)),
    "dog": (2.9, 3.7, dict(clip="Run", t=0.3, turn=-0.1)),
    "kid": (4.9, 3.0, dict(clip="CarryIdle", t=0.2, turn=-0.35)),
    "monkey": (3.9, 4.4, dict(clip="MonkeyRun", t=0.3, turn=-0.7)),
    # Carl, lower and larger, falling at the coach
    "carl": (-1.7, 1.9, dict(clip="Cannonball", t=0.55, y=1.25, turn=-0.25, s=1.15)),
    # the middle plane
    "karen": (-3.4, 1.7, dict(clip="Point", t=0.6, turn=-0.5)),
    "marco": (-1.0, 0.4, dict(clip="Selfie", src=M.SW, t=0.4, turn=0.1)),
    "leopard": (-6.0, 1.2, dict(clip="Walk", t=0.35, turn=0.5)),
    "storm": (-4.9, 0.3, dict(clip="IdleScan", t=0.2, turn=0.2)),
    "fontaine": (2.3, 0.6, dict(clip="IceSlide", t=0.45, face="dizzy", turn=-0.2)),
    "valentina": (5.6, 0.7, dict(clip="DanceLeft", src=M.SW, t=0.45, turn=-0.3)),
    "rivers": (-7.4, 0.4, dict(clip="Startle", t=0.35, face="alarm", turn=0.3)),
    "brooks": (7.4, 0.5, dict(clip="Haul", t=0.5, face="struggle", turn=-0.3)),
    # the back plane: guests fleeing, one running, one in a wheelchair
    "boy": (-2.2, -1.9, dict(clip="Run", t=0.3, turn=-0.5)),
    "woman": (-7.2, -2.0, dict(clip="Panic", t=0.6, turn=0.4)),
    "tallman": (-5.4, -2.3, dict(clip="Run", t=0.15, turn=0.7)),
    "grandpa": (0.4, -2.4, dict(clip="Panic", t=0.4)),
    "heavy": (1.9, -2.2, dict(clip="IdleScratch", t=0.2, turn=-0.2)),
    "tallwoman": (4.0, -2.5, dict(clip="Panic", t=0.9, turn=-0.3)),
    "granny": (-3.7, -2.4, dict(clip="Sit", t=0.2, chair=True, turn=0.35)),
}
CAMS = {
    "a": {"pos": [0, 1.35, -4.6], "at": [0, 1.55, -11.6], "fov": 32},
    "b": {"pos": [0, 1.0, -4.2], "at": [0, 1.6, -11.6], "fov": 34},
    "c": {"pos": [0.4, 1.7, -4.8], "at": [0, 1.45, -11.6], "fov": 31},
    "d": {"pos": [0, 2.6, -3.4], "at": [0, 0.95, -11.6], "fov": 32},
    "e": {"pos": [0, 2.2, -2.6], "at": [0, 1.1, -11.6], "fov": 36},
    "f": {"pos": [0, 3.0, -3.0], "at": [0, 0.8, -11.6], "fov": 30},
    "g": {"pos": [0, 0.75, -3.8], "at": [0, 1.45, -11.6], "fov": 36},
    "j": {"pos": [0, 0.8, -3.8], "at": [0, 1.5, -11.6], "fov": 33},
    "h": {"pos": [0.3, 1.0, -4.4], "at": [0, 1.4, -11.6], "fov": 40},
    "k": {"pos": [0, 0.8, -3.8], "at": [0, 1.35, -11.6], "fov": 33},
    "i": {"pos": [-0.5, 0.6, -3.2], "at": [0.3, 1.6, -11.6], "fov": 34},
}
ap = argparse.ArgumentParser()
ap.add_argument("--size", default="960x310")
ap.add_argument("--out", required=True)
ap.add_argument("--cams", default="a,b,c")
ap.add_argument("--tag", default="t")
a = ap.parse_args()
W, H = map(int, a.size.split("x"))
os.makedirs(a.out, exist_ok=True)
poses = {k: v[2] for k, v in POSES.items()}
spots = {k: (v[0], v[1], 0) for k, v in POSES.items()}
cast = M.cast(poses, 1.0, spots)
lib = open(os.path.join(HERE, "poster-lib.js")).read()
pre = "window.__studio = { bg() {}, async show(item) { w.scene.traverse((o) => { if (o.isSprite || (o.isMesh && [].concat(o.material)[0]?.map?.isCanvasTexture)) o.visible = false; }); const c = item.cam; const cam = w.camera; w.placeCamera = function () { this.camera.clearViewOffset(); this.camera.fov = c.fov; this.camera.aspect = %d / %d; this.camera.near = 0.2; this.camera.updateProjectionMatrix(); this.camera.position.set(...c.pos); this.camera.lookAt(...c.at); this.camera.updateMatrixWorld(true); }; w.placeCamera(); await new Promise((r) => setTimeout(r, 500)); return 1; } };\n" % (W, H)
body = "const CAST = %s; const C = %s; const A = 0; const CLEAR = %s; const CUT = %s; const STUDIO = null;\n" % (json.dumps(cast), json.dumps([0, -11.6]), json.dumps([M.BUNTING, M.TRIMS]), json.dumps(M.CUT_BLOCKS))
open(os.path.join(a.out, "hero-wide-lib.js"), "w").write(pre + body + lib)
# blank sign atlas (cream) and a transparent floor paint (white, alpha 0): no words anywhere
Image.new("RGB", (2048, 2048), (250, 243, 224)).save(os.path.join(a.out, "blank-signs.webp"), "WEBP")
Image.new("RGBA", (2048, 2048), (255, 255, 255, 0)).save(os.path.join(a.out, "blank-paint.webp"), "WEBP", lossless=True)
job = {"size": [W, H], "venue": "resort", "libs": ["hero-wide-lib.js"], "render": 3500, "settle": 5000,
       "swap": {"/splash/atlas_signs.webp": ["blank-signs.webp", "image/webp"], "/splash/floor_paint.webp": ["blank-paint.webp", "image/webp"]},
       "items": [{"id": c, "out": os.path.join(a.out, "%s-%s.png" % (a.tag, c)), "cam": CAMS[c]} for c in a.cams.split(",")]}
json.dump(job, open(os.path.join(a.out, "hero-wide-job.json"), "w"))
print("wrote", os.path.join(a.out, "hero-wide-job.json"))
