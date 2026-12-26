// How hard the game may drive the graphics on this device: the drawing surface's size, antialiasing, shadows, the character models,
// a frame-rate cap, and a governor that lowers the resolution when the frames slow down. Pure: no DOM; the storage is handed in.
//
// Why. An iPad's Safari killed the page 23 to 64 s into almost every shift it played (October 2026), with no error and the script's
// memory flat (11 MB of heap all shift long, measured in Chromium). What the device itself showed: the first-person hands layer, a
// second drawing pass and nothing else, was enough to kill it about 45 s into a shift (the crash hunt of October 3); and every shift
// that died had slowed to 32-46 frames a second, the graphics working flat out at a 2322×1516 surface, four times multisampled
// (about 148 MB). So on a touch device with Apple's WebKit the game draws fewer pixels to begin with (a budget of 2 million, no
// longer the screen's 1.7 pixels a point), never more than 60 frames a second (a 120 Hz iPad asked for twice the work), and lowers the
// resolution further while the frames are slow. And on any device, a page that dies in the middle of a shift makes the next launch
// draw with lighter graphics (a tier: no antialiasing, then no shadows, then no splashes and fewer pixels), so a crash is not met twice.

import { isWebKit } from "./tuning.mjs";

export const GFX_KEY = "pool-panic.gfx.v1";
export const MAX_TIER = 3;

// What each tier turns off, as the switches of tuning.mjs (the same words a crash hunt uses), and the most pixels it draws on a touch
// device with WebKit (a desktop keeps its own pixel ratio cap, below).
export const TIERS = [
  { flags: [], pixels: 2.0e6, ratio: 1.7, says: "full graphics" },
  { flags: ["noaa"], pixels: 1.4e6, ratio: 1.25, says: "no antialiasing, fewer pixels" },
  { flags: ["noaa", "noshadow"], pixels: 1.0e6, ratio: 1, says: "no antialiasing or shadows, fewer pixels" },
  // (Never the classic characters: the creator asked on 15 October 2026 that the game always show the new ones.)
  {
    flags: ["noaa", "noshadow", "noparticles"],
    pixels: 0.8e6,
    ratio: 1,
    says: "no antialiasing, shadows or splashes",
  },
];

// An iPad (which says it is a Mac, but has a touch screen), an iPhone or an iPod: every browser on them draws with Apple's WebKit.
export function isTouchWebKit({ userAgent = "", maxTouchPoints = 0 } = {}) {
  const ua = String(userAgent);
  return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && isWebKit(ua) && maxTouchPoints > 1);
}

const clampTier = (n) => Math.max(0, Math.min(MAX_TIER, Math.floor(Number(n) || 0)));

export function readGfx(storage) {
  try {
    const data = JSON.parse(storage?.getItem(GFX_KEY) || "{}");
    return { tier: clampTier(data.tier), live: data.live || null, crashes: Number(data.crashes) || 0 };
  } catch {
    return { tier: 0, live: null, crashes: 0 };
  }
}
function writeGfx(storage, data) {
  try {
    storage?.setItem(GFX_KEY, JSON.stringify(data));
  } catch {}
}

// At launch: a shift that was being drawn when the last page went away, and was never put away (the shift ended, the page was hidden
// or closed), is a page that died. Its device goes down a tier. `count: false` (a crash hunt, a trial) only clears the mark.
export function bootGfx(storage, { count = true } = {}) {
  const state = readGfx(storage);
  const died = !!state.live;
  const next = {
    tier: died && count ? clampTier(state.tier + 1) : state.tier,
    live: null,
    crashes: state.crashes + (died && count ? 1 : 0),
  };
  writeGfx(storage, next);
  return { tier: next.tier, raised: died && count && next.tier > state.tier, died, crashes: next.crashes };
}

// The mark a shift leaves while it is being drawn (`on`), taken away when it is put away (`off`).
export function markDrawing(storage, on, now = Date.now()) {
  const state = readGfx(storage);
  if (!!state.live === !!on) return;
  writeGfx(storage, { ...state, live: on ? { at: now } : null });
}

// Back to full graphics (a settings screen, or `?gfx=reset`).
export function resetGfx(storage) {
  writeGfx(storage, { tier: 0, live: null, crashes: 0 });
}

