// The water bench: a tiled basin with a ladder, a rope, balls, a swimmer and a wall of bright windows, drawn with the game's own
// water (dist/scene/water.mjs) and a small copy of what the picture pipeline gives it (the scene's colour and depth, a probe). For
// working on the water in seconds rather than minutes. Open /tools/art/water-bench/ from a server at the repository's root:
//   ?view=top|eye|low  &look=club  &secs=6 (how long the swimmer has been swimming)  &scene=0 (as at Low)  &dirty= &brown= &yellow= &dark=
import * as THREE from "../../../dist/assets/three.module.js";
import { createWater, addCaustics } from "../../../dist/scene/water.mjs";

const Q = new URLSearchParams(location.search),
  num = (n, d) => (Q.has(n) ? Number(Q.get(n)) : d);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x6b5138);

const HX = 6.4,
  HZ = 8.5,
  BED = -1.33;
function tiles(base, grout, size = 16) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = grout;
  g.fillRect(0, 0, 512, 512);
  const s = 512 / size;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      g.fillStyle = base;
      g.fillRect(x * s + 1.2, y * s + 1.2, s - 2.4, s - 2.4);
      g.fillStyle = `rgba(${rnd() > 0.5 ? "255,255,255" : "0,40,60"},${rnd() * 0.09})`;
      g.fillRect(x * s + 1.2, y * s + 1.2, s - 2.4, s - 2.4);
    }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
const w = {
  scene,
  renderer,
  textures: [],
  updaters: [],
  waterTargets: [],
  people: new Map(),
  floaters: [],
  poolUniforms: { uTime: { value: 0 }, uCaustic: { value: num("caustic", 1) } },
};
const frame = {
  tScene: { value: null },
  tDepth: { value: null },
  uHasScene: { value: num("scene", 1) },
  uRes: { value: new THREE.Vector2(innerWidth, innerHeight) },
  uNearFar: { value: new THREE.Vector2(0.1, 120) },
};
const probe = {
  tProbe: { value: null },
  uProbePos: { value: new THREE.Vector3(0, 2.5, 0) },
  uProbeMin: { value: new THREE.Vector3(-15, -0.25, -14) },
  uProbeMax: { value: new THREE.Vector3(15, 9, 16) },
};
w.picture = { frame, probe, reads() {} };

const lit = (params, strength = 1) => {
  const m = new THREE.MeshStandardMaterial(params);
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vAt;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      "#include <common>\nvarying vec3 vAt;",
    );
    addCaustics(w, shader, { position: "vAt", under: "step(vAt.y, -0.25)", strength });
  };
  return m;
};
function box(sx, sy, sz, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  return m;
}
// floor and walls of the basin, lane lines, coping, deck
const floorTex = tiles("#a9d8d6", "#6fa5ab");
floorTex.repeat.set(HX, HZ);
box(HX * 2, 0.2, HZ * 2, lit({ map: floorTex, roughness: 0.55 }), 0, BED - 0.1, 0);
const wallTex = tiles("#9fd3d4", "#5f97a0");
wallTex.repeat.set(8, 0.65);
const wall = lit({ map: wallTex, roughness: 0.5 });
for (const s of [-1, 1]) {
  box(0.2, 1.1, HZ * 2, wall, s * (HX + 0.1), -0.8, 0);
  box(HX * 2 + 0.4, 1.1, 0.2, wall, 0, -0.8, s * (HZ + 0.1));
  box(HX * 2, 0.16, 0.02, lit({ color: 0x1c5563 }), 0, -0.36, s * (HZ - 0.01));
  box(0.02, 0.16, HZ * 2, lit({ color: 0x1c5563 }), s * (HX - 0.01), -0.36, 0);
}
for (const x of [-4.8, -1.6, 1.6, 4.8])
  box(0.18, 0.02, HZ * 2 - 3, lit({ color: 0x12415c }), x, BED + 0.01, 0);
const stone = new THREE.MeshStandardMaterial({ color: 0xe3cf9f, roughness: 0.6 });
const deck = new THREE.MeshStandardMaterial({ map: tiles("#c98a52", "#8f6440", 8), roughness: 0.6 });
deck.map.repeat.set(6, 6);
for (const s of [-1, 1]) {
  box(0.4, 0.2, HZ * 2 + 0.8, stone, s * (HX + 0.2), -0.02, 0);
  box(HX * 2, 0.2, 0.4, stone, 0, -0.02, s * (HZ + 0.2));
  box(10, 0.3, HZ * 2 + 12, deck, s * (HX + 5.3), -0.2, 0);
  box(HX * 2 + 0.6, 0.3, 6, deck, 0, -0.2, s * (HZ + 3.3));
}
// ladder, rope, balls
const steel = new THREE.MeshStandardMaterial({ color: 0xdfe6e4, metalness: 0.8, roughness: 0.25 });
for (const dz of [-0.45, 0.45]) {
  const curve = new THREE.CatmullRomCurve3(
    [
      [0, -0.95],
      [0, 0.4],
      [0.45, 0.8],
      [0.7, 0.3],
      [0.7, 0],
    ].map(([o, y]) => new THREE.Vector3(HX + o, y, -4 + dz)),
  );
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.05, 8), steel));
}
const floats = [0xc23b2a, 0x1f5e9c, 0xf0ead6].map(
  (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.35 }),
);
const bead = new THREE.SphereGeometry(0.115, 12, 8);
for (const x of [-3.2, 0, 3.2])
  for (let k = 0; k < 68; k++) {
    const m = new THREE.Mesh(bead, floats[Math.abs(-8.2 + k * 0.245) > 5.8 ? 0 : 1 + (k % 2)]);
    m.position.set(x, -0.22, -8.2 + k * 0.245);
    m.scale.set(1, 0.85, 1.2);
    m.castShadow = true;
    scene.add(m);
  }
