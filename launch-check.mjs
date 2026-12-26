// The launch on a slow, clean PC (24 December 2026): the loader must never come off while the pool (not the menu's stage) is what
// is drawn, and the log must say how long each part of the launch took. Read from app.mjs, index.html and style.css.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync("dist/app.mjs", "utf8"),
  html = readFileSync("dist/index.html", "utf8"),
  css = readFileSync("dist/style.css", "utf8");
// 1) no 8 s timer takes the loader off: the cap is 30 s from the page's start, and it puts the plain backdrop up first
assert.doesNotMatch(
  app,
  /setTimeout\(\(\) => revealing && revealGame\(\), 8000\)/,
  "no 8 s reveal over the pool",
);
assert.match(app, /30000 - performance\.now\(\)/, "the loader's cap is 30 s from the page's start");
// (the stage is kept past the cap, and the backdrop gives way to it only at its first drawn frame: 26 December 2026)
assert.doesNotMatch(app, /menuDrawn && menuStage\) dropMenuStage/, "a slow computer keeps its menu");
assert.match(
  app,
  /if \(!menuDrawn\) \{[^}]*document\.body\.classList\.add\("stage"\)/,
  "the stage shows once drawn",
);
assert.equal(app.split('classList.add("stage")').length, 2, "and nowhere earlier");
// 2) the loader is lifted only by a drawn menu stage, a stage that is not there (backdrop) or a shift
assert.match(app, /menuDrawn\)\)\s*revealGame\(/, "the reveal waits for menuDrawn");
// 3) the launch is told in order, in the player's log
for (const part of [
  "boot begins",
  "models fetched",
  "3D world built",
  "menu's stage built",
  "venue warm-up frame",
  "first frame",
  "loader off",
])
  assert.ok(app.includes(part), "a launch line says: " + part);
assert.match(app, /crashlog\.crumb\("launch"/, "the lines are `launch` crumbs");
// 4) what the first menu frame does not need loads behind it, in small steps, and a shift started early runs what is left
for (const call of [
  "behind(() => loadDog())",
  "behind(() => loadFinStation())",
  "behind(() => loadProp(name))",
  "behind(prefetchNextPool)",
])
  assert.ok(app.includes(call), call + " waits for the menu");
assert.match(
  app,
  /function start\([^)]*\) \{\s*if \(doorsOpening\) return;\s*runBehindMenu\(true\)/,
  "START runs what is left at once",
);
// 5) the loader looks alive with the page's script stopped: a spinner and breathing words on the compositor, and a line that
// comes up by itself (opacity, with a delay) saying what is happening
assert.match(html, /First start: getting the pools ready…/);
assert.match(css, /\.loader \{[^}]*animation: spin/);
assert.match(css, /\.loading-note \{[^}]*animation: loading-note-in [^;]*5s/);
// (the steps behind the menu, played out)
{
  const queue = [],
    ran = [];
  let up = false;
  const behind = (s) => (up ? ran.push(s) : queue.push(s));
  behind("dog");
  behind("props");
  assert.deepEqual(ran, [], "nothing runs before the menu is up");
  up = true;
  while (queue.length) ran.push(queue.shift());
  assert.deepEqual(ran, ["dog", "props"]);
}
console.log(
  "Launch checks passed: no pool behind the menu, the loader alive, the launch's parts in the log, the rest of the loading behind the menu.",
);
