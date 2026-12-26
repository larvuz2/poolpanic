// No two faces of a venue's model lie on one plane, look the same way and are painted differently where a camera can see them:
// they fight for the same pixels (26 December 2026: the Community Pool's whiteboard showed plain brown, its NOTICES half black,
// a print lying exactly on its board). A model packed again is settled by tools/venues/common/settle.mjs (pack.sh does).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { glbTriangles, fighting, VENUE_MODELS } from "./tools/venues/common/coplanar.mjs";

assert.equal(VENUE_MODELS.length, 14, "every dressed venue");
for (const names of VENUE_MODELS) {
  const found = fighting(names.flatMap((n) => glbTriangles("dist/assets/" + n)));
  const where = found
    .slice(0, 6)
    .map((f) => `${f.a} on ${f.b} at ${f.at.map((v) => v.toFixed(2)).join(" ")}`);
  assert.equal(
    found.length,
    0,
    `${names[0]}: faces that fight (node tools/venues/common/settle.mjs): ${where.join("; ")}`,
  );
}
// (and the prints win by their material too)
for (const file of ["dist/scene/harbourside.mjs", "dist/scene/dressed.mjs"])
  assert.match(readFileSync(file, "utf8"), /map: T\.atlas_signs,[\s\S]{0,120}polygonOffset: true/, file);

console.log(
  `Coplanar checks passed: ${VENUE_MODELS.length} venues' models have no two faces fighting for the same pixels.`,
);
