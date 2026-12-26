#!/usr/bin/env python3
"""The concept picture of a new model (google/nano-banana-3) from concepts.json, then its model (bytedance/seed3d/v3).

    /usr/bin/python3 tools/art/things/concept.py NAME [NAME…]        the pictures: $ART/work/things/concepts/NAME-1.png
    /usr/bin/python3 tools/art/things/concept.py --model NAME […]    the models from them: $ART/work/things/raw/NAME-seed-1.glb

Look at a picture before paying for its model. Seed3D was chosen over Meshy 7.1 (25 December 2026, both on the lifeguard chair and
the water station): as good a likeness, cleaner paint, about 0.46 dollars a model against 1.20.
"""
import json
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
ART = os.environ.get("ART", os.path.abspath(os.path.join(REPO, "..", "..")))
WORK = os.path.join(ART, "work", "things")
table = json.load(open(os.path.join(HERE, "concepts.json")))


def fal(endpoint, out, body, *extra):
    r = subprocess.run(["node", os.path.join(REPO, "tools/art/fal.mjs"), endpoint, out, json.dumps(body), *extra, "--tag", "things"], capture_output=True, text=True)
    print(out, "ok" if r.returncode == 0 else r.stderr[-500:], flush=True)


def one(name, model):
    if model:
        fal("bytedance/seed3d/v3", f"{WORK}/raw/{name}-seed", {"geometry_quality": "low", "texture_resolution": "4k"}, "--image", f"{WORK}/concepts/{name}-1.png")
    else:
        fal("google/nano-banana-3", f"{WORK}/concepts/{name}", {"prompt": table[name] + " " + table["_style"], "aspect_ratio": "1:1", "resolution": "1K"})


args = [a for a in sys.argv[1:] if a != "--model"]
with ThreadPoolExecutor(4) as pool:
    list(pool.map(lambda n: one(n, "--model" in sys.argv), args))
