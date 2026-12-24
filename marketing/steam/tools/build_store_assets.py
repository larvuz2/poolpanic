#!/usr/bin/python3
"""build_store_assets.py [--logo PNG] [--tight PNG] [--sheet PATH]

Lays the game's logo on the clean art layers and writes every finished store picture at Valve's exact sizes into
marketing/steam/store-assets/:
  capsule_header_920x430.png   capsule_small_462x174.png   capsule_main_1232x706.png   capsule_vertical_748x896.png
  library_capsule_600x900.png  library_header_920x430.png  library_logo_1280.png (transparent)
  library_hero_3840x1240.png/.jpg (the clean 3D render, no logo: Steam lays the logo itself)   page_background_1438x810.jpg
  contact_sheet.jpg
Layers (nothing here draws or generates anything): caps/art/c1-panic.jpg (wide key art), caps/art/c1-vertical-clean.png and
c1-library-clean.png (portrait, calm sky on top), store-assets/library_hero_3840x1240.png (made by tools/poster/studio.cjs +
hero-lib.js) and brand/logo-master.png (default --logo; read afresh on every run) and brand/logo-tight.png (default --tight,
for the small capsule: the lettering nearly fills it).
The logo never covers a face: for the wide capsules the key art is placed (scaled, shifted down under extended sky) so the
logo's rectangle clears the boxes in PROTECT (Waters, Carl, the dog, the swimmers, in the key art's own pixels); the portrait
art has its sky on top. Every output is checked (size, mode, no transparency, file type) and the script exits non-zero if not."""
import os, sys, argparse
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
STEAM = os.path.dirname(HERE)
ART = os.path.join(STEAM, "caps", "art")
OUT = os.path.join(STEAM, "store-assets")
BRAND = os.path.join(STEAM, "brand")

# Faces and heads that must stay clear of the logo, in c1-panic.jpg's own pixels (1840x1056): x0, y0, x1, y1
PROTECT = [
    (1140, 265, 1520, 572),  # Coach Waters' face: eyes, brows, moustache (the cap and hands may be overlapped or cropped)
    (480, 245, 665, 375),    # Carl's head, mid-cannonball
    (870, 715, 1070, 860),   # the dog's head
    (0, 700, 245, 940),      # the swimmer with the fish
    (395, 820, 575, 945),    # the swimmer under the splash
    (600, 725, 790, 835),    # the swimmer in the purple cap
]
KEY_W, KEY_H = 1840, 1056
SPECS = {  # name: size
    "capsule_header_920x430.png": (920, 430),
    "capsule_small_462x174.png": (462, 174),
    "capsule_main_1232x706.png": (1232, 706),
    "capsule_vertical_748x896.png": (748, 896),
    "library_capsule_600x900.png": (600, 900),
    "library_header_920x430.png": (920, 430),
    "library_hero_3840x1240.png": (3840, 1240),
    "library_hero_3840x1240.jpg": (3840, 1240),
    "page_background_1438x810.jpg": (1438, 810),
}


def die(msg):
    print("FAIL:", msg, file=sys.stderr)
    sys.exit(1)


def load_logo(path):
    if not os.path.exists(path):
        die("logo not found: %s" % path)
    im = Image.open(path).convert("RGBA")
    bb = im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    if not bb:
        die("logo %s is empty" % path)
    return im.crop(bb)


_LETTERS = {}


def letter_frac(logo):
    """The width of the lettering alone (yellow letters, the red sign) as a share of the whole logo, splashes left out."""
    key = id(logo)
    if key not in _LETTERS:
        a = np.asarray(logo).astype(np.int32)
        r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
        m = (al > 200) & (((r > 200) & (g > 140) & (b < 120)) | ((r > 170) & (g < 90) & (b < 90)))
        cols = np.nonzero(m.sum(axis=0) > 3)[0]
        _LETTERS[key] = (cols.max() - cols.min()) / logo.width if len(cols) else 0.85
    return _LETTERS[key]


