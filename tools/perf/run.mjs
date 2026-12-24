// The driver: plays one shift of the game in a real Chromium with the probe (tools/perf/probe.js) and writes one report (JSON) of every frame.
//
//   node tools/perf/run.mjs --pool onsen --force monkey@5 --from 4 --to 24 --out tools/perf/out/onsen-monkey
//
// What it does: records the shift in Node with the coach bot (record.mjs; cached by its name), starts the same seed in the page (FREE PLAY's
// own `startFree`), holds requestAnimationFrame and steps the page's OWN frame function with a clock of its own (`--hz`), so a frame
// costs what it costs and the simulation's rhythm is the page's accumulator's. The record's inputs go into the simulation's own input methods
// on their ticks; the state hash is checked every 60 ticks. Everything else (models loading, timers, decoding) runs on the real clock between
// frames. Options: --pool --level --seed --force kind@sec --idle --from --to (seconds of the shift's clock, countdown included) --ff (skip
// drawing up to `settle` s before --from) --settle 4 --hz 60 --size 640x360 --light (no WebGL hooks: honest script times and memory)
// --profile 250 (CDP CPU profile at that many microseconds) --first (start at once, models still loading) --pace (wait out each
// frame's real-time length) --keepopen --port --page URL --query "&x=1" --out PREFIX.
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve, extname, join } from "node:path";
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../..");
const require = createRequire(import.meta.url);
function loadPlaywright() {
  for (const p of ["playwright", "/opt/node22/lib/node_modules/playwright", "playwright-core"]) {
    try {
      return require(p);
    } catch {}
  }
  throw new Error("playwright is not installed (npm i -g playwright, or set NODE_PATH)");
}
const MIME = {
  ".html": "text/html",
  ".mjs": "text/javascript",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".glb": "model/gltf-binary",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".svg": "image/svg+xml",
  ".ktx2": "image/ktx2",
  ".bin": "application/octet-stream",
  ".txt": "text/plain",
  ".webm": "video/webm",
  ".mp4": "video/mp4",
};
export function serve(dir, port, extra = {}) {
  const srv = createServer((req, res) => {
    try {
      let u = decodeURIComponent(req.url.split("?")[0]);
      if (u.endsWith("/")) u += "index.html";
      // (/__root/ is the whole tree: the recorder runs in the browser and imports the bot and the simulation from there)
      const root = u.startsWith("/__root/");
      const f = root ? join(ROOT, u.slice(7)) : join(dir, u);
      if (!resolve(f).startsWith(resolve(root ? ROOT : dir))) throw new Error("outside");
      if (!existsSync(f) || statSync(f).isDirectory()) {
        res.writeHead(404);
        return res.end("not found");
      }
      res.writeHead(200, {
        "content-type": MIME[extname(f)] || "application/octet-stream",
        "cache-control": "no-store",
      });
      res.end(readFileSync(f));
    } catch {
      res.writeHead(404);
      res.end("not found");
    }
  });
  return new Promise((ok) => srv.listen(port, "127.0.0.1", () => ok(srv)));
}

const A = process.argv.slice(2);
const flag = (n) => A.includes("--" + n);
const val = (n, d) => (A.indexOf("--" + n) >= 0 ? A[A.indexOf("--" + n) + 1] : d);

