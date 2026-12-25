// Achievements (achievements.mjs) and the shell bridge (platform.mjs): what earns each one, that each is earned once, that the list a
// build knows is the one Steamworks is told about, and that the bridge does nothing in a browser and passes calls on in the desktop app.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ACHIEVEMENTS, Achievements } from "./dist/achievements.mjs";
import {
  isDesktop,
  isSteam,
  platformName,
  quitGame,
  richPresence,
  setStat,
  unlockAchievement,
} from "./dist/platform.mjs";
import { SAVES } from "./dist/moments.mjs";
import * as W from "./dist/week.mjs";
import { freePlayShift } from "./dist/week.mjs";
import { CoachBot } from "./check-bot.mjs";
import { PoolSimulation, SHIFTS, LANES } from "./dist/sim.mjs";
import { isDeckPosition } from "./dist/spatial.mjs";

const make = (unlocked = []) => {
  const log = { kept: [], shown: [] };
  const a = new Achievements({
    unlocked,
    remember: (list) => log.kept.push(list),
    announce: (x) => log.shown.push(x.id),
  });
  return { a, log };
};

// ---- the list ---------------------------------------------------------------------------------------------------------------
const names = new Set(),
  texts = new Set();
{
  const ids = ACHIEVEMENTS.map((a) => a.id);
  assert.equal(new Set(ids).size, ids.length, "every id once");
  for (const a of ACHIEVEMENTS) {
    assert.match(a.id, /^[A-Z][A-Z0-9_]{2,40}$/, `${a.id}: an API name Steamworks takes`);
    assert.ok(
      a.name.length > 2 && a.name.length <= 40 && a.text.length > 10 && a.text.length <= 100,
      `${a.id}: a short name and text`,
    );
    assert.ok(!names.has(a.name.toLowerCase()), `${a.id}: a name of its own (Valve: unique)`);
    assert.ok(!texts.has(a.text.toLowerCase()), `${a.id}: a description of its own (Valve: unique)`);
    names.add(a.name.toLowerCase());
    texts.add(a.text.toLowerCase());
    assert.ok(a.icon, `${a.id}: a picture for the toast`);
  }
  assert.ok(ACHIEVEMENTS.length >= 18 && ACHIEVEMENTS.length <= 20, "18 to 20 achievements");
  for (const old of ["CLUB_CLEARED", "ALL_LEVELS", "HEALED"])
    assert.ok(!ids.includes(old), `${old} belonged to the old campaign and is gone`);
  // The text Steamworks is typed from lists exactly these (desktop/steam/achievements.md): id, name, description, hidden, icon files.
  const doc = readFileSync("desktop/steam/achievements.md", "utf8");
  const rows = new Map(
    [...doc.matchAll(/^\| `([A-Z0-9_]+)` \| (.*?) \| (.*?) \| (yes|no) \| (.*?) \| (.*?) \|$/gm)].map((m) => [
      m[1],
      m,
    ]),
  );
  assert.equal(
    rows.size,
    ACHIEVEMENTS.length,
    "the document has no achievement the game does not, and none is missing",
  );
  for (const a of ACHIEVEMENTS) {
    const m = rows.get(a.id);
    assert.ok(m, `${a.id} is in desktop/steam/achievements.md`);
    assert.equal(m[2], a.name, `${a.id}: the name matches`);
    assert.equal(m[3], a.text, `${a.id}: the description matches`);
    assert.equal(m[4], a.hidden ? "yes" : "no", `${a.id}: hidden matches`);
    assert.ok(
      m[5].includes(`ach_${a.id}.jpg`) && m[5].includes(`ach_${a.id}_locked.jpg`),
      `${a.id}: both icon files named`,
    );
    assert.ok(m[6].length > 20, `${a.id}: a picture is described`);
  }
}

