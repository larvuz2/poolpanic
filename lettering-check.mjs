// One sign painter for every pool (26 December 2026, scene/kit.mjs): every word the scene letters is in the game's own Barlow
// Condensed, never in Arial, Impact, Georgia or monospace by itself; the font is asked for before the first pool is built, and
// never keeps the game from starting; and fitted words stay inside their plate, measured with the real font files.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { pathToFileURL } from "node:url";

const runtime = process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
const { createCanvas, GlobalFonts } = runtime
  ? await import(pathToFileURL(runtime + "/@napi-rs/canvas/index.js"))
  : await import("@napi-rs/canvas");
for (const weight of [600, 700, 800, 900])
  assert.ok(
    GlobalFonts.registerFromPath(`dist/assets/fonts/barlow-condensed-${weight}.woff2`, "Barlow Condensed"),
    "the game's own font, " + weight,
  );

// ---- no scene file letters in anything else ----------------------------------------------------------------------------------
const files = [
  "dist/scene.mjs",
  ...readdirSync("dist/scene")
    .filter((f) => f.endsWith(".mjs"))
    .map((f) => "dist/scene/" + f),
];
for (const file of files) {
  readFileSync(file, "utf8")
    .split("\n")
    .forEach((line, i) => {
      if (!/(\.font\s*=|\bfont:)\s*["'`]/.test(line)) return;
      assert.match(line, /letterFont\(/, `${file}:${i + 1} letters in a font of its own: ${line.trim()}`);
    });
}

// ---- asked for first, and never in the way ------------------------------------------------------------------------------------
const app = readFileSync("dist/app.mjs", "utf8");
const asked = app.indexOf("loadLettering()"),
  waited = app.indexOf("await lettering"),
  built = app.indexOf("new PoolWorld(");
assert.ok(
  asked > 0 && waited > asked && built > waited,
  "the font is asked for, and in, before the first pool",
);

const { loadLettering, letterPlate, fitSize, LETTERS } = await import("./dist/scene/kit.mjs");
assert.match(LETTERS, /^"Barlow Condensed", .*sans-serif$/);
const wanted = [];
assert.equal(await loadLettering(500, { load: async (f) => (wanted.push(f), [{}]) }), true);
assert.equal(wanted.length, 4, "the four weights: " + wanted);
assert.equal(await loadLettering(500, { load: async () => [] }), false, "a font that is not there");
assert.equal(await loadLettering(500, { load: () => Promise.reject(new Error("no")) }), false);
const began = Date.now();
assert.equal(await loadLettering(60, { load: () => new Promise(() => {}) }), false, "one that never comes");
assert.ok(Date.now() - began < 1500, "the game starts all the same");

// ---- the fit: the ink, measured on the picture itself -------------------------------------------------------------------------
function ink(canvas) {
  const { width: w, height: h } = canvas,
    a = canvas.getContext("2d").getImageData(0, 0, w, h).data;
  let x0 = w,
    x1 = 0,
    y0 = h,
    y1 = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (a[(y * w + x) * 4 + 3] > 100)
        ((x0 = Math.min(x0, x)),
          (x1 = Math.max(x1, x + 1)),
          (y0 = Math.min(y0, y)),
          (y1 = Math.max(y1, y + 1)));
  return { x0, x1, y0, y1 };
}
const narrow = createCanvas(10, 10).getContext("2d");
narrow.font = '900 100px "Barlow Condensed"';
assert.ok(narrow.measureText("WAVE POOL").width < 480, "measured in the real font, not a stand-in");
for (const words of [
  "LIFE RING",
  "POOL SKIMMER",
  "CHAMPAGNE",
  "1",
  "⚡ FUSES",
  "◈ TEMPLE RAPIDS ◈",
  "▲ 57 · SKY POOL",
  "★★★",
  "SURF’S UP!",
])
  for (const [width, height] of [
    [360, 60],
    [120, 90],
    [500, 30],
  ]) {
    const canvas = createCanvas(600, 160),
      c = canvas.getContext("2d");
    const box = letterPlate(c, words, 300, 80, width, height);
    const seen = ink(canvas),
      what = `${words} in ${width} x ${height}: ${JSON.stringify(seen)}`;
    assert.ok(seen.x0 >= 300 - width / 2 - 2 && seen.x1 <= 300 + width / 2 + 2, "inside, across: " + what);
    assert.ok(
      seen.y0 >= 80 - height / 2 - 4 && seen.y1 <= 80 + height / 2 + 6,
      "inside, up and down: " + what,
    );
    assert.ok(Math.abs((seen.x0 + seen.x1) / 2 - 300) <= 3, "centred by its ink: " + what);
    assert.ok(box.width >= width - 8 || box.height >= height - 2, "as large as the plate allows: " + what);
  }
assert.ok(fitSize(narrow, "LIFE RING", 400, 60) > 0);

// ---- and every sign of every pool ---------------------------------------------------------------------------------------------
const said = [];
const make = () => {
  const canvas = createCanvas(64, 32),
    c = canvas.getContext("2d");
  for (const name of ["fillText", "strokeText"]) {
    const plain = c[name].bind(c);
    c[name] = (text, x, y, ...more) => {
      const m = c.measureText(text);
      said.push({
        text,
        font: c.font,
        left: x - m.actualBoundingBoxLeft,
        right: x + Math.min(m.actualBoundingBoxRight, m.width),
        top: y - m.actualBoundingBoxAscent,
        bottom: y + m.actualBoundingBoxDescent,
        turned: c.getTransform().b !== 0 || c.getTransform().e !== 0,
        canvas,
      });
      return plain(text, x, y, ...more);
    };
  }
  return canvas;
};
globalThis.document = { createElement: make };
globalThis.window = { matchMedia: () => ({ matches: false }) };
console.warn = console.log = console.error = () => {};
const { PoolWorld } = await import("./dist/scene.mjs");
const { VENUES } = await import("./dist/spatial.mjs");
let pools = 0,
  words = 0;
for (const id of Object.keys(VENUES)) {
  said.length = 0;
  new PoolWorld({ clientWidth: 1440, clientHeight: 900 }, () => {}, { headless: true, venue: VENUES[id] });
  pools++;
  words += said.length;
  for (const s of said) {
    assert.match(s.font, /Barlow Condensed/, `${id}: “${s.text}” is lettered in ${s.font}`);
    // (a symbol our font has no glyph for would be another machine's: it is painted instead, kit.mjs MARKS)
    assert.match(
      s.text,
      /^[\x20-\x7e\xa0-\xff–—‘’“”]*$/,
      `${id}: “${s.text}” has a letter our font does not`,
    );
    if (s.turned) continue; // (Karen's shouted letters, each turned about its own place)
    assert.ok(
      s.left >= -2 && s.right <= s.canvas.width + 2 && s.top >= -2 && s.bottom <= s.canvas.height + 2,
      `${id}: “${s.text}” spills off its picture (${[s.left, s.right, s.top, s.bottom].map(Math.round)} on ${s.canvas.width} x ${s.canvas.height})`,
    );
  }
}
assert.ok(words > 200, "the signs were seen: " + words);
// ---- no printed sign in a venue's model is mirrored ---------------------------------------------------------------------------
// A picture's rows run down (glTF), so a triangle seen from its front shows its picture the right way round exactly when its corners
// go the other way round on the picture: the sign of the area there says it (with the node's own, if it turns the mesh inside out).
// Every triangle of the signs' meshes, and of the cut-outs those that carry words (where those lie on the atlas).
const WORDS_CUT = {
  "cruise-club": [[0.49, 0, 0.89, 0.29]], // CAPTAIN FOR A DAY
  "river-club": [
    [0.2, 0.63, 0.89, 0.71], // TEMPLE, CAVE FALLS, SNACKS
    [0, 0.69, 0.23, 0.77], // WAY OUT?
  ],
  "senior-club": [[0, 0.49, 0.44, 0.73]], // ZIMMER PARKING
  club: [[0, 0, 1, 1]], // the banners and the clocks
  "arena-club": [[0, 0, 1, 1]],
};
// (mirrored, and nothing in them to read: where they lie, and what they are)
const NO_WORDS = { "senior-club": [{ at: [-4.15, -12.7], reach: 1.6, what: "the lounge's rug" }] };
const THREE = await import("./dist/assets/three.module.js"),
  { GLTFLoader } = await import("./dist/assets/GLTFLoader.js");
globalThis.self ||= globalThis;
let printed = 0;
for (const dir of readdirSync("dist/assets", { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  const folder = `dist/assets/${dir.name}/`;
  for (const file of readdirSync(folder)) {
    if (!file.endsWith(".glb") || !existsSync(folder + file.replace(/\.glb$/, ".json"))) continue;
    const b = readFileSync(folder + file);
    const gltf = await new Promise((done, fail) =>
      new GLTFLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), "", done, fail),
    );
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const kind = o.material.name.replace(/^H_/, ""),
        words = kind === "signs" ? [[0, 0, 1, 1]] : kind === "cut" ? WORDS_CUT[dir.name] : null;
      if (!words) return;
      const { position, uv } = o.geometry.attributes,
        index = o.geometry.index,
        turned = Math.sign(o.matrixWorld.determinant()),
        corner = new THREE.Vector3();
      for (let t = 0; t < (index || position).count; t += 3) {
        const i = [0, 1, 2].map((k) => (index ? index.getX(t + k) : t + k)),
          u = i.map((k) => uv.getX(k)),
          v = i.map((k) => uv.getY(k));
        const within = ([x0, y0, x1, y1]) =>
          Math.min(...u) >= x0 && Math.max(...u) <= x1 && Math.min(...v) >= y0 && Math.max(...v) <= y1;
        if (!words.some(within)) continue;
        const area = (u[1] - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (v[1] - v[0]);
        printed++;
        if (area * turned <= 1e-7) continue;
        const at = i
          .map((k) => corner.fromBufferAttribute(position, k).applyMatrix4(o.matrixWorld).clone())
          .reduce((a, c) => a.add(c))
          .divideScalar(3);
        assert.ok(
          NO_WORDS[dir.name]?.some((n) => Math.hypot(at.x - n.at[0], at.z - n.at[1]) < n.reach),
          `${file}: a ${kind} picture is mirrored at ${at.toArray().map((c) => c.toFixed(2))}`,
        );
      }
    });
  }
}
assert.ok(printed > 3000, "the models' printed signs were looked at: " + printed);

// ---- no sign in a venue's room is covered, or faces the wall it lies against --------------------------------------------------
// Rays from the middle of every printed face of the model, as the pool is built (with its run-time mends): a solid piece of the
// model within 0.2 m in front of the words is a post through them, a board over them or, when it takes them all, a sign turned to
// the wall. (Plants, cut-outs and glass are not solid: what grows in front of a sign is looked at by eye.)
const { dressedWorld, DRESSED } = await import("./venues-kit.mjs");
const { piecesOf } = await import("./hanging-kit.mjs");
const REACH = 0.2,
  MIDDLE = [0.3, 0.5, 0.7];
// (looked at, and as they should be: what stands before them belongs to them)
const AS_MEANT = {
  club: [
    [5.0, -16.43], // the team photograph in the glazed trophy cabinet, behind its doors' frame
    [4.6, 13.43], // the picture seen on the stairs through the glass doors
  ],
  wave: [
    [0.0, -16.58], // SURF GATE: the gate's painted wave under the words stands out of it
    [0.0, -16.71],
  ],
  cruise: [[17.17, 9.2]], // the ship's telegraph: its lever lies over its dial
  arena: [[-13.5, -15.25]], // the portrait on its easel
};
const covered = [];
let faces = 0;
for (const id of Object.keys(DRESSED)) {
  const { world, venue, root } = await dressedWorld(id),
    room = venue.room;
  const signs = [],
    solid = [];
  for (const piece of piecesOf(root)) {
    if (!/signs/.test(piece.name)) continue;
    const by = new Map();
    for (const t of piece.triangles) {
      const n = t.getNormal(new THREE.Vector3()),
        key = [n.x, n.y, n.z].map((c) => Math.round(c * 5)).join();
      if (!by.has(key)) by.set(key, { n, box: new THREE.Box3(), triangles: [], near: [] });
      const face = by.get(key);
      face.triangles.push(t);
      face.box.expandByPoint(t.a).expandByPoint(t.b).expandByPoint(t.c);
    }
    for (const face of by.values()) {
      const c = face.box.getCenter(new THREE.Vector3()),
        size = face.box.getSize(new THREE.Vector3());
      // (standing faces a player can read, inside the room)
      if (Math.abs(face.n.y) > 0.8 || size.length() < 0.25 || c.y > 4 || c.y < 0.1) continue;
      if (c.x < room.minX - 0.5 || c.x > room.maxX + 0.5 || c.z < room.minZ - 0.5 || c.z > room.maxZ + 0.5)
        continue;
      face.centre = c;
      face.reach = face.box.clone().union(face.box.clone().translate(face.n.clone().multiplyScalar(REACH)));
      signs.push(face);
    }
  }
  faces += signs.length;
  // (every solid triangle goes to the faces it could stand in front of, found by the metre)
  const cells = new Map(),
    cellsOf = (box, each) => {
      for (let x = Math.floor(box.min.x); x <= Math.floor(box.max.x); x++)
        for (let z = Math.floor(box.min.z); z <= Math.floor(box.max.z); z++) each(x * 1000 + z);
    };
  for (const face of signs) cellsOf(face.reach, (k) => (cells.get(k) || cells.set(k, []).get(k)).push(face));
  const v = new THREE.Vector3(),
    box = new THREE.Box3();
  root.traverse((o) => {
    const cls = (o.material?.name || "").replace(/^(dressed|harbourside):/, "");
    if (!o.isMesh || cls === o.material.name || /^(cut|glass|leaf|signs|shadow|nightglow|glow)/.test(cls))
      return;
    if (/^C_/.test(o.name)) return;
    const { position } = o.geometry.attributes,
      index = o.geometry.index;
    const at = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++)
      v.fromBufferAttribute(position, i)
        .applyMatrix4(o.matrixWorld)
        .toArray(at, i * 3);
    for (let t = 0; t < (index || position).count; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => (index ? index.getX(t + k) : t + k) * 3);
      box.min.set(Math.min(at[a], at[b], at[c]), Math.min(at[a + 1], at[b + 1], at[c + 1]), Math.min(at[a + 2], at[b + 2], at[c + 2])); // prettier-ignore
      if (box.min.y > 4.5) continue;
      box.max.set(Math.max(at[a], at[b], at[c]), Math.max(at[a + 1], at[b + 1], at[c + 1]), Math.max(at[a + 2], at[b + 2], at[c + 2])); // prettier-ignore
      let tri = null;
      cellsOf(box, (k) => {
        for (const face of cells.get(k) || [])
          if (face.near.at(-1) !== tri || !tri)
            if (face.reach.intersectsBox(box)) {
              tri ||= new THREE.Triangle(
                new THREE.Vector3().fromArray(at, a),
                new THREE.Vector3().fromArray(at, b),
                new THREE.Vector3().fromArray(at, c),
              );
              face.near.push(tri);
            }
      });
    }
  });
  const ray = new THREE.Ray(),
    hit = new THREE.Vector3();
  for (const face of signs) {
    // nine points over the middle of the words: across the face's width and its height
    const across = new THREE.Vector3(-face.n.z, 0, face.n.x).normalize(),
      corners = face.triangles.flatMap((t) => [t.a, t.b, t.c]),
      wide = corners.map((p) => p.dot(across)),
      x0 = Math.min(...wide),
      w = Math.max(...wide) - x0,
      centre = face.centre.dot(across),
      size = face.box.max.y - face.box.min.y;
    let blocked = 0;
    for (const u of MIDDLE)
      for (const h of MIDDLE) {
        ray.origin
          .copy(face.centre)
          .addScaledVector(across, x0 + w * u - centre)
          .addScaledVector(face.n, 0.004);
        ray.origin.y = face.box.min.y + size * h;
        ray.direction.copy(face.n);
        if (
          face.near.some(
            (t) => ray.intersectTriangle(t.a, t.b, t.c, false, hit) && hit.distanceTo(ray.origin) < REACH,
          )
        )
          blocked++;
      }
    if (
      blocked >= 2 &&
      !AS_MEANT[id]?.some(([x, z]) => Math.hypot(face.centre.x - x, face.centre.z - z) < 0.1)
    )
      covered.push(
        `${id}: ${face.centre.toArray().map((c) => c.toFixed(2))} (${blocked} of 9${blocked > 7 ? ", turned to the wall or buried" : ""})`,
      );
  }
}
assert.ok(faces > 200, "the signs in the rooms were looked at: " + faces);
assert.deepEqual(covered, [], "signs covered in their middle by a solid piece of their model");

// (the floors' painted words are pictures: tools/venues/common/floor_words.py; the shells' stencils must run the letters' rows up)
for (const venue of ["dive", "roof", "cruise"])
  assert.match(
    readFileSync(`tools/venues/${venue}/shell.py`, "utf8"),
    /v = \(dx \* s_ - dz \* c_\) \/ h \+ 0\.5/,
    venue + ": the floor's stencil is not mirrored",
  );

process.stdout.write(
  `Lettering checks passed: every sign of ${pools} pools in Barlow Condensed (no Arial, Impact, Georgia or monospace of its own), the font asked for before the first pool and never in the way, and the fitted words inside their plates and centred, measured with the game's own font files; no printed sign of a venue's model mirrored, covered or turned to a wall.\n`,
);
