// The DEV menu (6 December 2026, the creator: "a temporary menu option there called Dev, and I can see all of the venues… I just
// need to click something and play the level so I can test it out"). TEMPORARY: it is on the main menu only while dev mode is on
// (dev.mjs `DEV_DEFAULT`), so turning dev mode off for the Steam release takes it away with nothing more to do.
//
// A window of plain links, each starting a free-play shift at once (week.mjs `freePlayShift`, no day screen, no intro cinematic):
// every pool in POOLS, the challenges (sub-levels: DEV_LINKS) and the incidents (DEV_INCIDENTS), each forced a few seconds in.
// Forcing goes through the simulation's own inputs (`triggerChaos`, `startCramp`, replay.mjs INPUTS), as the playtest panel's
// triggers do, so the shift's recording replays it and nothing about the simulation changes.
import { POOLS, FREE_LEVELS, freeLevel, LADDER, FINALE_POOL } from "./week.mjs";

// The challenges: a sub-level of a venue, started with what makes it happen forced. A new one is ONE line here:
//   { id, name, pool (a POOLS id), level (a FREE_LEVELS id), force (a key `triggerChaos` knows, or "cramp"), at (seconds), note }
export const DEV_LINKS = [
  {
    id: "leak",
    name: "The Leak",
    pool: "aquatic",
    level: "easy",
    force: "leak",
    at: 3,
    note: "Aquatic Centre · the first plant room",
  },
  {
    id: "leak-disco",
    name: "The Leak: Aqua Disco",
    pool: "disco",
    level: "easy",
    force: "leak",
    at: 3,
    note: "Aqua Disco · its own plant room",
  },
  {
    id: "leak-senior",
    name: "The Leak: Senior Aqua Fit",
    pool: "senior",
    level: "easy",
    force: "leak",
    at: 3,
    note: "Senior Aqua Fit · its own plant room",
  },
  {
    id: "furnace",
    name: "The Furnace",
    pool: "onsen",
    level: "easy",
    force: "furnace",
    at: 3,
    note: "Mountain Hot Springs · the furnace room",
  },
];

// One link per incident the playtest panel can start (app.mjs TRIGGERS), at a pool where it can happen: the five every pool has
// at the Community Pool, a venue incident at one of its venues (week.mjs VENUE_INCIDENTS `where`).
export const DEV_INCIDENTS = [
  { force: "cramp", name: "Cramp rescue", icon: "🛟", pool: "club" },
  { force: "dog", name: "Loose dog", icon: "🐶", pool: "club" },
  { force: "fish", name: "Fish kid", icon: "🐟", pool: "club" },
  { force: "carl", name: "Cannonball man", icon: "💣", pool: "club" },
  { force: "outage", name: "Power cut", icon: "⚡", pool: "club" },
  { force: "karen", name: "Karen", icon: "😡", pool: "club" },
  { force: "runner", name: "Runner", icon: "🏃", pool: "club" },
  { force: "asks", name: "High ten, nervous guest", icon: "🙌", pool: "club" },
  { force: "massage", name: "Massage", icon: "💆", pool: "lagoon" },
  { force: "influencer", name: "Influencer", icon: "🤳", pool: "wave" },
  { force: "shark", name: "Shark sighting", icon: "🦈", pool: "beach" },
  { force: "leak", name: "The leak", icon: "💧", pool: "aquatic" },
  { force: "furnace", name: "The furnace", icon: "🔥", pool: "onsen" },
];

// How long a forced incident waits for its moment (another incident, a rescue, nobody swimming yet) before it gives up.
export const FORCE_AT = 3;
export const FORCE_PATIENCE = 60;

// Every pool, the ladder's order then the rest (the finale): all of POOLS, whatever the save has opened.
export function devPools() {
  const order = [...LADDER, FINALE_POOL, ...Object.keys(POOLS)];
  return [...new Set(order)].filter((id) => POOLS[id]);
}

