// Where a save's stamp goes when another is still up (26 December 2026: the whistle caught two runners at once and drew NO RUNNING! over
// NO RUNNING!). Two of the same kind in the same place are one stamp whose number is their sum; any other stamp that would cover one stands
// clear of it, under, over or beside. Pure arithmetic on estimated sizes (nothing is read from the page), and only when a stamp is made.

// The stamps tilt by 8 degrees: two of them are compared along their own axes.
const COS = Math.cos((8 * Math.PI) / 180),
  SIN = Math.sin((8 * Math.PI) / 180),
  GAP = 8;
// A stamp's size on the page, near enough (style.css `.stamp`: the display face is about 0.47 of its size wide a letter). `lift` is how far
// its middle stands above its spot.
export function stampSize(kind, tier, title, detail, narrow = false) {
  if (kind === "runner") return { w: 56 + (title.length + detail.length) * 11.5, h: 46, lift: 64 };
  const font = tier > 1 ? (narrow ? 34 : 44) : narrow ? 28 : 36,
    w = 40 + Math.max(title.length * (font * 0.47 + 1), detail.length * font * 0.3);
  return { w, h: 24 + font * (detail ? 1.55 : 0.95), lift: 0 };
}
export function stampsOverlap(a, b) {
  const dx = b.cx - a.cx,
    dy = b.cy - a.cy;
  return Math.abs(dx * COS - dy * SIN) < (a.w + b.w) / 2 && Math.abs(dx * SIN + dy * COS) < (a.h + b.h) / 2;
}
export class StampBoard {
  constructor() {
    this.live = [];
  }
  clear() {
    this.live.length = 0;
  }
  // The stamp this pay-off adds to, if one of its kind and words is up where it would go.
  twin(next, now) {
    for (let i = this.live.length - 1; i >= 0; i--) if (this.live[i].until <= now) this.live.splice(i, 1);
    return this.live.find((s) => s.kind === next.kind && s.title === next.title && stampsOverlap(s, next));
  }
  // Moves `next` (its middle: cx, cy) clear of every stamp that is up, and keeps it. `room` is where its middle may stand.
  place(next, room) {
    const free = (p) => !this.live.some((s) => stampsOverlap(s, p)),
      inside = (p) => p.cx >= room.left && p.cx <= room.right && p.cy >= room.top && p.cy <= room.bottom;
    if (!free(next)) {
      let found = null;
      // under, over, right, left of each stamp that is up, the nearest to where it wanted to be
      for (const s of this.live) {
        const down = (s.h + next.h) / 2 + GAP,
          side = (s.w + next.w) / 2 + GAP;
        for (const [u, v] of [
          [0, down],
          [0, -down],
          [side, 0],
          [-side, 0],
        ]) {
          const p = { ...next, cx: s.cx + u * COS + v * SIN, cy: s.cy - u * SIN + v * COS };
          if (!free(p) || !inside(p)) continue;
          p.far = Math.hypot(p.cx - next.cx, p.cy - next.cy);
          if (!found || p.far < found.far) found = p;
        }
      }
      if (found) Object.assign(next, { cx: found.cx, cy: found.cy });
    }
    this.live.push(next);
    return next;
  }
}

// The words that rise from the deck (a score, a verdict, the streak's new name: style.css `.float-text`): one that would start on another
// that has only just started goes under it (26 December 2026: "+170" lay under WARMING UP ×1.2, made by the same dive). They all rise at the
// same pace, so two that start clear of each other stay clear.
export const RISING = { fresh: 700, gap: 2 };
export class RisingWords {
  constructor() {
    this.live = [];
  }
  // Where the top of `text` goes, in letters `size` px high over the middle x, wanted at y.
  place(text, x, y, size, now) {
    for (let i = this.live.length - 1; i >= 0; i--)
      if (now - this.live[i].at > RISING.fresh || now < this.live[i].at) this.live.splice(i, 1);
    const half = (text.length * size * 0.5) / 2,
      h = size * 1.1;
    for (let tries = 0; tries < 6; tries++) {
      const under = this.live.find((w) => Math.abs(w.x - x) < w.half + half && y < w.y + w.h && y + h > w.y);
      if (!under) break;
      y = under.y + under.h + RISING.gap;
    }
    this.live.push({ x, y, half, h, at: now });
    return y;
  }
}
