// The power cut's failing lights, and the lightning in its dark, as pure functions of the shift's own time (24 December 2026).
// A VIEW matter: nothing here reads or changes the simulation. It is a file of its own so a check can sample the light at 60 Hz over a whole
// outage (flash-check.mjs) and count the flashes: nothing in the game may flash more than three times in any one second over a large part of
// the screen (WCAG 2.3.1, "three flashes or below threshold"), and the old flicker re-rolled eleven times a second.
//
//   flickerLevel(elapsed, severity, calm)   the light's multiplier (1 = normal) while the lights are failing; severity 0..1 grows as the
//                                           breaker's time runs out
//   flickerTicks(from, to, severity)        the moments the light drops in [from, to): the flicker's sound plays on them
//   lightningLevel(age, calm)               a strike's brightness `age` seconds after it hit (0 once it is over)
//
// The flicker is slow and uneven: a dip (a quick drop to 28 to 58% and back) at most once in every 0.6 s slot, none in some slots, its
// start jittered by up to 0.12 s, its length 0.07 to 0.21 s, its depth varying, so two dips are always 0.48 s apart or more: a pair of
// opposite changes is a flash, and a second holds two and a half at the very most. Reduce motion (Settings, or the system's) turns it into
// a slow, even fade, 3.2 s from bright to dim and back, which never flashes.
export const SLOT = 0.6;
export const JITTER = 0.12;
export const CALM_PERIOD = 3.2;

const hash = (n) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

// The dip in slot `n`, or null: when it starts, how long it lasts and how dark it gets.
function dipIn(n, severity) {
  if (n === 0) return { at: 0.05, length: 0.12, level: 0.4 }; // (the first stutter comes at once: the lights have started to fail)
  if (n < 0 || hash(n * 3.1 + 0.7) >= 0.45 + 0.4 * Math.max(0, Math.min(1, severity))) return null;
  return {
    at: n * SLOT + hash(n + 11) * JITTER,
    length: 0.07 + hash(n + 23) * 0.14,
    level: 0.28 + hash(n + 7) * 0.3,
  };
}

export function flickerLevel(elapsed, severity = 0, calm = false) {
  if (calm) {
    const s = 0.4 + 0.6 * Math.max(0, Math.min(1, severity));
    return 1 - 0.35 * s * (0.5 - 0.5 * Math.cos((2 * Math.PI * Math.max(0, elapsed)) / CALM_PERIOD));
  }
  const dip = dipIn(Math.floor(elapsed / SLOT), severity);
  return dip && elapsed >= dip.at && elapsed < dip.at + dip.length ? dip.level : 1;
}

export function flickerTicks(from, to, severity = 0) {
  const out = [];
  for (let n = Math.floor(Math.max(0, from) / SLOT); n * SLOT < to; n++) {
    const dip = dipIn(n, severity);
    if (dip && dip.at >= from && dip.at < to) out.push(dip.at);
  }
  return out;
}

// Lightning in the dark: a bright sky for a moment and then a fade. 0..1. Reduced motion has no strike: a slow swell and fade of a third of
// the brightness over 2.4 s instead (the sound of thunder stays).
export const STRIKE_LENGTH = 0.25; // seconds the normal flash takes to fade (it is hit at 1 and loses 4 a second)
export const CALM_STRIKE = 2.4;
export function lightningLevel(age, calm = false) {
  if (age < 0) return 0;
  if (calm) return age < CALM_STRIKE ? 0.33 * Math.sin((Math.PI * age) / CALM_STRIKE) : 0;
  return Math.max(0, 1 - 4 * age);
}
