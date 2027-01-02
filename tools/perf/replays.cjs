// Does a shift match its own recording, in the game itself? "Watch the highlight", a playtest's replay and co-op all stand on it, and the checks
// in Node cannot see what the page does to a shift around its ticks (24 December 2026: the menu nudged the clock of every shift begun from it,
// so a session's first highlight could never be played: "This one can't be replayed, sorry").
//
//   NODE_PATH=$(npm root -g) node tools/perf/replays.cjs [--dist dist] [--pools club,onsen] [--level hard] [--idle] [--coachcam]
//   NODE_PATH=$(npm root -g) node tools/perf/replays.cjs --run 4        a new player's first shifts instead, from START, each by the results' button
//
// Every shift is played at real speed to its end in a real browser (the drawing left out), with the coach bot (check-bot.mjs), stray keys,
// clicks, throws (the right button) and stations dragged about, and a pause, on the game's own inputs. Then its record is played again beside it and everybody's place compared at every tick, and the
// highlight is watched to its end. What the game caught and only wrote in its own log is read too: such an error is a fault nobody sees.
// `--incidents` starts every incident the pool can have, one after another; `--coachcam` plays in the Coach Cam, looking where the coach walks. One line a shift; the exit code says whether all was well.
const { chromium } = require("playwright"),
  http = require("http"),
  fs = require("fs"),
  path = require("path");

const arg = (name, otherwise) => {
  const i = process.argv.indexOf("--" + name);
  return i < 0 ? otherwise : process.argv[i + 1];
};
const ROOT = path.resolve(__dirname, "../.."),
  dist = path.resolve(arg("dist", path.join(ROOT, "dist"))),
  pools = arg(
    "pools",
    "club,resort,kids,lagoon,disco,aquatic,onsen,wave,senior,river,cruise,roof,dive,beach,arena",
  ).split(","),
  level = arg("level", "hard"),
  run = +arg("run", 0),
  idle = process.argv.includes("--idle"),
  incidents = process.argv.includes("--incidents"),
  coachcam = process.argv.includes("--coachcam");
const TYPES = {
  ".html": "text/html",
  ".mjs": "text/javascript",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
};
// The game's folder, and under /__bot/ the coach bot, reading the page's own modules.
const server = http.createServer((ask, answer) => {
  const url = decodeURIComponent(ask.url.split("?")[0]).replace(/\/$/, "/index.html"),
    bot = url.startsWith("/__bot/"),
    base = bot ? ROOT : dist,
    file = path.join(base, bot ? url.slice(6) : url);
  if (!file.startsWith(base) || !fs.existsSync(file)) return answer.writeHead(404).end();
  answer.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
  if (!bot) return fs.createReadStream(file).pipe(answer);
  answer.end(
    fs
      .readFileSync(file, "utf8")
      .replaceAll('"node:assert/strict"', '"/__bot/tools/perf/assert-shim.mjs"')
      .replaceAll('"./dist/', '"/')
      // (in the checks it keeps cramps away and rescues at two pools only; here they come, and one swimmer left stranded would hold up all the rest)
      .replace(
        `(s.venue.waves || s.venue.dive) && s.rescue?.stage === "stranded"`,
        `s.rescue?.stage === "stranded"`,
      )
      .replace(`s.rescue?.kind === "crash" || ((s.venue.waves || s.venue.dive) && s.rescue)`, `s.rescue`),
  );
});

