// The achievement icons' studio (run in the page by studio.cjs: P, s, w are the game's pool, simulation and world).
// Every icon is one bold subject built here from the game's own models (the carried props, the characters) and from simple
// toy shapes in the same plastic material, lit by the same three lights, framed to fill about 80% of a square.
const THREE = await import('/assets/three.module.js');
const { GLTFLoader } = await import('/assets/GLTFLoader.js');
const { clone } = await import('/assets/SkeletonUtils.js');
const { RoundedBoxGeometry } = await import('/assets/RoundedBoxGeometry.js');
const { CoachFace } = await import('/scene/coach-face.mjs');
const V3 = THREE.Vector3;
const renderer = w.renderer || w.r;

// ---- the studio: nothing of the venue is seen (layer 1 only), a camera and three lights of its own
for (const c of s.coaches || [s.coach]) { c.x = 400; c.z = 400; }
s.people.length = 0;
s.visitors.length = 0;
for (const g of w.coachGroups || []) g.visible = false;
for (const g of w.people?.values?.() || []) g.visible = false;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
let curBg = new THREE.Color(1, 1, 1);
Object.defineProperty(w.scene, 'background', { get: () => curBg, set: () => {}, configurable: true });
Object.defineProperty(w.scene, 'fog', { get: () => null, set: () => {}, configurable: true });
const root = new THREE.Group();
root.name = 'studio';
w.scene.add(root);
const stage = new THREE.Group(); // the subject, rebuilt for every shot
const rig = new THREE.Group(); // the lights, turned with the camera
root.add(stage, rig);
const L1 = (o) => { o.traverse((q) => q.layers.set(1)); return o; };
const hemi = new THREE.HemisphereLight(0xf4f8ff, 0xffe6cc, 1.25);
const key = new THREE.DirectionalLight(0xfff1de, 2.7);
const fill = new THREE.DirectionalLight(0xd6e6ff, 0.8);
const rim = new THREE.DirectionalLight(0xc4e8ff, 1.7);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -2.2, right: 2.2, top: 2.2, bottom: -2.2, near: 0.5, far: 14 });
key.shadow.bias = -0.0005;
key.shadow.normalBias = 0.015;
key.shadow.radius = 5;
const shadowGround = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: 0.34 }));
shadowGround.rotation.x = -Math.PI / 2;
shadowGround.receiveShadow = true;
rig.add(hemi, key, key.target, fill, fill.target, rim, rim.target);
root.add(shadowGround);
L1(root);
w.camera.layers.set(1);

