// The graphics plan (dist/gfx.mjs): how hard the game drives the graphics on a device. An iPad's Safari died 23 to 64 s into almost every
// shift with the graphics working flat out, so a touch device with WebKit draws fewer pixels and at most 60 frames a second, a governor
// lowers the resolution while the frames are slow, and a page that dies in the middle of a shift makes the next launch draw lighter.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  GFX_KEY,
  MAX_TIER,
  TIERS,
  isTouchWebKit,
  readGfx,
  bootGfx,
  markDrawing,
  resetGfx,
  graphicsPlan,
  Governor,
  QUALITY,
  QUALITY_CHOICES,
  qualityOf,
  readQuality,
  FrameWatch,
  lighterAdvice,
  readAdvice,
  writeAdvice,
  AUTO_KEY,
  AUTO,
  chooseAuto,
  readAuto,
  writeAuto,
  forgetAuto,
  cheapOf,
} from "./dist/gfx.mjs";
import { createRequire } from "node:module";

const IPAD =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.6.1 Safari/605.1.15";
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130 Mobile/15E148 Safari/604.1";
const ELECTRON_MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) PoolPanic/0.1.0 Chrome/152.0 Electron/44.0 Safari/537.36";
const WINDOWS =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141 Safari/537.36";

// 1) Which devices are touch devices with WebKit: an iPad (it says it is a Mac, with touch points), an iPhone in any browser. A Mac's
// Safari, the desktop app and Windows are not.
assert.ok(isTouchWebKit({ userAgent: IPAD, maxTouchPoints: 5 }), "an iPad");
assert.ok(isTouchWebKit({ userAgent: IPHONE, maxTouchPoints: 5 }), "an iPhone's Chrome is WebKit too");
assert.ok(!isTouchWebKit({ userAgent: IPAD, maxTouchPoints: 0 }), "a Mac's Safari");
assert.ok(!isTouchWebKit({ userAgent: ELECTRON_MAC, maxTouchPoints: 5 }), "the desktop app is Chromium");
assert.ok(!isTouchWebKit({ userAgent: WINDOWS, maxTouchPoints: 10 }), "a Windows touch screen");
assert.ok(!isTouchWebKit(), "nothing known");

