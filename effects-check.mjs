// The effects (scene/effects.mjs, 26 December 2026): the painted atlas, the fixed buffers, every name the game calls, nothing made
// in play, the quality and Reduce motion, the floor's markers and the lights that show where a guest can go. CPU only: no picture is drawn.
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { PoolWorld } from "./dist/scene.mjs";
import { PoolSimulation } from "./dist/sim.mjs";
import { VENUES } from "./dist/spatial.mjs";
import { CAPACITY, CELL, CLEAR_LENS, placeFill, placeRim, markerRing } from "./dist/scene/effects.mjs";
import * as THREE from "./dist/assets/three.module.js";
const runtime = process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
const { createCanvas } = runtime
  ? await import(pathToFileURL(runtime + "/@napi-rs/canvas/index.js"))
  : await import("@napi-rs/canvas");
globalThis.document = { createElement: () => createCanvas(256, 128) };
globalThis.window = { matchMedia: () => ({ matches: false }) };

// 1) The atlas: a WebP of 2048 x 512 (8 x 2 cells of 256) with alpha, small enough to load with the game.
{
  const b = readFileSync("dist/assets/fx/atlas.webp");
  assert.equal(b.toString("ascii", 8, 16), "WEBPVP8X", "the atlas is a WebP with its features");
  assert.ok(b[20] & 0x10, "with alpha");
  assert.deepEqual([b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1], [2048, 512]);
  assert.ok(statSync("dist/assets/fx/atlas.webp").size < 300_000);
  assert.ok(Object.values(CELL).every((c) => c >= 0 && c < 18));
}

const world = new PoolWorld({ clientWidth: 1440, clientHeight: 900 }, () => {}, {
  headless: true,
  venue: VENUES.club,
});
const sim = new PoolSimulation(3, 70);
sim.schedule = [];
sim.start();
const meshes = () => world.scene.children.filter((o) => o.name === "fx" || o.name === "fx-glow");
const [fx, glow] = meshes();

// 2) Two meshes, one draw each, on fixed buffers.
{
  assert.equal(meshes().length, 2);
  assert.ok(fx.geometry.isInstancedBufferGeometry && glow.geometry.isInstancedBufferGeometry);
  assert.ok(!fx.frustumCulled && !glow.frustumCulled && !fx.castShadow);
  assert.equal(glow.material.blending, THREE.AdditiveBlending);
  assert.ok(fx.material.userData.sceneLinear && !fx.material.depthWrite);
  assert.equal(world.particles.length + world.particleSpare.length, CAPACITY);
}

// 3) Every name the game calls still works; a storm of them makes nothing new and stays within the pool.
{
  for (const name of [
    "splash",
    "bigSplash",
    "sparkle",
    "fireworks",
    "confetti",
    "burst",
    "warmParticles",
    "ring",
    "feel",
  ])
    assert.equal(typeof world[name], "function", name);
  const data = fx.geometry.attributes.aPos.data.array,
    children = world.scene.children.length,
    records = new Set([...world.particleSpare, ...world.particles]);
  let most = 0;
  for (let i = 0; i < 240; i++) {
    if (i % 20 === 0) {
      world.bigSplash(0, 0, 1.5);
      world.splash(1, -0.12, 1, 45);
      world.confetti();
      world.fireworks(0, 0, 7);
      world.sparkle(0, 0);
      world.burst(0, 0);
    }
    world.sync(sim, i / 60, 1 / 60);
    most = Math.max(most, world.particles.length);
    assert.ok(fx.geometry.instanceCount <= data.length / 16);
  }
  assert.ok(most > 300 && most <= CAPACITY, "a busy moment: " + most);
  assert.equal(fx.geometry.attributes.aPos.data.array, data, "the same buffer");
  assert.equal(world.scene.children.length, children, "nothing put on the scene");
  assert.ok(
    [...world.particles, ...world.particleSpare].every((p) => records.has(p)),
    "no new records",
  );
  for (let i = 0; i < 600; i++) world.sync(sim, 5 + i / 60, 1 / 60);
  assert.equal(world.particles.length, 0, "all gone");
  assert.ok([...data].every(Number.isFinite), "no broken numbers");
}

