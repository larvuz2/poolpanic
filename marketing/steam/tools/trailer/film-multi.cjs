// film-multi.cjs (made by mk-multi.py from film.cjs; several ranges of one record in one page, as JPEGs: --ranges "name:from-to,…"): films a recorded bot shift (bot-run.mjs) in the real game, in a real page, with the game's own camera and HUD.
//
//   one frame:   node film.cjs run.json --at 44.5 --out shot.png            (T in seconds of the record: tick / 60, the 3 s countdown included)
//   a sequence:  node film.cjs run.json --from 40 --to 46 --fps 30 --out frames/   (frames/f000.png …, frames/events.json, frames/manifest.json)
// options: --size 1920x1080  --warm 2.5 (s of unseen frames before the first one: camera, tags, particles settle)
//          --nohud (only the 3D view: for venue pictures)
//          --coachcam [--aim v:karen|p:vip|swim|xz:x,z] [--pitch -0.1]  (the Coach Cam, the look turned to the subject)
//          --zoom 1.6 (the player's own zoom, as the + key gives it)
//          --slowmo (keep the game's own sting slow motion and hit-stops; default off, so the motion is even)
//          --jpg 92 (a JPEG at that quality for stills)  --keep-open  --port 8123
//          --edit "T:js"  js run in the page at record time T, e.g. a selected guest (see README.md)
// How it stays exact: the shift is rebuilt in the page with the same seed (Date.now and Math.random are fixed for the instant the
// shift starts), the record's inputs go in on their ticks through the simulation's own input methods, the page's own frame function
// (requestAnimationFrame is held; this script calls it with a clock it controls) draws every frame, and the simulation's state hash
// is compared with the record's every 60 ticks: a DRIFT line says the film is not the recorded shift.
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
// On a Mac (GitHub's macos-15 runners have a real card, Metal): a headed Chromium on the card, as tools/perf/gpu-cost.mjs does; anywhere else,
// software drawing. --force-color-profile=srgb keeps a Mac's display profile out of the picture, so both draw the same colours.
const MAC = process.platform === "darwin";
const LAUNCH = {
  headless: !MAC,
  args: [
    ...(MAC
      ? ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio", "--disable-renderer-backgrounding", "--disable-background-timer-throttling", "--disable-backgrounding-occluded-windows", "--force-color-profile=srgb"]
      : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]),
    "--autoplay-policy=no-user-gesture-required",
    "--hide-scrollbars",
    ...(process.env.FILM_ARGS ? process.env.FILM_ARGS.split(" ") : []),
  ],
};
const A = process.argv.slice(2);
const flag = (n) => A.includes("--" + n);
const val = (n, d) => (A.indexOf("--" + n) >= 0 ? A[A.indexOf("--" + n) + 1] : d);
const runFile = A.find((a) => !a.startsWith("--") && !/^--/.test(A[A.indexOf(a) - 1] || ""));
const run = JSON.parse(fs.readFileSync(runFile, "utf8"));
const [W, H] = val("size", "1920x1080").split("x").map(Number);
const FPS = Number(val("fps", 30));
const WARM = Number(val("warm", 2.5));
const ROOT = path.resolve(__dirname, "../../../..");
const PORT = Number(val("port", 8100 + Math.floor(Math.random() * 800)));
const edits = A.reduce((o, a, i) => (a === "--edit" ? [...o, A[i + 1]] : o), []).map((e) => {
  const i = e.indexOf(":");
  return { tick: Math.round(Number(e.slice(0, i)) * 60), js: e.slice(i + 1) };
});
const ATS = val("at") !== undefined ? String(val("at")).split(",").map(Number) : null;
const single = !!ATS;
const T0 = single ? ATS[0] : Number(val("from", 0));
const T1 = single ? T0 : Number(val("to", T0 + 5));
const out = val("out", single ? "shot.png" : "frames");
const quiet = flag("quiet");
const log = (...a) => !quiet && console.error(...a);

