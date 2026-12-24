#!/usr/bin/python3 -I
"""pick-shots.py ART_DIR [OUT_DIR]: the picked frames (store-picks.json) of the downloaded film artifacts (fetch-artifacts.sh) as JPEGs (quality 95,
1920x1080) in marketing/steam/shots/gameplay/ (spares and the co-op ones are kept in shots/gameplay/spares/, shots/coop/). Prints a line per picture
and stops on a missing one."""
import json, os, sys, glob
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
art = sys.argv[1]
out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(here, "../../shots/gameplay")
picks = json.load(open(os.path.join(here, "store-picks.json")))["picks"]
for p in picks:
    f = glob.glob(os.path.join(art, "film-" + p["job"], f'{p["job"]}-{p["range"]}-f{p["frame"]:04d}.png'))
    if not f:
        print("MISSING", p["out"], p["job"], p["range"]); continue
    dest = os.path.join(out, "spares" if p["out"].startswith("spare") else "", p["out"])
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    im = Image.open(f[0]).convert("RGB")
    assert im.size == (1920, 1080), im.size
    im.save(dest, quality=95, subsampling=0, optimize=True)
    print(os.path.relpath(dest, out), os.path.getsize(dest) // 1000, "kB")
