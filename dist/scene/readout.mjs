// Numbers on a sign that change while a shift is played, without sending a picture (24 December 2026).
//
// The Aquatic Centre's timing board drew its picture of 1024 × 448 again and sent it to the graphics card, with all its smaller copies, four to six
// times a second, the Gala's scoreboard its own once a second. A canvas sent to the card holds the page up for a moment, on a weak PC a few
// milliseconds: one frame in ten late, all shift long. Here each letter is drawn once, in its cell of one picture made with the venue, and a number is
// a row of panes that say which cell they show: a change is a few hundred bytes, so a running clock can really run. Every figure takes the same
// step (the widest one's: nothing jumps as it counts), and a point or a colon only its own width.
//
// A sign is laid out in the pixels of the picture it stands on (`width` × `height`, y down, as on the canvas), `size` metres wide and high:
//   const numbers = new Readout(w, { width: 1024, height: 448, size: [9.6, 4.2], styles: { time: { font: letterFont(54, 800), chars: "0123456789." } } });
//   const lane1 = numbers.field({ x: 874, y: 112, align: "right", length: 5, style: "time", color: "#79e0a0" });
//   sign.add(numbers.mesh());   // on the sign's own pane, a hair in front of it; one a face, all saying the same
//   numbers.set(lane1, "24.07");
import { THREE, letterPlate } from "./kit.mjs";

const PAD = 10; // pixels round each letter in the picture, so its neighbours stay out of the smaller copies
const LIFT = 0.012; // metres the panes stand in front of the sign
const SPACE = 32;