// (the warm-up writes one of each into the buffers for its unseen drawing, and they are taken out of them before the frame the page
// shows: until 26 December 2026 a shift's first picture had a stray firework in it)
{
  world.warmParticles();
  assert.ok(fx.geometry.instanceCount > 0 && glow.geometry.instanceCount > 0, "one of each for the card");
  assert.equal(world.particles.length, 0, "and none in flight");
  const warm = PoolWorld.prototype.warmShaders.toString();
  assert.match(
    warm.slice(warm.lastIndexOf("finally")),
    /fx\.begin\(\);\s*this\.fx\.update\(0\);\s*this\.fx\.end\(\)/,
    "the frame after the warm-up starts clean",
  );
  assert.match(
    warm.slice(warm.lastIndexOf("finally")),
    /ripples\?\.still\(this\.renderer\)/,
    "and the water still",
  );
  world.sync(sim, 20, 1 / 60);
}

// 4) Less with Reduce motion and at Low; none with particles off.
{
  const count = () => {
    for (let i = 0; i < 600; i++) world.sync(sim, i / 60, 1 / 60);
    world.bigSplash(0, 0, 1);
    return world.particles.length;
  };
  const full = count();
  const real = world.reducedMotion;
  world.reducedMotion = { matches: true };
  const calm = count();
  world.reducedMotion = real;
  globalThis.__poolGfx = { plan: { shadow: 0 } };
  const low = count();
  delete globalThis.__poolGfx;
  assert.ok(calm < full && low < full, `${full} full, ${calm} calm, ${low} at Low`);
  for (let i = 0; i < 600; i++) world.sync(sim, i / 60, 1 / 60);
  world.noParticles = true;
  world.splash(0, -0.12, 0);
  world.bigSplash(0, 0);
  world.confetti();
  assert.equal(world.particles.length, 0);
  world.noParticles = false;
}

// 5) The floor's markers and the places to click take `color` and `opacity` like any material, and reach the shader.
{
  for (const m of [
    markerRing(world, 0.6, 0xffd54d),
    placeFill(world, new THREE.PlaneGeometry(1, 1)),
    placeRim(world, [
      [
        { x: 0, y: 0, z: 0 },
        { x: 1, y: 0, z: 0 },
        { x: 1, y: 0, z: 1 },
        { x: 0, y: 0, z: 1 },
      ],
    ]),
  ]) {
    m.material.opacity = 0.42;
    assert.equal(m.material.uniforms.uAlpha.value, 0.42);
    m.material.color.set(0xff0000);
    assert.equal(m.material.uniforms.uColor.value.r, 1);
  }
  // the rim's inner edge lies inside its outline, whichever way round it was given
  const square = [
    { x: 0, y: 0, z: 0 },
    { x: 2, y: 0, z: 0 },
    { x: 2, y: 0, z: 2 },
    { x: 0, y: 0, z: 2 },
  ];
  for (const loop of [square, [...square].reverse()]) {
    const at = placeRim(world, [loop], 0.3).geometry.attributes.position;
    for (let i = 1; i < at.count; i += 2)
      assert.ok(at.getX(i) > 0 && at.getX(i) < 2 && at.getZ(i) > 0 && at.getZ(i) < 2);
  }
}

// 6) The effects read the shift and never write it.
{
  const before = JSON.stringify([sim.time, sim.people, sim.coach]);
  sim.stormLevel = () => 1;
  for (let i = 0; i < 120; i++) world.sync(sim, i / 60, 1 / 60);
  delete sim.stormLevel;
  assert.equal(JSON.stringify([sim.time, sim.people, sim.coach]), before);
}
// 7) An intro camera has no confetti across its lens (26 December 2026), and starts with a clear room.
{
  world.confetti();
  world.sync(sim, 30, 1);
  assert.ok(world.particles.length > 0);
  world.camera.position.set(0, 7, 0);
  const paperNear = () => {
    const data = fx.geometry.attributes.aPos.data.array,
      stride = 16;
    let near = 0;
    for (let i = 0; i < fx.geometry.instanceCount; i++)
      if (Math.hypot(data[i * stride], data[i * stride + 1] - 7, data[i * stride + 2]) < CLEAR_LENS) near++;
    return near;
  };
  const draw = () => {
    world.fx.begin();
    world.fx.update(0);
    world.fx.end();
  };
  draw();
  assert.ok(paperNear() > 0, "paper about the camera in play");
  world.cinematic = { kind: "coach" };
  draw();
  assert.equal(paperNear(), 0, "none for an intro camera");
  world.cinematic = null;
  world.startCinematic(sim, { hold: true });
  assert.equal(world.particles.length, 0, "a clear room at the start");
  world.endCinematic();
}

console.log(
  "Effects checks passed: the atlas, two instanced meshes on fixed buffers, every effect the game calls, nothing made in a storm of them, fewer with Reduce motion and at Low, markers and place lights, the shift untouched.",
);
