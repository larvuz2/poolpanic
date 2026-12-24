#!/usr/bin/python3 -I
"""crop-pool.py in.png out.webp CX CY: the picture centre-cropped (at fractions CX, CY of the free room) to 420:294, scaled to 420x294, WebP."""
import sys
from PIL import Image
src, dst, cx, cy = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
im = Image.open(src).convert("RGB")
w, h = im.size
cw = min(w, int(h * 420 / 294))
ch = int(cw * 294 / 420)
x = int((w - cw) * cx); y = int((h - ch) * cy)
im.crop((x, y, x + cw, y + ch)).resize((420, 294), Image.LANCZOS).save(dst, quality=86, method=6)
