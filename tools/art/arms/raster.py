# A small triangle rasteriser for the arm painter: attributes over triangles into a picture, nearest first.
import numpy as np


def raster(xy, z, attrs, w, h):
    """xy (n,3,2) in pixels, z (n,3) smaller is nearer, attrs (n,3,k). Returns (picture (h,w,k), depth, mask)."""
    out = np.zeros((h, w, attrs.shape[2]), np.float32)
    depth = np.full((h, w), np.inf, np.float32)
    for t in range(len(xy)):
        (x0, y0), (x1, y1), (x2, y2) = xy[t]
        d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
        if abs(d) < 1e-12:
            continue
        lx, hx = max(int(min(x0, x1, x2)), 0), min(int(max(x0, x1, x2)) + 1, w)
        ly, hy = max(int(min(y0, y1, y2)), 0), min(int(max(y0, y1, y2)) + 1, h)
        if lx >= hx or ly >= hy:
            continue
        X, Y = np.meshgrid(np.arange(lx, hx) + 0.5, np.arange(ly, hy) + 0.5)
        a = ((y1 - y2) * (X - x2) + (x2 - x1) * (Y - y2)) / d
        b = ((y2 - y0) * (X - x2) + (x0 - x2) * (Y - y2)) / d
        c = 1 - a - b
        inside = (a >= -1e-5) & (b >= -1e-5) & (c >= -1e-5)
        zz = a * z[t, 0] + b * z[t, 1] + c * z[t, 2]
        win = inside & (zz < depth[ly:hy, lx:hx])
        if not win.any():
            continue
        depth[ly:hy, lx:hx][win] = zz[win]
        v = a[..., None] * attrs[t, 0] + b[..., None] * attrs[t, 1] + c[..., None] * attrs[t, 2]
        out[ly:hy, lx:hx][win] = v[win]
    return out, depth, np.isfinite(depth)
