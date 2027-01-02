// What Senior Aqua Fit's plant room is made with (senior.mjs, 2 January 2027): the venue's own pictures on lit materials of the
// room's, mapped in metres and merged into one mesh a picture (`stage`), the palm house's fluted iron columns, its plants from the
// plant library, and the few things lettered here (the enamel sign, Gerald's gauge, the nap notice). Everything is made while the
// venue is built; nothing here is made in a frame.
import { THREE, letterPlate } from "../kit.mjs";
import { mergeGeometries } from "../../assets/BufferGeometryUtils.js";
import { KIND } from "../leak-light.mjs";
import { seniorClubModel } from "../seniorclub.mjs";
import { makePlant, plantAtlas, plantDetail } from "../plants.mjs";

// The venue's pictures the room takes: [picture's name, metres it covers across, up, plain colour without it, roughness, normals].
const PICTURES = {
  stucco: ["surf_stucco_warm", 3.0, 3.0, 0xefdfbd, 0.85, true],
  limewash: ["surf_stucco_warm", 3.0, 3.0, 0xefdfbd, 0.85, true, 0xcccac2],
  marble: ["surf_marble_cream", 2.4, 2.4, 0xeedfc0, 0.3, false, 0xe2d6bc],
  band: ["surf_mosaic_emerald_gold", 0.9, 0.45, 0x2f7a58, 0.2, true],
  brick: ["surf_brick", 1.0, 0.96, 0xb96a45, 0.8, true],
  timber: ["surf_timber", 1.2, 1.2, 0x9a6234, 0.5, false],
};

// A flat or box-shaped geometry's picture laid on it in metres, by the way each corner faces.
function mapMetres(g, mu, mv) {
  const p = g.attributes.position,
    n = g.attributes.normal,
    uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)),
      ay = Math.abs(n.getY(i)),
      az = Math.abs(n.getZ(i));
    const up = ay >= ax && ay >= az;
    uv[i * 2] = (up || az >= ax ? p.getX(i) : p.getZ(i)) / mu;
    uv[i * 2 + 1] = (up ? p.getZ(i) : p.getY(i)) / mv;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

// The room's textured things, gathered and merged. `ctx` is the engine's (leak-art.mjs).
export function makeStage(ctx) {
  const textures = seniorClubModel()?.textures || {},
    parts = {};
  const push = (name, g) => (parts[name] ||= []).push(g);
  const stage = {
    textures,
    // any geometry of the room's frame, on picture `name`; its own uv kept with `own`
    add(name, geometry, own = false) {
      let g = geometry.index ? geometry.toNonIndexed() : geometry;
      if (g !== geometry) geometry.dispose();
      if (!own) mapMetres(g, PICTURES[name][1], PICTURES[name][2]);
      push(name, g);
    },
    box(name, x0, x1, y0, y1, z0, z1) {
      const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
      g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      stage.add(name, g);
    },
    // an upright face of length `len` from y0 to y1, its middle at (x, z), facing as `ry` turns +z
    wall(name, len, y0, y1, x, z, ry) {
      const g = new THREE.PlaneGeometry(len, y1 - y0);
      g.rotateY(ry);
      g.translate(x, (y0 + y1) / 2, z);
      stage.add(name, g);
    },
    // the gold-diamond band along a run: its picture's height once over the strip `high`, its length in its own proportion
    band(len, y, high, x, z, ry) {
      const g = new THREE.PlaneGeometry(len, high),
        uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * len) / (high * 2));
      g.rotateY(ry);
      g.translate(x, y, z);
      stage.add("band", g, true);
    },
    // the same, lying flat: a rim along the top of something, along x (`ry` 0) or along z
    rim(x, y, z, len, wide, alongZ) {
      const g = new THREE.PlaneGeometry(len, wide),
        uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * len) / (wide * 2));
      g.rotateX(-Math.PI / 2);
      if (alongZ) g.rotateY(Math.PI / 2);
      g.translate(x, y, z);
      stage.add("band", g, true);
    },
    // Everything gathered, one mesh a picture, into the room.
    build() {
      for (const [name, list] of Object.entries(parts)) {
        const [file, , , plain, rough, normals, tint = 0xffffff] = PICTURES[name],
          map = textures[file + "_c"] || null,
          material = new THREE.MeshStandardMaterial({
            color: map ? tint : plain,
            map,
            normalMap: (normals && textures[file + "_n"]) || null,
            roughness: rough,
          });
        const geometry = mergeGeometries(list);
        for (const g of list) g.dispose();
        const mesh = new THREE.Mesh(geometry, ctx.lit(material, name));
        mesh.name = "plant-senior-" + name;
        ctx.live.add(mesh);
      }
    },
  };
  return stage;
}

