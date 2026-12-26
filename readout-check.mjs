// Signs whose numbers change while a shift is played (24 December 2026, scene/readout.mjs): the timing board, the Gala's scoreboard, the disco's
// equaliser and the wave machine's words. What each says, that it can be seen (the panes face the reader, the faces stand out of their box: the
// scoreboard had been black, lying in the very face of the box behind it), and that saying it sends no picture to the graphics card.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import * as THREE from "./dist/assets/three.module.js";

const runtime = process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
const { createCanvas } = runtime
  ? await import(pathToFileURL(runtime + "/@napi-rs/canvas/index.js"))
  : await import("@napi-rs/canvas");
globalThis.document = { createElement: () => createCanvas(64, 32) };
globalThis.window = { matchMedia: () => ({ matches: false }) };
console.warn = () => {}; // (the figures and models that need a browser say so as they fail, some after the last line)
const { Readout, scoreText } = await import("./dist/scene/readout.mjs");
const { PoolWorld } = await import("./dist/scene.mjs");
const { PoolSimulation } = await import("./dist/sim.mjs");
const { VENUES } = await import("./dist/spatial.mjs");
const { freePlayShift } = await import("./dist/week.mjs");

// ---- the panes ----------------------------------------------------------------------------------------------------------------
{
  const w = { textures: [] };
  const numbers = new Readout(w, {
    width: 1000,
    height: 500,
    size: [10, 5],
    styles: { big: { font: "800 40px monospace", chars: "0123456789.-" } },
  });
  assert.equal(w.textures.length, 1, "one picture of the letters, freed with the venue");
  const right = numbers.field({ x: 900, y: 100, align: "right", length: 5, style: "big", color: "#ff0000" }),
    left = numbers.field({ x: 100, y: 250, length: 5, style: "big", color: "#00ff00" }),
    middle = numbers.field({ x: 500, y: 400, align: "center", length: 5, style: "big", color: "#0000ff" });
  numbers.set(right, "12.5"); // (told before there are panes)
  const mesh = numbers.mesh();
  assert.equal(numbers.says(right), "12.5", "what was said before the panes were made is on them");
  numbers.set(left, "-7");
  numbers.set(middle, "333");
  assert.deepEqual(
    [right, left, middle].map((i) => numbers.says(i)),
    ["12.5", "-7", "333"],
  );
  // they face the reader
  const g = mesh.geometry,
    p = g.attributes.position,
    at = (k) => new THREE.Vector3().fromBufferAttribute(p, g.index.getX(k));
  for (let k = 0; k < g.index.count; k += 3) {
    const n = at(k + 1)
      .sub(at(k))
      .cross(at(k + 2).sub(at(k)));
    assert.ok(n.z > 0, "a pane faces +z, as its sign does (turned round it is not drawn at all)");
  }
  // where they stand: a field on the right ends at its x, one on the left begins there, one in the middle is even about it
  const step = (letter) => numbers.styles.big.steps.get(letter.codePointAt(0)) / 100, // (100 pixels a metre here)
    figure = step("0"),
    centre = (pane) => (p.getX(pane * 4) + p.getX(pane * 4 + 1)) / 2;
  const close = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-4, `${m}: ${a} ${b}`);
  for (const d of "123456789")
    assert.equal(step(d), figure, "every figure takes the same step: nothing jumps");
  assert.ok(step(".") <= figure, "a point takes no more than a figure");
  close(centre(4) + figure / 2, 4, "right: its last figure ends at x");
  close(centre(5) - step("-") / 2, -4, "left: its first begins at x");
  close((centre(10) + centre(12)) / 2, 0, "middle: three figures about it");
  close((p.getY(0) + p.getY(2)) / 2, 1.5, "and 100 pixels down is 1.5 m over the middle of a 5 m sign");
  numbers.set(middle, "22");
  close((centre(10) + centre(11)) / 2, 0, "two figures about it");
  // nothing is written for what stays the same, and a shorter number leaves nothing of the longer one
  const version = g.attributes.uv.version,
    picture = w.textures[0].version;
  numbers.set(right, "12.5");
  numbers.set(left, "-7");
  assert.equal(g.attributes.uv.version, version, "the same words send nothing");
  numbers.set(right, "9");
  assert.equal(numbers.says(right), "9");
  assert.equal(w.textures[0].version, picture, "a number never sends a picture");
  assert.equal(numbers.mesh().geometry, g, "every face shares the panes");
}
assert.deepEqual(
  [0, 1234, 12345, -50, -600].map((n) => scoreText(n, 4)),
  ["0000", "1234", "12345", "-50", "-600"],
);

