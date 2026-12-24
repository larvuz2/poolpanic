// The last job of perf.yml: every measure job's JSON (job.mjs) into one before/after table (markdown, on stdout and in DIR/table.md).
//   node tools/perf/merge.mjs DIR
// A run's number is the mean of the two runs of that tree (order base, patch, patch, base: a machine that slows down during the job shows as a
// difference between the two of one tree, the "noise" column). Counts (programs, combinations, pictures, geometry, ticks) are exact; times are
// this machine's software drawing, never a graphics card's: a time is read as a ratio of the two trees, not as milliseconds on a player's machine.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const dir = process.argv[2] || ".";
const files = readdirSync(dir).filter((f) => f.endsWith(".job.json"));
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const f1 = (x) => (Number.isFinite(x) ? (Math.round(x * 10) / 10).toString() : "–");
const f2 = (x) => (Number.isFinite(x) ? (Math.round(x * 100) / 100).toString() : "–");
const delta = (b, p) =>
  Number.isFinite(b) && Number.isFinite(p) && b ? `${p - b >= 0 ? "+" : ""}${f1(((p - b) / b) * 100)}%` : "–";
const rows = [];
const lines = [];
for (const f of files.sort()) {
  let j;
  try {
    j = JSON.parse(readFileSync(join(dir, f), "utf8"));
  } catch {
    continue;
  }
  if (!j.runs) continue;
  for (const cid of [...new Set(j.runs.map((r) => r.case))]) {
    const of = (tree) =>
      j.runs.filter((r) => r.case === cid && r.tree === tree && r.summary).map((r) => r.summary);
    const B = of("base"),
      P = of("patch");
    const m = (L, g) => mean(L.map(g));
    const noise = (L, g) =>
      L.length > 1 ? Math.abs(g(L[0]) - g(L[1])) / Math.max(1e-9, mean(L.map(g))) : NaN;
    const row = {
      id: cid,
      runs: `${B.length}+${P.length}`,
      medB: m(B, (s) => s.script.median),
      medP: m(P, (s) => s.script.median),
      p95B: m(B, (s) => s.script.p95),
      p95P: m(P, (s) => s.script.p95),
      maxB: m(B, (s) => s.script.max),
      maxP: m(P, (s) => s.script.max),
      noise: noise(B, (s) => s.script.median),
      slowB: m(B, (s) => s.slowFrames.perMinute),
      slowP: m(P, (s) => s.slowFrames.perMinute),
      linksB: m(B, (s) => s.late.programCount),
      linksP: m(P, (s) => s.late.programCount),
      comboB: m(B, (s) => s.late.comboCount),
      comboP: m(P, (s) => s.late.comboCount),
      picB: m(B, (s) => s.late.textures),
      picP: m(P, (s) => s.late.textures),
      bigB: m(B, (s) => s.late.bigBufferFrames),
      bigP: m(P, (s) => s.late.bigBufferFrames),
      zeroB: m(B, (s) => s.rhythm.zero),
      zeroP: m(P, (s) => s.rhythm.zero),
      twoB: m(B, (s) => s.rhythm.two),
      twoP: m(P, (s) => s.rhythm.two),
      memB: m(B, (s) => s.memory.upMBperS),
      memP: m(P, (s) => s.memory.upMBperS),
      forcedB: m(B, (s) => s.page.forcedReads),
      forcedP: m(P, (s) => s.page.forcedReads),
      arrB: m(B, (s) => s.arrivals.find((a) => /FORCED/.test(a.kind))?.ratio ?? NaN),
      arrP: m(P, (s) => s.arrivals.find((a) => /FORCED/.test(a.kind))?.ratio ?? NaN),
      w10B: m(B, (s) => s.arrivals.find((a) => /FORCED/.test(a.kind))?.worst10Ratio ?? NaN),
      w10P: m(P, (s) => s.arrivals.find((a) => /FORCED/.test(a.kind))?.worst10Ratio ?? NaN),
      drift: [...B, ...P].some((s) => s.drift),
    };
    rows.push(row);
  }
}
lines.push(
  "# Before and after",
  "",
  "Base = the untouched game, patch = the performance copy's changes; each is the mean of two runs on the same machine (order base, patch, patch, base). Times are software drawing on a runner: read ratios, not milliseconds. Counts are exact.",
  "",
);
lines.push(
  "| case | runs | median frame ms (base → patch) | p95 | max | slow frames/min | programs linked after the first frame | new pipeline combinations | pictures >128² | frames >64 KB geometry | arrival frame × median | worst frame in 10 s × median | frames with no tick | frames with 2+ ticks | garbage MB/s | forced reads | noise |",
);
lines.push("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|");
for (const r of rows)
  lines.push(
    `| ${r.id}${r.drift ? " ⚠ DRIFT" : ""} | ${r.runs} | ${f2(r.medB)} → ${f2(r.medP)} (${delta(r.medB, r.medP)}) | ${f1(r.p95B)} → ${f1(r.p95P)} | ${f1(r.maxB)} → ${f1(r.maxP)} | ${f1(r.slowB)} → ${f1(r.slowP)} | ${f1(r.linksB)} → ${f1(r.linksP)} | ${f1(r.comboB)} → ${f1(r.comboP)} | ${f1(r.picB)} → ${f1(r.picP)} | ${f1(r.bigB)} → ${f1(r.bigP)} | ${f1(r.arrB)} → ${f1(r.arrP)} | ${f1(r.w10B)} → ${f1(r.w10P)} | ${f1(r.zeroB)} → ${f1(r.zeroP)} | ${f1(r.twoB)} → ${f1(r.twoP)} | ${f2(r.memB)} → ${f2(r.memP)} | ${f1(r.forcedB)} → ${f1(r.forcedP)} | ${Number.isFinite(r.noise) ? f1(r.noise * 100) + "%" : "–"} |`,
  );
const out = lines.join("\n") + "\n";
writeFileSync(join(dir, "table.md"), out);
console.log(out);