// ---- the palm house's white iron columns -------------------------------------------------------------------------------------
const flutes = (radius, height, x, y, z) => {
  const SIDES = 32,
    g = new THREE.CylinderGeometry(radius * 0.9, radius, height, SIDES, 1, true),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = i % (SIDES + 1);
    if (k % 2) p.setXYZ(i, p.getX(i) * 0.86, p.getY(i), p.getZ(i) * 0.86);
  }
  const flat = g.toNonIndexed();
  g.dispose();
  flat.computeVertexNormals();
  flat.translate(x, y + height / 2, z);
  return flat;
};
const WHITE = 0xf4ecd8;
// A fluted column from `foot` to its leafy capital at `top`, a mosaic foot and a brass neck.
export function column(ctx, stage, x, z, foot, top, radius = 0.16) {
  const { kit, dress } = ctx,
    brass = dress.colours.rail;
  kit.add(flutes(radius, top - foot - 0.75, 0, 0, 0), WHITE, 0.35, KIND.paint, [x, foot + 0.4, z]);
  kit.cyl(radius * 1.25, radius * 1.4, 0.26, WHITE, x, foot + 0.4, z, KIND.paint, 0.35, 20);
  // (the mosaic foot, standing out of the water)
  const ring = new THREE.CylinderGeometry(radius * 1.55, radius * 1.6, 0.26, 20, 1, true),
    uv = ring.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 3);
  ring.translate(x, foot + 0.15, z);
  stage.add("band", ring, true);
  for (const y of [foot + 0.02, foot + 0.28])
    kit.torus(radius * 1.56, 0.022, brass, x, y, z, FLAT, KIND.steel);
  kit.torus(radius * 1.02, 0.026, brass, x, top - 0.42, z, FLAT, KIND.steel);
  // the capital: a bell of leaves under a square cap
  kit.cyl(radius * 1.55, radius * 0.9, 0.3, WHITE, x, top - 0.2, z, KIND.paint, 0.4, 16);
  const leaf = new THREE.ConeGeometry(radius * 0.34, 0.24, 5);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    kit.add(leaf, WHITE, 0.4, KIND.paint, [
      x + Math.cos(a) * radius * 1.3,
      top - 0.16,
      z + Math.sin(a) * radius * 1.3,
    ]);
  }
  leaf.dispose();
  kit.box(radius * 3.4, 0.09, radius * 3.4, WHITE, x, top, z, 0.02, KIND.paint, 0.4);
}
const FLAT = [Math.PI / 2, 0, 0];