// A swimmer a cramp can take now (the playtest panel's choice too, app.mjs): from level 2, nothing else going on.
export function crampCandidate(sim) {
  return sim.level >= 2 && !sim.rescue && !sim.cleanup
    ? sim.people.find(
        (p) =>
          p.status === "swim" &&
          !p.problem &&
          !p.sick &&
          !p.crampDone &&
          // (At the Lazy River: a rider in sight, away from the cave and the tunnel.)
          (sim.venue.river
            ? !p.away && p.s > sim.venue.river.start + 4 && p.s < sim.venue.river.end - 4
            : Math.abs(p.z) < 5.6),
      )
    : null;
}
// Why the forced incident cannot start this tick ("" when it can). Read only: nothing is recorded until it can.
export function forceBlocker(sim, kind) {
  if (kind === "cramp") return crampCandidate(sim) ? "" : "nobody to cramp";
  const system = sim.system(kind);
  if (!system || typeof system.start !== "function") return "no such incident here";
  return sim.chaosBlocker(system);
}
// One tick of a forced incident (`force`: { kind, at, held }), called before `sim.tick`. Starts it once, the first tick from
// `at` it can start, through the simulation's inputs; gives up after FORCE_PATIENCE s. Returns true on the tick it started.
export function forceStep(sim, force) {
  if (!force || force.done || force.held || sim.status !== "playing" || sim.time < force.at) return false;
  if (sim.time > force.at + FORCE_PATIENCE) {
    force.done = true;
    force.ok = false;
    return false;
  }
  if (forceBlocker(sim, force.kind)) return false;
  force.done = true;
  force.ok = force.kind === "cramp" ? !!sim.startCramp(crampCandidate(sim)) : !!sim.triggerChaos(force.kind);
  return force.ok;
}

const KEY = "pool-panic.devmenu.v1";
const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// The window. `onPlay(pool, level, { force, at })` starts the shift.
export function installDevMenu({ $, storage = globalThis.localStorage, onPlay, dev = () => false }) {
  let level = "easy";
  try {
    level = freeLevel(JSON.parse(storage?.getItem(KEY) || "{}")?.level).id;
  } catch {}
  const link = (attrs, icon, name, note = "") =>
    `<button class="dv-link" ${attrs}><i aria-hidden="true">${icon}</i><strong>${esc(name)}</strong>${note ? `<span>${esc(note)}</span>` : ""}</button>`;
  function render() {
    $("dv-levels").innerHTML = FREE_LEVELS.map(
      (l) =>
        `<button class="fp-diff${l.id === level ? " on" : ""}" data-level="${l.id}" aria-pressed="${l.id === level}">${l.name}</button>`,
    ).join("");
    $("dv-pools").innerHTML = devPools()
      .map((id) => link(`data-pool="${id}"`, POOLS[id].icon, POOLS[id].name))
      .join("");
    $("dv-challenges").innerHTML = DEV_LINKS.map((c, i) =>
      link(`data-link="${i}"`, "🧪", c.name, c.note || POOLS[c.pool].name),
    ).join("");
    $("dv-incidents").innerHTML = DEV_INCIDENTS.map((c, i) =>
      link(`data-incident="${i}"`, c.icon, c.name, POOLS[c.pool].name),
    ).join("");
  }
  // (only in dev mode: app.mjs calls this whenever the settings change)
  function sync() {
    $("ts-dev").hidden = !dev();
    if (!dev() && $("dev-dialog").open) $("dev-dialog").close();
  }
  function open() {
    if (!dev()) return;
    render();
    if (!$("dev-dialog").open) $("dev-dialog").showModal();
    $("dev-dialog").focus();
  }
  $("dv-levels").onclick = (e) => {
    const b = e.target.closest("[data-level]");
    if (!b) return;
    level = b.dataset.level;
    try {
      storage?.setItem(KEY, JSON.stringify({ level }));
    } catch {}
    render();
  };
  const go = (pool, lvl, force = null) => {
    $("dev-dialog").close();
    onPlay(pool, lvl, force);
  };
  $("dv-pools").onclick = (e) => {
    const b = e.target.closest("[data-pool]");
    if (b) go(b.dataset.pool, level);
  };
  $("dv-challenges").onclick = (e) => {
    const c = DEV_LINKS[e.target.closest("[data-link]")?.dataset.link];
    if (c) go(c.pool, c.level || level, { kind: c.force, at: c.at ?? FORCE_AT });
  };
  $("dv-incidents").onclick = (e) => {
    const c = DEV_INCIDENTS[e.target.closest("[data-incident]")?.dataset.incident];
    if (c) go(c.pool, level, { kind: c.force, at: FORCE_AT });
  };
  $("dv-close").onclick = () => $("dev-dialog").close();
  $("ts-dev").onclick = open;
  sync();
  return { open, sync };
}
