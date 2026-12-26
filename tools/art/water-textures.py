# The two pictures the water is drawn with (dist/assets/water/), made here so that they can be made again (25 December 2026):
#   caustics.webp  512x512, tileable: the web of light under water. A periodic wave field is made, rays of sunlight are refracted
#                  through it onto a floor, and where they gather is bright. Red, green and blue are refracted a little differently
#                  (dispersion), so the lines have faint coloured edges.
#   surface.webp   512x512, tileable: R and G the surface's slopes (ripples, for the normal), B a lace of foam.
# Run with /usr/bin/python3 (numpy, PIL):  /usr/bin/python3 tools/art/water-textures.py
import os
import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), "..", "..", "dist", "assets", "water")
rng = np.random.default_rng(11)


def periodic_field(n, peak, width, falloff=0.0):
    """A random height field that repeats: its spectrum a ring round `peak` cycles a tile."""
    kx = np.fft.fftfreq(n, 1.0 / n)
    KX, KY = np.meshgrid(kx, kx)
    k = np.hypot(KX, KY)
    amp = np.exp(-(((k - peak) / width) ** 2))
    if falloff:
        amp += falloff * np.where(k > peak, (peak / np.maximum(k, 1)) ** 2.6, 0) * (k < n / 6)
    amp[0, 0] = 0
    spec = amp * np.exp(2j * np.pi * rng.random((n, n)))
    h = np.real(np.fft.ifft2(spec))
    return h / h.std()


def upsample(h, n):
    """A periodic field at `n` points, by padding its spectrum (smooth, and still periodic)."""
    m = h.shape[0]
    S = np.fft.fftshift(np.fft.fft2(h))
    P = np.zeros((n, n), complex)
    a = (n - m) // 2
    P[a : a + m, a : a + m] = S
    return np.real(np.fft.ifft2(np.fft.ifftshift(P))) * (n / m) ** 2


def gradient(h):
    """Slopes of a periodic field, per tile width."""
    n = h.shape[0]
    k = np.fft.fftfreq(n, 1.0 / n) * 2j * np.pi
    H = np.fft.fft2(h)
    return np.real(np.fft.ifft2(H * k[None, :])), np.real(np.fft.ifft2(H * k[:, None]))


def splat(px, py, n):
    g = np.zeros((n, n))
    x, y = (px.ravel() * n) % n, (py.ravel() * n) % n
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - x0, y - y0
    for dx, dy, w in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)):
        np.add.at(g, ((y0 + dy) % n, (x0 + dx) % n), w)
    return g


def caustics():
    N, R = 512, 1536
    h = upsample(periodic_field(128, 4.6, 1.5), R)
    gx, gy = gradient(h)
    u = (np.arange(R) + 0.5) / R
    X, Y = np.meshgrid(u, u)
    # the focal length: chosen so that the strongest ripples just cross over (the sharpest web)
    curv = np.abs(gradient(gx)[0] + gradient(gy)[1])
    d = 1.0 / np.percentile(curv, 78)
    out = []
    for k in (0.955, 1.0, 1.05):
        g = splat(X + gx * d * k, Y + gy * d * k, N) * (N * N) / (R * R)
        # a little soft, so the thinnest lines survive the mips
        G = np.fft.fft2(g)
        f = np.fft.fftfreq(N)
        FX, FY = np.meshgrid(f, f)
        g = np.real(np.fft.ifft2(G * np.exp(-2 * (np.pi * 1.1) ** 2 * (FX**2 + FY**2))))
        out.append(g)
    g = np.stack(out, -1)
    # light gathered to lines: 0 where thin, 1 at a bright knot
    g = np.clip((g - 0.85) / 2.3, 0, 1) ** 0.9
    print("caustics mean", g.mean(), "p95", np.percentile(g, 95))
    Image.fromarray((g * 255 + 0.5).astype(np.uint8), "RGB").save(
        os.path.join(OUT, "caustics.webp"), quality=92, method=6
    )


def foam_lace(n, cells, warp):
    u = (np.arange(n) + 0.5) / n
    X, Y = np.meshgrid(u, u)
    X = (X + warp[0]) % 1
    Y = (Y + warp[1]) % 1
    pts = rng.random((cells * cells, 2))
    d1 = np.full((n, n), 9.0)
    d2 = np.full((n, n), 9.0)
    for px, py in pts:
        dx = np.abs(X - px)
        dy = np.abs(Y - py)
        d = np.hypot(np.minimum(dx, 1 - dx), np.minimum(dy, 1 - dy)) * cells
        nearer = d < d1
        d2 = np.where(nearer, d1, np.minimum(d2, d))
        d1 = np.where(nearer, d, d1)
    return np.clip(1 - (d2 - d1) / 0.28, 0, 1)


def surface():
    N = 512
    h = upsample(periodic_field(256, 7.0, 3.5, 0.35), N)
    gx, gy = gradient(h)
    s = max(np.percentile(np.abs(gx), 99.3), np.percentile(np.abs(gy), 99.3))
    warp = [periodic_field(N, 5, 3) * 0.018, periodic_field(N, 5, 3) * 0.018]
    lace = np.maximum(foam_lace(N, 11, warp), 0.75 * foam_lace(N, 23, warp))
    blot = periodic_field(N, 6, 4)
    lace = np.clip(lace * (0.75 + 0.3 * blot) + np.clip(blot - 1.2, 0, 1) * 0.6, 0, 1)
    img = np.stack([0.5 + 0.5 * np.clip(gx / s, -1, 1), 0.5 + 0.5 * np.clip(gy / s, -1, 1), lace], -1)
    Image.fromarray((img * 255 + 0.5).astype(np.uint8), "RGB").save(
        os.path.join(OUT, "surface.webp"), quality=94, method=6
    )


caustics()
surface()
for f in ("caustics.webp", "surface.webp"):
    print(f, os.path.getsize(os.path.join(OUT, f)) // 1024, "KB")
