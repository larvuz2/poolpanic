#!/usr/bin/python3
"""build_app_icon.py: the game's icon from the studio render of Coach Waters' panicked face (face.png in the work folder, made by
tools/poster/studio.cjs with icons-lib.js's WATERS_FACE: cap, moustache, huge eyes, no mouth) on a splash-cyan ground with a thick
navy edge. Writes desktop/build/icon.png (1024, rounded transparent corners), store-assets/shortcut_icon_512.png,
shortcut_icon.ico (16 to 256, into the work folder: not a Steamworks upload) and app_icon_184.jpg (square, no transparency), and a strip of it at the sizes it is seen.
The work folder is store-assets/work, or $STORE_WORK."""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
STEAM = os.path.dirname(HERE)
ROOT = os.path.dirname(os.path.dirname(STEAM))
OUT = os.path.join(STEAM, "store-assets")
WORK = os.environ.get("STORE_WORK", os.path.join(OUT, "work"))
N = 1024
CYAN, CYAN_LIGHT, NAVY = (25, 177, 248), (120, 220, 255), (2, 39, 99)


def ground(rounded):
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
    r = np.sqrt(((xx - N * 0.45) / N) ** 2 + ((yy - N * 0.4) / N) ** 2)
    t = np.clip(r / 0.8, 0, 1)[..., None]
    a = np.array(CYAN_LIGHT, np.float32) * (1 - t) + np.array(CYAN, np.float32) * t
    ang = np.arctan2(yy - N / 2, xx - N / 2)
    a *= 1 + 0.05 * (np.sin(ang * 6) > 0)[..., None]
    img = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).convert("RGBA")
    rad = int(N * 0.2) if rounded else 0
    edge = 64
    mask = Image.new("L", (N, N), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, N - 1, N - 1], rad, fill=255)
    ring = Image.new("L", (N, N), 0)
    ImageDraw.Draw(ring).rounded_rectangle([0, 0, N - 1, N - 1], rad, fill=255)
    ImageDraw.Draw(ring).rounded_rectangle([edge, edge, N - 1 - edge, N - 1 - edge], max(0, rad - edge), fill=0)
    img.paste(Image.new("RGBA", (N, N), NAVY + (255,)), (0, 0), ring)
    img.putalpha(mask)
    return img


def face():
    """The head and shoulders of the render (the raised arms cropped away), as a picture and its solid mask."""
    f = Image.open(os.path.join(WORK, "face.png")).convert("RGBA").crop((262, 95, 690, 700))
    a = np.asarray(f.getchannel("A")).astype(np.float32) / 255
    solid = Image.fromarray(((a > 0.82) * 255).astype(np.uint8))
    return f, solid


def make(rounded=True):
    g = ground(rounded)
    f, solid = face()
    inner = N - 2 * 64
    k = min(1.0 * inner / f.width, 0.97 * inner / f.height)
    sz = (round(f.width * k), round(f.height * k))
    f2, s2 = f.resize(sz, Image.LANCZOS), solid.resize(sz, Image.LANCZOS)
    ol = Image.new("RGBA", sz, NAVY + (255,))
    ol.putalpha(s2.filter(ImageFilter.MaxFilter(25)).filter(ImageFilter.GaussianBlur(2)))
    f2.putalpha(s2.filter(ImageFilter.GaussianBlur(0.8)))  # the render's soft shadow stays out of the icon
    layer = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    px, py = (N - sz[0]) // 2, N - 64 - sz[1] + 28  # shoulders run off the bottom edge
    layer.alpha_composite(ol, (px, py)); layer.alpha_composite(f2, (px, py))
    # the navy edge is drawn over whatever reaches it
    m = Image.new("L", (N, N), 0)
    rad = int(N * 0.2) if rounded else 0
    ImageDraw.Draw(m).rounded_rectangle([64, 64, N - 65, N - 65], max(0, rad - 64), fill=255)
    la = layer.getchannel("A"); la = Image.fromarray((np.minimum(np.asarray(la), np.asarray(m))).astype(np.uint8))
    layer.putalpha(la)
    g.alpha_composite(layer)
    return g


def main():
    if not os.path.exists(os.path.join(WORK, "face.png")):
        raise SystemExit("FAIL: %s/face.png missing (render it, see README)" % WORK)
    icon = make(True)
    os.makedirs(os.path.join(ROOT, "desktop", "build"), exist_ok=True)
    icon.save(os.path.join(ROOT, "desktop", "build", "icon.png"), optimize=True)
    icon.resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, "shortcut_icon_512.png"), optimize=True)
    icon.save(os.path.join(WORK, "shortcut_icon.ico"), sizes=[(s, s) for s in (16, 24, 32, 48, 64, 128, 256)])
    make(False).convert("RGB").resize((184, 184), Image.LANCZOS).save(os.path.join(OUT, "app_icon_184.jpg"), quality=95, subsampling=0)
    for p, s in ((os.path.join(ROOT, "desktop", "build", "icon.png"), (1024, 1024)), (os.path.join(OUT, "shortcut_icon_512.png"), (512, 512)), (os.path.join(OUT, "app_icon_184.jpg"), (184, 184))):
        assert Image.open(p).size == s, p
    strip = Image.new("RGBA", (860, 280), (28, 40, 56, 255))
    x = 10
    for s in (256, 128, 64, 48, 32, 24, 16):
        strip.alpha_composite(icon.resize((s, s), Image.LANCZOS), (x, 10)); x += s + 12
    strip.convert("RGB").save(os.path.join(WORK, "icon-strip.png"))
    print("icon written")


main()
