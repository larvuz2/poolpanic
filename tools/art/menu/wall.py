#!/usr/bin/env python3
"""The main menu's wall painting with everything that is now real geometry taken out of it (26 December 2026): the bunting, the
potted palms and the clock's hands. PLATE is nano-banana-3's edit of the painting without them (the same framing), ORIGINAL the
painting; only the masked places are taken from the plate, so the rest is the painting pixel for pixel.

    /usr/bin/python3 tools/art/menu/wall.py ORIGINAL PLATE
"""
import sys

from PIL import Image, ImageDraw, ImageFilter

original = Image.open(sys.argv[1]).convert("RGB")
plate = Image.open(sys.argv[2]).convert("RGB").resize(original.size, Image.LANCZOS)
mask = Image.new("L", original.size, 0)
d = ImageDraw.Draw(mask)
d.rectangle((25, 122, 842, 345), fill=255)  # the bunting, left of the high window
d.rectangle((1205, 122, 2025, 345), fill=255)  # and right of it
d.rectangle((457, 690, 708, 1095), fill=255)  # the palms
d.rectangle((1352, 688, 1600, 1095), fill=255)
d.ellipse((1372, 470, 1524, 622), fill=255)  # the hands
mask = mask.filter(ImageFilter.GaussianBlur(3))
Image.composite(plate, original, mask).save("dist/assets/menu/hall-wall.webp", "WEBP", quality=90, method=6)
