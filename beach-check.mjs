// Sharkfin Beach: both outcomes of the patrol, through the same controls the player uses.
import { BANANAS } from "./dist/scene/beach-sea.mjs";
import assert from "node:assert/strict";
import { createCanvas } from "@napi-rs/canvas";
import { CoachBot } from "./check-bot.mjs";
import { PoolSimulation, SHIFTS } from "./dist/sim.mjs";
import { BEACH, VENUES } from "./dist/spatial.mjs";
import { freePlayShift, FREE_LEVELS, LADDER, VENUE_INCIDENTS } from "./dist/week.mjs";
import { incidentCards } from "./dist/incident-cards.mjs";
import { SONGS } from "./dist/music.mjs";
import { WAVE } from "./dist/waves.mjs";
import { THREE } from "./dist/scene/kit.mjs";
import { useSharkTemplate } from "./dist/scene/shark-model.mjs";

const dt = 1 / 60;
const music = (shark) => Array.from({ length: 128 }, (_, i) => SONGS.beach.score(i, false, { shark })).flat();
assert.ok(music(false).some((n) => n.voice === "steel"));
assert.ok(music(true).some((n) => n.voice === "surfbass"));
assert.ok(!music(true).some((n) => n.voice === "steel"));
function patrol() {
  const bot = new CoachBot(8, 17, {
    config: { ...SHIFTS[7], venue: "beach", chaos: [], twist: [], sickRate: 0 },
  });
  const s = bot.s;
  s.schedule = [];
  s.chaosPlan = [];
  s.start();
  bot.cap = 60 * 180;
  function until(done, seconds = 30) {
    for (let i = 0; i < 60 * seconds && !done(); i++) bot.frame();
    assert.ok(done(), "within " + seconds + "s: " + done);
  }
  assert.ok(!s.triggerChaos("shark"), "no shark in empty water");
  const p = Object.assign(s.spawn({ entrance: true, type: "advanced" }), {
    crampAt: Infinity,
    sick: false,
    workTarget: 999,
  });
  until(() => p.status === "swim");
  Object.assign(p, { x: 3, z: 2, spot: { x: 3, z: 2 }, respot: 90, workTarget: 999 });
  assert.ok(s.triggerChaos("shark"));
  assert.ok(!s.triggerChaos("shark"), "only one fin at a time");
  assert.equal(s.shark.target, p.id);
  assert.ok(s.shark.x > WAVE.halfX);
  return { s, p, bot, until };
}

assert.ok(LADDER.includes("beach"));
assert.ok(BEACH.ocean && BEACH.waves && !BEACH.indoor);
assert.ok(!BEACH.isDeck(7.9, 0), "no climbing out beyond the buoys");
for (const venue of Object.values(VENUES)) {
  assert.equal(VENUE_INCIDENTS.shark.where(venue.id), venue === BEACH);
}
const park = new PoolSimulation(8, 17, { config: { ...SHIFTS[7], venue: "wave" } });
park.start();
assert.equal(park.triggerChaos("shark"), false);
assert.equal(park.toggleWaves(), true, "the wave park keeps its machine");

// A swimmer is marked, the bell takes priority over the ring beside it, the reward pays only once.
{
  const { s, p, bot, until } = patrol();
  assert.equal(s.toggleWaves(), false);
  assert.equal(s.useFixture("bell"), false, "no ringing the bell remotely");
  const before = s.score;
  const card = () => incidentCards(s).find((c) => c.id === "shark");
  assert.ok(card()?.urgent && card().timer > 0.99);
  bot.walkTo({ x: -9.9, z: 1.35 });
  assert.ok(card().timer < 1);
  assert.equal(s.nearestInteraction()?.kind, "bell");
  assert.ok(s.interact());
  assert.equal(s.shark.warned, true);
  assert.equal(s.stats.prevented, 1);
  assert.equal(s.score, before + 150);
  assert.ok(!card());
  assert.ok(!s.useFixture("bell"));
  until(() => !s.shark, 5);
  assert.ok(p.x < -5 && !s.rescue, "called into shallow water");
  assert.equal(s.stats.prevented, 1);
}

