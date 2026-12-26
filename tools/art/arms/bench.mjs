// The arms' bench (tools/art/arms/bench.cjs runs it in a browser): the Coach Cam's own hands, items and poses, alone, lit like
// a pool, one picture a cell.
import * as THREE from "/assets/three.module.js";
import { PoolWorld } from "/scene.mjs";
import { PoolSimulation } from "/sim.mjs";
import { loadArms, POSES } from "/scene/arms.mjs";
import { HAND_POSES } from "/scene/coach-cam.mjs";
import { loadProp, CARRY_PROPS } from "/scene/prop-models.mjs";

const box = document.createElement("div");
box.style.cssText = "width:1600px;height:900px;position:fixed;left:-9999px";
document.body.append(box);

window.bench = async function (cells, { cols = 3, w = 640, h = 360, fov = 56, side = null } = {}) {
  if (!window.__world) {
    await Promise.all([
      ...["waters", "brooks", "rivers", "storm", "fontaine", "marsh"].map((w) => loadArms(w)),
      loadProp("mop"),
      ...CARRY_PROPS.map((n) => loadProp(n)),
    ]);
    window.__world = new PoolWorld(box, () => {}, { headless: true });
  }
  const world = window.__world,
    cam = world.coachCam;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(w, h);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  // a pool hall's light round it: warm windows, pale water below
  const env = new THREE.Scene();
  env.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(10, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader:
          "varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
        fragmentShader:
          "varying vec3 d; void main(){ vec3 c = mix(vec3(.3,.45,.45), vec3(.85,.7,.55), smoothstep(-.4,.2,d.y)); c = mix(c, vec3(.55,.62,.75), smoothstep(.3,.9,d.y)); c += vec3(3.,2.4,1.6)*pow(max(dot(d, normalize(vec3(-.7,.5,-.4))),0.),12.); gl_FragColor = vec4(c,1.); }",
      }),
    ),
  );
  const pmrem = new THREE.PMREMGenerator(renderer).fromScene(env).texture;
  const out = document.createElement("canvas");
  const rows = Math.ceil(cells.length / cols);
  out.width = cols * w;
  out.height = rows * h;
  const g = out.getContext("2d");
  const camera = new THREE.PerspectiveCamera(fov, w / h, 0.01, 12);
  let time = 0;
  for (const [n, cell] of cells.entries()) {
    const sim = new PoolSimulation(3, 5);
    sim.start();
    const c = sim.coach;
    Object.assign(c, cell.coach || {});
    if (cell.carry) c.carry = cell.carry;
    if (cell.look) c.look = cell.look;
    cam.reset(sim);
    cam.itemKind = undefined;
    cam.reachT = 1;
    cam.flail = cam.whistleT = cam.cardT = 0;
    cam.dress(c.look || "waters");
    const venue = world.venue;
    if (cell.waves) world.venue = { ...venue, waves: true };
    time = 0;
    cam.bob.phase = 0;
    // (another rest to try: {pose: {rest: {p, f, b}, restOther: …}})
    for (const k of ["rest", "restOther"])
      Object.assign(
        HAND_POSES[k],
        ((window.__keep ||= {})[k] ||= { ...HAND_POSES[k] }),
        (cell.pose || {})[k],
      );
    cam.restHands();
    const frames = cell.frames || 90;
    for (let f = 0; f < frames; f++) {
      time += 1 / 60;
      if (cell.react && f === frames - (cell.after || 1)) cam.react(cell.react, {});
      const speed = cell.speed || 0;
      cam.bob.phase += (speed / 60) * 2.6;
      cam.poseHands(sim, time, 1 / 60, {
        speed,
        dash: !!cell.dash,
        air: !!cell.air,
        motion: 1,
        healing: c.busy?.kind === "heal",
      });
    }
    cam.lighting(sim, time);
    cam.hemi.intensity = 0.8;
    cam.key.intensity = 1.9;
    cam.key.color.set(0xffe2bd);
    cam.scene.environment = pmrem;
    cam.scene.environmentIntensity = 0.55;
    cam.scene.background = new THREE.Color(0x7fb4b8);
    camera.position.set(0, 0, 0);
    camera.rotation.set(0, 0, 0);
    if (cell.cam) {
      camera.position.set(...cell.cam);
      camera.lookAt(...cell.to);
    }
    camera.fov = cell.fov || fov;
    camera.updateProjectionMatrix();
    renderer.render(cam.scene, camera);
    const x = (n % cols) * w,
      y = Math.floor(n / cols) * h;
    g.drawImage(renderer.domElement, x, y);
    g.fillStyle = "#000";
    g.font = "16px sans-serif";
    g.fillText(cell.label || "", x + 8, y + 20);
    world.venue = venue;
  }
  renderer.dispose();
  return out.toDataURL("image/png");
};
window.benchReady = true;

