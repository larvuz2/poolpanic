// The flow report (25 December 2026): is there always something to do, and can it still be done? Coach bots play shifts of a week in every
// pool, alone and as a crew of two or three, and this prints how much of the time nothing at all needs a coach.
//
//   node tools/flow-report.mjs [--pools club,kids] [--weeks 1,2,3] [--crews 1,2,3] [--bots person,novice] [--seeds 1] [--json file]
//
//   nothing   share of the shift with no open job and nobody at work (what a player feels as "nothing to do")
//   gap       the longest stretch of that in a shift, on average, in seconds
//   jobs      open jobs at once, on average, and the share of the time with more than a crew can hold (dist/flow.mjs `topJobs`: 3 a
//             coach at levels 1 to 5, 4 from 6, 5 from 12). Since 25 December 2026 wet spots, monkeys, loungers, sunbeds and cloudy
//             water count as jobs too.
//   kinds     how many different kinds of job a shift had
//   lost      guests who went home cross, as a share of the guests
// The bot is `person` (check-bot.mjs): a person's pace, every job answered. About a minute and a half for everything.
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { cpus, tmpdir } from "node:os";
import { join } from "node:path";
import * as W from "../dist/week.mjs";
import { CoachBot, CrewBot } from "../check-bot.mjs";
import { topJobs } from "../dist/flow.mjs";
import { openJobs } from "./flow-jobs.mjs";

const args = Object.fromEntries(
  process.argv.slice(2).flatMap((a, i, all) => (a.startsWith("--") ? [[a.slice(2), all[i + 1] ?? "1"]] : [])),
);
const list = (v, d) => (v ? String(v).split(",") : d);
const POOLS = list(args.pools, W.POOL_IDS),
  WEEKS = list(args.weeks, ["1", "2", "3"]).map(Number),
  CREWS = list(args.crews, ["1", "2", "3"]).map(Number),
  BOTS = list(args.bots, ["person"]),
  SEEDS = Number(args.seeds) || 1;
const KINDS = {
  expert: { proactive: true, tips: true },
  steady: { proactive: true, tips: false },
  novice: { proactive: false, tips: false },
  // a person's pace: a moment's thought before each job, one guest sent at a time, the cramps rescued (check-bot.mjs `person`)
  person: { proactive: true, tips: true, person: true },
  // somebody playing for fun, not for stars: slower to see a job and to click, and one guest in seven sent to the wrong place
  casual: { proactive: true, tips: true, person: { think: 110, click: 130, slips: 0.15 } },
  // a first evening with the game: three seconds to see a job, three and a half to send a guest, one in four to the wrong place
  beginner: { proactive: true, tips: true, person: { think: 180, click: 210, slips: 0.25 } },
};
const mean = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
const pct = (n) => String(Math.round(n * 100)).padStart(3) + "%";

// (`seconds`: a shorter shift, for flow-check.mjs; `watch`: called with the shift before it starts)
export function playFlow({ pool, chapter, day, crew = 1, kind = "steady", seed = 1, seconds, watch }) {
  const week = {
    chapter,
    shift: day,
    seed: (seed * 7919 + chapter * 104729 + day * 31) >>> 0,
    pools: Array(6).fill(pool),
    perks: [],
    history: [],
    fund: 0,
    known: chapter > 1 ? W.INCIDENT_ORDER : W.INCIDENT_ORDER.slice(0, Math.max(0, day - 1)),
  };
  const shift = W.buildShift(week, null, week.known, W.POOL_IDS);
  if (seconds) {
    const k = seconds / shift.config.duration;
    Object.assign(shift.config, {
      duration: seconds,
      total: Math.round(shift.config.total * k),
      thresholds: shift.config.thresholds.map((t) => Math.round((t * k) / 50) * 50),
      chaos: (shift.config.chaos || []).map((e) => ({
        ...e,
        window: e.window.map((t) => Math.round(t * k)),
      })),
    });
  }
  // (the simulation scales the shift for its crew itself, crew.mjs: never here too, which counted it twice until 25 December 2026)
  const options = { ...KINDS[kind], config: shift.config, perks: shift.perks },
    team =
      crew > 1
        ? new CrewBot(shift.tier, seed, { ...options, crew: ["waters", "brooks", "rivers"].slice(0, crew) })
        : null,
    bot = team ? team.lead : new CoachBot(shift.tier, seed, options),
    bots = team ? team.bots : [bot],
    s = bot.s,
    gens = bots.map((b) => b.run$());
  for (const b of bots) b.cap = Math.ceil(s.config.duration * 60 * 4);
  watch?.(s);
  const out = { nothing: 0, seconds: 0, gap: 0, jobs: 0, over: 0, idle: 0, kinds: {} };
  let calm = 0,
    frame = 0;
  for (;;) {
    let done = false;
    gens.forEach((g, i) => {
      const step = () => g.next();
      if ((bots.length > 1 ? s.as(i, step) : step()).done && i === 0) done = true;
    });
    if (done || bot.over) break;
    bot.tickFrame();
    for (const b of bots.slice(1)) b.frames++;
    if (s.status !== "playing" || ++frame % 30) continue;
    const jobs = openJobs(s),
      n = jobs.length,
      busy = bots.some((b) => b.doing);
    for (const j of jobs) out.kinds[j.kind] = (out.kinds[j.kind] || 0) + 1;
    out.seconds += 0.5;
    out.jobs += n * 0.5;
    if (n > topJobs(s)) out.over += 0.5;
    if (!n && !busy) {
      out.nothing += 0.5;
      calm += 0.5;
      out.gap = Math.max(out.gap, calm);
    } else calm = 0;
  }
  const sum = s.summary(),
    config = s.config;
  return {
    pool,
    chapter,
    day,
    crew,
    kind,
    tier: shift.tier,
    nothing: out.nothing / out.seconds,
    gap: out.gap,
    jobs: out.jobs / out.seconds,
    over: out.over / out.seconds,
    idle: mean(bots.map((b) => b.idle)) / Math.max(1, frame),
    lost: (sum.lost || 0) / Math.max(1, config.total),
    guests: config.total,
    perMinute: (config.total / Math.max(30, config.duration)) * 60,
    stars: sum.stars,
    score: s.score,
    thresholds: config.thresholds,
    passed: s.score >= W.passMark(config) ? 1 : 0,
    met: s.met || [],
    // (the plan's incidents that really started: a planned one must come, 25 December 2026)
    planned: (s.chaosPlan || []).filter((e) => e.kind !== "twist").length,
    came: (s.chaosPlan || []).filter((e) => e.started).length,
    home: sum.home || 0,
    incidents: (s.met || []).length,
    kinds: out.kinds,
  };
}

