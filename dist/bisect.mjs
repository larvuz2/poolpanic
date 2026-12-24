// The crash hunt: a plan of short tests, each with one suspect switched off (tuning.mjs), run one after another by
// the game itself on the device that crashes. A test that never finishes (the page died) counts as a crash; the state
// lives in storage so it survives the crash and the reload. Pure module: storage is passed in.
//
// Three plans: the main one takes the big parts of the game out one at a time; the hands plan (?bisect=hands) then looks
// inside the first-person hands layer, which the main plan found to be what crashed an iPad; the shift plan (?bisect=shift)
// plays one plain, natural shift in the overview per test, for the crash a played shift ended in about 45 seconds after the go
// (the playtest of 4 October: 46.4, 46.1, 44.0 and 43.4 s, on three levels, with the character models and the overview).

import { GAME_NAME } from "./name.mjs";
export const MAIN_PLAN = [
  { id: "control", label: "Everything on", flags: [] },
  { id: "nomodels", label: "Character models off (classic characters)", flags: ["nomodels"] },
  { id: "noshadow", label: "Shadows off", flags: ["noshadow"] },
  { id: "noparticles", label: "Splash particles off", flags: ["noparticles"] },
  { id: "nohands", label: "Hands layer off", flags: ["nohands"] },
  { id: "nohall", label: "Hall and roof hidden", flags: ["nohall"] },
  { id: "nolights", label: "Extra lights off", flags: ["nolights"] },
  { id: "nopoints", label: "Glow points off", flags: ["nopoints"] },
  { id: "noaa", label: "Antialiasing off", flags: ["noaa"] },
  { id: "overview", label: "Overview camera", flags: ["overview"] },
  { id: "safe", label: "All of them off", flags: ["safe"], combined: true },
];

// The hands are on in every test here (`hands` overrides the browser default of leaving them off); each test changes
// one thing about how they are drawn.
export const HANDS_PLAN = [
  { id: "control", label: "Hands as they are", flags: ["hands"] },
  { id: "handsnodepth", label: "No depth clear before the hands", flags: ["hands", "handsnodepth"] },
  { id: "handsnoenv", label: "Hands without the room's reflections", flags: ["hands", "handsnoenv"] },
  { id: "handsnotorch", label: "Hands without their own lights", flags: ["hands", "handsnotorch"] },
  { id: "handsbasic", label: "Hands with plain unlit colours", flags: ["hands", "handsbasic"] },
  { id: "handsinline", label: "Hands drawn in the room's own pass", flags: ["hands", "handsinline"] },
  { id: "nohands", label: "No hands (should survive)", flags: ["nohands"] },
];

// Every test is the overview and a plain shift played by a bot (it serves the swimmers: app.mjs `botPlay`); one big part of the game
// is taken out, or the pixels are cut. A `dpr=1` is a number for the switch of that name. The last test is the first again: a crash that comes once and not twice
// is a crash that cannot be hunted this way.
export const SHIFT_PLAN = [
  { id: "control", label: "Everything on", flags: ["overview"] },
  { id: "dpr1", label: "Pixel ratio 1 (a third of the pixels)", flags: ["overview", "dpr=1"] },
  { id: "norender", label: "3D scene updated, never drawn", flags: ["overview", "norender"] },
  { id: "nosync", label: "3D scene neither updated nor drawn", flags: ["overview", "nosync"] },
  { id: "nomodels", label: "Character models off (classic characters)", flags: ["overview", "nomodels"] },
  { id: "noshadow", label: "Shadows off", flags: ["overview", "noshadow"] },
  { id: "noaa", label: "Antialiasing off", flags: ["overview", "noaa"] },
  { id: "nohall", label: "Hall and roof hidden", flags: ["overview", "nohall"] },
  { id: "noparticles", label: "Splash particles off", flags: ["overview", "noparticles"] },
  { id: "nolights", label: "Extra lights off", flags: ["overview", "nolights"] },
  {
    id: "safe",
    label: "All of them off, pixel ratio 1",
    flags: ["overview", "safe", "dpr=1"],
    combined: true,
  },
  { id: "control2", label: "Everything on, again", flags: ["overview"], again: "control" },
];

// The played plan (?bisect=play), for the crash that a shift played by a person ended in about 40 to 46 s after the go, on an iPad
// (12 October 2026: three times in four minutes, at three sizes of drawing surface down to 12 MB, without antialiasing or
// shadows, so not the pixels). A hunt left alone never has what a played shift has: the touches, the sound (Safari starts it
// only after a tap) and the playtest's log. Here the player plays ordinary shifts and each test takes one suspect out; the
// graphics are those of the lightest crash so far (crash tier 2: no antialiasing or shadows, fewer pixels) in every test. A test
// is passed when a shift has been played PLAY_SECONDS with the page in front, and crashed when the page died in it.
export const PLAY_SECONDS = 62;
export const PLAY_PLAN = [
  { id: "control", label: "Light graphics, everything else on", flags: [] },
  { id: "nosound", label: "Sound off", flags: ["nosound"] },
  { id: "nomodels", label: "Classic characters (no models)", flags: ["nomodels"] },
  { id: "notags", label: "No tags over the swimmers", flags: ["notags"] },
  { id: "nolog", label: "Log saved and sent only every few seconds", flags: ["nolog"] },
  { id: "noparticles", label: "No splashes or sparkles", flags: ["noparticles"] },
  {
    id: "safe",
    label: "All of these off",
    flags: ["nosound", "nomodels", "notags", "nolog", "noparticles"],
    combined: true,
  },
];

