#!/usr/bin/python3
"""finish_hero.py RENDER.png [OUT.png]: the library hero's last touches on the studio render (poster/hero_wide.py + studio.cjs):
no words anywhere, so the venue's blanked sign board and the changing rooms' door plates (3D text in the venue model, which cannot be
hidden as objects) are painted out of the plain wall (each row continued across from the wall either side, with the render's own
grain), and the lower left, where Steam lays the logo, is graded calmer and darker. The rectangles are for the camera 'k' of
hero_wide.py at 3840x1240; check them with the crops it prints if the camera or cast changes."""
import sys, os
import numpy as np
from PIL import Image, ImageFilter

PLATES = [  # x0, y0, x1, y1, figure_in_front, in the 3840x1240 frame
    (0, 243, 256, 384, False),        # MEN, with its two wall brackets
    (3586, 243, 3840, 384, False),    # WOMEN
    (1494, 0, 2350, 160, True),      # the blank board where the hotel's name was (a coach's hand is in front of it)
]


def main():
    src = sys.argv[1]
    out = sys.argv[2] if len(sys.argv) > 2 else src
    a = np.asarray(Image.open(src).convert("RGB")).astype(np.float32)
    h, w, _ = a.shape
    rng = np.random.default_rng(5)
    sat = (a.max(axis=2) - a.min(axis=2)) / np.maximum(a.max(axis=2), 1)
    for x0, y0, x1, y1, figs in PLATES:
        keep = (sat[y0:y1, x0:x1] > 0.5) & (a[y0:y1, x0:x1, 0] > 165)  # a figure's skin or clothes in front of the plate: never painted (thin dark edge lines of the plate are not figures: opened away)
        km = Image.fromarray((keep * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(7)).filter(ImageFilter.MaxFilter(13))
        keep = np.asarray(km.filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255
        if not figs:
            keep[:] = 0
        fill = np.zeros((y1 - y0, x1 - x0, 3), np.float32)
        t = np.linspace(0, 1, x1 - x0)[:, None]
        for k, y in enumerate(range(y0, y1)):
            xl, xr = max(0, x0 - 10), min(w, x1 + 10)
            l = a[y, xl:x0].mean(axis=0) if x0 > 0 else None
            r = a[y, x1:xr].mean(axis=0) if x1 < w else None
            if l is None: l = r
            if r is None: r = l
            fill[k] = l * (1 - t) + r * t
        # the wall just under the plate, column by column (where no figure stands), keeps the plate's patch the wall's own tone
        if figs and y1 + 20 < h:
            under = a[y1 + 6:y1 + 18, x0:x1].mean(axis=0)
            ok = (sat[y1 + 6:y1 + 18, x0:x1].max(axis=0) < 0.5)[:, None]
            under = np.where(ok, under, fill[-1])
            fill = 0.45 * fill + 0.55 * under[None]
        fill += rng.normal(0, 0.9, fill.shape)
        a[y0:y1, x0:x1] = a[y0:y1, x0:x1] * keep[..., None] + fill * (1 - keep[..., None])
    # the lower left: calmer and darker, a soft diagonal fall-off
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.clip(1 - np.sqrt(((xx / w - 0.0) / 0.42) ** 2 + ((yy / h - 1.0) / 0.5) ** 2), 0, 1) ** 1.3
    a *= (1 - 0.42 * d)[..., None]
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(out)
    print("wrote", out, (w, h))


main()
