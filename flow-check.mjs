// Always something to do (25 December 2026, dist/flow.mjs): short shifts played by a coach bot at a person's pace hold the flow's
// limits; the same seed is the same shift; a shift built without `config.fun.flow` never meets the director; a system's `filler` is
// drawn; the last seconds have jobs in them; a guest content in the water at the whistle costs nothing; a crew's extra incidents are
// other kinds. The full measure of every pool is `node tools/flow-report.mjs`.
import assert from "node:assert/strict";
import { PoolSimulation } from "./dist/sim.mjs";
import { stateHash } from "./dist/replay.mjs";
import { crewConfig } from "./dist/crew.mjs";
import { FLOW, bodyJobs, homeContent } from "./dist/flow.mjs";
import { openJobs } from "./tools/flow-jobs.mjs";
import * as W from "./dist/week.mjs";
import { playFlow } from "./tools/flow-report.mjs";

const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;

// 1) Ten short shifts, one to three coaches.
{
  const rows = [
    ["club", 1, 1],
    ["disco", 1, 1],
    ["onsen", 2, 1],
    ["wave", 2, 1],
    ["kids", 3, 1],
    ["roof", 2, 1],
    ["resort", 2, 2],
    ["dive", 3, 2],
    ["lagoon", 2, 3],
  ].map(([pool, chapter, crew]) =>
    playFlow({ pool, chapter, day: 4, crew, kind: "person", seed: 129, seconds: 70 }),
  );
  for (const r of rows) {
    const at = r.pool + " with " + r.crew;
    assert.ok(r.nothing < 0.3, at + ": nothing to do " + r.nothing.toFixed(2));
    assert.ok(r.gap <= 14, at + ": a gap of " + r.gap + " s");
    assert.ok(r.lost < 0.4, at + ": guests lost " + r.lost.toFixed(2));
    assert.equal(r.passed, 1, at + " passed");
  }
  assert.ok(mean(rows.map((r) => r.nothing)) < 0.14, "nothing to do " + mean(rows.map((r) => r.nothing)));
  assert.ok(mean(rows.map((r) => r.gap)) < 7, "gaps " + mean(rows.map((r) => r.gap)));
  assert.ok(mean(rows.map((r) => r.lost)) < 0.15, "lost " + mean(rows.map((r) => r.lost)));
}

// A shift of the week at `pool`, ready to play.
function shiftAt(pool, { chapter = 2, flow = true, seed = 7 } = {}) {
  const week = {
    chapter,
    shift: 3,
    seed,
    pools: Array(6).fill(pool),
    perks: [],
    history: [],
    known: W.INCIDENT_ORDER,
  };
  const { config } = W.buildShift(week, null, week.known, W.POOL_IDS);
  if (!flow) config.fun = { ...config.fun, flow: false };
  return config;
}
const run = (sim, seconds, each = () => {}) => {
  for (let t = 0; t < seconds * 60 && sim.status !== "ended"; t++) {
    sim.tick(1 / 60);
    sim.events.length = 0;
    each(sim, t);
  }
};
const send = (sim, t) => {
  if (t % 30) return;
  const p = sim.people.find((q) => q.status === "queue" && !q.finsFirst);
  if (!p) return;
  sim.select(p.id);
  sim.assign(p.id % sim.lanes.length);
};
const start = (config, seed = 11) => {
  const sim = new PoolSimulation(8, seed, { config });
  sim.start();
  return sim;
};

// 2) The same seed, the same shift; a shift without the flow never meets the director.
{
  const a = start(shiftAt("club")),
    b = start(shiftAt("club"));
  run(a, 45, send);
  run(b, 45, send);
  assert.ok(a.flow, "the director ran");
  assert.equal(stateHash(a), stateHash(b), "the same seed, the same shift");
  const old = start(shiftAt("club", { flow: false }));
  run(old, 40, send);
  assert.equal(old.flow, undefined, "no director");
  assert.ok(Math.max(...old.schedule.map((e) => e.at)) < old.config.duration - 25, "arrivals as they were");
  const flowing = start(shiftAt("club"));
  assert.ok(
    Math.max(...flowing.schedule.map((e) => e.at)) > flowing.config.duration - 16,
    "guests to the end",
  );
}

