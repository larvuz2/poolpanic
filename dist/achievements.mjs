// Achievements: what the player has done, as one list that the game and Steam share. The ids are the achievements' API names in Steamworks
// (desktop/steam/achievements.md says what to type there). Pure logic with no DOM: the app tells it what happened (a save, a finished
// shift, the fund filled); it says what is newly done and remembers it, and the app shows it and tells the platform (platform.mjs).
// An achievement that is not in this list is ignored, so a saved file from a newer build cannot break an older one.

export const ACHIEVEMENTS = [
  // Shifts and stars
  { id: "FIRST_SHIFT", icon: "🏁", name: "Clocked in", text: "Finish your first shift." },
  { id: "FIRST_STAR", icon: "⭐", name: "Rising star", text: "Earn a star on a shift." },
  { id: "THREE_STARS", icon: "🌟", name: "Pool legend", text: "Earn all three stars on one shift." },
  {
    id: "STREAK_TOP",
    icon: "🔥",
    name: "Unstoppable, mostly",
    text: "Reach the UNSTOPPABLE streak in a shift: twelve good things in a row.",
  },
  {
    id: "FLAWLESS_SHIFT",
    icon: "✨",
    name: "Nothing to report",
    text: "Earn three stars in a shift with no accident in the water and nobody lost.",
  },
  // The run: weeks, dates and the season
  {
    id: "FIRST_DATE",
    icon: "🍦",
    name: "Pier pressure",
    text: "Fill the Date Fund in week one and take Marina for ice cream on the pier.",
  },
  {
    id: "OCEAN_FUND",
    icon: "🌊",
    name: "Beach bound",
    text: "Win the season finale at the Grand Gala Arena and take Marina on the ocean trip.",
    hidden: true,
  },
  {
    id: "DELUXE_DATE",
    icon: "💎",
    name: "Money to burn",
    text: "Fill the Date Fund to one and a half times its goal for a deluxe date.",
  },
  // What lasts across runs
  { id: "STAR_COLLECTOR", icon: "🌠", name: "Constellation", text: "Earn thirty stars in all." },
  { id: "POOL_CRAWL", icon: "🗺️", name: "Pool crawl", text: "Earn a star at ten different pools." },
  {
    id: "GOLD_STANDARD",
    icon: "🥇",
    name: "Gold standard",
    text: "Earn three stars at five different pools.",
  },
  // Incidents (the save the simulation reports when one is stopped or solved)
  { id: "RESCUE", icon: "🛟", name: "Lifeguard", text: "Rescue a swimmer with a cramp." },
  { id: "CLEANUP", icon: "🧽", name: "Spotless", text: "Clean up after an accident in the pool." },
  {
    id: "FISH_STOPPED",
    icon: "🪣",
    name: "Not on my watch",
    text: "Stop the fish kid before he reaches the edge.",
  },
  { id: "FISH_CAUGHT", icon: "🐟", name: "Gone fishing", text: "Net the fish that got loose in the pool." },
  { id: "DOG_OUT", icon: "🐶", name: "Good dog", text: "Lead the loose dog out of a door." },
  {
    id: "RED_CARD",
    icon: "🟥",
    name: "Red card",
    text: "Red-card a cannonball man before he reaches the edge.",
  },
  { id: "KAREN_CALMED", icon: "😌", name: "Customer service", text: "Calm Karen down." },
  { id: "BREAKER", icon: "⚡", name: "Lights on", text: "Reset the breaker before the lights go out." },
  {
    id: "LOCAL_KNOWLEDGE",
    icon: "🦈",
    name: "Local knowledge",
    text: "Solve a trouble only some pools have: a shark, a leak, a massage, a snow monkey, a selfie.",
  },
];

// The numbers behind the run's achievements (what the game's own rules call them).
export const STREAK_GOAL = 12; // the UNSTOPPABLE tier (sim.mjs STREAK_TIERS)
export const STARS_GOAL = 30;
export const POOLS_STARRED = 10;
export const POOLS_GOLD = 5;

