// The week (dist/week.mjs, dist/week-ui.mjs, dist/marina.mjs): the game's main loop since 16 October 2026. Six shifts, Monday to
// Saturday, to fill the Date Fund for a Sunday date with Marina; a shift not passed pays nothing but the week goes on; a Sunday short of
// the goal is game over (the run starts again at week 1); the levels are random from the week's band (difficulty by week, Phase 2),
// the incidents drawn, not written; the shop's perks are paid out of the Date Fund (one money, Phase 2); a level passed opens in free
// play. This plays runs through the pure rules, plays the first weeks of a run with the coach bot, and checks the game is wired to
// it. (The ladder, the finale, the gear and the album: progress-check.mjs.)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  WEEK_KEY,
  DAYS,
  DATE_DAY,
  SHIFTS_PER_WEEK,
  BASE_GOAL,
  GOAL_SHARE,
  FIRST_SHIFT,
  TOP_TIER,
  WEEK_BANDS,
  bandOf,
  tierScale,
  scoreScale as poolScale,
  LADDER,
  FINALE_WEEK,
  FINALE_POOL,
  perkPrice,
  rerollPrice,
  stepOf,
  tierFor,
  vipCount,
  INCIDENT_ORDER,
  INCIDENTS,
  TWIST_RULES,
  CHAPTERS,
  PERKS,
  WISHES,
  REROLL_PRICE,
  chapterFor,
  perkEffects,
  shopOffer,
  drawWishes,
  checkWishes,
  directShift,
  incidentCount,
  BIG_ROOM,
  dayDoors,
  VENUE_INCIDENTS,
  SOLO_CROWD,
  FUN_SCALE,
  buildShift,
  shiftPay,
  passMark,
  newWeek,
  normalizeWeekSave,
  finishShift,
  outlook,
  buyPerk,
  reroll,
  stream,
  textsPassed,
  POOLS,
  POOL_IDS,
  weekPools,
  scoreScale,
} from "./dist/week.mjs";
import { scene, VIDEOS } from "./dist/marina.mjs";
import { panelHtml } from "./dist/cinematic.mjs";
import { SHIFTS, PoolSimulation, freePlayGuests } from "./dist/sim.mjs";
import { TWISTS } from "./dist/incidents/twist.mjs";
import { CoachBot } from "./check-bot.mjs";
import { makeSim } from "./tools/replay.mjs";

const freshSave = (over = {}) => normalizeWeekSave({ chapter: 1, ...over });
const summary = (score, stars, extra = {}) => ({
  score,
  stars,
  served: 8,
  happy: 0,
  lost: 3,
  bestStreak: 0,
  collisions: 2,
  avgWait: 30,
  avgHappiness: 40,
  catastrophes: 0,
  ...extra,
});

// 1) The data: six days and a Sunday; the incident order names each incident once; every week's date and goal, dearer and better paid
// as the run goes on, the ocean trip the fourth; every perk, wish and twist rule is complete.
assert.equal(DAYS.length, 6);
assert.equal(SHIFTS_PER_WEEK, 6);
assert.equal(DAYS.at(-1), "Saturday");
assert.equal(DATE_DAY, "Sunday");
assert.ok(WEEK_KEY.startsWith("pool-panic."));
assert.deepEqual(
  [...INCIDENT_ORDER].sort(),
  Object.keys(INCIDENTS).sort(),
  "the order names every incident once",
);
for (let n = 1; n <= 12; n++) {
  const ch = chapterFor(n);
  assert.ok(ch.goal > 0 && ch.pay > 0 && ch.date.icon && ch.date.name, "week " + n);
  if (n > 1)
    assert.ok(ch.goal > chapterFor(n - 1).goal && ch.pay > chapterFor(n - 1).pay, "dearer, better paid");
}
assert.equal(
  chapterFor(1).goal,
  Math.round((BASE_GOAL * GOAL_SHARE[0]) / 10) * 10,
  "week 1's goal: a learner's week",
);
assert.equal(chapterFor(CHAPTERS.length).date.id, "ocean", "the fourth date is the ocean trip");
assert.ok(chapterFor(CHAPTERS.length + 1).heat === 1, "the weeks go on after it");
assert.equal(chapterFor(0).id, 1);
for (const [id, p] of Object.entries(PERKS)) {
  assert.ok(p.icon && p.name && p.text && p.price > 0, id + " is a full perk");
  assert.ok(
    p.sim ||
      p.director ||
      p.vipTip ||
      p.wishes ||
      p.sponsor ||
      p.insurance ||
      p.crowd ||
      p.vips ||
      p.must ||
      p.pays ||
      p.budget ||
      p.highRoller ||
      p.piggy ||
      p.star,
    id + " does something",
  );
}
for (const [id, w] of Object.entries(WISHES)) assert.ok(w.icon && w.text && w.say && w.met && w.pay > 0, id);
for (const kind of Object.keys(TWIST_RULES)) assert.ok(TWISTS[kind], kind + " is a twist the game has");

