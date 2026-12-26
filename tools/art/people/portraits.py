# The six coaches' portraits for the character select and the locker (dist/assets/coach-<name>.webp): the game's models on the bench, idling,
# three quarters, under a soft key from the left and a rim; each is fitted to where the picture it replaces had its coach, so nothing on the
# page moves. Transparent, the edges from a picture four times the size.   /usr/bin/python3 tools/art/people/portraits.py WORKDIR
import io, json, os, subprocess, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from people import BASE

repo = os.path.abspath(os.path.join(HERE, "../../.."))
work = sys.argv[1]
os.makedirs(work, exist_ok=True)
NAMES = ["waters", "brooks", "rivers", "storm", "fontaine", "marsh"]
FILES = {"waters": "coach-panic.glb"}
items = [{"url": "/dist/assets/" + FILES.get(n, f"coach-{n}.glb"), "clip": "IdleScan", "t": 0.0, "face": "neutral", "az": 30, "el": 6, "fov": 18, "span": 2.15, "ty": 0.9, "cell": [i % 3 * 1300, i // 3 * 1700, 1300, 1700]} for i, n in enumerate(NAMES)]
spec, sheet = f"{work}/portraits.json", f"{work}/portraits.png"
json.dump({"width": 3900, "height": 3400, "portrait": True, "bg": None, "floor": False, "items": items}, open(spec, "w"))
subprocess.run(["node", f"{HERE}/shoot.cjs", sheet, "--spec", spec], check=True, stdout=subprocess.DEVNULL)
big = Image.open(sheet).convert("RGBA")
for i, n in enumerate(NAMES):
    was = Image.open(io.BytesIO(subprocess.check_output(["git", "-C", repo, "show", f"{BASE}:dist/assets/coach-{n}.webp"]))).convert("RGBA")
    box = was.split()[-1].point(lambda a: 255 if a > 20 else 0).getbbox()
    cell = big.crop((i % 3 * 1300, i // 3 * 1700, i % 3 * 1300 + 1300, i // 3 * 1700 + 1700))
    mine = cell.crop(cell.split()[-1].point(lambda a: 255 if a > 20 else 0).getbbox())
    # (as tall as before, standing on the same line, centred where it was; narrower if it would not fit the width)
    scale = min((box[3] - box[1]) / mine.height, (was.width - 4) / mine.width)
    size = (round(mine.width * scale), round(mine.height * scale))
    small = mine.convert("RGBa").resize(size, Image.LANCZOS).convert("RGBA")
    out = Image.new("RGBA", was.size, (0, 0, 0, 0))
    x = min(max((box[0] + box[2] - size[0]) // 2, 2), was.width - size[0] - 2)
    out.paste(small, (x, box[3] - size[1]))
    path = f"{repo}/dist/assets/coach-{n}.webp"
    for quality in (90, 86, 82, 76):
        out.save(path, "WEBP", quality=quality, alpha_quality=92, method=6)
        if os.path.getsize(path) < 34000:
            break
    print(n, out.size, os.path.getsize(path) // 1024, "KB")