// ---- one by one: what each does as a function (a lesson, a drill, the muted shifts, the thresholds) --------------------------
{
  const { a } = make();
  a.shift({ stars: 0 });
  assert.ok(a.has("FIRST_SHIFT") && !a.has("FIRST_STAR"), "a shift finished, no star yet");
  a.shift({ stars: 1, lesson: true });
  assert.ok(a.has("FIRST_STAR"), "a lesson's star is a star");
  a.shift({ stars: 3, lesson: true, summary: { bestStreak: 30 } });
  assert.deepEqual([...a.done].sort(), ["FIRST_SHIFT", "FIRST_STAR"], "but a lesson is no feat");
  const d = make();
  d.a.shift({ stars: 3, drill: true, summary: { bestStreak: 30 } });
  assert.deepEqual([...d.a.done], ["FIRST_SHIFT"], "a drill earns no star");
  const f = make();
  f.a.shift({ stars: 3, summary: { bestStreak: 11, lost: 1 } });
  assert.deepEqual(
    [...f.a.done].sort(),
    ["FIRST_SHIFT", "FIRST_STAR", "THREE_STARS"],
    "streak 11 and a guest lost",
  );
  f.a.shift({ stars: 3, summary: { bestStreak: 12, catastrophes: 1 } });
  assert.ok(f.a.has("STREAK_TOP") && !f.a.has("FLAWLESS_SHIFT"), "an accident spoils a flawless shift");
  f.a.shift({ stars: 2, summary: { bestStreak: 0 } });
  assert.ok(!f.a.has("FLAWLESS_SHIFT"), "two stars are not flawless");
  f.a.shift({ stars: 3, summary: {} });
  assert.ok(f.a.has("FLAWLESS_SHIFT"));
  // The run's thresholds.
  const w = make();
  const won = (id, extra = {}) => ({ won: true, chapter: { id, date: { id: "x" }, heat: 0 }, ...extra });
  w.a.week({ won: false, chapter: { id: 1 } }, { stars: 29, best: { club: 3 } });
  assert.equal(w.a.done.size, 0, "nothing for a week not won, 29 stars, one pool");
  w.a.week(won(2), {});
  assert.ok(!w.a.has("FIRST_DATE") && !w.a.has("OCEAN_FUND"), "week two's date is neither");
  w.a.week(won(1), { stars: 30 });
  assert.ok(w.a.has("FIRST_DATE") && w.a.has("STAR_COLLECTOR"));
  w.a.week(won(4, { chapter: { id: 4, date: { id: "ocean" }, heat: 0 } }), {});
  assert.ok(w.a.has("OCEAN_FUND"), "the Gala week's date");
  const heatDate = make();
  heatDate.a.week({ won: true, chapter: { id: 12, date: { id: "ocean" }, heat: 8 } }, {});
  assert.ok(!heatDate.a.has("OCEAN_FUND"), "the endless weeks' dates are no finale");
  const best = Object.fromEntries(Array.from({ length: 10 }, (_, i) => ["p" + i, i < 4 ? 3 : 1]));
  w.a.week({ won: false, chapter: { id: 1 } }, { best: { ...best, p9: 0 } });
  assert.ok(!w.a.has("POOL_CRAWL") && !w.a.has("GOLD_STANDARD"), "nine pools starred, four of them gold");
  w.a.week({ won: false, chapter: { id: 1 } }, { best });
  assert.ok(w.a.has("POOL_CRAWL") && !w.a.has("GOLD_STANDARD"), "ten pools starred, four gold");
  w.a.week({ won: false, chapter: { id: 1 } }, { best: { ...best, p4: 3 } });
  assert.ok(w.a.has("GOLD_STANDARD"), "five gold pools");
  const dl = make();
  dl.a.week(won(3, { deluxeDate: true }), {});
  assert.ok(dl.a.has("DELUXE_DATE"));
  // Muted: a forced incident or a recording played back earns nothing, and the shift's own saves are not kept for later.
  const m = make();
  m.a.muted = true;
  assert.equal(m.a.save("rescue"), false);
  m.a.shift({ stars: 3 });
  assert.equal(m.a.done.size, 0, "a muted shift earns nothing");
  assert.equal(m.log.kept.length, 0);
  m.a.muted = false;
  assert.equal(m.a.save("rescue"), true);
}

// ---- saves ---------------------------------------------------------------------------------------------------------------------
{
  const { a, log } = make();
  assert.equal(a.save("fish-stopped"), true, "stopping the fish kid earns one");
  assert.equal(a.save("fish-stopped"), false, "once");
  assert.deepEqual(log.shown, ["FISH_STOPPED"], "and it is announced once");
  assert.deepEqual(log.kept.at(-1), ["FISH_STOPPED"], "and kept");
  for (const [kind, id] of [
    ["rescue", "RESCUE"],
    ["cleanup", "CLEANUP"],
    ["fish-caught", "FISH_CAUGHT"],
    ["dog-out", "DOG_OUT"],
    ["red-card", "RED_CARD"],
    ["karen", "KAREN_CALMED"],
    ["breaker", "BREAKER"],
    ["shark", "LOCAL_KNOWLEDGE"],
  ]) {
    assert.ok(SAVES[kind], `${kind} is a save the game reports`);
    assert.equal(a.save(kind), true, `${kind} earns ${id}`);
    assert.ok(a.has(id));
  }
  for (const kind of ["leak", "massage", "influencer", "selfie-stopped", "monkey-out", "healed", "hauled"])
    assert.ok(SAVES[kind], `${kind} is a save the game reports`);
  assert.equal(a.save("fish-returned"), false, "a lighter save earns nothing");
  assert.equal(a.save("nonsense"), false, "nor does one that is not a save");
}

