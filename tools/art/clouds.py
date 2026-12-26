# The painted clouds of the sky dome (scene/sky.mjs) from an image model's strip of white clouds on black (art pass, 26 December 2026).
#   python3 tools/art/clouds.py strip.png dist/assets/sky/clouds.webp
# The two ends are cross-faded into each other so that the strip goes all round, the black becomes see-through, and what is left is
# the cloud's own light and shade (the sky's colours of the hour are put on it by the shader).
import sys
import numpy as np
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
a = np.asarray(Image.open(src).convert("L")).astype(np.float32) / 255.0
h, w = a.shape
a = a[int(h * 0.12) : int(h * 0.94), :]  # (the clouds, down to the horizon)
over = w // 10
t = np.linspace(0.0, 1.0, over, dtype=np.float32)
t = t * t * (3 - 2 * t)
body = a[:, : w - over].copy()
body[:, :over] = a[:, w - over :] * (1 - t) + a[:, :over] * t
alpha = np.clip((body - 0.03) / 0.27, 0, 1)
alpha = alpha * alpha * (3 - 2 * alpha)
shade = np.clip(body / np.maximum(alpha, 0.25), 0, 1)
shade[alpha < 0.01] = 0.8
grey = Image.fromarray((shade * 255 + 0.5).astype(np.uint8), "L")
mask = Image.fromarray((alpha * 255 + 0.5).astype(np.uint8), "L")
Image.merge("RGBA", (grey, grey, grey, mask)).resize((2048, 512), Image.LANCZOS).save(out, "WEBP", quality=86, method=6, alpha_quality=92)
