// Sharkfin Beach's two jetties and the boardwalk in (art pass, 26 December 2026): thick weathered boards of many tones with gaps
// and nail heads, a few newer ones; fat round posts, wet and green at the waterline, barnacled, roped; sagging rope rails; the
// pool's red-and-white edge as painted timber, chipped. The deck's top stays at y = 0, its edge where the plan has it.
import { THREE } from "./kit.mjs";
import { WAVE } from "../waves.mjs";
import { board, turned, rope, sag, seeded } from "./beach-kit.mjs";

const TONES = [0xb09072, 0xa98a6e, 0xb6977a, 0xa5846a, 0xb29276, 0xab8b6f];
const DARK = [0x826450, 0x785c4a],
  NEW = 0xc2a47e,
  WET = new THREE.Color(0x4b4a32),
  DEEP = new THREE.Color(0x233f3a),
  RED = 0xd9443a,
  CREAM = 0xf3e6cc;
const TAU = Math.PI * 2;
const wood = new THREE.Color();

let shapes;
function kit() {
  return (shapes ||= {
    nail: turned(
      [
        [0.03, -0.004],
        [0.022, 0.008],
        [0.001, 0.011],
      ],
      7,
    ),
    barnacle: turned(
      [
        [0.055, 0],
        [0.034, 0.04],
        [0.012, 0.032],
        [0.001, 0.024],
      ],
      6,
    ),
    lashing: new THREE.TorusGeometry(0.178, 0.028, 4, 11).rotateX(Math.PI / 2),
  });
}

// A post from `bottom` to `top`: a slight swell, a bevelled cap. Painted by height: tarred green and dark under the tide line.
function post(bins, x, z, top, r, rand, cap = true) {
  const tone = new THREE.Color(0x8d5f3f).offsetHSL(0, 0, (rand() - 0.5) * 0.08);
  const bottom = top > 0 || Math.abs(x) < 9 ? -2.5 : -1;
  const profile = [
    [r * 1.02, bottom],
    [r, -0.75],
    [r * 1.02, WAVE.water - 0.1],
    [r, WAVE.water + 0.12],
    [r * 1.03, -0.02],
    [r * 0.96, top - 0.08],
    [r * 0.82, top - 0.01],
    [0.001, top + (cap ? 0.02 : 0)],
  ];
  bins.add("wood", turned(profile, 11), {
    at: [x, 0, z],
    rot: [0, rand() * TAU, 0],
    uv: [rand(), rand()],
    color: (px, y) => {
      if (y < -0.7) return wood.copy(DEEP);
      if (y < WAVE.water + 0.02) return wood.copy(WET);
      if (y > top - 0.03) return wood.copy(tone).offsetHSL(0, -0.05, 0.14); // (the end grain, bleached)
      if (y < WAVE.water + 0.15) return wood.copy(tone).lerp(WET, 0.45);
      return wood.copy(tone);
    },
  });
}

function lashing(bins, x, y, z, rand, turns = 3) {
  for (let i = 0; i < turns; i++)
    bins.add("rope", kit().lashing, {
      at: [x + (rand() - 0.5) * 0.012, y + i * 0.052, z],
      rot: [(rand() - 0.5) * 0.1, rand() * TAU, 0],
      color: 0xd9bd8a,
    });
}

function barnacles(bins, x, z, r, rand) {
  for (let i = 0; i < 6; i++) {
    const a = rand() * TAU,
      y = WAVE.water - 0.12 + rand() * 0.24;
    bins.add("paint", kit().barnacle, {
      at: [x + Math.cos(a) * r, y, z + Math.sin(a) * r],
      rot: [Math.PI / 2, Math.PI / 2 - a, 0],
      scale: 0.6 + rand() * 0.8,
      color: i % 3 ? 0xd8d2bd : 0xaaa58c,
    });
  }
}

