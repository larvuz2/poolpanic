// Plays one free-play shift in Node with the coach bot (check-bot.mjs) and records it the way the game's own recorder does,
// so the page can play the very same shift again (film.cjs). Also keeps every event of the shift with its tick.
//
//   node bot-run.mjs --pool club --level hard --seed 7 [--force kind@seconds,…] [--man carl|leopard] [--out run.json] [--stop SECONDS]   (also: import { playShift })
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
// bot-run-glow.mjs: bot-run.mjs (copied) with one change: the first few guests the coach picks are sent to their lane 0.8 s AFTER they are picked, so that the picked
// guest and the glowing places can be filmed (the bot picks and sends in one tick). Everything is still the simulation's own inputs, recorded at their ticks.
const { freePlayShift } = await imp("dist/week.mjs");
const { PoolSimulation } = await imp("dist/sim.mjs");
const { Recorder, stateHash } = await imp("dist/replay.mjs");
const { isNoisy } = await imp("dist/trace.mjs");
const { CoachBot } = await imp("check-bot.mjs");

export const CHECK_EVERY = 60;
// What the bot's frames do besides the inputs: the same lines run in film.cjs before every tick.
export function applyHacks(s, hacks) {
  if (hacks?.noCramps) for (const p of s.people) p.crampAt = Infinity;
}

// The shift the page makes for FREE PLAY at `pool`/`levelId` with the seed `seed` (film.cjs starts it the same way).
export function makeShift(pool, levelId, seed, known = []) {
  const shift = freePlayShift(pool, levelId, seed, known);
  return shift;
}

export function playShift({ pool, levelId = "hard", seed = 1, known = [], stop = Infinity, bot: botOptions = {}, force = null, man = null, clear = 0 }) {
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
  const meta = { pool, levelId, seed, known, ...(man && { man }), ...(clear && { clear }) };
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
    if (clear) s.contamination = Math.min(s.contamination, clear);
    while (forced.length && forced[0].tick <= rec.ticks) s.triggerChaos(forced.shift().k);
    const r = tick.call(s, dt);
    if (rec.ticks % 12 === 0) trace.push([rec.ticks, Math.round(s.coach.x * 100) / 100, Math.round(s.coach.z * 100) / 100, (s.visitors || []).map((v) => [v.kind, Math.round(v.x * 10) / 10, Math.round(v.z * 10) / 10]), s.people.filter((p) => p.status !== "gone").length, 0, 0, s.people.filter((p) => p.status === "queue").length, 0]);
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
  // the glow: the first GLOW assignments wait HOLD ticks after the pick
  const GLOW = Number(process.env.GLOW || 3), HOLD = Number(process.env.GLOW_HOLD || 50);
  // POO=n: the first n guests with a tummy ache are NOT sent home (the bot always does it at once): the mess the rules sign is about
  { const realHome = s.home.bind(s), letGo = new Set(); let left = Number(process.env.POO || 0);
    s.home = (...a) => { const p = s.people.find((q) => q.id === s.coach.selected); if (left > 0 && p?.stomachWarning && !p.queasy) { if (!letGo.has(p.id)) { letGo.add(p.id); left--; } return false; } if (p && letGo.has(p.id)) return false; return realHome(...a); }; }
  const realAssign = s.assign.bind(s);
  let pending = null, count = 0;
  // GLOW_SHOW=seconds: the pick's click (the select, and so the glow) waits for that moment, so that it can fall inside the shot.
  // GLOW_AFTER=ticks: after the send the bot waits that long, the view holds still while the guest walks off.
  const realSelect = s.select.bind(s), SHOW = Math.round(Number(process.env.GLOW_SHOW || 0) * 60), AFTER = Number(process.env.GLOW_AFTER || 0);
  let held = null, heldOnce = false, idleUntil = 0;
  s.select = (id) => { if (SHOW && !heldOnce && rec.ticks >= Number(process.env.GLOW_FROM || 0) * 60 && rec.ticks < SHOW && s.get(id)?.status === "queue") { heldOnce = true; held = id; return; } return pending ? undefined : realSelect(id); };
  // (letting go of a pick is an input of its own since 26 December: while a pick is held for the camera the bot's does not happen)
  const realUnselect = s.unselect.bind(s);
  s.unselect = () => (pending || held != null ? undefined : realUnselect());
  const [bA, bB] = String(process.env.GLOW_BLOCK || '0-0').split('-').map((x) => Number(x) * 60);
  s.assign = (...a) => { if (rec.ticks >= bA && rec.ticks < bB) return true; if (pending) return true; if (count < GLOW && rec.ticks > Math.max(400, Number(process.env.GLOW_FROM || 0) * 60) && s.people.filter((q) => q.status === "queue").length >= Number(process.env.GLOW_QUEUE || 0)) { pending = { at: Math.max(rec.ticks, held != null ? SHOW : 0) + HOLD, from: rec.ticks, a }; count++; const g = s.people.find((q) => q.id === s.coach.selected); events.push([rec.ticks, { type: "glow-pick", skill: g?.type, nervous: !!g?.nervous, vip: !!g?.vip, lane: a[0], coach: [s.coach.x, s.coach.z], guest: g && [g.x, g.z], status: g?.status, incidents: (s.visitors || []).length, queue: s.people.filter((q) => q.status === "queue").length, crowd: s.people.filter((q) => q.status !== "gone").length }]); return true; } return realAssign(...a); };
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
  const gen = bot.run$();
  while (rec.ticks < stop * 60 && !(s.status === "ended")) {
    if (held != null && rec.ticks >= SHOW) { realSelect(held); held = null; }
    if (pending && rec.ticks >= pending.at) { const p = pending; pending = null; realAssign(...p.a); idleUntil = rec.ticks + AFTER; } // (between ticks, like the bot's own inputs: so that it is recorded)
    // (while a pick is held the bot does nothing, the coach stands: otherwise it tries a second send and the game answers "Pick a waiting swimmer first")
    if (pending) { const [dx, dz, n] = String(process.env.GLOW_STEP || "0,0,0").split(",").map(Number); const age = rec.ticks - pending.from; if (!pending.still && n && age < n) { if (!pending.step) { pending.step = true; s.setMovement(dx, dz); } } else if (!pending.still) { pending.still = true; s.setMovement(0, 0); } }
    else if (rec.ticks >= idleUntil && gen.next().done) break;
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
  const r = playShift({ pool, levelId, seed, bot: process.env.BOT_PROACTIVE === "0" ? { proactive: false } : {}, force: arg("force", null), man: arg("man", null), clear: Number(arg("clear", 0)), stop: Number(arg("stop", Infinity)) });
  writeFileSync(out, JSON.stringify({ ...r.record, events: r.events, trace: r.trace }));
  console.log(
    `${out}: ${pool}/${levelId} seed ${seed}: ${r.record.ticks} ticks (${(r.record.ticks / 60).toFixed(1)} s), ${r.record.inputs.length} inputs, ${r.events.length} events, score ${Math.round(r.sim.score)}, ${((Date.now() - t0) / 1000).toFixed(1)} s to play`,
  );
}
