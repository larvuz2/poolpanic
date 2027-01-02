// The page's side of moving the stations (2 January 2027, layout.mjs, scene/station-drag.mjs): the hand's way into the shift, the
// arrangement kept for each pool in the week's save (`save.layouts`), the pause menu's "Put the stations back", and the one
// hint a player is given. A guided shift and a co-op shift start as drawn and remember nothing; a replay writes nothing.
import { movables, placeOf } from "./layout.mjs";
import { prepareRunnerLap } from "./incidents/runner.mjs";
import { roamSpots } from "./incidents/dog.mjs";

const FAR = 8; // metres the coach has to walk to a station before the hint
const TIP_SECONDS = 9;

export function installStations({ $, sim, mode, coop, shift, ui, sound, idle }) {
  const save = () => ui()?.save;
  const remembers = () => !coop() && mode() !== "replay" && !shift()?.guided && !!shift();
  const pool = () => sim().venue.id;
  let goal = null,
    far = false,
    tip = 0;

  function keep(places) {
    const s = save();
    if (!s || !remembers()) return;
    (s.layouts ||= {})[pool()] = { ...s.layouts[pool()], ...places };
    s.dragTip = true;
    ui().persist();
  }
  function forget() {
    const s = save();
    if (!s?.layouts?.[pool()] || !remembers()) return;
    delete s.layouts[pool()];
    ui().persist();
  }
  // A moved station makes a new plan: what the incidents keep per plan (the runner's lap, the dog's places) is worked out again
  // in the page's idle time, a few milliseconds at a time, never in the frame a guest arrives in.
  function prepare() {
    const plan = sim().venue;
    const step = () => {
      if (sim()?.venue !== plan) return;
      if (!prepareRunnerLap(plan)) idle(step, 200);
      else idle(() => sim()?.venue === plan && roamSpots(sim()), 200);
    };
    idle(step, 200);
  }
  function hide() {
    tip = 0;
    if (!$("drag-tip").hidden) $("drag-tip").hidden = true;
  }
  // Is the coach's goal a station, and a long walk away?
  function longWalk(s, g) {
    const c = s.coach;
    if (Math.hypot(g.x - c.x, g.z - c.z) < FAR) return false;
    return movables(s.venue).some((item) => {
      const p = placeOf(s.venue, item.key);
      return Math.hypot(g.x - p.x, g.z - p.z) < 1.5;
    });
  }

  return {
    // For world.drag (scene.mjs).
    drag: {
      sim,
      // (at every moment of play, a closed pool too: that is when the chlorine or the net is wanted nearer. Not while the coach
      // is down in the plant room: the camera is not on the deck.)
      allowed: () =>
        !!sim() && (mode() === "playing" || (mode() === "countdown" && !coop())) && !sim().coach?.below,
      move(key, x, z) {
        hide();
        sim().moveStation(key, x, z);
      },
      sound,
    },
    // A shift about to start, with the pool arranged as it was left.
    dress(week) {
      goal = null;
      hide();
      if (!week || coop() || week.guided) return week;
      const layout = save()?.layouts?.[week.config.venue || "club"];
      return layout ? { ...week, config: { ...week.config, layout } } : week;
    },
    // The simulation's events.
    event(e) {
      if (e.type === "station-moved") keep({ [e.key]: { x: e.x, z: e.z } });
      else if (e.type === "stations-reset") forget();
      else return;
      prepare();
    },
    // Every frame of a shift.
    frame(dt) {
      const s = sim(),
        g = s.coach?.goal || null;
      if (tip && (tip -= dt) <= 0) hide();
      if (g === goal) return;
      // (said once the long walk is done, not while it is under way)
      const done = far && !g;
      goal = g;
      far = !!g && longWalk(s, g);
      const saved = save();
      if (!done || !saved || saved.dragTip || !remembers() || s.config.tutorial) return;
      saved.dragTip = true;
      ui().persist();
      tip = TIP_SECONDS;
      $("drag-tip").hidden = false;
    },
    pauseMenu() {
      $("reset-stations").hidden = !sim()?.venue.places;
    },
    reset() {
      sim().resetStations();
      forget();
      $("reset-stations").hidden = true;
    },
  };
}