// Boards laid across a walk that runs along x, from x0 to x1, `width` wide in z round `z`.
function planking(bins, x0, x1, z, width, rand, y = 0) {
  const pitch = 0.4,
    n = Math.round((x1 - x0) / pitch);
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * pitch;
    const over = (rand() - 0.5) * 0.07,
      dy = (rand() - 0.5) * 0.008;
    // (now and then a board in two lengths, so the tones do not run in even stripes)
    const cut = rand() < 0.45 ? 0.25 + rand() * 0.5 : 1;
    let from = -width / 2 - 0.03;
    for (const part of cut < 1 ? [cut, 1 - cut] : [1]) {
      const long = (width + 0.06 + over) * part,
        pick = rand();
      const tone = wood
        .set(
          pick < 0.05
            ? NEW
            : pick < 0.17
              ? DARK[Math.floor(rand() * DARK.length)]
              : TONES[Math.floor(rand() * TONES.length)],
        )
        .offsetHSL(0, 0, (rand() - 0.5) * 0.035)
        .getHex();
      bins.add("wood", board(pitch - 0.028, 0.13, long - 0.015, 0.022), {
        at: [x, y - 0.065 + dy, z + from + long / 2],
        rot: [0, (rand() - 0.5) * 0.008, 0],
        color: tone,
        uv: [rand() * 3, rand()],
      });
      from += long;
    }
    for (const e of [-1, 1])
      for (const dx of [-0.09, 0.09])
        bins.add("paint", kit().nail, {
          at: [x + dx + (rand() - 0.5) * 0.02, y + dy, z + e * (width / 2 - 0.3)],
          color: 0x4a3f38,
        });
  }
}

export function buildJetties(bins, ctx) {
  const { w, venue } = ctx,
    rand = seeded(311);
  const foam = [];
  for (const side of [-1, 1]) {
    const width = side < 0 ? 7.6 : 4.3;
    const z = side * (WAVE.halfZ + width / 2),
      end = 9.2;
    planking(bins, end - 18, end, z, width, rand);
    // The joists under the boards' ends, the fascia along both sides and across the seaward end.
    for (const e of [-1, 1])
      bins.add("wood", board(18, 0.24, 0.2, 0.04), {
        at: [end - 9, -0.25, z + e * (width / 2 - 0.16)],
        color: 0x6e4a32,
        uv: [rand(), 0],
      });
    bins.add("wood", board(0.14, 0.2, width + 0.1, 0.035), {
      at: [end + 0.05, -0.12, z],
      color: 0x8a5d3c,
    });
    // Posts every 2.2 m, roped rails on the outer side and the seaward end.
    const railed = [];
    for (let j = 0; j < 9; j++) {
      const x = end - 0.2 - 2.2 * j;
      for (const edge of [-1, 1]) {
        const outer = edge === side;
        const pz = z + edge * (width / 2 - 0.13) + (outer ? edge * 0.06 : 0);
        const rail = outer && (side > 0 || Math.abs(x) > 1.6);
        post(bins, x, pz, rail ? 0.98 : -0.03, outer ? 0.165 : 0.15, rand, rail);
        if (rail) {
          lashing(bins, x, 0.78, pz, rand);
          if (j && (side > 0 || x > 1.6 || x < -3.8)) railed.push([x, pz]);
        }
        if (x > -8.6) {
          barnacles(bins, x, pz, 0.168, rand);
          if (!rail) lashing(bins, x, -0.19, pz, rand, 2);
          foam.push([x, pz]);
        }
      }
    }
    for (const [x, pz] of railed)
      for (const [y, drop] of [
        [0.84, 0.13],
        [0.42, 0.09],
      ])
        bins.add("rope", rope(sag([x, y, pz], [x + 2.2, y, pz], drop), 0.037), {
          color: 0xdcc08c,
        });
    // The pool's edge: painted timber, red and white, the paint knocked off here and there.
    for (let j = 0; j < 18; j++) {
      const paintOn = j % 2 ? CREAM : RED,
        seed = rand() * 90;
      bins.add("wood", board(0.97, 0.06, 0.2, 0.022), {
        at: [end - j - 0.5, -0.006, side * 9.5],
        uv: [rand() * 3, rand()],
        color: (x, y, zz) => {
          const n = Math.sin(x * 9.1 + seed) * Math.sin(zz * 41 + x * 4.3 + seed * 2);
          return n > 0.62 ? wood.set(0x9a6b47) : wood.set(paintOn);
        },
      });
    }
    // The rescue flag's pole at the sea end, and the bunting's other one.
    for (const [pz, h, r] of [
      [side * 9.78, 3.6, 0.075],
      [side * (9.4 + width), 3, 0.062],
    ]) {
      bins.add(
        "wood",
        turned(
          [
            [r * 1.2, 0],
            [r, h - 0.1],
            [r * 0.7, h],
          ],
          8,
        ),
        { at: [8.85, 0, pz], color: 0xd8b98e },
      );
      bins.add("paint", new THREE.SphereGeometry(r * 1.25, 8, 6), {
        at: [8.85, h + 0.02, pz],
        color: 0xd9a441,
      });
      lashing(bins, 8.85, 0.1, pz, rand, 2);
    }
  }
  // The boardwalk in from the gate.
  for (let j = 0; j < 30; j++) {
    bins.add("wood", board(3.4 + rand() * 0.08, 0.13, 0.37, 0.022), {
      at: [(rand() - 0.5) * 0.04, -0.066, -17.2 - j * 0.4],
      color: rand() < 0.12 ? DARK[0] : TONES[Math.floor(rand() * TONES.length)],
      uv: [rand() * 3, rand()],
    });
  }
  // The fuse box's post and little roof at the seaward end.
  const box = venue.fixtures.fuseBox;
  bins.add("wood", board(0.3, 2.4, 1.4, 0.05), { at: [box.x + 0.38, 1.2, box.z], color: 0x6d513c });
  bins.add("wood", board(0.95, 0.12, 1.7, 0.04), {
    at: [box.x + 0.2, 2.47, box.z],
    rot: [0, 0, 0.12],
    color: 0x3f8f91,
  });
  foamRings(w, ctx, foam);
  clutter(bins);
  shade(w, ctx);
}