// 3) A system's own filler is drawn (the runner's and the asks' way in), and too much holds the arrivals.
{
  const sim = start({ ...shiftAt("disco"), chaos: [], twist: [], big: null });
  let drawn = 0,
    waiting = 0;
  sim.systems = [
    ...sim.systems,
    {
      key: "dummy",
      open: () => waiting,
      filler: { weight: 1, quick: true, can: () => true, start: () => ++drawn > 0 },
    },
  ];
  // (nobody mops here: the deck is kept dry, so that it goes quiet)
  run(sim, 60, (s, t) => {
    send(s, t);
    s.wetSpots.length = 0;
  });
  assert.ok(drawn >= 2, "the dummy filler was drawn (" + drawn + ")");
  waiting = 20;
  const next = () => sim.schedule[sim.nextArrival]?.at;
  const before = next(),
    had = drawn;
  run(sim, 3);
  assert.ok(next() > before, "arrivals held back");
  assert.equal(drawn, had, "nothing new");
  run(sim, 40);
  assert.ok(sim.flow.pushed <= FLOW.maxPush, "but never for long");
  assert.ok(bodyJobs(sim) >= 20);
}

// 4) The last call has jobs in it.
{
  let looked = 0,
    busy = 0;
  for (const pool of ["club", "onsen"]) {
    const sim = start(shiftAt(pool));
    run(sim, 400, (s, t) => {
      send(s, t);
      if (t % 30 || s.status !== "playing" || s.config.duration - s.time > 25) return;
      looked++;
      if (openJobs(s).length) busy++;
    });
  }
  assert.ok(looked > 40 && busy / looked > 0.85, "jobs in the last seconds (" + busy + "/" + looked + ")");
}

// 5) At the whistle: content in the water goes home content; waiting long, or in trouble, costs.
{
  const config = { ...shiftAt("club"), chaos: [], twist: [], big: null };
  const sim = start(config);
  run(sim, 20, send);
  const p = sim.people.find((q) => q.status === "swim");
  assert.ok(p, "somebody swims");
  assert.ok(homeContent(sim, p));
  assert.ok(!homeContent(sim, { ...p, h: 10 }) && !homeContent(sim, { ...p, problem: "cramp" }));
  assert.ok(!homeContent(sim, { ...p, status: "queue", wait: FLOW.waited + 1 }));
  assert.ok(!homeContent(sim, { ...p, status: "injured" }));
  for (const q of sim.people)
    if (q.status !== "gone")
      Object.assign(q, { status: "swim", h: 90, problem: null, stomachWarning: false });
  const lost = sim.stats.lost,
    n = sim.people.filter((q) => q.status !== "gone").length;
  sim.time = sim.config.duration;
  sim.rescue = null;
  sim.tick(1 / 60);
  assert.equal(sim.status, "ended");
  assert.equal(sim.stats.lost, lost, "nobody lost");
  assert.equal(sim.stats.home, n, "they went home content");
}

// 6) A crew: fewer guests than before, and incidents of other kinds than the shift's own.
{
  const config = shiftAt("club", { chapter: 3 }),
    crew = crewConfig(config, 3),
    own = new Set(config.chaos.flatMap((e) => e.kinds));
  assert.ok(config.spare?.length && config.spare.every((k) => !own.has(k)));
  const extra = crew.chaos.slice(config.chaos.length);
  assert.ok(extra.length > config.spare.length, "(more than the other kinds there are)");
  assert.deepEqual(
    new Set(extra.slice(0, config.spare.length).flatMap((e) => e.kinds)),
    new Set(config.spare),
    "every other kind first, each once",
  );
  assert.ok(
    extra.slice(config.spare.length).every((e) => own.has(e.kinds[0])),
    "and only then the shift's own again",
  );
  assert.ok(crew.total < (config.total / config.solo) * 1.25, "not the flood it was (" + crew.total + ")");
  assert.ok(crew.total > config.total);
}

console.log(
  "Flow checks passed: short shifts alone and in crews always have something to do and lose few guests; the same seed the same shift; " +
    "no director without the flow; a system's filler drawn and arrivals held when full; jobs to the last seconds; the content go home " +
    "content; a crew's extra incidents of other kinds.",
);