// 1b) The difficulty (by week, Phase 2): the first shift of a run is a gentle minute on level 1 with no incident and no VIP; then a
// level from the week's band (never back to level 1, Monday at its foot and Saturday at its top), the same level for the same week;
// VIPs from the second shift, more as the run goes on; past the last band, more swimmers and higher targets.
{
  const save = freshSave();
  save.week = newWeek(save, 42);
  const first = buildShift(save.week, null, save.known);
  assert.equal(first.step, 0);
  assert.equal(first.tier, 1);
  assert.equal(first.config.duration, FIRST_SHIFT.duration, "about a minute");
  assert.equal(first.plan.chaos.length, 0, "no incident");
  assert.equal((first.config.vipAt || []).length, 1, "one VIP even in the first minute (VIPs always)");
  assert.ok(first.pass <= 200, "easy to pass (" + first.pass + ")");
  for (let chapter = 1; chapter <= 10; chapter++)
    for (let day = chapter === 1 ? 1 : 0; day < SHIFTS_PER_WEEK; day++) {
      const t = new Set();
      for (let seed = 1; seed <= 150; seed++) t.add(tierFor(chapter, day, stream(seed)));
      const [lo, hi] = bandOf(chapter);
      assert.ok(
        [...t].every((x) => x >= Math.max(2, lo) && x <= Math.min(TOP_TIER, hi)),
        "in the week's band, never level 1 again",
      );
    }
  assert.ok(
    WEEK_BANDS.every(([lo, hi], i) => i === 0 || (lo >= WEEK_BANDS[i - 1][0] && hi >= WEEK_BANDS[i - 1][1])),
  );
  assert.equal(WEEK_BANDS.at(-1)[1], TOP_TIER, "the bands reach the gala's level");
  assert.equal(vipCount(0), 1);
  assert.equal(vipCount(1), 2);
  for (let step = 0; step < 99; step++) assert.ok(vipCount(step) >= 1, "VIPs in every shift");
  assert.ok(vipCount(12) > vipCount(1) && vipCount(99) === 6, "more VIPs as the run goes on, six at most");
  for (let step = 1; step < 30; step++) {
    const w = { ...newWeek(freshSave(), 900 + step), chapter: Math.floor(step / 6) + 1, shift: step % 6 };
    assert.equal(stepOf(w), step);
    const sh = buildShift(w, null, INCIDENT_ORDER);
    // (never more than a quarter of one coach's crowd, 16 November 2026)
    assert.ok(
      (sh.config.vipAt || []).length >=
        Math.min(vipCount(step), Math.max(1, Math.round(sh.config.total * 0.25))),
      "VIPs in shift " + step,
    );
    for (const f of sh.config.vipAt || []) assert.ok(f > 0.05 && f < 0.95);
    assert.deepEqual(
      buildShift(w, null, INCIDENT_ORDER).config,
      sh.config,
      "the same week builds the same shift",
    );
  }
  // (At Splash Park.) Past the last band: a bigger crowd and higher targets than the level's own, scaled for the pool and level.
  const at = (chapter) => ({ ...newWeek(freshSave(), 7), chapter, shift: 5, pools: Array(6).fill("resort") });
  const past = buildShift(at(WEEK_BANDS.length + 2), null, INCIDENT_ORDER),
    plainTargets = SHIFTS[past.tier - 1].thresholds.map(
      // (one coach's crowd and the fun plan's points are in every target: SOLO_CROWD, FUN_SCALE)
      (t) =>
        Math.round(
          (t * poolScale("resort", past.tier) * tierScale(past.tier) * SOLO_CROWD * FUN_SCALE) / 50,
        ) * 50,
    );
  assert.ok(
    past.config.total > SHIFTS[past.tier - 1].total * SOLO_CROWD,
    "past the last band: a bigger crowd than one coach's",
  );
  assert.ok(past.config.thresholds[0] > plainTargets[0], "and higher targets");
  assert.equal(past.step, (WEEK_BANDS.length + 1) * 6 + 5);
}