// 2) The plan. Since 16 October 2026 (the creator: the browser's pixels back) an iPad draws at its quality's own ratio like any
// other device: 1.7 at Standard, no pixel budget, no governor. It still draws at most 60 frames a second.
{
  const ipad = graphicsPlan({ touch: true, deviceRatio: 2 });
  const r = ipad.ratio(1366, 892);
  assert.equal(r, 1.7, "the iPad's ratio is the quality's own");
  assert.equal(ipad.fpsCap, 60, "never more than 60 frames a second there");
  assert.ok(!ipad.govern, "no governor lowering it");
  assert.deepEqual(ipad.flags, [], "tier 0 turns nothing off");
  assert.equal(graphicsPlan({ touch: true, deviceRatio: 3 }).ratio(390, 844), 1.7);
  // A desktop is as it was: the screen's ratio, at most 1.7, no cap, no governor.
  // (26 December 2026: a desktop's Standard draws at most about 2.6 million pixels, sharpened up to the screen.)
  const desk = graphicsPlan({ deviceRatio: 2 });
  assert.equal(desk.ratio(1280, 720), 1.679);
  assert.ok(desk.ratio(1920, 1080) ** 2 * 1920 * 1080 <= 2.6e6 + 1, "Standard's pixel budget");
  assert.equal(graphicsPlan({ deviceRatio: 1 }).ratio(1920, 1080), 1);
  assert.equal(desk.fpsCap, 0);
  assert.ok(!desk.govern);
  // ?dpr wins and nothing changes it (the crash hunt's pixel-ratio test).
  // The desktop app draws the interface bigger on a big window (desktop/lib.cjs pageZoom): the 3D picture keeps the pixels it had, at every quality, and
  // the ratio follows the window from screen to screen (both are asked each time).
  for (const quality of ["low", "medium", "standard", "high", "ultra"])
    for (const [w, h, screen, zoom] of [
      [3840, 2160, 1, 2],
      [2560, 1440, 1, 1.33],
      [2560, 1440, 2, 1.33], // (a 5K screen)
      [3440, 1440, 1, 1.33],
    ]) {
      const drawn = (plan, big) => Math.round((w / big) * plan.ratio(w / big, h / big)),
        plain = drawn(graphicsPlan({ quality, deviceRatio: screen }), 1),
        zoomed = drawn(graphicsPlan({ quality, deviceRatio: () => screen * zoom, zoom: () => zoom }), zoom);
      assert.ok(
        Math.abs(plain - zoomed) <= 6,
        `${quality} ${w}x${h} at ${screen}: ${plain} and ${zoomed} pixels across`,
      );
    }
  {
    let screen = 1,
      zoom = 1;
    const plan = graphicsPlan({ deviceRatio: () => screen, zoom: () => zoom });
    assert.equal(plan.ratio(1280, 720), 1);
    screen = zoom = 2; // (full screen on a 4K screen)
    // (Standard's budget: a 4K screen is drawn at about 2.6 million pixels and sharpened up, 26 December 2026)
    assert.equal(plan.ratio(1920, 1080), 1.119, "Standard stops at its pixel budget");
    assert.equal(
      graphicsPlan({ quality: "high", deviceRatio: () => screen, zoom: () => zoom }).ratio(1920, 1080),
      2,
      "High: the screen's own",
    );
    assert.equal(graphicsPlan({ deviceRatio: () => undefined, zoom: () => undefined }).ratio(1280, 720), 1);
  }
  const fixed = graphicsPlan({ touch: true, deviceRatio: 2, dprCap: 1 });
  assert.equal(fixed.ratio(1366, 892), 1);
  assert.equal(fixed.ratio(1366, 892, 0.5), 1, "not even the governor");
  assert.ok(!fixed.govern);
  assert.ok(!graphicsPlan({ touch: true, testing: true }).govern, "a hunt or a trial is never governed");
  assert.equal(
    graphicsPlan({ deviceRatio: 2, dprCap: 0.2 }).ratio(100, 100),
    0.5,
    "never under half a pixel",
  );
  // The tiers: each turns off more, and draws fewer pixels.
  assert.equal(TIERS.length, MAX_TIER + 1);
  for (let t = 1; t <= MAX_TIER; t++) {
    for (const f of TIERS[t - 1].flags)
      assert.ok(TIERS[t].flags.includes(f), "tier " + t + " keeps " + f + " off");
    assert.ok(TIERS[t].flags.length > TIERS[t - 1].flags.length, "tier " + t + " turns off more");
    assert.ok(TIERS[t].pixels < TIERS[t - 1].pixels);
  }
  assert.deepEqual(TIERS[1].flags, ["noaa"]);
  assert.ok(TIERS[2].flags.includes("noshadow") && TIERS[3].flags.includes("noparticles"));
  assert.ok(!TIERS.some((t) => t.flags.includes("nomodels")), "no tier takes the new characters away");
  const tuningWords = readFileSync("dist/tuning.mjs", "utf8");
  for (const f of TIERS[MAX_TIER].flags)
    assert.ok(tuningWords.includes('"' + f + '"'), f + " is a switch tuning.mjs knows");
  // A tier (only the played crash hunt asks for one now) still draws lighter, and nothing is governed.
  assert.equal(graphicsPlan({ tier: 1, deviceRatio: 2 }).ratio(1920, 1080), 1.25);
  assert.equal(graphicsPlan({ tier: 2, deviceRatio: 2 }).ratio(1920, 1080), 1);
  assert.ok(!graphicsPlan({ tier: 1 }).govern);
  assert.equal(graphicsPlan({ tier: 9 }).tier, MAX_TIER, "a tier out of range is clamped");
}