// The report itself: the shifts shared out over the processor's cores (a child process each, `--part`), then put together.
const mean2 = (l, k) => mean(l.map((r) => r[k]));
function line(name, l) {
  if (!l.length) return;
  console.log(
    [
      name.padEnd(12),
      "nothing " + pct(mean2(l, "nothing")),
      "gap " + mean2(l, "gap").toFixed(0).padStart(2) + " s",
      "jobs " + mean2(l, "jobs").toFixed(1),
      "over " + pct(mean2(l, "over")),
      "body idle " + pct(mean2(l, "idle")),
      "kinds " + mean(l.map((r) => Object.keys(r.kinds).length)).toFixed(1),
      "incidents " + mean2(l, "incidents").toFixed(1),
      "planned met " +
        pct(mean2(l, "came") ? l.reduce((n, r) => n + r.came, 0) / l.reduce((n, r) => n + r.planned, 0) : 0),
      "guests " + mean2(l, "guests").toFixed(0),
      "lost " + pct(mean2(l, "lost")),
      "stars " + mean2(l, "stars").toFixed(2),
      "passed " + pct(mean2(l, "passed")),
    ].join(" · "),
  );
}
const main = process.argv[1]?.endsWith("flow-report.mjs");
if (main) {
  const tasks = [];
  for (const kind of BOTS)
    for (const crew of CREWS)
      for (const pool of POOLS)
        for (const chapter of WEEKS)
          for (const day of [1, 4])
            for (let i = 0; i < SEEDS; i++)
              tasks.push({ pool, chapter, day, crew, kind, seed: 101 + i * 37 + day * 7 });
  if (args.part) {
    const [k, n] = args.part.split("/").map(Number);
    writeFileSync(args.json, JSON.stringify(tasks.filter((_, i) => i % n === k).map(playFlow)));
  } else {
    const cores = Math.max(1, Math.min(Number(args.cores) || cpus().length, tasks.length)),
      dir = mkdtempSync(join(tmpdir(), "flow-")),
      self = process.argv.slice(2).filter((a, i, all) => a !== "--json" && all[i - 1] !== "--json");
    await Promise.all(
      Array.from(
        { length: cores },
        (_, k) =>
          new Promise((done, fail) =>
            execFile(
              process.execPath,
              [process.argv[1], ...self, "--part", `${k}/${cores}`, "--json", join(dir, k + ".json")],
              { maxBuffer: 1 << 26 },
              (error) => (error ? fail(error) : done()),
            ),
          ),
      ),
    );
    const rows = Array.from({ length: cores }, (_, k) =>
      JSON.parse(readFileSync(join(dir, k + ".json"), "utf8")),
    ).flat();
    rmSync(dir, { recursive: true, force: true });
    for (const kind of BOTS)
      for (const crew of CREWS) {
        const l = rows.filter((r) => r.kind === kind && r.crew === crew);
        console.log(
          `\n${kind.toUpperCase()} · ${crew} ${crew > 1 ? "coaches" : "coach"} · ${l.length} shifts`,
        );
        line("all", l);
        for (const w of WEEKS)
          line(
            "  week " + w,
            l.filter((r) => r.chapter === w),
          );
        for (const p of POOLS)
          line(
            "  " + p,
            l.filter((r) => r.pool === p),
          );
      }
    if (args.json) writeFileSync(args.json, JSON.stringify(rows));
  }
}
