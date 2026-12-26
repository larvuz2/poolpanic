# The six arms side by side, grey clay, from above and from the thumb's side (to judge the shapes).
#   /usr/bin/python3 preview.py WORK_DIR out.png
import sys
import numpy as np
from PIL import Image
from raster import raster

work, out = sys.argv[1:3]
W, H = 380, 1000
sheet = Image.new("RGB", (W * 12, H), (150, 165, 175))
for n, who in enumerate(["waters", "brooks", "rivers", "storm", "fontaine", "marsh"]):
    d = np.load(f"{work}/{who}.npz")
    p, nr = d["p"].astype(float), d["n"].astype(float)
    for k, (right, fwd) in enumerate([((1, 0, 0), (0, -1, 0)), ((0, -1, 0), (-1, 0, 0))]):
        right, fwd = np.array(right, float), np.array(fwd, float)
        xy = np.stack([(p @ right) * 2000 + W / 2, (p[..., 2] + 0.24) * 2000], -1)
        a, _, mask = raster(xy, p @ fwd, nr, W, H)
        shade = 0.45 + 0.5 * np.clip(a @ (np.array((-0.4, 0.3, -0.4)) - fwd) / 1.4, 0, 1)
        img = np.full((H, W, 3), (150, 165, 175), np.float32)
        img[mask] = (shade[..., None] * np.array((235, 170, 110)))[mask]
        sheet.paste(Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)), ((n * 2 + k) * W, 0))
sheet.save(out)