// ---- materials and shapes
const toy = (color, o = {}) => new THREE.MeshPhysicalMaterial({
  color, roughness: o.r ?? 0.4, metalness: o.m ?? 0, clearcoat: o.cc ?? 0.4, clearcoatRoughness: 0.28,
  emissive: o.e ?? 0x000000, emissiveIntensity: o.ei ?? 0, transparent: o.a != null, opacity: o.a ?? 1,
  side: o.side ?? THREE.FrontSide, flatShading: !!o.flat,
});
const COL = {
  gold: 0xffc412, goldDeep: 0xe89a0c, red: 0xe8322e, redDeep: 0xb61f1f, white: 0xffffff, cream: 0xfff1cf, navy: 0x0b2f6b,
  blue: 0x2fa8ff, aqua: 0x35d0e0, green: 0x2fc46a, orange: 0xff8a1c, yellow: 0xffe033, pink: 0xff6fa8, grey: 0x8f9bab,
  greyDark: 0x566274, skin: 0xeaa04a, brown: 0x8a5428, teal: 0x14b8a6,
};
const add = (g, m, x = 0, y = 0, z = 0, parent = null) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = !g.userData?.noShadow;
  o.receiveShadow = true;
  if (parent) parent.add(o);
  return o;
};
const grp = (parent) => { const g = new THREE.Group(); if (parent) parent.add(g); return g; };
const rbox = (x, y, z, r = 0.06) => new RoundedBoxGeometry(x, y, z, 4, Math.min(r, x / 2 - 0.001, y / 2 - 0.001, z / 2 - 0.001));
const cyl = (r0, r1, h, seg = 48, hs = 1, open = false) => new THREE.CylinderGeometry(r0, r1, h, seg, hs, open);
const ball = (r) => new THREE.SphereGeometry(r, 40, 24);
// a polygon with its corners rounded (radius in the polygon's units): the toy look of every flat shape
function roundedShape(pts, rad = 0.08) {
  const sh = new THREE.Shape();
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const P = new THREE.Vector2(...pts[i]), A = new THREE.Vector2(...pts[(i + n - 1) % n]), B = new THREE.Vector2(...pts[(i + 1) % n]);
    const ta = Math.min(0.45, rad / P.distanceTo(A)), tb = Math.min(0.45, rad / P.distanceTo(B));
    const a = P.clone().lerp(A, ta), b2 = P.clone().lerp(B, tb);
    if (i === 0) sh.moveTo(a.x, a.y); else sh.lineTo(a.x, a.y);
    sh.quadraticCurveTo(P.x, P.y, b2.x, b2.y);
  }
  sh.closePath();
  return sh;
}
const extrude = (shape, depth, bev = 0.05) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.8, bevelSegments: 5, curveSegments: 14 });
  g.translate(0, 0, -depth / 2);
  return g;
};
const starPts = (R, r, n = 5) => Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / n, k = i % 2 ? r : R; return [Math.cos(a) * k, Math.sin(a) * k]; });
const starGeo = (R, depth = 0.2 * R) => extrude(roundedShape(starPts(R, R * 0.5), R * 0.16), depth, R * 0.07);
const sparkleGeo = (R) => { const g = extrude(roundedShape(starPts(R, R * 0.26, 4), R * 0.05), R * 0.08, R * 0.03); g.userData.noShadow = true; return g; };
const heartGeo = (S = 1) => {
  const h = new THREE.Shape();
  h.moveTo(0, -0.55); h.bezierCurveTo(-0.15, -0.4, -0.7, -0.1, -0.7, 0.2); h.bezierCurveTo(-0.7, 0.55, -0.2, 0.62, 0, 0.3);
  h.bezierCurveTo(0.2, 0.62, 0.7, 0.55, 0.7, 0.2); h.bezierCurveTo(0.7, -0.1, 0.15, -0.4, 0, -0.55);
  const g = extrude(h, 0.3, 0.07); g.scale(S, S, S); return g;
};
const boltGeo = (S = 1) => { const g = extrude(roundedShape([[0.12, 0.62], [-0.34, -0.06], [-0.04, -0.06], [-0.16, -0.62], [0.36, 0.14], [0.06, 0.14], [0.3, 0.62]].map(([x, y]) => [x, y]), 0.05), 0.2, 0.04); g.scale(S, S, S); return g; };
// a capsule laid from one point to another
function bar(parent, a, b, r, mat, depth = 1) {
  const A = new V3(...a), B = new V3(...b), len = A.distanceTo(B);
  const m = add(new THREE.CapsuleGeometry(r, Math.max(0.001, len), 10, 20), mat, 0, 0, 0, parent);
  m.position.copy(A.clone().add(B).multiplyScalar(0.5));
  m.quaternion.setFromUnitVectors(new V3(0, 1, 0), B.clone().sub(A).normalize());
  m.scale.z = depth;
  return m;
}
function dropGeo(r) { return new THREE.SphereGeometry(r, 20, 14); }
// a crown of water thrown up (the splash behind the first star, the red card, the rescue)
function splash(parent, R = 0.55, H = 0.55, n = 14, color = 0x6fd6ff) {
  const g = grp(parent);
  const m = toy(color, { r: 0.12, cc: 0.9, a: 0.94 });
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.2, tall = H * (0.7 + 0.5 * Math.abs(Math.sin(i * 2.3)));
    const c = grp(g);
    c.rotation.y = -a;
    const arm = add(new THREE.CapsuleGeometry(0.07 * (1 + 0.4 * Math.abs(Math.cos(i * 1.7))), tall, 8, 14), m, R, tall / 2, 0, c);
    arm.rotation.z = -0.4;
    arm.position.x = R + Math.sin(0.4) * tall * 0.5;
    add(dropGeo(0.1), m, R + tall * 0.55, tall * 1.05, 0, c);
  }
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, k = 0.3 + (i % 3) * 0.28;
    add(dropGeo(0.045 + 0.03 * (i % 2)), m, Math.cos(a) * R * (0.6 + k), H * (1.1 + k * 0.7), Math.sin(a) * R * (0.6 + k), g);
  }
  add(cyl(R * 1.05, R * 1.3, 0.1, 56), toy(0x2fb4ff, { r: 0.1, cc: 0.9 }), 0, 0.05, 0, g);
  add(new THREE.TorusGeometry(R * 1.2, 0.035, 12, 64), toy(0xd7f4ff, { r: 0.2 }), 0, 0.1, 0, g).rotation.x = Math.PI / 2;
  return g;
}
function waterDisc(parent, R = 0.9) {
  const g = grp(parent);
  add(cyl(R, R * 1.03, 0.14, 64), toy(0x28a8f4, { r: 0.08, cc: 1 }), 0, 0.07, 0, g);
  for (const k of [0.8, 0.52]) add(new THREE.TorusGeometry(R * k, 0.022, 10, 64), toy(0xd7f4ff, { r: 0.25 }), 0, 0.15, 0, g).rotation.x = Math.PI / 2;
  return g;
}
function trophy(parent, mat = toy(COL.gold, { r: 0.28, cc: 0.7 })) {
  const g = grp(parent);
  const cup = new THREE.LatheGeometry([[0, 0], [0.18, 0.02], [0.3, 0.3], [0.42, 0.78], [0.45, 0.95], [0.42, 0.96], [0.36, 0.8], [0.24, 0.42], [0.1, 0.2], [0, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)), 48);
  add(cup, mat, 0, 0.55, 0, g);
  add(cyl(0.09, 0.14, 0.34, 32), mat, 0, 0.4, 0, g);
  add(cyl(0.34, 0.4, 0.1, 40), mat, 0, 0.1, 0, g);
  add(rbox(0.74, 0.16, 0.74, 0.06), toy(0x3a2a1c, { r: 0.4 }), 0, -0.03, 0, g);
  for (const sd of [-1, 1]) {
    const h = add(new THREE.TorusGeometry(0.2, 0.05, 12, 32, Math.PI * 1.3), mat, sd * 0.5, 1.12, 0, g);
    h.rotation.z = sd > 0 ? -0.65 : Math.PI + 0.65 - 0;
    h.rotation.z = sd > 0 ? -Math.PI * 0.65 : -Math.PI * 0.35;
  }
  add(starGeo(0.17, 0.06), toy(COL.cream, { r: 0.3 }), 0, 1.16, 0.43, g);
  return g;
}
const canvasTex = (draw, w2 = 512, h2 = 512) => {
  const c = document.createElement('canvas'); c.width = w2; c.height = h2;
  draw(c.getContext('2d'), w2, h2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
// a cartoon hand in the coaches' skin: palm, four fingers, a thumb (open = the stop hand)
function hand(parent, open = true) {
  const g = grp(parent), m = toy(COL.skin, { r: 0.55, cc: 0.15 });
  add(rbox(0.62, 0.58, 0.26, 0.2), m, 0, 0, 0, g);
  const fx = [-0.23, -0.077, 0.077, 0.23], fl = [0.42, 0.5, 0.48, 0.38];
  fx.forEach((x, i) => { const f = add(new THREE.CapsuleGeometry(0.075, fl[i], 10, 18), m, x * 1.04, 0.29 + fl[i] / 2 + 0.02, 0, g); f.rotation.z = -x * 0.35; });
  const t = add(new THREE.CapsuleGeometry(0.08, 0.34, 10, 18), m, 0.42, 0.04, 0.02, g); t.rotation.z = -0.95;
  add(cyl(0.3, 0.32, 0.22, 36), toy(COL.white, { r: 0.6 }), 0, -0.42, 0, g);
  add(cyl(0.325, 0.325, 0.07, 36), toy(COL.red, { r: 0.5 }), 0, -0.52, 0, g);
  return g;
}

// ---- the game's own models
const loader = new GLTFLoader();
const files = new Map();
const load = (f) => { if (!files.has(f)) files.set(f, loader.loadAsync(f.startsWith('/') ? f : '/assets/' + f)); return files.get(f); };
async function model(f, o = {}) {
  const g = await load(f);
  const m = clone(g.scene);
  m.traverse((q) => { if (q.isMesh) { q.castShadow = true; q.receiveShadow = true; q.frustumCulled = false; if (o.color != null) { q.material = q.material.clone(); q.material.color.setHex(o.color); q.material.map = o.keepMap ? q.material.map : null; } } });
  const mixer = new THREE.AnimationMixer(m);
  const src = o.src ? await load(o.src) : g;
  const clip = o.clip && (src.animations.find((a) => a.name === o.clip) || g.animations.find((a) => a.name === o.clip));
  if (clip) { const act = mixer.clipAction(clip); act.play(); act.time = (o.t || 0) * clip.duration; mixer.update(0); }
  m.updateMatrixWorld(true);
  let face = null;
  if (o.face) { face = new CoachFace(m, () => 0.5); if (face.ok) { face.set(o.face, true); face.update(0, { still: true }); } }
  return m;
}
const place = (o, x, y, z, s2 = 1) => { o.position.set(x, y, z); o.scale.setScalar(s2); return o; };
// stand an object on y = 0 at x = z = 0 and give it a height
function fitTo(o, height, byMax = false) {
  o.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(o, true);
  const sz = b.getSize(new V3());
  const k = height / (byMax ? Math.max(sz.x, sz.y, sz.z) : sz.y);
  const holder = new THREE.Group();
  holder.add(o);
  o.scale.multiplyScalar(k);
  holder.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(o, true), c = b2.getCenter(new V3());
  o.position.x -= c.x; o.position.z -= c.z; o.position.y -= b2.min.y;
  return holder;
}

// ---- the twenty
const B = {};
B.FIRST_SHIFT = async (g) => { // Coach Waters' whistle on its lanyard in front of a wall clock at nine
  const clock = grp(g);
  add(cyl(0.95, 0.95, 0.18, 64), toy(COL.red, { r: 0.35 }), 0, 0, 0, clock).rotation.x = Math.PI / 2;
  add(cyl(0.82, 0.82, 0.2, 64), toy(0xfffaf0, { r: 0.5, cc: 0.2 }), 0, 0, 0.02, clock).rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; add(rbox(i % 3 ? 0.05 : 0.09, i % 3 ? 0.12 : 0.2, 0.04, 0.02), toy(COL.navy), Math.sin(a) * 0.68, Math.cos(a) * 0.68, 0.13, clock).rotation.z = -a; }
  const hr = add(rbox(0.1, 0.46, 0.05, 0.04), toy(COL.navy), 0, 0, 0.16, clock); hr.geometry.translate(0, 0.2, 0); hr.rotation.z = Math.PI / 2; // nine o'clock: hour hand at 9
  add(rbox(0.07, 0.64, 0.05, 0.03), toy(COL.navy), 0, 0, 0.19, clock).geometry.translate(0, 0.28, 0);
  add(ball(0.07), toy(COL.red), 0, 0, 0.22, clock);
  const wh = grp(g); wh.position.set(0.55, -0.55, 0.75); wh.scale.setScalar(1.55); wh.rotation.z = 0.12;
  const sm = toy(0xd5dde8, { r: 0.18, cc: 1 });
  const ch = add(cyl(0.4, 0.4, 0.36, 48), sm, 0.25, 0, 0, wh); ch.rotation.x = Math.PI / 2;
  add(cyl(0.43, 0.43, 0.08, 48), toy(0xb4bfcd, { r: 0.2, cc: 1 }), 0.25, 0, 0.19, wh).rotation.x = Math.PI / 2;
  add(rbox(0.85, 0.3, 0.36, 0.1), sm, -0.4, -0.06, 0, wh);
  add(rbox(0.5, 0.05, 0.3, 0.02), toy(0x1c2430), -0.02, 0.1, 0, wh); // the slot
  add(cyl(0.12, 0.12, 0.03, 24), toy(0x1c2430), 0.3, 0.02, 0.24, wh).rotation.x = Math.PI / 2; // the pea hole
  add(new THREE.TorusGeometry(0.1, 0.035, 10, 24), sm, 0.52, 0.42, 0, wh);
  const cord = new THREE.CatmullRomCurve3([new V3(0.55, 0.5, 0), new V3(0.75, 0.9, 0), new V3(0.7, 1.5, 0), new V3(0.15, 1.95, 0), new V3(-0.5, 1.7, -0.1)]);
  add(new THREE.TubeGeometry(cord, 40, 0.045, 10, false), toy(COL.red, { r: 0.5 }), 0, 0, 0, wh);
};
B.FIRST_STAR = async (g) => {
  const sp = splash(g, 0.55, 0.5);
  const st = add(starGeo(0.85), toy(COL.gold, { r: 0.28, cc: 0.8, e: 0x442200, ei: 0.25 }), 0, 1.55, 0, g);
  st.rotation.z = 0.1;
};
B.THREE_STARS = async (g) => {
  const m = toy(COL.gold, { r: 0.28, cc: 0.8, e: 0x442200, ei: 0.25 });
  add(starGeo(0.5), m, -0.85, 2.3, 0, g).rotation.z = 0.22;
  add(starGeo(0.62), m, 0, 2.6, 0, g);
  add(starGeo(0.5), m, 0.85, 2.3, 0, g).rotation.z = -0.22;
  const t = trophy(g); t.position.set(0, 0, 0); t.scale.setScalar(1.15);
};
B.STREAK_TOP = async (g) => {
  const prof = new THREE.SplineCurve([[0.0, 0], [0.55, 0.06], [0.85, 0.42], [0.78, 0.95], [0.5, 1.5], [0.24, 1.95], [0.0, 2.5]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(60);
  const mk = (sc, col, ei, z = 0) => {
    const geo = new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(Math.max(0, p.x) * sc, p.y * sc)), 40);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / sc; pos.setX(i, pos.getX(i) + 0.4 * (y / 2.2) ** 2 * sc); pos.setZ(i, pos.getZ(i) * 0.55); }
    geo.computeVertexNormals();
    return add(geo, toy(col, { r: 0.5, cc: 0.3, e: col, ei }), 0, 0, z, g);
  };
  mk(1, COL.orange, 0.35);
  const s2 = add(new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(Math.max(0, p.x) * 0.55, p.y * 0.62)), 40), toy(COL.yellow, { r: 0.5, e: COL.yellow, ei: 0.5 }), 0.03, 0.06, 0.12, g);
  s2.scale.z = 0.9;
  for (const sd of [-1, 1]) { const f = add(new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(Math.max(0, p.x) * 0.4, p.y * 0.5)), 32), toy(COL.orange, { r: 0.5, e: COL.orange, ei: 0.35 }), sd * 0.62, 0.08, 0, g); f.rotation.z = -sd * 0.42; }
  const ring = await model('props/carry-lifering.glb');
  const r = fitTo(ring, 1.3); r.position.set(-0.05, 0.75, 0.5); g.add(r);
  const tex = canvasTex((c, W, H) => {
    c.fillStyle = '#ffd21a'; c.beginPath(); c.arc(W / 2, H / 2, W / 2 - 6, 0, 7); c.fill();
    c.lineWidth = 22; c.strokeStyle = '#b8620a'; c.stroke();
    c.fillStyle = '#6b2a00'; c.font = '900 270px "Barlow Condensed", Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('x2.5', W / 2, H / 2 + 14);
  });
  const st = grp(g); st.position.set(0.7, 0.45, 0.95); st.rotation.z = -0.22;
  add(cyl(0.52, 0.52, 0.12, 48), toy(COL.goldDeep), 0, 0, 0, st).rotation.x = Math.PI / 2;
  add(new THREE.CircleGeometry(0.5, 48), new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.4, clearcoat: 0.3, transparent: true }), 0, 0, 0.07, st);
};
B.FLAWLESS_SHIFT = async (g) => {
  const tile = add(rbox(2.0, 2.0, 0.14, 0.18), toy(0x35c4e6, { r: 0.25, cc: 0.9 }), 0, 0.95, -0.25, g);
  const tl = add(rbox(1.7, 1.7, 0.05, 0.12), toy(0x7be0f2, { r: 0.2, cc: 1 }), 0, 0.95, -0.17, g);
  const board = add(rbox(1.2, 1.55, 0.1, 0.1), toy(0x9a6232, { r: 0.55 }), 0.02, 0.9, 0.05, g); board.rotation.z = 0.05;
  add(rbox(1.0, 1.35, 0.04, 0.05), toy(0xfffdf5, { r: 0.6, cc: 0.05 }), 0.02, 0.9, 0.12, g).rotation.z = 0.05;
  add(rbox(0.5, 0.2, 0.1, 0.06), toy(0xc7ced8, { r: 0.25 }), 0.02, 1.7, 0.14, g);
  const gm = toy(COL.green, { r: 0.35, cc: 0.7, e: 0x0a5a2a, ei: 0.2 });
  bar(g, [-0.32, 0.85, 0.2], [-0.1, 0.55, 0.2], 0.11, gm, 0.9);
  bar(g, [-0.1, 0.55, 0.2], [0.38, 1.2, 0.2], 0.11, gm, 0.9);
  for (const [x, y, k] of [[0.7, 1.7, 0.2], [-0.78, 0.3, 0.14], [0.78, 0.35, 0.1]]) add(sparkleGeo(k * 2.4), toy(COL.white, { r: 0.2, e: 0xffffff, ei: 0.6 }), x, y, 0.35, g);
};
B.FIRST_DATE = async (g) => {
  const cone = add(new THREE.ConeGeometry(0.52, 1.5, 40), new THREE.MeshPhysicalMaterial({ map: canvasTex((c, W, H) => {
    c.fillStyle = '#e8a64a'; c.fillRect(0, 0, W, H); c.strokeStyle = '#a86a1c'; c.lineWidth = 9;
    for (let i = -H; i < W + H; i += 56) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + H, H); c.stroke(); c.beginPath(); c.moveTo(i + H, 0); c.lineTo(i, H); c.stroke(); }
  }), roughness: 0.6, clearcoat: 0.1 }), 0, 0.75, 0, g);
  cone.rotation.x = Math.PI;
  const pinkM = toy(0xff8fbd, { r: 0.35, cc: 0.6 }), creamM = toy(0xfff0c8, { r: 0.4, cc: 0.5 });
  add(ball(0.62), pinkM, 0, 1.75, 0, g);
  add(ball(0.56), creamM, 0, 2.4, 0, g);
  add(cyl(0.6, 0.6, 0.08, 40), pinkM, 0, 1.52, 0, g);
  for (const a of [0.4, 2.3, 4.0]) add(new THREE.CapsuleGeometry(0.09, 0.22, 8, 14), pinkM, Math.cos(a) * 0.56, 1.55, Math.sin(a) * 0.56, g);
  add(heartGeo(0.36), toy(0xff3d7f, { r: 0.28, cc: 0.9, e: 0x701030, ei: 0.2 }), 0, 3.0, 0.1, g);
  for (let i = 0; i < 14; i++) { const a = i * 2.1, k = 0.28 + (i % 4) * 0.08; add(new THREE.CapsuleGeometry(0.025, 0.1, 4, 8), toy([0xff5252, 0xffd43b, 0x3ccf91, 0x4dabf7][i % 4]), Math.cos(a) * 0.5 * (0.55 + (i % 3) * 0.2), 2.28 + Math.abs(Math.sin(i)) * 0.02 + (i % 3) * 0.07 + 0.0, Math.sin(a) * 0.5 * (0.55 + (i % 3) * 0.2), g).rotation.set(a, a * 2, a); }
};
B.OCEAN_FUND = async (g) => {
  const wv = new THREE.Shape();
  wv.moveTo(-1.3, 0); wv.lineTo(-1.3, 0.8); wv.bezierCurveTo(-0.9, 1.2, -0.5, 1.9, 0.1, 2.0); wv.bezierCurveTo(0.9, 2.1, 1.35, 1.5, 1.3, 0.85); wv.bezierCurveTo(1.0, 1.25, 0.6, 1.1, 0.5, 0.7); wv.bezierCurveTo(0.35, 0.3, 0.6, 0.1, 1.3, 0); wv.closePath();
  const wave = add(extrude(wv, 0.35, 0.1), toy(0x1f95f0, { r: 0.12, cc: 1 }), 0, 0.1, -0.7, g);
  add(extrude(roundedShape([[-1.0, 0.1], [-0.8, 0.5], [0.1, 0.95], [0.9, 0.7], [1.0, 0.1]], 0.1), 0.22, 0.05), toy(0x7fd8ff, { r: 0.1, cc: 1 }), 0, 0.02, -0.5, g);
  for (const [x, y] of [[-0.2, 1.7], [0.2, 1.55], [0.55, 1.75]]) add(ball(0.07), toy(COL.white), x, y, -0.45, g);
  const towel = add(rbox(2.0, 0.08, 1.25, 0.04), new THREE.MeshPhysicalMaterial({ map: canvasTex((c, W, H) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#e8322e'; c.fillRect(i * W / 8, 0, W / 8 + 1, H); } }), roughness: 0.8 }), 0, 0.04, 0.35, g);
  const t = trophy(g); t.position.set(0, 0.08, 0.35); t.scale.setScalar(1.45);
};
B.DELUXE_DATE = async (g) => {
  const gold = toy(COL.gold, { r: 0.3, cc: 0.8, e: 0x442200, ei: 0.2 }), red = toy(COL.red, { r: 0.3, cc: 0.8 });
  add(rbox(1.5, 1.1, 1.5, 0.1), gold, 0, 0.55, 0, g);
  add(rbox(1.62, 0.28, 1.62, 0.09), toy(COL.goldDeep, { r: 0.3, cc: 0.8 }), 0, 1.16, 0, g);
  add(rbox(0.34, 1.13, 1.54, 0.05), red, 0, 0.56, 0, g);
  add(rbox(1.54, 1.13, 0.34, 0.05), red, 0, 0.56, 0, g);
  add(rbox(0.36, 0.3, 1.64, 0.05), red, 0, 1.17, 0, g);
  add(rbox(1.64, 0.3, 0.36, 0.05), red, 0, 1.17, 0, g);
  for (const sd of [-1, 1]) { const lp = add(new THREE.TorusGeometry(0.3, 0.1, 14, 36), red, sd * 0.34, 1.52, 0, g); lp.rotation.set(0.1, sd * 0.55, 0); lp.rotation.y = Math.PI / 2 * 0.0; lp.scale.set(1, 1.3, 1); lp.rotation.z = -sd * 0.7; }
  add(ball(0.17), red, 0, 1.45, 0, g);
  const gem = add(new THREE.LatheGeometry([[0, 0], [0.34, 0.34], [0.4, 0.46], [0.2, 0.7], [0, 0.7]].map(([x, y]) => new THREE.Vector2(x, y)), 8), toy(0x7be4ff, { r: 0.05, cc: 1, e: 0x33aacc, ei: 0.35, flat: true }), 0, 1.7, 0.1, g);
  gem.rotation.x = 0; gem.scale.setScalar(1.3); gem.rotation.z = 0.0; gem.rotation.x = Math.PI;
  gem.position.y = 2.35; gem.position.z = 0.1;
  for (const [x, y, k] of [[0.9, 2.25, 0.2], [-0.8, 2.0, 0.16], [0.6, 1.75, 0.12]]) add(sparkleGeo(k * 2.2), toy(COL.white, { e: 0xffffff, ei: 0.7 }), x, y, 0.4, g);
};
B.STAR_COLLECTOR = async (g) => {
  const R = 0.82, H = 1.7;
  const gold = toy(COL.gold, { r: 0.3, cc: 0.8, e: 0x442200, ei: 0.25 });
  const stars = grp(g);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 44; i++) {
    const t = i / 44, y = 0.28 + t * (H - 0.1) * 0.95, rr = (R - 0.3) * Math.sqrt(rnd());
    const a = rnd() * 6.28;
    const st = add(starGeo(0.3 + rnd() * 0.06), gold, Math.cos(a) * rr, y, Math.sin(a) * rr, stars);
    st.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6);
  }
  add(cyl(R, R, H, 56, 1, true), toy(0xcfeaff, { r: 0.04, cc: 1, a: 0.12, side: THREE.DoubleSide }), 0, H / 2 + 0.05, 0, g).castShadow = false;
  add(cyl(R * 0.97, R * 0.97, 0.1, 56), toy(0xcfeaff, { r: 0.1, cc: 1, a: 0.45 }), 0, 0.05, 0, g);
  add(new THREE.TorusGeometry(R * 0.93, 0.07, 12, 56), toy(0xe9f6ff, { r: 0.1, cc: 1, a: 0.75 }), 0, H + 0.04, 0, g).rotation.x = Math.PI / 2;
  add(cyl(R * 0.88, R * 0.88, 0.2, 48), toy(COL.red, { r: 0.35 }), 0.5, H + 0.34, 0.2, g).rotation.set(0.1, 0, -0.45);
  const star = add(starGeo(0.34, 0.1), gold, -0.55, H + 0.7, 0.3, g); star.rotation.z = 0.3;
};
B.POOL_CRAWL = async (g) => {
  const pool = (x, z, w2, d2, h = 0.3) => {
    add(rbox(w2 + 0.4, h, d2 + 0.4, 0.1), toy(0xfff1cf, { r: 0.6, cc: 0.1 }), x, h / 2, z, g);
    add(rbox(w2, h * 0.6, d2, 0.08), toy(0x1fa6f2, { r: 0.1, cc: 1 }), x, h + 0.01, z, g);
    add(rbox(w2 * 0.96, 0.03, d2 * 0.96, 0.02), toy(0x6fd8ff, { r: 0.1, cc: 1 }), x, h + 0.12, z, g);
  };
  pool(-1.45, -1.55, 1.3, 0.95); pool(1.4, -1.6, 1.3, 0.95);
  pool(0, 0.4, 3.0, 1.9);
  for (let x = -1.35; x <= 1.35; x += 0.27) add(ball(0.09), toy(Math.round(x / 0.27) % 2 ? 0xe8322e : 0xffffff, { r: 0.4 }), x, 0.46, 0.4, g);
  add(rbox(3.0, 0.02, 0.03, 0.01), toy(0xffffff), 0, 0.455, 0.4, g);
  const pin = grp(g); pin.position.set(0.2, 0.42, 0.6); pin.scale.setScalar(1.55);
  add(new THREE.ConeGeometry(0.34, 0.95, 36), toy(COL.red, { r: 0.3, cc: 0.9 }), 0, 0.48, 0, pin).rotation.x = Math.PI;
  add(ball(0.5), toy(COL.red, { r: 0.3, cc: 0.9 }), 0, 1.25, 0, pin);
  add(starGeo(0.3, 0.1), toy(COL.white, { r: 0.3, e: 0xffffff, ei: 0.3 }), 0, 1.27, 0.46, pin);
  add(new THREE.TorusGeometry(0.36, 0.05, 10, 30), toy(0xd7f4ff, { r: 0.3, a: 0.8 }), 0, 0.03, 0, pin).rotation.x = Math.PI / 2;
};
B.GOLD_STANDARD = async (g) => {
  const gold = toy(COL.gold, { r: 0.28, cc: 0.8, e: 0x442200, ei: 0.25 }), blue = toy(0x1f67e0, { r: 0.5, cc: 0.15 });
  for (const sd of [-1, 1]) { const rb = add(rbox(0.55, 1.5, 0.07, 0.03), blue, sd * 0.38, 1.35, -0.08, g); rb.rotation.z = -sd * 0.3; }
  add(rbox(0.5, 0.3, 0.1, 0.03), toy(0x174fb0, { r: 0.5 }), 0, 1.75, -0.04, g);
  const disc = add(cyl(1.0, 1.0, 0.2, 64), gold, 0, 0.4, 0, g); disc.rotation.x = Math.PI / 2;
  add(new THREE.TorusGeometry(0.97, 0.09, 16, 64), toy(COL.goldDeep, { r: 0.3, cc: 0.9 }), 0, 0.4, 0.07, g);
  add(cyl(0.7, 0.7, 0.05, 56), toy(0xffd84a, { r: 0.25, cc: 0.9 }), 0, 0.4, 0.12, g).rotation.x = Math.PI / 2;
  add(starGeo(0.52, 0.1), toy(COL.goldDeep, { r: 0.3, cc: 0.9 }), 0, 0.4, 0.2, g);
  for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + (i / 5) * Math.PI * 2 + Math.PI / 5; add(starGeo(0.12, 0.05), toy(COL.cream, { r: 0.3 }), Math.cos(a) * 0.82, 0.4 + Math.sin(a) * 0.82, 0.2, g); }
  g.rotation.x = 0;
};
B.RESCUE = async (g) => {
  waterDisc(g, 1.25);
  const ring = await model('props/carry-lifering.glb');
  const r = fitTo(ring, 1.7); r.position.set(0, 0.18, 0); r.rotation.x = 0; g.add(r);
  r.traverse((q) => { if (q.isMesh) { q.castShadow = true; } });
  splash(g, 0.0001, 0.0001, 0);
  for (const [x, z, k] of [[0.9, 0.5, 0.07], [-0.8, 0.7, 0.06], [0.3, -0.9, 0.05], [-0.6, -0.6, 0.06]]) add(dropGeo(k), toy(0x9fe4ff, { r: 0.1, cc: 1, a: 0.9 }), x, 0.45 + k * 4, z, g);
};
B.CLEANUP = async (g) => {
  const net = await model('props/carry-skimmer.glb');
  const n = fitTo(net, 2.6, true); n.rotation.set(0, 0, -0.5); n.position.set(0.9, 0.0, -0.7); g.add(n);
  const sp = grp(g); sp.position.set(-0.4, 0.0, 0.7); sp.scale.setScalar(1.25);
  add(rbox(1.2, 0.5, 0.8, 0.14), toy(0xffd92e, { r: 0.7, cc: 0.05 }), 0, 0.25, 0, sp);
  add(rbox(1.22, 0.14, 0.82, 0.07), toy(0x38b84a, { r: 0.8, cc: 0 }), 0, 0.58, 0, sp);
  let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 12; i++) add(ball(0.04 + rnd() * 0.03), toy(0xd7a800, { r: 0.8, cc: 0 }), (rnd() - 0.5) * 1.0, 0.1 + rnd() * 0.3, 0.41, sp);
  const bm = toy(0xd9f4ff, { r: 0.02, cc: 1, a: 0.5 });
  for (const [x, y, z, r] of [[-0.3, 1.2, 0.5, 0.22], [0.5, 1.5, 0.6, 0.16], [0.9, 0.9, 0.7, 0.2], [-0.9, 0.8, 0.8, 0.12], [0.1, 1.85, 0.3, 0.13]]) { const bb = add(ball(r), bm, x, y, z, g); bb.castShadow = false; add(new THREE.TorusGeometry(r * 0.7, r * 0.06, 8, 20, 1.4), toy(0xffffff, { r: 0.1, e: 0xffffff, ei: 0.8 }), x, y, z + r * 0.8, g).rotation.z = 0.8; }
  add(sparkleGeo(0.4), toy(COL.white, { e: 0xffffff, ei: 0.7 }), 1.0, 1.9, 0.2, g);
};
B.FISH_STOPPED = async (g) => {
  const bucket = grp(g);
  const rm = toy(COL.red, { r: 0.35, cc: 0.7 });
  add(cyl(0.85, 0.62, 1.2, 48), rm, 0, 0.6, 0, bucket);
  add(new THREE.TorusGeometry(0.85, 0.06, 12, 48), toy(COL.redDeep), 0, 1.2, 0, bucket).rotation.x = Math.PI / 2;
  add(new THREE.TorusGeometry(0.85, 0.04, 12, 40, Math.PI), toy(0xc8ced6, { r: 0.3 }), 0, 1.22, 0, bucket).rotation.set(0, 0, 0);
  const fish = await model('fish.glb', { color: 0xff8a1c });
  const f = fitTo(fish, 1.4); f.position.set(-0.1, 0.9, 0); f.rotation.set(0, 0.0, 0.5); bucket.add(f);
  bucket.position.set(-0.4, 0, -0.3);
  const h = hand(g, true); h.position.set(0.75, 1.55, 0.85); h.scale.setScalar(1.45); h.rotation.set(0, -0.15, -0.1);
};
B.FISH_CAUGHT = async (g) => {
  const fish = await model('fish.glb', { color: 0xff8a1c });
  const f = fitTo(fish, 1.6); f.position.set(-0.5, 0.3, 1.0); f.rotation.set(0.1, 0.5, 0.35); g.add(f);
  const net = await model('props/carry-fishnet.glb');
  const n = fitTo(net, 2.8, true); n.rotation.set(0, 0, 0.5); n.position.set(0.7, 0, -0.5); g.add(n);
  splash(g, 0.0001, 0.0001, 0);
  for (const [x, y, k] of [[1.0, 1.4, 0.08], [-1.0, 1.6, 0.06], [0.7, 2.0, 0.05], [-0.7, 0.4, 0.07]]) add(dropGeo(k), toy(0x7fdcff, { r: 0.1, cc: 1, a: 0.92 }), x, y, 0.3, g);
};
B.DOG_OUT = async (g) => {
  const dog = await model('models/dog.glb', { clip: 'Leap', t: 0.5 });
  const d = fitTo(dog, 2.0); d.rotation.y = 0.35; g.add(d);
  const bn = grp(g); bn.position.set(-0.95, 0.25, 0.75); bn.rotation.set(0.2, 0.3, -0.4);
  const bm = toy(0xfff0d0, { r: 0.5, cc: 0.4 });
  add(new THREE.CapsuleGeometry(0.1, 0.62, 8, 16), bm, 0, 0, 0, bn).rotation.z = Math.PI / 2;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) add(ball(0.13), bm, sx * 0.42, sy * 0.1, 0, bn);
};
B.RED_CARD = async (g) => {
  splash(g, 0.8, 0.7, 14);
  g.children[0].position.set(0, 0.02, -1.0); g.children[0].scale.setScalar(1.5);
  const card = grp(g);
  add(rbox(0.95, 1.35, 0.07, 0.1), toy(COL.red, { r: 0.25, cc: 0.8, e: 0x660000, ei: 0.2 }), 0, 0, 0, card);
  add(rbox(0.8, 1.2, 0.02, 0.07), toy(0xff4a3d, { r: 0.25, cc: 0.9 }), 0, 0, 0.045, card);
  card.position.set(0, 1.55, 0.3); card.rotation.z = -0.13; card.scale.setScalar(1.1);
  const fist = grp(card); fist.position.set(0, -0.82, 0.1);
  const sm = toy(COL.skin, { r: 0.55, cc: 0.15 });
  add(rbox(0.8, 0.62, 0.5, 0.22), sm, 0, 0, 0, fist);
  for (let i = 0; i < 4; i++) add(new THREE.CapsuleGeometry(0.07, 0.56, 8, 14), sm, 0, 0.21 - i * 0.14, 0.28, fist).rotation.z = Math.PI / 2;
  add(new THREE.CapsuleGeometry(0.075, 0.36, 8, 14), sm, 0.2, 0.34, 0.34, fist).rotation.z = -0.9;
  add(cyl(0.36, 0.38, 0.28, 36), toy(COL.white, { r: 0.6 }), 0, -0.43, 0, fist);
  add(cyl(0.385, 0.385, 0.08, 36), toy(COL.red, { r: 0.5 }), 0, -0.56, 0, fist);
};
B.KAREN_CALMED = async (g) => {
  const karen = await model('models/karen.glb', { clip: 'Idle', t: 0.1 });
  const k = fitTo(karen, 2.4); g.add(k);
  const hm = toy(0xff4f93, { r: 0.28, cc: 0.9, e: 0x701030, ei: 0.25 });
  add(heartGeo(0.55), hm, 0.0, 3.0, 0.2, g);
  const pm = toy(0xffffff, { r: 0.9, cc: 0, a: 0.92 });
  for (const [x, y, r] of [[-0.65, 2.6, 0.2], [-0.82, 2.9, 0.15], [0.7, 2.62, 0.18], [0.88, 2.92, 0.12]]) add(ball(r), pm, x, y, 0.2, g).castShadow = false;
};
B.BREAKER = async (g) => {
  const grey = toy(0x8896a8, { r: 0.45, cc: 0.35 });
  add(rbox(1.9, 2.3, 0.7, 0.1), grey, 0, 1.15, 0, g);
  add(rbox(1.62, 2.02, 0.12, 0.06), toy(0x3a4556, { r: 0.6 }), 0, 1.15, 0.31, g);
  const door = add(rbox(1.62, 2.02, 0.1, 0.06), toy(0xa9b6c8, { r: 0.4 }), -1.0, 1.15, 0.5, g); door.rotation.y = -1.0; door.position.x = -0.82 - 0.0; door.position.z = 0.62;
  for (const [i, y] of [[0, 1.78], [1, 1.45], [2, 1.12]]) { add(rbox(1.25, 0.2, 0.06, 0.03), toy(0x222c3a), 0.08, y, 0.4, g); for (let k = 0; k < 6; k++) add(rbox(0.12, 0.14, 0.06, 0.03), toy(k % 2 ? COL.red : 0xdddddd), -0.45 + k * 0.2, y, 0.45, g); }
  const lv = grp(g); lv.position.set(0.15, 0.52, 0.45);
  add(rbox(0.7, 0.42, 0.1, 0.05), toy(0x222c3a), 0, 0, 0, lv);
  add(cyl(0.06, 0.06, 0.55, 20), toy(0xd0d6de, { r: 0.3 }), 0, 0.28, 0.08, lv);
  add(ball(0.14), toy(COL.red, { r: 0.3, cc: 0.9 }), 0, 0.6, 0.08, lv);
  const bolt = add(boltGeo(1.0), toy(0xffe21a, { r: 0.3, cc: 0.8, e: 0xffc400, ei: 0.5 }), 1.15, 1.9, 0.62, g); bolt.rotation.z = 0.2;
  add(sparkleGeo(0.25), toy(COL.white, { e: 0xffffff, ei: 0.7 }), -0.35, 2.55, 0.5, g);
};
B.LOCAL_KNOWLEDGE = async (g) => {
  waterDisc(g, 1.35);
  const fin = new THREE.Shape();
  fin.moveTo(-0.6, 0); fin.bezierCurveTo(-0.3, 0.5, 0.0, 1.2, 0.75, 2.0); fin.bezierCurveTo(0.7, 1.2, 0.8, 0.4, 1.0, 0); fin.closePath();
  const f = add(extrude(fin, 0.1, 0.05), toy(0x7a8aa0, { r: 0.4, cc: 0.5 }), 0, 0.13, 0, g);
  const band = add(cyl(0.5, 0.44, 0.34, 40, 1, true), toy(COL.orange, { r: 0.3, cc: 0.8, side: THREE.DoubleSide }), 0.3, 0.8, 0.0, g);
  band.scale.z = 0.3;
  add(cyl(0.505, 0.505, 0.06, 40, 1, true), toy(COL.white, { r: 0.3, side: THREE.DoubleSide }), 0.28, 0.85, 0.0, g).scale.z = 0.3;
  for (const [x, z, k] of [[0.9, 0.7, 0.07], [-0.8, 0.6, 0.06]]) add(dropGeo(k), toy(0x9fe4ff, { r: 0.1, cc: 1, a: 0.9 }), x, 0.5, z, g);
  g.userData.fin = f;
};