// ---- every one earned by the real game ------------------------------------------------------------------------------------------
// Each is earned here by playing real shifts with the coach bot (and, where the bot does not do it, with the same scripted controls
// the incident checks use), reading the simulation's own events and the week's own results. `earned` is the list that comes out.
const earned = new Map(); // id -> how
{
  const { a, log } = make();
  const how = (label) => {
    for (const id of log.shown) if (!earned.has(id)) earned.set(id, label);
  };
  const watch = (s) => {
    const emit = s.emit.bind(s);
    s.emit = (type, data = {}) => {
      if (type === "save") a.save(data.kind);
      return emit(type, data);
    };
  };
  // 1. A whole run of four weeks as a coach would play it (the fun report's bot): the shifts, the dates, the finale, the stars.
  {
    const seed = 4002,
      save = W.normalizeWeekSave({ v: 2, tutorial: true, lesson2: true });
    for (let g = 0; g < 40 && save.chapter <= W.FINALE_WEEK; g++) {
      if (!save.week) save.week = W.newWeek(save, (seed * 7919 + save.chapter * 104729) >>> 0);
      const w = { ...save.week, gear: save.gear, done: save.done },
        first = W.buildShift(w, null, save.known, save.seen),
        card =
          [...(first.cards || [])].sort((x, y) => y.payout - x.payout).find((c) => (c.danger || 1) <= 3)
            ?.id ?? null,
        shift = W.buildShift(w, card, save.known, save.seen),
        bot = new CoachBot(shift.tier, (seed * 31 + g * 977) >>> 0, {
          config: shift.config,
          booking: shift.booking,
          perks: shift.perks,
        });
      watch(bot.s);
      bot.run();
      const summary = bot.s.summary();
      a.shift({ stars: summary.stars, lesson: !!bot.s.config.tutorial, summary });
      const res = W.finishShift(save, shift, summary, bot.s.stats);
      a.week(res, save);
      how(`a run: week ${res.chapter.id}, shift ${g + 1}`);
      const offer = save.week ? W.pickOffer(save) : null;
      if (offer?.length) {
        const free = offer.find((x) => x.price === 0) || offer.find((x) => x.price <= save.week.fund * 0.35);
        free ? W.takePick(save, free.id) : W.skipPick(save);
      }
    }
  }
  // 2. The three this bot does not do in a run: a cramp rescued (it plays with the cramps off; the one at a person's pace meets about
  // one a shift), the fish that got loose, and the accident cleaned up by hand.
  {
    const sh = freePlayShift("club", "normal", 5),
      bot = new CoachBot(sh.tier, 5, { proactive: true, tips: true, person: true, config: sh.config });
    watch(bot.s);
    bot.run();
    how("a cramp in a shift");
  }
  {
    const bot = new CoachBot(8, 31, {
      proactive: false,
      config: { ...SHIFTS[7], chaos: [{ kinds: ["fish"], window: [20, 30] }], twist: [] },
    });
    watch(bot.s);
    bot.run();
    how("a fish loose in a shift");
  }
  {
    const s = new PoolSimulation(3, 31);
    s.schedule = [];
    s.start();
    watch(s);
    const tickN = (n) => {
      for (let i = 0; i < Math.ceil(n * 60); i++) s.tick(1 / 60);
    };
    const at = (x, z) => {
      assert.ok(isDeckPosition(x, z), `the coach's place ${x},${z} is on the deck`);
      Object.assign(s.coach, { x, z, y: 0, vx: 0, vz: 0 });
      s.clearInput();
    };
    const p = s.spawn({ type: "beginner", sick: true });
    Object.assign(p, {
      status: "swim",
      lane: 1,
      x: LANES[1],
      z: 0,
      p: 7.2,
      needsFins: false,
      problem: null,
      stomachDelay: 0.1,
    });
    p.sicknessTimer = 0.05;
    tickN(0.2);
    assert.ok(s.cleanup, "an accident in the pool");
    tickN(16);
    at(-12.3, -1.9);
    assert.ok(s.interact());
    const side = s.cleanup.x < 0 ? -1 : 1;
    at(side * 5.8, s.cleanup.z);
    assert.ok(s.scoop());
    tickN(0.5);
    at(-12.5, 0.4);
    assert.ok(s.disposeWaste());
    at(-12.3, -1.9);
    assert.ok(s.returnItem());
    for (let i = 0; i < 2; i++) {
      at(9.5, 7.8);
      assert.ok(s.fetch("chlorine"));
      at(5.8, 4);
      assert.ok(s.deliverWater(1));
    }
    tickN(3.2);
    assert.equal(s.cleanup, null, "the pool is clean again");
    how("a mess cleaned by hand");
  }
  // 3. The one that only some pools have, on its own: the influencer at the Wave Pool.
  {
    const bot = new CoachBot(8, 31, {
      config: {
        ...SHIFTS[7],
        venue: "wave",
        chaos: [{ kinds: ["influencer"], window: [30, 40] }],
        twist: [],
      },
    });
    watch(bot.s);
    bot.run();
    how("an influencer sent off");
  }
  // Every id has a way, or the check fails and says which.
  const missing = ACHIEVEMENTS.filter((x) => !a.has(x.id)).map((x) => x.id);
  assert.deepEqual(missing, [], "every achievement is earned by playing the real game: missing " + missing);
  assert.deepEqual([...earned.keys()].sort(), ACHIEVEMENTS.map((x) => x.id).sort());
  // (Free Play: a shift with its own pool and difficulty earns the shift's ones too.)
  const free = freePlayShift("club", "easy", 5),
    fb = new CoachBot(free.tier, 5, { config: free.config, perks: free.perks });
  fb.run();
  const fresh = make();
  fresh.a.shift({ stars: fb.s.summary().stars, summary: fb.s.summary() });
  for (const id of ["FIRST_SHIFT", "FIRST_STAR", "THREE_STARS", "STREAK_TOP", "FLAWLESS_SHIFT"])
    assert.ok(fresh.a.has(id), `${id} in a Free Play shift`);
}