// ---- the signs ----------------------------------------------------------------------------------------------------------------
const build = (id) => {
  const world = new PoolWorld({ clientWidth: 1440, clientHeight: 900 }, () => {}, {
      headless: true,
      venue: VENUES[id],
    }),
    sim = new PoolSimulation(13, 5, { config: freePlayShift(id, "hard", 5).config });
  world.resetActors();
  sim.start();
  const readouts = [];
  world.scene.traverse((o) => o.name === "readout" && readouts.push(o));
  let time = 0;
  return {
    world,
    sim,
    readouts,
    run(seconds) {
      for (let i = 0; i < seconds * 30; i++) {
        time += 1 / 30;
        sim.time += 1 / 30;
        for (const u of world.updaters) u(time, 1 / 30, world, sim);
        world.hall?.update?.(time, 1 / 30, world, sim); // (what only the Coach Cam sees moves with the hall)
      }
    },
  };
};
{
  const { sim, readouts, run } = build("aquatic");
  assert.equal(readouts.length, 1, "the timing board's numbers");
  const board = readouts[0].userData.readout,
    face = readouts[0].parent;
  const picture = face.material.map.version;
  sim.score = -600;
  run(8);
  assert.equal(board.says(0), "-600 PTS");
  sim.score = 1234.4;
  run(0.2);
  assert.equal(board.says(0), "01234 PTS");
  const times = [1, 2, 3, 4, 5].map((i) => +board.says(i)),
    places = [6, 7, 8, 9, 10].map((i) => +board.says(i));
  assert.ok(
    times.every((t) => t >= 24 && t <= 60.01),
    "five lanes' times: " + times,
  );
  assert.deepEqual([...places].sort(), [1, 2, 3, 4, 5], "a place each");
  assert.equal(times[places.indexOf(1)], Math.min(...times), "the first is the fastest");
  const was = board.says(1);
  run(0.2);
  assert.notEqual(board.says(1), was, "the times run");
  assert.equal(face.material.map.version, picture, "its picture is drawn once");
}
{
  const { world, sim, readouts, run } = build("arena");
  assert.equal(readouts.length, 5, "the hanging scoreboard's four faces and its underside");
  const board = readouts[0].userData.readout;
  assert.deepEqual([board.says(0), board.says(1), board.says(2)], ["0000", "0:00", ""], "before the shift");
  world.hall.setCoach(true);
  // (the box they are on is 7.24 m wide and deep, 3.64 high)
  for (const { parent } of readouts) {
    const { x, y, z } = parent.position;
    assert.ok(Math.hypot(x, z) > 3.63 || y < -1.83, "each face stands out of the box, not in its side");
  }
  sim.score = sim.config.thresholds[1];
  sim.time = sim.config.duration - 65;
  run(0.1);
  assert.equal(board.says(0), scoreText(sim.score, 4));
  assert.equal(board.says(1), "1:04");
  assert.equal(board.says(2), "★★", "two stars earned");
  sim.score = -50;
  run(0.1);
  assert.deepEqual([board.says(0), board.says(2)], ["-50", ""]);
}
{
  const { world, run } = build("disco");
  let bars = null;
  world.scene.traverse(
    (o) => o.isInstancedMesh && o.count === 24 && o.parent?.geometry?.parameters?.width === 6.4 && (bars = o),
  );
  assert.ok(bars, "the equaliser's bars");
  const picture = bars.material.map.version,
    heights = () => Array.from({ length: 24 }, (_, i) => bars.instanceMatrix.array[i * 16 + 5]);
  run(1);
  const one = heights();
  run(0.2);
  const two = heights();
  assert.ok(
    one.some((h, i) => Math.abs(h - two[i]) > 0.02),
    "they jump",
  );
  for (const h of [...one, ...two])
    assert.ok(h > 0.2 && h <= 1.3 * (140 / 160) + 1e-6, "inside the screen: " + h);
  assert.equal(bars.material.map.version, picture, "and send no picture");
}
{
  const { world, sim, run } = build("wave");
  const t = new Set();
  world.scene.traverse(
    (o) => o.material?.map?.image?.width === 512 && o.material.map.image.height === 96 && t.add(o),
  );
  assert.equal(t.size, 1, "the wave machine's board");
  const [board] = t;
  const { waveBoard } = await import("./dist/waves.mjs");
  // (a monster on its way: the words count down a second at a time, the colour flashes four times a second)
  let words = 0,
    colours = 0,
    last = "",
    lit = "",
    monster = false;
  const sent = board.material.map.version;
  for (let i = 0; i < 30 * 90 && !(monster && waveBoard(sim.waves)?.state !== "monster"); i++) {
    sim.tick(1 / 60);
    sim.tick(1 / 60);
    for (const u of world.updaters) u(i / 30, 1 / 30, world, sim);
    const b = waveBoard(sim.waves);
    monster ||= b?.state === "monster";
    const say = b ? b.state + b.text + Math.ceil(b.seconds ?? 0) : "";
    if (say !== last) (words++, (last = say));
    const c = board.material.color.getHexString();
    if (c !== lit) (colours++, (lit = c));
  }
  assert.ok(board.material.map.version - sent <= words, "its picture is drawn again only for new words");
  if (monster) assert.ok(colours > 4, "the colour flashes on the material");
}
console.log(
  "Readout checks passed: numbers as panes that pick their letters (left, right and middle, facing the reader, nothing sent for what stays), the timing board, the Gala's scoreboard standing out of its box, the equaliser's bars and the wave machine's words, each without sending its picture again.",
);