for (const [x, z, color] of [
  [-5, 3, 0xe05a4a],
  [4.5, -6, 0xf2c24a],
]) {
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.35, 20, 14),
    new THREE.MeshStandardMaterial({ color, roughness: 0.4 }),
  );
  ball.position.set(x, -0.12, z);
  ball.castShadow = true;
  scene.add(ball);
  w.floaters.push(ball);
}
// a swimmer
const swimmer = new THREE.Group();
const skin = lit({ color: 0xc47a4c, roughness: 0.6 });
const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.9, 6, 12), skin);
body.rotation.x = Math.PI / 2;
body.position.y = -0.02;
const head = new THREE.Mesh(
  new THREE.SphereGeometry(0.22, 16, 12),
  new THREE.MeshStandardMaterial({ color: 0x1d3f7a }),
);
head.position.set(0, 0.08, 0.75);
const legs = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.7, 4, 8), skin);
legs.rotation.x = Math.PI / 2;
legs.position.set(0, -0.2, -1);
swimmer.add(body, head, legs);
swimmer.position.set(1.6, -0.26, 0);
scene.add(swimmer);
w.people.set(1, swimmer);
// the far wall with windows
const plaster = new THREE.MeshStandardMaterial({ color: 0xd9c49a, roughness: 0.9 });
const glass = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.6, 1.8) });
box(0.4, 9, 30, plaster, 15, 4.5, 0);
box(30, 9, 0.4, plaster, 0, 4.5, HZ + 7);
box(30, 9, 0.4, plaster, 0, 4.5, -HZ - 7);
for (let k = -3; k <= 3; k++) {
  box(0.1, 4.2, 2.4, glass, 14.75, 4, k * 3.6).castShadow = false;
  box(0.2, 4.2, 0.1, plaster, 14.65, 4, k * 3.6);
  box(2.4, 4, 0.1, glass, k * 3.8, 4, HZ + 6.75).castShadow = false;
}
box(0.3, 1.6, 30, new THREE.MeshStandardMaterial({ color: 0x1d5c47, roughness: 0.3 }), 14.7, 0.8, 0);

scene.add(new THREE.HemisphereLight(0xcfe4ff, 0x8a6a4a, 1.2));
const sun = new THREE.DirectionalLight(0xffd9a0, 2.6);
sun.position.set(9, 12, -5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 50 });
sun.shadow.normalBias = 0.03;
scene.add(sun);

const geo = new THREE.PlaneGeometry(HX * 2, HZ * 2, 64, 80);
geo.rotateX(-Math.PI / 2);
const water = createWater(w, geo, Q.get("look") || "club", { half: [HX, HZ], bed: BED });
water.position.y = -0.25;
scene.add(water);
w.water = water;
const U = water.material.uniforms;
U.uSun.value.set(0.55, 0.62, -0.1).normalize();
U.uDirty.value = num("dirty", 0);
U.uBrown.value = num("brown", 0);
U.uYellow.value = num("yellow", 0);
U.uLight.value = 1 - num("dark", 0);

const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 120);
const view = Q.get("view") || "top";
if (view === "top") {
  camera.position.set(-17, 18, 0);
  camera.lookAt(0.8, 0, 0);
} else if (view === "eye") {
  camera.fov = 68;
  camera.position.set(-HX - 0.5, 1.5, -2);
  camera.lookAt(1, -0.5, 0.5);
} else {
  camera.fov = 45;
  camera.position.set(-1, 2.2, -5.5);
  camera.lookAt(3, -0.3, 0.5);
}
camera.updateProjectionMatrix();

const target = new THREE.WebGLRenderTarget(innerWidth, innerHeight, {
  type: THREE.HalfFloatType,
  depthTexture: new THREE.DepthTexture(innerWidth, innerHeight),
});
const cube = new THREE.WebGLCubeRenderTarget(128, {
  type: THREE.HalfFloatType,
  generateMipmaps: true,
  minFilter: THREE.LinearMipmapLinearFilter,
});
function draw() {
  water.visible = false;
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  frame.tScene.value = target.texture;
  frame.tDepth.value = target.depthTexture;
  water.visible = true;
  renderer.setRenderTarget(null);
  renderer.render(scene, camera);
}
const at = (t) => {
  w.poolUniforms.uTime.value = U.uTime.value = t;
  swimmer.position.z = -5 + ((t * 1.1) % 11);
  scene.updateMatrixWorld();
  for (const u of w.updaters) u(t, 1 / 60, w);
};
const secs = num("secs", 6);
setTimeout(() => {
  const cc = new THREE.CubeCamera(0.1, 80, cube);
  cc.position.copy(probe.uProbePos.value);
  water.visible = false;
  cc.update(renderer, scene);
  probe.tProbe.value = cube.texture;
  water.visible = true;
  let t = 0;
  for (; t < secs; t += 1 / 30) at(t);
  draw();
  draw();
  window.__done = true;
  if (Q.has("live")) {
    const run = () => {
      at((t += 1 / 60));
      draw();
      requestAnimationFrame(run);
    };
    run();
  }
}, 700);
