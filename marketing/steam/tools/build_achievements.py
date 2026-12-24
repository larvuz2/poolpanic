#!/usr/bin/python3
"""build_achievements.py [--sheet PATH]: lays the studio's 20 transparent renders (store-assets/work/ach/<API>.png, made by
tools/poster/studio.cjs from the game's own models) on one family of grounds and writes Steam's two pictures for each:
store-assets/achievements/ach_<API>.jpg (256x256, full colour) and ach_<API>_locked.jpg (the same, dark grey).
A sunburst ground in one colour per kind (progress gold, rescues teal, trouble red, pools blue), a slim darker edge, and a thin
dark outline round the subject so it holds at 32 px on any ground. Also writes the contact sheet (256, 64 and 32 px, both states)."""
import os, sys, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
STEAM = os.path.dirname(HERE)
SRC = os.path.join(os.environ.get("STORE_WORK", os.path.join(STEAM, "store-assets", "work")), "ach")
OUT = os.path.join(STEAM, "store-assets", "achievements")

KIND = {
    "gold": ((255, 205, 70), (214, 128, 14), (122, 62, 6)),
    "teal": ((74, 222, 205), (14, 130, 150), (6, 62, 80)),
    "red": ((255, 120, 100), (176, 36, 52), (92, 14, 34)),
    "blue": ((96, 190, 255), (24, 96, 214), (8, 40, 120)),
}
WHICH = {
    "FIRST_SHIFT": "gold", "FIRST_STAR": "gold", "THREE_STARS": "gold", "STREAK_TOP": "gold", "FIRST_DATE": "gold",
    "DELUXE_DATE": "gold", "STAR_COLLECTOR": "gold",
    "FLAWLESS_SHIFT": "teal", "RESCUE": "teal", "CLEANUP": "teal", "FISH_STOPPED": "teal", "FISH_CAUGHT": "teal",
    "DOG_OUT": "teal", "KAREN_CALMED": "teal",
    "RED_CARD": "red", "BREAKER": "red", "LOCAL_KNOWLEDGE": "red",
    "OCEAN_FUND": "blue", "POOL_CRAWL": "blue", "GOLD_STANDARD": "blue",
}
N = 1024


def ground(kind):
    c0, c1, edge = KIND[kind]
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
    dx, dy = (xx - N / 2) / (N / 2), (yy - N / 2) / (N / 2)
    r = np.sqrt(dx * dx + dy * dy)
    ang = np.arctan2(dy, dx)
    rays = (np.sin(ang * 8 + 0.4) > 0).astype(np.float32)  # 16 rays, a touch lighter
    t = np.clip(r / 1.15, 0, 1)[..., None]
    base = np.array(c0, np.float32) * (1 - t) + np.array(c1, np.float32) * t
    base = base * (1 + 0.07 * rays[..., None] * (0.4 + 0.6 * t))
    vig = 1 - 0.18 * np.clip(r - 0.7, 0, 1)[..., None]
    img = Image.fromarray(np.clip(base * vig, 0, 255).astype(np.uint8), "RGB")
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, N - 1, N - 1], outline=edge, width=34)
    d.rectangle([34, 34, N - 35, N - 35], outline=tuple(int(v * 0.8 + 40) for v in c1), width=6)
    return img.convert("RGBA")


def subject(path, outline_col):
    im = Image.open(path).convert("RGBA")
    a = np.asarray(im.getchannel("A")).astype(np.float32) / 255
    solid = Image.fromarray(((a > 0.82) * 255).astype(np.uint8), "L")
    big = solid.filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.GaussianBlur(2.2))
    ol = Image.new("RGBA", im.size, outline_col + (255,))
    ol.putalpha(big)
    return im, ol


def make(api):
    kind = WHICH[api]
    g = ground(kind)
    im, ol = subject(os.path.join(SRC, api + ".png"), KIND[kind][2])
    # fill: the subject (solid pixels, not its shadow) is scaled to 80% of the frame's larger side and centred
    a = np.asarray(im.getchannel("A"))
    ys, xs = np.nonzero(a > 210)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    k = min(0.80 * N / max(x1 - x0, y1 - y0), 1.7)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2

    def fit(x):
        s2 = x.resize((round(N * k), round(N * k)), Image.LANCZOS)
        out = Image.new("RGBA", x.size, (0, 0, 0, 0))
        out.paste(s2, (round(N / 2 - cx * k), round(N / 2 - cy * k + 0.01 * N)))
        return out
    g.alpha_composite(fit(ol)); g.alpha_composite(fit(im))
    return g.convert("RGB")


def locked(img):
    a = np.asarray(img.convert("L")).astype(np.float32) / 255
    a = np.clip((a - 0.5) * 0.85 + 0.5, 0, 1) * 0.5 + 0.06
    return Image.fromarray(np.dstack([a * 255 * 0.96, a * 255 * 0.98, a * 255]).astype(np.uint8), "RGB")


def main():
    sheet = None
    if "--sheet" in sys.argv:
        sheet = sys.argv[sys.argv.index("--sheet") + 1]
    os.makedirs(OUT, exist_ok=True)
    apis = list(WHICH)
    missing = [a for a in apis if not os.path.exists(os.path.join(SRC, a + ".png"))]
    if missing:
        sys.exit("missing renders: %s" % missing)
    rows = []
    for a in apis:
        big = make(a)
        e = big.resize((256, 256), Image.LANCZOS)
        l = locked(big).resize((256, 256), Image.LANCZOS)
        e.save(os.path.join(OUT, "ach_%s.jpg" % a), quality=95, subsampling=0)
        l.save(os.path.join(OUT, "ach_%s_locked.jpg" % a), quality=95, subsampling=0)
        rows.append((a, e, l))
    for f in os.listdir(OUT):
        im = Image.open(os.path.join(OUT, f))
        assert im.size == (256, 256) and im.format == "JPEG", f
    print("wrote", len(rows) * 2, "icons to", OUT)
    if sheet:
        cols = 4
        cw, rh = 256 + 64 + 32 + 256 + 64 + 32 + 40, 276
        R = (len(rows) + cols - 1) // cols
        S = Image.new("RGB", (cols * cw // 2 * 2 // 2 * 1, 1), (0, 0, 0))
        S = Image.new("RGB", (2 * cw, ((len(rows) + 1) // 2) * rh), (27, 40, 56))
        d = ImageDraw.Draw(S)
        for i, (a, e, l) in enumerate(rows):
            x0, y0 = (i % 2) * cw + 10, (i // 2) * rh + 10
            x = x0
            for im in (e, l):
                for sz in (256, 64, 32):
                    S.paste(im.resize((sz, sz), Image.LANCZOS), (x, y0)); x += sz + 8
            d.text((x0, y0 + 258), a, fill=(220, 230, 240))
        S.save(sheet, quality=90)
        print("sheet", sheet)


main()