// 1c) The pools (the creator, 16 October 2026: "all of these pools… can appear in every week… random… you cannot repeat venue per
// week"; Phase 2: from the pools opened on the ladder): with every pool open, a week is six different pools drawn at random, in a
// random order (any pool of the ladder in any week, the first Monday of a run at the Community Pool, the gentle minute), the ones
// left out changing week to week, the same order for the same week and a different one for another; the Grand Gala Arena only as
// the season finale (Saturday of week 4) and in the weeks after it. A shift is its pool's: the venue, the look, the crowd; the
// Aquatic Centre is a competitive pool (few beginners, no aqua guest written in, more VIPs, smaller and faster crowds, no
// trampoline) where Marco "the Missile" always swims.
{
  assert.deepEqual(POOL_IDS, [
    "club",
    "resort",
    "lagoon",
    "aquatic",
    "disco",
    "kids",
    "senior",
    "river",
    "wave",
    "beach",
    "roof",
    "cruise",
    "onsen",
    "dive",
    "arena",
  ]);
  const sitsOut = new Set(),
    orders = new Set(),
    inWeekOne = new Set(),
    tuesday = new Set(),
    weeks = Object.fromEntries(LADDER.map((id) => [id, 0]));
  let later = 0;
  for (let chapter = 1; chapter <= 6; chapter++)
    for (let seed = 1; seed <= 150; seed++) {
      const days = weekPools(chapter, seed * 7919);
      assert.equal(days.length, SHIFTS_PER_WEEK);
      assert.ok(
        days.every((d) => POOL_IDS.includes(d)),
        "only pools that exist",
      );
      assert.equal(new Set(days).size, SHIFTS_PER_WEEK, "never the same pool twice in a week: " + days);
      if (chapter < FINALE_WEEK) assert.ok(!days.includes(FINALE_POOL), "the arena waits for the finale");
      if (chapter === FINALE_WEEK) assert.equal(days.indexOf(FINALE_POOL), SHIFTS_PER_WEEK - 1);
      for (const id of LADDER) if (!days.includes(id)) sitsOut.add(id);
      if (chapter === 1) {
        assert.equal(days[0], "club", "the first Monday is the Community Pool");
        days.forEach((d) => inWeekOne.add(d));
        tuesday.add(days[1]);
      } else if (chapter < FINALE_WEEK) {
        later++;
        days.forEach((d) => weeks[d]++);
      }
      assert.deepEqual(weekPools(chapter, seed * 7919), days, "the same week, the same order");
      orders.add(days.join());
    }
  assert.ok(orders.size > 300, "a different mix most weeks (" + orders.size + ")");
  assert.deepEqual(
    [...inWeekOne].sort(),
    [...LADDER].sort(),
    "with all open, every pool can come in the first week",
  );
  assert.deepEqual([...tuesday].sort(), LADDER.filter((id) => id !== "club").sort(), "and on any day");
  assert.deepEqual([...sitsOut].sort(), [...LADDER].sort(), "any pool may sit a week out");
  for (const [id, n] of Object.entries(weeks))
    assert.ok(
      Math.abs(n / later - SHIFTS_PER_WEEK / LADDER.length) < 0.08,
      id + " in about half the weeks (" + (n / later).toFixed(2) + ")",
    );
  // Every shift of a week plays in its day's pool.
  const save = freshSave();
  save.week = newWeek(save, 4242);
  for (let i = 0; i < SHIFTS_PER_WEEK; i++) {
    const sh = buildShift({ ...save.week, shift: i }, null, INCIDENT_ORDER);
    assert.equal(sh.pool, save.week.pools[i]);
    assert.equal(sh.config.venue, sh.pool === "club" ? "club" : sh.pool);
    assert.equal(sh.config.name, POOLS[sh.pool].name, "the shift is named after its pool");
  }
  // The Aquatic Centre at every difficulty.
  for (let step = 1; step < 30; step++) {
    const w = {
      ...newWeek(freshSave(), 300 + step),
      chapter: Math.floor(step / 6) + 1,
      shift: step % 6,
      pools: Array(6).fill("aquatic"),
    };
    const sh = buildShift(w, null, INCIDENT_ORDER),
      c = sh.config;
    assert.equal(c.venue, "aquatic");
    assert.equal(c.star.id, "marco", "Marco always swims here");
    assert.equal(c.aqua, false);
    assert.ok(c.mix[0] <= 0.1 && c.mix[2] - c.mix[0] >= 0.85, "mostly Intermediates and Pros");
    assert.ok(!c.daredevilAt, "no trampoline, no daredevils");
    assert.ok(!c.twist.some((t) => t.kind === "class" || t.kind === "storm"), "no aqua class, no storm");
    assert.ok(
      (c.vipAt || []).length >= Math.min(7, vipCount(step) + 1, Math.max(1, Math.round(c.total * 0.25))),
      "one more VIP than anywhere else (a quarter of the crowd at most)",
    );
    if (sh.step < TOP_TIER - 1)
      assert.ok(c.total < SHIFTS[sh.tier - 1].total || c.total <= 6, "a smaller crowd than the level's");
    const sim = new PoolSimulation(sh.tier, 5, { config: c }),
      types = sim.schedule.map((e) => e.type);
    assert.equal(sim.schedule.filter((e) => e.star === "marco").length, 1, "Marco once");
    assert.ok(!types.includes("aqua") && !types.includes("daredevil"));
    assert.equal(types[0], "intermediate", "the line opens with no beginner");
  }
  // The Aqua Disco at every difficulty: a class of aqua dancers (whatever the level's mix wrote), Marco and the VIPs dancing too,
  // every incident still in the draw, no swim team and no aqua-class twist (the whole shift is one), its own lights.
  for (let step = 1; step < 30; step++) {
    const w = {
      ...newWeek(freshSave(), 900 + step),
      chapter: Math.floor(step / 6) + 1,
      shift: step % 6,
      pools: Array(6).fill("disco"),
    };
    const sh = buildShift(w, null, INCIDENT_ORDER),
      c = sh.config;
    assert.equal(c.venue, "disco");
    assert.equal(c.lighting, "disco");
    assert.equal(sh.icon, "🪩");
    assert.ok(!c.twist.some((t) => t.kind === "class" || t.kind === "team"), "no swim team, no class twist");
    const sim = new PoolSimulation(sh.tier, 7, { config: c });
    sim.start();
    for (let i = 0; i < 1600 && sim.status === "playing"; i++) sim.tick(0.05);
    const guests = sim.people.filter((p) => !p.chaos && p.type);
    assert.ok(guests.length > 0);
    assert.ok(
      guests.every((p) => p.type === "aqua"),
      "only aqua dancers in the disco",
    );
  }
  {
    // Every incident can be drawn in the disco.
    const kinds = new Set();
    for (let r = 0; r < 200; r++) {
      const w = {
        ...newWeek({ chapter: 3 }, 77 + r * 13),
        shift: 3 + (r % 3),
        pools: Array(6).fill("disco"),
      };
      for (const e of buildShift(w, null, INCIDENT_ORDER).config.chaos || [])
        e.kinds.forEach((k) => kinds.add(k));
    }
    for (const k of INCIDENT_ORDER) assert.ok(kinds.has(k), k + " happens in the disco");
  }
  // The Kids Pool at every difficulty (16 October 2026): only kids (whatever the level's mix wrote), no Marco, no VIP written in
  // as a grown-up (a VIP is a kid there too), more sick guests and half of them a wee, every incident still in the draw.
  for (let step = 1; step < 30; step++) {
    const w = {
      ...newWeek(freshSave(), 1300 + step),
      chapter: Math.floor(step / 6) + 1,
      shift: step % 6,
      pools: Array(6).fill("kids"),
    };
    const sh = buildShift(w, null, INCIDENT_ORDER),
      c = sh.config;
    assert.equal(c.venue, "kids");
    assert.equal(sh.icon, "🦆");
    assert.ok(!c.star, "no Marco at the Kids Pool");
    assert.ok(c.sickRate > 0.2 && c.peeShare === 0.5, "more upset tummies, half of them a wee");
    const sim = new PoolSimulation(sh.tier, 11, { config: c });
    sim.start();
    for (let i = 0; i < 1200 && sim.status === "playing"; i++) sim.tick(0.05);
    const guests = sim.people.filter((p) => !p.chaos && p.type);
    assert.ok(guests.length > 0);
    assert.ok(
      guests.every((p) => p.type === "child"),
      "only kids at the Kids Pool",
    );
  }
  {
    const kinds = new Set();
    for (let r = 0; r < 200; r++) {
      const w = { ...newWeek({ chapter: 3 }, 91 + r * 13), shift: 3 + (r % 3), pools: Array(6).fill("kids") };
      for (const e of buildShift(w, null, INCIDENT_ORDER).config.chaos || [])
        e.kinds.forEach((k) => kinds.add(k));
    }
    for (const k of INCIDENT_ORDER) assert.ok(kinds.has(k), k + " happens at the Kids Pool");
  }
  // Marco everywhere (the creator, 16 October 2026): in more than half the shifts of a week, at every pool, always at the Aquatic Centre;
  // and in more than half of free play's shifts too, from the seed (so a replay has him), with VIPs in every free-play level but the first.
  {
    const seen = {};
    let marco = 0,
      shifts = 0;
    for (let r = 0; r < 300; r++) {
      const w = newWeek({ chapter: 1 + (r % 4) }, 5000 + r * 31);
      for (let d = 0; d < SHIFTS_PER_WEEK; d++) {
        const sh = buildShift({ ...w, shift: d }, null, INCIDENT_ORDER);
        shifts++;
        if (sh.config.star) {
          marco++;
          seen[sh.pool] = (seen[sh.pool] || 0) + 1;
          assert.equal(sh.config.star.id, "marco");
          assert.ok(sh.config.star.at >= 0.25 && sh.config.star.at <= 0.65);
        } else assert.notEqual(sh.pool, "aquatic", "Marco always at the Aquatic Centre");
        assert.ok((sh.config.vipAt || []).length >= 1, "VIPs in every shift");
      }
    }
    assert.ok(
      marco / shifts > 0.55,
      "Marco in more than half the shifts (" + (marco / shifts).toFixed(2) + ")",
    );
    assert.deepEqual(
      Object.keys(seen).sort(),
      POOL_IDS.filter((id) => id !== "kids" && id !== "roof").sort(),
      "Marco at every pool but the Kids Pool and the Rooftop Pool (nobody swims there)",
    );
    let free = 0;
    for (let i = 0; i < 1000; i++) if (freePlayGuests(1e6 + i * 7919, 1 + (i % 20)).star) free++;
    assert.ok(free / 1000 > 0.5, "Marco in more than half of free play");
    assert.deepEqual(freePlayGuests(42, 1), {}, "level 1 keeps its four written guests");
    for (let level = 2; level <= SHIFTS.length; level++) {
      const g = freePlayGuests(777, level);
      assert.deepEqual(freePlayGuests(777, level), g, "the same seed, the same guests");
      assert.ok(SHIFTS[level - 1].vipAt?.length || g.vipAt?.length >= 1, "VIPs in free play level " + level);
    }
  }
  // Star targets: the season's own where a level was made for that floor plan, scaled elsewhere (the coach bot's measure).
  for (let tier = 1; tier <= TOP_TIER; tier++) {
    // (since Phase 3 a week's shift has a big moment and tips its level was not written with: even on its own floor plan the
    // targets ask a little more, never less)
    const own = scoreScale(tier <= 10 ? "club" : "resort", tier);
    assert.ok(own >= 1 && own <= 1.25, "the season's own floor plan " + tier + ": " + own);
    for (const v of [
      "club",
      "resort",
      "lagoon",
      "arena",
      "aquatic",
      "disco",
      "kids",
      "senior",
      "river",
      "wave",
      "beach",
      "roof",
      "cruise",
      "onsen",
      "dive",
    ])
      // (the Lazy River's late crowd outgrows its ten tubes: its targets drop to 0.4, recalibrated 19 October 2026; Phase 3,
      // 20 October, recalibrated every pool again with the big moment, the tips and the streak's tiers, which the Aqua Disco and
      // the Mountain Hot Springs, whose base levels were written for lanes, score the most from)
      assert.ok(
        scoreScale(v, tier) >= (v === "river" ? 0.3 : 0.5) && scoreScale(v, tier) <= 2.2,
        v + " " + tier,
      );
  }
}