// A soft white ring where each post stands in the water.
function foamRings(w, ctx, at) {
  const size = 64,
    data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5) / size - 0.5,
        dy = (y + 0.5) / size - 0.5,
        a = Math.atan2(dy, dx),
        d = Math.hypot(dx, dy) * 2;
      const ragged = d + 0.07 * Math.sin(a * 7) + 0.05 * Math.sin(a * 13 + 2);
      const ring = Math.max(0, 1 - Math.abs(ragged - 0.55) / 0.3);
      data.set([245, 255, 252, Math.round(235 * ring * ring)], (y * size + x) * 4);
    }
  const map = new THREE.DataTexture(data, size, size);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  w.textures.push(map);
  const rings = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: 0.8 }),
    at.length,
  );
  rings.name = "beach:foam";
  const m = new THREE.Matrix4();
  at.forEach(([x, z], i) =>
    rings.setMatrixAt(i, m.makeRotationY(i * 1.7).setPosition(x, WAVE.water + 0.02, z)),
  );
  rings.renderOrder = 4;
  rings.computeBoundingSphere();
  ctx.live.add(rings);
}

// What lies about on the jetties, past the walking floor (the deck's edges: z -15.2 and 12.65, x 8.6): crates, a coiled rope,
// a lantern, a bucket (the crabs are beach-things.mjs's).
function clutter(bins) {
  const crate = (x, z, size, turn, y = 0) => {
    bins.add("wood", board(size, size, size, 0.035), {
      at: [x, y + size / 2, z],
      rot: [0, turn, 0],
      color: 0x9c7450,
    });
    for (const dy of [0.04, size - 0.04])
      bins.add("wood", board(size + 0.05, 0.075, size + 0.05, 0.02), {
        at: [x, y + dy, z],
        rot: [0, turn, 0],
        color: 0x715238,
      });
    for (const s of [-1, 1])
      bins.add("wood", board(0.07, size * 1.2, 0.04, 0.012), {
        at: [x + Math.sin(turn) * (size / 2 + 0.01), y + size / 2, z + Math.cos(turn) * (size / 2 + 0.01)],
        rot: [0, turn, s * 0.75],
        color: 0x715238,
      });
  };
  const coil = (x, z) => {
    const points = [];
    for (let i = 0; i <= 70; i++) {
      const a = (i / 70) * TAU * 3.4,
        r = 0.34 - 0.2 * (i / 70);
      points.push([x + Math.cos(a) * r, 0.045 + 0.02 * (i / 70), z + Math.sin(a) * r]);
    }
    points.push([x + 0.3, 0.04, z - 0.3], [x + 0.62, 0.04, z - 0.22]);
    bins.add("rope", rope(points, 0.042, 5, 90), { color: 0xd9b878 });
  };
  const lantern = (x, z) => {
    const brass = 0xc69a3c;
    bins.add(
      "paint",
      turned(
        [
          [0.001, 0],
          [0.19, 0],
          [0.19, 0.07],
          [0.13, 0.1],
        ],
        8,
      ),
      { at: [x, 0, z], color: brass },
    );
    bins.add(
      "paint",
      turned(
        [
          [0.11, 0.1],
          [0.15, 0.24],
          [0.11, 0.38],
        ],
        8,
      ),
      { at: [x, 0, z], color: 0xfff0b0 },
    );
    bins.add(
      "paint",
      turned(
        [
          [0.17, 0.38],
          [0.1, 0.48],
          [0.001, 0.5],
        ],
        8,
      ),
      { at: [x, 0, z], color: brass },
    );
    bins.add("paint", new THREE.TorusGeometry(0.09, 0.018, 5, 10), { at: [x, 0.56, z], color: brass });
  };
  const bucket = (x, z) => {
    bins.add(
      "paint",
      turned(
        [
          [0.001, 0.02],
          [0.17, 0],
          [0.23, 0.34],
          [0.2, 0.34],
          [0.16, 0.12],
          [0.001, 0.12],
        ],
        12,
      ),
      {
        at: [x, 0, z],
        color: 0x2b93a8,
      },
    );
    bins.add("paint", new THREE.TorusGeometry(0.22, 0.014, 4, 14, Math.PI), {
      at: [x, 0.33, z],
      color: 0xe8e2d2,
    });
  };
  // the life guard's jetty: beyond the walking floor at z 12.65, and along the sea end
  crate(7.7, 13.12, 0.55, 0.15);
  crate(6.95, 13.15, 0.46, -0.3);
  crate(7.62, 13.1, 0.38, 0.5, 0.55);
  coil(4.3, 13.1);
  lantern(2.4, 13.15);
  coil(8.95, 10.4);
  // the other one: beyond z -15.2
  crate(7.9, -16.2, 0.66, 0.2);
  crate(7.05, -16.3, 0.52, -0.25);
  crate(7.8, -16.2, 0.42, 0.6, 0.66);
  coil(4.6, -15.95);
  bucket(2.9, -15.9);
  lantern(-0.6, -15.9);
  coil(8.95, -10.3);
  crate(8.95, -14.7, 0.46, 0.1);
}

// The jetties' shade on the water: a soft dark band along the pool's edge, broad under the left one (the sun is that side).
function shade(w, ctx) {
  const n = 64,
    data = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) data.set([4, 38, 62, Math.round(150 * (1 - i / (n - 1)) ** 1.4)], i * 4);
  const map = new THREE.DataTexture(data, 1, n);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  w.textures.push(map);
  const material = new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  // [the edge's z, how far out (signed)]
  const bands = [
    [-WAVE.halfZ, 1.7],
    [WAVE.halfZ, -0.75],
    [WAVE.halfZ + 4.3, 1.5],
  ];
  const pos = [],
    uv = [],
    idx = [];
  bands.forEach(([z, out], i) => {
    pos.push(-8.6, 0, z, 9.2, 0, z, 9.2, 0, z + out, -8.6, 0, z + out);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, material);
  m.name = "beach:shade";
  m.position.y = WAVE.water + 0.025;
  m.renderOrder = 4;
  ctx.live.add(m);
}
