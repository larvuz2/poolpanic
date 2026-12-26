# Step 4, for the three coaches whose source meshes came with torn collars (Storm, Marsh, Fontaine): the shards round the neck are pressed flat
# into a smooth shirt (and its skin weights evened, which is what made them stand out in a pose), a proper polo collar is built over it, the cord is
# hung again from under it, and only what was touched is painted again. Fontaine's torn left cuff takes her right one's weights and paint.
#   /usr/bin/python3 tools/art/people/collar.py NAME [IN.glb] [OUT.glb]     (run once, on paint.py's GLB: not on its own output)
import io, os, sys
import numpy as np
from PIL import Image
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import binary_dilation, distance_transform_edt
from scipy.sparse import coo_matrix, diags
from scipy.sparse.csgraph import connected_components
from scipy.sparse.linalg import spsolve
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from glb import GLB

# Angles are seen from a pivot inside the top of the chest (x 0, `pivot` = height and depth): th round from the front, el up.
#   th        where the two curves below are given (degrees; mirrored on the other side)
#   neck      el of the neckline: above it is skin, below it shirt (its dip at the front is the V)
#   edge      el of the collar's outer edge; `open` the half gap in front at the neckline and at the points
#   trim      polygons seen from the front (x, y metres) painted in the collar's colour below the neckline (a placket)
#   chest     a box (half width, lowest y, highest y) of the front also pressed smooth (what poked out under the whistle)
#   wipe      a box of the back (x0, x1, y0, y1) where stray specks become shirt
COACHES = {
    "storm": dict(
        pivot=(1.27, -0.019), th=(0, 20, 45, 90, 135, 180), neck=(-3, 11, 25, 37, 50, 53), edge=(-13, -12, 3, 22, 32, 34),
        open=(5, 27), collar=(170, 196, 66), shirt=(40, 37, 31), chest=(0.075, 1.04, 1.25),
        trim=[[(-0.020, 1.30), (0.020, 1.30), (0.016, 1.190), (-0.016, 1.190)]], wipe=(-0.30, -0.02, 1.05, 1.27), dent=(-0.166, 1.223, -0.22),
    ),
    "marsh": dict(
        pivot=(1.12, 0.004), th=(0, 20, 45, 90, 135, 180), neck=(20, 41, 47, 50, 50, 49), edge=(6, 7, 18, 35, 35, 34),
        open=(6, 27), collar=(214, 96, 37), lift=1.3, shirt=(45, 78, 50), chest=(0.12, 0.99, 1.14), reach=0.08,
        trim=[[(-0.070, 1.215), (0.070, 1.215), (0.022, 1.125), (0.022, 1.075), (-0.022, 1.075), (-0.022, 1.125)]],
    ),
    "fontaine": dict(
        pivot=(1.07, 0.05), th=(0, 20, 45, 90, 135, 180), neck=(6, 20, 46, 57, 57, 52), edge=(1, -2, 14, 33, 37, 34),
        open=(7, 28), collar=(130, 185, 150), shirt=(99, 48, 128), chest=(0.05, 0.98, 1.05), trim=[], cuff=True,
    ),
}


def weld(P):
    key = np.round(P * 2e4).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    return first, inv.ravel()


def adjacency(F, n):
    a, b = F[:, [0, 1, 2]].ravel(), F[:, [1, 2, 0]].ravel()
    A = coo_matrix((np.ones(len(a) * 2), (np.r_[a, b], np.r_[b, a])), shape=(n, n)).tocsr()
    A.data[:] = 1
    return A


def vertex_normals(Q, F):
    fn = np.cross(Q[F[:, 1]] - Q[F[:, 0]], Q[F[:, 2]] - Q[F[:, 0]])
    N = np.zeros_like(Q)
    for k in range(3):
        np.add.at(N, F[:, k], fn)
    return N / (np.linalg.norm(N, axis=1)[:, None] + 1e-20)


def cast(Q, F, O, D):
    """The first triangle each ray meets: distance, triangle and barycentrics (triangle -1 where none)."""
    a = Q[F[:, 0]]
    e1, e2 = Q[F[:, 1]] - a, Q[F[:, 2]] - a
    T, FI, B = np.full(len(O), np.inf), np.full(len(O), -1), np.zeros((len(O), 3))
    for i, (o, d) in enumerate(zip(O, D)):
        p = np.cross(d, e2)
        det = (e1 * p).sum(1)
        inv = 1 / np.where(np.abs(det) > 1e-14, det, np.inf)
        s = o - a
        u = (s * p).sum(1) * inv
        q = np.cross(s, e1)
        v = (q @ d) * inv
        t = (e2 * q).sum(1) * inv
        hit = np.nonzero((inv != 0) & (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6) & (t > 1e-5))[0]
        if len(hit):
            k = hit[np.argmin(t[hit])]
            T[i], FI[i], B[i] = t[k], k, (1 - u[k] - v[k], u[k], v[k])
    return T, FI, B