B.WATERS_FACE = async (g, item) => { // the game's icon: Coach Waters, hands on his cap, the face of panic (he has no mouth)
  const m = await model('coach-panic.glb', { clip: item.clip || 'Panic', t: item.t ?? 0.3, face: item.face || 'panic' });
  g.add(fitTo(m, 2.0));
};

// ---- the shot
function frame(cam, box, o) {
  const { az = 0.32, el = 0.2, fov = 28, fill: tgt = 0.8, aspect = 1 } = o;
  cam.fov = fov; cam.aspect = aspect; cam.near = 0.1; cam.far = 60; cam.updateProjectionMatrix();
  const c = box.getCenter(new V3()), size = box.getSize(new V3());
  const dir = new V3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  const corners = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) corners.push(new V3(x, y, z));
  let d = Math.max(size.x, size.y, size.z) * 2.2, target = c.clone();
  for (let it = 0; it < 7; it++) {
    cam.position.copy(target).addScaledVector(dir, d); cam.lookAt(target); cam.updateMatrixWorld(true);
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const p of corners) { const q = p.clone().project(cam); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
    const ext = Math.max((x1 - x0) / 2, (y1 - y0) / 2);
    d *= ext / tgt;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const right = new V3().setFromMatrixColumn(cam.matrixWorld, 0), up = new V3().setFromMatrixColumn(cam.matrixWorld, 1);
    const hh = Math.tan((cam.fov * Math.PI) / 360) * d;
    target.addScaledVector(right, cx * hh * cam.aspect).addScaledVector(up, cy * hh);
  }
  cam.position.copy(target).addScaledVector(dir, d); cam.lookAt(target); cam.updateMatrixWorld(true);
}
function clearStage() {
  for (const ch of [...stage.children]) { stage.remove(ch); ch.traverse((q) => { if (q.geometry && !q.isSkinnedMesh) q.geometry.dispose?.(); }); }
}
window.__studio = {
  THREE, root, stage, toy, add, grp, B, model, fitTo, frame, COL, load, hand, splash, trophy, rbox, ball, cyl, roundedShape, extrude, bar, canvasTex, dropGeo, starGeo, sparkleGeo, heartGeo, boltGeo, waterDisc,
  setBackground(t) { curBg = t; },
  bg(c) { curBg = c === 'white' ? new THREE.Color(1, 1, 1) : c === 'black' ? new THREE.Color(0, 0, 0) : c ? new THREE.Color(c) : new THREE.Color(0x19a8f8); },
  async show(item) {
    clearStage();
    const g = new THREE.Group(); stage.add(g);
    await B[item.id](g, item);
    g.traverse((q) => q.layers.set(1));
    stage.scale.setScalar(1); stage.position.set(0, 0, 0); stage.updateMatrixWorld(true);
    g.updateMatrixWorld(true);
    // normalise: a height of 2 metres, standing on y = 0, centred
    let box = new THREE.Box3().setFromObject(g, true);
    const k = (item.height || 2.6) / Math.max(box.max.y - box.min.y, (box.max.x - box.min.x) * 0.8);
    stage.scale.setScalar(k);
    stage.position.set(-(box.min.x + box.max.x) / 2 * k, -box.min.y * k, -(box.min.z + box.max.z) / 2 * k);
    stage.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(stage, true);
    const full = box.clone();
    if (item.frameY) { const h = full.max.y - full.min.y; box.min.y = full.min.y + item.frameY[0] * h; box.max.y = full.min.y + item.frameY[1] * h; }
    shadowGround.position.y = item.float ? full.min.y - item.float : 0.0;
    // the camera first (the lights turn with it)
    const cam = w.camera;
    frame(cam, box, item.cam || {});
    const az = (item.cam && item.cam.az != null) ? item.cam.az : 0.32;
    rig.rotation.y = az;
    const c = box.getCenter(new V3());
    key.position.set(c.x - 2.6, 9.5, c.z + 4.2).applyAxisAngle(new V3(0, 1, 0), az); key.target.position.copy(c);
    fill.position.set(c.x + 6, 2.6, c.z + 5).applyAxisAngle(new V3(0, 1, 0), az); fill.target.position.copy(c);
    rim.position.set(c.x + 1.5, 5.5, c.z - 8).applyAxisAngle(new V3(0, 1, 0), az); rim.target.position.copy(c);
    rig.rotation.y = 0;
    for (const l of [key, fill, rim]) l.layers.set(1);
    L1(root);
    w.placeCamera = function () { /* held by the studio */ };
    if (item.keepCam !== false) { cam.updateMatrixWorld(true); }
    const keep = cam.position.clone(), keepQ = cam.quaternion.clone(), keepFov = cam.fov, keepAsp = cam.aspect;
    w.placeCamera = function () { this.camera.fov = keepFov; this.camera.aspect = keepAsp; this.camera.updateProjectionMatrix(); this.camera.position.copy(keep); this.camera.quaternion.copy(keepQ); this.camera.updateMatrixWorld(true); };
    w.placeCamera();
    await new Promise((r) => setTimeout(r, 300));
    let meshes = 0; g.traverse((q) => { if (q.isMesh) meshes++; });
    const dbg = item.debug ? g.children.map((c) => { const bb = new THREE.Box3().setFromObject(c, true); return [c.type, c.visible, c.layers.mask, ...[bb.min.x, bb.min.y, bb.min.z, bb.max.x, bb.max.y, bb.max.z].map((v) => +v.toFixed(2))]; }) : null;
    return { k: +k.toFixed(3), meshes, dbg };
  },
};
return Object.keys(B).length;
