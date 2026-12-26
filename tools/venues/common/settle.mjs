// Settles the faces of a packed venue model that fight for the same pixels (coplanar.mjs): what was laid on something (a print on
// its board, else the smaller of the two pieces) is lifted 1.2 mm off it, a layer at a time where three lie together. Positions
// are changed in place; nothing else in the file. Run after packing (pack.sh and three-club-pack.sh do):
//
//   node tools/venues/common/settle.mjs [model.glb ...]     (none: every venue's)
//
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { glbTriangles, fighting, VENUE_MODELS } from "./coplanar.mjs";

const ASSETS = resolve(fileURLToPath(import.meta.url), "../../../../dist/assets");
const LIFT = 0.0012;
const OVER = { signs: 3, cut: 2, glass: 1 }; // (a print, a cut-out, a pane: always on what they lie on)

const wanted = process.argv.slice(2).map((f) => resolve(f));
for (const names of VENUE_MODELS) {
  const files = names.map((n) => resolve(ASSETS, n)).filter((f) => existsSync(f));
  if (!files.length || (wanted.length && !files.some((f) => wanted.includes(f)))) continue;
  for (let round = 1; round <= 6; round++) {
    const parts = files.map((f) => ({ file: f, triangles: glbTriangles(f) }));
    for (const part of parts) for (const t of part.triangles) t.from.file = part.file;
    const found = fighting(parts.flatMap((p) => p.triangles));
    console.log(names[0], "round", round, "pairs", found.length);
    if (!found.length) break;
    lift(files, found);
  }
}

function lift(files, found) {
  // the pieces that fight, and which lies on which: a fixed order, so no three go round in a ring
  const pieces = [...new Set(found.flatMap((f) => [f.ta.piece, f.tb.piece]))];
  const rank = (p) => [OVER[p.triangles[0].paint] || 0, -p.area, p.triangles[0].paint, p.triangles[0].d];
  const before = (a, b) => {
    const x = rank(a),
      y = rank(b);
    for (let k = 0; k < x.length; k++) if (x[k] !== y[k]) return x[k] < y[k] ? -1 : 1;
    return 0;
  };
  pieces.sort(before);
  const level = new Map(pieces.map((p) => [p, 0]));
  const order = new Map(pieces.map((p, i) => [p, i]));
  const edges = found
    .map((f) =>
      order.get(f.ta.piece) < order.get(f.tb.piece) ? [f.ta.piece, f.tb.piece] : [f.tb.piece, f.ta.piece],
    )
    .filter(([low, high]) => low !== high)
    .sort((a, b) => order.get(a[1]) - order.get(b[1]));
  for (const [low, high] of edges) level.set(high, Math.max(level.get(high), level.get(low) + 1));
  const moves = new Map(); // file, accessor and corner: how far, and where to
  const move = (t, n) => {
    for (const at of t.from.at) {
      const key = t.from.file + "|" + t.from.accessor + "|" + at;
      const had = moves.get(key);
      if (!had || had.n < n) moves.set(key, { n, at, from: t.from, normal: t.n });
    }
  };
  for (const [piece, n] of level) if (n) for (const t of piece.triangles) move(t, n);
  // (a piece lying through itself, a band lapped at its corner: the second triangle of the two is lifted)
  for (const f of found) if (f.ta.piece === f.tb.piece) move(f.tb, level.get(f.tb.piece) + 1);
  for (const file of files)
    write(
      file,
      [...moves.values()].filter((m) => m.from.file === file),
    );
}

function write(file, moves) {
  if (!moves.length) return;
  const bytes = readFileSync(file),
    jsonLength = bytes.readUInt32LE(12),
    json = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString("utf8")),
    rest = Buffer.from(bytes.subarray(20 + jsonLength)),
    bin = rest.subarray(8),
    changed = new Set();
  for (const m of moves) {
    const a = json.accessors[m.from.accessor],
      v = json.bufferViews[a.bufferView];
    if (a.componentType !== 5126) throw new Error(file + ": positions are not floats");
    // (the lift in the node's own frame: the inverse of its turn and size)
    const M = m.from.matrix,
      r = [
        [M[0], M[4], M[8]],
        [M[1], M[5], M[9]],
        [M[2], M[6], M[10]],
      ],
      det =
        r[0][0] * (r[1][1] * r[2][2] - r[1][2] * r[2][1]) -
        r[0][1] * (r[1][0] * r[2][2] - r[1][2] * r[2][0]) +
        r[0][2] * (r[1][0] * r[2][1] - r[1][1] * r[2][0]),
      want = m.normal.map((x) => x * m.n * LIFT),
      local = [0, 1, 2].map((k) => {
        const c = r.map((row) => row.slice());
        for (let j = 0; j < 3; j++) c[j][k] = want[j];
        return (
          (c[0][0] * (c[1][1] * c[2][2] - c[1][2] * c[2][1]) -
            c[0][1] * (c[1][0] * c[2][2] - c[1][2] * c[2][0]) +
            c[0][2] * (c[1][0] * c[2][1] - c[1][1] * c[2][0])) /
          det
        );
      });
    const at = (v.byteOffset || 0) + (a.byteOffset || 0) + m.at * (v.byteStride || 12);
    for (let k = 0; k < 3; k++) bin.writeFloatLE(bin.readFloatLE(at + k * 4) + local[k], at + k * 4);
    changed.add(m.from.accessor);
  }
  for (const index of changed) {
    const a = json.accessors[index],
      v = json.bufferViews[a.bufferView],
      min = [Infinity, Infinity, Infinity],
      max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < a.count; i++)
      for (let k = 0; k < 3; k++) {
        const x = bin.readFloatLE(
          (v.byteOffset || 0) + (a.byteOffset || 0) + i * (v.byteStride || 12) + k * 4,
        );
        min[k] = Math.min(min[k], x);
        max[k] = Math.max(max[k], x);
      }
    a.min = min;
    a.max = max;
  }
  let text = JSON.stringify(json);
  while (Buffer.byteLength(text) % 4) text += " ";
  const head = Buffer.alloc(20);
  bytes.copy(head, 0, 0, 8);
  head.writeUInt32LE(20 + Buffer.byteLength(text) + rest.length, 8);
  head.writeUInt32LE(Buffer.byteLength(text), 12);
  head.writeUInt32LE(0x4e4f534a, 16);
  writeFileSync(file, Buffer.concat([head, Buffer.from(text), rest]));
}
