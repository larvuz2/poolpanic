// Where the tags go when they would cover each other (2 January 2027: the tags grew, and a line of eight waiting guests or
// sixteen kids must still be read). app.mjs placeTags asks for one place per tag, the most important first; each takes the free
// place nearest over or beside its own guest (never over their face). When two would touch, the word goes first and the picture
// stays; only then does the tag move farther off. Where it can, a tag also stands clear of the other guests, so a line of them
// is not hidden under its own tags.
// Nothing here reads the page, and nothing is made while a shift runs.

// The places tried, in tag widths and heights from the one straight over the guest (up is negative). Beside the guest's head
// comes before farther up: a line of guests then wears its tags in a row along it, each by its own.
const SPOTS = [
  [0, 0],
  [0, -1],
  [-1.05, 0.4],
  [1.05, 0.4],
  [-0.55, 0],
  [0.55, 0],
  [-1.05, -0.5],
  [1.05, -0.5],
  [-0.6, -1],
  [0.6, -1],
  [-2.1, 0.4], // (a tag without its word is narrow: it may have to step past a wide one)
  [2.1, 0.4],
  [0, -2],
];
const GAP = 2, // px between two tags
  STICK = 7, // px more room a tag wants before it moves back (so it does not hop to and fro)
  MOST = 192;
const people = new Float64Array(MOST * 4); // the guests' heads and shoulders, kept clear while there is room
let crowd = 0;
const taken = new Float64Array(MOST * 4);
let count = 0,
  walls = null,
  width = 0,
  ceiling = 0;

// A new frame: `boxes` are the HUD's (left, top, right, bottom in turn), `top` the height no tag goes over.
export function startLayout(boxes, viewWidth, top) {
  count = 0;
  crowd = 0;
  walls = boxes;
  width = viewWidth;
  ceiling = top;
}
// A guest on screen, by the point their own tag stands on: `w` wide and `h` tall below it.
export function notePerson(x, y, w, h) {
  if (crowd >= MOST) return;
  const i = crowd++ * 4;
  people[i] = x - w / 2;
  people[i + 1] = y + 2;
  people[i + 2] = x + w / 2;
  people[i + 3] = y + 2 + h;
}
function free(l, t, r, b, margin, clear) {
  if (clear)
    for (let i = 0; i < crowd * 4; i += 4)
      if (l < people[i + 2] && r > people[i] && t < people[i + 3] && b > people[i + 1]) return false;
  for (let i = 0; i < count * 4; i += 4)
    if (
      l - margin < taken[i + 2] &&
      r + margin > taken[i] &&
      t - margin < taken[i + 3] &&
      b + margin > taken[i + 1]
    )
      return false;
  for (let i = 0; i < walls.length; i += 4)
    if (l < walls[i + 2] && r > walls[i] && t < walls[i + 3] && b > walls[i + 1]) return false;
  return true;
}
const found = { left: 0, top: 0, spot: 0 };
function fits(left, top, w, h, k, margin, clear) {
  const x = Math.round(left + SPOTS[k][0] * (w + GAP)),
    y = Math.round(top + SPOTS[k][1] * (h + GAP));
  if (x - w / 2 < 4 || x + w / 2 > width - 4 || y - h < ceiling) return false;
  if (!free(x - w / 2, y - h, x + w / 2, y, margin, clear)) return false;
  found.left = x;
  found.top = y;
  found.spot = k;
  return true;
}
// A free place for a tag `w` by `h` whose foot would stand at (left, top); `last` is the place it had, `eager` whether it must
// find clear room to spare before it moves back there, `reach` how many of the places it may try (NEAR: straight over its
// guest or one up, what a tag with its word tries before the word goes). The answer is shared: read it at once. Null when
// there is no room.
export const NEAR = 2;
export function findPlace(left, top, w, h, last = 0, eager = false, reach = SPOTS.length) {
  const margin = eager ? STICK : 0,
    had = last > 0 && last < reach;
  // (first a place clear of the other guests too, then any place clear of the tags and the HUD)
  for (let pass = 0; pass < 2; pass++) {
    const clear = pass === 0;
    if (had) {
      // (straight over the guest again only with room to spare, else where it was while that stays free)
      if (fits(left, top, w, h, 0, STICK, clear)) return found;
      if (fits(left, top, w, h, last, 0, clear)) return found;
    }
    for (let k = 0; k < reach; k++) if (fits(left, top, w, h, k, margin, clear)) return found;
  }
  return null;
}
export function takePlace(left, top, w, h) {
  if (count >= MOST) return;
  const i = count++ * 4;
  taken[i] = left - w / 2;
  taken[i + 1] = top - h;
  taken[i + 2] = left + w / 2;
  taken[i + 3] = top;
}
