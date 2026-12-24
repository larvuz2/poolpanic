// Turns one run's raw report (run.mjs) into its summary: the shift's usual frame, every arrival and what its next ten seconds cost, what was
// compiled, sent or built after the shift's first drawn frame and where in the game's code it started, the rhythm of the simulation's ticks,
// the evenness of the motion on screen, memory, the page's layout and style work, and the CPU profile's game functions for the worst frames.
// Pure functions of the report: `node tools/perf/analyze.mjs out/x.json` prints a summary again.
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";

export const median = (a) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
export const pct = (a, p) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
};
const sum = (a) => a.reduce((x, y) => x + y, 0);
const r2 = (x) => Math.round(x * 100) / 100;
const r1 = (x) => Math.round(x * 10) / 10;

// The first line of a stack that is the game's own code (not the browser, not three.js and its loaders, not the probe): "fn file:line".
const LIB =
  /\/assets\/(three\.module|GLTFLoader|SkeletonUtils|BufferGeometryUtils|RoundedBoxGeometry)|probe\.js|__puppeteer|playwright|<anonymous>$/;
export function gameFrame(stack) {
  for (const line of String(stack || "").split("\n")) {
    const m = /^(?:async )?(.*?)\s*\(?((?:https?:\/\/[^\s)]+|\/[^\s)]+)):(\d+):(\d+)\)?$/.exec(line.trim());
    if (!m) continue;
    const file = m[2].replace(/^https?:\/\/[^/]+/, "");
    if (LIB.test(file) || !/\.m?js$/.test(file)) continue;
    return {
      fn: m[1] || "(anonymous)",
      file: file.replace(/^\//, ""),
      line: +m[3],
      text: `${m[1] || "(anonymous)"} ${file.replace(/^\//, "")}:${m[3]}`,
    };
  }
  return null;
}
// The whole path inside the game's code, outermost last, for a report that must show the way in ("a ← b ← c")
export function gamePath(stack, n = 4) {
  const out = [];
  for (const line of String(stack || "").split("\n")) {
    const m = /^(?:async )?(.*?)\s*\(?((?:https?:\/\/[^\s)]+|\/[^\s)]+)):(\d+):(\d+)\)?$/.exec(line.trim());
    if (!m) continue;
    const file = m[2].replace(/^https?:\/\/[^/]+/, "").replace(/^\//, "");
    if (LIB.test("/" + file) || !/\.m?js$/.test(file)) continue;
    out.push(`${m[1] || "(anon)"} ${file}:${m[3]}`);
    if (out.length >= n) break;
  }
  return out.join(" ← ");
}

// ---- rows: one per frame, the counters as differences between this frame's start and the next one's
export function rowsOf(res) {
  const d = res.dump,
    K = d.keys,
    cdp = res.cdp || [];
  const rows = [];
  for (let i = 0; i < d.frames.length - 1; i++) {
    const f = d.frames[i],
      g = d.frames[i + 1];
    const r = {
      i: f.i,
      t: f.t,
      phase: f.phase,
      script: f.script,
      drew: f.drew || 0,
      ticks: f.ticks,
      tk: f.tk,
      heap: f.heap,
      w0: f.w0,
      w1: f.w1,
      motion: f.motion,
      sig: f.sig,
      stages: f.stages || {},
      c: {},
    };
    for (let k = 0; k < K.length; k++) r.c[K[k]] = g.snap[k] - f.snap[k];
    if (cdp[i] && cdp[i + 1]) {
      const a = cdp[i],
        b = cdp[i + 1];
      r.layouts = b.LayoutCount - a.LayoutCount;
      r.styles = b.RecalcStyleCount - a.RecalcStyleCount;
      r.layoutMs = (b.LayoutDuration - a.LayoutDuration) * 1000;
      r.styleMs = (b.RecalcStyleDuration - a.RecalcStyleDuration) * 1000;
      r.taskMs = (b.TaskDuration - a.TaskDuration) * 1000;
      r.scriptMsCdp = (b.ScriptDuration - a.ScriptDuration) * 1000;
      r.nodes = b.Nodes;
    }
    rows.push(r);
  }
  return rows;
}

// What came to the shift in this frame, from the signature the page gives (guests, visitors, incidents, monkeys, VIPs…).
export function arrivalsOf(rows) {
  const out = [];
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1].sig,
      b = rows[i].sig;
    if (!a || !b || rows[i].phase === "boot") continue;
    const add = (kind) => out.push({ row: i, kind, frame: rows[i].i, tk: rows[i].tk });
    if (b[0] > a[0]) add(b[4] > a[4] ? "vip" : b[9] > a[9] ? "golden guest" : "guest");
    if (b[1] > a[1]) add("visitor");
    if (b[2] !== a[2])
      for (const k of b[2].split("+").filter(Boolean)) if (!a[2].split("+").includes(k)) add("incident:" + k);
    if (b[3] > a[3]) add("monkey");
    if (b[5] > a[5]) add("rescue");
    if (b[6] > a[6]) add("cleanup");
    if (b[7] !== a[7] && b[7]) add("big:" + b[7]);
    if (b[10] > a[10]) add("last call");
    if ((b[11] || 0) > (a[11] || 0)) add("tummy ache");
  }
  return out;
}