export async function runCase(opt) {
  const { chromium } = loadPlaywright();
  if (opt.real) opt.light = true; // (a real card is measured with no GL hooks: the probe's own work is not in the numbers)
  const [W, H] = (opt.size || "640x360").split("x").map(Number);
  const hz = Number(opt.hz || 60),
    dtMs = 1000 / hz;
  const out = opt.out;
  mkdirSync(dirname(out), { recursive: true });
  const log = (...a) => !opt.quiet && console.error("[perf]", ...a);
  const port = Number(opt.port || 8200 + Math.floor(Math.random() * 700));
  const isGame = !opt.page;
  let run = null;
  const server = await serve(opt.page ? dirname(resolve(opt.page)) : join(ROOT, "dist"), port);
  const b = await chromium.launch({
    // (--real: the machine's own graphics card, a window on its desktop, sound off; anything else: software drawing, no window)
    headless: !opt.real || !!opt.soft, // (--soft: the real-time path on software drawing, to test it where there is no card)
    args:
      opt.real && !opt.soft
        ? [
            "--use-angle=metal",
            "--enable-gpu",
            "--ignore-gpu-blocklist",
            "--mute-audio",
            "--autoplay-policy=no-user-gesture-required",
            "--enable-precise-memory-info",
            "--disable-renderer-backgrounding",
            "--disable-background-timer-throttling",
          ]
        : [
            "--use-angle=swiftshader",
            "--enable-unsafe-swiftshader",
            "--ignore-gpu-blocklist",
            "--autoplay-policy=no-user-gesture-required",
            "--hide-scrollbars",
            "--enable-precise-memory-info",
            "--js-flags=--expose-gc",
          ],
  });
  // the shift is recorded INSIDE this browser (record-core.mjs): the same engine's floating point as the playback (Node's differs in the last digit)
  if (isGame) {
    const rp = await b.newPage();
    await rp.goto(`http://127.0.0.1:${port}/__root/tools/perf/record.html`);
    const f = opt.force || null;
    const json = await rp.evaluate(
      async (o) => {
        const m = await import("/__root/tools/perf/record-core.mjs");
        // "kind@s,kind@s": the incidents in order; a hand-made moment (EDITS: a monkey) is an edit at its time, the rest are forced the dev menu's way
        const list = (o.force ? o.force.split(",") : []).map((x) => ({
          kind: x.split("@")[0],
          at: Number(x.split("@")[1] ?? 3),
        }));
        const edits = list.filter((f) => m.EDITS[f.kind]).map((f) => [f.at, m.EDITS[f.kind], f.kind]);
        const force = list.filter((f) => !m.EDITS[f.kind]);
        const r = m.playShift({
          pool: o.pool,
          levelId: o.level,
          seed: o.seed,
          idle: o.idle,
          force: force.length ? force : null,
          edits,
          stop: o.stop,
          dump: o.dump,
          man: o.man,
        });
        r.record.meta.force = o.force;
        return JSON.stringify(r.record);
      },
      {
        pool: opt.pool || "club",
        level: opt.level || "hard",
        seed: Number(opt.seed || 7),
        idle: !!opt.idle,
        force: f,
        stop: Number(opt.stop || 1e9),
        man: opt.man || null,
        dump: opt.dump ? opt.dump.split("-").map(Number) : null,
      },
    );
    await rp.close();
    run = JSON.parse(json);
    log(`recorded ${run.ticks} ticks, forced ${JSON.stringify(run.meta.forced || null)}`);
  }
  const result = {
    meta: {
      ...(run?.meta || {}),
      hz,
      size: [W, H],
      light: !!opt.light,
      from: opt.from ?? null,
      to: opt.to ?? null,
      ff: !!opt.ff,
      first: !!opt.first,
      probe: opt.light ? "light" : "full",
      node: process.version,
      started: new Date().toISOString(),
    },
  };
  try {
    const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    const errs = [];
    p.on("pageerror", (e) => errs.push(e.message));
    p.on(
      "console",
      (m) => m.type() === "error" && errs.length < 12 && errs.push("console: " + m.text().slice(0, 300)),
    );
    const cdp = await p.context().newCDPSession(p);
    await cdp.send("Performance.enable");
    if (opt.light) await p.addInitScript(() => (window.__perfLight = true));
    await p.addInitScript({ path: join(HERE, "probe.js") });
    if (isGame) {
      // the shift's seed goes in through the clock as film.cjs does (startFree draws it from Date.now and Math.random)
      await p.addInitScript(() => {
        const realNow = Date.now.bind(Date);
        window.__fixedNow = null;
        Date.now = () => (window.__fixedNow !== null ? window.__fixedNow : realNow());
      });
      if (opt.quality)
        await p.addInitScript((q) => {
          try {
            localStorage.setItem("pool-panic.settings.v1", JSON.stringify({ quality: q }));
          } catch {}
        }, opt.quality);
    }
    await p.addInitScript(() => (window.__perf.hold = true));
    const url = isGame
      ? `http://127.0.0.1:${port}/?debug&dev=1&nocine${opt.man ? "&cannonball=" + opt.man : ""}${opt.query || ""}`
      : `http://127.0.0.1:${port}/${opt.page ? opt.page.split("/").pop() : ""}`;
    await p.goto(url);
    if (opt.real && !opt.soft) {
      // the card must be a real one: a software renderer voids the job (nothing is measured)
      const gpu = await p.evaluate(() => {
        const g = document.createElement("canvas").getContext("webgl2");
        const e = g && g.getExtension("WEBGL_debug_renderer_info");
        return g
          ? {
              renderer: e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : "?",
              vendor: e ? g.getParameter(e.UNMASKED_VENDOR_WEBGL) : "?",
            }
          : { renderer: "no webgl2" };
      });
      result.gpu = gpu;
      log("graphics:", JSON.stringify(gpu));
      if (
        /swiftshader|software|llvmpipe|softpipe|no webgl2|basic render/i.test(gpu.renderer + " " + gpu.vendor)
      ) {
        writeFileSync(out + ".void.json", JSON.stringify({ void: true, gpu }));
        throw new Error("VOID: the browser draws in software (" + gpu.renderer + ")");
      }
    }
    if (isGame) {
      // (the page boots on its own clock: frames are held, the loader is not)
      await p.evaluate(() => (window.__perf.hold = false));
      await p.waitForFunction(() => document.getElementById("loading")?.hidden && window.__pool, null, {
        timeout: 240000,
      });
      if (!opt.first) {
        await p.waitForFunction(
          () => !document.getElementById("wk-go")?.classList.contains("loading"),
          null,
          { timeout: 180000, polling: 500 },
        );
        await p.waitForTimeout(1500);
      }
      await p.evaluate(
        ([pool, level, seed]) => {
          window.__perf.hold = true;
          window.__fixedNow = seed;
          const rnd = Math.random;
          Math.random = () => 0;
          try {
            window.__pool.startFree(pool, level);
          } finally {
            Math.random = rnd;
          }
        },
        [run.meta.pool, run.meta.levelId, run.meta.seed],
      );
      for (let i = 0; i < 60 && (await p.evaluate(() => window.__pool.mode)) !== "countdown"; i++)
        await p.waitForTimeout(1000);
      log("mode", await p.evaluate(() => window.__pool.mode));
      if (!opt.first) await p.waitForTimeout(Number(opt.loadwait ?? 4000));
      // the rig: the record's inputs into the simulation, a state hash check, and the tick count of every frame
      await p.evaluate(
        async ([runJson, dump]) => {
          const run = JSON.parse(runJson); // (a string: Playwright's own argument encoding loses the last digits of a double)
          const P = window.__pool,
            X = window.__perf,
            s = P.sim;
          window.__fixedNow = null;
          const { stateHash } = await import("/replay.mjs");
          const onsenMod = await import("/onsen.mjs");
          const devMod = await import("/dev-menu.mjs");
          const rig = (window.__rig = {
            helpers: { spawnMonkey: onsenMod.spawnMonkey, crampCandidate: devMod.crampCandidate },
            ticks: 0,
            next: 0,
            drift: null,
            checks: new Map(run.checks),
            edits: (run.edits || []).slice(),
            snaps: {},
            dump: dump || null,
          });
          const orig = { setMovement: s.setMovement.bind(s), tick: s.tick.bind(s) };
          rig.doTick = () => {
            rig.feeding = true;
            try {
              rig.tickInner();
            } finally {
              rig.feeding = false;
            }
          };
          rig.tickInner = () => {
            if (run.hacks?.noCramps) for (const p of s.people) p.crampAt = Infinity;
            while (rig.next < run.inputs.length && run.inputs[rig.next][0] <= rig.ticks) {
              const [, name, ...args] = run.inputs[rig.next++];
              if (name === "m") orig.setMovement(...run.vecs[args[0]]);
              else if (name === "look") s.coach.lookAngle = args[0];
              else if (name === "setMovement") orig.setMovement(...args);
              // (a cramp forced through the dev menu is logged with no argument: the swimmer is the one the menu picks, `crampCandidate`)
              else if (name === "startCramp" && !args.length) s.startCramp(rig.helpers.crampCandidate(s));
              else s[name](...args);
            }
            while (rig.edits.length && rig.edits[0][0] <= rig.ticks)
              new Function("s", "h", rig.edits.shift()[1])(s, rig.helpers);
            orig.tick(1 / 60);
            if (rig.dump && rig.ticks >= rig.dump[0] && rig.ticks <= rig.dump[1])
              rig.snaps[rig.ticks] = JSON.stringify({
                co: s.coach,
                sc: s.score,
                tm: s.time,
                at: s.arrivalTime,
                np: s.people.length,
                nv: (s.visitors || []).length,
                c: [s.coach.x, s.coach.z],
                p: s.people.map((q) => [q.id, q.x, q.z, q.status]),
                v: (s.visitors || []).map((q) => [q.id, q.x, q.z]),
              });
            rig.ticks++;
            X.ticks = (X.ticks | 0) + 1;
            const want = rig.checks.get(rig.ticks);
            if (want !== undefined && !rig.drift && stateHash(s) !== want)
              rig.drift = { tick: rig.ticks, want, got: stateHash(s) };
          };
          // (the page's own frame sets the keyboard's vector, (0, 0), before every tick, which would cancel a movement the record holds for
          // several ticks without logging it again: the page's setMovement does nothing, the record's goes through `orig`)
          // (the simulation's own calls inside a tick, `clearInput` among them, still reach it: only the page's, outside doTick, are dropped)
          s.setMovement = (...a) => (rig.feeding ? orig.setMovement(...a) : undefined);
          s.tick = () => rig.doTick();
          X.world = P.world;
          X.tickAbs = () => rig.ticks;
          X.stageMs = P.stageMs;
          X.sim = s;
          // what is going on, for the arrival finder: guests, visitors, incidents, monkeys, VIPs, a rescue or a cleanup
          X.signature = () => {
            try {
              const sy = s.activeSystems ? s.activeSystems().map((x) => x.key) : [];
              const m = s.onsen ? s.onsen.monkeys.filter((q) => q.stage !== "gone").length : 0;
              return [
                s.people.length,
                (s.visitors || []).length,
                sy.join("+"),
                m,
                s.people.filter((q) => q.vip).length,
                s.rescue ? 1 : 0,
                s.cleanup ? 1 : 0,
                s.big?.stage || "",
                s.status,
                s.people.filter((q) => q.golden).length,
                s.inLastCall?.() ? 1 : 0,
                s.people.filter((q) => q.stomachWarning).length,
              ];
            } catch {
              return null;
            }
          };
          return true;
        },
        [JSON.stringify(run), opt.dump ? opt.dump.split("-").map(Number) : null],
      );
    }
    await cdp.send("Performance.getMetrics");
    // the CPU profile
    let profiling = false;
    if (opt.profile) {
      await cdp.send("Profiler.enable");
      await cdp.send("Profiler.setSamplingInterval", { interval: Number(opt.profile) });
      await cdp.send("Profiler.start");
      profiling = true;
    }
    // the sampling heap profile (--heap): every allocation, collected or not, by the function that made it
    let heaping = false;
    if (opt.heap) {
      await cdp.send("HeapProfiler.enable");
      await cdp.send("HeapProfiler.startSampling", {
        samplingInterval: 4096,
        includeObjectsCollectedByMajorGC: true,
        includeObjectsCollectedByMinorGC: true,
      });
      heaping = true;
    }
    // clock alignment between the page's performance.now() and the browser's monotonic clock (the profile's)
    let best = { gap: 1e9 };
    for (let k = 0; k < 12; k++) {
      const a = await cdp.send("Runtime.evaluate", { expression: "performance.now()" });
      const m = await cdp.send("Performance.getMetrics");
      const b2 = await cdp.send("Runtime.evaluate", { expression: "performance.now()" });
      const ts = m.metrics.find((x) => x.name === "Timestamp").value * 1000;
      const gap = b2.result.value - a.result.value;
      if (gap < best.gap) best = { gap, offset: ts - (a.result.value + b2.result.value) / 2 };
    }
    result.clock = best;
    const metricsOf = async () =>
      Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
    const cdpRows = [];
    // ---- the frames
    const from = opt.from !== undefined ? Number(opt.from) : 0;
    const to = opt.to !== undefined ? Number(opt.to) : isGame ? run.ticks / 60 : Infinity;
    const settle = Number(opt.settle ?? 4);
    let clock = await p.evaluate(() => performance.now());
    const startWall = Date.now();
    let drawnFrames = 0,
      frames = 0,
      lastTick = -1,
      stillFor = 0;
    if (isGame && opt.ff && from - settle > 0) {
      await p.evaluate(
        async (tick) => {
          const r = window.__rig;
          while (r.ticks < tick) {
            window.__pool.step(Math.max(0.0001, (Math.min(120, tick - r.ticks) - 0.5) / 60));
          }
          window.__perf.ticks = 0;
        },
        Math.round((from - settle) * 60),
      );
      log("fast-forwarded to", from - settle, "s");
    }
    const maxFrames = Number(opt.maxFrames || 40000);
    let lastPrint = Date.now();
    if (opt.real) {
      // real time: the page's own frames at the screen's own rate, nothing stepped, nothing stubbed; wait for the shift's end (or `to`)
      await p.evaluate(() => {
        window.__perf.phase = "play";
        window.__perf.release();
      });
      const t0 = Date.now();
      for (;;) {
        await p.waitForTimeout(500);
        const st = await p.evaluate(() => ({
          tick: window.__rig.ticks,
          mode: window.__pool.mode,
          status: window.__pool.sim.status,
        }));
        if (
          st.tick >= to * 60 ||
          st.status === "ended" ||
          st.mode === "results" ||
          Date.now() - t0 > (to + 120) * 1000 * 1.5
        )
          break;
      }
      frames = await p.evaluate(() => window.__perf.frames.length);
    } else
      for (;;) {
        clock += dtMs;
        const t0 = Date.now();
        const st = await p.evaluate(
          ([t, bootDone, from, to, planted, nodraw]) => {
            const X = window.__perf;
            const tick = window.__rig ? window.__rig.ticks : 0;
            X.phase = !bootDone ? "boot" : tick < from * 60 ? "pre" : "play";
            X.nodraw = !!nodraw && bootDone;
            if (planted && window.__plantStep) window.__plantStep(X.frame + 1, X);
            X.step(t);
            const last = X.frames[X.frames.length - 1];
            return {
              drew: last.drew,
              tick: window.__rig ? window.__rig.ticks : 0,
              mode: window.__pool?.mode,
              status: window.__pool?.sim?.status,
            };
          },
          [clock, drawnFrames >= 6, from, to, !isGame, !!opt.nodraw],
        );
        frames++;
        if (st.drew > 0) drawnFrames++;
        cdpRows.push(await metricsOf());
        if (opt.pace) {
          const wait = dtMs - (Date.now() - t0);
          if (wait > 1) await p.waitForTimeout(wait);
        }
        if (Date.now() - lastPrint > 15000) {
          lastPrint = Date.now();
          log(
            `frame ${frames}, tick ${st.tick}/${Math.round(to * 60)}, ${((Date.now() - startWall) / 1000).toFixed(0)} s`,
          );
        }
        if (
          isGame
            ? st.tick >= to * 60 || st.status === "ended" || st.mode === "results"
            : frames >= Number(opt.frames || 200)
        )
          break;
        // (the shift stopped ticking: a card or a pause holds it; say what, and stop)
        if (st.tick === lastTick) {
          if (++stillFor > 400) {
            result.stuck = { tick: st.tick, mode: st.mode, status: st.status };
            log("the shift stopped at tick", st.tick, "in mode", st.mode);
            break;
          }
        } else stillFor = 0;
        lastTick = st.tick;
        if (frames >= maxFrames) break;
      }
    // a frame after the last, for the last one's counters
    if (!opt.real) {
      await p.evaluate((t) => window.__perf.step(t), clock + dtMs);
      cdpRows.push(await metricsOf());
    }
    const dump = await p.evaluate(() => window.__perf.close());
    let profile = null;
    if (profiling) {
      profile = (await cdp.send("Profiler.stop")).profile;
      writeFileSync(out + ".cpuprofile", JSON.stringify(profile));
    }
    if (heaping) {
      const hp = (await cdp.send("HeapProfiler.stopSampling")).profile;
      const owners = new Map();
      let total = 0;
      // (every allocation by the function that made it: three's own functions named too, with the game function that called them; 24 December 2026)
      const walk = (n, game, lib) => {
        const cf = n.callFrame;
        const url = cf.url || "";
        const isG =
          /^https?:\/\/127\.0\.0\.1/.test(url) &&
          !/\/assets\/(three|GLTF|Skeleton|BufferGeo|Rounded)|probe\.js/.test(url);
        const isLib = /\/assets\/(three|SkeletonUtils)/.test(url);
        const g = isG
          ? `${cf.functionName || "(anonymous)"} ${url.replace(/^https?:\/\/[^/]+\//, "")}:${cf.lineNumber + 1}`
          : game;
        const l = isLib ? `${cf.functionName || "(anonymous)"}:${cf.lineNumber + 1}` : isG ? null : lib;
        total += n.selfSize;
        if (n.selfSize) {
          const k = (l ? "[three " + l + "] ← " : "") + (g || "(browser)");
          owners.set(k, (owners.get(k) || 0) + n.selfSize);
        }
        for (const c of n.children) walk(c, g, l);
      };
      walk(hp.head, null, null);
      result.heapAlloc = {
        totalMB: total / 1048576,
        top: [...owners.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 70)
          .map(([fn, b]) => ({ fn, kb: Math.round(b / 1024) })),
      };
    }
    const drift = isGame ? await p.evaluate(() => window.__rig.drift) : null;
    if (opt.dump) result.refSnaps = run.snaps;
    if (opt.dump) result.snaps = await p.evaluate(() => window.__rig.snaps);
    const gl = await p.evaluate(() => {
      const c = document.querySelector("canvas");
      const g = c && (c.getContext("webgl2") || c.getContext("webgl"));
      const ext = g && g.getExtension("WEBGL_debug_renderer_info");
      return {
        renderer: ext ? g.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "?",
        info: window.__pool
          ? {
              calls: window.__pool.world.renderer.info.render.calls,
              tris: window.__pool.world.renderer.info.render.triangles,
              programs: window.__pool.world.renderer.info.programs?.length,
              textures: window.__pool.world.renderer.info.memory.textures,
              geometries: window.__pool.world.renderer.info.memory.geometries,
            }
          : null,
      };
    });
    if (opt.real)
      result.hitch = await p.evaluate(() => {
        try {
          return String(window.__pool.crashlog.report())
            .split("\n")
            .filter((l) => /hitch|pace|frame rate|limit/i.test(l))
            .slice(0, 80);
        } catch (e) {
          return ["(no log: " + e.message + ")"];
        }
      });
    Object.assign(result, {
      dump,
      cdp: cdpRows,
      drift,
      gl,
      errors: errs.slice(0, 10),
      frames,
      wallS: (Date.now() - startWall) / 1000,
      profileFile: profile ? out.split("/").pop() + ".cpuprofile" : null,
      window: { from, to, settle },
    });
    if (opt.keepopen) await new Promise(() => {});
  } finally {
    await b.close().catch(() => {});
    server.close();
  }
  writeFileSync(out + ".json", JSON.stringify(result));
  return result;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const names = [
    "pool",
    "level",
    "seed",
    "force",
    "from",
    "to",
    "settle",
    "hz",
    "size",
    "profile",
    "port",
    "page",
    "query",
    "out",
    "stop",
    "quality",
    "frames",
    "loadwait",
    "maxFrames",
    "dump",
    "man",
  ];
  const opt = Object.fromEntries(names.filter((n) => val(n) !== undefined).map((n) => [n, val(n)]));
  for (const n of [
    "idle",
    "ff",
    "heap",
    "nodraw",
    "real",
    "soft",
    "light",
    "first",
    "pace",
    "keepopen",
    "quiet",
  ])
    if (flag(n)) opt[n] = true;
  // (a first differing tick and field, from --dump A-B)
  opt.out ||= join(HERE, "out", `${opt.pool || "club"}-${(opt.force || "none").replace("@", "-")}`);
  const r = await runCase(opt);
  const { summarize, printSummary, summarizeReal, printReal } = await import("./analyze.mjs");
  if (opt.real) {
    const S = summarizeReal(r, opt.out);
    writeFileSync(opt.out + ".summary.json", JSON.stringify(S));
    printReal(S);
    process.exit(r.drift ? 3 : 0);
  }
  if (r.snaps && r.refSnaps) {
    const ks = Object.keys(r.snaps)
      .map(Number)
      .sort((a, b) => a - b);
    for (const k of ks)
      if (r.snaps[k] !== r.refSnaps[k]) {
        const a = JSON.parse(r.refSnaps[k]),
          b = JSON.parse(r.snaps[k]);
        const f = [];
        for (const x of ["sc", "tm", "at", "np", "nv"]) if (a[x] !== b[x]) f.push(`${x}: ${a[x]} vs ${b[x]}`);
        for (const key of Object.keys(a.co))
          if (JSON.stringify(a.co[key]) !== JSON.stringify(b.co[key]))
            f.push(`coach.${key}: ${JSON.stringify(a.co[key])} vs ${JSON.stringify(b.co[key])}`);
        a.p.forEach(
          (q, i) =>
            JSON.stringify(q) !== JSON.stringify(b.p[i]) &&
            f.push(`person ${JSON.stringify(q)} vs ${JSON.stringify(b.p[i])}`),
        );
        console.error(`FIRST DIFFERENCE at tick ${k} (record vs page):\n  ` + f.slice(0, 8).join("\n  "));
        break;
      }
  }
  const sum = summarize(r, opt.out);
  writeFileSync(opt.out + ".summary.json", JSON.stringify(sum, null, 1));
  printSummary(sum);
  if (r.drift) {
    console.error("DRIFT at tick", r.drift.tick);
    process.exitCode = 3;
  }
}
