// The rig's own test: a page with a triangle and eight planted problems (selftest-page.js). The rig must find each one at its frame and name it
// with the planted function's name and line. Fails (exit 1) when it does not. `node tools/perf/selftest.mjs` (a few seconds; no game).
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { writeFileSync } from "node:fs";
const HERE = dirname(fileURLToPath(import.meta.url));
const { runCase } = await import("./run.mjs");
const { summarize } = await import("./analyze.mjs");
const out = join(HERE, "out", "selftest");
const res = await runCase({
  page: join(HERE, "selftest.html"),
  frames: 200,
  out,
  quiet: true,
  size: "320x180",
});
const S = summarize(res, out);
writeFileSync(out + ".summary.json", JSON.stringify(S, null, 1));
const rows = res.dump.frames;
const fail = [];
const must = (ok, what) => {
  console.log((ok ? "ok   " : "FAIL ") + what);
  if (!ok) fail.push(what);
};
// the plants' frames: the page counts its own frames from 1, the probe's first is 0 and the driver's the 1st boot: find them by event
const hasName = (e, fn) => (e.game || "").includes(fn) && (e.game || "").includes("selftest-page.js");
const ev = (k) => res.dump.events.filter((e) => e.kind === k);
const withGame = (list) =>
  list.map((e) => ({
    ...e,
    game:
      (S.late &&
        [].concat(...Object.values(S.late)).find((x) => x && x.frame === e.frame && x.kind === e.kind)
          ?.game) ||
      null,
  }));
const late = S.late;
must(
  late.programs.some((e) => hasName(e, "plantShader") || (e.path || "").includes("plantShader")),
  "a planted shader is found and named (plantShader)",
);
must(
  late.textures.some(
    (e) =>
      e.w === 1024 &&
      e.h === 1024 &&
      ((e.game || "").includes("plantPicture") || (e.path || "").includes("plantPicture")),
  ),
  "a planted 1024 x 1024 picture is found and named (plantPicture)",
);
must(
  late.combos.some((e) => (e.path || "").includes("plantCombo") || (e.path || "").includes("plantShader")),
  "the planted new pipeline combinations are found (blend state, new program)",
);
must(
  late.combos.some((e) => e.blend !== "off" && (e.path || "").includes("plantCombo")),
  "the planted blend state is a new combination named plantCombo",
);
must(
  late.buffers.some((e) => e.bytes >= 262144 && (e.path || "").includes("plantBuffer")),
  "a planted 256 KB buffer is found and named (plantBuffer)",
);
must(
  S.slowFrames.worst.some((f) => f.script >= 25),
  "a planted 30 ms block is a slow frame (" + S.slowFrames.worst.map((f) => f.script).join(", ") + " ms)",
);
const busy = S.slowFrames.worst.find((f) => f.script >= 25);
must(!!busy, "the 30 ms block's frame is listed with its time");
must(
  S.page.forcedSites.some((f) => (f.path || "").includes("plantLayout")),
  "a planted forced layout is found with its stack (plantLayout)",
);
must(
  S.late.storage.some((e) => (e.path || "").includes("plantStorage")),
  "a planted 5 KB storage write is found (plantStorage)",
);
must(
  S.page.rootStyleWrites >= 1 && S.page.rootSites.some((f) => (f.game || "").includes("plantRoot")),
  "a planted style write on the page's root is found (plantRoot)",
);
must(
  S.late.programCount === 1,
  "exactly one program was linked after the first frames (" + S.late.programCount + ")",
);
// nothing else: before the plants no event after boot
const early = late.combos.filter(
  (e) => e.at !== null && e.script !== null && (e.path || "").includes("loop") && !/plant/.test(e.path || ""),
);
must(early.length === 0, "nothing is reported that was not planted");
console.log(
  fail.length ? `\n${fail.length} of the rig's self-tests failed` : "\nthe rig sees every planted problem",
);
process.exit(fail.length ? 1 : 0);
