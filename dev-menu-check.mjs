// The DEV menu (6 December 2026, dev-menu.mjs): TEMPORARY, on the main menu only in dev mode. Every pool in POOLS is a link, every
// challenge and incident link names a pool that exists (and, for a venue incident, one of its venues), and each forced incident
// really starts in a headless shift built the way the menu builds it (freePlayShift), through the simulation's own inputs.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  DEV_LINKS,
  DEV_INCIDENTS,
  FORCE_AT,
  FORCE_PATIENCE,
  devPools,
  forceStep,
  installDevMenu,
} from "./dist/dev-menu.mjs";
import { POOLS, FREE_LEVELS, VENUE_INCIDENTS, freePlayShift } from "./dist/week.mjs";
import { PoolSimulation } from "./dist/sim.mjs";
import { INPUTS } from "./dist/replay.mjs";
import { CoachBot } from "./check-bot.mjs";

const html = readFileSync("dist/index.html", "utf8"),
  app = readFileSync("dist/app.mjs", "utf8"),
  title = readFileSync("dist/title.mjs", "utf8");

// 1) The page: a DEV item on the menu, hidden until dev mode shows it; its window; a click outside is its back button.
assert.match(html, /<button id="ts-dev" class="ts-btn[^"]*" hidden>/, "the DEV item starts hidden");
assert.match(html, /<dialog\s+id="dev-dialog"/);
for (const id of ["dv-levels", "dv-pools", "dv-challenges", "dv-incidents", "dv-close"])
  assert.ok(html.includes(`id="${id}"`), id);
assert.match(title, /"dev-dialog": "#dv-close"/, "a click outside the window is its back button");
assert.match(
  app,
  /installDevMenu\(\{ \$, onPlay: startDev, dev: devMode \}\)/,
  "the app installs it with dev mode",
);
assert.match(app, /devUi\?\.sync\(\)/, "and shows or hides it when the settings change");
assert.match(app, /!dev &&\n\s*!tuning\.has\("nocine"\)/, "no intro cinematic for a shift from the DEV menu");

// 2) The window with a page stand-in: hidden without dev mode, shown with it; every pool a link.
function page() {
  const els = {};
  const el = (id) =>
    (els[id] ??= {
      id,
      hidden: id === "ts-dev",
      innerHTML: "",
      open: false,
      showModal() {
        this.open = true;
      },
      close() {
        this.open = false;
      },
      focus() {},
    });
  return { $: el, els };
}
const memory = new Map(),
  storage = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, String(v)) };
{
  let on = false;
  const played = [];
  const { $ } = page();
  const ui = installDevMenu({ $, storage, onPlay: (...a) => played.push(a), dev: () => on });
  assert.equal($("ts-dev").hidden, true, "no DEV item with dev mode off");
  ui.open();
  assert.equal($("dev-dialog").open, false, "and no window");
  on = true;
  ui.sync();
  assert.equal($("ts-dev").hidden, false, "the DEV item with dev mode on");
  ui.open();
  assert.equal($("dev-dialog").open, true);
  for (const id of Object.keys(POOLS))
    assert.ok($("dv-pools").innerHTML.includes(`data-pool="${id}"`), "every pool is listed: " + id);
  assert.equal(devPools().length, Object.keys(POOLS).length, "each once");
  assert.equal(($("dv-challenges").innerHTML.match(/data-link=/g) || []).length, DEV_LINKS.length);
  assert.equal(($("dv-incidents").innerHTML.match(/data-incident=/g) || []).length, DEV_INCIDENTS.length);
  // A difficulty picked is remembered; a venue starts at it, a challenge with its force.
  const click = (id, dataset) => $(id).onclick({ target: { closest: () => ({ dataset }) } });
  click("dv-levels", { level: "hard" });
  click("dv-pools", { pool: "dive" });
  assert.deepEqual(played.at(-1), ["dive", "hard", null]);
  assert.equal($("dev-dialog").open, false, "a link closes the window");
  const leakAt = DEV_LINKS.findIndex((c) => c.id === "leak");
  click("dv-challenges", { link: String(leakAt) });
  assert.deepEqual(
    played.at(-1),
    ["aquatic", "easy", { kind: "leak", at: 3 }],
    "The Leak: the Aquatic Centre, forced",
  );
  const again = page();
  installDevMenu({ $: again.$, storage, onPlay: () => {}, dev: () => true }).open();
  assert.match(
    again.$("dv-levels").innerHTML,
    /data-level="hard" aria-pressed="true"/,
    "the difficulty is remembered",
  );
  // Dev mode turned off with the window open: it goes.
  on = false;
  ui.open();
  ui.sync();
  assert.equal($("ts-dev").hidden, true);
}