// In the page: keeps what each tick left, and plays the shift through the simulation's own inputs.
function rider({ idle, incidents, coachcam }) {
  const look = (s) =>
    JSON.stringify([
      s.status,
      s.score,
      s.time,
      s.arrivalTime,
      s.coaches.map((c) => [c.x, c.z, c.carry, c.angle]),
      s.people.map((p) => [p.id, p.x, p.z, p.status, p.h]),
      (s.visitors || []).map((v) => [v.id, v.x, v.z, v.status]),
    ]);
  const KEYS = [" ", "e", "Shift", "w", "a", "s", "d", "q", "x", "g", "c", "f", "r", "1", "2", "3", "4"];
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const key = (type, k) =>
    document.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true }));
  window.__ride = { look, trail: [], late: 0, said: "", rec: null, begun: [] };
  let bot = null,
    layout = null;
  import("/__bot/check-bot.mjs").then((m) => (bot = m.CoachBot));
  import("/layout.mjs").then((m) => (layout = m));
  setInterval(() => {
    const rec = window.__pool?.playtest.recorder,
      ride = window.__ride;
    if (!rec || rec === ride.rec || !bot) return;
    Object.assign(ride, { rec, trail: [], late: rec.ticks, stray: 0, paused: 0, begun: [] });
    const sim = rec.sim,
      after = rec.after.bind(rec),
      tick = sim.tick;
    rec.after = () => {
      after();
      ride.trail.push(look(sim));
    };
    rec.limit = Infinity; // (the bot says its choice again every tick: far more inputs than any player gives)
    if (idle) return;
    // (the bot takes what is near by hand, not through `interact`: said to the recorder as the input it stands for)
    const near = sim.nearestInteraction.bind(sim);
    sim.nearestInteraction = (...a) => {
      const option = near(...a);
      return (
        option && {
          ...option,
          run: () => {
            if (rec.depth === 0) rec.guard(() => rec.log("interact", []));
            rec.depth++;
            try {
              return option.run();
            } finally {
              rec.depth--;
            }
          },
        }
      );
    };
    // (the game asks the keyboard which way to walk every frame: the bot has the coach's legs, or the two would fill the record in half a shift)
    let bots = false;
    const walk = sim.setMovement;
    sim.setMovement = (x, z) => (bots ? walk(x, z) : undefined);
    const coach = new bot(sim.level, 1, { sim }),
      start = sim.start;
    coach.helper = false;
    sim.start = () => {}; // (the bot's first word is "start": this shift has begun)
    const play = coach.run$();
    sim.tick = (dt) => {
      if (sim.status === "playing" || sim.status === "countdown") {
        const cramps = sim.people.map((p) => [p, p.crampAt]); // (it keeps cramps away by hand: not here)
        bots = true;
        try {
          play.next();
        } catch (e) {
          ride.said = String(e.message).slice(0, 80);
        }
        bots = false;
        sim.start = start;
        for (const [p, at] of cramps) p.crampAt = at;
      }
      return tick(dt);
    };
  }, 0);
  setInterval(() => {
    const ride = window.__ride,
      pool = window.__pool;
    if (idle || !ride.rec || !pool || pool.mode !== "playing") return;
    const k = KEYS[Math.floor(random() * KEYS.length)];
    key("keydown", k);
    setTimeout(() => key("keyup", k), 40 + random() * 300);
    ride.stray++;
    const mouse = (type, at, button = 0) =>
        pool.world.renderer.domElement.dispatchEvent(
          new PointerEvent(type, { ...at, bubbles: true, pointerId: 1, button, isPrimary: true }),
        ),
      anywhere = () => ({ clientX: innerWidth * random(), clientY: innerHeight * (0.2 + 0.7 * random()) }),
      what = random();
    if (what < 0.4) {
      const at = anywhere();
      for (const type of ["pointerdown", "pointerup", "click"]) mouse(type, at);
      ride.stray++;
    } else if (what < 0.65) {
      // (the right button held, aimed somewhere else and let go: what the coach holds flies there)
      const to = anywhere();
      mouse("pointerdown", anywhere(), 2);
      setTimeout(() => mouse("pointermove", to, -1), 120);
      setTimeout(() => mouse("pointerup", to, 2), 260);
      ride.stray++;
    } else if (what < 0.85 && layout) {
      // (a station pressed on, carried across the deck and let go; in the Coach Cam held, and the look carries it)
      const { venue } = pool.sim,
        items = layout.movables(venue),
        p = layout.placeOf(venue, items[Math.floor(random() * items.length)].key),
        seen = pool.world.project(p.x, 0.3, p.z),
        from = coachcam
          ? { clientX: innerWidth / 2, clientY: innerHeight / 2 }
          : { clientX: seen.x, clientY: seen.y },
        to = coachcam ? from : anywhere();
      mouse("pointerdown", from);
      if (!coachcam) setTimeout(() => mouse("pointermove", to, -1), 120);
      setTimeout(() => mouse("pointerup", to), 450);
      ride.stray++;
    }
    if (!ride.paused && pool.sim.time > 30) {
      ride.paused = 1;
      key("keydown", "Escape");
      setTimeout(() => document.getElementById("resume").click(), 700);
    }
  }, 600);
  // (every kind in turn, each asked for until it comes or its turn is over)
  const KINDS = ["dog", "karen", "fish", "outage", "carl", "massage", "influencer", "shark", "leak", "cramp"];
  setInterval(() => {
    const { rec, begun } = window.__ride,
      sim = rec?.sim;
    if (!incidents || !sim || sim.status !== "playing" || sim.time < 5) return;
    const turn = Math.floor((sim.time - 5) / 9),
      kind = KINDS[turn];
    if (!kind || begun[turn]) return;
    const swimmer = kind === "cramp" && sim.people.find((p) => p.status === "swim" && !p.problem);
    if (kind === "cramp" ? swimmer && sim.startCramp(swimmer.id) : sim.triggerChaos(kind)) begun[turn] = kind;
  }, 500);
  // (the Coach Cam: on once the shift is under way, its eyes turned after the coach's walk and never quite still)
  let turned = 0;
  setInterval(() => {
    const pool = window.__pool;
    if (!coachcam || !window.__ride.rec || !pool || pool.mode !== "playing") return;
    if (pool.world.viewMode !== "coach") return pool.coachCam(true);
    const { vx, vz } = pool.sim.coach,
      yaw = pool.world.coachCam.yaw,
      want = Math.hypot(vx, vz) > 0.5 ? Math.atan2(vx, vz) : yaw;
    pool.world.coachCam.yaw =
      yaw + Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)) * 0.6 + Math.sin(++turned / 7) * 0.05;
  }, 100);
  // (nothing is drawn: there is no graphics card here, and what is asked is the shift)
  for (const name of [
    "drawElements",
    "drawArrays",
    "drawElementsInstanced",
    "drawArraysInstanced",
    "drawRangeElements",
  ])
    WebGL2RenderingContext.prototype[name] = function () {};
}
// In the page, at the results: the record played again beside what each tick left.
async function compare() {
  const { ClipPlayer } = await import("/highlight.mjs"),
    { look, trail, late, rec, stray, paused, said, begun } = window.__ride,
    record = rec.record,
    again = new ClipPlayer(record, { tick: record.ticks, weight: 9, title: "" });
  let compared = 0,
    differ = 0,
    at = 0,
    first = null;
  for (let k = 0; k < record.ticks && again.step(); k++) {
    const was = trail[k - late];
    if (was === undefined) continue;
    compared++;
    const now = look(again.sim);
    again.sim.events.length = 0;
    if (now === was) continue;
    differ++;
    if (first) continue;
    at = k;
    let i = 0;
    while (now[i] === was[i]) i++;
    const inputs = record.inputs.filter(([t]) => t >= k - 1 && t <= k).map((e) => e.slice(0, 5).join(" "));
    first =
      `tick ${k + 1}: played ${was.slice(Math.max(0, i - 50), i + 60)} | again ${now.slice(Math.max(0, i - 50), i + 60)}` +
      ` | inputs just before: ${inputs.join(", ") || "none"}`;
  }
  return {
    pool: rec.sim.venue.id,
    ticks: record.ticks,
    inputs: record.inputs.length,
    looks: record.inputs.filter((e) => e[1] === "look" && e[2] !== null).length,
    thrown: record.inputs.filter((e) => e[1] === "throwItem" || e[1] === "putDown").length,
    moved: record.inputs.filter((e) => e[1] === "moveStation").length,
    stray,
    paused,
    said,
    begun: begun.filter(Boolean),
    broken:
      record.broken ||
      (record.truncated && "cut short") ||
      // (every tick since the shift began, or "same" says nothing)
      (late > 30 || compared !== record.ticks - late
        ? `only ${compared} of ${record.ticks} ticks compared`
        : ""),
    drift: again.drift?.tick ?? null,
    differ,
    first,
    kept: differ ? { record, late, trail: trail.slice(0, at + 60) } : null,
  };
}

