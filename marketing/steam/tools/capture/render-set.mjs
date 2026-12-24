#!/usr/bin/env node
// One command makes the whole set again from recipes.json (the game's art, its name and logo are in the frames: after the game
// changes, run this and everything is retaken).
//   node render-set.mjs shots [id …]      the gameplay screenshots into marketing/steam/shots/gameplay/ (and shots/coop/ for co-op ones)
//   node render-set.mjs clips [id …]      the About clips into marketing/steam/clips/ (.mp4 .webm .gif, 1170 wide, no audio)
//   node render-set.mjs all
//   options: --draft (960x540, Medium quality, to judge a composition) --jobs 2 (films at once; also see render-slot.sh)
//            --slot <path to render-slot.sh>  --cache <dir> (runs and frames; default .cache beside this file)
// Each recipe says: pool, seed, difficulty (level), force ("karen@30": an incident called up by the DEV menu's own door, an input
// in the record), the moment (at / from-to, in record seconds) and, for a clip, its crop and speed. A recipe is the whole truth of a
// picture: nothing is placed by hand.
import { readFileSync, mkdirSync, existsSync, renameSync, readdirSync, writeFileSync, statSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
const HERE = dirname(fileURLToPath(import.meta.url));
const KIT = resolve(HERE, "../..");
const A = process.argv.slice(2);
const flag = (n) => A.includes("--" + n);
const val = (n, d) => (A.includes("--" + n) ? A[A.indexOf("--" + n) + 1] : d);
const cmd = A[0] || "all";
const ids = A.slice(1).filter((a, i) => !a.startsWith("--") && !String(A[i]).startsWith("--"));
const CACHE = resolve(val("cache", join(HERE, ".cache")));
const SLOT = val("slot", process.env.RENDER_SLOT || "");
const DRAFT = flag("draft");
const JOBS = Number(val("jobs", 2));
mkdirSync(join(CACHE, "runs"), { recursive: true });
const recipes = JSON.parse(readFileSync(join(HERE, "recipes.json"), "utf8"));
const D = recipes.defaults;
const run = (c, args, opts = {}) =>
  new Promise((res, rej) => {
    // (only the films, which draw the 3D game, wait for a render slot)
    const [bin, ...pre] = SLOT && args[0]?.endsWith("film.cjs") ? [SLOT, c] : [c];
    const p = spawn(bin, [...pre, ...args], { stdio: ["ignore", "inherit", "inherit"], env: { ...process.env, NODE_PATH: process.env.NODE_PATH || spawnSync("npm", ["root", "-g"]).stdout.toString().trim() }, ...opts });
    p.on("exit", (code) => (code === 0 || code === 3 ? res(code) : rej(new Error(c + " " + args.join(" ") + " exit " + code))));
  });
function runFile(r) {
  const key = `${r.pool}-${r.level || D.level}-${r.seed}${r.force ? "-" + r.force.replace(/[^\w@,.]/g, "") : ""}${r.man ? "-" + r.man : ""}`;
  const f = join(CACHE, "runs", key + ".json");
  return { key, f, make: async () => existsSync(f) || run("node", [join(HERE, "bot-run.mjs"), "--pool", r.pool, "--level", r.level || D.level, "--seed", String(r.seed), ...(r.force ? ["--force", r.force] : []), ...(r.man ? ["--man", r.man] : []), "--out", f]) };
}
const quality = (r) => [...(DRAFT ? ["--size", "960x540", "--quality", "medium"] : ["--size", r.size || D.size, "--quality", r.quality || D.quality]), ...(r.zoom || D.zoom ? ["--zoom", String(r.zoom || D.zoom)] : [])];
async function pool(tasks, n) {
  const q = [...tasks];
  await Promise.all(Array.from({ length: n }, async () => { while (q.length) await q.shift()(); }));
}
async function shots() {
  const list = recipes.shots.filter((s) => !ids.length || ids.includes(s.id));
  // shots of one run are filmed in one page: --at T1,T2 (the page starts once)
  const byRun = new Map();
  for (const s of list) {
    const rf = runFile(s);
    (byRun.get(rf.key) || byRun.set(rf.key, { rf, shots: [] }).get(rf.key)).shots.push(s);
  }
  await pool([...byRun.values()].map((g) => async () => {
    await g.rf.make();
    const tmp = join(CACHE, "frames", g.rf.key);
    mkdirSync(tmp, { recursive: true });
    const ats = g.shots.map((s) => s.at);
    await run("node", [join(HERE, "film.cjs"), g.rf.f, "--at", ats.join(","), "--out", join(tmp, "s.png"), "--warm", String(D.warm), "--quiet", ...quality(g.shots[0]), ...g.shots.flatMap((s) => (s.edit || []).flatMap((e) => ["--edit", e]))]);
    for (const s of g.shots) {
      const src = join(tmp, ats.length > 1 ? `s-${s.at}.png` : "s.png");
      const dest = resolve(KIT, DRAFT ? join("shots", "draft") : "shots", s.out);
      mkdirSync(dirname(dest), { recursive: true });
      if (dest.endsWith(".jpg")) spawnSync("ffmpeg", ["-loglevel", "error", "-y", "-i", src, "-q:v", "2", dest]);
      else renameSync(src, dest);
      console.log("shot", s.id, "→", dest);
    }
  }), JOBS);
}
async function clips() {
  const list = recipes.clips.filter((c) => !ids.length || ids.includes(c.id));
  for (const c of list) {
    const fps = c.fps || D.clipFps;
    const parts = [];
    await pool(c.segments.map((seg, i) => async () => {
      const rf = runFile(seg);
      await rf.make();
      const dir = join(CACHE, "frames", `${c.id}-${i}`);
      mkdirSync(dir, { recursive: true });
      await run("node", [join(HERE, "film.cjs"), rf.f, "--from", String(seg.from), "--to", String(seg.to), "--fps", String(fps), "--out", dir, "--warm", String(D.warm), "--quiet", ...(DRAFT ? ["--size", "640x360", "--quality", "low"] : ["--size", c.size || D.clipSize, "--quality", D.clipQuality]), ...(seg.edit || []).flatMap((e) => ["--edit", e])]);
    }), JOBS);
    // frames → strip: crop a band (full width, 1170:260) at `cy` (fraction of the frame's height, the band's centre), scale to 1170×260
    const out = resolve(KIT, DRAFT ? "clips/draft" : "clips");
    mkdirSync(out, { recursive: true });
    const segFiles = [];
    c.segments.forEach((seg, i) => {
      const dir = join(CACHE, "frames", `${c.id}-${i}`);
      const f = join(CACHE, "frames", `${c.id}-${i}.mp4`);
      const cy = seg.cy ?? c.cy ?? 0.5;
      const vf = `crop=iw:iw*260/1170:0:max(0\\,min(ih-iw*260/1170\\,ih*${cy}-iw*130/1170)),scale=1170:260:flags=lanczos,format=yuv420p`;
      spawnSync("ffmpeg", ["-loglevel", "error", "-y", "-framerate", String(fps), "-i", join(dir, "f%04d.png"), "-vf", vf, "-c:v", "libx264", "-crf", "16", f]);
      segFiles.push(f);
    });
    const list = join(CACHE, "frames", c.id + ".txt");
    writeFileSync(list, segFiles.map((f) => `file '${f}'`).join("\n"));
    const joined = join(CACHE, "frames", c.id + "-joined.mp4");
    spawnSync("ffmpeg", ["-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", joined]);
    spawnSync("python3", ["-I", join(HERE, "encode.py"), joined, join(out, "clip-" + c.id), String(fps), String(c.loop ?? 0.4)], { stdio: "inherit" });
    console.log("clip", c.id, "→", join(out, "clip-" + c.id + ".mp4"));
  }
}
// The day's screen's small pictures (dist/assets/menu/pools/<pool>.webp, 420x294): a clean view of each venue, no HUD, a moment after the
// go (record seconds `poolAt`), centre-cropped to the picture's shape. Options as above (--draft writes to the cache, not the game).
async function pools() {
  const dir = resolve(KIT, "../../dist/assets/menu/pools");
  const list = recipes.pools.filter((p) => !ids.length || ids.includes(p.pool));
  await pool(list.map((p) => async () => {
    const rf = runFile({ pool: p.pool, seed: p.seed || 1, level: p.level || "easy" });
    await rf.make();
    const tmp = join(CACHE, "frames", "pool-" + p.pool);
    mkdirSync(tmp, { recursive: true });
    await run("node", [join(HERE, "film.cjs"), rf.f, "--at", String(p.at || recipes.poolAt), "--out", join(tmp, "p.png"), "--warm", "1", "--quiet", "--nohud", "--size", DRAFT ? "960x540" : "1600x900", "--quality", DRAFT ? "medium" : "standard", "--zoom", String(p.zoom || 1), "--loadwait", "6000"]);
    const dest = DRAFT ? join(tmp, p.pool + ".webp") : join(dir, p.pool + ".webp");
    spawnSync("python3", ["-I", join(HERE, "crop-pool.py"), join(tmp, "p.png"), dest, String(p.cx ?? 0.5), String(p.cy ?? 0.5)], { stdio: "inherit" });
    console.log("pool", p.pool, "→", dest);
  }), JOBS);
}
if (cmd === "pools") await pools();
if (cmd === "shots" || cmd === "all") await shots();
if (cmd === "clips" || cmd === "all") await clips();