// Miss the deadline. The stranded swimmer gets a real ring, is towed to shore and recovers.
{
  const { s, p, bot, until } = patrol();
  let lastX = s.shark.x,
    lastZ = s.shark.z;
  until(() => {
    const q = s.shark;
    if (!q) return false;
    assert.ok(Math.hypot(q.x - lastX, q.z - lastZ) < 4 * dt, "no teleporting");
    lastX = q.x;
    lastZ = q.z;
    return !!s.rescue;
  }, 16);
  assert.equal(s.rescue.victim, p.id);
  assert.equal(s.rescue.stage, "stranded");
  assert.ok(Math.hypot(lastX - p.x, lastZ - p.z) < 2.5);
  assert.equal(incidentCards(s)[0].id, "rescue");
  assert.ok(!s.useFixture("bell"));
  bot.crash();
  until(() => !s.rescue);
  assert.equal(p.status, "recovering");
  until(() => !p.under && !p.problem);
  assert.ok(!s.coach.swimming && s.waves.state !== "halted");
  assert.equal(s.stats.prevented, 0);
}

// A different emergency or a swimmer leaving the water never creates a phantom rescue.
{
  const { s, p, until } = patrol();
  p.status = "gone";
  until(() => !s.shark, 6);
  assert.ok(!s.rescue);
}

for (const level of FREE_LEVELS) {
  const shift = freePlayShift("beach", level.id, 4);
  assert.equal(shift.plan.incidents.filter((k) => k === "shark").length, 1);
  const { s } = new CoachBot(shift.tier, 4, { config: shift.config }).run();
  assert.ok(s.met.includes("shark"), level.id + " patrol");
  assert.equal(s.status, "ended");
  assert.ok(s.summary().stars >= 1);
}

globalThis.document = { createElement: () => createCanvas(256, 128) };
globalThis.window = { matchMedia: () => ({ matches: false }) };
const { PoolWorld } = await import("./dist/scene.mjs");
{
  const { s, bot } = patrol();
  const w = new PoolWorld({ clientWidth: 1280, clientHeight: 720 }, () => {}, {
    headless: true,
    venue: BEACH,
  });
  const shark = w.scene.getObjectByName("Reef shark");
  assert.ok(shark && !shark.visible);
  assert.ok(w.water.material.defines.OPEN_SEA && w.water.geometry.attributes.position.count < 11000);
  const water = w.water.geometry;
  for (let i = 0; i < 60; i++) {
    bot.frame();
    w.sync(s, s.time, dt);
    assert.equal(w.water.geometry, water);
    assert.equal(shark.position.x, s.shark.x);
  }
  assert.ok(shark.visible);
  let meshes = 0;
  shark.traverse((m) => {
    if (m.isMesh) meshes++;
  });
  assert.ok(meshes <= 3, "two moving parts and one wake");
  const spray = w.scene.getObjectByName("Breaker spray");
  const buffer = spray.instanceMatrix,
    count = w.particles.length;
  w.waveBreak({ x: 2, kind: "monster", a: 0.74 });
  assert.ok(spray.visible && spray.isInstancedMesh && spray.count === 104);
  assert.equal(w.particles.length, count);
  for (let i = 0; i < 48; i++) w.sync(s, s.time + i * dt, dt);
  assert.ok(!spray.visible);
  w.waveBreak({ x: -3, kind: "normal", a: 0.25 });
  assert.ok(spray.visible && spray.count === 24 && spray.instanceMatrix === buffer);
  w.setVenue(VENUES.wave);
  assert.equal(w.scene.getObjectByName("Reef shark"), undefined);
  assert.ok(!w.water.material.defines.OPEN_SEA);
  // With its model in (a stand-in here), the shark is one swimming mesh and its wake, its shadow bending with it.
  useSharkTemplate(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 3), new THREE.MeshStandardMaterial()));
  w.setVenue(BEACH);
  const modelled = w.scene.getObjectByName("Reef shark"),
    body = modelled.getObjectByName("shark-model");
  assert.ok(body?.customDepthMaterial);
  let parts = 0;
  modelled.traverse((m) => m.isMesh && parts++);
  assert.equal(parts, 1, "one mesh: no beads");
  // Its wake is the water's: a helper at the surface is listed with the things that float.
  assert.ok(w.floaters.some((f) => f.name === "shark-wake" && f.userData.wake > 1));
  useSharkTemplate(null);
}
// no banana leaf through the Surf Shack's roof
for (const shack of VENUES.beach.furniture.filter((f) => f.kind === "surf-shack"))
  for (const [x, z, size] of BANANAS)
    assert.ok(
      Math.hypot(x - shack.x, z - shack.z) > 2.2 * size,
      `the banana at ${x}, ${z} keeps off the shack`,
    );

console.log("Sharkfin Beach passed all difficulties, bell, life-ring rescue, wave and rendering checks.");