// An iron bracket's lace under the ceiling: from a column's head, curving out along `turn` (a quarter circle and a scroll).
export function bracket(ctx, x, y, z, turn, size = 0.75) {
  const { kit } = ctx;
  const dx = Math.cos(turn),
    dz = Math.sin(turn);
  const at = (a, r) => [
    x + dx * (size - Math.cos(a) * r),
    y - size + Math.sin(a) * r,
    z + dz * (size - Math.cos(a) * r),
  ];
  for (const r of [size, size * 0.72]) {
    let from = at(0, r);
    for (let i = 1; i <= 7; i++) {
      const to = at((i / 7) * (Math.PI / 2), r);
      kit.rod(from, to, 0.022, WHITE, KIND.paint, 0.4, 6);
      from = to;
    }
  }
  for (const a of [0.35, 0.95]) kit.rod(at(a, size), at(a, size * 0.72), 0.016, WHITE, KIND.paint, 0.4, 6);
  kit.rod([x, y, z], [x + dx * size, y, z + dz * size], 0.025, WHITE, KIND.paint, 0.4, 6);
}

// ---- plants -------------------------------------------------------------------------------------------------------------------
// The plant library's shapes, gathered and merged as the room's own: `plant(species, x, y, z, …)`, then `build()`.
export function makeGreenery(ctx) {
  const atlas = plantAtlas(),
    out = { leaf: { p: [], n: [], c: [], u: [], i: [] }, solid: { p: [], n: [], c: [], u: [], i: [] } };
  const detail = plantDetail();
  return {
    ready: !!atlas,
    plant(species, x, y, z, { scale = 1, turn = 0, variant = 0, tint = 1, ...o } = {}) {
      if (!atlas) return;
      const P = makePlant(species, variant, o, detail),
        c = Math.cos(turn),
        s = Math.sin(turn);
      for (const [name, to] of [
        ["leaf", out.leaf],
        ["solid", out.solid],
        ["gloss", out.solid],
      ]) {
        const from = P[name],
          base = to.p.length / 3,
          n = from.p.length / 3;
        for (let j = 0; j < n; j++) {
          const px = from.p[j * 3] * scale,
            pz = from.p[j * 3 + 2] * scale,
            nx = from.n[j * 3],
            nz = from.n[j * 3 + 2];
          to.p.push(x + px * c + pz * s, y + from.p[j * 3 + 1] * scale, z - px * s + pz * c);
          to.n.push(nx * c + nz * s, from.n[j * 3 + 1], -nx * s + nz * c);
          to.c.push(from.c[j * 3] * tint, from.c[j * 3 + 1] * tint, from.c[j * 3 + 2] * tint);
          to.u.push(from.u[j * 2] || 0, from.u[j * 2 + 1] || 0);
        }
        for (const k of from.i) to.i.push(base + k);
      }
    },
    build() {
      for (const [name, data] of Object.entries(out)) {
        if (!data.i.length) continue;
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(data.p, 3));
        g.setAttribute("normal", new THREE.Float32BufferAttribute(data.n, 3));
        g.setAttribute("color", new THREE.Float32BufferAttribute(data.c, 3));
        g.setAttribute("uv", new THREE.Float32BufferAttribute(data.u, 2));
        g.setIndex(data.i);
        const leaf = name === "leaf";
        const material = new THREE.MeshStandardMaterial({
          vertexColors: true,
          side: THREE.DoubleSide,
          roughness: 0.8,
          map: leaf ? atlas : null,
          alphaTest: leaf ? 0.45 : 0,
        });
        const mesh = new THREE.Mesh(g, ctx.lit(material, name));
        mesh.name = "plant-senior-" + name;
        ctx.live.add(mesh);
      }
      ctx.w.textures?.push(...(atlas ? [atlas] : []));
    },
  };
}

// ---- lettered here ------------------------------------------------------------------------------------------------------------
const GREEN = "#17442f",
  GOLD = "#e9c462",
  CREAM = "#f6ecd0";
