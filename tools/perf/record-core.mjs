// (the part of record.mjs that runs in Node and in a page: run.mjs records the shift INSIDE the browser it plays it in, so every floating-point
// function is the same engine's: Node's V8 and Chromium's differ in the last digit of some, and a replay drifts from there)
// Plays one free-play shift in Node with the coach bot and records it (dist/replay.mjs), the way marketing/steam/tools/capture/bot-run.mjs
// does, so the rig can play the very same shift in a page (tools/perf/run.mjs) with the page's own frame loop. Differences from bot-run:
// an incident is forced the dev menu's way (dist/dev-menu.mjs `forceStep`: when it can start, once, through the simulation's own input) and
// the record says whether it started and when; a snow monkey or other hand-made moment is a line of `edits` applied to the simulation
// in the same tick in Node and in the page (both do exactly the same, so the hashes agree).
//
//   node tools/perf/record.mjs --pool onsen --level hard --seed 7 --force dog@6 --out run.json [--idle] [--stop SECONDS]
// The record is { v, level, seed, week, ticks, vecs, inputs, checks, meta:{pool, levelId, seed, force, forced:{ok, tick, at}}, hacks:{noCramps}, edits:[[tick, js]] }.
const { freePlayShift } = await import("../../dist/week.mjs");
const { PoolSimulation } = await import("../../dist/sim.mjs");
const { Recorder, stateHash } = await import("../../dist/replay.mjs");
const { forceStep } = await import("../../dist/dev-menu.mjs");
const { spawnMonkey } = await import("../../dist/onsen.mjs");
const { CoachBot } = await import("../../check-bot.mjs");

export const CHECK_EVERY = 60;
// What the bot's frames do besides the inputs, and the page's rig does the same before every tick.
export function applyHacks(s, hacks) {
  if (hacks?.noCramps) for (const p of s.people) p.crampAt = Infinity;
}
// Hand-made moments: `s` is the simulation. A new one is a line here.
export const EDITS = {
  // a snow monkey at the Mountain Hot Springs now (onsen.mjs spawnMonkey picks a free spring), as the director would
  monkey: "if (s.onsen) s.onsen.nextMonkey = 0;",
  // three snow monkeys in one tick (the springs they pick are the venue's own stream's)
  monkeys3: "if (s.onsen) { h.spawnMonkey(s); h.spawnMonkey(s); h.spawnMonkey(s); }",
  // the rooftop's selfie at the edge now
  selfie: "if (s.roof) s.roof.selfieIn = 0;",
  // a tummy ache now: a swimmer who is going to be sick gets the warning at once (poo, or a wee)
  poo: "const q = s.people.find((p) => p.status === 'swim' && !p.sick && !p.problem); if (q) { q.sick = true; q.sickKind = 'poo'; q.stomachDelay = 0; }",
  wee: "const q = s.people.find((p) => p.status === 'swim' && !p.sick && !p.problem); if (q) { q.sick = true; q.sickKind = 'pee'; q.stomachDelay = 0; }",
};

export function playShift({
  pool,
  levelId = "hard",
  seed = 1,
  known = [],
  stop = Infinity,
  idle = false,
  force = null,
  edits = [],
  dump = null,
  man = null,
}) {
  const shift = freePlayShift(pool, levelId, seed, known);
  // (man: "carl" or "leopard", which cannonball man comes, as `?cannonball=` gives the page)
  if (man) shift.config = { ...shift.config, cannonball: man };
  const s = new PoolSimulation(shift.tier, seed, {
    config: shift.config,
    booking: shift.booking,
    perks: shift.perks,
  });
  const bot = idle
    ? null
    : new CoachBot(shift.tier, seed, { sim: null, config: shift.config, perks: shift.perks });
  if (bot) {
    bot.s = s;
    bot.helper = false;
  }
  const meta = {
    pool,
    levelId,
    seed,
    known,
    force: force ? `${force.kind}@${force.at}` : null,
    idle,
    forcedList: [],
  };
  const rec = new Recorder(
    s,
    {
      level: shift.tier,
      seed,
      week: { config: shift.config, perks: shift.perks || {} },
      booking: null,
      meta,
      hacks: { noCramps: true },
    },
    { inputs: 1e6 },
  );
  // (`force` may be one { kind, at } or a list: the incidents one after another, each started the first tick it can from its time)
  const forceStates = (force ? [].concat(force) : []).map((f) => ({ kind: f.kind, at: f.at, held: false }));
  const editList = edits
    .map(([sec, js, name]) => [Math.round(sec * 60), js, name])
    .sort((a, b) => a[0] - b[0]);
  const done = [];
  const snaps = {};
  const tick = s.tick;
  s.tick = (dt) => {
    // (the dev menu's forced incident, through forceStep: started once, the first tick it can, recorded as an input)
    for (const fs of forceStates) {
      if (fs.done) continue;
      if (forceStep(s, fs)) {
        const o = { kind: fs.kind, ok: true, tick: rec.ticks, at: +s.time.toFixed(2) };
        meta.forcedList.push(o);
        if (!meta.forced) meta.forced = o;
      } else if (fs.done && !fs.ok) meta.forcedList.push({ kind: fs.kind, ok: false, tick: rec.ticks });
    }
    while (editList.length && editList[0][0] <= rec.ticks) {
      const [tk, js, name] = editList.shift();
      new Function("s", "h", js)(s, { spawnMonkey });
      done.push([tk, js, name]);
      if (name) meta.forcedList.push({ kind: name, ok: true, tick: tk });
    }
    const k = rec.ticks;
    const res = tick.call(s, dt);
    if (dump && k >= dump[0] && k <= dump[1])
      snaps[k] = JSON.stringify({
        co: s.coach,
        sc: s.score,
        tm: s.time,
        at: s.arrivalTime,
        np: s.people.length,
        nv: (s.visitors || []).length,
        p: s.people.map((q) => [q.id, q.x, q.z, q.status]),
        v: (s.visitors || []).map((q) => [q.id, q.x, q.z]),
      });
    return res;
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
    if (rec.ticks % CHECK_EVERY === 0 && rec.ticks % 300 !== 0)
      rec.record.checks.push([rec.ticks, stateHash(s)]);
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
  rec.record.snaps = snaps;
  return { sim: s, record: rec.record, shift };
}
