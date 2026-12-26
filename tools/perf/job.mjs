// What one machine of perf.yml does (and what an agent can do by hand): the untouched game and the patched one, measured one after the other.
//
//   node tools/perf/job.mjs prepare --queue tools/perf/queue.json --work DIR      (the two trees: DIR/base = queue.base, DIR/patch = base + tools/perf/patch.diff)
//   node tools/perf/job.mjs measure --queue … --job ID --work DIR --out DIR2       (base, patch, patch, base: four runs of the job's case, then a JSON of them)
//
// Both trees get the rig of the checkout (tools/perf), so the same instrument measures both. `patch.diff` is the performance copy's changes to the game,
// without the rig. With no diff the two trees are the same game (a control: the table then shows the machine's own noise).
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync, rmSync, statSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../..");
const A = process.argv.slice(2);
const cmd = A[0];
const val = (n, d) => (A.indexOf("--" + n) >= 0 ? A[A.indexOf("--" + n) + 1] : d);
const queue0 = JSON.parse(readFileSync(resolve(val("queue", join(ROOT, "tools/perf/queue.json"))), "utf8"));
// (--section mac: the queue's `mac` part, the real-card jobs of perf.yml: its own defaults and jobs, the same base)
const queue = val("section")
  ? {
      ...queue0,
      ...queue0[val("section")],
      defaults: queue0[val("section")].defaults,
      jobs: queue0[val("section")].jobs,
    }
  : queue0;
const work = resolve(val("work", "/tmp/perf-trees"));
const sh = (c, args, cwd = ROOT) => execFileSync(c, args, { cwd, stdio: ["ignore", "inherit", "inherit"] });

function prepare() {
  rmSync(work, { recursive: true, force: true });
  mkdirSync(work, { recursive: true });
  const base = queue.base || "HEAD";
  // the second tree: a commit (`patchRef` in the queue, a git worktree of it) or, with none, base with tools/perf/patch.diff applied
  const refs = { base, patch: queue.patchRef || base };
  for (const name of ["base", "patch"]) {
    const dir = join(work, name);
    sh("git", ["worktree", "add", "--detach", dir, refs[name]]);
    // the rig of this checkout, for both
    rmSync(join(dir, "tools/perf"), { recursive: true, force: true });
    cpSync(join(ROOT, "tools/perf"), join(dir, "tools/perf"), {
      recursive: true,
      filter: (s) => !/\/out(\/|$)/.test(s) && !/patch\.diff$/.test(s),
    });
  }
  const diff = join(ROOT, "tools/perf/patch.diff");
  if (!queue.patchRef) {
    if (existsSync(diff) && statSync(diff).size > 0)
      sh("git", ["apply", "--whitespace=nowarn", diff], join(work, "patch"));
    else
      console.error("[perf] no patchRef and no patch.diff: the two trees are the same game (a control run)");
  } else console.error("[perf] the patched tree is " + queue.patchRef);
}

