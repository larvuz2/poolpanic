"""Sharp logo master: 4x upscale of brand/logo.webp (recraft crisp) with the transparency rebuilt from the original's own alpha.
usage: python3 logo_master.py  -> brand/logo-master.png (2560 wide, transparent), brand/logo-compare.png"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
import fal
from PIL import Image, ImageFilter
import numpy as np
B = os.path.dirname(__file__) + "/../../brand/"
W = os.path.dirname(__file__) + "/../work/"
src = Image.open(B + "logo.webp").convert("RGBA")
flat = Image.new("RGBA", src.size, (255, 255, 255, 255)); flat.alpha_composite(src)
flat.convert("RGB").save(W + "logo_flat.png")
if not os.path.exists(W + "logo_up_raw.png"):
    r = fal.run("fal-ai/recraft/upscale/crisp", {"image_url": fal.data_uri(W + "logo_flat.png")})
    fal.download(r["image"]["url"], W + "logo_up_raw.png")
up = Image.open(W + "logo_up_raw.png").convert("RGB")
size = (2560, round(2560 * src.height / src.width))
rgb = up.resize(size, Image.LANCZOS)
# alpha: the original's, upscaled smoothly, then pushed to a crisp edge
a = src.getchannel("A").resize(size, Image.BICUBIC).filter(ImageFilter.GaussianBlur(1.2))
a = np.array(a).astype(np.float32) / 255
a = np.clip((a - 0.5) * 3.2 + 0.5, 0, 1)
out = rgb.convert("RGBA"); out.putalpha(Image.fromarray((a * 255).astype(np.uint8)))
out.save(B + "logo-master.png", optimize=True)
# side by side on the deep-pool navy
bg = (9, 43, 56, 255)
cmp = Image.new("RGBA", (2560, 740 + 20), bg)
o = Image.new("RGBA", (640, 371), bg); o.alpha_composite(src); o = o.resize((1280, 742), Image.NEAREST)
n = Image.new("RGBA", size, bg); n.alpha_composite(out); n = n.resize((1280, 742), Image.LANCZOS)
cmp.paste(o, (0, 0)); cmp.paste(n, (1280, 0)); cmp.convert("RGB").save(W + "logo-compare.png")
print("ok", out.size)