// 3) Every link names a pool that exists, a difficulty that exists, and something the simulation can force through an input.
assert.ok(
  INPUTS.includes("triggerChaos") && INPUTS.includes("startCramp"),
  "forcing goes through recorded inputs",
);
const leak = DEV_LINKS.find((c) => c.id === "leak");
assert.ok(
  leak && leak.pool === "aquatic" && leak.force === "leak",
  "The Leak is a challenge at the Aquatic Centre",
);
assert.deepEqual(
  DEV_LINKS.filter((c) => c.force === "leak").map((c) => c.pool),
  ["aquatic", "disco", "senior"],
  "a Leak challenge for every pool with a plant room",
);
for (const c of [...DEV_LINKS, ...DEV_INCIDENTS]) {
  assert.ok(POOLS[c.pool], c.name + ": its pool exists");
  if (c.level)
    assert.ok(
      FREE_LEVELS.some((l) => l.id === c.level),
      c.name + ": its difficulty exists",
    );
  const venue = freePlayShift(c.pool, c.level || "easy", 1).config.venue;
  if (VENUE_INCIDENTS[c.force])
    assert.ok(VENUE_INCIDENTS[c.force].where(venue), c.name + ": one of its venues");
}

// 4) Each forced incident starts in a shift built as the menu builds it, a few seconds in (the leak: `sim.leak` leaking), with the
// coach bot sending the guests to the water (a cramp needs a swimmer).
for (const c of [...DEV_LINKS, ...DEV_INCIDENTS]) {
  const seed = 4242,
    shift = freePlayShift(c.pool, c.level || "easy", seed),
    bot = new CoachBot(shift.tier, seed, { config: shift.config, perks: shift.perks }),
    sim = bot.s,
    force = { kind: c.force, at: c.at ?? FORCE_AT };
  sim.start();
  let startedAt = null;
  for (let t = 0; t < (force.at + FORCE_PATIENCE + 1) * 60 && sim.status === "playing"; t++) {
    bot.manage();
    if (forceStep(sim, force)) startedAt = sim.time;
    bot.tickFrame();
    if (force.done) break;
  }
  assert.ok(force.ok, `${c.name} at the ${POOLS[c.pool].name}: forced`);
  assert.ok(startedAt >= force.at, c.name + ": not before its time");
  assert.ok(sim.met?.includes(c.force) || c.force === "cramp", c.name + ": met");
  if (c.force === "leak") assert.equal(sim.leak?.stage, "leaking", "the leak begins");
  if (c.force === "cramp") assert.ok(sim.rescue, "the cramp is a rescue");
}
// Nothing is forced twice, nor before its time, nor while the shift is not running.
{
  const shift = freePlayShift("aquatic", "easy", 9),
    sim = new PoolSimulation(shift.tier, 9, { config: shift.config }),
    force = { kind: "leak", at: 3 };
  assert.equal(forceStep(sim, force), false, "not before the shift runs");
  sim.start();
  assert.equal(forceStep(sim, force), false, "not before its time");
}

console.log(
  `dev-menu-check: ${Object.keys(POOLS).length} pools, ${DEV_LINKS.length} challenge(s), ${DEV_INCIDENTS.length} incidents forced`,
);
