// One table over many runs, and the causes ranked across the whole game.
//   node tools/perf/table.mjs DIR [--out reports/baseline.md] [--title "Baseline"]
// DIR holds the runs' `*.summary.json` (run.mjs writes one per case). Output: markdown, the ranked causes first, then one row per pool x incident.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const A = process.argv.slice(2);
const dir = A.find((a) => !a.startsWith("--")) || ".";
const val = (n, d) => (A.indexOf("--" + n) >= 0 ? A[A.indexOf("--" + n) + 1] : d);
const f1 = (x) => (Number.isFinite(x) ? (Math.round(x * 10) / 10).toString() : "–");
const files = readdirSync(dir).filter((f) => f.endsWith(".summary.json") && f !== "selftest.summary.json");
const runs = files.map((f) => ({ file: f, S: JSON.parse(readFileSync(join(dir, f), "utf8")) }));

// how much a cause matters, per occurrence: what a real driver or a real frame pays for it, as far as it can be said from counts (an estimate, stated as such)
const WEIGHT = {
  "shader linked after the first frame": 100,
  "first-time pipeline combination": 30,
  "picture over 128 x 128 sent": 25,
  "more than 64 KB of geometry in one frame": 10,
  "second warm-up (a frame drawing far more than usual)": 200,
  "forced layout": 2,
  "driver question (sync) that took over 0.5 ms or a readPixels/finish": 5,
  "storage write over 2 KB or 0.5 ms": 3,
  "a frame with no tick (the picture stands still)": 8,
  "a frame with two or more ticks": 8,
  "slow motion run (fewer ticks than frames)": 50,
  "slow frame (script over 1.3 × the usual and 4 ms more)": 1,
  "garbage over 0.5 MB a second (lower bound)": 10,
  "style written on the page's root": 1,
};
const agg = new Map();
for (const { S } of runs) {
  const id = `${S.meta.pool || "page"}${S.meta.force ? " " + S.meta.force.split("@")[0] : ""}`;
  for (const c of S.causes) {
    const key = `${c.type} · ${c.key}`;
    let a = agg.get(key);
    if (!a)
      agg.set(
        key,
        (a = { type: c.type, key: c.key, where: c.where, runs: new Set(), count: 0, ms: 0, examples: [] }),
      );
    a.runs.add(id);
    a.count += c.count || 1;
    a.ms += c.ms || 0;
    if (a.examples.length < 3)
      a.examples.push(`${id}${c.example ? " " + c.example : c.at !== undefined ? " @" + c.at + "s" : ""}`);
  }
}
const ranked = [...agg.values()]
  .map((a) => ({ ...a, score: (WEIGHT[a.type] ?? 1) * a.runs.size * Math.min(a.count / a.runs.size, 5) }))
  .sort((x, y) => y.score - x.score);
const out = [];
out.push(`# ${val("title", "Performance report")}`, "");
out.push(
  `${runs.length} runs (${[...new Set(runs.map((r) => r.S.meta.pool))].join(", ")}). Chromium with SwiftShader (no graphics card), ${[...new Set(runs.map((r) => r.S.meta.size?.join("x")))].join(", ")}, ${[...new Set(runs.map((r) => r.S.meta.hz))].join("/")} Hz.`,
  "",
);
out.push(
  "## Causes, ranked over the whole game",
  "",
  "Score = a per-occurrence weight (what a real driver or frame pays, an estimate: a shader 100, a first-time pipeline 30, a picture 25 …) × the runs it appears in × how often per run (capped at 5). Counts are exact; the weights are mine.",
  "",
);
out.push("| # | cause | key | starts in | runs | times | examples |", "|---|---|---|---|---|---|---|");
ranked
  .slice(0, 40)
  .forEach((a, i) =>
    out.push(
      `| ${i + 1} | ${a.type} | ${String(a.key).slice(0, 110).replace(/\|/g, "/")} | ${String(a.where).slice(0, 150).replace(/\|/g, "/")} | ${a.runs.size} | ${a.count} | ${a.examples.join("; ")} |`,
    ),
  );
out.push("", "## Every run", "");
out.push(
  "| pool | incident | window | median ms | p95 | max | slow/min | arrival ms (× median) | worst in 10 s (× median) | programs after boot | new combos | pictures >128² | frames >64 KB | forced reads | 0-tick / 2+-tick frames | garbage MB/s | top function at the worst frame |",
);
out.push("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|");
for (const { S } of runs.sort((a, b) =>
  (a.S.meta.pool + a.S.meta.force).localeCompare(b.S.meta.pool + b.S.meta.force),
)) {
  const a = S.arrivals.find((x) => x.forced) || S.arrivals.slice().sort((x, y) => y.ratio - x.ratio)[0];
  const worst = S.slowFrames.worst[0];
  const top = worst?.profile?.owners?.[0]?.fn || (worst?.why ? "stage " + worst.why.stage : "");
  out.push(
    `| ${S.meta.pool || "page"} | ${(S.meta.force || "(director)").split("@")[0]}${S.drift ? " ⚠DRIFT" : ""} | ${S.window ? S.window.from + "–" + S.window.to : ""} s | ${S.script.median} | ${S.script.p95} | ${S.script.max} | ${S.slowFrames.perMinute} | ${a ? a.near + " (" + a.ratio + "×) " + a.kind : "–"} | ${a ? a.worst10 + " (" + a.worst10Ratio + "×)" : "–"} | ${S.late.programCount} | ${S.late.comboCount} | ${S.late.textures.length} | ${S.late.bigBufferFrames.length} | ${S.page.forcedReads} | ${S.rhythm.zero}/${S.rhythm.two} | ${f1(S.memory.upMBperS)} | ${String(top).slice(0, 70)} |`,
  );
}
const text = out.join("\n") + "\n";
if (val("out")) writeFileSync(val("out"), text);
console.log(text);
