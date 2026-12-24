// The final arrivals report (24 December 2026) from the jobs' `*.job.json` of a perf.yml run made by gen-final.mjs:
//   node tools/perf/final.mjs DIR [--out report.md] [--control]
// One line per case and arrival kind: the shift's median frame, the arrival frame and the worst frame in the 10 s after it, what was sent in it, old game (base) against
// the finished one (patch); then the arrivals still over 3 x the median or over 8 ms in the finished game, worst first, with the stages that took the time.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const A = process.argv.slice(2);
const dir = A.find((a) => !a.startsWith("--")) || ".";
const val = (n) => (A.indexOf("--" + n) >= 0 ? A[A.indexOf("--" + n) + 1] : null);
const med = (a) => {
  if (!a.length) return NaN;
  const s = [...a].sort((x, y) => x - y);
  return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
const f1 = (x) => (Number.isFinite(x) ? String(Math.round(x * 10) / 10) : "–");
const runs = [];
for (const f of readdirSync(dir).filter((f) => f.endsWith(".job.json"))) {
  const j = JSON.parse(readFileSync(join(dir, f), "utf8"));
  for (const r of j.runs)
    if (r.summary) runs.push({ job: j.id, case: r.case, tree: r.tree, seed: r.seed, S: r.summary });
}
const cases = [...new Set(runs.map((r) => r.case))].sort();
// what kind of arrival a case is about
const KEEP = (c, a) => {
  if (/-(early|late)$/.test(c))
    return /^(guest|vip|golden guest|tummy ache|cleanup|rescue|big:|last call|monkey|visitor)/.test(a.kind);
  return a.forced || /^FORCED/.test(a.kind);
};
const groups = new Map(); // case|kind -> { base: [arrival], patch: [...], med: {base:[..], patch:[..]} }
for (const r of runs) {
  if (r.case.startsWith("control")) continue;
  for (const a of r.S.arrivals || []) {
    if (!KEEP(r.case, a)) continue;
    const kind = /^FORCED/.test(a.kind) ? "FORCED" : a.kind.replace(/^big:.*/, "big moment");
    const k = r.case + "|" + kind;
    const g =
      groups.get(k) ||
      groups.set(k, { case: r.case, kind, base: [], patch: [], med: { base: [], patch: [] } }).get(k);
    g[r.tree].push(a);
  }
  for (const k of groups.keys()) void k;
}
const medianFrame = {};
for (const r of runs) (medianFrame[r.case + "|" + r.tree] ||= []).push(r.S.script.median);
const row = (g, tree) => {
  const L = g[tree];
  const n = L.map((a) => a.near);
  return {
    n: L.length,
    near: med(n),
    nearMax: Math.max(...n, 0),
    ratio: med(L.map((a) => a.ratio)),
    w10: med(L.map((a) => a.worst10)),
    w10Max: Math.max(...L.map((a) => a.worst10), 0),
    prog: med(L.map((a) => a.sent?.programs ?? 0)),
    picKB: med(L.map((a) => a.sent?.picturesKB ?? 0)),
    geoKB: med(L.map((a) => a.sent?.geometryKB ?? 0)),
    stages: L.map((a) => a.stages || {}),
    profile: L.find((a) => a.profile)?.profile,
  };
};
const out = [];
out.push(
  "# Final arrivals: the old game (c7f18bc) against the finished one",
  "",
  "Drawing left out after the warm-up (`--nodraw`): the draw calls are counted and not made, so SwiftShader never blocks the page and a frame's time is the game's own work (script). 320 × 180, Low graphics, five seeds each, the trees alternating on one machine. An arrival frame is the slowest of the arrival's frame and the two after it.",
  "",
);
out.push(
  "| case | arrival | n (before/after) | median frame ms | arrival frame ms (median; worst) | × median | worst frame in the next 10 s | programs / pictures KB / geometry KB sent in it |",
  "|---|---|---|---|---|---|---|---|",
);
const rows = [];
for (const g of [...groups.values()].sort((a, b) => (a.case + a.kind).localeCompare(b.case + b.kind))) {
  const b = row(g, "base"),
    p = row(g, "patch");
  const mb = med(medianFrame[g.case + "|base"] || []),
    mp = med(medianFrame[g.case + "|patch"] || []);
  rows.push({ g, b, p, mb, mp });
  out.push(
    `| ${g.case} | ${g.kind} | ${b.n}/${p.n} | ${f1(mb)} → ${f1(mp)} | ${f1(b.near)} → ${f1(p.near)} (${f1(b.nearMax)} → ${f1(p.nearMax)}) | ${f1(b.ratio)} → ${f1(p.ratio)} | ${f1(b.w10)} → ${f1(p.w10)} (${f1(b.w10Max)} → ${f1(p.w10Max)}) | ${f1(b.prog)} / ${f1(b.picKB)} / ${f1(b.geoKB)} → ${f1(p.prog)} / ${f1(p.picKB)} / ${f1(p.geoKB)} |`,
  );
}
const still = rows
  .filter((r) => r.p.n && (r.p.ratio > 3 || r.p.near > 8))
  .sort((x, y) => y.p.near - x.p.near);
out.push("", "## Still over 3 × the median or over 8 ms in the finished game, worst first", "");
out.push(
  "| # | case | arrival | frame ms (median; worst) | × median | where the time goes (stage ms, medians over the repeats) | profile (game function ms) |",
  "|---|---|---|---|---|---|---|",
);
still.forEach((r, i) => {
  const st = {};
  for (const s of r.p.stages) for (const [k, v] of Object.entries(s)) (st[k] ||= []).push(v);
  const top = Object.entries(st)
    .map(([k, v]) => [k, med(v)])
    .sort((x, y) => y[1] - x[1])
    .slice(0, 4)
    .map(([k, v]) => `${k} ${f1(v)}`)
    .join(", ");
  const prof =
    r.p.profile?.owners
      ?.slice(0, 3)
      .map((o) => `${o.fn} ${o.ms}`)
      .join("; ") || "";
  out.push(
    `| ${i + 1} | ${r.g.case} | ${r.g.kind} | ${f1(r.p.near)} (${f1(r.p.nearMax)}) | ${f1(r.p.ratio)} | ${top} | ${prof} |`,
  );
});
// the control: how much the same arrival's time repeats
const ctl = runs.filter((r) => r.case.startsWith("control"));
if (ctl.length) {
  out.push("", "## Control: the same tree, the same seed, five times", "");
  for (const c of [...new Set(ctl.map((r) => r.case))]) {
    const v = ctl.filter((r) => r.case === c).map((r) => (r.S.arrivals.find((a) => a.forced) || {}).near);
    const m = med(v);
    out.push(
      `- ${c}: the forced arrival frame ${v.map(f1).join(", ")} ms; median ${f1(m)}, spread ${f1(((Math.max(...v) - Math.min(...v)) / m) * 100)}%`,
    );
  }
}
out.push(
  "",
  "## What this cannot say",
  "",
  "- There is no graphics card: Chromium draws in software and, with the drawing left out, a frame is the game's own JavaScript and the calls it makes, never what a real driver does with them (building a pipeline, uploading a picture, drawing).",
  "- Counts (programs, pictures and geometry sent) follow from the game and hold anywhere; milliseconds are this CPU's and read as ratios between the two trees, not as a player's frame times.",
  "- The shifts are the coach bot's; a guest's arrival frame depends on the crowd the seed gives (five seeds), and the window starts at the case's `from` after a fast-forward.",
);
const text = out.join("\n") + "\n";
if (val("out")) writeFileSync(val("out"), text);
console.log(text);
