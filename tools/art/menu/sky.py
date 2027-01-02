#!/usr/bin/env python3
"""The middle window of the main menu's wall shows only sky (2 January 2027): it is high over the clock side doors, and roofs had
been painted along the bottom of its two lower panes. SKY is nano-banana-3's edit of the crop CROP of the painting without them
(the same framing); only the lower part of those two panes, softly masked, is taken from it, so the frame, the bars, the sill and
the side windows stay the painting's.

    /usr/bin/python3 tools/art/menu/sky.py ORIGINAL SKY

The crop sent for the edit: CROP of the painting, four times larger.
"""
import sys

import numpy as np
from PIL import Image, ImageFilter

CROP = (850, 190, 1200, 440)
# the two lower panes' glass, in the painting's own pixels, from above the highest chimney (about 362) to the sill
PANES = ((886.0, 340, 1015.25, 399.75), (1031.25, 340, 1158.75, 399.75))

original = Image.open(sys.argv[1]).convert("RGB")
sky = Image.open(sys.argv[2]).convert("RGB").resize((CROP[2] - CROP[0], CROP[3] - CROP[1]), Image.LANCZOS)
plate = original.copy()
plate.paste(sky, CROP[:2])
# the edit's colours are brought to the painting's, as measured in the clear sky just above the roofs
near = (slice(335, 358), np.r_[892:1010, 1037:1152])
a, b = np.asarray(original, np.float32), np.asarray(plate, np.float32)
shift = (a[near] - b[near]).reshape(-1, 3).mean(axis=0)
plate = Image.fromarray(np.clip(b + shift + 0.5, 0, 255).astype(np.uint8))

# drawn eight times larger, so the glass's edge falls between pixels as the painted frame's does
S = 8
mask = Image.new("L", original.size, 0)
for x0, y0, x1, y1 in PANES:
    pane = Image.new("L", (int((x1 - x0) * S), int((y1 - y0) * S)), 255)
    # a soft top edge, where the sky meets the sky
    fade = Image.linear_gradient("L").resize((pane.width, 14 * S))
    pane.paste(fade, (0, 0))
    ix, iy = int(x0) - 1, y0
    tile = Image.new("L", ((int(x1) + 2 - ix) * S, (int(y1) + 2 - iy) * S), 0)
    tile.paste(pane, (int((x0 - ix) * S), 0))
    tile = tile.resize((tile.width // S, tile.height // S), Image.BOX)
    mask.paste(tile, (ix, iy))
mask = mask.filter(ImageFilter.GaussianBlur(0.5))
Image.composite(plate, original, mask).save("dist/assets/menu/hall-wall.webp", "WEBP", quality=92, method=6)
print("colour shift", shift.round(2))