// The quality levels a player can choose (the Graphics row of Help). "auto" is Standard with this device's own care (the pixel
// budget and frame cap on a touch device with WebKit, the governor there and after a crash). `ratio` is the most drawing pixels a CSS
// pixel gets, `pixels` the most a frame may have (on a touch device always; on a desktop only Ultra, whose ratio goes past the
// screen's own: supersampling), `shadow` the sun's shadow map, `anisotropy` how sharp textures stay when seen at an angle.
// `post` is what the picture pipeline does at each level (scene/picture.mjs, the art pass), measured on a real card (26 December
// 2026: GitHub's Mac, about a good laptop's built-in graphics): `samples` the scene's multisampling or `aa` "fxaa" in its place,
// `ao` the taps of the soft contact shadows (0 = off), `glow` its levels (0 = off), `copy` the water's sight of what is behind it,
// `probe` the room's reflections. The cheaper ways: `r11` half-size pixels, `split` solid things resolved once, `glow4` the glow
// from a quarter down, `pcf5` a five-read soft shadow, `water`/`surf` "lite" fewer reads, `lamps` at most that many on a pixel.
export const QUALITY = [
  // Low draws at most 1.1 million pixels (`budget`: a 1366×768 laptop screen, 1.05 million, is drawn whole; a 1080p screen at
  // about 0.73 of its pixels, the one place the picture is softer, 24 December 2026): the weakest cards are fill-bound. Medium
  // updates its shadows every second frame (`shadowEvery`: a shadow a sixtieth of a second old is not seen, and the shadow pass,
  // half of a frame's triangles, is paid half as often).
  {
    id: "low",
    name: "Low",
    flags: ["noaa", "noshadow"],
    ratio: 1,
    pixels: 1.1e6,
    shadow: 0,
    anisotropy: 1,
    budget: true,
    post: { samples: 0, ao: 0, glow: 0, copy: false, probe: 0, water: "lite", surf: "lite", lamps: 8 },
  },
  {
    id: "medium",
    name: "Medium",
    flags: ["noaa"],
    ratio: 1.25,
    pixels: 1.3e6, // (a budget: always fewer than Standard's, on any screen)
    budget: true,
    shadow: 1024,
    anisotropy: 2,
    shadowEvery: 2,
    post: {
      samples: 0,
      aa: "fxaa",
      split: true,
      r11: true,
      glow4: true,
      pcf5: true,
      water: "lite",
      surf: "lite",
      lamps: 8,
      ao: 8,
      glow: 3,
      copy: true,
      probe: 128,
    },
  },
  {
    id: "standard",
    name: "Standard",
    flags: [],
    ratio: 1.7,
    pixels: 2.6e6,
    budget: true,
    shadow: 2048,
    anisotropy: 4,
    shadowEvery: 2, // (as Medium: the pass is 2 ms and more of every frame on the measured card)
    post: {
      samples: 0,
      aa: "fxaa",
      split: true,
      r11: true,
      glow4: true,
      pcf5: true,
      water: "lite",
      surf: "lite",
      lamps: 8,
      ao: 8,
      glow: 4,
      copy: true,
      probe: 256,
    },
  },
  {
    id: "high",
    name: "High",
    flags: [],
    ratio: 2,
    pixels: 3.2e6,
    shadow: 3072, // (nine weighted reads are soft enough; 4096 held 112 MB more)
    anisotropy: 8,
    post: { samples: 4, r11: true, split: true, ao: 12, glow: 5, copy: true, probe: 256 },
  },
  {
    id: "ultra",
    name: "Ultra",
    flags: [],
    ratio: 2.5,
    pixels: 8.3e6,
    shadow: 4096,
    anisotropy: 16,
    supersample: 1.5,
    post: { samples: 4, r11: true, split: true, ao: 12, glow: 5, copy: true, probe: 256 },
  },
];
export const QUALITY_CHOICES = ["auto", ...QUALITY.map((q) => q.id)];
export const qualityOf = (id) => QUALITY.find((q) => q.id === id) || QUALITY[2];
// The choice kept in the settings (`pool-panic.settings.v1`, a save the desktop app keeps), or "auto".
export function readQuality(storage) {
  try {
    const q = JSON.parse(storage?.getItem("pool-panic.settings.v1") || "{}").quality;
    return QUALITY_CHOICES.includes(q) ? q : "auto";
  } catch {
    return "auto";
  }
}