// 2) The director: a gentle first Monday, then new trouble every shift until all five are met (the creator, 17 October 2026: "I
// never got Karen, I never got the cannonballs… a fair mix"; from the fourth shift the opening's layers, 25 December 2026,
// `OPENING`), only incidents the player has met plus the new ones,
// spread over the shift and never in its last 20 s, twists only where the pool allows them, the same draw for the same week, and
// a different one for another.
{
  let surprises = 0;
  const tuesdays = new Set();
  for (let seed = 1; seed <= 120; seed++) {
    const save = freshSave();
    save.week = newWeek(save, seed * 2654435761);
    for (let i = 0; i < SHIFTS_PER_WEEK; i++) {
      const sh = buildShift(save.week, null, save.known);
      const kinds = sh.plan.chaos.map((c) => c.kinds[0]);
      if (i === 0) assert.equal(kinds.length, 0, "the gentle first Monday has no roaming incident");
      const next = INCIDENT_ORDER.find((k) => !save.known.includes(k)),
        fresh = sh.plan.fresh;
      for (const k of kinds)
        // (a pool's own incident, the massage or the influencer, comes whenever the pool has what it needs: since 16 November
        // 2026 a first week can be at such a pool)
        assert.ok(
          save.known.includes(k) || fresh.includes(k) || VENUE_INCIDENTS[k],
          `only met incidents, or new ones (${k})`,
        );
      if (i >= 1 && next) assert.equal(fresh[0], next, "something new every shift from Tuesday");
      for (const k of fresh) assert.ok(kinds.includes(k), "what is new comes: " + k);
      assert.equal(sh.plan.surprise, fresh[0] || null);
      surprises += fresh.length;
      for (const c of sh.plan.chaos) {
        assert.equal(c.kinds.length, 1);
        assert.ok(
          c.window[0] >= 10 && c.window[1] <= sh.config.duration - 20 && c.window[0] < c.window[1],
          "window",
        );
      }
      for (const t of sh.config.twist) {
        const rule = TWIST_RULES[t.kind];
        assert.ok(!rule.venues || rule.venues.includes(sh.config.venue), t.kind + " only where it belongs");
        assert.ok(t.at > 0.2 && t.at < 0.8);
      }
      assert.deepEqual(
        buildShift(save.week, null, save.known).plan,
        sh.plan,
        "the same week draws the same shift",
      );
      if (i === 5) tuesdays.add(JSON.stringify(sh.plan.chaos) + JSON.stringify(sh.config.twist));
      assert.equal(sh.pass, passMark(sh.config));
      assert.ok(sh.pass > 0 && sh.pass < sh.config.thresholds[0]);
      finishShift(save, sh, summary(sh.config.thresholds[1], 2), {});
    }
  }
  assert.equal(surprises, 120 * 5, "all five incidents met in every first week");
  for (let seed = 1; seed <= 20; seed++) {
    const save = freshSave();
    save.week = newWeek(save, seed * 7919);
    for (let i = 0; i < SHIFTS_PER_WEEK; i++) {
      const sh = buildShift(save.week, null, save.known);
      finishShift(save, sh, summary(sh.config.thresholds[1], 2), {});
    }
    assert.deepEqual(
      [...save.known].sort(),
      [...INCIDENT_ORDER].sort(),
      "every incident met by Saturday night",
    );
  }
  // Met means it really came: a shift that ended before its planned incident (summary.met empty) does not count it as met.
  {
    const save = freshSave();
    save.week = newWeek(save, 4242);
    finishShift(save, buildShift(save.week, null, save.known), summary(500, 2), {});
    const sh = buildShift(save.week, null, save.known);
    assert.ok(sh.plan.incidents.length > 0, "Tuesday brings the first incident");
    finishShift(save, sh, { ...summary(sh.config.thresholds[1], 2), met: [] }, {});
    assert.deepEqual(save.known, [], "planned but never started: not met");
  }
  // The shop offers a sign against an incident only once it has been met.
  {
    const save = freshSave();
    save.week = newWeek(save, 99);
    for (let roll = 0; roll < 40; roll++) {
      const offer = shopOffer(save.week, roll, []);
      assert.ok(!offer.includes("nodogs") && !offer.includes("nobombs"), "no signs before the incidents");
    }
    assert.ok(
      Array.from({ length: 40 }, (_, roll) => shopOffer(save.week, roll, ["dog"])).some((o) =>
        o.includes("nodogs"),
      ),
      "the No dogs sign once the dog has been met",
    );
  }
  assert.ok(tuesdays.size >= 4, "Saturday is not the same twice (" + tuesdays.size + " kinds of Saturday)");
  // Later shifts (25 December 2026): by their length, one in a minute, two in 90 s, three in 120 s or more, four from week 3 in
  // the long ones; one more for a budget; never the same kind twice while another is free; the pool's own incident first; the big
  // moment left its room.
  assert.deepEqual(
    [60, 90, 120, 135, 150, 180].map((d) => [incidentCount(d, 2), incidentCount(d, 3)]),
    [
      [1, 1],
      [2, 2],
      [3, 3],
      [3, 3],
      [3, 4],
      [3, 4],
    ],
  );
  for (let seed = 1; seed <= 60; seed++) {
    const bp = SHIFTS[19],
      big = 0.66 * bp.duration,
      args = { blueprint: bp, venue: bp.venue, known: INCIDENT_ORDER, index: 9, big };
    for (const chapter of [1, 3]) {
      const plan = directShift({ ...args, random: stream(seed), chapter });
      assert.equal(plan.chaos.length, chapter === 3 ? 4 : 3);
      assert.equal(new Set(plan.chaos.map((c) => c.kinds[0])).size, plan.chaos.length, "no kind twice");
      assert.equal(plan.surprise, null, "nothing left to surprise with");
      for (const { window } of plan.chaos)
        assert.ok(
          window[1] <= big - BIG_ROOM[0] + 1 || window[0] >= big + BIG_ROOM[1] - 1,
          "room: " + window,
        );
    }
    const more = directShift({ ...args, random: stream(seed), chapter: 2, extraBudget: 3 });
    assert.equal(more.chaos.length, 4, "a budget adds one");
  }
  // A pool's own incident: about three shifts in five have one (`OWN_SHARE`), never every shift; the beach's shark always.
  for (const venue of ["aquatic", "disco", "wave"]) {
    let any = 0;
    for (let seed = 1; seed <= 600; seed++) {
      const plan = directShift({
        blueprint: SHIFTS[3],
        venue,
        random: stream(seed),
        known: INCIDENT_ORDER,
        index: 9,
      });
      if (plan.incidents.some((k) => VENUE_INCIDENTS[k])) any++;
    }
    assert.ok(any > 600 * 0.45 && any < 600 * 0.75, venue + ": its own in " + any + " of 600");
  }
  for (let seed = 1; seed <= 100; seed++) {
    const plan = directShift({
      blueprint: SHIFTS[3],
      venue: "beach",
      random: stream(seed),
      known: INCIDENT_ORDER,
    });
    assert.ok(plan.incidents.includes("shark"), "the shark patrols every ordinary beach shift");
  }
  // A sign makes its incident rare.
  const tally = (weights) => {
    let dogs = 0;
    for (let seed = 1; seed <= 300; seed++)
      dogs += directShift({
        blueprint: SHIFTS[9],
        venue: "club",
        random: stream(seed),
        known: INCIDENT_ORDER,
        index: 9,
        weights,
      }).chaos.filter((c) => c.kinds[0] === "dog").length;
    return dogs;
  };
  assert.ok(tally({ dog: 0.25 }) < tally({}) * 0.5, "the No dogs sign keeps the dog away");
  // The storm only at the lagoon, the aqua class only at the club.
  for (let seed = 1; seed <= 200; seed++) {
    const lagoon = directShift({
      blueprint: SHIFTS[18],
      venue: "lagoon",
      random: stream(seed),
      known: INCIDENT_ORDER,
    });
    const club = directShift({
      blueprint: SHIFTS[9],
      venue: "club",
      random: stream(seed),
      known: INCIDENT_ORDER,
    });
    assert.ok(!club.twist.some((t) => t.kind === "storm"));
    assert.ok(!lagoon.twist.some((t) => t.kind === "class"));
  }
}

