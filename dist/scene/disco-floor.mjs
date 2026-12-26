// The middle of the Aqua Disco's pool floor (26 December 2026): the model's gold disc turned grey-brown under the water (which
// takes the red out of everything) and read as a drain. Over it, a mirror ball laid in mosaic: square facets of silver, ice blue
// and pink round a ball's curve, a ring of bright tiles round it, and glints that twinkle to the beat.
import { THREE } from "./kit.mjs";

const SIZE = 512,
  BALL = 0.86; // (the ball's share of the disc; the rest is its ring)
const hash = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
// (cool colours, which the water keeps)
const TONES = [
  [226, 244, 255],
  [150, 222, 255],
  [255, 170, 232],
  [196, 180, 255],
  [255, 255, 255],
  [110, 190, 245],
];
const GLINTS = [
  [-0.34, -0.42, 0.3],
  [0.4, -0.1, 0.19],
  [-0.12, 0.33, 0.15],
  [0.5, 0.52, 0.12],
  [-0.56, 0.12, 0.11],
  [0.14, -0.6, 0.13],
];

export function mirrorBallTexels(size = SIZE) {
  const ball = new Uint8Array(size * size * 4),
    glint = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = ((i + 0.5) / size) * 2 - 1,
        y = ((j + 0.5) / size) * 2 - 1,
        r = Math.hypot(x, y),
        at = (j * size + i) * 4;
      let tone = TONES[0],
        light = 0,
        grout = false;
      if (r < BALL) {
        // (where on the ball: latitude and longitude, one facet a step of each)
        const bx = x / BALL,
          by = y / BALL,
          lat = Math.asin(by),
          lon = Math.asin(Math.max(-1, Math.min(1, bx / Math.max(1e-4, Math.cos(lat))))),
          STEP = Math.PI / 15,
          a = lat / STEP + 7.5,
          b = lon / STEP + 7.5,
          row = Math.floor(a),
          col = Math.floor(b),
          clat = (row - 7) * STEP,
          clon = (col - 7) * STEP,
          nx = Math.sin(clon) * Math.cos(clat),
          ny = Math.sin(clat),
          nz = Math.cos(clon) * Math.cos(clat),
          face = Math.max(0, nx * -0.45 + ny * -0.55 + nz * 0.7),
          h = hash(row, col);
        tone = TONES[Math.floor(h * TONES.length) % TONES.length];
        light = 0.6 + 0.5 * face + (hash(col, row + 9) > 0.82 ? 0.45 : 0) + 0.2 * (h - 0.5);
        // (each tile a little brighter at one corner, as glass is)
        light += 0.12 * (0.5 - (a - row)) + 0.08 * (0.5 - (b - col));
        grout = a - row < 0.09 || b - col < 0.09;
      } else if (r < 0.985) {
        const turn = (Math.atan2(y, x) / (Math.PI * 2)) * 72,
          k = Math.floor(turn);
        tone = k % 2 ? TONES[2] : TONES[1];
        light = 0.82 + 0.3 * (hash(k, 3) - 0.5);
        grout = turn - k < 0.12 || r < BALL + 0.025;
      } else continue;
      const k = grout ? 0.42 : Math.min(1.3, light);
      for (let c = 0; c < 3; c++) ball[at + c] = Math.min(255, Math.round(tone[c] * k));
      ball[at + 3] = 255;
      let star = 0;
      for (const [gx, gy, reach] of GLINTS) {
        const dx = Math.abs(x - gx) / reach,
          dy = Math.abs(y - gy) / reach;
        if (dx > 1 || dy > 1) continue;
        const rays = Math.max(
          (1 - dx) ** 2 * Math.max(0, 1 - dy * 11),
          (1 - dy) ** 2 * Math.max(0, 1 - dx * 11),
        );
        star += rays + Math.max(0, 1 - Math.hypot(dx, dy) * 3.2) ** 2;
      }
      for (let c = 0; c < 3; c++) glint[at + c] = Math.min(255, Math.round(255 * star));
      glint[at + 3] = 255;
    }
  return { ball, glint };
}

function picture(w, texels) {
  const t = new THREE.DataTexture(texels, SIZE, SIZE);
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  w.textures.push(t); // (freed with the venue)
  return t;
}

// Laid at `y`, just over the model's disc; `beats` is the disco's list of what moves to its song.
export function mirrorFloor(w, beats, y) {
  const texels = mirrorBallTexels(),
    map = picture(w, texels.ball),
    shape = new THREE.CircleGeometry(1.9, 56).rotateX(-Math.PI / 2);
  const tiles = new THREE.MeshStandardMaterial({
    map,
    emissiveMap: map,
    emissive: 0xffffff,
    emissiveIntensity: 1.1,
    roughness: 0.18,
    metalness: 0.15,
  });
  const floor = new THREE.Mesh(shape, tiles);
  floor.name = "disco:mirror-floor";
  floor.position.y = y;
  floor.receiveShadow = true;
  const shine = new THREE.Mesh(
    shape,
    new THREE.MeshBasicMaterial({
      map: picture(w, texels.glint),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  shine.name = "disco:mirror-glints";
  shine.position.y = y + 0.004;
  w.scene.add(floor, shine);
  w.liveProps.push(floor, shine);
  beats.push((t, d, p, lit) => {
    tiles.emissiveIntensity = lit * (1.0 + 0.3 * p);
    shine.material.opacity = lit * (0.55 + 0.45 * Math.sin(t * 2.3) * p);
  });
}
