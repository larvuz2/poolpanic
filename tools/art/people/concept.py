# Step 0 (the only paid one): a character's concept, painted over four pictures of the old model: /usr/bin/python3 concept.py NAME WORKDIR
# The bench draws front, back and both sides in the rest pose; google/nano-banana-3/edit paints them as the finished character; the answer is
# kept in concepts/NAME.webp. About $0.13.
import json, os, subprocess, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from people import PEOPLE, BASE

name, work = sys.argv[1], sys.argv[2]
who = PEOPLE[name]
repo = os.path.abspath(os.path.join(HERE, "../../.."))
os.makedirs(f"{work}/{name}", exist_ok=True)
data = subprocess.check_output(["git", "-C", repo, "show", f"{BASE}:dist/assets/{who['file']}"])
open(f"{work}/{name}/original.glb", "wb").write(data)
items = [{"url": f"/file{work}/{name}/original.glb", "cell": [(i % 2) * 1024, (i // 2) * 1024, 1024, 1024], "ortho": True, "el": 0, "az": az, "span": 1.92, "ty": 0.9} for i, az in enumerate([0, 180, 90, -90])]
spec, sheet = f"{work}/{name}/sheet.json", f"{work}/{name}/sheet.png"
json.dump({"width": 2048, "height": 2048, "plain": True, "bg": "#c4c4c4", "items": items}, open(spec, "w"))
subprocess.run(["node", f"{HERE}/shoot.cjs", sheet, "--spec", spec], check=True, stdout=subprocess.DEVNULL)
if "--sheet" in sys.argv:
    sys.exit()
prompt = (
    "This is a character turnaround sheet of one 3D game character: front, back, left side, right side, in a T-pose on a plain grey background. "
    "Repaint it as the finished version by a top stylised-3D cartoon studio (the warmth of Overcooked and Pixar): keep EXACTLY the same four views, "
    "positions, sizes, silhouette, pose, proportions, clothes, colours and features, pixel aligned; add nothing and remove nothing: no mouth or lips "
    "if the input has none, no socks, patches, logos or text that are not there. Smooth matte soft clay-like surfaces, never realistic: no pores, "
    "nails, wrinkles or veins. Cloth with fine weave, stitched seams and soft folds, hair painted in locks. Flat even studio lighting, no cast "
    "shadows. The character: " + who["about"]
)
args = {"prompt": prompt, "resolution": "2K", "aspect_ratio": "1:1", "num_images": 1, "output_format": "png"}
subprocess.run(["node", f"{repo}/tools/art/fal.mjs", "google/nano-banana-3/edit", f"{work}/{name}/concept", json.dumps(args), "--image", sheet, "--tag", "people"], check=True)
Image.open(f"{work}/{name}/concept-1.png").convert("RGB").resize((2048, 2048)).save(f"{HERE}/concepts/{name}.webp", quality=92, method=6)