// An enamel sign as the club's own: green, lettered in gold inside a gold line with stepped corners.
function enamel(c, w, h, lines) {
  c.fillStyle = GREEN;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = GOLD;
  c.lineWidth = h * 0.05;
  c.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h - h * 0.14);
  c.lineWidth = h * 0.02;
  c.strokeRect(h * 0.15, h * 0.15, w - h * 0.3, h - h * 0.3);
  c.fillStyle = GOLD;
  for (const [x, y] of [
    [0.07, 0.07],
    [0.93, 0.07],
    [0.07, 0.93],
    [0.93, 0.93],
  ])
    c.fillRect(x * w - h * 0.06, y * h - h * 0.06, h * 0.12, h * 0.12);
  for (const [text, y, size] of lines) letterPlate(c, text, w / 2, h * y, w * 0.78, h * size);
}
// The gauge by the boiler: COLD, TEPID, LOVELY and, in red, TOO HOT FOR GERALD.
function gauge(c, s) {
  const mid = s / 2;
  c.fillStyle = CREAM;
  c.beginPath();
  c.arc(mid, mid, mid, 0, Math.PI * 2);
  c.fill();
  const arcs = ["#5b9bd0", "#8fc7a4", "#e8b84a", "#c9341f"];
  arcs.forEach((colour, i) => {
    c.strokeStyle = colour;
    c.lineWidth = s * 0.07;
    c.beginPath();
    c.arc(mid, mid, mid * 0.82, Math.PI * (0.8 + i * 0.35), Math.PI * (0.8 + (i + 1) * 0.35));
    c.stroke();
  });
  c.fillStyle = "#1d2a26";
  letterPlate(c, "COLD", s * 0.25, s * 0.57, s * 0.24, s * 0.08);
  letterPlate(c, "TEPID", s * 0.34, s * 0.33, s * 0.24, s * 0.08);
  letterPlate(c, "LOVELY", s * 0.66, s * 0.33, s * 0.28, s * 0.08);
  c.fillStyle = "#a8210f";
  letterPlate(c, "TOO HOT", s * 0.72, s * 0.56, s * 0.28, s * 0.075);
  letterPlate(c, "FOR GERALD", s * 0.5, s * 0.77, s * 0.52, s * 0.085);
  // the needle, well past lovely
  c.strokeStyle = "#1d2a26";
  c.lineWidth = s * 0.022;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(mid, mid);
  c.lineTo(mid + mid * 0.66 * Math.cos(Math.PI * 1.9), mid + mid * 0.66 * Math.sin(Math.PI * 1.9));
  c.stroke();
  c.fillStyle = "#c9a24a";
  c.beginPath();
  c.arc(mid, mid, s * 0.05, 0, Math.PI * 2);
  c.fill();
}
// [x, y, w, h] of each on the one picture
const PLATES = { plant: [0, 0, 512, 160], nap: [0, 160, 512, 144], gauge: [512, 0, 384, 384] };
const SIZE = [896, 384];
export function makeSigns(w) {
  if (w.headless) return null;
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = SIZE;
  const c = canvas.getContext("2d");
  const on = (name, draw) => {
    const [x, y, pw, ph] = PLATES[name];
    c.save();
    c.translate(x, y);
    draw(pw, ph);
    c.restore();
  };
  on("plant", (pw, ph) => enamel(c, pw, ph, [["PLANT ROOM", 0.5, 0.46]]));
  on("nap", (pw, ph) =>
    enamel(c, pw, ph, [
      ["QUIET PLEASE", 0.37, 0.28],
      ["NAP IN PROGRESS", 0.7, 0.2],
    ]),
  );
  on("gauge", (pw) => gauge(c, pw));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  w.textures?.push(texture);
  const material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.25, alphaTest: 0.5 });
  return {
    material,
    // a plate `width` x `height` of the picture's part `name`
    plate(name, width, height) {
      const g =
          name === "gauge" ? new THREE.CircleGeometry(width / 2, 32) : new THREE.PlaneGeometry(width, height),
        uv = g.attributes.uv,
        [x, y, pw, ph] = PLATES[name];
      for (let i = 0; i < uv.count; i++)
        uv.setXY(i, (x + uv.getX(i) * pw) / SIZE[0], 1 - (y + (1 - uv.getY(i)) * ph) / SIZE[1]);
      return g;
    },
  };
}
