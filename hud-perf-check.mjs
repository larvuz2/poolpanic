// The page, the sound and the log in the frame an incident arrives (24 December 2026, README "Performance: the third pass"):
// - the stickers' pictures are fetched AND decoded behind the menu and kept, three at a time when the page is idle;
// - no forced layout in a frame: a CSS animation is played again by `restartClass`, never `void el.offsetWidth` between two class changes;
// - a guest's tag is cloned from one parsed template, not parsed from HTML for each arrival;
// - a shift's ambience bed and swimmers' layer are decoded before the shift (`warmBed`, from `start`), never in its first frames;
// - the film grain's layer is not there at all when it is set to nothing.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PoolAudio } from "./dist/audio.mjs";
import { venueSound } from "./dist/sound-mix.mjs";
const app = readFileSync("dist/app.mjs", "utf8");

// 1) stickers: decoded and kept
assert.match(app, /const stickerPool = new Map\(\);/);
assert.match(app, /img\.decode\?\.\(\)/, "each sticker is decoded, not only fetched");
assert.match(app, /whenIdle\(\(\) => warmStickers\(from \+ 3\), 2000\)/, "in steps of three");

// 2) forced layouts: app.mjs reads no size from the page in a frame. The only reads left are the results' bar (not in play) and the HUD's
// boxes, measured in a ResizeObserver's callback (the page has just been laid out there); a tag's and the alert marker's sizes come
// from ResizeObservers too, with a guess from the text for the first frame
const reads = app
  .split("\n")
  .filter(
    (l) =>
      /\.(offsetWidth|offsetHeight|clientWidth|clientHeight|getBoundingClientRect)\b/.test(l) &&
      !/^\s*\/\//.test(l),
  );
assert.equal(reads.length, 2, "layout reads in app.mjs: " + reads.join(" | "));
assert.ok(
  reads.some((l) => /void fill\.offsetWidth/.test(l)) &&
    reads.some((l) => /el\.getBoundingClientRect\(\)/.test(l)),
);
const measure = app.slice(app.indexOf("function measureHud()"), app.indexOf("function hudBoxes()"));
assert.match(
  measure,
  /getBoundingClientRect/,
  "the HUD's boxes are read in measureHud, called from the observer",
);
assert.match(app, /hudWatch = typeof ResizeObserver === "function" \? new ResizeObserver\(measureHud\)/);
assert.match(app, /function tagWatch\(\) \{[\s\S]*?new ResizeObserver[\s\S]*?borderBoxSize/);
assert.equal(
  (app.match(/tagWatch\(\)\.observe\(b\)/g) || []).length,
  3,
  "every kind of tag is observed when made",
);
assert.equal((app.match(/tagWatch\(\)\.unobserve\(b\)/g) || []).length, 2, "and let go of with the tag");
assert.match(app, /markerWatch \|\|=[\s\S]*?new ResizeObserver/, "the alert's marker too");
assert.doesNotMatch(app.slice(app.indexOf("function placeTags")), /b\._w = b\.offsetWidth/);
// (the other files a frame runs: the scene's size is kept by `viewSize`; none of its frame code reads the page)
for (const f of ["dist/scene/incident-view.mjs", "dist/scene/loose.mjs", "dist/incident-cards.mjs"])
  assert.doesNotMatch(
    readFileSync(f, "utf8"),
    /\.(offsetWidth|offsetHeight|clientWidth|clientHeight|getBoundingClientRect)\b/,
    f,
  );
assert.match(
  app,
  /function restartClass\(el, name\) \{\s*el\.classList\.remove\(name\);\s*requestAnimationFrame\(\(\) => el\.classList\.add\(name\)\);/,
);
for (const name of ["tier-up", "broken", "bump", "team-pop"])
  assert.ok(app.includes(`restartClass(`) && app.includes(`"${name}"`));

// 3) tags: one parsed template, cloned
assert.match(app, /tagTemplate\(\)\.cloneNode\(true\)/);
assert.equal(
  app.split('<div class="face"><span class="type-icon">').length - 1,
  1,
  "the tag's HTML is written once",
);

// 4) the bed, decoded before the shift: the engine on a stand-in context
{
  const audio = new PoolAudio();
  audio.ctx = { currentTime: 0 };
  audio.enabled = true;
  const asked = [];
  audio.buffer = (url) => (asked.push(url.replace(/^.*\/sfx\//, "")), Promise.resolve({ duration: 20 }));
  audio.warmBed("onsen");
  const v = venueSound("onsen");
  assert.ok(
    asked.some((u) => u.startsWith("amb-" + v.bed)),
    "the venue's bed is asked for",
  );
  if (v.swimmers)
    assert.ok(
      asked.some((u) => u.startsWith("amb-swimmers")),
      "and its swimmers' layer",
    );
  asked.length = 0;
  audio.warmBed("onsen");
  assert.equal(asked.length, 0, "asked once, not again");
}
assert.match(app, /audio\.warmBed\(/, "start() warms the bed");

// 5) the grain's layer is hidden at 0 (no layer to blend over the picture)
assert.match(app, /\$\("grain"\)\.hidden = /, "the grain's element is hidden when it is off");
// 6) the coach's prompt: `hidden` is written once a frame (not shown and hidden again), and the hidden map's clouds do not drift in a shift
{
  const ctx = app.slice(app.indexOf("function updateContext()"), app.indexOf("function clearBubbles()"));
  assert.equal((ctx.match(/putFlag\(\$\("coach-prompt"\)/g) || []).length, 1);
  assert.match(
    ctx,
    /if \(!active\) putFlag\(\$\("coach-prompt"\), "hidden", true\)/,
    "the prompt is hidden here only when nothing is active",
  );
  const css = readFileSync("dist/style.css", "utf8");
  assert.match(
    css,
    /body:not\(\.menu\) \.map-sky \{\s*animation-play-state: paused;\s*will-change: auto;/,
    "the map's clouds rest out of the menu",
  );
  const html = readFileSync("dist/index.html", "utf8");
  assert.ok(/id="grain"/.test(html));
}
// 7) the launch's wait for models and the crash log's saves wait for the page's idle moments
assert.match(
  readFileSync("desktop/preload.cjs", "utf8"),
  /requestIdleCallback\(look/,
  "the desktop app's save copy looks when the page is idle",
);
assert.match(
  readFileSync("dist/crashlog-hooks.mjs", "utf8"),
  /idle \? idle\(\(\) => fn\(\), \{ timeout: 250 \}\)/,
  "the crash log writes when the page is idle",
);
// 8) everything on the page that follows the coach or a person is placed inside the blended draw (between two ticks)
assert.match(
  app,
  /blended\(alpha, \(\) => \{\s*stage\("context", updateContext\);\s*stage\("alert", updateAlert\);/,
  "the E prompt and the alert follow the drawn body",
);
assert.match(app, /stage\("tags", updateBubbles\)/);
console.log(
  "HUD performance checks passed: stickers decoded and kept, no forced layout in play, tags cloned, the bed decoded before the shift, the grain's layer gone when off.",
);