class Coach:
    def __init__(self, name, path):
        self.name, self.who = name, COACHES[name]
        self.g = GLB(path)
        prim = self.g.body()
        d = {k: self.g.array(v) for k, v in prim["attributes"].items()}
        self.P, self.N = d["POSITION"].astype(float), d["NORMAL"].astype(float)
        self.UV = d["TEXCOORD_0"].astype(float)
        self.F = self.g.array(prim["indices"]).reshape(-1, 3).astype(np.int64)
        self.names, self.at = self.g.joints()
        self.W = np.zeros((len(self.P), len(self.names)))
        for k in range(4):
            np.add.at(self.W, (np.arange(len(self.P)), d["JOINTS_0"][:, k].astype(int)), d["WEIGHTS_0"][:, k])
        self.first, self.inv = weld(self.P)
        self.Q, self.QW = self.P[self.first].copy(), self.W[self.first].copy()
        self.Fw = self.inv[self.F]
        self.A = adjacency(self.Fw, len(self.Q))
        self.label = connected_components(self.A, directed=False)[1]
        self.main = self.label == np.bincount(self.label).argmax()
        self.maps = [np.asarray(self.g.image(i), np.float32) / 255 for i in range(3)]  # colour, normal, occlusion/roughness/material
        y, z = self.who["pivot"]
        self.pivot = np.array([0.0, y, z])
        th = np.array(self.who["th"], float)
        both = np.r_[-th[::-1][:-1], th]
        self.neck = PchipInterpolator(both, np.r_[self.who["neck"][::-1][:-1], self.who["neck"]])
        self.edge = PchipInterpolator(both, np.r_[self.who["edge"][::-1][:-1], self.who["edge"]])
        self.hair = self.find_hair()
        self.added = []  # (positions, normals, uv, weights, triangles) of what is built

    def find_hair(self):
        """The vertices of the hair that hangs round the nape (dark and warm; Storm's is cropped close): it is left exactly as it is."""
        if self.name == "storm":
            return np.zeros(len(self.Q), bool)
        S = self.maps[0].shape[0]
        at = np.clip((self.UV * S).astype(int), 0, S - 1)
        v = self.maps[0][at[:, 1], at[:, 0]]
        dark = ((v.max(1) < 0.34) & (v[:, 0] >= v[:, 1]) & (v[:, 2] <= v[:, 0] * 1.1)) | (v.max(1) < 0.2)
        share = np.bincount(self.inv, dark, len(self.Q)) / np.bincount(self.inv, minlength=len(self.Q))
        th, el, _ = self.angles(self.Q)
        hair = self.main & (share > 0.5) & (np.abs(th) > 50) & (el > self.edge(th))
        print(self.name, "hair vertices left alone:", int(hair.sum()))
        return hair

    def joint(self, name):
        return self.names.index(name)

    def angles(self, P):
        v = P - self.pivot
        r = np.linalg.norm(v, axis=1)
        return np.degrees(np.arctan2(v[:, 0], v[:, 2])), np.degrees(np.arcsin(np.clip(v[:, 1] / (r + 1e-12), -1, 1))), r

    # ---- the shards pressed flat ----------------------------------------------------------------------------------
    def smooth(self):
        Q, who = self.Q, self.who
        th, el, r = self.angles(Q)
        self.still_chest()
        head = self.QW[:, [self.joint(n) for n in ("Head", "head_end", "headfront")]].sum(1)
        low = np.minimum(self.edge(th), self.neck(th) - 8)
        free = self.main & (el > low - 13) & (el < self.neck(th) + 6) & (r < 0.30) & (np.abs(Q[:, 0]) < 0.20) & (head < 0.6) & ~self.hair
        w, lo, hi = who["chest"]
        free |= self.main & (np.abs(Q[:, 0]) < w) & (Q[:, 1] > lo) & (Q[:, 1] < hi) & (Q[:, 2] > self.pivot[2] + 0.04) & (head < 0.3)
        if "dent" in who:  # (the nick under the speck on Storm's back)
            free |= self.main & (np.linalg.norm(Q - who["dent"], axis=1) < 0.03)
        n = len(Q)
        deg = np.asarray(self.A.sum(1)).ravel()
        L = (diags(deg) - self.A).tocsr()
        fixed = ~free
        i, j = np.nonzero(free)[0], np.nonzero(fixed)[0]
        # positions: the smoothest surface that meets what is round it, its slope too (a thin plate); weights: an even spread (a membrane)
        B = (L.T @ diags(1 / np.maximum(deg, 1)) @ L).tocsr()
        Bi = B[i]
        self.Q[i] = spsolve(Bi[:, i].tocsc(), -(Bi[:, j] @ Q[j]))
        Li = L[i]
        W = spsolve(Li[:, i].tocsc(), -(Li[:, j] @ self.QW[j]))
        self.QW[i] = np.clip(np.asarray(W.todense() if hasattr(W, "todense") else W), 0, 1)
        self.free = free
        moved = free[self.inv]
        self.P[moved], self.W[moved] = self.Q[self.inv[moved]], self.QW[self.inv[moved]]
        near = free | (np.asarray(self.A @ free.astype(float)).ravel() > 0)
        normals = vertex_normals(self.Q, self.Fw)
        self.N[near[self.inv]] = normals[self.inv[near[self.inv]]]
        self.QN = normals
        self.pressed_Q, self.pressed_F = self.Q.copy(), self.Fw[self.main[self.Fw[:, 0]]]  # (rays read this, whatever is taken out later)
        print(self.name, "pressed flat:", len(i), "vertices")

    def still_chest(self):
        """The trunk (and the whistle on it) moves with the spine and the shoulders, not with an arm or the hips: an arm coming down pulled
        wedges of shirt out from under the whistle and through the collar."""
        P = self.P
        trunk = (P[:, 1] > self.pivot[1] - 0.33) & (P[:, 1] < self.pivot[1] + 0.3)
        keep = np.where(trunk, np.clip((np.abs(P[:, 0]) - 0.13) / 0.06, 0, 1), 1.0)
        for n in ("LeftArm", "RightArm", "Hips"):
            j = self.joint(n)
            lost = self.W[:, j] * (1 - keep)
            self.W[:, j] -= lost
            self.W[:, self.joint("Spine02")] += lost
        self.QW = self.W[self.first]

    # ---- Fontaine's left cuff: her right one's, mirrored -----------------------------------------------------------
    def cuff(self):
        swap = [self.names.index(n.replace("Left", "Right")) if "Left" in n else self.names.index(n.replace("Right", "Left")) for n in self.names]
        x = self.P[:, 0]
        right = np.nonzero((x < -0.15) & (x > -0.40))[0]
        left = np.nonzero((x > 0.17) & (x < 0.36))[0]
        mirrored = self.P[right] * [-1, 1, 1]
        d, k = cKDTree(mirrored).query(self.P[left], k=6)
        w = 1 / (d + 0.002) ** 2
        got = (self.W[right[k]] * w[..., None]).sum(1) / w.sum(1)[:, None]
        ease = np.clip((self.P[left, 0] - 0.17) / 0.04, 0, 1)[:, None]
        self.W[left] = self.W[left] * (1 - ease) + got[:, swap] * ease
        self.QW = self.W[self.first]

    # ---- the collar ----------------------------------------------------------------------------------------------
    def surface(self, th, el):
        """The pressed surface at these angles from the pivot: point, normal, weights."""
        t, e = np.radians(th), np.radians(el)
        D = np.stack([np.sin(t) * np.cos(e), np.sin(e), np.cos(t) * np.cos(e)], 1)
        F = self.pressed_F
        T, FI, B = cast(self.pressed_Q, F, np.tile(self.pivot, (len(D), 1)), D)
        assert (FI >= 0).all(), "a ray missed the body"
        P = self.pivot + T[:, None] * D
        N = np.einsum("ij,ijk->ik", B, self.QN[F[FI]])
        N /= np.linalg.norm(N, axis=1)[:, None]
        N[(N * D).sum(1) < 0] *= -1
        W = np.einsum("ij,ijk->ik", B, self.QW[F[FI]])
        return P, N, W

    # the collar's cross section, a closed loop: (how far from the neckline to the outer edge, how far off the shirt in metres, shade)
    LOOP = [(0.02, 0.0010, 0.62), (-0.04, 0.0095, 0.80), (0.10, 0.0145, 1.06), (0.28, 0.0125, 1.00), (0.46, 0.0110, 0.99), (0.64, 0.0100, 0.99),
            (0.82, 0.0092, 0.98), (0.98, 0.0082, 1.04), (1.035, 0.0062, 0.94), (0.97, 0.0038, 0.60), (0.45, 0.0022, 0.50)]

    def collar(self, block, sections=34):
        inner, point = self.who["open"]
        loop, m = self.LOOP, len(self.LOOP)
        u = np.linspace(0, 1, sections)
        u = 0.5 - 0.5 * np.cos(np.pi * u) * 0.35 - (0.5 - u) * 0.65  # (closer together at the two points)
        th, el = np.zeros((sections, m)), np.zeros((sections, m))
        for k, (w, _, _) in enumerate(loop):
            a = inner + (point - inner) * np.clip(w, 0, 1)
            th[:, k] = (a + u * (360 - 2 * a) + 180) % 360 - 180
            el[:, k] = self.neck(th[:, k]) + (self.edge(th[:, k]) - self.neck(th[:, k])) * w
        P, N, W = self.surface(th.ravel(), el.ravel())
        P, N, W = P.reshape(sections, m, 3), N.reshape(sections, m, 3), W.reshape(sections, m, -1)
        # even out what the rays read off single triangles, so the edge is one clean curve
        for _ in range(16):
            for X in (P, N, W):
                X[1:-1] = X[1:-1] * 0.5 + (X[:-2] + X[2:]) * 0.25
        N /= np.linalg.norm(N, axis=2)[..., None]
        out = N.copy()
        P = P + N * np.array([h for _, h, _ in loop])[None, :, None] * self.who.get("lift", 1.0)
        head = [self.joint(n) for n in ("Head", "head_end", "headfront")]
        W[..., self.joint("neck")] += W[..., head].sum(-1)
        W[..., head] = 0
        # (one set of weights across each section, or a pose pushes the leaf's underside through its top)
        for n in ("LeftArm", "RightArm", "Hips"):
            W[..., self.joint("Spine02")] += W[..., self.joint(n)]
            W[..., self.joint(n)] = 0
        W = np.repeat(W[:, 4:5], m, axis=1)
        self.sink(P, out, W)
        x0, y0, bw, bh = block
        V = P.reshape(-1, 3)
        uv = np.stack([x0 + 4 + np.tile(np.r_[u][:, None], (1, m)).ravel() * (bw - 8), y0 + 4 + np.tile(np.arange(m) / (m - 1), sections) * (bh - 8)], 1)
        tris = []
        for s in range(sections - 1):
            for k in range(m):
                a, b, c, d = s * m + k, s * m + (k + 1) % m, (s + 1) * m + (k + 1) % m, (s + 1) * m + k
                tris += [(a, b, c), (a, c, d)]
        for s, flip in ((0, True), (sections - 1, False)):  # the two ends closed
            for k in range(1, m - 1):
                t = (s * m, s * m + k, s * m + k + 1)
                tris.append(t if flip else t[::-1])
        T = np.array(tris)
        # outward: the top of the leaf must face away from the body
        f = T[2 * 3 + (sections // 2) * m * 2]
        if np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]]) @ N[sections // 2, 4] < 0:
            T = T[:, ::-1]
        VN = vertex_normals(V, T)
        self.added.append((V, VN, uv / self.size, W.reshape(sections * m, -1), T))
        # the block's pictures: the collar's flat colour with the other coaches' soft shading
        shade = np.interp(np.linspace(0, 1, bh - 8), np.linspace(0, 1, m), [s for _, _, s in loop])
        shade = np.pad(shade, 4, mode="edge")[:, None, None]
        colour = np.clip(np.tile(self.collar_colour, (bh, bw, 1)) * (0.25 + 0.75 * shade), 0, 1)
        self.fill(block, colour, (0.25 + 0.75 * np.clip(shade, 0, 1)), 0.86, 0.66)
        print(self.name, "collar:", len(T), "triangles")
        return P

    def sink(self, P, N, W):
        """Whatever of the body stands through the leaf (the collar's sections, P, and their outward directions, N) goes back under it."""
        leaf = [2, 3, 4, 5, 6, 7]  # (not its foot nor its very edge)
        pos, out, wts = P[:, leaf], N[:, leaf], W[:, leaf]
        for axis in (0, 1):  # (sampled closely)
            for _ in range(2):
                n = pos.shape[axis]
                a, b = [np.take(pos, range(n - 1), axis), np.take(pos, range(1, n), axis)]
                c, d = [np.take(out, range(n - 1), axis), np.take(out, range(1, n), axis)]
                size = list(pos.shape)
                size[axis] = 2 * n - 1
                x, y = np.empty(size), np.empty(size)
                for target, even, odd in ((x, pos, (a + b) / 2), (y, out, (c + d) / 2)):
                    t = np.moveaxis(target, axis, 0)
                    t[0::2], t[1::2] = np.moveaxis(even, axis, 0), np.moveaxis(odd, axis, 0)
                pos, out = x, y
        pos, out = pos.reshape(-1, 3), out.reshape(-1, 3)
        base = cKDTree(P[:, leaf].reshape(-1, 3))
        wts = wts.reshape(-1, wts.shape[-1])
        head = self.QW[:, [self.joint(n) for n in ("Head", "head_end", "headfront")]].sum(1)
        body = np.nonzero(self.main & (head < 0.5) & ~self.hair)[0]
        d, k = cKDTree(pos).query(self.Q[body])
        height = ((self.Q[body] - pos[k]) * out[k]).sum(1)
        aside = np.linalg.norm(self.Q[body] - pos[k] - out[k] * height[:, None], axis=1)
        hit = (height > -0.008) & (height < 0.02) & (aside < 0.015)
        ease = np.clip((0.015 - aside) / 0.006, 0, 1)
        under = np.zeros(len(self.Q), bool)
        under[body[(height > -0.02) & (height < 0.02) & (aside < 0.008)]] = True
        hidden = under[self.Fw].all(1)
        self.F, self.Fw = self.F[~hidden], self.Fw[~hidden]
        print(self.name, "hidden under the leaf, taken out:", int(hidden.sum()), "triangles")
        self.Q[body[hit]] -= out[k[hit]] * ((height[hit] + 0.008) * ease[hit])[:, None]
        # (and it moves as the leaf over it does, so it stays under in every pose)
        near = base.query(self.Q[body[hit]])[1]
        self.QW[body[hit]] = self.QW[body[hit]] * (1 - ease[hit])[:, None] + wts[near] * ease[hit][:, None]
        moved = np.zeros(len(self.Q), bool)
        moved[body[hit]] = True
        # and the shirt round the collar moves with it, or a pose brings it through
        d, k_ = base.query(self.Q[body])
        a_ = np.clip((0.085 - d) / 0.035, 0, 1)[:, None]
        self.QW[body] = self.QW[body] * (1 - a_) + wts[k_] * a_
        near_ = np.zeros(len(self.Q), bool)
        near_[body[a_[:, 0] > 0]] = True
        self.W[near_[self.inv]] = self.QW[self.inv[near_[self.inv]]]
        moved |= self.pierced(pos, out, wts[base.query(pos)[1]], np.isin(np.arange(len(self.Q)), body))
        self.P[moved[self.inv]] = self.Q[self.inv[moved[self.inv]]]
        self.W[moved[self.inv]] = self.QW[self.inv[moved[self.inv]]]
        print(self.name, "sunk under the leaf:", int(hit.sum()), "vertices")

    def pierced(self, pos, out, wts, may):
        """What still stands through the leaf between its vertices: looked for from the leaf outward, and pushed back."""
        base = cKDTree(pos)
        moved = np.zeros(len(self.Q), bool)
        inner = np.arange(len(pos))
        for _ in range(4):
            near = (base.query(self.Q)[0] < 0.05) & may
            F = self.Fw[near[self.Fw].all(1)]
            T, FI, _ = cast(self.Q, F, pos[inner] - out[inner] * 0.001, out[inner])
            hit = np.nonzero((FI >= 0) & (T < 0.03))[0]
            if not len(hit):
                break
            push = np.zeros(len(self.Q))
            way, mine = np.zeros((len(self.Q), 3)), np.zeros(len(self.Q), int)
            for r in hit:
                for v in F[FI[r]]:
                    if T[r] + 0.004 > push[v]:
                        push[v], way[v], mine[v] = T[r] + 0.004, out[inner[r]], inner[r]
            i = np.nonzero(push)[0]
            self.Q[i] -= way[i] * push[i][:, None]
            self.QW[i] = wts[mine[i]]
            moved[i] = True
        print(self.name, "pushed back under the leaf:", int(moved.sum()), "vertices")
        return moved

    def fill(self, block, colour, occlusion, rough, code):
        x0, y0, bw, bh = block
        col, nrm, orm = self.maps
        col[y0 : y0 + bh, x0 : x0 + bw] = colour
        k = col.shape[0] // nrm.shape[0]
        nrm[y0 // k : (y0 + bh) // k, x0 // k : (x0 + bw) // k] = (0.5, 0.5, 1.0)
        k = col.shape[0] // orm.shape[0]
        o = orm[y0 // k : (y0 + bh) // k, x0 // k : (x0 + bw) // k]
        o[..., 0] = np.broadcast_to(occlusion, (bh, bw, 1))[::k, ::k, 0][: o.shape[0], : o.shape[1]]
        o[..., 1], o[..., 2] = rough, code

    def free_block(self, w, h):
        S = self.size
        used = np.zeros((S, S), bool)
        for tri in self.UV[self.F] * S:
            raster(tri, S, used)
        used = binary_dilation(used, iterations=3)
        I = np.zeros((S + 1, S + 1), np.int32)
        I[1:, 1:] = used.cumsum(0).cumsum(1)
        step = 4  # (on the coarser pictures' texels)
        s = (I[h:, w:] - I[:-h, w:] - I[h:, :-w] + I[:-h, :-w])[::step, ::step]
        free = np.argwhere(s == 0)
        assert len(free), f"no room in the atlas for {w}x{h}"
        y, x = free[len(free) // 2] * step
        return (int(x), int(y), w, h)

    # ---- the cord, hung again --------------------------------------------------------------------------------------
    def cord(self, block):
        col = self.maps[0]
        S = self.size
        vcol = col[np.clip((self.UV[:, 1] * S).astype(int), 0, S - 1), np.clip((self.UV[:, 0] * S).astype(int), 0, S - 1)]
        parts = {c: np.nonzero(self.label == c)[0] for c in np.unique(self.label[~self.main])}
        colour = {c: np.median(vcol[np.isin(self.inv, v)], 0) for c, v in parts.items()}
        old = [c for c, v in parts.items() if colour[c].max() < 0.15 and len(v) > 50]
        ring = parts[[c for c, v in parts.items() if len(v) == 144][0]]
        top = self.Q[ring][self.Q[ring][:, 1] > self.Q[ring][:, 1].max() - 0.004].mean(0)
        ring_w = self.QW[ring].mean(0)
        keep = ~np.isin(self.label[self.Fw[:, 0]], old)
        self.F, self.Fw = self.F[keep], self.Fw[keep]
        front = self.pressed_F
        head = [self.joint(n) for n in ("Head", "head_end", "headfront")]
        for side in (-1, 1):
            th = np.array([side * 44.0])
            el = self.neck(th) + (self.edge(th) - self.neck(th)) * 0.8
            a, an, _ = self.surface(th, el)
            a = a[0] + an[0] * 0.0030
            end = top + [side * 0.004, -0.003, 0]
            t = np.linspace(0, 1, 22)
            xy = a[:2] + (end[:2] - a[:2]) * t[:, None]
            xy[:, 0] += side * 0.010 * np.sin(np.pi * t)
            O = np.c_[xy, np.full(len(t), 1.0)]
            T, FI, B = cast(self.pressed_Q, front, O, np.tile([0, 0, -1.0], (len(t), 1)))
            z = np.where(FI >= 0, 1.0 - T, a[2])
            W = np.einsum("ij,ijk->ik", B, self.QW[front[np.maximum(FI, 0)]])
            z = z + 0.0075
            # (taut: never under the shirt, straight over its hollows; into the ring at the end)
            hull = [0]
            for i in range(1, len(t)):
                while len(hull) > 1 and (z[hull[-1]] - z[hull[-2]]) * (t[i] - t[hull[-2]]) <= (z[i] - z[hull[-2]]) * (t[hull[-1]] - t[hull[-2]]):
                    hull.pop()
                hull.append(i)
            z = np.interp(t, t[hull], z[hull])
            z[0] = a[2]
            k = np.clip((t - 0.75) / 0.25, 0, 1) ** 2
            z = z + (end[2] - z[-1]) * k
            path = np.c_[xy, z]
            # (it moves as the shirt under it does, on the same four joints all the way, evened along its length, into the whistle's)
            keep = np.argsort(-(W.mean(0) + ring_w))[:4]
            only = np.zeros_like(W)
            only[:, keep] = W[:, keep]
            only /= only.sum(1)[:, None] + 1e-12
            for _ in range(6):
                only[1:-1] = only[1:-1] * 0.5 + (only[:-2] + only[2:]) * 0.25
            last = np.zeros_like(ring_w)
            last[keep] = ring_w[keep]
            W = only * (1 - k[:, None]) + last / last.sum() * k[:, None]
            W[:, self.joint("neck")] += W[:, head].sum(1)
            W[:, head] = 0
            W /= W.sum(1)[:, None]
            tube(self, path, W, block)
        self.fill(block, np.array([0.055, 0.055, 0.065]), 0.9, 0.5, 0.33)
        print(self.name, "cord hung again in place of", len(old), "old part(s)")

    # ---- only what was touched is painted again -------------------------------------------------------------------
    def repaint(self):
        who, S = self.who, self.size
        col, nrm, orm = self.maps
        th_q, el_q, r_q = self.angles(self.Q)
        zone = self.free.copy()
        head = self.QW[:, [self.joint(n) for n in ("Head", "head_end", "headfront")]].sum(1)
        round_ = (el_q > np.minimum(self.edge(th_q), self.neck(th_q) - 8) - 22) & (el_q < self.neck(th_q) + 30) & (np.abs(self.Q[:, 0]) < 0.3) & (r_q < 0.4)
        here = (zone | round_)[self.Fw].any(1) & self.main[self.Fw[:, 0]]
        faces = self.Fw[here]
        uvs = self.UV[self.F[here]] * S
        ids, pos = texels(uvs, faces, self.Q, S)
        headed = texels(uvs, faces, np.c_[head, head, head], S)[1][:, 0]
        th, el, r = self.angles(pos)
        have = col.reshape(-1, 3)[ids]
        collar, shirt = self.collar_colour, self.shirt_colour
        near = lambda c, lim: np.linalg.norm(have - c, axis=1) < lim
        # how far above the neckline, metres
        # (round the sides and back the shirt's colour ends under the leaf, not up at its foot, where it showed as teeth over the fold)
        tuck = 0.3 * np.clip((np.abs(th) - 25) / 20, 0, 1) * (self.neck(th) - self.edge(th))
        up = np.radians(el - self.neck(th) + tuck) * r
        above = np.clip(up / 0.0022 + 0.5, 0, 1)
        sk = (up > 0.002) & (up < 0.03) & (have[:, 0] > 0.45) & (have[:, 1] > have[:, 0] * 0.4) & (have[:, 1] < have[:, 0] * 0.75) & (have[:, 2] < have[:, 1])
        skin = np.median(have[sk], 0)
        hue = lambda c: c / (c.sum(-1, keepdims=True) + 1e-6)
        of_collar = (np.linalg.norm(hue(have) - hue(collar), axis=1) < 0.07) & (have.max(1) > 0.25)
        if self.name == "marsh":  # (orange and skin are close: by the green in them)
            of_collar = (have[:, 0] > 0.4) & (have[:, 1] < have[:, 0] * 0.52) & (have[:, 2] < 0.3)
        of_shirt = near(shirt, 0.11) & (have[:, 2] - have[:, 0] < 0.02 if self.name == "storm" else True)
        low = el - (np.minimum(self.edge(th), self.neck(th) - 8) - 13)
        w, lo, hi = who["chest"]
        chest = (np.abs(pos[:, 0]) < w) & (pos[:, 1] > lo) & (pos[:, 1] < hi) & (pos[:, 2] > self.pivot[2] + 0.04)
        below = (above < 1) & ((low > 0) | chest) & (np.abs(pos[:, 0]) < 0.2) & (headed < 0.5)
        new = have.copy()
        cloth = np.tile(shirt, (len(ids), 1))
        for poly in who["trim"]:
            d = inside(pos[:, :2], np.array(poly))
            a = np.clip(d / 0.0022 + 0.5, 0, 1) * (pos[:, 2] > self.pivot[2] + 0.02)
            cloth = cloth * (1 - a[:, None]) + collar * a[:, None]
        # below the neckline all is cloth; above it what was cloth is skin (tattoos, hair and the face stay)
        stray = (of_collar | of_shirt) & ((up > -0.002) | ((headed >= 0.5) & (up > -0.05))) & (up < who.get("reach", 0.035))
        # (and the old collar's crumbs a little further out, below the neckline)
        below |= of_collar & (up < 0) & (low > -6) & (np.abs(pos[:, 0]) < 0.3) & (headed < 0.5) & ~((have[:, 1] > have[:, 0] * 0.55) & (have[:, 2] > have[:, 0] * 0.25) & (self.name == "marsh"))
        # skin stays skin (the chin and jowls hang below the neckline as the pivot sees them), but in the V and where the old collar lay
        is_skin = (have[:, 0] > 0.45) & (have[:, 1] > have[:, 0] * 0.55) & (have[:, 1] < have[:, 0] * 0.82) & (have[:, 2] < have[:, 1])
        below &= ~(is_skin & (el > self.edge(th) + 0.6 * (self.neck(th) - self.edge(th))) & (np.abs(th) > 14))
        # (and no line of the old cord left painted on the shirt)
        dark = (have.max(1) < 0.16) & (np.abs(pos[:, 0]) < 0.14) & (pos[:, 2] > self.pivot[2] + 0.04) & (up < 0) & (pos[:, 1] > lo) & (headed < 0.5)
        below |= dark
        # (nothing but shirt on the tops of the shoulders and down the front of the chest: crumbs of the old collar and cord)
        below |= (np.abs(pos[:, 0]) > 0.09) & (np.abs(pos[:, 0]) < 0.2) & (headed < 0.4) & (el < self.neck(th) - 0.45 * (self.neck(th) - self.edge(th))) & (low > -4)
        below |= (np.abs(pos[:, 0]) < 0.11) & (pos[:, 2] > self.pivot[2] + 0.04) & (headed < 0.4) & (up < -0.02) & (low > -14)
        warm = (have.max(1) < 0.34) & (have[:, 0] >= have[:, 1]) & (have[:, 2] <= have[:, 0] * 1.1) & (el > self.edge(th))
        hair = (np.abs(th) > 50) & (warm | (have.max(1) < 0.2)) & (self.name != "storm")
        below &= ~hair
        new[stray & ~hair] = skin
        m = below
        base = np.where(((up > 0) & ~(of_collar | of_shirt))[:, None], have, skin)
        base = np.where((up > 0.0015)[:, None], base, skin)
        new[m] = cloth[m] * (1 - above[m, None]) + base[m] * above[m, None]
        changed = np.abs(new - have).max(1) > 0.02
        col.reshape(-1, 3)[ids] = new
        # the flat cloth: no old seams or cracks in the normals and the occlusion
        flat = ids[(up < 0.001) & (m | changed)]
        mark = np.zeros((S, S), bool)
        mark.reshape(-1)[flat] = True
        for pic, value, chans in ((nrm, (0.5, 0.5, 1.0), 3), (orm, (0.95, 0.86, 0.66), 3)):
            k = S // pic.shape[0]
            pic[mark[::k, ::k] | mark[k // 2 :: k, k // 2 :: k]] = value
        self.changed = np.zeros((S, S), bool)
        self.changed.reshape(-1)[ids[changed]] = True
        if "wipe" in who:
            self.wipe()
        self.spread()
        print(self.name, "repainted:", int(changed.sum()), "texels; skin", (skin * 255).astype(int).tolist())

    def wipe(self):
        """Stray specks of skin low on the back of the shirt."""
        x0, x1, y0, y1 = self.who["wipe"]
        S, mid = self.size, self.P[self.F].mean(1)
        keep = (mid[:, 0] > x0) & (mid[:, 0] < x1) & (mid[:, 1] > y0) & (mid[:, 1] < y1) & (mid[:, 2] < self.pivot[2] - 0.05)
        ids, pos = texels(self.UV[self.F[keep]] * S, self.inv[self.F[keep]], self.Q, S)
        flat = self.maps[0].reshape(-1, 3)
        v = flat[ids]
        speck = (v[:, 0] > 0.3) & (v[:, 0] > v[:, 1] * 1.25) & (v[:, 1] > v[:, 2])
        nick = np.linalg.norm(pos - self.who["dent"], axis=1) < 0.022  # (and its dark rim, its seam and its shadow)
        flat[ids[speck | nick]] = self.shirt_colour
        self.changed.reshape(-1)[ids[speck | nick]] = True
        mark = np.zeros((S, S), bool)
        mark.reshape(-1)[ids[nick]] = True
        for pic, value in ((self.maps[1], (0.5, 0.5, 1.0)), (self.maps[2], (0.95, 0.86, 0.66))):
            pic[mark[:: S // len(pic), :: S // len(pic)]] = value
        print(self.name, "specks wiped:", int((speck | nick).sum()), "texels")

    def spread(self):
        """The gaps between the atlas's islands take their neighbours' new colour (or the old one shows along every seam from afar)."""
        S, col = self.size, self.maps[0]
        used = np.zeros((S, S), bool)
        for tri in self.UV[self.F] * S:
            raster(tri, S, used)
        d, (iy, ix) = distance_transform_edt(~used, return_indices=True)
        gap = ~used & (d < 9) & self.changed[iy, ix]
        col[gap] = col[iy[gap], ix[gap]]

    def cuff_paint(self):
        S, col = self.size, self.maps[0]
        x = self.P[self.F][:, :, 0]
        def of(lo, hi):
            keep = (x.min(1) > lo) & (x.max(1) < hi)
            return texels(self.UV[self.F[keep]] * S, self.inv[self.F[keep]], self.Q, S)
        ri, rp = of(-0.38, -0.17)
        li, lp = of(0.19, 0.345)
        d, k = cKDTree(rp * [-1, 1, 1]).query(lp, k=4)
        flat = col.reshape(-1, 3)
        got = np.median(flat[ri[k]], 1)
        ease = np.clip((lp[:, 0] - 0.205) / 0.015, 0, 1) * np.clip((0.34 - lp[:, 0]) / 0.015, 0, 1)
        flat[li] = flat[li] * (1 - ease[:, None]) + got * ease[:, None]
        _, nrm, _ = self.maps
        mark = np.zeros((S, S), bool)
        mark.reshape(-1)[li[(lp[:, 0] > 0.22) & (lp[:, 0] < 0.31)]] = True
        k = S // nrm.shape[0]
        nrm[mark[::k, ::k]] = (0.5, 0.5, 1.0)
        self.changed = mark
        self.spread()

    # ---- and written ----------------------------------------------------------------------------------------------
    def write(self, out):
        used = np.unique(self.F)
        at = np.full(len(self.P), -1)
        at[used] = np.arange(len(used))
        P, N, UV, W, F = [self.P[used]], [self.N[used]], [self.UV[used]], [self.W[used]], [at[self.F]]
        n = len(used)
        for p, nn, uv, w, f in self.added:
            P.append(p), N.append(nn), UV.append(uv), W.append(w), F.append(f + n)
            n += len(p)
        P, N, UV, W, F = (np.concatenate(a) for a in (P, N, UV, W, F))
        order = np.argsort(-W, axis=1)[:, :4]
        wts = np.take_along_axis(W, order, 1)
        wts[wts < 0.01] = 0
        wts /= wts.sum(1)[:, None]
        order[wts == 0] = 0

        def webp(a, quality):
            b = io.BytesIO()
            Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(b, "WEBP", quality=quality, method=6)
            return b.getvalue()

        images = {"color": webp(self.maps[0], 91), "normal": webp(self.maps[1], 90), "orm": webp(self.maps[2], 90)}
        self.g.write(out, mesh={"POSITION": P, "NORMAL": N, "TEXCOORD_0": UV, "JOINTS_0": order, "WEIGHTS_0": wts, "indices": F.ravel()}, images=images)
        print(self.name, "->", out, "tris", len(F), "verts", len(P), "MB %.2f" % (os.path.getsize(out) / 1e6))

    def run(self, out):
        self.size = self.maps[0].shape[0]
        S = self.size
        # the two cloths' painted colours, read where they are plain
        at = np.clip((self.UV * S).astype(int), 0, S - 1)
        v = self.maps[0][at[:, 1], at[:, 0]]
        for key in ("collar", "shirt"):
            ref = np.array(self.who[key]) / 255
            m = np.linalg.norm(v - ref, axis=1) < 0.13
            setattr(self, key + "_colour", np.median(v[m], 0) if m.sum() > 60 else ref)
            print(self.name, key, (getattr(self, key + "_colour") * 255).astype(int).tolist(), int(m.sum()))
        collar_block, cord_block = self.free_block(64, 72), None
        self.smooth()
        self.repaint()
        if self.who.get("cuff"):
            self.cuff_paint()
            self.cuff()
        self.collar((*collar_block[:2], 48, 72))
        x, y = collar_block[:2]
        self.cord((x + 48, y, 16, 72))
        self.write(out)


def raster(tri, size, mask):
    """Marks a triangle's pixels (their middles, and a hair round them) in a mask; returns rows, columns and barycentrics."""
    x0, y0 = np.maximum(np.floor(tri.min(0) - 1).astype(int), 0)
    x1, y1 = np.minimum(np.ceil(tri.max(0) + 1).astype(int), size - 1)
    xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
    a, b, c = tri
    den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
    if abs(den) < 1e-9:
        return None
    l0 = ((b[1] - c[1]) * (xs - c[0]) + (c[0] - b[0]) * (ys - c[1])) / den
    l1 = ((c[1] - a[1]) * (xs - c[0]) + (a[0] - c[0]) * (ys - c[1])) / den
    L = np.stack([l0, l1, 1 - l0 - l1], -1)
    iy, ix = np.nonzero((L >= -0.02).all(-1))
    mask[iy + y0, ix + x0] = True
    return iy + y0, ix + x0, L[iy, ix]


def texels(uvs, faces, Q, S):
    """Every texel of these triangles: its index in the picture and its place on the body."""
    scratch = np.zeros((S, S), bool)
    ids, pos = [], []
    for tri, f in zip(uvs, faces):
        got = raster(tri, S, scratch)
        if got is None:
            continue
        iy, ix, L = got
        ids.append(iy * S + ix)
        pos.append(L @ Q[f])
    ids, pos = np.concatenate(ids), np.concatenate(pos)
    ids, first = np.unique(ids, return_index=True)
    return ids, pos[first]


def inside(P, poly):
    """Distance into a polygon (negative outside), metres."""
    d = np.full(len(P), np.inf)
    odd = np.zeros(len(P), bool)
    for a, b in zip(poly, np.roll(poly, -1, 0)):
        ab, ap = b - a, P - a
        t = np.clip(ap @ ab / (ab @ ab), 0, 1)
        d = np.minimum(d, np.linalg.norm(ap - t[:, None] * ab, axis=1))
        cross = (a[1] > P[:, 1]) != (b[1] > P[:, 1])
        odd ^= cross & (P[:, 0] < a[0] + (P[:, 1] - a[1]) / (b[1] - a[1] + 1e-12) * (b[0] - a[0]))
    return np.where(odd, d, -d)


def tube(coach, path, W, block, radius=0.0027, sides=6):
    x0, y0, bw, bh = block
    T = np.gradient(path, axis=0)
    T /= np.linalg.norm(T, axis=1)[:, None]
    a = np.cross(T, [0, 0, 1.0])
    a /= np.linalg.norm(a, axis=1)[:, None]
    b = np.cross(T, a)
    ang = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    N = a[:, None] * np.cos(ang)[None, :, None] + b[:, None] * np.sin(ang)[None, :, None]
    V = (path[:, None] + N * radius).reshape(-1, 3)
    tris = []
    for i in range(len(path) - 1):
        for k in range(sides):
            p, q, r, s = i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k
            tris += [(p, q, r), (p, r, s)]
    tris = np.array(tris)
    f = tris[0]
    if np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]]) @ N[0, 0] < 0:
        tris = tris[:, ::-1]
    uv = np.tile([(x0 + bw / 2) / coach.size, (y0 + bh / 2) / coach.size], (len(V), 1))
    coach.added.append((V, N.reshape(-1, 3), uv, np.repeat(W, sides, 0), tris))


if __name__ == "__main__":
    name = sys.argv[1]
    repo = os.path.abspath(os.path.join(HERE, "../../.."))
    src = sys.argv[2] if len(sys.argv) > 2 else f"{repo}/dist/assets/coach-{name}.glb"
    Coach(name, src).run(sys.argv[3] if len(sys.argv) > 3 else src)
