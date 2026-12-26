// Two faces of a model that lie on one plane, look the same way and are painted differently fight for the same pixels: a board's
// front and the print pasted on it flickered, or showed half of each (26 December 2026: the Community Pool's whiteboard, plain
// brown, its NOTICES half black). This finds every such pair, triangle by triangle, in a GLB's meshes as three.js places them.
import { readFileSync } from "node:fs";

const SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 },
  COUNT = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

export function glbTriangles(file) {
  const bytes = readFileSync(file),
    jsonLength = bytes.readUInt32LE(12),
    json = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString("utf8")),
    bin = bytes.subarray(28 + jsonLength);
  const view = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  const read = (index) => {
    const a = json.accessors[index],
      v = json.bufferViews[a.bufferView],
      n = COUNT[a.type],
      size = SIZE[a.componentType],
      stride = v.byteStride || n * size,
      out = new Float64Array(a.count * n);
    for (let i = 0; i < a.count; i++)
      for (let k = 0; k < n; k++) {
        const at = (v.byteOffset || 0) + (a.byteOffset || 0) + i * stride + k * size;
        let x;
        if (a.componentType === 5126) x = view.getFloat32(at, true);
        else if (a.componentType === 5125) x = view.getUint32(at, true);
        else if (a.componentType === 5123) x = view.getUint16(at, true) / (a.normalized ? 65535 : 1);
        else if (a.componentType === 5122) x = view.getInt16(at, true) / (a.normalized ? 32767 : 1);
        else if (a.componentType === 5121) x = view.getUint8(at) / (a.normalized ? 255 : 1);
        else x = view.getInt8(at) / (a.normalized ? 127 : 1);
        out[i * n + k] = x;
      }
    return { n, data: out };
  };
  const triangles = [];
  const multiply = (a, b) => {
    const out = new Array(16).fill(0);
    for (let c = 0; c < 4; c++)
      for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
    return out;
  };
  const local = (node) => {
    if (node.matrix) return node.matrix;
    const [x, y, z, w] = node.rotation || [0, 0, 0, 1],
      [sx, sy, sz] = node.scale || [1, 1, 1],
      [tx, ty, tz] = node.translation || [0, 0, 0];
    return [
      (1 - 2 * (y * y + z * z)) * sx,
      2 * (x * y + z * w) * sx,
      2 * (x * z - y * w) * sx,
      0,
      2 * (x * y - z * w) * sy,
      (1 - 2 * (x * x + z * z)) * sy,
      2 * (y * z + x * w) * sy,
      0,
      2 * (x * z + y * w) * sz,
      2 * (y * z - x * w) * sz,
      (1 - 2 * (x * x + y * y)) * sz,
      0,
      tx,
      ty,
      tz,
      1,
    ];
  };
  const walk = (index, parent) => {
    const node = json.nodes[index],
      m = multiply(parent, local(node));
    if (node.mesh !== undefined)
      for (const [pi, p] of json.meshes[node.mesh].primitives.entries()) {
        const position = read(p.attributes.POSITION),
          colour = p.attributes.COLOR_0 === undefined ? null : read(p.attributes.COLOR_0),
          uv = p.attributes.TEXCOORD_0 === undefined ? null : read(p.attributes.TEXCOORD_0),
          order = p.indices === undefined ? null : read(p.indices).data,
          count = order ? order.length : position.data.length / 3,
          paint = (json.materials?.[p.material]?.name || "satin").replace(/^H_/, "").replace(/_n$/, "");
        for (let t = 0; t + 2 < count; t += 3) {
          const at = [0, 1, 2].map((k) => (order ? order[t + k] : t + k));
          triangles.push({
            paint,
            from: { matrix: m, accessor: p.attributes.POSITION, at },
            node: node.name || "",
            p: at.map((i) => {
              const x = position.data[i * 3],
                y = position.data[i * 3 + 1],
                z = position.data[i * 3 + 2];
              return [
                m[0] * x + m[4] * y + m[8] * z + m[12],
                m[1] * x + m[5] * y + m[9] * z + m[13],
                m[2] * x + m[6] * y + m[10] * z + m[14],
              ];
            }),
            c: colour ? at.map((i) => [0, 1, 2].map((k) => colour.data[i * colour.n + k])) : null,
            uv: uv ? at.map((i) => [uv.data[i * 2], uv.data[i * 2 + 1]]) : null,
          });
        }
      }
    for (const child of node.children || []) walk(child, m);
  };
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const root of json.scenes[json.scene || 0].nodes) walk(root, I);
  return triangles;
}