// Bring the same steps to a plan: a saved state, what a page finding it does, and the words for the results.
export function createHunt({ key, plan }) {
  const fresh = () => ({ v: 1, step: 0, running: false, results: {} });
  const OUTCOMES = ["ok", "crashed", "unclear"];

  function load(storage) {
    try {
      const saved = JSON.parse(storage?.getItem(key) || "null");
      if (!saved || saved.v !== 1) return fresh();
      const results = {};
      for (const p of plan) if (OUTCOMES.includes(saved.results?.[p.id])) results[p.id] = saved.results[p.id];
      return {
        v: 1,
        step: Math.max(0, Math.min(plan.length, Math.floor(Number(saved.step)) || 0)),
        running: !!saved.running,
        results,
      };
    } catch {
      return fresh();
    }
  }
  function save(storage, state) {
    try {
      storage?.setItem(key, JSON.stringify(state));
    } catch {}
  }
  function clear(storage) {
    try {
      storage?.removeItem(key);
    } catch {}
  }
  const finished = (state) => state.step >= plan.length;
  const current = (state) => plan[state.step] || null;

  // A page is loading: a test that was left running never finished, so the page died in it.
  function resume(state) {
    if (state.running && !finished(state)) {
      state.results[plan[state.step].id] = "crashed";
      state.step++;
    }
    state.running = false;
    return state;
  }
  function begin(state) {
    state.running = true;
    return current(state);
  }
  function pass(state) {
    if (!state.running || finished(state)) return;
    state.results[plan[state.step].id] = "ok";
    state.running = false;
    state.step++;
  }
  // A test whose shift ended (or whose page was hidden) before it counted: not run yet, it starts again with the next shift.
  function abandon(state) {
    state.running = false;
  }
  // A test that could not be played through (the page was hidden or paused for too long) says nothing either way.
  function skip(state) {
    if (!state.running || finished(state)) return;
    state.results[plan[state.step].id] = "unclear";
    state.running = false;
    state.step++;
  }

  // What the results say, in words: one line per test and a verdict.
  function summary(state) {
    const lines = plan.map((p) => ({
        id: p.id,
        label: p.label,
        outcome: state.results[p.id] || (current(state)?.id === p.id ? "running" : "waiting"),
      })),
      r = state.results,
      saved = plan
        .filter((p) => p.id !== "control" && !p.combined && !p.again && r[p.id] === "ok")
        .map((p) => p.label),
      combined = plan.find((p) => p.combined),
      again = plan.find((p) => p.again),
      crashed = plan.filter((p) => r[p.id] === "crashed"),
      unclear = plan.filter((p) => r[p.id] === "unclear");
    let verdict = "";
    if (!finished(state)) verdict = "Still testing.";
    else if (r.control === "unclear")
      verdict =
        "The control run could not be played through (the page was hidden or paused); run the hunt again.";
    else if (!crashed.length)
      verdict =
        "Nothing crashed in this run, even with everything on. It may need a longer or different play; play a shift normally and send the report if it crashes.";
    else if (r.control === "crashed" && saved.length)
      verdict = "The crash went away with: " + saved.join(", ") + ". That is where to look.";
    else if (r.control === "crashed" && combined && r[combined.id] === "ok")
      verdict = "Only switching everything off avoided it, so it is a mix of causes.";
    else if (r.control === "crashed")
      verdict = "It crashed in every test, so it is not one of these switches.";
    else verdict = "The control run survived but another crashed; try again to see whether it repeats.";
    if (
      finished(state) &&
      again &&
      ["ok", "crashed"].includes(r[again.id]) &&
      r.control !== "unclear" &&
      r[again.id] !== r.control
    )
      verdict +=
        " The last test, the first one again, did not do what the first did: the crash does not come every time, so read the rest with care.";
    if (finished(state) && unclear.length)
      verdict += " Not played through (hidden or paused): " + unclear.map((p) => p.label).join(", ") + ".";
    return { lines, verdict };
  }

  function report(state, device = "") {
    const { lines, verdict } = summary(state);
    return [
      "# " + GAME_NAME + " crash hunt",
      device && "- **Device:** " + device,
      "",
      ...lines.map((l) => `- ${l.label} (${l.id}): **${l.outcome}**`),
      "",
      verdict,
    ]
      .filter((x) => x !== false && x !== "")
      .join("\n");
  }

  return {
    KEY: key,
    PLAN: plan,
    fresh,
    load,
    save,
    clear,
    finished,
    current,
    resume,
    begin,
    pass,
    skip,
    abandon,
    summary,
    report,
  };
}

export const main = createHunt({ key: "pool-panic.hunt.v1", plan: MAIN_PLAN });
export const hands = createHunt({ key: "pool-panic.hunt.hands.v1", plan: HANDS_PLAN });
export const shift = createHunt({ key: "pool-panic.hunt.shift.v1", plan: SHIFT_PLAN });
export const play = createHunt({ key: "pool-panic.hunt.play.v1", plan: PLAY_PLAN });

// The main plan's steps, as the plain functions the first version exported.
export const {
  KEY,
  PLAN,
  fresh,
  load,
  save,
  clear,
  finished,
  current,
  resume,
  begin,
  pass,
  skip,
  summary,
  report,
} = main;