// What this device draws with: the chosen `quality`, capped by the crash `tier` (a tier is never undone by choosing more). `dprCap`
// is a pixel ratio the address asked for (`?dpr=1`): it wins, and nothing then changes it.
// `deviceRatio` and `zoom` may be functions, asked each time: a window goes to another screen, or full screen, while the game runs. `zoom` is how many
// times as big the desktop app draws the interface on a big window (desktop/lib.cjs pageZoom): a CSS pixel is that much bigger then, and gets that many
// more drawing pixels, so the 3D picture is the same with it and without.
const asked = (v) => (typeof v === "function" ? v() : v) || 1;
// ---- Auto (26 December 2026) ----------------------------------------------------------------------------------------------------
// While the menu stands on screen, once, the card's own time for a few frames is measured (scene.mjs measureFrame), and the best
// picture this card can hold at 60 frames a second in a POOL is worked out from it and remembered on this computer; measured again only when the
// screen's size changes a lot or Settings is set to Auto anew. Never during a shift. The menu's stage is lighter than any pool: on the measured card
// (GitHub's Mac, about as fast as a laptop's built-in graphics) a menu frame took 4.9 ms where the pools took 9 to 12, so a pool is `pool` menus at
// the dearest. `cost` is what a pixel costs at a level against Standard's. A frame is to stay under `frame` ms of the 16.7 there are: the
// rest is for a slower moment (a big splash, a busy deck). The pixels count as much as the level: a strong card draws Standard at
// the screen's own sharpness (`pixels`, in the place of the level's budget), and High only if it can hold that at full sharpness too.
export const AUTO_KEY = "pool-panic.gfxauto.v1";
export const AUTO = Object.freeze({
  frame: 12,
  pool: 2.3,
  cost: Object.freeze({ low: 0.6, medium: 0.92, standard: 1, high: 1.7, ultra: 1.7 }),
  least: 1.3e6, // the fewest pixels Standard is worth: under it Medium, which is cheaper a pixel, draws as many
});
// `ms`: a menu frame drawn at level `at` with `drawn` pixels; `full`: the pixels of the screen itself (at the ratio High allows).
export function chooseAuto(ms, { at = "standard", drawn = 1.44e6, full = drawn } = {}) {
  if (!(ms > 0) || !(drawn > 0)) return { level: "standard" };
  const pixel = (ms * AUTO.pool) / (AUTO.cost[at] || 1) / drawn, // the card's time for one pixel of a pool, at Standard
    holds = (level) => AUTO.frame / (pixel * AUTO.cost[level]); // the pixels it can draw in time
  if (holds("high") >= full) return { level: "high" };
  if (holds("standard") >= Math.min(full, AUTO.least))
    return { level: "standard", pixels: Math.round(Math.min(full, holds("standard"))) };
  // (Medium has a budget of its own; a card that holds two thirds of it still looks better there than at Low)
  if (holds("medium") >= Math.min(full, qualityOf("medium").pixels) * 0.67) return { level: "medium" };
  return { level: "low" };
}
// What was chosen on this computer ({ level, pixels, ms, screen }), if the screen (`screen`, its device pixels) is still about the size it
// was then; else null.
export function readAuto(storage, screen = 0) {
  try {
    const d = JSON.parse(storage?.getItem(AUTO_KEY) || "null");
    if (!d || !["low", "medium", "standard", "high"].includes(d.level)) return null;
    if (screen > 0 && d.screen > 0 && (screen > d.screen * 1.6 || screen < d.screen / 1.6)) return null;
    return d;
  } catch {
    return null;
  }
}
export function writeAuto(storage, data) {
  try {
    storage?.setItem(AUTO_KEY, JSON.stringify(data));
  } catch {}
}
export function forgetAuto(storage) {
  try {
    storage?.removeItem?.(AUTO_KEY);
  } catch {}
}
// The cheaper ways a level draws with, each of which the address can say otherwise for a trial (tuning.mjs): `text` gives an
// address's word, `has` whether it is there at all.
export function cheapOf(post = {}, text = () => "", has = () => false) {
  const word = (name, level, on) => (text(name) ? text(name) === on : !!level);
  return {
    r11: word("rt", post.r11, "r11"),
    aa: ["0", "2", "4", "fxaa"].includes(text("aa")) ? text("aa") : post.aa || "",
    split: has("split") ? text("split") !== "0" : !!post.split,
    glow4: word("glow", post.glow4, "4"),
    pcf5: word("pcf", post.pcf5, "5"),
    pcf1: text("pcf") === "1", // (a trial's only)
    waterLite: word("water", post.water === "lite", "lite"),
    surfLite: word("surf", post.surf === "lite", "lite"),
    lamps: Number(text("lamps")) || post.lamps || 0,
  };
}