// 3) The mark of a shift being drawn, and the launch after a page died with it.
{
  const store = new Map();
  const storage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };
  assert.deepEqual(readGfx(storage), { tier: 0, live: null, crashes: 0 }, "nothing stored: full graphics");
  assert.deepEqual(bootGfx(storage), { tier: 0, raised: false, died: false, crashes: 0 });
  markDrawing(storage, true, 1000);
  assert.deepEqual(readGfx(storage).live, { at: 1000 });
  markDrawing(storage, true, 2000);
  assert.deepEqual(readGfx(storage).live, { at: 1000 }, "marked once, not rewritten every frame");
  markDrawing(storage, false);
  assert.equal(readGfx(storage).live, null, "a shift put away (ended, hidden, closed) leaves no mark");
  assert.deepEqual(
    bootGfx(storage),
    { tier: 0, raised: false, died: false, crashes: 0 },
    "a clean page is not a crash",
  );
  // A page that died in a shift: down a tier, and the mark is gone.
  markDrawing(storage, true);
  assert.deepEqual(bootGfx(storage), { tier: 1, raised: true, died: true, crashes: 1 });
  assert.equal(readGfx(storage).live, null);
  assert.deepEqual(bootGfx(storage), { tier: 1, raised: false, died: false, crashes: 1 }, "the tier stays");
  // A crash hunt or a trial only clears the mark (its crashes are the point of it).
  markDrawing(storage, true);
  assert.deepEqual(bootGfx(storage, { count: false }), { tier: 1, raised: false, died: true, crashes: 1 });
  // Never past the last tier.
  for (let i = 0; i < 5; i++) {
    markDrawing(storage, true);
    bootGfx(storage);
  }
  assert.equal(readGfx(storage).tier, MAX_TIER);
  markDrawing(storage, true);
  assert.equal(bootGfx(storage).raised, false, "at the last tier there is nothing lighter");
  resetGfx(storage);
  assert.deepEqual(readGfx(storage), { tier: 0, live: null, crashes: 0 }, "?gfx=reset: full graphics again");
  // Damaged or unreadable storage is full graphics, and nothing throws.
  store.set(GFX_KEY, "{not json");
  assert.equal(readGfx(storage).tier, 0);
  const broken = {
    getItem() {
      throw new Error("private mode");
    },
    setItem() {
      throw new Error("quota");
    },
  };
  assert.deepEqual(bootGfx(broken), { tier: 0, raised: false, died: false, crashes: 0 });
  markDrawing(broken, true);
  markDrawing(null, true);
  assert.equal(bootGfx(null).tier, 0);
}

// 4) The governor: frames at 60 change nothing; two seconds of frames at 30 lower the scale; it only goes down, never under its floor;
// a hitch (a hidden page, a shader compiling) is not the frame rate.
{
  const g = new Governor();
  const run = (ms, seconds) => {
    const out = [];
    for (let i = 0; i < (seconds * 1000) / ms; i++) {
      const s = g.frame(ms);
      if (s !== null) out.push(s);
    }
    return out;
  };
  assert.deepEqual(run(1000 / 60, 10), [], "60 fps: nothing");
  assert.deepEqual(run(1000 / 50, 10), [], "50 fps: nothing");
  assert.deepEqual(run(1000 / 30, 2.1), [0.85], "30 fps for two seconds: down to 0.85");
  assert.equal(g.fps, 30);
  assert.deepEqual(run(1000 / 60, 10), [], "fast again: it stays down");
  assert.equal(g.scale, 0.85);
  const more = run(1000 / 25, 30);
  assert.ok(more.length >= 2 && more.every((s, i) => i === 0 || s < more[i - 1]), "goes down step by step");
  assert.equal(g.scale, 0.7, "never under its floor");
  assert.deepEqual(run(1000 / 25, 10), [], "at the floor: nothing more");
  const h = new Governor();
  for (let i = 0; i < 40; i++) assert.equal(h.frame(400), null, "a 400 ms hitch is not a frame");
  assert.equal(h.frame(0), null);
  assert.equal(h.frame(NaN), null);
  assert.equal(h.scale, 1);
}