(async () => {
  const server = spawn("python3", ["-m", "http.server", String(PORT), "--directory", path.join(ROOT, "dist"), "--bind", "127.0.0.1"], { stdio: "ignore" });
  // (until it answers: on a Mac runner python's server can take many seconds to listen, it looks its own name up first)
  for (let i = 0; i < 600; i++) {
    if (await fetch(`http://127.0.0.1:${PORT}/version.mjs`, { signal: AbortSignal.timeout(2000) }).then((r) => r.ok, () => false)) break;
    await new Promise((r) => setTimeout(r, 200));
  }
  const b = await chromium.launch(LAUNCH);
  const closeAll = async () => {
    if (!flag("keep-open")) {
      await b.close().catch(() => {});
      server.kill();
    }
  };
  try {
    const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    const errs = [];
    p.on("pageerror", (e) => errs.push(e.message));
    const cons = [];
    p.on("console", (m) => { if (/error|warn/i.test(m.type()) && !/GL Driver|GPU stall/.test(m.text())) cons.push(m.type() + ": " + m.text().slice(0, 300)); });
    p.on("requestfailed", (r) => cons.push("requestfailed: " + r.url().slice(0, 200) + " " + (r.failure()?.errorText || "")));
    // requestAnimationFrame passes through until the shift has started, then is held: the game's frame function waits for this script.
    await p.addInitScript(() => {
      const real = window.requestAnimationFrame.bind(window);
      window.__held = [];
      window.__hold = false;
      window.requestAnimationFrame = (cb) => {
        if (window.__hold) {
          window.__held.push(cb);
          return 1;
        }
        return real(cb);
      };
      const realNow = Date.now.bind(Date);
      window.__fixedNow = null;
      Date.now = () => (window.__fixedNow !== null ? window.__fixedNow : realNow());
      // While filming, the page's own timers run on the shift's clock (__vnow, set by each frame): a frame here takes up to half a minute, so
      // on the real clock a score or a stamp that lives 1.5 s was gone after one frame, and a card from a stretch skipped over (every event of
      // it reaches the page at once) stood in the picture long after a player would have seen it go.
      const perfNow = performance.now.bind(performance),
        later = window.setTimeout.bind(window),
        drop = window.clearTimeout.bind(window);
      window.__vnow = null;
      window.__timers = [];
      let timerId = 1e9;
      performance.now = () => window.__vnow ?? perfNow();
      window.setTimeout = (fn, ms, ...args) => {
        if (window.__vnow === null || typeof fn !== "function") return later(fn, ms, ...args);
        window.__timers.push({ id: ++timerId, at: window.__vnow + (ms || 0), fn, args });
        return timerId;
      };
      window.__runTimers = () => {
        for (const q of window.__timers.filter((x) => x.at <= window.__vnow).sort((a, b) => a.at - b.at)) {
          window.__timers.splice(window.__timers.indexOf(q), 1);
          q.fn(...q.args);
        }
      };
      window.clearTimeout = (h) => {
        const i = window.__timers.findIndex((t) => t.id === h);
        if (i >= 0) window.__timers.splice(i, 1);
        else drop(h);
      };
    });
    if (val("quality"))
      await p.addInitScript((q) => {
        try {
          localStorage.setItem("pool-panic.settings.v1", JSON.stringify({ quality: q }));
        } catch {}
      }, val("quality"));
    const m = run.meta;
    await p.goto(`http://127.0.0.1:${PORT}/?debug&dev=1&nocine` + (m.man ? "&cannonball=" + m.man : "") + (val("query", "")));
    try {
      await p.waitForFunction(() => document.getElementById("loading")?.hidden && window.__pool, null, { timeout: 420000 });
    } catch (e) {
      // (a page that never opens: say why, for a machine nobody sits at)
      console.error("THE PAGE DID NOT OPEN", JSON.stringify({ loading: await p.evaluate(() => document.getElementById("loading")?.innerText?.slice(0, 300)), pool: await p.evaluate(() => !!window.__pool), errs: errs.slice(0, 5), console: cons.slice(0, 12) }));
      throw e;
    }
    // (which card draws: a Mac that fell back to software is void, it would take the hour it was sent to save)
    const gpu = await p.evaluate(() => {
      const g = document.createElement("canvas").getContext("webgl2"),
        e = g?.getExtension("WEBGL_debug_renderer_info");
      return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : "none";
    });
    console.log("drawn by: " + gpu);
    if (MAC && /swiftshader|software|llvmpipe|none/i.test(gpu)) throw new Error("VOID: no card, " + gpu);
    // (the pause button's two bars: a Mac's font, and a runner's without DejaVu, draw them with no gap, one square; spaced as Windows shows them)
    await p.addStyleTag({ content: "#pause-btn { letter-spacing: 2px; text-indent: 2px; }" });
    // START says LOADING while the swimmers and the Community Pool's Harbourside come in behind the menu: a shift started before has the
    // classic stand-ins (balls, the old pool). (The polling is by interval: requestAnimationFrame is held later, not yet.)
    await p.waitForFunction(() => !document.getElementById("wk-go")?.classList.contains("loading"), null, { timeout: 300000, polling: 500 });
    await p.waitForTimeout(1500);
    // every model before the pool is built, so no stand-in of balls and boxes is ever filmed (standins-page.js)
    await p.evaluate(fs.readFileSync(path.join(ROOT, "marketing/steam/tools/capture/standins-page.js"), "utf8"));
    log("preload:", JSON.stringify(await p.evaluate(() => window.__preload)));
    // Freeze the page's frame loop before the shift starts (the doors' watchdog starts the shift without frames), then start it with the record's seed.
    await p.evaluate(
      ([pool, level, seed]) => {
        window.__hold = true;
        window.__fixedNow = seed;
        const rnd = Math.random;
        Math.random = () => 0;
        try {
          window.__pool.startFree(pool, level);
        } finally {
          Math.random = rnd;
        }
      },
      [m.pool, m.levelId, m.seed],
    );
    for (let i = 0; i < 40 && (await p.evaluate(() => window.__pool.mode)) !== "countdown"; i++) await p.waitForTimeout(1000);
    log("mode", await p.evaluate(() => window.__pool.mode));
    // (a dressed venue and the shift's props and guests finish loading in the background: nothing is drawn while the page's frames are held)
    await p.waitForTimeout(Number(val("loadwait", 5000)));
    log("shift started in the page");
    // The rig: the simulation's own methods, driven by the record.
    const info = await p.evaluate(
      async ([runJson, hold]) => {
        // (the record goes in as text: Playwright's evaluate arguments change the last digit of some numbers and turn undefined into null)
        const run = JSON.parse(runJson);
        const P = window.__pool,
          s = P.sim;
        window.__fixedNow = null;
        const { stateHash } = await import("/replay.mjs");
        const rig = (window.__rig = {
          ticks: 0,
          next: 0,
          mode: "step",
          drift: null,
          checks: new Map(run.checks),
          edits: hold.edits.slice(),
          log: [],
        });
        const orig = {};
        for (const n of ["setMovement", "clearInput", "tick"]) orig[n] = s[n].bind(s);
        // The page's own frame sets the walk from its keyboard (zero, in the plant room's own controls) every frame: only this script's
        // ticks may set it (the record's inputs and what the simulation itself does inside a tick).
        s.setMovement = (...a) => (rig.allow ? orig.setMovement(...a) : undefined);
        s.clearInput = (...a) => (rig.allow ? orig.clearInput(...a) : undefined);
        const feed = () => {
          while (rig.next < run.inputs.length && run.inputs[rig.next][0] <= rig.ticks) {
            const [, name, ...args] = run.inputs[rig.next++];
            if (name === "m") orig.setMovement(...run.vecs[args[0]]);
            else if (name === "look") s.coach.lookAngle = args[0];
            else if (name === "setMovement") orig.setMovement(...args);
            else s[name](...args);
          }
        };
        rig.doTick = () => {
          rig.allow = true;
          try {
            rig.tickOnce();
          } finally {
            rig.allow = false;
          }
        };
        rig.tickOnce = () => {
          if (run.hacks?.noCramps) for (const p of s.people) p.crampAt = Infinity;
          if (run.hacks?.clearWater) s.contamination = Math.min(s.contamination, run.hacks.clearWater);
          feed();
          while (rig.edits.length && rig.edits[0].tick <= rig.ticks) {
            const e = rig.edits.shift();
            new Function("P", "s", "w", e.js)(P, s, P.world);
          }
          orig.tick(1 / 60);
          rig.ticks++;
          const want = rig.checks.get(rig.ticks);
          if (hold.dump && rig.ticks === hold.dump) rig.snap = JSON.stringify({ score: s.score, time: s.time, arr: s.arrivalTime, c: [s.coach.x, s.coach.z], pe: s.people.map((p) => [p.id, p.x, p.z, p.status]), vi: (s.visitors || []).map((p) => [p.id, p.x, p.z]) });
          if (want !== undefined && !rig.drift && stateHash(s) !== want) rig.drift = { tick: rig.ticks, want, got: stateHash(s) };
        };
        // the page's own accumulator calls land here: in "step" mode (P.step) they are the ticks, in "frame" mode this script ticks and they do nothing
        s.tick = (dt) => {
          if (rig.mode === "step") rig.doTick();
        };
        if (hold.noSlowmo) P.moments.timeScale = () => 1;
        return { level: s.level, seed: s.seed, venue: s.venue.id, status: s.status };
      },
      [JSON.stringify(run), { edits, noSlowmo: !flag("slowmo"), dump: Number(val("dump", 0)) }],
    );
    log("rig:", JSON.stringify(info));
    // --nohud: a clean picture of the venue (the HUD, tags and the countdown hidden; the 3D view only)
    if (flag("nohud")) await p.addStyleTag({ content: "body * { visibility: hidden !important; } canvas { visibility: visible !important; }" });
    // --coachcam: the Coach Cam (Settings; the player's own eyes, HUD on). The view's yaw is the script's: --aim "v:karen" (a visitor kind), "p:vip"
    // (nearest guest with that type or tag), "xz:12,-3" (a place), "swim" (the nearest swimmer) turns the look to it every frame; --pitch radians.
    // (The page's frame copies the look into the coach (`lookAngle`); the script puts it back to null after each frame, so the shift is the recorded one.)
    // (as for a player who has clicked into the view: without it the crosshair says "Click the pool to look around")
    if (flag("coachcam")) await p.evaluate(() => { window.__pool.coachCam(true); Object.defineProperty(document, "pointerLockElement", { get: () => document.querySelector("canvas"), configurable: true }); });
    // the player's own zoom (the + key, Settings' zoom buttons: world.zoomBy), kept for the whole film
    if (val("aim")) await p.evaluate(([a, pt]) => { window.__aim = a; if (pt !== null) window.__pitch = pt; }, [val("aim"), val("pitch") !== undefined ? Number(val("pitch")) : null]);
    if (val("zoom")) await p.evaluate((z) => window.__pool.world.zoomBy(z), Number(val("zoom")));
    const seconds = (n) => (n - 0.5) / 60;
    // (the film's clock starts here, at the first frame or fast-forward: from now on performance.now and setTimeout run on the shift's time,
    // in the skipped stretch too, a tick at a time, so that what it showed there is gone again as it would be in play)
    const startClock = () => p.evaluate(() => (window.__vnow ??= performance.now()));
    const ffTo = (tick) =>
      p.evaluate(async (tick) => {
        const r = window.__rig;
        while (r.ticks < tick) {
          const n = Math.min(120, tick - r.ticks);
          window.__pool.step(Math.max(0.0001, (n - 0.5) / 60), () => {
            window.__vnow += 1000 / 60;
            window.__runTimers();
          });
        }
        return window.__vnow;
      }, tick);
    // frame: ticks to `tick` (the plan: a frame is `fps` Hz), then the game's own frame function once, dt = 1/fps.
    const frameJs = ([tick, t, render]) => {
      const r = window.__rig,
        P = window.__pool,
        w = P.world;
      r.mode = "frame";
      while (r.ticks < tick) r.doTick();
      if (window.__aim && w.viewMode === "coach") {
        const s2 = P.sim, c = s2.coach, a = window.__aim;
        let tg = null;
        if (a.startsWith("v:")) tg = (s2.visitors || []).filter((v) => v.kind === a.slice(2)).sort((u, v) => Math.hypot(u.x - c.x, u.z - c.z) - Math.hypot(v.x - c.x, v.z - c.z))[0];
        else if (a.startsWith("xz:")) { const [x, z] = a.slice(3).split(",").map(Number); tg = { x, z }; }
        else if (a === "shark") tg = s2.shark;
        else if (a === "monkey") tg = [...((s2.onsen && s2.onsen.monkeys) || [])].sort((u, v) => Math.hypot(u.x - c.x, u.z - c.z) - Math.hypot(v.x - c.x, v.z - c.z))[0];
        else if (a === "swim") tg = s2.people.filter((p) => p.status === "swim").sort((u, v) => Math.hypot(u.x - c.x, u.z - c.z) - Math.hypot(v.x - c.x, v.z - c.z))[0];
        else if (a.startsWith("p:")) tg = s2.people.filter((p) => p.type === a.slice(2) || p.vip && a.slice(2) === "vip").sort((u, v) => Math.hypot(u.x - c.x, u.z - c.z) - Math.hypot(v.x - c.x, v.z - c.z))[0];
        if (tg) {
          const want = Math.atan2(tg.x - c.x, tg.z - c.z), cur = w.coachCam.yaw;
          const d = Math.atan2(Math.sin(want - cur), Math.cos(want - cur));
          w.coachCam.yaw = cur + Math.max(-0.12, Math.min(0.12, d));
        }
        if (window.__pitch !== undefined) w.coachCam.pitch = window.__pitch;
      }
      const keep = w.render;
      if (!render) w.render = () => {};
      try {
        // (every callback held: the game's frame loop, and the page's own one-shot users of requestAnimationFrame)
        window.__vnow = t;
        window.__runTimers();
        for (const cb of window.__held.splice(0)) cb(t);
        if (render) window.__checkStandins();
        P.sim.coach.lookAngle = null;
        // The HUD's own animations (the stamps of a save, a runner caught) run on the shift's clock, not the wall's: a frame here takes from a
        // second to half a minute, and a stamp that lives 1.2 s of play would be gone before it was filmed, or flash for one frame of a clip.
        for (const a of document.getAnimations()) {
          if (a.__t0 === undefined) {
            a.__t0 = r.ticks;
            a.pause();
          }
          const ms = ((r.ticks - a.__t0) / 60) * 1000,
            end = a.effect?.getComputedTiming().endTime;
          if (Number.isFinite(end) && ms >= end) a.finish();
          else a.currentTime = ms;
        }
      } finally {
        if (!render) w.render = keep;
        r.mode = "step";
      }
      return r.ticks;
    };
    await p.evaluate(fs.readFileSync(path.join(__dirname, "cam-page.js"), "utf8"));
    log("preload:", JSON.stringify(await p.evaluate(() => window.__preload)));
    const CAMS = val("cams") ? JSON.parse(fs.readFileSync(val("cams"), "utf8")) : {};
    if (val("cam")) await p.evaluate((c) => (window.__camSpec = c), JSON.parse(fs.readFileSync(val("cam"), "utf8")));
    const dtMs = 1000 / FPS;
    const ticksPerFrame = 60 / FPS;
    await p.waitForFunction(() => window.__held.length > 0, null, { timeout: 30000, polling: 500 });
    let clock = await p.evaluate(() => performance.now());
    let window_cdp = null;
    const times = [];
    const stats = { frame: [], shot: [] };
    const files = [];
    // one stretch of frames: warm-up (drawn off), then the frames, each a screenshot
    const shoot = async (from, to, fileOf, n) => {
      const startTick = Math.round(from * 60);
      const warmFrames = Math.round(WARM * FPS);
      const firstWarmTick = Math.max(0, startTick - Math.round(WARM * 60));
      const cur = await p.evaluate(() => window.__rig.ticks);
      await startClock();
      if (firstWarmTick > cur) {
        const tF = Date.now();
        clock = Math.max(clock, await ffTo(firstWarmTick));
        log(`fast-forward to tick ${firstWarmTick}: ${((Date.now() - tF) / 1000).toFixed(1)} s`);
      }
      for (let k = -warmFrames; k < 0; k++) {
        clock += dtMs;
        const tick = Math.max(Math.round(startTick + k * ticksPerFrame), await p.evaluate(() => window.__rig.ticks));
        await p.evaluate(frameJs, [tick, clock, false]);
      }
      for (let k = 0; k < n; k++) {
        clock += dtMs;
        const tick = Math.round(startTick + k * ticksPerFrame);
        const t0 = Date.now();
        const te = Date.now();
        await p.evaluate(frameJs, [tick, clock, true]);
        stats.frame.push((Date.now() - te) / 1000);
        // (CSS transitions of the page run on the real clock: a still waits a moment for them to settle)
        if (single) await p.waitForTimeout(Number(val("settle", 600)));
        const file = fileOf(k);
        if (process.env.FILM_CDP) { const r = await (window_cdp ||= await p.context().newCDPSession(p)).send("Page.captureScreenshot", { format: /\.jpe?g$/.test(file) ? "jpeg" : "png", quality: 95, optimizeForSpeed: true, captureBeyondViewport: false }); fs.writeFileSync(file, Buffer.from(r.data, "base64")); }
        else if (/\.jpe?g$/.test(file)) await p.screenshot({ path: file, type: "jpeg", quality: Number(val("jpg", 92)), timeout: 300000 });
        else await p.screenshot({ path: file, type: "png", timeout: 300000 });
        times.push((Date.now() - t0) / 1000);
        stats.shot.push((Date.now() - t0) / 1000 - stats.frame[stats.frame.length - 1]);
        files.push(file);
      }
    };
    if (flag("trace")) await p.evaluate(() => { const w = window.__pool.world, r = w.renderer, o = r.render.bind(r); window.__rl = []; r.render = (s, c) => { window.__rl.push((s.name || s.type) + " kids=" + s.children.length + " " + new Error().stack.split("\n").slice(2, 4).join("|").replace(/https?:\/\/[^/]+\//g, "")); return o(s, c); }; });
    const startTick = Math.round(T0 * 60);
    const endTick = Math.round(T1 * 60);
    let nFrames;
    if (single) {
      nFrames = ATS.length;
      for (const T of [...ATS].sort((a, b) => a - b)) {
        const ext = path.extname(out);
        const file = ATS.length > 1 ? out.slice(0, -ext.length) + "-" + T + ext : out;
        await shoot(T, T, () => file, 1);
      }
    } else {
      // (film-multi: --ranges "name:from-to,name:from-to" ascending in the shift; a range whose folder is complete is skipped)
      const ranges = String(val("ranges", "")).split(",").filter(Boolean).map((r) => { const [name, ft] = r.split(":"); const [f, t] = ft.split("-").map(Number); return { name, f, t }; });
      nFrames = 0;
      let STAND = 0;
      if (val("stills")) {
        // --stills file.json: [{name, t, cam}] (record seconds, ascending t): one still each, with that camera, at the size of --size
        fs.mkdirSync(out, { recursive: true });
        for (const it of JSON.parse(fs.readFileSync(val("stills"), "utf8")).sort((x, y) => x.t - y.t)) {
          await p.evaluate((c) => (window.__camSpec = c), it.cam || null);
          await shoot(it.t, it.t, () => path.join(out, it.name + ".jpg"), 1);
        }
      }
      const EXT = flag("png") ? ".png" : ".jpg";
      for (const r of ranges) {
        const n = Math.round((r.t - r.f) * FPS);
        const dir = path.join(out, r.name);
        if (val('cams')) await p.evaluate((c) => (window.__camSpec = c), CAMS[r.name] || null);
        fs.mkdirSync(dir, { recursive: true });
        if (fs.readdirSync(dir).filter((x) => x.endsWith(EXT)).length >= n) { log("skip", r.name); continue; }
        await shoot(r.f, r.t, (k) => path.join(dir, "f" + String(k).padStart(4, "0") + EXT), n);
        nFrames += n;
        { const sd = await p.evaluate(() => { const r = window.__standins || { n: 0, first: [] }; window.__standins = { n: 0, first: [] }; return r; });
          if (sd.n) { STAND += sd.n; console.error("STANDINS in " + r.name + ": " + sd.n + " frames, e.g. " + sd.first.join("; ")); fs.writeFileSync(path.join(dir, "standins.json"), JSON.stringify(sd)); } }
        const s0 = Math.round(r.f * 60), s1 = Math.round(r.t * 60);
        globalThis.__STAND = STAND;
        fs.writeFileSync(path.join(dir, "events.json"), JSON.stringify(run.events.filter(([tk]) => tk > s0 && tk <= s1).map(([tk, e]) => ({ t: +((tk - s0) / 60).toFixed(3), tick: tk, ...e }))));
      }
    }
    const drift = await p.evaluate(() => window.__rig.drift);
    if (flag("trace")) console.log("renders:", JSON.stringify(await p.evaluate(() => window.__rl.slice(-6)), null, 1));
    if (flag("debug")) console.log("manual render:", await p.evaluate(() => { const w = window.__pool.world; w.render(); return JSON.stringify({ calls: w.renderer.info.render.calls, tris: w.renderer.info.render.triangles, proto: Object.getPrototypeOf(w).render === w.render, keys: Object.keys(w.renderer.info.render) }); }));
    if (flag("debug")) console.log(await p.evaluate(() => JSON.stringify({ body: document.body.className, venue: window.__pool.world.venue?.id ?? window.__pool.world.venue, simvenue: window.__pool.sim.venue.id, calls: window.__pool.world.renderer.info.render.calls, kids: window.__pool.world.scene.children.length, mode: window.__pool.mode, cam: window.__pool.world.camera.position.toArray(), renderIsOwn: Object.prototype.hasOwnProperty.call(window.__pool.world, "render"), view: window.__pool.world.viewMode, log: String(window.__pool.crashlog.report?.()).slice(-1800) })));
    if (flag("dump") || val("dump")) console.log("SNAP", await p.evaluate(() => window.__rig.snap));
    const st = await p.evaluate(() => ({ mode: window.__pool.mode, time: window.__pool.sim.time, score: window.__pool.sim.score }));
    const avg = (a) => (a.reduce((x, y) => x + y, 0) / Math.max(1, a.length)).toFixed(2);
    console.log(`timing: frame() ${avg(stats.frame)} s, screenshot ${avg(stats.shot)} s (settle ${single ? val("settle", 600) : 0} ms included in the shot)`);
    const mean = times.reduce((a, c) => a + c, 0) / times.length;
    console.log(
      `${single ? out : out + "/ (" + nFrames + " frames @" + FPS + "fps)"}: ${mean.toFixed(2)} s per ${W}x${H} frame (frame + screenshot), page mode ${st.mode}, shift clock ${st.time.toFixed(1)} s, ${drift ? "DRIFT at tick " + drift.tick : "no drift"}${errs.length ? ", page errors: " + errs.slice(0, 2).join(" | ") : ""}`,
    );
    if (drift) process.exitCode = 3;
    if (globalThis.__STAND) process.exitCode = 4;
    const si = await p.evaluate(() => window.__standins);
    if (si.n) {
      console.error("STANDINS: " + si.n + " frames, e.g. " + si.first.join("; ") + ": do not use these frames");
      process.exitCode = 4;
    }
  } finally {
    await closeAll();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
