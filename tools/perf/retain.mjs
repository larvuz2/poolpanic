// Who keeps this alive? The shortest strong path from the roots to each object of a constructor in a heap snapshot.
//
//   node tools/perf/retain.mjs FILE.heapsnapshot Scene [how many]
//
// The snapshot comes from Chromium's DevTools (Memory), from `memory.cjs --snapshot`, or from `node memory-check.mjs --report --snapshot=DIR`. An old
// pool shows as a `Scene` beyond the live ones; the path names the field, list or handler that still points into it (24 December 2026: a list of
// fish waiting for a model that never came, a picture's `onload` made inside a builder, `world.medkitRack`).
import { readFileSync } from "node:fs";

const [, , file, wanted, max = 12] = process.argv;
if (!file || !wanted) {
  console.error("node tools/perf/retain.mjs FILE.heapsnapshot CONSTRUCTOR [how many]");
  process.exit(1);
}
const heap = JSON.parse(readFileSync(file, "utf8"));
const {
  node_fields: nodeFields,
  node_types: nodeTypes,
  edge_fields: edgeFields,
  edge_types: edgeTypes,
} = heap.snapshot.meta;
const { nodes, edges, strings } = heap;
const N = nodeFields.length,
  E = edgeFields.length;
const at = (list, name) => list.indexOf(name);
const TYPE = at(nodeFields, "type"),
  NAME = at(nodeFields, "name"),
  ID = at(nodeFields, "id"),
  EDGES = at(nodeFields, "edge_count"),
  EDGE_TYPE = at(edgeFields, "type"),
  EDGE_NAME = at(edgeFields, "name_or_index"),
  EDGE_TO = at(edgeFields, "to_node");
const count = nodes.length / N;
const first = new Uint32Array(count + 1);
for (let i = 0; i < count; i++) first[i + 1] = first[i] + nodes[i * N + EDGES];

const typeOf = (edge) => edgeTypes[0][edges[edge * E + EDGE_TYPE]];
const indexed = (type) => type === "element" || type === "hidden";
// Breadth first from the roots, along everything that keeps (not a weak reference, nor a WeakMap's hold on its values).
const from = new Int32Array(count).fill(-1),
  by = new Int32Array(count).fill(-1),
  queue = [0];
from[0] = 0;
for (let head = 0; head < queue.length; head++) {
  const i = queue[head];
  for (let e = first[i]; e < first[i + 1]; e++) {
    const type = typeOf(e);
    if (type === "weak") continue;
    const name = indexed(type) ? "" : strings[edges[e * E + EDGE_NAME]];
    if (type === "internal" && /^\d+ \/ part of key|WeakMap/.test(name)) continue;
    const to = edges[e * E + EDGE_TO] / N;
    if (from[to] !== -1) continue;
    from[to] = i;
    by[to] = e;
    queue.push(to);
  }
}
const label = (i) =>
  strings[nodes[i * N + NAME]].slice(0, 60) + (nodeTypes[0][nodes[i * N + TYPE]] === "closure" ? "()" : "");
const step = (e) => {
  const type = typeOf(e),
    name = edges[e * E + EDGE_NAME];
  return indexed(type) ? `[${name}]` : (type === "context" ? "ctx." : ".") + strings[name];
};
let shown = 0;
for (let i = 0; i < count && shown < +max; i++) {
  if (nodeTypes[0][nodes[i * N + TYPE]] !== "object" || strings[nodes[i * N + NAME]] !== wanted) continue;
  shown++;
  const path = [];
  for (let k = i; from[i] !== -1 && k !== 0 && path.length < 40; k = from[k])
    path.unshift(step(by[k]) + " → " + label(k));
  console.log(`${wanted}@${nodes[i * N + ID]}: ` + (path.join("  ") || "only weak references"));
}
if (!shown) console.log("no " + wanted + " in it");