// 2b) No memory between shifts (the creator, 16 October 2026: "I can get a cannonball one level after the other if the odds turn
// that way"): each shift's incidents are drawn afresh, so the same incident can come in two shifts running, and often enough to be
// felt; the pools in between change, the trouble may not.
{
  const runs = {};
  let pairs = 0;
  for (let r = 0; r < 120; r++) {
    const week = newWeek({ chapter: 3 }, 6007 + r * 104729);
    let before = null;
    for (let d = 0; d < SHIFTS_PER_WEEK; d++) {
      const kinds = new Set(buildShift({ ...week, shift: d }, null, INCIDENT_ORDER).plan.incidents);
      if (before) {
        pairs++;
        for (const k of kinds) if (before.has(k)) runs[k] = (runs[k] || 0) + 1;
      }
      before = kinds;
    }
  }
  assert.ok(runs.carl > pairs * 0.05, "a cannonball two shifts running (" + runs.carl + " of " + pairs + ")");
  for (const k of INCIDENT_ORDER) assert.ok(runs[k] > 0, k + " can come back the very next shift");
}

// 2c) A fair mix (the creator, 17 October 2026: "too many dogs… I never got Karen… make sure that we have a fair mix of incidents
// throughout the gameplay"): over many weeks every incident comes about as often as any other, an incident is less likely right
// after it came, and a whole week rarely goes by without one of them.
{
  const tally = Object.fromEntries(INCIDENT_ORDER.map((k) => [k, 0]));
  let repeats = 0,
    pairs = 0,
    weeks = 0,
    full = 0;
  for (let r = 0; r < 300; r++) {
    const save = { ...freshSave(), chapter: 3, known: [...INCIDENT_ORDER] };
    save.week = newWeek(save, 9001 + r * 7919);
    const seen = new Set();
    let before = null;
    for (let d = 0; d < SHIFTS_PER_WEEK; d++) {
      const sh = buildShift(save.week, null, save.known);
      // (the five that roam: a pool's own incident, the massage or the influencer, is not part of the mix)
      const kinds = sh.plan.chaos.map((c) => c.kinds[0]).filter((k) => k in tally);
      for (const k of kinds) (tally[k]++, seen.add(k));
      if (before) {
        for (const k of new Set(kinds)) (pairs++, (repeats += before.has(k) ? 1 : 0));
      }
      before = new Set(kinds);
      finishShift(save, sh, summary(sh.config.thresholds[1], 2), {});
    }
    weeks++;
    if (seen.size === INCIDENT_ORDER.length) full++;
  }
  const counts = Object.values(tally),
    mean = counts.reduce((a, b) => a + b, 0) / counts.length;
  for (const k of INCIDENT_ORDER)
    assert.ok(
      tally[k] > mean * 0.8 && tally[k] < mean * 1.2,
      k + " comes about as often as the others (" + JSON.stringify(tally) + ")",
    );
  // (three or four of the five in a shift since 25 December 2026, so some must come again: by chance alone three of five would
  // repeat six times in ten)
  assert.ok(repeats < pairs * 0.52, "fewer repeats right after (" + repeats + " of " + pairs + ")");
  assert.ok(full > weeks * 0.7, "most weeks see all five (" + full + " of " + weeks + ")");
}

// 3) The doors (the fun plan, 14 November 2026; fun-check.mjs has the day rules): one door while there is no choice to make, then
// the day's own pool first, each door a pool and a day rule that fits it, and a mystery that brings no less trouble.
{
  const first = freshSave();
  first.week = newWeek(first, 7);
  assert.deepEqual(
    dayDoors(first.week, []).map((c) => c.id),
    ["regular@club"],
  );
  for (let seed = 1; seed <= 100; seed++) {
    const save = freshSave({ chapter: 2, known: ["dog"] });
    save.week = newWeek(save, seed);
    save.week.shift = seed % 6;
    const doors = dayDoors(save.week, save.known);
    assert.equal(doors[0].pool, save.week.pools[save.week.shift], "the first door is the day's own pool");
    for (const d of doors)
      assert.ok(
        !["powersaver", "carlbday", "karens"].includes(d.rule),
        "a day rule about an incident only once it is known",
      );
  }
  const save = freshSave({ chapter: 2, known: INCIDENT_ORDER });
  save.week = newWeek(save, 99);
  save.week.shift = 6;
  const base = buildShift(save.week, null, save.known);
  const mystery = base.cards.find((c) => c.mystery);
  if (mystery) {
    const m = buildShift(save.week, "mystery", save.known);
    assert.ok(m.plan.chaos.length >= base.plan.chaos.length, "a mystery gig brings no less trouble");
    assert.ok(m.card.payout > 1);
  }
}

