// Plays one free-play shift in Node with the coach bot (check-bot.mjs) and records it the way the game's own recorder does,
// so the page can play the very same shift again (film.cjs). Also keeps every event of the shift with its tick.
//
//   node bot-run.mjs --pool club --level hard --seed 7 [--stalk METRES] [--meet FROM-TO:METRES] [--force kind@seconds,…] [--man carl|leopard] [--clear 10] [--out run.json] [--stop SECONDS]   (also: import { playShift })
//
// The record is { v, level, seed, week:{config, perks}, ticks, vecs, inputs, checks } (dist/replay.mjs) plus:
//   meta     {pool, levelId, seed, known}  how to start the same shift in the page
//   hacks    {noCramps:true}               what the bot does that is not an input (check-bot.mjs manage(): crampAt = Infinity);
//                                          the page does the same before every tick (film.cjs)
//   events   [[tick, {event}], …]           the simulation's events (noisy ones left out), for sound and for the scanner
//   checks   a hash every 60 ticks (stateHash): film.cjs compares them, a drift is reported and the film is not trusted
import { writeFileSync } from "node:fs";
import { pathToFileURL, fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const imp = (p) => import(pathToFileURL(resolve(ROOT, p)).href);
const { freePlayShift } = await imp("dist/week.mjs");
const { PoolSimulation } = await imp("dist/sim.mjs");
const { Recorder, stateHash } = await imp("dist/replay.mjs");
const { isNoisy } = await imp("dist/trace.mjs");
const { CoachBot } = await imp("check-bot.mjs");

export const CHECK_EVERY = 60;
// What the bot's frames do besides the inputs: the same lines run in film.cjs before every tick.
export function applyHacks(s, hacks) {
  if (hacks?.noCramps) for (const p of s.people) p.crampAt = Infinity;
  // What an attentive player does with the chlorine runs and the test bot does not: the water stays clear (clarity = 100 - contamination).
  // `--clear 8` holds the contamination at 8 at most, so the Water Check stays hidden and the water blue (film.cjs does the same line).
  if (hacks?.clearWater) s.contamination = Math.min(s.contamination, hacks.clearWater);
}

// The shift the page makes for FREE PLAY at `pool`/`levelId` with the seed `seed` (film.cjs starts it the same way).
export function makeShift(pool, levelId, seed, known = []) {
  const shift = freePlayShift(pool, levelId, seed, known);
  return shift;
}

export function playShift({ pool, levelId = "hard", seed = 1, known = [], stop = Infinity, bot: botOptions = {}, force = null, man = null, clear = 0, line = 0, stalk = 0, meet = null }) {
  const shift = makeShift(pool, levelId, seed, known);
  // (man: "carl" or "leopard": which cannonball man comes; the page is given ?cannonball= the same, as the DEV tools do)
  if (man) shift.config = { ...shift.config, cannonball: man };
  const s = new PoolSimulation(shift.tier, seed, {
    config: shift.config,
    booking: shift.booking,
    perks: shift.perks,
  });
  const bot = new CoachBot(shift.tier, seed, { sim: null, ...botOptions, config: shift.config, perks: shift.perks });
  // (the bot made its own simulation: use that one, built exactly as the page builds it)
  bot.s = s;
  bot.helper = false;
  const meta = { pool, levelId, seed, known, ...(man && { man }), ...(clear && { clear }), ...(line && { line }) };
  const rec = new Recorder(s, {
    level: shift.tier,
    seed,
    week: { config: shift.config, perks: shift.perks || {} },
    booking: null,
    meta,
    hacks: { noCramps: true, ...(clear && { clearWater: clear }) },
  }, { inputs: 1e6 });
  const events = [];
  // where the coach and the visitors are, every 12 ticks (5 Hz): the scanner ranks a moment by how near the coach is to it
  const trace = [];
  const tick = s.tick;
  // force: "kind@seconds[,kind@seconds]": the DEV menu's way, an incident called up through triggerChaos (an input: it is recorded)
  const forced = (force ? String(force).split(",") : []).map((f) => f.split("@")).map(([k, t]) => ({ k, tick: Math.round(Number(t) * 60) }));
  s.tick = (dt) => {
    applyHacks(s, { clearWater: clear });
    while (forced.length && forced[0].tick <= rec.ticks) s.triggerChaos(forced.shift().k);
    const r = tick.call(s, dt);
    if (rec.ticks % 12 === 0) trace.push([rec.ticks, Math.round(s.coach.x * 100) / 100, Math.round(s.coach.z * 100) / 100, (s.visitors || []).map((v) => [v.kind, Math.round(v.x * 10) / 10, Math.round(v.z * 10) / 10]), s.people.filter((p) => p.status !== "gone" && Math.hypot(p.x - s.coach.x, p.z - s.coach.z) < 14).length, Math.round(s.contamination), Math.round(s.chlorine), s.people.filter((p) => p.status === "queue").length, Math.round(Math.min(99, ...s.people.filter((p) => p.status === "queue").map((p) => Math.hypot(p.x - s.coach.x, p.z - s.coach.z))))]);
    for (const e of s.events) events.push([rec.ticks, { ...JSON.parse(JSON.stringify(e)), ...(isNoisy(e) && { n: 1 }) }]);
    return r;
  };
  // (the bot presses E through the interaction it found: logged as the E key, which is what the page replays)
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
  // --stalk M (the store's shark picture): while the shark comes in, the coach does not run for the bell; the player walks him to M metres
  // short of the shark and stands facing it. The same setMovement inputs a player's keys give, recorded like the bot's own.
  if (stalk) {
    const move = s.setMovement,
      step = s.tick;
    let on = false;
    s.setMovement = (...a) => (on ? undefined : move.apply(s, a));
    s.tick = (dt) => {
      const k = s.shark;
      const was = on;
      on = !!k && !k.retreat;
      if (on) {
        const dx = k.x - s.coach.x,
          dz = k.z - s.coach.z,
          d = Math.hypot(dx, dz);
        move.call(s, d > stalk ? dx / d : 0, d > stalk ? dz / d : 0);
      } else if (was) move.call(s, 0, 0);
      return step(dt);
    };
  }
  // --meet "FROM-TO:METRES" (the store's snow monkey): between those seconds the player walks the coach to METRES in front of the nearest monkey
  // and stands there, so the Coach Cam (--aim monkey) sees its face. The same setMovement inputs a player's keys give, recorded.
  if (meet) {
    const [when, dist] = String(meet).split(":"),
      [from, to] = when.split("-").map((v) => Number(v) * 60);
    const move = s.setMovement,
      step = s.tick;
    let on = false;
    s.setMovement = (...a) => (on ? undefined : move.apply(s, a));
    s.tick = (dt) => {
      const m =
        rec.ticks >= from &&
        rec.ticks < to &&
        [...(s.onsen?.monkeys || [])]
          .filter((v) => v.stage !== "gone" && v.stage !== "flee")
          .sort((u, v) => Math.hypot(u.x - s.coach.x, u.z - s.coach.z) - Math.hypot(v.x - s.coach.x, v.z - s.coach.z))[0];
      const was = on;
      on = !!m;
      if (on) {
        const dx = m.x + Math.sin(m.angle || 0) * Number(dist) - s.coach.x,
          dz = m.z + Math.cos(m.angle || 0) * Number(dist) - s.coach.z,
          d = Math.hypot(dx, dz);
        move.call(s, d > 0.5 ? dx / d : 0, d > 0.5 ? dz / d : 0);
      } else if (was) move.call(s, 0, 0);
      return step(dt);
    };
  }
  // (the page counts down 3 s before the shift; the bot's own s.start() must not restart it)
  s.start({ countdown: true });
  s.start = () => {};
  // checks every CHECK_EVERY ticks (the recorder's own are every 300)
  const origAfter = rec.after.bind(rec);
  rec.after = () => {
    origAfter();
    if (rec.ticks % CHECK_EVERY === 0 && rec.ticks % 300 !== 0) rec.record.checks.push([rec.ticks, stateHash(s)]);
  };
  const frames = (bot.cap = Math.ceil(s.config.duration * 60 * 4));
  const hacksTick = s.tick;
  s.tick = (dt) => {
    // (the bot's manage() sets crampAt itself, before the tick: the hack is the same line, so only the inputs are recorded)
    return hacksTick(dt);
  };
  // --line 14: guests are sent only in a burst of 5 s every 14 s (a player who has not got to them yet), so a line of four or five waits by the
  // door; the calls the bot does not make are not in the record (this wraps the recorder's own wrapper).
  if (line) {
    const assign = s.assign;
    s.assign = (...a) => (s.time % line > line - 5 ? assign(...a) : false);
  }
  const gen = bot.run$();
  while (rec.ticks < stop * 60 && !(s.status === "ended")) {
    if (gen.next().done) break;
    bot.tickFrame();
  }
  rec.record.checks.sort((a, b) => a[0] - b[0]);
  return { sim: s, record: rec.record, events, trace, bot, shift };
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
  const t0 = Date.now();
  const r = playShift({ pool, levelId, seed, force: arg("force", null), man: arg("man", null), clear: Number(arg("clear", 0)), line: Number(arg("line", 0)), stalk: Number(arg("stalk", 0)), meet: arg("meet", null), stop: Number(arg("stop", Infinity)) });
  writeFileSync(out, JSON.stringify({ ...r.record, events: r.events, trace: r.trace }));
  console.log(
    `${out}: ${pool}/${levelId} seed ${seed}: ${r.record.ticks} ticks (${(r.record.ticks / 60).toFixed(1)} s), ${r.record.inputs.length} inputs, ${r.events.length} events, score ${Math.round(r.sim.score)}, ${((Date.now() - t0) / 1000).toFixed(1)} s to play`,
  );
}
