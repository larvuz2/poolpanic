// The real-card table (perf.yml, macos-15): per pool and version the display's rate, the median frame, frames over 20 / 33 / 50 ms a minute, the worst five frames with what
// happened in them, the worst frame within half a second of each incident's and each guest's arrival, and whether base against base differs as much as base against patched.
//   node tools/perf/merge-real.mjs DIR
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
const dir = process.argv[2] || ".";
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const f1 = (x) => (Number.isFinite(x) ? (Math.round(x * 10) / 10).toString() : "–");
const out = ["# Real graphics card (GitHub's Mac, Metal), real time", ""];
const voids = readdirSync(dir).filter((f) => f.endsWith(".void.json"));
if (voids.length)
  out.push(
    `**VOID: ${voids.length} run(s) were not drawn by a real card** (${voids.map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")).gpu?.renderer).join("; ")}). Nothing below from those.`,
    "",
  );
for (const f of readdirSync(dir)
  .filter((f) => f.endsWith(".job.json"))
  .sort()) {
  const j = JSON.parse(readFileSync(join(dir, f), "utf8"));
  for (const cid of [...new Set(j.runs.map((r) => r.case))]) {
    const R = (tree) =>
      j.runs.filter((r) => r.case === cid && r.tree === tree && r.summary).map((r) => r.summary);
    const B = R("base"),
      P = R("patch");
    if (!B.length && !P.length) {
      out.push(`## ${cid}`, "no run finished (void or failed)", "");
      continue;
    }
    const m = (L, g) => mean(L.map(g));
    out.push(
      `## ${cid}`,
      "",
      `Card: ${(B[0] || P[0]).gpu?.renderer}. Runs: base ${B.length}, patched ${P.length} (order base, patched, patched, base). Play ${f1((B[0] || P[0]).playMinutes)} min each.`,
      "",
    );
    out.push(
      "| version | run | display Hz (drawn) | median frame ms | p99 | >20 ms/min | >33 ms/min | >50 ms/min | worst incident-arrival frame ms (median / worst) | worst guest-arrival frame ms (median / worst) | hash |",
      "|---|---|---|---|---|---|---|---|---|---|---|",
    );
    const row = (name, S, k) =>
      out.push(
        `| ${name} | ${k} | ${S.displayHz} (${S.drawnHz}) | ${S.medianGapMs} | ${S.p99GapMs} | ${S.over20PerMin} | ${S.over33PerMin} | ${S.over50PerMin} | ${S.arrivalWorst.incident ? S.arrivalWorst.incident.median + " / " + S.arrivalWorst.incident.worst : "–"} | ${S.arrivalWorst.guest ? S.arrivalWorst.guest.median + " / " + S.arrivalWorst.guest.worst : "–"} | ${S.drift ? "DRIFT@" + S.drift.tick : "ok"} |`,
      );
    B.forEach((S, i) => row("base", S, i + 1));
    P.forEach((S, i) => row("patched", S, i + 1));
    out.push("");
    if (B.length > 1 && P.length) {
      const bb =
          Math.abs(B[0].over33PerMin - B[1].over33PerMin) + Math.abs(B[0].medianGapMs - B[1].medianGapMs),
        bp =
          Math.abs(m(B, (s) => s.over33PerMin) - m(P, (s) => s.over33PerMin)) +
          Math.abs(m(B, (s) => s.medianGapMs) - m(P, (s) => s.medianGapMs));
      out.push(
        bp > 2 * bb
          ? `Base against base differs by ${f1(bb)}, base against patched by ${f1(bp)}: the difference is larger than the noise.`
          : `**Noise**: base against base differs by ${f1(bb)}, base against patched by ${f1(bp)} (over-33-ms frames a minute plus median ms): this case does not tell the two apart.`,
        "",
      );
    }
    for (const [name, L] of [
      ["base", B],
      ["patched", P],
    ]) {
      const S = L[0];
      if (!S) continue;
      out.push(`Worst five frames, ${name} run 1:`, "");
      for (const w of S.worstFive)
        out.push(
          `- ${w.gapMs} ms at ${w.at} s (script ${w.scriptMs}; ${w.stages}): ${w.what.join("; ") || "nothing arriving"}${w.longTask ? " (a long task)" : ""}`,
        );
      out.push("");
      const inc = S.arrivals
        .filter((a) => /^incident|monkey|visitor/.test(a.kind))
        .sort((a, b) => b.worstMs - a.worstMs)
        .slice(0, 6);
      out.push(`Worst frame within 0.5 s after an incident's arrival, ${name} run 1:`, "");
      for (const a of inc)
        out.push(
          `- ${a.kind} at ${a.at} s: ${a.worstMs} ms (script ${a.scriptMs}; ${a.stages}) ${a.what.join("; ")}${a.progs ? `; ${a.progs} programs` : ""}${a.pics ? `; ${a.pics} pictures` : ""}`,
        );
      out.push("");
    }
    const hl = (B[0] || P[0]).hitch;
    if (hl?.length)
      out.push(
        `The game's own hitch / pace lines (first run, ${hl.length}):`,
        "",
        "```",
        ...hl.slice(0, 12),
        "```",
        "",
      );
  }
}
out.push(
  "",
  "**What a virtual Mac cannot show:** it is a virtual machine on a shared host, its \"Apple Paravirtual\" Metal device is not the creator's M-series GPU or a discrete card, its clocks, power state and thermals are the host's, and nothing else runs in front of the game; frame times here are real GPU-submitted times in real time, but they say how the two versions compare on a card, not what a player's Mac or Windows PC will show.",
);
const text = out.join("\n") + "\n";
writeFileSync(join(dir, "real-table.md"), text);
console.log(text);