// (the part of polygon `a` inside triangle `b`, both anticlockwise in the plane)
function clip(a, b) {
  let out = a;
  for (let i = 0; i < 3 && out.length; i++) {
    const p = b[i],
      q = b[(i + 1) % 3],
      side = (v) => (q[0] - p[0]) * (v[1] - p[1]) - (q[1] - p[1]) * (v[0] - p[0]),
      next = [];
    for (let j = 0; j < out.length; j++) {
      const s = out[j],
        e = out[(j + 1) % out.length],
        ds = side(s),
        de = side(e);
      if (ds >= 0) next.push(s);
      if (ds >= 0 !== de >= 0) {
        const t = ds / (ds - de);
        next.push([s[0] + (e[0] - s[0]) * t, s[1] + (e[1] - s[1]) * t]);
      }
    }
    out = next;
  }
  return out;
}

// Every pair on one plane (within `within` metres), looking the same way, sharing at least `area` m², painted differently: another
// class, another colour where they meet, or another part of a picture. `skip` says which classes never fight (the game's material
// draws them over, or draws nothing).
export function coplanarPairs(triangles, { within = 0.0005, area = 1e-4, skip = () => false } = {}) {
  const groups = new Map();
  for (const t of triangles) {
    if (skip(t.paint)) continue;
    const [a, b, c] = t.p,
      u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
      n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
      length = Math.hypot(...n);
    if (length < 2e-6) continue;
    for (let k = 0; k < 3; k++) n[k] /= length;
    t.n = n;
    t.d = n[0] * a[0] + n[1] * a[1] + n[2] * a[2];
    // (grouped by where they look, a plane's two nearly equal normals never parted: each also goes to its neighbours)
    const key = n.map((x) => Math.round(x * 50)).join();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(t);
  }
  const found = [];
  for (const group of groups.values()) {
    const n = group[0].n,
      drop = [0, 1, 2].reduce((best, k) => (Math.abs(n[k]) > Math.abs(n[best]) ? k : best), 0),
      [i, j] = n[drop] >= 0 ? [(drop + 1) % 3, (drop + 2) % 3] : [(drop + 2) % 3, (drop + 1) % 3];
    for (const t of group) {
      t.q = t.p.map((p) => [p[i], p[j]]);
      t.min = [Math.min(t.q[0][0], t.q[1][0], t.q[2][0]), Math.min(t.q[0][1], t.q[1][1], t.q[2][1])];
      t.max = [Math.max(t.q[0][0], t.q[1][0], t.q[2][0]), Math.max(t.q[0][1], t.q[1][1], t.q[2][1])];
    }
    islands(group, drop);
    group.sort((a, b) => a.min[0] - b.min[0]);
    let active = [];
    for (const t of group) {
      active = active.filter((o) => o.max[0] > t.min[0] + 1e-4);
      for (const o of active) {
        if (o.max[1] <= t.min[1] + 1e-4 || t.max[1] <= o.min[1] + 1e-4) continue;
        if (o.n[0] * t.n[0] + o.n[1] * t.n[1] + o.n[2] * t.n[2] < 0.9999) continue;
        const shared = clip(o.q, t.q);
        if (shared.length < 3) continue;
        let size = 0,
          x = 0,
          y = 0;
        for (let k = 0; k < shared.length; k++) {
          const s = shared[k],
            e = shared[(k + 1) % shared.length];
          size += s[0] * e[1] - e[0] * s[1];
          x += s[0] / shared.length;
          y += s[1] / shared.length;
        }
        size = Math.abs(size) / 2 / Math.abs(t.n[drop]);
        if (size < area) continue;
        // (the two planes' distance where they overlap)
        const height = (s, u = x, v = y) => (s.d - s.n[i] * u - s.n[j] * v) / s.n[drop],
          apart = Math.abs(height(o) - height(t)) * Math.abs(t.n[drop]);
        if (apart > within) continue;
        const why = differ(o, t, x, y);
        if (!why) continue;
        const point = (u, v) => {
          const p = [0, 0, 0];
          p[i] = u;
          p[j] = v;
          p[drop] = height(t, u, v);
          return p;
        };
        const at = point(x, y);
        // (where it is looked for: the middle of what they share, and near its corners, so a face half covered counts)
        const samples = [
          at,
          ...shared.slice(0, 4).map((s) => point(x + (s[0] - x) * 0.85, y + (s[1] - y) * 0.85)),
        ];
        found.push({
          samples,
          a: o.paint,
          b: t.paint,
          why,
          area: size,
          apart,
          at,
          normal: t.n,
          ta: o,
          tb: t,
        });
      }
      active.push(t);
    }
  }
  return found;
}

