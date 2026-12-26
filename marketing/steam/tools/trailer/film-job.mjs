#!/usr/bin/env node
// film-job.mjs QUEUE.json JOB_ID OUTDIR: one job of the film queue, on a runner (or here): plays the shift with the coach bot (bot-run.mjs), films every range of the job
// with the game's own camera and HUD (film-multi.cjs, PNG frames), checks them, and encodes each range as a near-lossless H.264 (4:4:4, BT.709) chunk.
//   queue.json: { requested, defaults:{level,fps,size,quality,warm}, jobs:[{ id, pool, level?, seed, force?, fps?, size?, quality?, warm?, args?, ranges:[{ name, from, to, crop? }] }] }
//   from/to: seconds of the record (the 3 s countdown included); frames = round((to-from)*fps); crop: "w:h:x:y" in output pixels, applied when encoding.
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
const HERE = dirname(fileURLToPath(import.meta.url));
const CAP = resolve(HERE, "../capture");
const [queueFile, id, out] = process.argv.slice(2);
const q = JSON.parse(readFileSync(queueFile, "utf8"));
const job = { ...q.defaults, ...q.jobs.find((j) => j.id === id) };
if (!job.pool) throw new Error("no such job " + id);
mkdirSync(out, { recursive: true });
const sh = (cmd, args, ok = [0], env = process.env) => {
  const r = spawnSync(cmd, args, { stdio: "inherit", env });
  if (!ok.includes(r.status)) throw new Error(cmd + " " + args.slice(0, 4).join(" ") + " … exit " + r.status);
  return r.status;
};
const envx = { ...process.env, ...(job.env || {}) };
const t0 = Date.now();
const runFile = join(out, "run.json");
// job.engine "app": the shift is played with the desktop app's engine, which agrees with the page where Node's sines do not (capture/README.md)
const app = job.engine === "app";
const installed = join(HERE, "../../../../desktop/node_modules/.bin/electron");
const electron = app && JSON.parse(readFileSync(join(HERE, "../../../../desktop/package.json"), "utf8")).devDependencies.electron;
sh(app ? (existsSync(installed) ? installed : "npx") : "node", [...(app && !existsSync(installed) ? ["-y", "electron@" + electron] : []), job.bot === "glow" ? join(HERE, "bot-run-glow.mjs") : join(CAP, "bot-run.mjs"), "--pool", job.pool, "--level", job.level || "hard", "--seed", String(job.seed), ...(job.force ? ["--force", job.force] : []), ...(job.man ? ["--man", job.man] : []), ...(job.clear ? ["--clear", String(job.clear)] : []), ...(job.line ? ["--line", String(job.line)] : []), ...(job.stalk ? ["--stalk", String(job.stalk)] : []), ...(job.meet ? ["--meet", String(job.meet)] : []), "--out", runFile], [0], app ? { ...envx, ELECTRON_RUN_AS_NODE: "1" } : envx);
const frames = join(out, "frames");
// the director's camera (cam-page.js): job.cam (one spec for the whole job), job.cams ({range name: spec}); job.stills [{name, t, cam}] → <id>-<name>.jpg
if (job.cams) writeFileSync(join(out, "cams.json"), JSON.stringify(job.cams));
if (job.cam) writeFileSync(join(out, "cam.json"), JSON.stringify(job.cam));
if (job.stills) writeFileSync(join(out, "stills.json"), JSON.stringify(job.stills));
job.ranges = job.ranges || [];
const ranges = job.ranges.map((r) => `${r.name}:${r.from}-${r.to}`).join(",");
// (job.zoom: the player's zoom; job.edits: ["T:js"] run in the page at record time T; range.still: also keep its PNG frames)
const extra = [...(job.cams ? ["--cams", join(out, "cams.json")] : []), ...(job.cam ? ["--cam", join(out, "cam.json")] : []), ...(job.stills ? ["--stills", join(out, "stills.json")] : []), ...(job.args ? String(job.args).split(" ").filter(Boolean) : []), ...(job.zoom ? ["--zoom", String(job.zoom)] : []), ...(job.edits || []).flatMap((e) => ["--edit", e])];
const code = sh(
  "node",
  [join(HERE, "film-multi.cjs"), runFile, "--png", "--fps", String(job.fps || 60), "--size", job.size || "1920x1080", ...(job.quality ? ["--quality", job.quality] : []), ...(job.warm !== undefined ? ["--warm", String(job.warm)] : []), "--out", frames, ...(ranges ? ["--ranges", ranges] : []), ...extra],
  [0, 3, 4],
  envx,
);
const report = { id, drift: code === 3, standins: code === 4, ranges: [], secondsTotal: 0 };
if (job.stills) for (const f of readdirSync(frames).filter((x) => x.endsWith(".jpg"))) sh("cp", [join(frames, f), join(out, `${id}-${f}`)]);
for (const r of job.ranges) {
  const dir = join(frames, r.name);
  const files = readdirSync(dir).filter((f) => f.endsWith(".png")).sort();
  const want = Math.round((r.to - r.from) * (job.fps || 60));
  const small = files.filter((f) => statSync(join(dir, f)).size < 20000);
  const rep = { name: r.name, frames: files.length, want, tiny: small.length };
  if (files.length !== want) throw new Error(`range ${r.name}: ${files.length}/${want} frames`);
  if (small.length) console.error(`WARNING range ${r.name}: ${small.length} frames under 20 kB (a plain sky or a dark scene?): look at them`);
  const vf = [...(r.crop ? [`crop=${r.crop}`] : []), "scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int", "format=yuv444p"].join(",");
  sh("ffmpeg", ["-loglevel", "error", "-y", "-framerate", String(job.fps || 60), "-i", join(dir, "f%04d.png"), "-vf", vf, "-c:v", "libx264", "-crf", "4", "-preset", "medium", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", join(out, `${id}-${r.name}.mkv`)]);
  sh("cp", [join(dir, "events.json"), join(out, `${id}-${r.name}.events.json`)]);
  if (r.still) for (const f of files) sh("cp", [join(dir, f), join(out, `${id}-${r.name}-${f}`)]);
  report.ranges.push(rep);
}
report.secondsTotal = Math.round((Date.now() - t0) / 1000);
writeFileSync(join(out, `${id}.report.json`), JSON.stringify({ ...report, job }, null, 1));
rmSync(frames, { recursive: true, force: true });
console.log(JSON.stringify(report));
if (report.standins) { console.error("STAND-INS: a frame shows a stand-in model (see standins above): do not use this chunk"); process.exit(4); }
if (report.drift && !job.edits) { console.error("DRIFT: the film is not the recorded shift"); process.exit(3); }