// 4) Money: a shift that passes pays into the Date Fund (more for stars, a card and Marina's wishes); the shop's perks are paid out
// of the same fund (one money, Phase 2); a shift under the pass mark pays nothing (half with the safety net) and the week goes on;
// Saturday decides the date.
{
  const ch = chapterFor(1);
  assert.ok(
    shiftPay(3, ch) > shiftPay(2, ch) &&
      shiftPay(2, ch) > shiftPay(1, ch) &&
      shiftPay(1, ch) > shiftPay(0, ch),
  );
  assert.ok(shiftPay(0, ch) > 0, "a pass with no star still pays a little");
  assert.ok(shiftPay(2, ch, { payout: 1.4 }) > shiftPay(2, ch), "a booking pays more");
  // A wish is never met by a shift that served nobody.
  assert.ok(
    checkWishes([{ id: "smooth" }, { id: "quick", target: 12 }, { id: "nobody" }], {
      served: 0,
      collisions: 0,
      avgWait: 0,
      lost: 0,
    }).every((w) => !w.met),
    "no wish for an empty shift",
  );
  assert.ok(
    checkWishes([{ id: "smooth" }], { served: 3, collisions: 0 })[0].met,
    "but met with swimmers served",
  );
  // ...but is no easier to star: the payout multiplies the pay, never the points (the booking bug of 19 October 2026).
  for (const booking of ["tour", "stag", "night", "kids"])
    assert.equal(
      new PoolSimulation(12, 3, { booking }).scoreMultiplier(),
      new PoolSimulation(12, 3).scoreMultiplier(),
      booking + ": the same points as a regular day",
    );
  assert.ok(shiftPay(3, chapterFor(4)) > shiftPay(3, ch), "later pools pay more");
  // A week of random play, buying whatever it can: a shift only ever adds to the fund, only the shop takes from it, never below zero.
  for (let seed = 1; seed <= 80; seed++) {
    const random = stream(seed);
    const save = freshSave({ chapter: 1 + (seed % 4), known: INCIDENT_ORDER });
    save.week = newWeek(save, seed);
    while (save.week) {
      const sh = buildShift(save.week, null, save.known);
      const stars = Math.floor(random() * 4),
        score = stars ? sh.config.thresholds[stars - 1] : random() < 0.85 ? sh.pass : sh.pass - 1;
      const fundBefore = save.week.fund;
      const r = finishShift(save, sh, summary(score, stars), { prevented: 1 });
      assert.equal(r.fund, fundBefore + r.gained, "a shift only adds to the fund");
      if (!save.week) break;
      for (const id of shopOffer(save.week, save.week.rolls)) {
        const fund = save.week.fund,
          price = perkPrice(id, chapterFor(save.week.chapter));
        if (buyPerk(save.week, id))
          assert.equal(save.week.fund, fund - price, "the perk is paid out of the fund");
        break;
      }
      assert.ok(save.week.fund >= 0);
    }
  }
  // Pass and fail, the safety net, the last shift.
  const save = freshSave();
  save.week = newWeek(save, 5);
  let sh = buildShift(save.week, null, save.known);
  let r = finishShift(save, sh, summary(sh.pass, 0), {});
  assert.ok(
    r.passed && !r.failed && r.gained > 0 && save.week.shift === 1,
    "on the pass mark: passed, paid, on to the next",
  );
  assert.equal(save.unlocked, 1, "level 1 is open");
  sh = buildShift(save.week, null, save.known);
  r = finishShift(save, sh, summary(sh.pass - 1, 0), {});
  assert.ok(
    r.failed && !r.over && save.week && save.week.shift === 2 && r.gained === 0,
    "not passed: no pay, the week goes on",
  );
  assert.equal(save.unlocked, 1, "a level not passed does not open");
  save.week.fund = 500;
  assert.ok(buyPerk(save.week, "insurance"));
  assert.equal(save.week.fund, 500 - perkPrice("insurance", ch));
  assert.ok(!buyPerk(save.week, "insurance"), "a perk once a week");
  assert.ok(!buyPerk(save.week, "nonsense"));
  sh = buildShift(save.week, null, save.known);
  r = finishShift(save, sh, summary(sh.pass - 1, 0), {});
  assert.ok(
    r.failed && r.insured && r.pay > 0 && r.pay < shiftPay(1, chapterFor(1)),
    "the safety net pays half",
  );
  sh = buildShift(save.week, null, save.known);
  r = finishShift(save, sh, summary(sh.pass, 1), {});
  assert.equal(save.unlocked, Math.max(1, sh.tier), "a level passed opens in free play");
  // A full week of three-star shifts makes the date; the next week is on, harder, and the date is kept.
  const good = freshSave();
  good.week = newWeek(good, 6);
  for (let i = 0; i < SHIFTS_PER_WEEK; i++) {
    const s = buildShift(good.week, null, good.known);
    r = finishShift(good, s, summary(s.config.thresholds[2], 3), {});
    if (i < SHIFTS_PER_WEEK - 1) assert.ok(!r.last && good.week);
  }
  assert.ok(
    r.last && r.won && !r.over && good.chapter === 2 && good.dates.includes("icecream") && good.week === null,
  );
  assert.equal(good.bestWeek, 2);
  // A week with three shifts failed falls short on Saturday: game over, the run starts again at week 1, what was opened stays.
  const poor = freshSave({ chapter: 3, v: 2, dates: ["icecream", "movie"], unlocked: 9 });
  poor.week = newWeek(poor, 8);
  for (let i = 0; i < SHIFTS_PER_WEEK; i++) {
    const s = buildShift(poor.week, null, poor.known);
    r = finishShift(poor, s, summary(i % 2 ? s.pass - 1 : s.pass, 0), {});
  }
  assert.ok(r.last && r.over && !r.won && poor.week === null, "short on Saturday: game over");
  assert.ok(
    poor.chapter === 1 && poor.dates.length === 0 && poor.runs === 1 && poor.unlocked >= 9,
    "back to week 1",
  );
  // Three stars and a wish a shift behind a better-paid door make the date in every week (the fun plan, 14 November 2026: from
  // week 3 a plain week of three stars is no longer enough: a door and a build are how a date is made); one star a shift with no
  // wish never does.
  for (let n = 1; n <= 12; n++) {
    const c = chapterFor(n);
    assert.ok(
      shiftPay(3, c, { payout: 1.25 }) * SHIFTS_PER_WEEK + 6 * 20 * c.pay >= c.goal,
      "three stars and a wish a shift behind a better-paid door: week " + n,
    );
    if (n <= 2)
      assert.ok(
        shiftPay(3, c) * SHIFTS_PER_WEEK + 6 * 20 * c.pay >= c.goal,
        "the first two weeks are made on regular days: week " + n,
      );
    assert.ok(shiftPay(1, c) * SHIFTS_PER_WEEK < c.goal, "one star a shift is not enough: week " + n);
  }
  // Perks add up; the charm, the tip jar and the sponsor do what they say.
  const fx = perkEffects(["shoes", "megaphone", "tummy", "tipjar", "charm", "sponsor", "nodogs"]);
  assert.equal(fx.sim.speed, 1.12);
  assert.equal(fx.sim.warning, 4);
  assert.ok(
    fx.vipTip === PERKS.tipjar.vipTip && fx.wishes === 1.5 && fx.sponsor === 15 && fx.director.dog === 0.25,
  );
  const rich = freshSave();
  rich.week = newWeek(rich, 9);
  rich.week.perks = ["sponsor", "charm"];
  sh = buildShift(rich.week, null, rich.known);
  const met = summary(sh.config.thresholds[2], 3, {
    happy: 99,
    lost: 0,
    bestStreak: 99,
    collisions: 0,
    avgWait: 1,
    avgHappiness: 100,
  });
  r = finishShift(rich, sh, met, { prevented: 5, vips: 9, flips: 9 });
  assert.equal(r.sponsor, 15);
  assert.ok(
    r.wishes.every((w) => w.met),
    "every wish met by a perfect shift",
  );
  assert.equal(
    r.wishPay,
    r.wishes.reduce((s, w) => s + Math.max(5, Math.round((w.pay * 1.5) / 5) * 5), 0),
  );
  // A new hand costs dollars from the fund and gives a new hand.
  const shop = freshSave();
  shop.week = newWeek(shop, 11);
  shop.week.fund = rerollPrice(ch);
  const first = shopOffer(shop.week, shop.week.rolls);
  assert.equal(first.length, 3);
  assert.ok(reroll(shop.week) && shop.week.fund === 0 && !reroll(shop.week));
  assert.notDeepEqual(shopOffer(shop.week, shop.week.rolls), first, "a reroll is a new hand");
  // The pace and Marina's texts.
  const o = outlook({ ...newWeek(freshSave(), 1), fund: 0 });
  assert.ok(o.onTrack, "Monday morning is on track");
  assert.ok(outlook({ ...newWeek(freshSave(), 1), fund: 5000 }).reached);
  assert.deepEqual(
    textsPassed(100, 300, 500).map((t) => t.at),
    [0.25, 0.5],
  );
}