async function measure() {
  const id = val("job");
  const job = queue.jobs.find((j) => j.id === id);
  if (!job) throw new Error("no job " + id);
  const out = resolve(val("out", "/tmp/perf-out"));
  mkdirSync(out, { recursive: true });
  // a job is one case, or a list of cases (`cases`) each run in turn; `runs` is the order of the trees (default base, patch, patch, base)
  const cases = (job.cases || [job]).map((c, n) => ({
    ...(queue.defaults || {}),
    ...job,
    ...c,
    cid: c.id || (job.cases ? `${id}-${n + 1}` : id),
  }));
  const order = job.runs || ["base", "patch", "patch", "base"];
  const results = [];
  // a case at a time; `repeats` runs of it with seeds seed, seed+1 …, the two trees alternating which goes first; without `repeats` the order is `runs`
  for (const c of cases) {
    const reps = c.repeats ? Number(c.repeats) : 0;
    const plan = reps
      ? Array.from({ length: reps }, (_, r) =>
          (r % 2 ? ["patch", "base"] : ["base", "patch"]).map((tree) => ({
            tree,
            rep: r,
            seed: Number(c.seed ?? 7) + r,
          })),
        ).flat()
      : order.map((tree, k) => ({ tree, rep: k, seed: Number(c.seed ?? 7) }));
    for (const step of plan) {
      const { tree, rep } = step;
      const dir = join(work, tree);
      // each run in its own process, from its own tree's rig (a tree's `dist` is what the page serves)
      const prefix = join(out, `${c.cid}.${rep + 1}-${tree}-${step.seed}`);
      // (`tool: "gpu"`: what a frame costs the card and which part of it, gpu-cost.mjs; "start": how long the game takes to open, start.mjs; else
      // the shift is played, run.mjs)
      const args = [
        "tools/perf/" + ({ gpu: "gpu-cost", start: "start" }[c.tool] || "run") + ".mjs",
        "--out",
        prefix,
        "--quiet",
      ];
      for (const [n, v] of Object.entries({ ...c, seed: step.seed }))
        if (!["id", "cid", "note", "cases", "runs", "repeats", "patchRef", "tool"].includes(n))
          args.push("--" + n, ...(v === true ? [] : [String(v)]));
      console.error(`[perf] ${c.cid} run ${rep + 1} on ${tree} (seed ${step.seed})`);
      try {
        execFileSync("node", args, {
          cwd: dir,
          stdio: ["ignore", "inherit", "inherit"],
          timeout: 50 * 60 * 1000,
        });
      } catch (e) {
        console.error("[perf] run failed:", e.message);
      }
      try {
        const sum = JSON.parse(readFileSync(prefix + ".summary.json", "utf8"));
        results.push({ k: rep + 1, tree, case: c.cid, seed: step.seed, summary: slim(sum) });
      } catch (e) {
        results.push({ k: rep + 1, tree, case: c.cid, seed: step.seed, error: String(e.message) });
      }
      // (the raw frames and the profile stay on the machine unless asked: the artifact keeps the summaries)
      if (!job.keepRaw)
        for (const f of [prefix + ".json", prefix + ".cpuprofile", prefix + ".summary.json"])
          rmSync(f, { force: true });
    }
  }
  writeFileSync(
    join(out, `${id}.job.json`),
    JSON.stringify({ id, cases: cases.map((c) => ({ ...c })), runs: results }, null, 1),
  );
}
// what the table needs of a summary (the rest stays in the run's own files)
export function slim(S) {
  if (S.kind === "gpu" || S.kind === "start") return S;
  if (S.kind === "real") return { ...S, series: undefined, loafs: S.loafs.slice(0, 5) };
  return {
    script: S.script,
    frames: S.frames,
    boot: S.boot,
    rhythm: S.rhythm,
    motion: S.motion,
    page: { ...S.page, forcedSites: S.page.forcedSites.slice(0, 5), rootSites: undefined },
    memory: S.memory,
    perFrame: { ...S.perFrame, syncBy: undefined },
    late: {
      programCount: S.late.programCount,
      comboCount: S.late.comboCount,
      textures: S.late.textures.length,
      bigBufferFrames: S.late.bigBufferFrames.length,
      programs: S.late.programs.slice(0, 6),
      combos: S.late.combos.slice(0, 6),
    },
    warmAgain: S.warmAgain.length,
    slowFrames: { count: S.slowFrames.count, perMinute: S.slowFrames.perMinute },
    slowRuns: S.slowRuns.length,
    arrivals: S.arrivals.slice(0, 160).map((a) => ({
      kind: a.kind,
      forced: a.forced,
      at: a.at,
      near: a.near,
      ratio: a.ratio,
      extraMs: a.extraMs,
      worst10: a.worst10,
      worst10Ratio: a.worst10Ratio,
      sent: a.sent,
      stages: a.stagesAtArrival,
      profile: a.profile
        ? { owners: a.profile.owners.slice(0, 5), leaves: a.profile.leaves.slice(0, 4) }
        : undefined,
    })),
    stageMedians: S.stageMedians,
    causes: S.causes.slice(0, 20),
    drift: S.drift,
  };
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  if (cmd === "prepare") prepare();
  else if (cmd === "measure") await measure();
  else {
    console.error("usage: job.mjs prepare|measure …");
    process.exit(2);
  }
}
