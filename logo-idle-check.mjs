// The title logo's idle animation (24 December 2026, the creator: "a very subtle loop that will live in the main menu"):
//  1) every layer the geometry names exists, the whole set is small (<= 200 KB), and laid back it covers the still logo's box;
//  2) the menu's logo is the only place it runs: the shift's corner, the credits and the cinematics keep the still webp;
//  3) only `transform` and `opacity` are animated (the compositor does it): no layout, no paint, no filter in any idle keyframe;
//  4) Reduce motion is the still: `html.no-motion` (app.mjs, from Settings or the system) hides the layers and the module checks it;
//  5) nothing per frame: the module has no requestAnimationFrame and no timer loop.
import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync } from "node:fs";
import { ASPECT, PIECES } from "./dist/logo-idle-pieces.mjs";

const dir = "dist/assets/brand/logo-idle";
let bytes = 0;
for (const p of PIECES) {
  assert.ok(existsSync(`${dir}/${p.file}`), `layer ${p.file} exists`);
  bytes += statSync(`${dir}/${p.file}`).size;
  assert.ok(
    p.w > 0 && p.h > 0 && p.x >= 0 && p.y >= 0 && p.x + p.w <= 100.01 && p.y + p.h <= 100.01,
    `${p.name} lies inside the logo`,
  );
}
assert.ok(bytes <= 200 * 1024, `the layers weigh ${Math.round(bytes / 1024)} KB, at most 200`);
for (const n of ["sign-base", "sign-runner", "sign-whistle", "sign-top", "key-sign", "N1", "R1", "bang1"]) {
  assert.ok(
    PIECES.some((p) => p.name === n),
    `layer ${n}`,
  );
}
assert.ok(ASPECT > 0.3 && ASPECT < 0.6, "the logo's aspect");

const html = readFileSync("dist/index.html", "utf8");
const css = readFileSync("dist/style.css", "utf8");
const mod = readFileSync("dist/logo-idle.mjs", "utf8");
const app = readFileSync("dist/app.mjs", "utf8");
const title = readFileSync("dist/title.mjs", "utf8");

// 2) only the main menu: the module reaches for `.ts-brand` alone, and the other uses of the logo are plain pictures
assert.ok(mod.includes('querySelector(".ts-brand")'), "the idle logo lives in the menu's brand block");
for (const cls of ["brand-logo", "credits-logo", "cine-logo"]) {
  assert.ok(new RegExp(`<img class="${cls}"[^>]*logo\\.webp`).test(html), `${cls} stays the still webp`);
  assert.ok(!mod.includes(cls), `the idle module leaves ${cls} alone`);
}
assert.ok(title.includes("installLogoIdle"), "the menu installs it");

// 3) only transform and opacity in the idle keyframes
const block = css.slice(css.indexOf("The idle logo (logo-idle.mjs"));
assert.ok(block.length > 500, "the idle logo's rules are in style.css");
const frames = [...block.matchAll(/@keyframes (tsi-[\w-]+) \{([\s\S]*?)\n\}\n/g)];
assert.ok(frames.length >= 8, `keyframes found (${frames.length})`);
for (const [, name, body] of frames) {
  const props = new Set([...body.matchAll(/^\s+([a-z-]+):/gm)].map((m) => m[1]));
  for (const pr of props)
    assert.ok(
      ["transform", "opacity", "animation-timing-function"].includes(pr),
      `${name} animates only transform and opacity (found ${pr})`,
    );
}
assert.ok(
  !/animation:[^;]*(filter|width|height|left|top)/.test(block),
  "no animation names a layout property",
);

// 4) Reduce motion is the still
assert.ok(
  /\.no-motion \.ts-brand \.ts-idle\s*\{\s*display: none/.test(block),
  "the layers are hidden on Reduce motion",
);
assert.ok(
  app.includes('classList.toggle("no-motion", reducedMotion.matches)'),
  "app.mjs sets html.no-motion from Settings or the system",
);
assert.ok(
  mod.includes('contains("no-motion")') && mod.includes("MutationObserver"),
  "the module follows Reduce motion, also when it changes",
);

// 5) nothing per frame
assert.ok(!/requestAnimationFrame|setInterval/.test(mod), "no frame loop in the idle logo");
console.log(
  `logo-idle-check: ${PIECES.length} layers, ${Math.round(bytes / 1024)} KB, ${frames.length} keyframe sets: ok`,
);