// 5) Wishes fit their shift: no VIP wish without VIPs, no flips without daredevils, no "stop trouble" without trouble.
for (let seed = 1; seed <= 200; seed++) {
  const plain = drawWishes(
    { index: 5, tier: 6, total: 20, incidents: [], vips: 0, daredevils: 0 },
    stream(seed),
  );
  assert.equal(plain.length, 2);
  assert.notEqual(plain[0].id, plain[1].id);
  for (const w of plain) assert.ok(!["vips", "flips", "saves"].includes(w.id), "a wish that fits: " + w.id);
}
assert.deepEqual(
  checkWishes([{ id: "nobody", target: 0 }], { served: 5, lost: 0 }).map((w) => w.met),
  [true],
);

// 6) The save: junk is thrown out, a finished week is not kept, a week in progress is; an old ten-shift save starts a fresh run.
{
  const s = normalizeWeekSave({
    v: 2,
    chapter: "x",
    known: ["dog", "unicorn"],
    dates: [7, "icecream"],
    invited: [1, -2, "a"],
    unlocked: 99,
    week: { status: "playing", seed: 5, shift: 99, fund: -4, tips: 3.7, perks: ["shoes", "shoes", "laser"] },
  });
  assert.equal(s.chapter, 1);
  assert.deepEqual(s.known, ["dog"]);
  assert.deepEqual(s.dates, ["icecream"]);
  assert.deepEqual(s.invited, [1]);
  assert.equal(s.unlocked, TOP_TIER);
  assert.equal(s.week.shift, SHIFTS_PER_WEEK - 1);
  assert.equal(s.week.fund, 0);
  assert.deepEqual(s.week.perks, ["shoes"]);
  assert.equal(normalizeWeekSave({ v: 2, week: { status: "won" } }).week, null);
  assert.equal(normalizeWeekSave(null).chapter, 1);
  const old = normalizeWeekSave({ chapter: 3, known: ["dog"], week: { status: "playing", shift: 7 } });
  assert.ok(
    old.chapter === 1 && old.week === null && old.known[0] === "dog",
    "an old save: a new run, what was met kept",
  );
}

// 7) The simulation takes the perks: none is the game as it was; each does what its card says.
{
  const plain = new PoolSimulation(5, 1234),
    same = new PoolSimulation(5, 1234, { perks: {} });
  for (let i = 0; i < 600; i++) {
    plain.tick(1 / 60);
    same.tick(1 / 60);
  }
  assert.equal(
    JSON.stringify(plain.people.map((p) => [p.x, p.z, p.status])),
    JSON.stringify(same.people.map((p) => [p.x, p.z, p.status])),
  );
  const run = (perks) => {
    const s = new PoolSimulation(5, 77, { perks });
    s.start();
    const z = s.coach.z;
    s.setMovement(0, 1);
    for (let i = 0; i < 30; i++) s.tick(1 / 60);
    return s.coach.z - z;
  };
  assert.ok(run({ speed: 1.12 }) > run({}) * 1.08, "running shoes: further along the deck in half a second");
  const patient = new PoolSimulation(5, 3, { perks: { patience: 1.25, warning: 4 } }),
    normal = new PoolSimulation(5, 3);
  patient.spawn({});
  normal.spawn({});
  assert.ok(
    Math.abs(patient.people[0].waitLimit - normal.people[0].waitLimit * 1.25) < 1e-9,
    "shady benches",
  );
  assert.equal(patient.people[0].sicknessTimer, 14, "tummy alarm");
  assert.equal(
    new PoolSimulation(5, 3, { perks: { score: 1.1 } }).scoreMultiplier(),
    normal.scoreMultiplier() * 1.1,
  );
  let cramps = [0, 0];
  for (const [i, perks] of [{}, { cramp: 0.5 }].entries()) {
    const s = new PoolSimulation(6, 11, { perks });
    for (let k = 0; k < 400; k++) s.spawn({});
    cramps[i] = s.people.filter((p) => p.crampAt !== Infinity).length;
  }
  assert.ok(
    cramps[1] < cramps[0] * 0.7,
    `the stretching poster halves the cramps (${cramps[1]} of ${cramps[0]})`,
  );
  const dash = new PoolSimulation(5, 1, { perks: { dash: 0.6 } });
  dash.start();
  dash.dash();
  assert.ok(Math.abs(dash.coach.dashCooldown - 0.82 * 0.6) < 1e-9, "turbo whistle");
}

