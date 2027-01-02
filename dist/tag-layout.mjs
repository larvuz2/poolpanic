// Where each guest's tag goes (2 January 2027). A tag never leaves its guest: it touches their head and its tail points at it,
// so nobody has to guess whose it is. There are three places: straight over the head, and beside it on either side. A guest in
// line tries the side away from the pool first (the line stands along the pool's edge, and the tags then run down beside it);
// everybody else tries over the head first. app.mjs placeTags asks for the word and picture at those places, then for the
// picture alone, and if neither is free the tag stands over its own guest and overlaps its neighbour, the more important in
// front. Nothing here reads the page, and nothing is made while a shift runs.

export const OVER = 0,
  LEFT = 1,
  RIGHT = 2;
// [in line or not][the side away from the pool: LEFT or RIGHT]
const ORDERS = [
  [null, [OVER, LEFT, RIGHT], [OVER, RIGHT, LEFT]],
  [null, [LEFT, OVER, RIGHT], [RIGHT, OVER, LEFT]],
];
const GAP = 2, // px between two tags
  STICK = 6, // px more room a tag wants before it moves (so it does not hop to and fro)
  MOST = 192;
const faces = new Float64Array(MOST * 4), // the guests' heads, kept clear where a place allows it
  taken = new Float64Array(MOST * 4),
  others = new Float64Array(8 * 4); // the markers
let heads = 0,
  count = 0,
  more = 0,
  walls = null,
  width = 0,
  ceiling = 0;

// A new frame: `boxes` are the HUD's (left, top, right, bottom in turn), `top` the height no tag goes over.
export function startLayout(boxes, viewWidth, top) {
  count = heads = more = 0;
  walls = boxes;
  width = viewWidth;
  ceiling = top;
}
// Something else on the screen that no tag may cover (a marker).
export function noteWall(l, t, r, b) {
  if (more >= 8) return;
  const i = more++ * 4;
  others[i] = l;
  others[i + 1] = t;
  others[i + 2] = r;
  others[i + 3] = b;
}
// A guest's head on screen, `r` from its middle to its edge.
export function noteHead(x, y, r) {
  if (heads >= MOST) return;
  const i = heads++ * 4;
  faces[i] = x - r;
  faces[i + 1] = y - r;
  faces[i + 2] = x + r;
  faces[i + 3] = y + r;
}
function hits(list, n, l, t, r, b, margin) {
  for (let i = 0; i < n; i += 4)
    if (
      l - margin < list[i + 2] &&
      r + margin > list[i] &&
      t - margin < list[i + 3] &&
      b + margin > list[i + 1]
    )
      return true;
  return false;
}
const found = { left: 0, top: 0, spot: 0 };
// The place `spot` for a tag `w` by `h`: its middle and its foot. (`x`, `foot`): straight over the guest; (`hx`, `hy`): the
// middle of their head, `reach` from it to a tag beside it.
export function placeAt(spot, x, foot, hx, hy, reach, w, h) {
  found.spot = spot;
  found.left = Math.round(spot === OVER ? x : spot === LEFT ? hx - reach - w / 2 : hx + reach + w / 2);
  found.top = Math.round(spot === OVER ? foot : hy + h / 2);
  return found;
}
function fits(spot, x, foot, hx, hy, reach, w, h, margin, clear) {
  placeAt(spot, x, foot, hx, hy, reach, w, h);
  const l = found.left - w / 2,
    r = found.left + w / 2,
    b = found.top,
    t = b - h;
  if (l < 4 || r > width - 4 || t < ceiling) return false;
  if (clear && hits(faces, heads * 4, l, t, r, b, 0)) return false;
  if (hits(taken, count * 4, l - GAP, t - GAP, r + GAP, b + GAP, margin)) return false;
  return !hits(walls, walls.length, l, t, r, b, 0) && !hits(others, more * 4, l, t, r, b, 0);
}
// A free place for a tag, or null. `inLine`: 1 in line, 0 otherwise; `away`: the side away from the pool; `last`: the place it
// had, which it keeps while that stays free. The answer is shared: read it at once.
export function findPlace(x, foot, hx, hy, reach, w, h, inLine, away, last = -1) {
  const order = ORDERS[inLine][away];
  // (first a place that covers nobody's face, then any place free of the other tags, the HUD and the markers)
  for (let pass = 0; pass < 2; pass++) {
    const clear = pass === 0;
    if (last >= 0) {
      if (last !== order[0] && fits(order[0], x, foot, hx, hy, reach, w, h, STICK, clear)) return found;
      if (fits(last, x, foot, hx, hy, reach, w, h, 0, clear)) return found;
    }
    for (let k = 0; k < 3; k++) if (fits(order[k], x, foot, hx, hy, reach, w, h, 0, clear)) return found;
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