// A face's own piece: the triangles of its paint and colour on its plane that share corners with it (a print, a band, a whole
// wall). Of two that fight, the smaller piece is what was laid on the other.
function islands(group, drop) {
  const root = group.map((_, i) => i),
    find = (i) => {
      while (root[i] !== i) i = root[i] = root[root[i]];
      return i;
    },
    corners = new Map();
  group.forEach((t, i) => {
    const tone = t.c ? t.c[0].map((v) => Math.round(v * 20)).join() : "";
    for (const p of t.p) {
      const key = t.paint + tone + p.map((v) => Math.round(v * 2000)).join();
      if (corners.has(key)) root[find(i)] = find(corners.get(key));
      else corners.set(key, i);
    }
  });
  const pieces = new Map();
  group.forEach((t, i) => {
    const r = find(i);
    if (!pieces.has(r)) pieces.set(r, { area: 0, triangles: [] });
    const piece = pieces.get(r),
      [a, b, c] = t.q;
    piece.area +=
      Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) /
      2 /
      Math.abs(group[0].n[drop]);
    piece.triangles.push(t);
    t.piece = piece;
  });
}

// (what each triangle paints at one point of the plane)
function weights(q, x, y) {
  const d = (q[1][1] - q[2][1]) * (q[0][0] - q[2][0]) + (q[2][0] - q[1][0]) * (q[0][1] - q[2][1]),
    a = ((q[1][1] - q[2][1]) * (x - q[2][0]) + (q[2][0] - q[1][0]) * (y - q[2][1])) / d,
    b = ((q[2][1] - q[0][1]) * (x - q[2][0]) + (q[0][0] - q[2][0]) * (y - q[2][1])) / d;
  return [a, b, 1 - a - b];
}
const mix = (values, w, k) => values[0][k] * w[0] + values[1][k] * w[1] + values[2][k] * w[2];

function differ(a, b, x, y) {
  if (a.paint !== b.paint) return "class";
  const wa = weights(a.q, x, y),
    wb = weights(b.q, x, y);
  if (a.c && b.c)
    for (let k = 0; k < 3; k++) if (Math.abs(mix(a.c, wa, k) - mix(b.c, wb, k)) > 0.04) return "colour";
  if (/^(signs|cut)$|^tile_/.test(a.paint) && a.uv && b.uv)
    for (let k = 0; k < 2; k++) if (Math.abs(mix(a.uv, wa, k) - mix(b.uv, wb, k)) > 0.002) return "picture";
  return null;
}

// (one line a place: pairs of the same classes within half a metre of each other)
export function places(found) {
  const out = [];
  for (const f of found) {
    const key = [f.a, f.b].sort().join(" / ");
    const near = out.find(
      (o) => o.key === key && Math.hypot(o.at[0] - f.at[0], o.at[1] - f.at[1], o.at[2] - f.at[2]) < 0.6,
    );
    if (near) {
      near.area += f.area;
      near.n++;
    } else out.push({ key, at: f.at, area: f.area, n: 1, why: f.why, normal: f.normal, apart: f.apart });
  }
  return out.sort((a, b) => b.area - a.area);
}