// 8) The coach bot plays the first three weeks of a run (eighteen shifts, the levels climbing): every shift finishes with its incidents
// fired or skipped and none left open, the first is passed, almost all pass, and a good week can make the date.
const table = [];
{
  const save = freshSave();
  for (let n = 1; n <= 3; n++) {
    save.week = newWeek(save, 1000 + n * 77);
    const ch = chapterFor(n);
    let passed = 0,
      best = 0;
    const tiers = [];
    for (let i = 0; i < SHIFTS_PER_WEEK; i++) {
      const sh = buildShift(save.week, null, save.known);
      tiers.push(POOLS[sh.pool].icon + sh.tier);
      const bot = new CoachBot(sh.tier, 31 + i * 7, { config: sh.config }).run(),
        s = bot.s,
        r = s.summary();
      assert.equal(s.status, "ended", `week ${n} shift ${i + 1} finishes`);
      assert.ok(
        s.chaosPlan.every((e) => e.done),
        `week ${n} shift ${i + 1}: every incident fired or skipped`,
      );
      assert.ok(!s.fish && !s.rescue && !s.closed, `week ${n} shift ${i + 1}: nothing left open at closing`);
      if (n === 1 && i === 0) assert.ok(r.score >= sh.pass, "the first shift is passed");
      if (r.score >= sh.pass) passed++;
      best += shiftPay(3, ch) + sh.wishes.reduce((sum, w) => sum + w.pay, 0); // three stars and both wishes
      finishShift(save, sh, { ...r, score: Math.max(r.score, sh.pass) }, s.stats);
    }
    table.push(
      `week ${n}: levels ${tiers.join(",")}, ${passed}/6 passed by the bot, goal ${ch.goal}, best ${best}`,
    );
    assert.ok(passed >= 5, `week ${n}: a competent coach passes almost every shift (${passed}/6)`);
    assert.ok(best > ch.goal * 1.15, `week ${n}: a great week makes the date with room to spare`);
    if (!save.week && save.chapter === n) save.chapter = n + 1; // (the bot's run goes on whatever its fund)
    save.chapter = n + 1;
  }
}

// 9) A shift of the week replays: the record carries the config it was built from.
{
  const save = freshSave({ chapter: 2, known: INCIDENT_ORDER });
  save.week = newWeek(save, 4321);
  save.week.shift = 4;
  save.week.perks = ["shoes"];
  const sh = buildShift(save.week, "regular", save.known);
  const game = new PoolSimulation(sh.tier, 555, { config: sh.config, booking: sh.booking, perks: sh.perks });
  const again = makeSim({
    level: sh.tier,
    seed: 555,
    booking: "",
    week: { config: sh.config, perks: sh.perks },
  });
  assert.deepEqual(again.chaosPlan, game.chaosPlan, "the replay plays the same incidents");
  assert.equal(again.perks.speed, 1.12);
}

// 10) Marina's scenes: an invite, a date and a rain check for each chapter, a video when one is named, drawn panels when not.
{
  for (const ch of [1, 2, 3, 4, 5, 9].map(chapterFor)) {
    for (const kind of ["invite", "date", "raincheck"]) {
      const s = scene(kind, ch);
      assert.ok(s.panels.length >= 1 && s.panels.every((p) => p.text && Array.isArray(p.layers)), kind);
      assert.equal(s.panels.at(-1).hold, 0, "the last panel waits for the player");
    }
    assert.match(
      scene("invite", ch)
        .panels.map((p) => p.text)
        .join(" "),
      new RegExp("\\$" + ch.goal.toLocaleString("en-US")),
    );
  }
  assert.equal(Object.keys(VIDEOS).length, 0, "no videos yet: every scene is drawn");
  VIDEOS["date-icecream"] = "assets/video/marina/date-icecream.mp4";
  const withVideo = scene("date", chapterFor(1));
  assert.equal(withVideo.panels[0].video, "assets/video/marina/date-icecream.mp4");
  assert.equal(withVideo.panels[0].hold, 0, "a video moves on when it ends");
  delete VIDEOS["date-icecream"];
  const html = panelHtml({ bg: "dream", video: 'a"><img onerror=1>', layers: [{ e: "💖", x: 1, y: 1 }] });
  assert.ok(
    html.includes("<video") && html.includes("💖") && !html.includes("<img"),
    "a video panel keeps its drawn fallback, escaped",
  );
}

// 11) The game is wired to it.
{
  const app = readFileSync("dist/app.mjs", "utf8"),
    html = readFileSync("dist/index.html", "utf8"),
    lib = readFileSync("desktop/lib.cjs", "utf8"),
    sim = readFileSync("dist/sim.mjs", "utf8");
  assert.match(app, /import \{ installWeek \} from "\.\/week-ui\.mjs"/);
  assert.match(app, /startShift: \(shift\) => start\(null, shift\)/);
  assert.match(app, /new PoolSimulation\(week\.tier, runSeed, \{/);
  assert.match(app, /if \(sim\.config\.week && weekUi\) return finishWeek\(\);/);
  assert.match(app, /weekUi\?\.pending/);
  // (the pass mark is in the pause menu since 5 November 2026, with the star targets: no scoreboard over the pool)
  assert.match(app, /pass = sim\.config\.week \? passMark\(sim\.config\) : 0/);
  assert.match(app, /\{ label: "PASS", at: pass \}/);
  assert.match(
    app,
    /week: \{ config: weekShift\.config, perks: weekShift\.perks \}/,
    "the replay record carries the shift",
  );
  for (const id of [
    "week-card",
    "wk-go",
    "wk-free",
    "fp-back",
    "week-dialog",
    "wd-cards",
    "wd-pass",
    "reward-dialog",
    "rw-pick-cards",
    "rw-reroll",
    "rw-skip",
    "result-week",
    "rw-lines",
    "rw-fill",
  ])
    assert.ok(html.includes(`id="${id}"`), id + " is on the page");
  assert.ok(lib.includes(`"${WEEK_KEY}"`), "the week is a save the desktop app keeps");
  assert.match(sim, /this\.perks = \{ speed: 1, dash: 1, patience: 1, cramp: 1, warning: 0, score: 1/);
}

console.log(
  "Week checks passed: six days and a Sunday date, each week dearer and better paid; a gentle first minute, then random levels " +
    "from the week's band, more VIPs as the run goes on, bigger crowds past the last band; the pools drawn from the ladder, the " +
    "arena kept for the finale; the director gentle at " +
    "first, bringing in only met incidents and the next in the order, never the same Saturday twice, signs keeping their incident " +
    "away, twists only where the pool allows; cards, the mystery gig and bookings; a Date Fund that only a shift adds to and only the " +
    "shop takes from, a shift not passed paying nothing while the week goes on, the safety net, Saturday deciding the date or game over back " +
    "to week 1, levels passed opening in free play; wishes that fit their shift; a save that throws junk out; perks that change the " +
    "simulation; the bot through a run's first weeks (" +
    table.join("; ") +
    "); replays; Marina's scenes with and without video; and the game wired to it.",
);
