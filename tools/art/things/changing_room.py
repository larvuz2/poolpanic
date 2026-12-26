"""The inside of a changing room, seen through its doors (dist/scene/doorways.mjs, 26 December 2026): one picture for every
venue, drawn here. Run: /usr/bin/python3 tools/art/things/changing_room.py

Four parts: the far wall (0, 0, 384 x 384), a side wall (384, 0, 384 x 384; the door's side on the left), the floor (768, 0,
256 x 384; the door's end at the bottom) and a bench that stands in the room (0, 384, 384 x 128, cut out). The alpha says what
a venue paints in its own colour: 255 as drawn, 128 tinted by the venue (tiles), 0 nothing (round the bench)."""
import os
from PIL import Image, ImageDraw, ImageFilter
import random

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "../../../dist/assets/things/changing-room.webp")
S = 3  # drawn three times as big, then brought down: smooth edges
TINT, AS_IS = 128, 255
random.seed(7)

img = Image.new("RGBA", (1024 * S, 512 * S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)


def box(x0, y0, x1, y1, colour, a=AS_IS, r=0):
    xy = [x0 * S, y0 * S, x1 * S, y1 * S]
    if r:
        d.rounded_rectangle(xy, r * S, fill=colour + (a,))
    else:
        d.rectangle(xy, fill=colour + (a,))


def oval(x0, y0, x1, y1, colour, a=AS_IS):
    d.ellipse([x0 * S, y0 * S, x1 * S, y1 * S], fill=colour + (a,))


def tiles(x0, y0, x1, y1, size, light, grout):
    box(x0, y0, x1, y1, (grout,) * 3, TINT)
    y = y1
    while y > y0:
        x = x0
        while x < x1:
            v = light + random.randint(-9, 9)
            top = max(y0, y - size + 3)
            if top < y:
                box(x, top, min(x1, x + size - 3), y, (v,) * 3, TINT, r=3)
                # a glaze's light along its top edge
                box(x + 2, top + 1, min(x1, x + size - 5), min(y, top + 3), (min(255, v + 22),) * 3, TINT)
            x += size
        y -= size


def wall(x0):
    tiles(x0, 0, x0 + 384, 250, 40, 236, 188)
    box(x0, 250, x0 + 384, 262, (236, 232, 220))  # a rail
    tiles(x0, 262, x0 + 384, 372, 36, 150, 108)
    box(x0, 372, x0 + 384, 384, (104, 104, 104), TINT)


def towel(cx, top, w, h, colour, stripe):
    box(cx - w / 2, top, cx + w / 2, top + h, colour, r=14)
    for k in (0.68, 0.8):
        box(cx - w / 2, top + h * k, cx + w / 2, top + h * k + 9, stripe)
    # its folds
    for fx in (-0.22, 0.2):
        x = cx + w * fx
        d.line([(x * S, (top + 16) * S), ((x + 3) * S, (top + h - 8) * S)], fill=tuple(int(c * 0.8) for c in colour) + (255,), width=4 * S)


def hook(x, y):
    oval(x - 9, y - 9, x + 9, y + 9, (214, 172, 92))
    oval(x - 4, y - 4, x + 4, y + 4, (255, 228, 160))


# ---- the far wall: a lamp, two towels on hooks, a little window of frosted glass ------------------------------------------------
wall(0)
box(142, 44, 242, 116, (240, 244, 240), r=10)
box(150, 52, 234, 108, (174, 214, 224), r=6)
box(189, 52, 195, 108, (240, 244, 240))
box(72, 134, 312, 144, (158, 108, 66), r=4)
towel(112, 144, 74, 128, (232, 92, 74), (255, 236, 200))
towel(272, 144, 70, 112, (64, 150, 190), (240, 244, 236))
for x in (112, 192, 272):
    hook(x, 141)
box(172, 160, 214, 208, (246, 196, 72), r=16)  # a bag on the middle hook
d.arc([178 * S, 138 * S, 208 * S, 178 * S], 180, 360, fill=(150, 104, 50, 255), width=5 * S)
# ---- the side wall: hooks with towels, a shelf with rolled ones, a clock -------------------------------------------------------
wall(384)
x0 = 384
box(x0 + 40, 130, x0 + 350, 140, (158, 108, 66), r=4)
for k, (colour, stripe) in enumerate([((250, 244, 232), (64, 150, 190)), ((238, 170, 60), (250, 244, 232)), ((90, 176, 132), (250, 244, 232))]):
    towel(x0 + 96 + k * 96, 140, 62, 116 - (k % 2) * 16, colour, stripe)
    hook(x0 + 96 + k * 96, 137)
box(x0 + 60, 78, x0 + 250, 88, (158, 108, 66), r=3)
for k, colour in enumerate([(232, 92, 74), (250, 244, 232), (64, 150, 190), (250, 244, 232)]):
    oval(x0 + 66 + k * 45, 40, x0 + 106 + k * 45, 80, colour)
    d.arc([(x0 + 76 + k * 45) * S, 50 * S, (x0 + 98 + k * 45) * S, 72 * S], 40, 330, fill=(150, 130, 120, 255), width=4 * S)
oval(x0 + 292, 40, x0 + 350, 98, (80, 70, 64))
oval(x0 + 298, 46, x0 + 344, 92, (250, 246, 232))
d.line([(x0 + 321) * S, 69 * S, (x0 + 321) * S, 53 * S], fill=(60, 52, 48, 255), width=4 * S)
d.line([(x0 + 321) * S, 69 * S, (x0 + 334) * S, 76 * S], fill=(60, 52, 48, 255), width=4 * S)
# ---- the floor: small tiles running in, a slatted mat up the middle -----------------------------------------------------------
tiles(768, 0, 1024, 384, 32, 196, 132)
box(840, 40, 952, 372, (112, 74, 46), r=8)
for y in range(52, 362, 30):
    box(848, y, 944, y + 20, (186, 134, 82), r=5)
    box(850, y + 2, 942, y + 6, (214, 164, 108), r=2)
# ---- the bench (0, 384, 384 x 128): its feet on the picture's foot --------------------------------------------------------------
for x in (44, 188, 326):
    box(x, 432, x + 14, 510, (78, 80, 86), r=3)
box(20, 424, 364, 444, (182, 126, 74), r=6)
box(24, 426, 360, 431, (220, 170, 110), r=2)
box(56, 478, 330, 486, (150, 100, 60), r=3)
box(70, 398, 150, 424, (250, 244, 232), r=10)  # a folded towel
box(70, 408, 150, 414, (232, 92, 74))
box(250, 392, 306, 424, (64, 120, 170), r=12)  # a kit bag
d.arc([262 * S, 384 * S, 294 * S, 408 * S], 180, 360, fill=(40, 60, 90, 255), width=5 * S)
for x in (96, 134):  # flip-flops under it
    box(x, 496, x + 30, 510, (242, 104, 120), r=7)

# (brought down with the colour weighted by nothing: every part but the bench's surround is opaque enough to keep its colour)
small = img.resize((1024, 512), Image.LANCZOS)
small.save(OUT, "WEBP", quality=90, alpha_quality=100, method=6, exact=True)
print(OUT, os.path.getsize(OUT), "bytes")