// ---- the CPU profile: samples between two times, attributed to the game's own functions
export function loadProfile(file) {
  if (!file || !existsSync(file)) return null;
  const prof = JSON.parse(readFileSync(file, "utf8"));
  const nodes = new Map(prof.nodes.map((n) => [n.id, n]));
  const parent = new Map();
  for (const n of prof.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const times = new Float64Array(prof.samples.length);
  let t = prof.startTime;
  for (let i = 0; i < prof.samples.length; i++) {
    t += prof.timeDeltas[i];
    times[i] = t / 1000;
  }
  const own = new Map();
  const isGame = (cf) =>
    cf.url && /^https?:\/\/127\.0\.0\.1/.test(cf.url) && !LIB.test(cf.url) && !/probe\.js/.test(cf.url);
  const label = (cf) =>
    `${cf.functionName || "(anonymous)"} ${cf.url.replace(/^https?:\/\/[^/]+\//, "")}:${cf.lineNumber + 1}`;
  const ownerOf = (id) => {
    if (own.has(id)) return own.get(id);
    let cur = id,
      found = null;
    while (cur !== undefined) {
      const cf = nodes.get(cur).callFrame;
      if (isGame(cf)) {
        found = label(cf);
        break;
      }
      cur = parent.get(cur);
    }
    const leaf = nodes.get(id).callFrame;
    const r = found || `(${leaf.functionName || leaf.url?.split("/").pop() || "native"})`;
    own.set(id, r);
    return r;
  };
  const leafLabel = (id) => {
    const cf = nodes.get(id).callFrame;
    return `${cf.functionName || "(anonymous)"} ${(cf.url || "").split("/").pop()}:${cf.lineNumber + 1}`;
  };
  return { prof, nodes, parent, times, ownerOf, leafLabel, isGame, label };
}
// the profile's time (ms, page clock) of every sample = monotonic ms - clock offset
export function windowProfile(P, clock, w0, w1, top = 8) {
  if (!P) return null;
  const lo = w0 + clock.offset,
    hi = w1 + clock.offset;
  const owners = new Map(),
    leaves = new Map(),
    incl = new Map();
  let total = 0;
  // binary search for the first sample at or after lo
  let a = 0,
    b = P.times.length;
  while (a < b) {
    const m = (a + b) >> 1;
    if (P.times[m] < lo) a = m + 1;
    else b = m;
  }
  for (let i = a; i < P.times.length && P.times[i] <= hi; i++) {
    const dt = (P.prof.timeDeltas[i + 1] ?? P.prof.timeDeltas[i]) / 1000;
    const id = P.prof.samples[i];
    total += dt;
    const o = P.ownerOf(id);
    owners.set(o, (owners.get(o) || 0) + dt);
    const l = P.leafLabel(id);
    leaves.set(l, (leaves.get(l) || 0) + dt);
    const seen = new Set();
    for (let cur = id; cur !== undefined; cur = P.parent.get(cur)) {
      const cf = P.nodes.get(cur).callFrame;
      if (!P.isGame(cf)) continue;
      const lab = P.label(cf);
      if (!seen.has(lab)) {
        seen.add(lab);
        incl.set(lab, (incl.get(lab) || 0) + dt);
      }
    }
  }
  const t = (m) =>
    [...m.entries()]
      .sort((x, y) => y[1] - x[1])
      .slice(0, top)
      .map(([fn, ms]) => ({ fn, ms: r2(ms) }));
  return { totalMs: r2(total), owners: t(owners), leaves: t(leaves), inclusive: t(incl) };
}

// ---- the summary
export function summarize(res, outPrefix) {
  const rows = rowsOf(res);
  const meta = res.meta;
  const hz = meta.hz,
    dtMs = 1000 / hz;
  const play = rows.filter((r) => r.phase === "play");
  const drawn = play.filter((r) => r.drew > 0);
  const med = median(drawn.map((r) => r.script));
  const sc = drawn.map((r) => r.script);
  const S = {
    meta: { ...meta, outPrefix: outPrefix ? outPrefix.split("/").pop() : "" },
    frames: {
      all: rows.length,
      boot: rows.filter((r) => r.phase === "boot").length,
      pre: rows.filter((r) => r.phase === "pre").length,
      play: play.length,
      drawn: drawn.length,
      notDrawn: play.length - drawn.length,
    },
    script: {
      median: r2(med),
      p95: r2(pct(sc, 95)),
      p99: r2(pct(sc, 99)),
      max: r2(Math.max(0, ...sc)),
      mean: r2(sum(sc) / Math.max(1, sc.length)),
    },
    gl: res.gl,
    drift: res.drift || null,
    errors: [...(res.errors || []), ...(res.dump.errors || [])].slice(0, 8),
    window: res.window,
  };
  // the warm-up (boot): what the shift's first frames cost, once
  const boot = rows.filter((r) => r.phase === "boot");
  S.boot = {
    frames: boot.length,
    scriptMs: r1(sum(boot.map((r) => r.script))),
    worstMs: r1(Math.max(0, ...boot.map((r) => r.script))),
    progLinks: sum(boot.map((r) => r.c.progLinks || 0)),
    combos: sum(boot.map((r) => r.c.combos || 0)),
    texPix: sum(boot.map((r) => r.c.texPix || 0)),
    bufBytes: sum(boot.map((r) => r.c.bufBytes || 0)),
  };
  // after the first drawn frame: everything the targets forbid
  const after = rows.filter((r) => r.phase !== "boot");
  const late = (kind) => res.dump.events.filter((e) => e.kind === kind && e.phase !== "boot");
  const tkToS = (tk) => r1(tk / 60);
  const rowOfFrame = new Map(rows.map((r) => [r.i, r]));
  const evOut = (e) => {
    const row = rowOfFrame.get(e.frame);
    return {
      ...e,
      stack: undefined,
      at: row ? tkToS(row.tk) : null,
      game: gameFrame(e.stack)?.text || null,
      path: gamePath(e.stack, 4),
      script: row ? r1(row.script) : null,
    };
  };
  S.late = {
    programs: late("program").map(evOut),
    combos: late("combo").map(evOut),
    textures: late("texture")
      .filter((e) => e.w * e.h > 128 * 128)
      .map(evOut),
    buffers: late("buffer").map(evOut),
    syncs: late("sync").map(evOut),
    storage: late("storage").map(evOut),
    fetches: late("fetch").map((e) => ({ ...e, stack: undefined })),
    decodes: late("decode").map((e) => ({ ...e, stack: undefined })),
    sounds: late("sound-decode").map((e) => ({ ...e, stack: undefined })),
    mipmaps: late("mipmap").map(evOut),
  };
  // geometry per frame over 64 KB
  S.late.bigBufferFrames = after
    .filter((r) => r.c.bufBytes > 65536)
    .map((r) => ({ frame: r.i, at: tkToS(r.tk), kb: Math.round(r.c.bufBytes / 1024) }));
  S.late.programCount = sum(after.map((r) => r.c.progLinks || 0));
  S.late.comboCount = sum(after.map((r) => r.c.combos || 0));
  // a second warm-up: a frame that draws many times what the usual frame draws, after the first
  const drawsMed = median(drawn.map((r) => r.c.draws));
  S.warmAgain = after
    .filter((r) => r.c.draws > 1.8 * Math.max(1, drawsMed) && r.drew > 0)
    .map((r) => ({ frame: r.i, at: tkToS(r.tk), draws: r.c.draws, median: drawsMed, script: r1(r.script) }));
  // rhythm of the simulation's ticks (a frame that is not drawn counts: the picture did not change)
  const hist = {};
  for (const r of play) hist[r.ticks] = (hist[r.ticks] || 0) + 1;
  const expect = 60 / hz; // ticks per frame on average
  S.rhythm = {
    hz,
    expect: r2(expect),
    hist,
    zero: hist[0] || 0,
    two: (hist[2] || 0) + (hist[3] || 0) + (hist[4] || 0),
    skippedByCap: play.length - drawn.length,
  };
  // slow motion: runs of frames with fewer ticks than the screen rate allows
  const slow = [];
  let run = null;
  for (const r of play) {
    const low = r.ticks < Math.floor(expect); // fewer than a tick for every frame at 60 Hz
    if (low && hz <= 60) {
      if (!run) run = { from: r.i, tk: r.tk, frames: 0, ticks: 0 };
      run.frames++;
      run.ticks += r.ticks;
    } else if (run) {
      slow.push(run);
      run = null;
    }
  }
  if (run) slow.push(run);
  S.slowRuns = slow
    .filter((x) => x.frames >= 6)
    .map((x) => ({ ...x, at: tkToS(x.tk), picturePerSecond: r1((x.ticks / x.frames) * hz) }));
  // motion on screen: how far the drawn coach and a walking guest move from one drawn frame to the next, against what they should
  S.motion = {};
  for (const who of ["coach", "guest"]) {
    const d = [];
    let prev = null;
    for (const r of play) {
      const m = r.motion;
      const pos = m ? (who === "coach" ? m.coach : m.guest && m.guest[1]) : null;
      const id = who === "guest" && m?.guest ? m.guest[0] : 0;
      if (r.drew && pos) {
        if (prev && prev.id === id)
          d.push({
            f: r.i,
            d: Math.hypot(pos[0] - prev.pos[0], pos[1] - prev.pos[1]),
            ticks: r.tk - prev.tk,
          });
        prev = { pos, id, tk: r.tk };
      }
    }
    const moving = d.filter((x) => x.d > 0.15);
    const per = moving.map((x) => (x.ticks ? x.d / x.ticks : x.d));
    const m = median(per);
    // px per tick should be steady; a frame whose picture moved over 1.6 times (or under 0.4 times) the usual per tick, or that drew with no tick, breaks it
    S.motion[who] = {
      frames: d.length,
      moving: moving.length,
      medianPxPerTick: r2(m),
      stalls: d.filter((x) => x.d < 0.05 && moving.length > 10 && x.ticks === 0).length,
      jumps: moving.filter((x, i) => per[i] > 1.6 * m || per[i] < 0.4 * m).length,
      doubledSteps: d.filter((x) => x.ticks >= 2).length,
    };
  }
  // the page: layouts and style
  S.page = {
    forcedReads: sum(after.map((r) => r.c.forcedN || 0)),
    reads: sum(after.map((r) => r.c.readN || 0)),
    forcedSites: (res.dump.forced || [])
      .map((f) => ({
        what: f.what,
        count: f.count,
        ms: r2(f.ms),
        game: gameFrame(f.stack)?.text || null,
        path: gamePath(f.stack, 4),
        first: f.first,
        phase: f.phase,
      }))
      .sort((a, b) => b.ms - a.ms)
      .slice(0, 12),
    rootStyleWrites: sum(after.map((r) => r.c.rootStyle || 0)),
    rootClassChanges: sum(after.map((r) => r.c.rootClass || 0)),
    rootSites: (res.dump.root || [])
      .map((f) => ({ what: f.what, count: f.count, game: gamePath(f.stack, 3) }))
      .slice(0, 6),
    layoutsPerFrame: r2(sum(play.map((r) => r.layouts || 0)) / Math.max(1, play.length)),
    stylesPerFrame: r2(sum(play.map((r) => r.styles || 0)) / Math.max(1, play.length)),
    styleMsPerFrame: r2(sum(play.map((r) => r.styleMs || 0)) / Math.max(1, play.length)),
    layoutMsPerFrame: r2(sum(play.map((r) => r.layoutMs || 0)) / Math.max(1, play.length)),
    framesWithLayout: play.filter((r) => (r.layouts || 0) > 0).length,
    worstStyleMs: r2(Math.max(0, ...play.map((r) => r.styleMs || 0))),
    mutationsPerFrame: r2(
      sum(play.map((r) => (r.c.mutAttr || 0) + (r.c.mutChild || 0) + (r.c.mutText || 0))) /
        Math.max(1, play.length),
    ),
    storageWrites: sum(after.map((r) => r.c.lsN || 0)),
    storageBytes: sum(after.map((r) => r.c.lsBytes || 0)),
    fetches: sum(after.map((r) => (r.c.fetchN || 0) + (r.c.xhrN || 0))),
    imageDecodes: sum(after.map((r) => r.c.decodeN || 0)),
    soundDecodes: sum(after.map((r) => r.c.audioDec || 0)),
    longTasks: res.dump.longTasks.filter((t) => t.start > 0).length,
  };
  // what each frame sends, usually
  S.perFrame = {
    draws: median(drawn.map((r) => r.c.draws)),
    tris: Math.round(median(drawn.map((r) => r.c.tris))),
    glMs: r2(median(drawn.map((r) => r.c.glMs))),
    syncPerFrame: r2(sum(drawn.map((r) => r.c.syncN)) / Math.max(1, drawn.length)),
    texKB: r1(sum(drawn.map((r) => r.c.texBytes)) / 1024 / Math.max(1, drawn.length)),
    bufKB: r1(sum(drawn.map((r) => r.c.bufBytes)) / 1024 / Math.max(1, drawn.length)),
    syncBy: res.dump.counts,
  };
  // memory: what the heap did while playing (the sampling heap profile, when taken, says exactly)
  const heapRows = play.filter((r) => r.heap);
  let up = 0,
    drops = 0,
    dropBytes = 0;
  for (let i = 1; i < heapRows.length; i++) {
    const dlt = heapRows[i].heap - heapRows[i - 1].heap;
    if (dlt >= 0) up += dlt;
    else {
      drops++;
      dropBytes += -dlt;
    }
  }
  const spanS = heapRows.length ? (heapRows[heapRows.length - 1].t - heapRows[0].t) / 1000 : 0;
  S.heapAlloc = res.heapAlloc || null;
  S.memory = {
    startMB: r1((heapRows[0]?.heap || 0) / 1048576),
    endMB: r1((heapRows[heapRows.length - 1]?.heap || 0) / 1048576),
    upMBperS: r2(up / 1048576 / Math.max(1, spanS)),
    collections: drops,
    collectedMB: r1(dropBytes / 1048576),
    spanS: r1(spanS),
    note: "up = the heap's rise between frames, a lower bound of what was made (a collection hides some); the sampling heap profile (--heap) counts it all",
  };
  // profiles
  const profFile = res.profileFile && outPrefix ? join(dirname(outPrefix), res.profileFile) : null;
  const P = loadProfile(profFile);
  const prof = (row, pad = 0) =>
    P && res.clock ? windowProfile(P, res.clock, row.w0 - pad, row.w1 + pad) : null;
  S.profiled = !!P;
  // slow frames: more than 1.3 times the usual and 4 ms more (the target), where the stage that grew says why
  const stageMed = {};
  for (const r of drawn) for (const k in r.stages) (stageMed[k] ||= []).push(r.stages[k]);
  for (const k in stageMed) stageMed[k] = median(stageMed[k]);
  const stageWhy = (r) => {
    let best = null;
    for (const k in r.stages) {
      const ex = r.stages[k] - (stageMed[k] || 0);
      if (!best || ex > best.ex) best = { stage: k, ex: r1(ex), ms: r.stages[k] };
    }
    return best;
  };
  const slowFrames = play
    .filter((r) => r.script > Math.max(1.3 * med, med + 4))
    .map((r) => ({
      row: r,
      i: r.i,
      at: tkToS(r.tk),
      script: r1(r.script),
      ratio: r1(r.script / Math.max(0.01, med)),
      why: stageWhy(r),
      drew: r.drew,
      progLinks: r.c.progLinks,
      combos: r.c.combos,
      texPix: r.c.texPix,
      bufKB: Math.round(r.c.bufBytes / 1024),
      forced: r.c.forcedN,
    }));
  S.slowFrames = {
    count: slowFrames.length,
    perMinute: r1(slowFrames.length / Math.max(0.1, (play.length * dtMs) / 60000)),
    worst: slowFrames
      .sort((a, b) => b.script - a.script)
      .slice(0, 14)
      .map((x) => ({ ...x, row: undefined, profile: prof(x.row) })),
  };
  // arrivals and their ten seconds
  const arrivals = arrivalsOf(rows);
  for (const f of meta.forcedList?.length
    ? meta.forcedList
    : meta.forced
      ? [{ ...meta.forced, kind: (meta.force || "").split("@")[0] }]
      : []) {
    if (!f.ok) continue;
    const ix = rows.findIndex((r) => r.tk >= f.tick + 1 && r.phase !== "boot");
    if (ix >= 0)
      arrivals.unshift({
        row: ix,
        kind: "FORCED " + f.kind,
        frame: rows[ix].i,
        tk: rows[ix].tk,
        forced: true,
      });
  }
  S.arrivals = [];
  const firstAfterBoot = rows.findIndex((r) => r.phase !== "boot");
  for (const a of arrivals) {
    const r = rows[a.row];
    if (
      r.phase === "boot" ||
      (r.phase === "pre" && a.row - firstAfterBoot < 30) ||
      a.row - firstAfterBoot < 30
    )
      continue;
    const win = [];
    for (let j = a.row; j < rows.length && rows[j].t - r.t <= 10000; j++) win.push(rows[j]);
    const worst = win.reduce((m, x) => (x.script > m.script ? x : m), win[0]);
    // the arrival frame itself, and the slowest of the frames next to it (arrival and the one after: a thing arrives in `sync`, its first drawing is next)
    const near = rows.slice(a.row, a.row + 3).reduce((m, x) => (x.script > m.script ? x : m), r);
    const w = (k) => sum(win.map((x) => x.c[k] || 0));
    S.arrivals.push({
      kind: a.kind,
      forced: !!a.forced,
      at: tkToS(a.tk),
      frame: a.frame,
      script: r1(r.script),
      near: r1(near.script),
      ratio: r1(near.script / Math.max(0.01, med)),
      extraMs: r1(near.script - med),
      worst10: r1(worst.script),
      worst10Ratio: r1(worst.script / Math.max(0.01, med)),
      worstAt: tkToS(worst.tk),
      worstWhy: stageWhy(worst),
      progLinks: w("progLinks"),
      combos: w("combos"),
      texBig: w("texBig"),
      texKPix: Math.round(w("texPix") / 1000),
      bufKB: Math.round(w("bufBytes") / 1024),
      forced10: w("forcedN"),
      ticks: win
        .map((x) => x.ticks)
        .slice(0, 40)
        .join(""),
      sent: {
        programs: sum(rows.slice(a.row, a.row + 3).map((x) => x.c.progLinks || 0)),
        combos: sum(rows.slice(a.row, a.row + 3).map((x) => x.c.combos || 0)),
        picturesKB: Math.round(sum(rows.slice(a.row, a.row + 3).map((x) => x.c.texBytes || 0)) / 1024),
        bigPictures: sum(rows.slice(a.row, a.row + 3).map((x) => x.c.texBig || 0)),
        geometryKB: Math.round(sum(rows.slice(a.row, a.row + 3).map((x) => x.c.bufBytes || 0)) / 1024),
      },
      stagesAtArrival: near.stages,
      profile: a.forced || near.script > Math.max(1.3 * med, med + 4) ? prof(near) : null,
    });
  }
  S.stageMedians = Object.fromEntries(Object.entries(stageMed).map(([k, v]) => [k, r2(v)]));
  // (the profile over the frames' own script time only: the waits between frames, where the rig and the browser work, are left out)
  if (P && res.clock && play.length) {
    const own = new Map(),
      leaf = new Map();
    let tot = 0;
    for (const r of play) {
      const w = windowProfile(P, res.clock, r.w0, r.w1, 1e6);
      tot += w.totalMs;
      for (const o of w.owners) own.set(o.fn, (own.get(o.fn) || 0) + o.ms);
      for (const o of w.leaves) leaf.set(o.fn, (leaf.get(o.fn) || 0) + o.ms);
    }
    const t = (m) =>
      [...m.entries()]
        .sort((x, y) => y[1] - x[1])
        .slice(0, 16)
        .map(([fn, ms]) => ({ fn, ms: r2(ms) }));
    S.profileTop = { totalMs: r2(tot), owners: t(own), leaves: t(leaf) };
  } else S.profileTop = null;
  S.series = {
    script: rows.map((r) => r1(r.script)),
    ticks: rows.map((r) => r.ticks).join(""),
    phase: rows.map((r) => r.phase[0]).join(""),
  };
  S.causes = causesOf(S, res);
  return S;
}

// The causes this run shows, each with a kind, a key (what it is), where in the game's code it starts, and how often it came.
export function causesOf(S, res) {
  const out = [];
  const add = (type, key, where, count, detail = {}) =>
    out.push({ type, key, where: where || "(not in the game's code)", count, ...detail });
  const group = (list, keyOf, whereOf, type, detail) => {
    const m = new Map();
    for (const e of list) {
      const k = keyOf(e);
      (m.get(k) || m.set(k, { list: [] }).get(k)).list.push(e);
    }
    for (const [k, v] of m) add(type, k, whereOf(v.list[0]), v.list.length, detail ? detail(v.list) : {});
  };
  group(
    S.late.programs,
    (e) => e.name || "#" + e.id,
    (e) => e.path || e.game,
    "shader linked after the first frame",
    (l) => ({ example: `at ${l[0].at}s` }),
  );
  group(
    S.late.combos,
    (e) =>
      `${e.program} · blend ${e.blend} · depth ${e.depth} · cull ${e.cull} · mask ${e.mask} · ${e.target.split(";")[0]}`,
    (e) => e.path || e.game,
    "first-time pipeline combination",
    (l) => ({ example: `at ${l[0].at}s` }),
  );
  group(
    S.late.textures,
    (e) => `${e.w}x${e.h} ${e.call}`,
    (e) => e.path || e.game,
    "picture over 128 x 128 sent",
    (l) => ({ ms: r2(sum(l.map((e) => e.ms))), example: `at ${l[0].at}s` }),
  );
  group(
    S.late.buffers,
    (e) => `${e.call} ≥16 KB`,
    (e) => e.path || e.game,
    "geometry sent",
    (l) => ({ kb: Math.round(sum(l.map((e) => e.bytes)) / 1024) }),
  );
  if (S.late.bigBufferFrames.length)
    add("more than 64 KB of geometry in one frame", "frames", null, S.late.bigBufferFrames.length, {
      worstKB: Math.max(...S.late.bigBufferFrames.map((f) => f.kb)),
    });
  for (const f of S.page.forcedSites)
    if (f.phase !== "boot") add("forced layout", f.what, f.path || f.game, f.count, { ms: f.ms });
  for (const f of S.page.rootSites) add("style written on the page's root", f.what, f.game, f.count);
  if (S.late.storage.length)
    group(
      S.late.storage,
      (e) => e.key,
      (e) => e.path || e.game,
      "storage write over 2 KB or 0.5 ms",
      (l) => ({ kb: Math.round(sum(l.map((e) => e.bytes)) / 1024) }),
    );
  if (S.warmAgain.length)
    add("second warm-up (a frame drawing far more than usual)", "frames", null, S.warmAgain.length, {
      example: `at ${S.warmAgain[0].at}s`,
    });
  if (S.late.syncs.length)
    group(
      S.late.syncs,
      (e) => e.call,
      (e) => e.path || e.game,
      "driver question (sync) that took over 0.5 ms or a readPixels/finish",
      (l) => ({ ms: r2(sum(l.map((e) => e.ms))) }),
    );
  for (const f of S.slowFrames.worst) {
    if (f.profile?.owners?.[0])
      add(
        "slow frame (script over 1.3 × the usual and 4 ms more)",
        f.profile.owners[0].fn,
        f.profile.owners[0].fn,
        1,
        { ms: f.script, at: f.at, why: f.why ? `${f.why.stage} +${f.why.ex} ms` : "" },
      );
    else
      add(
        "slow frame (script over 1.3 × the usual and 4 ms more)",
        f.why ? "stage " + f.why.stage : "unknown stage",
        null,
        1,
        { ms: f.script, at: f.at },
      );
  }
  const r = S.rhythm;
  if (r.zero)
    add(
      "a frame with no tick (the picture stands still)",
      `${S.meta.hz} Hz`,
      "dist/app.mjs frame (accumulator)",
      r.zero,
    );
  if (r.two)
    add("a frame with two or more ticks", `${S.meta.hz} Hz`, "dist/app.mjs frame (accumulator)", r.two);
  for (const s of S.slowRuns)
    add(
      "slow motion run (fewer ticks than frames)",
      `${s.picturePerSecond} pictures/s for ${s.frames} frames`,
      "dist/moments.mjs timeScale",
      1,
      { at: s.at },
    );
  if (S.page.rootStyleWrites > 0)
    add("custom property written on the page's root while playing", "count", null, S.page.rootStyleWrites);
  if (S.page.framesWithLayout > S.frames.play * 0.5 && S.page.layoutsPerFrame > 0.5)
    add(
      "a page layout nearly every frame",
      "layouts/frame " + S.page.layoutsPerFrame,
      null,
      S.page.framesWithLayout,
    );
  if (S.memory.upMBperS > 0.5)
    add("garbage over 0.5 MB a second (lower bound)", S.memory.upMBperS + " MB/s", null, 1);
  for (const [k, w] of [["mapped", 0]]) (void k, void w);
  return out;
}

export function printSummary(S) {
  const L = (...a) => console.log(...a);
  L(
    `\n== ${S.meta.pool || "page"} ${S.meta.force || ""} ${S.meta.levelId || ""} seed ${S.meta.seed ?? ""} @${S.meta.hz} Hz ${S.meta.probe} probe ==`,
  );
  L(
    `frames: ${S.frames.all} (boot ${S.frames.boot}, play ${S.frames.play}, drawn ${S.frames.drawn}); script median ${S.script.median} ms, p95 ${S.script.p95}, p99 ${S.script.p99}, max ${S.script.max}`,
  );
  L(
    `boot: ${S.boot.frames} frames ${S.boot.scriptMs} ms, ${S.boot.progLinks} programs, ${S.boot.combos} combos, ${S.boot.texPix} texels`,
  );
  L(
    `after boot: ${S.late.programCount} programs linked, ${S.late.comboCount} new combinations, ${S.late.textures.length} pictures >128², ${S.late.bigBufferFrames.length} frames >64 KB geometry, ${S.warmAgain.length} second warm-ups`,
  );
  L(
    `rhythm @${S.rhythm.hz}: ticks/frame histogram ${JSON.stringify(S.rhythm.hist)}; slow runs ${S.slowRuns.length}; coach steps ${JSON.stringify(S.motion.coach)}`,
  );
  L(
    `page: layouts/frame ${S.page.layoutsPerFrame}, style ${S.page.styleMsPerFrame} ms/frame, forced reads ${S.page.forcedReads}, root writes ${S.page.rootStyleWrites}, storage writes ${S.page.storageWrites}; memory up ${S.memory.upMBperS} MB/s`,
  );
  for (const a of S.arrivals.filter((x) => x.forced || x.ratio > 1.3 || x.progLinks || x.combos))
    L(
      `  arrival ${a.kind} @${a.at}s: ${a.near} ms (${a.ratio}x), worst10 ${a.worst10} (${a.worst10Ratio}x), links ${a.progLinks}, combos ${a.combos}, big pics ${a.texBig}, ${a.bufKB} KB geometry`,
    );
  for (const c of S.causes.slice(0, 12)) L(`  cause: ${c.type} · ${c.key} · ${c.where} · x${c.count}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const f = process.argv[2];
  const res = JSON.parse(readFileSync(f, "utf8"));
  printSummary(summarize(res, f.replace(/\.json$/, "")));
}

// ---- real time on a real card (run.mjs --real): frames as the player's screen shows them
// A frame's cost is what the player waits for: the gap since the last animation frame, or the callback's own script if that is longer.
export function summarizeReal(res, outPrefix) {
  const d = res.dump;
  const F = d.frames.slice(0, -1).filter((f) => f.t > 0);
  const rows = [];
  let drawn = 0;
  for (let i = 0; i < F.length; i++) {
    const f = F[i],
      prev = F[i - 1];
    if (f.drew > 0) drawn++;
    rows.push({
      i: f.i,
      t: f.t,
      gap: prev ? f.t - prev.t : 0,
      script: f.script,
      drew: f.drew,
      ticks: f.ticks,
      tk: f.tk,
      sig: f.sig,
      stages: f.stages || {},
      prog: f.prog,
      tex: f.tex,
      geo: f.geo,
      calls: f.calls,
      w0: f.w0,
      w1: f.w1,
      heap: f.heap,
      boot: drawn <= 6,
    });
  }
  const play = rows.filter((r) => !r.boot && r.gap > 0);
  const gaps = play.map((r) => r.gap);
  const medGap = median(gaps);
  const spanMin = play.length ? (play[play.length - 1].t - play[0].t) / 60000 : 0;
  const cost = (r) => Math.max(r.gap, r.script);
  const over = (ms) => play.filter((r) => cost(r) > ms).length;
  // the display's rate: the median gap of the frames drawn; the frames the game drew (not skipped by its own frame limit)
  const drawnRows = play.filter((r) => r.drew > 0);
  const drawnGaps = [];
  for (let i = 1; i < drawnRows.length; i++) drawnGaps.push(drawnRows[i].t - drawnRows[i - 1].t);
  const S = {
    kind: "real",
    meta: { ...res.meta, outPrefix: outPrefix ? outPrefix.split("/").pop() : "" },
    gpu: res.gpu,
    frames: { all: rows.length, play: play.length, drawn: drawnRows.length },
    displayHz: r1(1000 / Math.max(0.001, medGap)),
    drawnHz: r1(1000 / Math.max(0.001, median(drawnGaps))),
    medianGapMs: r2(medGap),
    medianScriptMs: r2(median(play.map((r) => r.script))),
    p95GapMs: r2(pct(gaps, 95)),
    p99GapMs: r2(pct(gaps, 99)),
    over20PerMin: r1(over(20) / Math.max(0.01, spanMin)),
    over33PerMin: r1(over(33) / Math.max(0.01, spanMin)),
    over50PerMin: r1(over(50) / Math.max(0.01, spanMin)),
    playMinutes: r2(spanMin),
    drift: res.drift || null,
    longTasks: res.dump.longTasks.length,
    loafs: res.dump.loafs.slice(0, 20),
    hitch: res.hitch || [],
    errors: [...(res.errors || []), ...(res.dump.errors || [])].slice(0, 6),
  };
  const what = (i) => {
    // what happened in the frame at row index i: arrivals (signature changes), programs, pictures, geometry, stages
    const r = rows[i],
      p = rows[i - 1];
    const out = [];
    if (r.sig && p?.sig) {
      if (r.sig[0] > p.sig[0]) out.push(r.sig[4] > p.sig[4] ? "VIP arrives" : "guest arrives");
      if (r.sig[1] > p.sig[1]) out.push("visitor arrives");
      if (r.sig[2] !== p.sig[2]) out.push("incident " + r.sig[2]);
      if (r.sig[3] > p.sig[3]) out.push("monkey arrives");
      if (r.sig[5] > p.sig[5]) out.push("rescue");
      if (r.sig[6] > p.sig[6]) out.push("cleanup");
      if (r.sig[7] !== p.sig[7] && r.sig[7]) out.push("big moment " + r.sig[7]);
      if (r.sig[10] > p.sig[10]) out.push("last call");
    }
    if (p && r.prog > p.prog) out.push(`${r.prog - p.prog} program(s) linked`);
    if (p && r.tex > p.tex) out.push(`${r.tex - p.tex} picture(s) sent`);
    if (p && r.geo > p.geo) out.push(`${r.geo - p.geo} geometries`);
    return out;
  };
  const stageTop = (r) =>
    Object.entries(r.stages)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([k, v]) => `${k} ${v}`)
      .join(", ");
  const idxOf = new Map(rows.map((r, i) => [r.i, i]));
  const worst = [...play].sort((a, b) => cost(b) - cost(a)).slice(0, 5);
  S.worstFive = worst.map((r) => {
    const i = idxOf.get(r.i);
    return {
      at: r1(r.tk / 60),
      gapMs: r1(r.gap),
      scriptMs: r1(r.script),
      stages: stageTop(r),
      what: what(i).concat(i + 1 < rows.length ? what(i + 1).map((x) => "next frame: " + x) : []),
      longTask: res.dump.longTasks.some((t) => t.start <= r.w0 + 1 && t.start + t.dur >= r.w0),
    };
  });
  // the arrivals: the incidents forced (their tick), the ones the signature shows, guests; each with the worst frame within half a second after it
  const arrivals = [];
  for (const f of res.meta.forcedList || [])
    if (f.ok) arrivals.push({ kind: "incident " + f.kind, tk: f.tick + 1 });
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i],
      p = rows[i - 1];
    if (r.boot || !r.sig || !p.sig) continue;
    if (r.sig[0] > p.sig[0])
      arrivals.push({
        kind: r.sig[4] > p.sig[4] ? "vip" : r.sig[9] > p.sig[9] ? "golden guest" : "guest",
        tk: r.tk,
      });
    if (r.sig[3] > p.sig[3]) arrivals.push({ kind: "monkey", tk: r.tk });
    if (r.sig[1] > p.sig[1]) arrivals.push({ kind: "visitor", tk: r.tk });
  }
  S.arrivals = [];
  for (const a of arrivals) {
    const ix = rows.findIndex((r) => r.tk >= a.tk);
    if (ix < 1 || rows[ix].boot) continue;
    const win = [];
    for (let j = ix; j < rows.length && rows[j].t - rows[ix].t <= 500; j++) win.push(rows[j]);
    const w = win.reduce((m, x) => (cost(x) > cost(m) ? x : m), win[0]);
    const k = idxOf.get(w.i);
    S.arrivals.push({
      kind: a.kind,
      at: r1(a.tk / 60),
      worstMs: r1(cost(w)),
      gapMs: r1(w.gap),
      scriptMs: r1(w.script),
      stages: stageTop(w),
      what: what(k),
      progs: (win[win.length - 1].prog || 0) - (rows[ix - 1].prog || 0),
      pics: (win[win.length - 1].tex || 0) - (rows[ix - 1].tex || 0),
    });
  }
  const byKind = {};
  for (const a of S.arrivals) {
    const key = /^incident|monkey|visitor/.test(a.kind) ? "incident" : "guest";
    (byKind[key] ||= []).push(a.worstMs);
  }
  S.arrivalWorst = Object.fromEntries(
    Object.entries(byKind).map(([k, v]) => [
      k,
      { n: v.length, median: r1(median(v)), worst: r1(Math.max(...v)) },
    ]),
  );
  S.series = { gap: rows.map((r) => r1(r.gap)), script: rows.map((r) => r1(r.script)) };
  return S;
}
export function printReal(S) {
  console.log(`\n== REAL ${S.meta.pool} ${S.meta.force || ""} on ${S.gpu?.renderer} ==`);
  console.log(
    `display ${S.displayHz} Hz (drawn ${S.drawnHz}), median frame ${S.medianGapMs} ms (script ${S.medianScriptMs}), p99 ${S.p99GapMs}; over 20/33/50 ms per minute: ${S.over20PerMin}/${S.over33PerMin}/${S.over50PerMin} (${S.playMinutes} min)`,
  );
  for (const w of S.worstFive)
    console.log(`  worst ${w.gapMs} ms @${w.at}s script ${w.scriptMs} [${w.stages}] ${w.what.join("; ")}`);
  console.log(
    "  arrival worst:",
    JSON.stringify(S.arrivalWorst),
    "drift",
    !!S.drift,
    "hitch lines",
    S.hitch.length,
  );
}