export function graphicsPlan({
  tier = 0,
  touch = false,
  deviceRatio = 1,
  zoom = 1,
  dprCap = null,
  testing = false,
  quality = "auto",
  auto = null, // (what Auto chose for this computer: a level, or { level, pixels }: chooseAuto)
} = {}) {
  const t = TIERS[clampTier(tier)];
  const chosen = quality === "auto" ? (typeof auto === "string" ? { level: auto } : auto) : null;
  const q = qualityOf(quality === "auto" ? chosen?.level || "standard" : quality);
  const fixed = dprCap !== null && dprCap !== undefined;
  const crashed = clampTier(tier) > 0;
  // (Auto on a card that can: Standard at as many pixels as it holds in time, up to the ratio High allows)
  const sharper = chosen?.level === "standard" && chosen.pixels > 0 && !touch && !crashed ? chosen.pixels : 0;
  const maxRatio = crashed ? Math.min(q.ratio, t.ratio) : sharper ? qualityOf("high").ratio : q.ratio,
    maxPixels = crashed ? Math.min(q.pixels, t.pixels) : sharper || q.pixels;
  return {
    tier: clampTier(tier),
    quality: quality === "auto" ? "auto" : q.id,
    level: q.id,
    flags: [...new Set([...q.flags, ...t.flags])],
    says: quality === "auto" ? t.says : q.name + " quality" + (crashed ? ", " + t.says : ""),
    shadow:
      t.flags.includes("noshadow") || q.flags.includes("noshadow")
        ? 0
        : crashed
          ? Math.min(q.shadow, 2048)
          : q.shadow,
    anisotropy: crashed ? Math.min(q.anisotropy, 4) : q.anisotropy,
    // The picture pipeline's share (scene/picture.mjs); a crashed device loses it a piece at a time, as its tiers lose the rest.
    post: {
      ...q.post,
      samples: t.flags.includes("noaa") ? 0 : q.post.samples,
      ao: t.flags.includes("noshadow") ? 0 : q.post.ao,
      glow: t.flags.includes("noparticles") ? 0 : q.post.glow,
      copy: t.flags.includes("noparticles") ? false : q.post.copy,
      probe: t.flags.includes("noshadow") ? 0 : q.post.probe,
    },
    // The sun's shadow map is drawn every `shadowEvery` frames (1: every frame).
    shadowEvery: q.shadowEvery || 1,
    touch,
    // 60 frames a second at most on a touch WebKit device (a 120 Hz screen would ask for twice the drawing).
    fpsCap: touch ? 60 : 0,
    // The governor (lowering the resolution while frames are slow) is off since 16 October 2026: the creator asked for the browser's
    // pixels back, and the iPad crashed at every surface size it was given (README, "Unparked on 12 October 2026").
    govern: false,
    // The pixel ratio for a drawing surface of w×h CSS pixels, times the governor's scale.
    ratio(w, h, scale = 1) {
      const screen = asked(deviceRatio),
        big = asked(zoom);
      if (fixed) return Math.min(screen, Math.max(0.5, dprCap) * big);
      // Ultra draws more pixels than the screen has (supersampling); every other level at most the screen's own.
      let r = Math.min(maxRatio * big, screen * (crashed ? 1 : q.supersample || 1));
      // (Ultra's supersampling, Low and Standard have a budget, the picture then sharpened up to the screen; a touch device draws
      // Standard at its quality's own ratio like any other, the creator's, 16 October 2026.)
      const budgeted = q.supersample || q.id === "low" || (q.budget && !touch && !crashed);
      // (Ultra's budget caps its supersampling only: it never draws fewer than the screen's own, which is what High draws)
      const least = q.supersample && !crashed ? screen : 0;
      if (budgeted && w > 0 && h > 0) r = Math.min(r, Math.max(least, Math.sqrt(maxPixels / (w * h))));
      return Math.max(0.5 * big, Math.floor(r * scale * 1000) / 1000); // rounded down: never past a budget
    },
  };
}

