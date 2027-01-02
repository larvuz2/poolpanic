// The big cartoon hand on the page (2 January 2027; where it points is hand-guide.mjs): its fingertip on the spot, a tap every
// 1.1 s with a ring spreading from it, and a few big words beside it. It is over the tags and under every dialog, takes no
// click, and is moved by `transform` only; the loop itself is CSS (style.css `.hand-guide`), and with reduced motion the hand
// and its ring stand still and there is no glide. Nothing here reads the page's layout in a frame (the words' size is watched).
import { laneSpot } from "./hand-guide.mjs";

// The fingertip in assets/hud/hand.webp, as a share of the picture (printed by tools/hud/hand.mjs).
export const TIP = { x: 0.052, y: 0.053 };
export const GLIDE_SECONDS = 0.35;
const CHEST = 0.85, // (m: where a standing guest is pointed at)
  WATER = -0.12;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// (the hand's and the words' sizes at a 900 px high window, scaled with the window's height)
export const handSizes = (height) => ({
  hand: Math.round(clamp((height * 120) / 900, 76, 220)),
  font: Math.round(clamp((height * 28) / 900, 19, 52)),
});

export class HandView {
  constructor({ el, put, putStyle, putFlag, windowSize, reduced }) {
    Object.assign(this, { el, put, putStyle, putFlag, windowSize, reduced });
    this.label = el.querySelector(".hg-label");
    this.words = { w: 0, h: 0 };
    this.at = { x: 0, y: 0 };
    this.from = { x: 0, y: 0 };
    this.key = null;
    this.id = null;
    this.z = null;
    this.glide = 1;
    this.touch = false;
    this.sized = 0;
    // ("Tap" for a finger, "Click" for a mouse, by the player's last input)
    const note = (e) => (this.touch = e.pointerType === "touch" || e.pointerType === "pen");
    document.addEventListener("pointerdown", note, { capture: true, passive: true });
    document.addEventListener("keydown", () => (this.touch = false), { capture: true, passive: true });
    if (typeof ResizeObserver === "function")
      new ResizeObserver(([entry]) => {
        const box = entry.borderBoxSize?.[0];
        if (box?.inlineSize) this.words = { w: box.inlineSize, h: box.blockSize };
      }).observe(this.label);
  }
  hide() {
    this.putFlag(this.el, "hidden", true);
    this.key = this.id = null;
  }
  // `aim` is hand-guide.mjs's answer, or null.
  draw(aim, sim, world, dt) {
    if (!aim?.target) return this.hide();
    const guest = aim.target === "swimmer" ? sim.get(aim.id) : null;
    const key = aim.target + ":" + aim.id + ":" + aim.lane;
    if (aim.target === "lane") this.z = laneSpot(sim, aim.lane, this.key === key ? this.z : null);
    const p = guest
      ? world.project(guest.x, CHEST, guest.z)
      : world.project(sim.lanes[aim.lane] ?? 0, WATER, this.z ?? 0);
    const { w, h } = this.windowSize();
    if (this.sized !== h) {
      this.sized = h;
      const s = handSizes(h);
      this.size = s.hand;
      this.font = s.font;
      this.putStyle(this.el, "--hand", s.hand + "px");
      this.putStyle(this.el, "--words", s.font + "px");
    }
    const still = this.reduced.matches;
    if (key !== this.key) {
      // (from the swimmer to their lane the hand glides; anything else it is simply there)
      const glides = !still && aim.target === "lane" && this.id === aim.id && this.key?.startsWith("swimmer");
      this.glide = glides ? 0 : 1;
      if (glides) Object.assign(this.from, this.at);
      this.key = key;
      this.id = aim.id;
    }
    if (this.glide < 1) this.glide = Math.min(1, this.glide + dt / GLIDE_SECONDS);
    const k = this.glide * this.glide * (3 - 2 * this.glide),
      x = this.glide < 1 ? this.from.x + (p.x - this.from.x) * k : p.x,
      y = this.glide < 1 ? this.from.y + (p.y - this.from.y) * k : p.y;
    // (written only when it moved by more than half a pixel)
    if (Math.abs(x - this.at.x) > 0.5 || Math.abs(y - this.at.y) > 0.5) {
      this.at.x = x;
      this.at.y = y;
    }
    this.putStyle(
      this.el,
      "transform",
      "translate(" + this.at.x.toFixed(1) + "px," + this.at.y.toFixed(1) + "px)",
    );
    const verb = this.touch ? "Tap" : "Click";
    this.put(
      this.label,
      aim.target === "done" ? "✓" : aim.target === "swimmer" ? verb + " the swimmer" : verb + " the lane",
    );
    this.place(this.at.x, this.at.y, w, h);
    this.flag("nice", aim.target === "done");
    this.flag("still", still);
    this.putFlag(this.el, "hidden", false);
  }
  // (a class, written only when it changes)
  flag(name, on) {
    const key = "_" + name;
    if (this[key] === on) return;
    this[key] = on;
    this.el.classList.toggle(name, on);
  }
  // The words go where there is room: to the right of the hand, else to the left of the fingertip; lower down, else above.
  place(x, y, w, h) {
    const words = this.words.w || this.label.textContent.length * this.font * 0.5 + this.font * 1.4,
      tall = this.words.h || this.font * 1.8,
      edge = 8;
    let left = this.size * 0.92,
      top = this.size * 0.42;
    if (x + left + words > w - edge) {
      left = -words - this.size * 0.12;
      top = this.size * 0.12;
    }
    if (y + top + tall > h - edge) top = -tall - this.size * 0.1;
    left = clamp(left, edge - x, w - edge - words - x);
    top = clamp(top, edge - y, h - edge - tall - y);
    this.putStyle(this.label, "transform", "translate(" + Math.round(left) + "px," + Math.round(top) + "px)");
  }
}