export class Readout {
  constructor(w, { width, height, size, styles }) {
    this.toMetres = size[0] / width;
    this.middle = [width / 2, height / 2];
    this.fields = [];
    this.styles = {};
    this.count = 0;
    // The picture of the letters: a row a style, white on black (it is read as how much of a letter covers each point: its colour is the pane's, so
    // no dark rim comes with the smaller copies).
    const canvas = document.createElement("canvas"),
      c = canvas.getContext("2d");
    let across = 0,
      down = 0;
    for (const [name, { font, chars }] of Object.entries(styles)) {
      c.font = font;
      const letters = [...new Set(" " + chars)],
        px = parseFloat(font.match(/([\d.]+)px/)[1]),
        wide = letters.map((l) => (l === "★" ? px * 0.72 : c.measureText(l).width || px * 0.6)),
        figure = Math.max(0, ...letters.map((l, i) => (/\d/.test(l) ? wide[i] : 0))),
        // (how far each letter moves the next one on; the figures and the space before them all alike)
        steps = new Map(
          letters.map((l, i) => [l.codePointAt(0), figure && /[\d ]/.test(l) ? figure : wide[i]]),
        ),
        advance = Math.max(...steps.values()),
        cell = Math.ceil(advance) + PAD * 2,
        row = Math.ceil(px * 1.1) + PAD * 2;
      this.styles[name] = { font, px, letters, steps, advance, cell, row, top: down, at: new Map() };
      across = Math.max(across, cell * letters.length);
      down += row;
    }
    canvas.width = across;
    canvas.height = down;
    c.fillStyle = "#000";
    c.fillRect(0, 0, across, down);
    c.fillStyle = "#fff";
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (const s of Object.values(this.styles)) {
      c.font = s.font;
      s.letters.forEach((letter, i) => {
        const x = s.cell * (i + 0.5),
          y = s.top + s.row / 2;
        // (the star is painted: our font has none, scene/kit.mjs)
        if (letter === "★") letterPlate(c, letter, x, y, s.cell, s.px * 0.72, { size: s.px });
        else c.fillText(letter, x, y);
        s.at.set(letter.codePointAt(0), [
          (s.cell * i) / across,
          1 - (s.top + s.row) / down,
          (s.cell * (i + 1)) / across,
          1 - s.top / down,
        ]);
      });
    }
    const letters = new THREE.CanvasTexture(canvas);
    letters.anisotropy = 4;
    w.textures.push(letters);
    this.material = new THREE.MeshBasicMaterial({
      alphaMap: letters,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
  }

  // A number's place: `length` letters at most, at (x, y) in the sign's pixels: its left, right or middle there. Returns its index, for `set`.
  field({ x, y, align = "left", length, style, color }) {
    const f = { x, y, align, length, style: this.styles[style], color: new THREE.Color(color), text: null };
    f.first = this.count;
    this.count += length;
    return this.fields.push(f) - 1;
  }

  // The panes, one for each letter of every field. Made on the first `mesh`, once the fields are known.
  build() {
    const n = this.count,
      colors = new Float32Array(n * 12),
      index = [];
    for (const f of this.fields)
      for (let k = f.first * 4; k < (f.first + f.length) * 4; k++) f.color.toArray(colors, k * 3);
    for (let k = 0; k < n; k++) index.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 2, k * 4 + 1, k * 4 + 3);
    this.position = new THREE.BufferAttribute(new Float32Array(n * 12), 3);
    this.uv = new THREE.BufferAttribute(new Float32Array(n * 8), 2);
    this.uv.setUsage(THREE.DynamicDrawUsage);
    this.shown = new Int32Array(n).fill(-1);
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setIndex(index);
    this.geometry.setAttribute("position", this.position);
    this.geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    this.geometry.setAttribute("uv", this.uv);
    this.fields.forEach((f, i) => {
      const text = f.text ?? ""; // (what it was told before there were panes)
      f.text = null;
      this.set(i, text);
    });
    // (the panes move only within the sign: its own size is their bounds)
    const [mx, my] = this.middle;
    this.geometry.boundingSphere = new THREE.Sphere(
      new THREE.Vector3(),
      Math.hypot(mx, my) * this.toMetres * 1.1,
    );
  }

  // Where a field's panes stand: each pane in the middle of its letter's step, the letters run from the field's left, to its
  // right, or about its middle (`skip`: the panes left empty before a shorter number on the right).
  place(f, text) {
    const { steps, advance, cell, row } = f.style,
      n = Math.min(text.length, f.length),
      skip = f.align === "right" ? f.length - n : 0,
      step = (k) => {
        const c = k - skip;
        return (c >= 0 && c < n ? steps.get(text.charCodeAt(c)) : steps.get(SPACE)) ?? advance;
      };
    let wide = 0;
    for (let k = skip; k < skip + n; k++) wide += step(k);
    let at = f.align === "left" ? f.x : f.align === "right" ? f.x - wide : f.x - wide / 2;
    for (let k = 0; k < skip; k++) at -= step(k);
    const s = this.toMetres,
      [mx, my] = this.middle,
      top = (my - f.y + row / 2) * s,
      bottom = (my - f.y - row / 2) * s;
    for (let k = 0; k < f.length; k++) {
      const centre = at + step(k) / 2 - mx,
        a = (centre - cell / 2) * s,
        b = (centre + cell / 2) * s,
        v = (f.first + k) * 4;
      at += step(k);
      if (this.position.getX(v) === Math.fround(a) && this.position.getX(v + 1) === Math.fround(b)) continue;
      this.position.setXYZ(v, a, bottom, 0);
      this.position.setXYZ(v + 1, b, bottom, 0);
      this.position.setXYZ(v + 2, a, top, 0);
      this.position.setXYZ(v + 3, b, top, 0);
      this.position.needsUpdate = true;
    }
  }

  // What a field says. Nothing is written for a letter that stays, and nothing sent when none changes.
  set(i, text) {
    const f = this.fields[i];
    if (f.text === text && this.shown) return;
    f.text = text;
    if (!this.shown) return; // (said before the panes are made: `build` writes it)
    const n = Math.min(text.length, f.length);
    this.place(f, text);
    const skip = f.align === "right" ? f.length - n : 0; // (panes left empty before a shorter number)
    let changed = false;
    for (let k = 0; k < f.length; k++) {
      const c = k - skip,
        code = c >= 0 && c < n ? text.charCodeAt(c) : SPACE,
        p = f.first + k;
      if (this.shown[p] === code) continue;
      this.shown[p] = code;
      const [u0, v0, u1, v1] = f.style.at.get(code) || f.style.at.get(SPACE);
      this.uv.setXY(p * 4, u0, v0);
      this.uv.setXY(p * 4 + 1, u1, v0);
      this.uv.setXY(p * 4 + 2, u0, v1);
      this.uv.setXY(p * 4 + 3, u1, v1);
      changed = true;
    }
    if (changed) this.uv.needsUpdate = true;
  }

  // What a field shows, read back from its panes.
  says(i) {
    const f = this.fields[i];
    return String.fromCharCode(...this.shown.subarray(f.first, f.first + f.length)).trim();
  }

  // The numbers for one face of the sign: a child of its pane (a PlaneGeometry of the sign's size).
  mesh() {
    if (!this.geometry) this.build();
    const m = new THREE.Mesh(this.geometry, this.material);
    m.name = "readout";
    m.position.z = LIFT;
    m.userData.readout = this; // (what it says, for the checks: `says`)
    return m;
  }
}

// A score as a sign says it: at least `digits` figures; one under nothing is a minus and its figures ("0-600", it read).
export const scoreText = (score, digits) => {
  const n = Math.round(score);
  return n < 0 ? String(n) : String(n).padStart(digits, "0");
};