(async () => {
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch({
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on("pageerror", (e) => console.log("PAGE ERROR", e.message));
  await page.addInitScript(rider, { idle, incidents, coachcam });
  await page.addInitScript(() => {
    if (!localStorage.getItem("pool-panic.settings.v1"))
      localStorage.setItem("pool-panic.settings.v1", JSON.stringify({ intros: false, quality: "low" }));
  });
  await page.goto(`http://localhost:${server.address().port}/?debug`);
  await page.waitForFunction(() => window.__pool && document.getElementById("loading").hidden, null, {
    timeout: 240000,
  });
  await page.waitForTimeout(3000);
  const errors = [];
  let bad = 0,
    drifts = 0;
  const judge = async (name) => {
    await page.waitForFunction(() => document.getElementById("results-dialog").open, null, {
      timeout: 400000,
    });
    // (a really good clip plays by itself 0.9 s after the card opens; the others from their button)
    const offered = await page.evaluate(() => {
      const b = document.getElementById("watch-highlight");
      return b.hidden ? "" : b.textContent.replace(/^.*· /, "");
    });
    await page.evaluate(() => (document.getElementById("replay-state").textContent = "")); // (the last pool's word)
    const drifted = () => (__pool.crashlog.report().match(/the replay drifted/g) || []).length,
      before = drifts;
    const r = await page.evaluate(compare);
    let clip = "none to watch";
    if (offered) {
      await page.waitForTimeout(1500);
      if ((await page.evaluate(() => __pool.mode)) === "results")
        await page.evaluate(() => document.getElementById("watch-highlight").click());
      const seen = await page
        .waitForFunction(() => /REPLAY/.test(document.getElementById("replay-state").textContent), null, {
          timeout: 20000,
        })
        .then(() => true)
        .catch(() => false);
      const over = await page
        .waitForFunction(() => __pool.mode === "results", null, { timeout: 60000 })
        .then(() => true)
        .catch(() => false);
      const refused = (await page.evaluate(drifted)) > before;
      clip = (seen && over && !refused ? "watched " : "NOT PLAYED ") + offered;
      if (!seen || !over || refused) bad++;
      drifts = await page.evaluate(drifted);
    }
    // (asked for the Coach Cam, a shift with no look in its record was not played in it)
    const ok = !r.differ && r.drift === null && !r.broken && (!coachcam || r.looks > 0);
    if (!ok) bad++;
    const caught = await page.evaluate(() =>
        __pool.crashlog.session.errors.map(
          (e) => `${e.src}: ${e.message}${e.count > 1 ? " x" + e.count : ""}`,
        ),
      ),
      fresh = caught.filter((e) => !errors.includes(e));
    errors.push(...fresh);
    if (fresh.length) bad++;
    if (r.kept) {
      const file = path.join(__dirname, "out", `replay-${name.replace(" ", "-")}.json`); // (for taking it apart in Node)
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(r.kept));
      r.first += ` | kept in ${file}`;
    }
    console.log(
      `${ok ? "same  " : "DRIFTS"} ${name.padEnd(9)} ${String(r.ticks).padStart(5)} ticks, ${r.inputs} inputs (${r.stray} stray, ${r.paused} pause, ${r.thrown} thrown, ${r.moved} moved${r.looks ? `, ${r.looks} looks` : ""}) · ${clip}` +
        (r.begun.length ? ` · ${r.begun.join(" ")}` : "") +
        (r.said ? ` · the bot stopped: ${r.said}` : "") +
        (r.broken ? ` · ${r.broken}` : "") +
        (ok ? "" : `\n       ${r.differ} ticks differ, the first at ${r.first}`) +
        fresh.map((e) => `\n       CAUGHT AND KEPT QUIET: ${e}`).join(""),
    );
  };
  if (run) {
    for (let day = 1; day <= run; day++) {
      // (what may stand before a shift, the topmost first: a story, the day's card, the results' button, and START, after a date too)
      const begun = page.waitForFunction(() => __pool.mode === "playing", null, { timeout: 180000 });
      const press = setInterval(
        () =>
          page
            .evaluate(() => {
              if (__pool.mode === "playing" || __pool.mode === "countdown") return;
              const seen = (e) => e.offsetParent && !e.disabled;
              for (const place of [
                "#cinematic .cine-next",
                "#reward-dialog [data-pick]:not(:disabled), #reward-dialog [data-drop]", // (a reward, or Marina's gift)
                "#week-dialog .wd-start, #week-dialog [data-card], #week-dialog .primary",
                "#next-level",
                "#wk-go",
              ]) {
                const next = [...document.querySelectorAll(place)].find(seen);
                if (next) return next.click();
              }
            })
            .catch(() => {}),
        1500,
      );
      await begun.finally(() => clearInterval(press));
      const { chapter, shift } = await page.evaluate(() => __pool.week.save.week);
      await judge(`w${chapter} day ${shift + 1}`);
      // (the results' button opens the reward when there is one: the press above takes a perk there, the first the fund can pay)
      await page.evaluate(() => document.getElementById("next-level").click());
    }
  } else
    for (const pool of pools) {
      await page.evaluate(([pool, level]) => __pool.startFree(pool, level), [pool, level]);
      await page.waitForFunction(() => __pool.mode === "playing", null, { timeout: 180000 });
      await judge(pool);
      await page.evaluate(() => __pool.returnMenu());
      await page.waitForTimeout(1500);
    }
  await browser.close();
  server.close();
  process.exit(bad ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