// ---- keeping them --------------------------------------------------------------------------------------------------------------------
{
  const { a, log } = make(["RESCUE", "FROM_A_NEWER_BUILD", 7]);
  assert.deepEqual([...a.done], ["RESCUE"], "an id this build does not know is dropped");
  assert.equal(a.unlock("NOT_A_THING"), false, "and one cannot be earned");
  assert.equal(log.kept.length, 0, "nothing is written for nothing");
  assert.deepEqual(
    new Achievements({ unlocked: "garbage" }).list().filter((x) => x.done),
    [],
    "a damaged save is no achievements",
  );
  const told = [];
  a.replay((id) => told.push(id));
  assert.deepEqual(
    told,
    ["RESCUE"],
    "those already earned are told to the platform again, for Steam to keep",
  );
  assert.equal(a.list().length, ACHIEVEMENTS.length);
  assert.equal(a.list().filter((x) => x.done).length, 1);
}

// ---- the shell ---------------------------------------------------------------------------------------------------------------------
{
  assert.ok(!isDesktop() && !isSteam() && platformName() === "web", "in a browser there is no shell");
  for (const fn of [() => unlockAchievement("X"), () => setStat("n", 3), () => richPresence("hi"), quitGame])
    assert.doesNotThrow(fn, "and its calls do nothing");

  const calls = [];
  globalThis.desktop = {
    platform: "win32",
    steam: {
      available: true,
      unlock: (id) => calls.push(["unlock", id]),
      setStat: (name, value) => calls.push(["stat", name, value]),
      richPresence: (text) => calls.push(["presence", text]),
    },
    quit: () => calls.push(["quit"]),
  };
  assert.ok(isDesktop() && isSteam() && platformName() === "win32");
  unlockAchievement("RESCUE");
  setStat("shifts", 3.6);
  richPresence("Level 4");
  quitGame();
  assert.deepEqual(
    calls,
    [["unlock", "RESCUE"], ["stat", "shifts", 4], ["presence", "Level 4"], ["quit"]],
    "calls reach the app, stats as whole numbers",
  );

  globalThis.desktop = { steam: { available: false }, platform: "linux" };
  assert.ok(isDesktop() && !isSteam(), "a desktop app with no Steam running");
  assert.doesNotThrow(() => unlockAchievement("RESCUE"), "plays on without it");
  globalThis.desktop = {
    steam: {
      available: true,
      unlock() {
        throw new Error("steam is gone");
      },
    },
  };
  assert.doesNotThrow(() => unlockAchievement("RESCUE"), "even if the call throws");
  delete globalThis.desktop;
}

console.log(
  "Achievement checks passed: the 20 are unique and match the Steamworks document, each earned by playing the real game (a four-week run by the coach bot plus the scripted rest), lessons, drills and muted shifts earning less, a damaged or newer save, and the shell bridge doing nothing in a browser and passing calls on in the desktop app.",
);