// 5) The game uses it: the plan's flags reach the switches, the scene takes its pixel ratio from the plan, the frame loop caps, governs
// and marks the shift being drawn, a hidden or closed page puts the mark away, the log says the tier, and a test never counts.
{
  const app = readFileSync("dist/app.mjs", "utf8"),
    scene = readFileSync("dist/scene.mjs", "utf8");
  assert.match(app, /from "\.\/gfx\.mjs"/);
  assert.match(app, /bootGfx\(crashStorage, \{ count: !testing \}\)/, "a hunt's crash is not counted");
  assert.match(
    app,
    /const gfxTier = playHunt \? 2 : 0;/,
    "no crash tier any more (the creator, 16 October 2026); the played hunt keeps its tier-2 baseline",
  );
  assert.match(
    app,
    /\.\.\.graphicsPlan\(\{ tier: gfxTier, quality: gfxQuality, auto: gfxAuto \}\)\.flags/,
    "the tier's and the quality's switches go into the tuning",
  );
  assert.match(
    app,
    /const gfxQuality = testing \? "auto" : readQuality\(crashStorage\)/,
    "a hunt plays Auto",
  );
  assert.match(app, /function renderQuality\(\)/);
  assert.match(
    app,
    /if \(qualityPending\) return location\.reload\(\)/,
    "a new quality starts fresh on the menu",
  );
  assert.match(scene, /mapSize\.set\(shadowSize, shadowSize\)/, "the sun's shadow map follows the quality");
  assert.match(scene, /sharpenTextures\(\)/, "textures follow the quality's anisotropy");
  const page = readFileSync("dist/index.html", "utf8");
  for (const id of ["quality-buttons", "quality-note", "quality-reset"])
    assert.ok(page.includes(`id="${id}"`), id);
  assert.match(app, /dprCap: tuning\.number\("dpr", null\)/, "?dpr still wins");
  assert.match(app, /globalThis\.__poolGfx/);
  assert.match(app, /function governFrame/);
  assert.match(app, /markDrawing\(crashStorage, drawing\)/);
  assert.match(app, /addEventListener\("pagehide", putAway\)/);
  assert.match(app, /addEventListener\("visibilitychange", \(\) => document\.hidden && putAway\(\)\)/);
  // The cap: the device's (a touch WebKit) or Settings' "Limit frame rate", on by default (3 November 2026). Since 24 December 2026
  // it is counted in the screen's frames, not in milliseconds (pace.mjs, pace-check.mjs).
  assert.match(
    app,
    /frameLimit\.limit = !!\(gfx\.plan\.fpsCap \|\| frameCap\);\s*if \(!frameLimit\.frame\(t\)\)/,
  );
  assert.match(app, /frameCap = s\.cap60 === false \? 0 : 60;/);
  assert.match(app, /crashlog\.crumb\(\s*"gfx"/, "the log says the plan and every step of the governor");
  assert.match(app, /params\.get\("gfx"\) === "reset"\) resetGfx/);
  // Since 16 October 2026 a crash no longer lowers the graphics, so no toast may say it did; the log still says the page died.
  assert.doesNotMatch(app, /gfxBoot\.raised/, "no toast claims lighter graphics");
  assert.match(app, /gfxBoot\.died \?/, "the log says the last page died in a shift");
  assert.match(scene, /pixelRatio\(w, h\) \{/);
  assert.match(scene, /gfx\.plan\.ratio\(w, h, gfx\.scale\)/);
  assert.match(scene, /setPixelRatio\(this\.pixelRatio\(container\.clientWidth, container\.clientHeight\)\)/);
  // A device setting, not progress: it must not travel to another machine with the saves.
  assert.ok(!readFileSync("desktop/lib.cjs", "utf8").includes(GFX_KEY), "not mirrored to the saves file");
  assert.ok(GFX_KEY.startsWith("pool-panic."));
}

// 6) The quality levels a player can choose: five, each at least as sharp as the one before, two above Standard; Auto is Standard
// with the device's own care; a crash caps whatever was chosen.
{
  assert.deepEqual(
    QUALITY.map((q) => q.id),
    ["low", "medium", "standard", "high", "ultra"],
  );
  assert.deepEqual(QUALITY_CHOICES, ["auto", "low", "medium", "standard", "high", "ultra"]);
  for (let i = 1; i < QUALITY.length; i++)
    for (const key of ["ratio", "pixels", "shadow", "anisotropy"])
      assert.ok(
        QUALITY[i][key] >= QUALITY[i - 1][key],
        QUALITY[i].id + " is no less than " + QUALITY[i - 1].id + " in " + key,
      );
  assert.ok(
    QUALITY.filter((q) => q.ratio > qualityOf("standard").ratio).length >= 2,
    "at least two levels above Standard",
  );
  assert.equal(qualityOf("nonsense").id, "standard");
  for (const touch of [false, true]) {
    const auto = graphicsPlan({ touch, deviceRatio: 2 }),
      standard = graphicsPlan({ touch, deviceRatio: 2, quality: "standard" });
    assert.equal(auto.ratio(1366, 892), standard.ratio(1366, 892), "Auto is Standard");
    assert.equal(auto.shadow, 2048);
    assert.deepEqual(auto.flags, []);
  }
  const at = (quality, deviceRatio, w = 1920, h = 1080) => graphicsPlan({ quality, deviceRatio }).ratio(w, h);
  assert.equal(at("standard", 2, 1280, 720), 1.679);
  assert.equal(at("high", 2), 2, "High: the screen's full sharpness");
  assert.equal(at("ultra", 1), 1.5, "Ultra supersamples a 1080p screen");
  assert.ok(at("ultra", 2) * at("ultra", 2) * 1920 * 1080 <= 8.3e6 + 1, "Ultra stops at a 4K frame");
  assert.equal(at("high", 1), 1, "High never draws past the screen");
  assert.equal(graphicsPlan({ quality: "high" }).shadow, 3072);
  assert.ok(graphicsPlan({ quality: "ultra" }).anisotropy > graphicsPlan({ quality: "standard" }).anisotropy);
  const low = graphicsPlan({ quality: "low", deviceRatio: 2 });
  assert.ok(low.flags.includes("noaa") && low.flags.includes("noshadow") && low.shadow === 0);
  // Low draws at most 1.1 million pixels (24 December 2026): a 1366x768 laptop whole, a 1080p screen softer.
  assert.ok(low.ratio(1920, 1080) * low.ratio(1920, 1080) * 1920 * 1080 <= 1.1e6 + 1, "Low's pixel budget");
  assert.equal(low.ratio(1366, 768), 1, "a 1366x768 laptop is drawn whole at Low");
  assert.equal(at("standard", 1), 1, "a 1080p screen is drawn whole at Standard");
  assert.equal(
    graphicsPlan({ quality: "medium" }).shadowEvery,
    2,
    "Medium (and Standard) draw their shadows every second frame",
  );
  assert.equal(graphicsPlan({ quality: "standard" }).shadowEvery, 2);
  assert.equal(graphicsPlan({ quality: "high" }).shadowEvery, 1);
  assert.ok(graphicsPlan({ quality: "medium", deviceRatio: 2 }).flags.includes("noaa"));
  const capped = graphicsPlan({ quality: "ultra", tier: 1, deviceRatio: 2 });
  assert.ok(
    capped.ratio(1920, 1080) <= 1.25 && capped.flags.includes("noaa") && capped.shadow <= 2048,
    "a crash caps Ultra",
  );
  assert.equal(graphicsPlan({ quality: "ultra", tier: 2 }).shadow, 0);
  const store = (v) => ({ getItem: () => v });
  assert.equal(readQuality(store(JSON.stringify({ quality: "high", coachCam: true }))), "high");
  assert.equal(readQuality(store(JSON.stringify({ quality: "max" }))), "auto");
  assert.equal(readQuality(store("{broken")), "auto");
  assert.equal(readQuality(null), "auto");
}

// Every level draws no more pixels than the one above it, on every screen (a 1366x768 laptop to a retina 4K).
{
  const screens = [
    [1366, 768, 1],
    [1920, 1080, 1],
    [1920, 1080, 1.5],
    [1920, 1080, 2],
    [3840, 2160, 1],
    [3840, 2160, 2],
  ];
  for (const [w, h, dpr] of screens) {
    const drawn = ["low", "medium", "standard", "high", "ultra"].map(
      (quality) => (w * h * graphicsPlan({ quality, deviceRatio: dpr }).ratio(w, h) ** 2) / 1e6,
    );
    for (let i = 1; i < drawn.length; i++)
      assert.ok(drawn[i - 1] <= drawn[i] + 0.01, `${w}x${h} at ${dpr}: ${drawn.map((v) => v.toFixed(2))}`);
  }
}

// 26 December 2026: Auto picks a level from the menu's frame time, keeps it on this computer and lets go of it when the screen
// changes a lot; the cheaper ways of a level, which the address can say otherwise.
{
  // The measured card: a menu frame of 4.9 ms at 1.44 Mpx, and every pool within 12 ms at Standard.
  const weak = { at: "standard", drawn: 1.44e6 };
  assert.deepEqual(chooseAuto(4.9, { ...weak, full: 1.44e6 }), { level: "standard", pixels: 1.44e6 });
  // The same card on a 4K screen: Standard still, at the pixels it can draw in time, not at all of them.
  const wide = chooseAuto(4.9, { ...weak, full: 8.3e6 });
  assert.equal(wide.level, "standard");
  assert.ok(wide.pixels > 1.4e6 && wide.pixels < 1.7e6, "as sharp as it holds: " + wide.pixels);
  // A strong one: the screen's own sharpness first, High only where that is held too.
  assert.deepEqual(chooseAuto(1.2, { ...weak, full: 5.9e6 }), { level: "standard", pixels: 5.9e6 });
  assert.equal(chooseAuto(1.2, { ...weak, full: 2.07e6 }).level, "high");
  assert.equal(chooseAuto(0.4, { ...weak, full: 8.3e6 }).level, "high", "a big card on a 4K screen");
  // A weaker one: Medium, then Low.
  assert.equal(chooseAuto(7.5, { ...weak, full: 2.07e6 }).level, "medium");
  assert.equal(chooseAuto(20, { ...weak, full: 2.07e6 }).level, "low");
  assert.equal(chooseAuto(NaN).level, "standard");
  // Never a pool's frame past the limit by its own reckoning, on any screen, for any card it does not send to Low.
  for (const ms of [0.3, 0.8, 1.5, 3, 4.9, 6, 9])
    for (const full of [1.05e6, 2.07e6, 3.7e6, 5.9e6, 8.3e6]) {
      const c = chooseAuto(ms, { ...weak, full });
      if (c.level === "low" || c.level === "medium") continue;
      const frame = ((ms * AUTO.pool) / 1.44e6) * AUTO.cost[c.level] * (c.pixels ?? full);
      assert.ok(
        frame <= AUTO.frame * 1.001,
        `${ms} ms, ${full}: ${c.level} at ${c.pixels} is ${frame.toFixed(1)} ms`,
      );
    }
  // What it chose is what is drawn: Standard's own look at more pixels than Standard's budget.
  const sharp = graphicsPlan({ quality: "auto", auto: { level: "standard", pixels: 5.9e6 }, deviceRatio: 2 });
  assert.equal(sharp.level, "standard");
  assert.ok(1512 * 982 * sharp.ratio(1512, 982) ** 2 > 5.8e6, "a retina screen at its own sharpness");
  const plain = graphicsPlan({ quality: "standard", deviceRatio: 2 });
  assert.ok(1512 * 982 * plain.ratio(1512, 982) ** 2 <= 2.6e6, "Standard chosen by hand keeps its budget");
  const store = new Map();
  const storage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  assert.equal(readAuto(storage, 2e6), null);
  writeAuto(storage, { level: "low", ms: 30, screen: 2e6 });
  assert.equal(readAuto(storage, 2e6).level, "low");
  writeAuto(storage, { level: "medium", ms: 20, screen: 2e6 });
  assert.equal(readAuto(storage, 2.2e6).level, "medium");
  assert.equal(readAuto(storage, 8e6), null, "another screen: measured again");
  forgetAuto(storage);
  assert.equal(readAuto(storage, 2e6), null);
  assert.equal(graphicsPlan({ quality: "auto", auto: "medium" }).level, "medium");
  assert.equal(graphicsPlan({ quality: "high", auto: "medium" }).level, "high", "a chosen level is kept");
  assert.equal(AUTO_KEY, "pool-panic.gfxauto.v1");
  assert.ok(readFileSync("desktop/lib.cjs", "utf8").includes(AUTO_KEY), "this computer's, not the Cloud's");
  const std = cheapOf(qualityOf("standard").post);
  assert.ok(
    std.r11 && std.aa === "fxaa" && std.split && std.glow4 && std.pcf5 && std.waterLite && std.surfLite,
  );
  const high = cheapOf(qualityOf("high").post);
  assert.ok(high.r11 && high.split && !high.aa && !high.waterLite && !high.pcf5 && !high.lamps);
  const said = cheapOf(
    qualityOf("standard").post,
    (n) => ({ aa: "4", rt: "rgba16", water: "full", split: "0" })[n] || "",
    (n) => n === "split",
  );
  assert.ok(said.aa === "4" && !said.r11 && !said.waterLite && !said.split, "the address wins");
}

console.log(
  "Graphics quality: Auto, Low, Medium, Standard, High and Ultra, each sharper than the last, a crash capping any of them. " +
    "Graphics plan checks passed: an iPad and an iPhone told from a Mac, the desktop app and Windows; an iPad drawing at its quality's own ratio (no pixel budget, no governor) at most 60 times a second, a desktop as it was, ?dpr winning; four tiers each lighter than the last; the crash mark still kept for the log (the tier rules themselves kept for the played hunt); the governor lowering the resolution only on slow frames, step by step to its floor, never on a hitch; and the game wired to all of it.",
);

// 24 December 2026: the weak computer is told after a slow shift, never changed behind the player's back.
{
  const play = (watch, seconds, fps, hidden = false) => {
    for (let i = 0; i < seconds * fps; i++) watch.frame(1000 / fps, hidden);
  };
  const store = () => {
    const m = new Map();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
  };
  const slow = new FrameWatch();
  play(slow, 60, 34);
  const sSlow = slow.summary();
  assert.equal(sSlow.fps, 34);
  assert.ok(sSlow.windows >= 55 && sSlow.slow === sSlow.windows, "a shift at 34 a second: every window slow");
  // not the frame rate: hitches (a dialog, a shader building), a hidden window, and the 60 limit's own 60
  const fine = new FrameWatch();
  play(fine, 60, 60);
  for (let i = 0; i < 40; i++) fine.frame(900); // a laptop waking, a dialog
  play(fine, 30, 20, true); // hidden: nothing counted
  assert.equal(fine.summary().slow, 0, "hitches and a hidden page are not slow frames");
  const mixed = new FrameWatch();
  play(mixed, 30, 30);
  play(mixed, 30, 60);
  assert.equal(
    lighterAdvice({ summary: mixed.summary(), desktop: true }),
    null,
    "half a shift slow is not most of it",
  );
  const base = { summary: sSlow, level: "standard", desktop: true };
  const offer = lighterAdvice(base);
  assert.equal(offer.to, "medium");
  assert.equal(offer.text, "That shift ran at about 34 frames per second. Try lighter graphics?");
  assert.equal(lighterAdvice({ ...base, level: "high" }).to, "standard");
  assert.equal(lighterAdvice({ ...base, level: "low" }), null, "nothing lighter than Low");
  for (const no of [{ desktop: false }, { coop: true }, { replay: true }, { guided: true }, { hunt: true }])
    assert.equal(
      lighterAdvice({ ...base, ...no }),
      null,
      "only the desktop app, never " + Object.keys(no)[0],
    );
  assert.equal(
    lighterAdvice({ ...base, summary: { windows: 12, slow: 12, fps: 30 } }),
    null,
    "too short to say",
  );
  // once per level, never again after a keep
  const st = store();
  assert.equal(lighterAdvice({ ...base, state: readAdvice(st) }).to, "medium");
  writeAdvice(st, "standard", "shown");
  assert.equal(lighterAdvice({ ...base, state: readAdvice(st) }), null, "asked once for Standard");
  assert.equal(
    lighterAdvice({ ...base, level: "high", state: readAdvice(st) }).to,
    "standard",
    "High is another level",
  );
  writeAdvice(st, "high", "keep");
  assert.equal(
    lighterAdvice({ ...base, level: "ultra", state: readAdvice(st) }),
    null,
    "never again after a keep",
  );
  assert.equal(readAdvice(null).kept, false);
  // the desktop app: the save key, the card's switches and its log line
  const require = createRequire(import.meta.url);
  const lib = require("./desktop/lib.cjs");
  assert.ok(readFileSync("./desktop/lib.cjs", "utf8").includes('"pool-panic.gfxadvice.v1"'));
  assert.ok(
    lib.gpuSwitches("win32", {}).some(([n]) => n === "force_high_performance_gpu"),
    "Windows asks for the strong card",
  );
  assert.deepEqual(lib.gpuSwitches("darwin", {}), []);
  assert.deepEqual(lib.gpuSwitches("linux", {}), []);
  assert.deepEqual(lib.gpuSwitches("win32", { POOLPANIC_GPU: "default" }), []);
  const two = lib.describeGpus({
    gpuDevice: [
      { vendorString: "Intel", deviceString: "UHD Graphics 620", driverVersion: "31.0.101" },
      { active: true, vendorString: "NVIDIA", deviceString: "GeForce GTX 1650", driverVersion: "552.12" },
    ],
  });
  assert.match(two, /drawing with NVIDIA GeForce GTX 1650/);
  assert.match(two, /a second card exists: Intel UHD Graphics 620/);
  assert.match(lib.describeGpus({}), /no card reported/);
  const main = readFileSync("./desktop/main.cjs", "utf8");
  assert.match(main, /lib\.gpuSwitches\(process\.platform/);
  assert.match(main, /getGPUInfo\("complete"\)/);
  const appSrc = readFileSync("./dist/app.mjs", "utf8");
  assert.match(appSrc, /function offerHighlight\(\) \{\s*offerLighter\(\);/, "the results offer it");
  console.log("gfx-check: the lighter-graphics offer and the card's switches pass");
}