// Lowers the resolution while the frames are slow: every `window` ms of frames drawn in a shift, if they came at fewer than `minFps`,
// the scale goes down by `step` (never under `floor`). It only goes down: a page that struggled once keeps the lighter surface.
export class Governor {
  constructor({ minFps = 45, window = 2000, step = 0.85, floor = 0.7 } = {}) {
    Object.assign(this, { minFps, window, step, floor });
    this.scale = 1;
    this.reset();
  }
  reset() {
    this.elapsed = 0;
    this.frames = 0;
  }
  // One frame `ms` long (between two drawn frames). Returns the new scale when it changes, else null.
  frame(ms) {
    if (!(ms > 0) || ms > 250) return null; // a hitch (a hidden page, a dialog, a shader compiling) is not the frame rate
    this.elapsed += ms;
    this.frames++;
    if (this.elapsed < this.window) return null;
    const fps = (this.frames * 1000) / this.elapsed;
    this.reset();
    this.fps = Math.round(fps);
    if (fps >= this.minFps || this.scale <= this.floor) return null;
    this.scale = Math.max(this.floor, +(this.scale * this.step).toFixed(3));
    return this.scale;
  }
}

// ---- A weak computer is told, after a shift, and never changed behind the player's back (24 December 2026) -------------------------
// The automatic resolution governor stays gone (16 October 2026). Instead the game keeps the rate its screen's frames came at while a
// shift was played, and when most of the shift ran under `SLOW_FPS` the results screen offers one lighter level, once per level; a
// "keep it" is never asked again. Nothing here touches a picture: the choice is the player's, made in Settings' own words.
export const SLOW_FPS = 45;
export const ADVICE_KEY = "pool-panic.gfxadvice.v1";

// Counts the screen's frames in windows of about a second. Fed the gap between two animation frames (what the screen delivered, so
// the game's own 60 limit and a 75 Hz screen's skipped draws do not read as slow). A gap over 250 ms (a dialog, a shader building,
// a hidden window, a laptop waking) is not the frame rate and is left out; so is anything while the page is hidden.
export class FrameWatch {
  constructor({ window = 1000, slow = SLOW_FPS, hitch = 250 } = {}) {
    Object.assign(this, { window, slow, hitch });
    this.reset();
  }
  reset() {
    this.elapsed = 0;
    this.frames = 0;
    this.rates = []; // the frames a second of every full window
  }
  frame(ms, hidden = false) {
    if (hidden || !(ms > 0) || ms > this.hitch) return;
    this.elapsed += ms;
    this.frames++;
    if (this.elapsed < this.window) return;
    this.rates.push((this.frames * 1000) / this.elapsed);
    this.elapsed = 0;
    this.frames = 0;
  }
  // What the shift's windows say: how many, how many were slow, and about what rate the slow ones ran at (their median).
  summary() {
    const slow = this.rates.filter((r) => r < this.slow).sort((a, b) => a - b);
    return {
      windows: this.rates.length,
      slow: slow.length,
      fps: slow.length ? Math.round(slow[Math.floor(slow.length / 2)]) : 0,
    };
  }
}

export function readAdvice(storage) {
  try {
    const d = JSON.parse(storage?.getItem(ADVICE_KEY) || "{}") || {};
    return {
      kept: !!d.kept,
      asked: Array.isArray(d.asked) ? d.asked.filter((x) => typeof x === "string") : [],
    };
  } catch {
    return { kept: false, asked: [] };
  }
}
// `answer`: "lighter" or "keep" ("keep" is for good); the level that was offered is counted as asked either way.
export function writeAdvice(storage, level, answer) {
  const state = readAdvice(storage);
  if (!state.asked.includes(level)) state.asked.push(level);
  if (answer === "keep") state.kept = true;
  try {
    storage?.setItem(ADVICE_KEY, JSON.stringify(state));
  } catch {}
  return state;
}

// The offer after a shift, or null. `level` is the level in use (Auto is Standard), `summary` the FrameWatch's. Only the desktop
// app, never in a crew's shared screens, a replay, the guided first shifts or a tester's hunt. A shift that ran slowly for most of
// its length (at least 20 windows of a second, 60% of them under SLOW_FPS) offers the next level down.
export function lighterAdvice({
  summary,
  level = "standard",
  desktop = false,
  coop = false,
  replay = false,
  guided = false,
  hunt = false,
  state = { kept: false, asked: [] },
} = {}) {
  if (!desktop || coop || replay || guided || hunt || state.kept || !summary) return null;
  if (summary.windows < 20 || summary.slow < summary.windows * 0.6) return null;
  const at = QUALITY.findIndex((q) => q.id === level);
  if (at <= 0 || state.asked.includes(level)) return null;
  const to = QUALITY[at - 1];
  return {
    from: level,
    to: to.id,
    fps: summary.fps,
    text: `That shift ran at about ${summary.fps} frames per second. Try lighter graphics?`,
    yes: "Lighter graphics",
    no: "Keep it as it is",
    done: `${to.name} it is. It switches when you are back on the menu.`,
  };
}
