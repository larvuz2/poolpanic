// A surfacing reef shark. Local +Z is the nose. Only the tail has a separate
// joint, so the entire animal is two solid draws, even during a close-up.
import { THREE } from "./kit.mjs";
import { bake } from "./geom.mjs";
import { WAVE, surfaceAt } from "../waves.mjs";

const BLUE = 0x35638d,
  INK = 0x102943,
  FIN = 0x254567,
  WHITE = 0xfffbec;

function fin(w, parent, outline, color) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelThickness: 0.045,
    bevelSize: 0.04,
    bevelSegments: 1,
  }).translate(0, 0, -0.04);
  return w.mesh(geo, color, 0, 0, 0, parent);
}

function animal(w, root, material) {
  const body = w.group(0, 0, 0, root);
  w.ball(1, BLUE, 0, 0, 0.24, body, [0.58, 0.53, 1.26]);
  w.ball(1, WHITE, 0, -0.18, 0.38, body, [0.55, 0.4, 1.09]);
  w.cyl(0.47, 0.13, 1.26, BLUE, 0, 0, -0.85, body).rotation.x = Math.PI / 2;
  fin(
    w,
    body,
    [
      [-0.46, 0.36],
      [-0.52, 0.85],
      [-0.63, 1.26],
      [-0.37, 1.13],
      [-0.06, 0.83],
      [0.26, 0.38],
    ],
    FIN,
  ).rotation.y = -Math.PI / 2;
  for (const side of [-1, 1]) {
    const flipper = fin(
      w,
      body,
      [
        [0.34, 0.27],
        [0.84, 0.06],
        [1.3, -0.55],
        [0.42, -0.39],
      ],
      BLUE,
    );
    flipper.rotation.x = Math.PI / 2;
    flipper.scale.x = side;
    w.ball(0.175, WHITE, side * 0.414, 0.19, 0.93, body);
    w.ball(0.115, INK, side * 0.485, 0.22, 1.01, body);
    w.ball(0.042, 0xffffff, side * 0.51, 0.31, 1.07, body);
    w.ball(0.035, INK, side * 0.158, 0.144, 1.412, body);
    for (let j = 0; j < 3; j++)
      w.ball(0.04, FIN, side * 0.55, 0.09, 0.18 + j * 0.12, body, [1, 4, 0.55]).rotation.x = -0.28;
  }
  bake(body, material);
  const tail = w.group(0, 0, -1.23, root);
  fin(
    w,
    tail,
    [
      [0.15, 0],
      [-0.17, 0.19],
      [-0.87, 0.76],
      [-0.76, 0.37],
      [-0.55, 0],
      [-0.78, -0.5],
      [-0.24, -0.27],
    ],
    FIN,
  ).rotation.y = -Math.PI / 2;
  bake(tail, material);
  return tail;
}

export function buildShark({ w, live }, material) {
  const root = w.group(0, 0, 0, live);
  root.name = "Reef shark";
  const tail = animal(w, root, material);
  const spray = w.group(0, 0, 0, root);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 9; j++) {
      const drop = w.ball(0.065, WHITE, side * (0.5 + j * 0.083), 0, 0.73 - j * 0.32, spray, [
        0.9,
        0.55,
        2 - j * 0.1,
      ]);
      drop.rotation.y = -side * 0.27;
    }
  }
  bake(spray, material).castShadow = false;
  const target = w.ring(0.77, 0xff4925);
  target.renderOrder = 3;
  live.add(target);
  root.visible = target.visible = false;
  // A fin cuts across the arrival shot, without starting an incident during the intro.
  const cameo = { x: 1.7, angle: 0, z: 0 };
  w.updaters.push((time, dt, world, sim) => {
    const intro = world.cinematic?.kind === "venue";
    if (intro) cameo.z = (world.cinematic.inShot - 0.95) * 4.6;
    const s = intro ? cameo : sim.shark;
    root.visible = !!s;
    target.visible = !intro && !!s && !s.retreat;
    if (!s) return;
    const dive = intro ? 0.21 : s.retreat ? Math.max(0, 2.8 - s.retreat) : 0;
    const beat = Math.sin(time * 7);
    const bob = 0.07 * Math.sin(time * 3);
    const sea = WAVE.water + surfaceAt(sim.waves.list, s.x);
    root.position.set(s.x, sea + bob - dive, s.z);
    root.rotation.set(dive * 0.16, s.angle + 0.08 * beat, 0.1 * beat, "YXZ");
    tail.rotation.y = 0.58 * beat;
    spray.position.y = 0.055 - bob;
    spray.visible = intro || !dive;
    if (target.visible) {
      const p = sim.get(s.target);
      target.visible = !!p;
      if (p) {
        target.position.set(p.x, WAVE.water + 0.08 + surfaceAt(sim.waves.list, p.x), p.z);
        target.scale.setScalar(1 + 0.16 * beat);
      }
    }
  });
}