// Is a point of a face ever looked at? From places a camera stands (over the deck at eye height and above the pool), with nothing
// in the way: the backs of walls, the undersides on the floor and whatever is shut inside another thing are never drawn.
export function seenFrom(triangles, eyes, through = () => false) {
  const solid = triangles.filter((t) => !through(t.paint));
  const bounds = (list) => {
    const min = [Infinity, Infinity, Infinity],
      max = [-Infinity, -Infinity, -Infinity];
    for (const t of list)
      for (const p of t.p)
        for (let k = 0; k < 3; k++) {
          if (p[k] < min[k]) min[k] = p[k];
          if (p[k] > max[k]) max[k] = p[k];
        }
    return { min, max };
  };
  const build = (list) => {
    const node = bounds(list);
    if (list.length <= 8) return { ...node, list };
    const k = [0, 1, 2].reduce(
      (best, a) => (node.max[a] - node.min[a] > node.max[best] - node.min[best] ? a : best),
      0,
    );
    const centre = (t) => t.p[0][k] + t.p[1][k] + t.p[2][k];
    list.sort((a, b) => centre(a) - centre(b));
    const half = list.length >> 1;
    return { ...node, left: build(list.slice(0, half)), right: build(list.slice(half)) };
  };
  const tree = build(solid.slice());
  const blocked = (node, o, d, far) => {
    let near = 0;
    for (let k = 0; k < 3; k++) {
      const a = (node.min[k] - o[k]) / d[k],
        b = (node.max[k] - o[k]) / d[k];
      near = Math.max(near, Math.min(a, b));
      far = Math.min(far, Math.max(a, b));
    }
    if (near > far) return false;
    if (!node.list) return blocked(node.left, o, d, far) || blocked(node.right, o, d, far);
    for (const t of node.list) {
      const [a, b, c] = t.p,
        ux = b[0] - a[0],
        uy = b[1] - a[1],
        uz = b[2] - a[2],
        vx = c[0] - a[0],
        vy = c[1] - a[1],
        vz = c[2] - a[2],
        px = d[1] * vz - d[2] * vy,
        py = d[2] * vx - d[0] * vz,
        pz = d[0] * vy - d[1] * vx,
        det = ux * px + uy * py + uz * pz;
      if (Math.abs(det) < 1e-12) continue;
      const tx = o[0] - a[0],
        ty = o[1] - a[1],
        tz = o[2] - a[2],
        s = (tx * px + ty * py + tz * pz) / det;
      if (s < 0 || s > 1) continue;
      const qx = ty * uz - tz * uy,
        qy = tz * ux - tx * uz,
        qz = tx * uy - ty * ux,
        r = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
      if (r < 0 || s + r > 1) continue;
      const hit = (vx * qx + vy * qy + vz * qz) / det;
      if (hit > 0 && hit < far) return true;
    }
    return false;
  };
  const known = new Map();
  return (at, normal) => {
    const key = at.map((v) => Math.round(v * 4)) + ":" + normal.map((v) => Math.round(v * 4));
    if (!known.has(key)) known.set(key, look(at, normal));
    return known.get(key);
  };
  function look(at, normal) {
    return eyes.some((eye) => {
      const o = [0, 1, 2].map((k) => at[k] + normal[k] * 0.003),
        d = [0, 1, 2].map((k) => eye[k] - o[k]),
        length = Math.hypot(...d);
      for (let k = 0; k < 3; k++) d[k] /= length;
      if (d[0] * normal[0] + d[1] * normal[1] + d[2] * normal[2] < 0.04) return false;
      return !blocked(tree, o, d, length);
    });
  }
}

// Where the game's cameras stand: eye height over the deck and the pool, and the player's camera and the intro's high ones.
export const EYES = [];
for (let x = -16; x <= 16; x += 4)
  for (let z = -14; z <= 14; z += 3.5) EYES.push([x, 1.6, z], ...(x % 8 ? [] : [[x, 0.5, z]]));
for (const x of [-18, -10, 0, 10, 18]) for (const z of [-4, 6, 16]) EYES.push([x, 7, z], [x, 16, z]);

// The venues' models: what the game shows together, a folder each.
export const VENUE_MODELS = [
  ["aquatic/aquatic.glb"],
  ["arena-club/arena.glb", "arena-club/finale.glb"],
  ["club/harbourside.glb"],
  ["cruise-club/cruise.glb"],
  ["disco/disco.glb"],
  ["dive-club/dive.glb"],
  ["kids/kids.glb"],
  ["lagoon/lagoon.glb"],
  ["onsen-club/onsen.glb"],
  ["river-club/river.glb"],
  ["roof-club/roof.glb"],
  ["senior-club/senior.glb"],
  ["splash/splash.glb"],
  ["wave-club/wave.glb"],
];

// Every pair a player could see in one venue's model or models.
export function fighting(triangles) {
  const seen = seenFrom(triangles, EYES, (p) => ["shadow", "glass", "nightglow", "cut", "leaf"].includes(p));
  return coplanarPairs(triangles, { skip: (p) => p === "shadow" }).filter(
    // (a cluster of leaf cards lying through itself is how foliage is made)
    (f) => !(f.a === "cut" && f.ta.piece === f.tb.piece) && f.samples.some((at) => seen(at, f.normal)),
  );
}
