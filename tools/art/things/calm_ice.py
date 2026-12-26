#!/usr/bin/env python3
"""The Hot Springs' ice flags without their frost blotches (26 December 2026): the frost was painted into the colour and, four times
as strong, into the roughness, which a low sun broke into leopard spots. This takes it out of the committed pictures (the frost is
read back off the roughness), leaving the slabs evenly glazed, so the sun lies on them as one long soft glint; the joints stay
rough. build.py `ice_flags` paints them so from the start.

    /usr/bin/python3 tools/art/things/calm_ice.py      (once, on the pictures as built before this date)
"""
import os

import numpy as np
from PIL import Image

DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "dist", "assets", "surfaces")
r = np.asarray(Image.open(os.path.join(DIR, "ice_flags_r.webp")).convert("L"), np.float32) / 255
c_image = Image.open(os.path.join(DIR, "ice_flags_c.webp")).convert("RGB")
c = np.asarray(c_image, np.float32) / 255
big = np.asarray(Image.fromarray((r * 255).astype(np.uint8)).resize(c_image.size, Image.BILINEAR), np.float32) / 255
slab = np.clip((0.62 - big) / 0.08, 0, 1)[..., None]  # (1 on a slab, 0 on a joint)
ice = np.float32([0xB9, 0xD4, 0xF6]) / 255
k = np.clip((big - 0.236) * 3, 0, 0.45)[..., None] * slab
calm = np.clip((c - k * ice) / (1 - k), 0, 1)
calm = calm * (1 - k * 0.15) + ice * k * 0.15  # (a breath of frost stays)
Image.fromarray((np.where(slab > 0, calm, c) * 255 + 0.5).astype(np.uint8)).save(os.path.join(DIR, "ice_flags_c.webp"), quality=88, method=6)
small = np.clip((0.62 - r) / 0.08, 0, 1)
even = 0.2 + (np.clip(r, 0.07, 0.6) - 0.2) * 0.06
Image.fromarray((np.where(small > 0, even * small + r * (1 - small), r) * 255 + 0.5).astype(np.uint8)).save(
    os.path.join(DIR, "ice_flags_r.webp"), quality=92, method=6
)
