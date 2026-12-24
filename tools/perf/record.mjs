// Plays one free-play shift in Node with the coach bot and records it (dist/replay.mjs), the way marketing/steam/tools/capture/bot-run.mjs
// does, so the rig can play the very same shift in a page (tools/perf/run.mjs) with the page's own frame loop. Differences from bot-run:
// an incident is forced the dev menu's way (dist/dev-menu.mjs `forceStep`: when it can start, once, through the simulation's own input) and
// the record says whether it started and when; a snow monkey or other hand-made moment is a line of `edits` applied to the simulation
// in the same tick in Node and in the page (both do exactly the same, so the hashes agree).
//
//   node tools/perf/record.mjs --pool onsen --level hard --seed 7 --force dog@6 --out run.json [--idle] [--stop SECONDS]
// The record is { v, level, seed, week, ticks, vecs, inputs, checks, meta:{pool, levelId, seed, force, forced:{ok, tick, at}}, hacks:{noCramps}, edits:[[tick, js]] }.
import { writeFileSync } from "node:fs";
import { pathToFileURL, fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const imp = (p) => import(pathToFileURL(resolve(ROOT, p)).href);
const { freePlayShift } = await imp("dist/week.mjs");
const { PoolSimulation } = await imp("dist/sim.mjs");
const { Recorder, stateHash } = await imp("dist/replay.mjs");
const { forceStep } = await imp("dist/dev-menu.mjs");
const { CoachBot } = await imp("check-bot.mjs");

export const CHECK_EVERY = 60;
// What the bot's frames do besides the inputs, and the page's rig does the same before every tick.
export function applyHacks(s, hacks) {
  if (hacks?.noCramps) for (const p of s.people) p.crampAt = Infinity;
}
// Hand-made moments: `s` is the simulation. A new one is a line here.
export const EDITS = {
  // a snow monkey at the Mountain Hot Springs now (onsen.mjs spawnMonkey picks a free spring), as the director would
  monkey: "if (s.onsen) s.onsen.nextMonkey = 0;",
};

export function playShift({ pool, levelId = "hard", seed = 1, known = [], stop = Infinity, idle = false, force = null, edits = [] }) {
  const shift = freePlayShift(pool, levelId, seed, known);
  const s = new PoolSimulation(shift.tier, seed, { config: shift.config, booking: shift.booking, perks: shift.perks });
  const bot = idle ? null : new CoachBot(shift.tier, seed, { sim: null, config: shift.config, perks: shift.perks });
  if (bot) {
    bot.s = s;
    bot.helper = false;
  }
  const meta = { pool, levelId, seed, known, force: force ? `${force.kind}@${force.at}` : null, idle };
  const rec = new Recorder(s, { level: shift.tier, seed, week: { config: shift.config, perks: shift.perks || {} }, booking: null, meta, hacks: { noCramps: true } }, { inputs: 1e6 });
  const forceState = force ? { kind: force.kind, at: force.at, held: false } : null;
  const editList = edits.map(([sec, js]) => [Math.round(sec * 60), js]);
  const done = [];
  const tick = s.tick;
  s.tick = (dt) => {
    // (the dev menu's forced incident, through forceStep: started once, the first tick it can, recorded as an input)
    if (forceState && !forceState.done && forceStep(s, forceState) && !meta.forced) meta.forced = { ok: true, tick: rec.ticks, at: +s.time.toFixed(2) };
    if (forceState?.done && !forceState.ok && !meta.forced) meta.forced = { ok: false, tick: rec.ticks };
    while (editList.length && editList[0][0] <= rec.ticks) {
      const [tk, js] = editList.shift();
      new Function("s", js)(s);
      done.push([tk, js]);
    }
    return tick.call(s, dt);
  };
  const near = s.nearestInteraction.bind(s);
  s.nearestInteraction = (...a) => {
    const o = near(...a);
    if (!o) return o;
    return {
      ...o,
      run: () => {
        if (rec.depth === 0) rec.guard(() => rec.log("interact", []));
        rec.depth++;
        try {
          return o.run();
        } finally {
          rec.depth--;
        }
      },
    };
  };
  s.start({ countdown: true });
  s.start = () => {};
  const origAfter = rec.after.bind(rec);
  rec.after = () => {
    origAfter();
    if (rec.ticks % CHECK_EVERY === 0 && rec.ticks % 300 !== 0) rec.record.checks.push([rec.ticks, stateHash(s)]);
  };
  if (bot) bot.cap = Math.ceil(s.config.duration * 60 * 4);
  const gen = bot ? bot.run$() : null;
  while (rec.ticks < stop * 60 && !(s.status === "ended")) {
    if (gen) {
      if (gen.next().done) break;
      bot.tickFrame();
    } else {
      s.tick(1 / 60);
    }
  }
  rec.record.checks.sort((a, b) => a[0] - b[0]);
  rec.record.edits = done;
  rec.record.meta = meta;
  return { sim: s, record: rec.record, shift };
}

function arg(name, d) {
  const i = process.argv.indexOf("--" + name);
  return i >= 0 ? process.argv[i + 1] : d;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const pool = arg("pool", "club"),
    levelId = arg("level", "hard"),
    seed = Number(arg("seed", 1)),
    out = arg("out", `run-${pool}-${levelId}-${seed}.json`);
  const f = arg("force", null);
  const force = f ? { kind: f.split("@")[0], at: Number(f.split("@")[1] ?? 3) } : null;
  const edits = force && EDITS[force.kind] ? [[force.at, EDITS[force.kind]]] : [];
  const t0 = Date.now();
  const r = playShift({ pool, levelId, seed, force: force && EDITS[force.kind] ? null : force, edits, idle: process.argv.includes("--idle"), stop: Number(arg("stop", Infinity)) });
  if (force && EDITS[force.kind]) r.record.meta.force = f;
  writeFileSync(out, JSON.stringify(r.record));
  console.log(`${out}: ${pool}/${levelId} seed ${seed}${f ? " force " + f : ""}: ${r.record.ticks} ticks (${(r.record.ticks / 60).toFixed(1)} s), ${r.record.inputs.length} inputs, forced ${JSON.stringify(r.record.meta.forced || null)}, score ${Math.round(r.sim.score)}, ${((Date.now() - t0) / 1000).toFixed(1)} s to play`);
}