// The simulation's `save` kinds that earn one. (A pool's own trouble: the shark, the leak, the massage, the influencer's and the
// rooftop's selfies, the snow monkey, the trampoline's patched swimmer, a swimmer helped out of the waves or off the ship's slope.)
const SAVES = {
  rescue: "RESCUE",
  cleanup: "CLEANUP",
  "fish-stopped": "FISH_STOPPED",
  "fish-caught": "FISH_CAUGHT",
  "dog-out": "DOG_OUT",
  "red-card": "RED_CARD",
  karen: "KAREN_CALMED",
  breaker: "BREAKER",
  shark: "LOCAL_KNOWLEDGE",
  leak: "LOCAL_KNOWLEDGE",
  massage: "LOCAL_KNOWLEDGE",
  influencer: "LOCAL_KNOWLEDGE",
  "selfie-stopped": "LOCAL_KNOWLEDGE",
  "monkey-out": "LOCAL_KNOWLEDGE",
  healed: "LOCAL_KNOWLEDGE",
  hauled: "LOCAL_KNOWLEDGE",
};

const KNOWN = new Set(ACHIEVEMENTS.map((a) => a.id));

export class Achievements {
  // `unlocked`: the ids kept from before. `remember(list)` keeps the new list. `announce(achievement)` shows a new one to the player and
  // hands it to the platform.
  constructor({ unlocked = [], remember = () => {}, announce = () => {} } = {}) {
    this.done = new Set((Array.isArray(unlocked) ? unlocked : []).filter((id) => KNOWN.has(id)));
    this.remember = remember;
    this.announce = announce;
    // A shift that must earn nothing (the DEV menu's forced incident, a recorded shift played back): the app sets it per shift.
    this.muted = false;
  }
  has(id) {
    return this.done.has(id);
  }
  // Returns whether it is new.
  unlock(id) {
    if (this.muted || !KNOWN.has(id) || this.done.has(id)) return false;
    this.done.add(id);
    this.remember([...this.done]);
    this.announce(ACHIEVEMENTS.find((a) => a.id === id));
    return true;
  }
  // The simulation reported a save of this kind.
  save(kind) {
    return SAVES[kind] ? this.unlock(SAVES[kind]) : false;
  }
  // A shift (or a drill) just ended with `stars` stars; `summary` is the simulation's summary of it (the best streak, the accidents,
  // the guests lost). A guided lesson (`lesson`) counts as a shift and as a first star, but not as a feat.
  shift({ stars = 0, drill = false, lesson = false, summary = {} } = {}) {
    this.unlock("FIRST_SHIFT");
    if (drill) return;
    if (stars >= 1) this.unlock("FIRST_STAR");
    if (lesson) return;
    if (stars >= 3) this.unlock("THREE_STARS");
    if ((summary.bestStreak || 0) >= STREAK_GOAL) this.unlock("STREAK_TOP");
    if (stars >= 3 && !summary.catastrophes && !summary.lost) this.unlock("FLAWLESS_SHIFT");
  }
  // A shift of the week just ended: `res` is what finishShift (week.mjs) returned, `save` the week's save after it.
  week(res, save = {}) {
    if (!res) return;
    if (res.won) {
      if (res.chapter?.id === 1) this.unlock("FIRST_DATE");
      if (res.chapter?.date?.id === "ocean" && !res.chapter.heat) this.unlock("OCEAN_FUND");
      if (res.deluxeDate) this.unlock("DELUXE_DATE");
    }
    if ((save.stars || 0) >= STARS_GOAL) this.unlock("STAR_COLLECTOR");
    const best = Object.values(save.best || {}).map((n) => Number(n) || 0);
    if (best.filter((n) => n >= 1).length >= POOLS_STARRED) this.unlock("POOL_CRAWL");
    if (best.filter((n) => n >= 3).length >= POOLS_GOLD) this.unlock("GOLD_STANDARD");
  }
  // Every achievement with whether it is done, for a list in the game.
  list() {
    return ACHIEVEMENTS.map((a) => ({ ...a, done: this.done.has(a.id) }));
  }
  // Tell the platform about all of them again (Steam keeps the first time): a player who earned some before the game was on Steam, or
  // while Steam was not running, has them there from now on.
  replay(announceToPlatform) {
    for (const id of this.done) announceToPlatform(id);
  }
}