// Each carried item alone, from the side (z right, y up), from behind (x right) and from above, on a grid of 0.1: where its
// handle is, in the item's own frame (HOLDS' `grip`).
window.items = async function (kinds) {
  await Promise.all([
    ...["waters", "brooks", "rivers", "storm", "fontaine", "marsh"].map((w) => loadArms(w)),
    loadProp("mop"),
    ...CARRY_PROPS.map((n) => loadProp(n)),
  ]);
  const world = (window.__world ||= new PoolWorld(box, () => {}, { headless: true }));
  const cell = 300;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(cell, cell);
  const out = document.createElement("canvas");
  out.width = cell * 3;
  out.height = cell * kinds.length;
  const g = out.getContext("2d");
  for (const [row, kind] of kinds.entries()) {
    const venue = world.venue;
    if (kind === "tube") world.venue = { ...venue, waves: true };
    const item =
      kind === "fishnet" ? world.coachCam.fishNetView() : world.carryObject(kind === "tube" ? "fins" : kind);
    world.venue = venue;
    item.updateMatrixWorld(true);
    const size = new THREE.Box3();
    item.traverseVisible((o) => {
      if (o.isMesh) size.expandByObject(o);
    });
    const c = size.getCenter(new THREE.Vector3()),
      half = Math.max(...size.getSize(new THREE.Vector3()).toArray()) * 0.55;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x8fa8b0);
    scene.add(
      item,
      new THREE.HemisphereLight(0xffffff, 0x555555, 2),
      new THREE.DirectionalLight(0xffffff, 1.2),
    );
    const views = [
      ["side", [1, 0, 0], [0, 1, 0], "z", "y", -1],
      ["back", [0, 0, 1], [0, 1, 0], "x", "y", 1],
      ["top", [0, 1, 0], [0, 0, -1], "x", "z", 1],
    ];
    for (const [i, [name, from, up, h, v, hs]] of views.entries()) {
      const cam = new THREE.OrthographicCamera(-half, half, half, -half, 0.01, 40);
      cam.position.copy(c).addScaledVector(new THREE.Vector3(...from), 10);
      cam.up.set(...up);
      cam.lookAt(c);
      renderer.render(scene, cam);
      g.drawImage(renderer.domElement, i * cell, row * cell);
      g.strokeStyle = "rgba(0,0,0,.25)";
      g.fillStyle = "#000";
      g.font = "11px sans-serif";
      const vs = v === "z" ? -1 : 1;
      for (let t = -3; t <= 3; t += 0.1) {
        const u = Math.round(t * 10) / 10;
        const x = cell / 2 + ((u - c[h]) * hs * cell) / (2 * half),
          y = cell / 2 - ((u - c[v]) * vs * cell) / (2 * half);
        if (x > 0 && x < cell) {
          g.fillRect(i * cell + x, row * cell, u === 0 ? 2 : 0.5, cell);
          if (Math.round(u * 10) % 2 === 0) g.fillText(u, i * cell + x + 1, row * cell + cell - 3);
        }
        if (y > 0 && y < cell) {
          g.fillRect(i * cell, row * cell + y, cell, u === 0 ? 2 : 0.5);
          if (Math.round(u * 10) % 2 === 0) g.fillText(u, i * cell + 2, row * cell + y - 1);
        }
      }
      g.fillText(`${kind} ${name} (${h} →, ${v} ↑)`, i * cell + 24, row * cell + 12);
    }
  }
  renderer.dispose();
  return out.toDataURL("image/png");
};
