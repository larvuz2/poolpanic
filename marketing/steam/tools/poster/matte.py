#!/usr/bin/python3
"""matte.py BASE...: turns studio.cjs's BASE.white.png and BASE.black.png (the same picture on pure white and on pure black) into a
transparent BASE.png: alpha = 1 - mean(white - black) / 255, colour = black / alpha (exact for anything opaque or translucent, shadows included)."""
import sys
import numpy as np
from PIL import Image

for base in sys.argv[1:]:
    w = np.asarray(Image.open(base + ".white.png").convert("RGB")).astype(np.float32)
    b = np.asarray(Image.open(base + ".black.png").convert("RGB")).astype(np.float32)
    a = np.clip(1 - (w - b).mean(axis=2) / 255.0, 0, 1)
    col = np.clip(b / np.maximum(a[..., None], 1e-3), 0, 255)
    Image.fromarray(np.dstack([col, a * 255]).astype(np.uint8), "RGBA").save(base + ".png")