def put_logo(canvas, logo, box, shadow=True):
    """Fit the logo inside box (x0, y0, x1, y1), centred, aspect kept; a soft navy shadow lifts it off the picture."""
    x0, y0, x1, y1 = [int(round(v)) for v in box]
    bw, bh = x1 - x0, y1 - y0
    k = min(bw / logo.width, bh / logo.height)
    lw, lh = max(1, round(logo.width * k)), max(1, round(logo.height * k))
    lg = logo.resize((lw, lh), Image.LANCZOS)
    px, py = x0 + (bw - lw) // 2, y0 + (bh - lh) // 2
    base = canvas.convert("RGBA")
    if shadow:
        a = lg.getchannel("A")
        pad = max(6, lw // 60)
        sh = Image.new("RGBA", (lw + 2 * pad, lh + 2 * pad), (0, 0, 0, 0))
        sh.paste((6, 24, 70, 255), (pad, pad), a)
        sh = sh.filter(ImageFilter.GaussianBlur(max(2, lw / 140)))
        sa = sh.getchannel("A").point(lambda v: int(v * 0.55))
        sh.putalpha(sa)
        base.alpha_composite(sh, (px - pad, py - pad + max(2, lh // 60)))
    base.alpha_composite(lg, (px, py))
    return base.convert("RGB"), (px, py, px + lw, py + lh)


def sky_extend(im, E):
    """Add E rows of sky above a picture (a gradient continued from its own top rows, smoothed across, deeper blue upward)."""
    if E <= 0:
        return im
    a = np.asarray(im.convert("RGB")).astype(np.float32)
    row = ndimage.gaussian_filter1d(a[: max(3, im.height // 90)].mean(axis=0), im.width / 18, axis=0, mode="nearest")
    deep = np.array([40, 122, 228], np.float32)
    t = (np.linspace(1, 0, E) ** 1.6)[:, None, None]
    ext = row[None] * (1 - 0.7 * t) + deep[None, None] * (0.7 * t)
    out = Image.new("RGB", (im.width, im.height + E))
    out.paste(Image.fromarray(np.clip(ext, 0, 255).astype(np.uint8)), (0, 0))
    # the picture fades in over its first rows so no cloud ends in a line
    ramp_h = max(6, im.height // 30)
    ramp = Image.fromarray((np.linspace(0, 255, ramp_h)[:, None] * np.ones((1, im.width))).astype(np.uint8))
    top = Image.fromarray(np.clip(np.repeat(ext[-1:], ramp_h, axis=0), 0, 255).astype(np.uint8))
    out.paste(top, (0, E))
    out.paste(im.crop((0, 0, im.width, ramp_h)), (0, E), ramp)
    out.paste(im.crop((0, ramp_h, im.width, im.height)), (0, E + ramp_h))
    return out


def paint_out_lamp(im):
    """The street lamp behind the cap, painted out (the sky either side continued across it) so a crop never shows half of it."""
    a = np.asarray(im).astype(np.float32).copy()
    x0, x1 = 1622, 1742
    for y in range(0, 128):
        l, r = a[y, x0 - 6:x0].mean(axis=0), a[y, x1:x1 + 6].mean(axis=0)
        t = np.linspace(0, 1, x1 - x0)[:, None]
        a[y, x0:x1] = l * (1 - t) + r * t
    for y in range(128, 172):
        row = a[y, 1670:1715]
        grey = (row.max(axis=1) - row.min(axis=1)) < 34
        l, r = a[y, 1664:1670].mean(axis=0), a[y, 1716:1722].mean(axis=0)
        for i in np.nonzero(grey)[0]:
            a[y, 1670 + i] = l * (1 - i / 45.0) + r * (i / 45.0)
    out = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    soft = out.crop((x0 - 8, 0, x1 + 8, 176)).filter(ImageFilter.GaussianBlur(2.5))
    m = Image.new("L", soft.size, 0)
    m.paste(255, (8, 0, soft.width - 8, 172))
    out.paste(soft, (x0 - 8, 0), m.filter(ImageFilter.GaussianBlur(3)))
    return out


def carl_cutout(src):
    """Carl, cut out of the key art's sky (he is mid-air against it): an RGBA picture of the cannonball."""
    box = (440, 210, 760, 560)
    c = src.crop(box)
    a = np.asarray(c).astype(np.float32)
    alpha = np.clip((62 - (a[..., 2] - a[..., 0])) / 26, 0, 1)
    solid = alpha > 0.5
    lab, n = ndimage.label(solid)
    if n:
        keep = lab == (1 + int(np.argmax(ndimage.sum(solid, lab, range(1, n + 1)))))
        keep = ndimage.binary_erosion(ndimage.binary_fill_holes(ndimage.binary_closing(keep, iterations=3)), iterations=1)
        alpha = ndimage.gaussian_filter(keep.astype(np.float32), 1.0)
    out = c.convert("RGBA")
    out.putalpha(Image.fromarray((np.clip(alpha, 0, 1) * 255).astype(np.uint8)))
    bb = out.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox()
    return out.crop(bb)


def remove_carl(src):
    """The key art without Carl: the sky either side continued across him row by row (he hangs in plain sky), softened."""
    a = np.asarray(src).astype(np.float32).copy()
    x0, x1 = 448, 728
    y0, y1 = 228, 566
    for y in range(y0, y1):
        l, r = a[y, x0 - 10:x0].mean(axis=0), a[y, x1:x1 + 10].mean(axis=0)
        t = np.linspace(0, 1, x1 - x0)[:, None]
        a[y, x0:x1] = l * (1 - t) + r * t
    out = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    soft = out.crop((x0 - 12, y0 - 12, x1 + 12, y1 + 12)).filter(ImageFilter.GaussianBlur(5))
    m = Image.new("L", soft.size, 0)
    m.paste(255, (12, 12, soft.width - 12, soft.height - 12))
    out.paste(soft, (x0 - 12, y0 - 12), m.filter(ImageFilter.GaussianBlur(8)))
    return out


def wide(W, H, logo, frac, kmul_opts=(1.0, 1.06, 1.12, 1.2, 1.3)):
    """The key art laid out for a wide capsule so that the lettering is `frac` of the width (letters alone, splashes left out)
    and the logo's whole rectangle clears every protected face. The art may be scaled up, shifted (the coach cropped on the right),
    and dropped under extended sky; the least change that fits wins. frac is lowered by 0.01 at a time only if nothing fits."""
    key0 = paint_out_lamp(Image.open(os.path.join(ART, "c1-panic.jpg")).convert("RGB"))
    key = key0
    carl_img = carl_cutout(key0)
    key_moved = remove_carl(key0)
    ar = logo.width / logo.height
    lf = letter_frac(logo)
    passes = [(frac - d / 100, True) for d in range(0, 3)] + [(frac - d / 100, False) for d in range(0, 16)]
    for f, carl_required in passes:
        lw = f * W / lf
        lh = lw / ar
        m = max(10, round(0.022 * W))
        r = (m, m, m + lw, m + lh)
        best = None
        for km in kmul_opts:
            k = W / KEY_W * km
            aw = KEY_W * k
            for t in (0.0, 0.25, 0.5, 0.75, 1.0):  # 0: art's left edge at the canvas's left; 1: its right edge at the right
                ox = (W - aw) * t
                for E in range(-150, int(H * 0.6), 3):
                    boxes = boxes_in(k, ox, E)
                    wf, cb = boxes[0], boxes[1]
                    if not carl_required:
                        boxes = [boxes[0]] + boxes[2:]
                    if wf[0] < 0 or wf[2] > W or wf[1] < 0 or wf[3] > H * 0.985:
                        continue
                    if carl_required and (cb[0] < 0 or cb[2] > W or cb[1] < 0 or cb[3] > H * 0.985):
                        continue
                    if r[3] + E * 0 > H * 0.7:
                        continue
                    pad = m * 0.5
                    if any(r[0] < b[2] + pad and r[2] > b[0] - pad and r[1] < b[3] + pad and r[3] > b[1] - pad for b in boxes if b is not None):
                        continue
                    score = abs(E) * 1.0 + (km - 1) * 120 + abs(t - 0.5) * 20
                    if best is None or score < best[0]:
                        best = (score, k, ox, E)
                    break
        if best:
            _, k, ox, E = best
            art = (key if carl_required else key_moved).resize((round(KEY_W * k), round(KEY_H * k)), Image.LANCZOS)
            x0 = int(round(-ox))
            if E >= 0:
                art = sky_extend(art, E)
                art = art.crop((x0, 0, x0 + W, H))
            else:
                art = art.crop((x0, -E, x0 + W, -E + H))
            assert art.size == (W, H), art.size
            out, rect = put_logo(art, logo, r)
            if not carl_required:
                # Carl, lifted out of his place, falls in under the name (the room he took is the name's)
                ch = min(0.4 * H, H - rect[3] - 12)
                cs = ch / carl_img.height
                cw, chh = round(carl_img.width * cs), round(carl_img.height * cs)
                face_x0 = boxes_in(k, ox, E)[0][0]
                cx = int(min(r[0] + (r[2] - r[0]) * 0.2, face_x0 - cw - 16))
                cy = int(min(H - chh - 6, rect[3] + 6))
                ci = carl_img.resize((cw, chh), Image.LANCZOS)
                o2 = out.convert("RGBA"); o2.alpha_composite(ci, (max(4, cx), cy)); out = o2.convert("RGB")
            if f < frac or not carl_required:
                print("note: %dx%d lettering %.0f%% of the width (wanted %.0f%%), Carl %s" % (W, H, f * 100, frac * 100, "where he was" if carl_required else "lifted out and set under the name"))
            return out, rect, boxes_in(k, ox, E)
    die("no layout keeps the logo off the faces for %dx%d" % (W, H))


def boxes_in(k, ox, top):
    return [(ox + x0 * k, top + y0 * k, ox + x1 * k, top + y1 * k) for (x0, y0, x1, y1) in PROTECT]


def portrait(path, W, H, logo, frac, y0=0.03, carl=None):
    """The portrait art with the logo's lettering `frac` of the width, centred on the calm sky at the top."""
    art = Image.open(path).convert("RGB").resize((W, H), Image.LANCZOS)
    lf = letter_frac(logo)
    lw = frac * W / lf
    lh = lw / (logo.width / logo.height)
    x0 = (W - lw) / 2
    box = (x0, H * y0, x0 + lw, H * y0 + lh)
    out, rect = put_logo(art, logo, box)
    return out, rect


def small(W, H, tight):
    """462x174: a gradient of the key art's own sky and water, and the tight logo nearly filling it."""
    a = np.zeros((H, W, 3), np.float32)
    top, mid, bot = np.array([48, 138, 238], np.float32), np.array([110, 204, 250], np.float32), np.array([36, 178, 226], np.float32)
    for y in range(H):
        t = y / (H - 1)
        a[y] = (top * (1 - t / 0.55) + mid * (t / 0.55)) if t < 0.55 else (mid * (1 - (t - 0.55) / 0.45) + bot * ((t - 0.55) / 0.45))
    img = Image.fromarray(a.astype(np.uint8))
    d = ImageDraw.Draw(img, "RGBA")
    rng = np.random.default_rng(3)
    for _ in range(26):  # bright drops, kept soft
        x, y, r = rng.uniform(0, W), rng.uniform(0, H), rng.uniform(2, 7)
        d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255, int(rng.uniform(30, 80))))
    img = img.filter(ImageFilter.GaussianBlur(0.6))
    out, rect = put_logo(img, tight, (8, 5, W - 8, H - 5))
    return out, rect


def page_background(W, H, hero_path):
    """A real still, the hero scene: blurred, darkened and tinted to the page's navy, brightest at the top, plain #0b1a2b at the
    bottom, nothing recognisable (a blur of about a ninth of the height) and nothing sharp behind the text column."""
    navy = np.array([11, 26, 43], np.float32)
    if not os.path.exists(hero_path):
        die("page background needs the hero render %s" % hero_path)
    hero = Image.open(hero_path).convert("RGB")
    cw = round(hero.height * W / H)
    x0 = (hero.width - cw) // 2
    im = hero.crop((x0, 0, x0 + cw, hero.height)).resize((W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(H / 9))
    a = np.asarray(im).astype(np.float32)
    lum = (a @ np.array([0.3, 0.59, 0.11], np.float32) / 255)[..., None]
    tint = np.array([34, 96, 150], np.float32) * (0.35 + 0.9 * lum) + a * 0.12
    yy = (np.arange(H, dtype=np.float32) / (H - 1))[:, None, None]
    fade = np.clip(1.0 - yy * 1.15, 0, 1) ** 1.3 * 0.9
    xx = (np.arange(W, dtype=np.float32) / (W - 1))[None, :, None]
    vig = 1 - 0.55 * np.clip(np.abs(xx - 0.5) * 2 - 0.2, 0, 1)
    out = navy + (tint - navy) * fade * vig
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


def check(path, size, exts):
    if not os.path.exists(path):
        die("not written: %s" % path)
    im = Image.open(path)
    if im.size != tuple(size):
        die("%s is %s, wanted %s" % (os.path.basename(path), im.size, size))
    if im.format not in exts:
        die("%s is %s, wanted %s" % (os.path.basename(path), im.format, exts))
    if os.path.basename(path).startswith("library_logo"):
        if im.mode != "RGBA":
            die("library logo must be RGBA")
    elif im.mode not in ("RGB", "L"):
        die("%s has mode %s (no transparency allowed)" % (os.path.basename(path), im.mode))
    if os.path.getsize(path) > 12 * 1024 * 1024:
        die("%s is over 12 MB" % os.path.basename(path))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--logo", default=os.path.join(BRAND, "logo-master.png"))
    ap.add_argument("--tight", default=None)
    ap.add_argument("--sheet", default=None)
    a = ap.parse_args()
    logo = load_logo(a.logo)
    tpath = a.tight or (os.path.join(BRAND, "logo-tight.png") if os.path.exists(os.path.join(BRAND, "logo-tight.png")) and a.logo == os.path.join(BRAND, "logo-master.png") else a.logo)
    tight = load_logo(tpath)
    print("logo", a.logo, logo.size, "| small capsule logo", tpath, tight.size)
    os.makedirs(OUT, exist_ok=True)
    for must in (os.path.join(ART, "c1-vertical-clean.png"), os.path.join(ART, "c1-library-clean.png"), os.path.join(ART, "c1-panic.jpg")):
        if not os.path.exists(must):
            die("missing layer %s (run tools/portrait_art.py)" % must)
    made = {}
    img, r, boxes = wide(920, 430, logo, 0.50); made["capsule_header_920x430.png"] = img
    made["library_header_920x430.png"] = img.copy()
    img, r2, _ = wide(1232, 706, logo, 0.48); made["capsule_main_1232x706.png"] = img
    img, _ = small(462, 174, tight); made["capsule_small_462x174.png"] = img
    img, _ = portrait(os.path.join(ART, "c1-vertical-clean.png"), 748, 896, logo, 0.80); made["capsule_vertical_748x896.png"] = img
    img, _ = portrait(os.path.join(ART, "c1-library-clean.png"), 600, 900, logo, 0.80); made["library_capsule_600x900.png"] = img
    for name, im in made.items():
        im.save(os.path.join(OUT, name), optimize=True)
    # the library logo: transparent, 1280 wide (Steam's limit is 1280x720)
    lw = 1280
    lg = logo.resize((lw, round(logo.height * lw / logo.width)), Image.LANCZOS)
    if lg.height > 720:
        lg = logo.resize((round(logo.width * 720 / logo.height), 720), Image.LANCZOS)
    lg.save(os.path.join(OUT, "library_logo_1280.png"), optimize=True)
    # the library hero: the clean render, copied as PNG and JPG (the logo is Steam's to lay)
    hero = os.path.join(OUT, "library_hero_3840x1240.png")
    if not os.path.exists(hero):
        die("library hero missing: %s (render it with tools/poster/studio.cjs, see README)" % hero)
    Image.open(hero).convert("RGB").save(os.path.join(OUT, "library_hero_3840x1240.jpg"), quality=93, subsampling=0)
    page_background(1438, 810, hero).save(os.path.join(OUT, "page_background_1438x810.jpg"), quality=92)
    # checks
    for name, size in SPECS.items():
        check(os.path.join(OUT, name), size, ("PNG",) if name.endswith("png") else ("JPEG",))
    lgim = Image.open(os.path.join(OUT, "library_logo_1280.png"))
    if lgim.width > 1280 or lgim.height > 720:
        die("library logo too big %s" % (lgim.size,))
    print("all %d pictures written and checked in %s" % (len(SPECS) + 1, OUT))
    # contact sheet: every picture, and the ones Steam shows small at the sizes it shows them
    def tile(n, wd, ht=None):
        im = Image.open(os.path.join(OUT, n)).convert("RGB")
        return im.resize((wd, ht or round(im.height * wd / im.width)), Image.LANCZOS)
    lg_over = Image.open(os.path.join(OUT, "library_hero_3840x1240.png")).convert("RGB")
    lw = 1000
    lgi = Image.open(os.path.join(OUT, "library_logo_1280.png")).convert("RGBA")
    lgi = lgi.resize((lw, round(lgi.height * lw / lgi.width)), Image.LANCZOS)
    lg_over = lg_over.convert("RGBA"); lg_over.alpha_composite(lgi, (90, 1240 - 70 - lgi.height)); lg_over = lg_over.convert("RGB")
    tiles = [tile("capsule_header_920x430.png", 460), tile("capsule_main_1232x706.png", 616),
             tile("capsule_header_920x430.png", 292, 136), tile("capsule_small_462x174.png", 231, 87), tile("capsule_small_462x174.png", 184, 69), tile("capsule_small_462x174.png", 120, 45),
             tile("capsule_small_462x174.png", 462), tile("capsule_vertical_748x896.png", 374), tile("capsule_vertical_748x896.png", 187, 224),
             tile("library_capsule_600x900.png", 300), tile("library_capsule_600x900.png", 150, 225), tile("page_background_1438x810.jpg", 360)]
    S = Image.new("RGB", (1500, 2400), (24, 32, 44))
    x = y = 12; rowh = 0
    for im in tiles:
        if x + im.width > 1488:
            x, y, rowh = 12, y + rowh + 12, 0
        S.paste(im, (x, y)); x += im.width + 12; rowh = max(rowh, im.height)
    hy = y + rowh + 12
    S.paste(lg_over.resize((1476, 477), Image.LANCZOS), (12, hy))
    S = S.crop((0, 0, 1500, hy + 477 + 12))
    S.save(os.path.join(OUT, "contact_sheet.jpg"), quality=90)
    if a.sheet:
        S.save(a.sheet, quality=90)

main()
