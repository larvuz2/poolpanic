// The hero's studio (after icons-lib.js, which it builds on): a bright open-air pool with no signs and no words, made from
// toys and the game's own characters: water in the foreground, a coping and a deck across the middle, a hedge and a painted
// summer sky behind, the cast mid-panic on the deck and in the water. Items: { id: "hero" | "portrait", out, cam: {pos, at, fov} }.
const S = window.__studio;
const { THREE, toy, add, grp, model, splash, COL, rbox, ball, cyl, extrude, roundedShape } = S;
const V3 = THREE.Vector3;
const renderer = w.renderer || w.r;
// the icon studio's lights are put out; the hero has its own
S.root.traverse((o) => { if (o.isLight) o.visible = false; });
renderer.localClippingEnabled = true;
const hs = new THREE.Group();
hs.name = 'hero';
w.scene.add(hs);
const L1 = (o) => { o.traverse((q) => q.layers.set(1)); return o; };
const sun = new THREE.DirectionalLight(0xfff0d8, 3.0);
sun.position.set(-9, 14, 10);
sun.target.position.set(0, 0, -3);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 9, bottom: -9, near: 1, far: 50 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
const hemi2 = new THREE.HemisphereLight(0xcfe8ff, 0xffe0c0, 1.35);
const fill2 = new THREE.DirectionalLight(0xd6e6ff, 0.7);
fill2.position.set(9, 4, 12); fill2.target.position.set(0, 1, 0);
const rim2 = new THREE.DirectionalLight(0xbfe6ff, 1.2);
rim2.position.set(3, 6, -14); rim2.target.position.set(0, 1, 0);
hs.add(sun, sun.target, hemi2, fill2, fill2.target, rim2, rim2.target);

// ---- the painted sky behind (a canvas the size of the frame)
function sky(W, H, horizonY) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, horizonY);
  g.addColorStop(0, '#2a8cf0'); g.addColorStop(0.55, '#5fb8fa'); g.addColorStop(1, '#cfeeff');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const cloud = (x, y, s2) => {
    for (let i = 0; i < 9; i++) {
      const cx = x + (i - 4) * s2 * 0.42 + (rnd() - 0.5) * s2 * 0.2, cy = y + (rnd() - 0.5) * s2 * 0.18 - Math.abs(i - 4) * s2 * 0.04, r = s2 * (0.38 + rnd() * 0.22) * (1 - Math.abs(i - 4) * 0.08);
      const rg = c.createRadialGradient(cx, cy - r * 0.2, r * 0.1, cx, cy, r);
      rg.addColorStop(0, 'rgba(255,255,255,0.97)'); rg.addColorStop(0.7, 'rgba(255,255,255,0.85)'); rg.addColorStop(1, 'rgba(235,246,255,0)');
      c.fillStyle = rg; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill();
    }
  };
  for (const [x, y, s2] of [[0.1, 0.22, 0.2], [0.34, 0.12, 0.16], [0.62, 0.2, 0.24], [0.9, 0.1, 0.18], [0.5, 0.4, 0.14], [0.78, 0.38, 0.13], [0.2, 0.42, 0.12]]) cloud(x * W, y * horizonY, s2 * horizonY * 0.9);
  // the sun, high on the left, a soft glow
  const sg = c.createRadialGradient(W * 0.16, horizonY * 0.18, 5, W * 0.16, horizonY * 0.18, horizonY * 0.55);
  sg.addColorStop(0, 'rgba(255,250,220,0.95)'); sg.addColorStop(0.15, 'rgba(255,240,190,0.5)'); sg.addColorStop(1, 'rgba(255,240,190,0)');
  c.fillStyle = sg; c.fillRect(0, 0, W, horizonY);
  // hills and a far shore, hazy
  const ridge = (base, amp, col, freq, ph) => {
    c.fillStyle = col; c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) c.lineTo(x, horizonY - base - amp * (0.55 * Math.sin(x / W * freq + ph) + 0.3 * Math.sin(x / W * freq * 2.3 + ph * 2) + 0.15 * Math.sin(x / W * freq * 5.1)));
    c.lineTo(W, H); c.fill();
  };
  ridge(horizonY * 0.2, horizonY * 0.16, '#a9cdee', 9, 1.2);
  ridge(horizonY * 0.12, horizonY * 0.12, '#86b9d8', 12, 4.0);
  ridge(horizonY * 0.05, horizonY * 0.07, '#5da6a6', 17, 2.0);
  c.fillStyle = '#4fa07a'; c.fillRect(0, horizonY - horizonY * 0.015, W, H);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// ---- the water: ripples and caustic lines in a tile
function waterTexture() {
  const N2 = 1024, cv = document.createElement('canvas'); cv.width = cv.height = N2;
  const c = cv.getContext('2d');
  c.fillStyle = '#27c4e8'; c.fillRect(0, 0, N2, N2);
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) {
    const x = rnd() * N2, y = rnd() * N2, r = 18 + rnd() * 60;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    const light = rnd() > 0.5;
    g.addColorStop(0, light ? 'rgba(150,240,255,0.30)' : 'rgba(10,120,200,0.22)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    for (const ox of [-N2, 0, N2]) for (const oy of [-N2, 0, N2]) { c.save(); c.translate(ox, oy); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore(); }
  }
  c.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const x = rnd() * N2, y = rnd() * N2, len = 40 + rnd() * 120, a = rnd() * 6.28;
    c.strokeStyle = 'rgba(235,255,255,' + (0.22 + rnd() * 0.3) + ')'; c.lineWidth = 2 + rnd() * 4;
    for (const ox of [-N2, 0, N2]) for (const oy of [-N2, 0, N2]) { c.beginPath(); c.moveTo(x + ox, y + oy); c.quadraticCurveTo(x + ox + Math.cos(a) * len * 0.5 + 14, y + oy + Math.sin(a) * len * 0.5 - 14, x + ox + Math.cos(a) * len, y + oy + Math.sin(a) * len); c.stroke(); }
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16;
  return t;
}
const tileTexture = (a, b2) => { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'); c.fillStyle = a; c.fillRect(0, 0, 256, 256); c.strokeStyle = b2; c.lineWidth = 4; for (let i = 0; i <= 256; i += 64) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 256); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(256, i); c.stroke(); } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; return t; };

const WATER_Y = 0, DECK_Y = 0.42;
const clipUp = new THREE.Plane(new V3(0, 1, 0), -0.02); // keeps what is above the water
function setting(root) {
  // water
  const wt = waterTexture(); wt.repeat.set(36, 36);
  const water = add(new THREE.PlaneGeometry(260, 260), new THREE.MeshStandardMaterial({ map: wt, roughness: 0.55, metalness: 0, emissive: 0x0a6a8a, emissiveIntensity: 0.5 }), 0, WATER_Y, -40, root);
  water.rotation.x = -Math.PI / 2; water.castShadow = false;
  // deck: a long slab, its tiled face to the water, its top cream stone
  const wall = add(new THREE.BoxGeometry(60, DECK_Y + 0.9, 3), new THREE.MeshStandardMaterial({ map: (() => { const t = tileTexture('#2fb7d4', '#7fe0ee'); t.repeat.set(40, 1); return t; })(), roughness: 0.3 }), 0, (DECK_Y - 0.9) / 2, -2.8, root);
  add(new THREE.BoxGeometry(60, 0.1, 3.0), new THREE.MeshStandardMaterial({ color: 0xf4e6c4, roughness: 0.65 }), 0, DECK_Y - 0.05, -2.8, root);
  const deck = add(new THREE.BoxGeometry(60, 0.12, 14), new THREE.MeshStandardMaterial({ map: (() => { const t = tileTexture('#f3e2bd', '#e4cf9f'); t.repeat.set(60, 14); return t; })(), roughness: 0.7 }), 0, DECK_Y - 0.06, -9.2, root);
  add(new THREE.BoxGeometry(60, 0.2, 0.5), new THREE.MeshStandardMaterial({ color: 0xfff7e2, roughness: 0.5 }), 0, DECK_Y + 0.02, -1.35, root); // the coping
  // far side: a low hedge and round trees
  add(rbox(60, 1.5, 1.2, 0.3), toy(0x2f9a4a, { r: 0.8, cc: 0 }), 0, DECK_Y + 0.75, -13.5, root);
  let seed = 21; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let x = -24; x <= 24; x += 3.1 + rnd() * 2) { const h = 3 + rnd() * 3.5; add(cyl(0.14, 0.18, h * 0.5, 12), toy(0x7a4a22, { r: 0.8, cc: 0 }), x, DECK_Y + h * 0.25, -13.8, root); add(ball(0.9 + rnd() * 0.7), toy([0x2a8a46, 0x359a50, 0x237a4a, 0x4aa85a][(rnd() * 4) | 0], { r: 0.9, cc: 0 }), x, DECK_Y + h * 0.4 + 1.0, -13.8, root); }
  // lane rope floating across the far water, red and white floats
  for (let x = -14; x <= 14; x += 0.45) add(ball(0.13), toy(Math.round(x / 0.45) % 2 ? 0xe8322e : 0xffffff, { r: 0.4 }), x, 0.02, -0.5, root).castShadow = false;
}
const foam = (root, x, z, r = 0.6) => { const t = add(new THREE.TorusGeometry(r, 0.035, 10, 40), toy(0xeafcff, { r: 0.5, cc: 0, a: 0.55 }), x, 0.03, z, root); t.rotation.x = Math.PI / 2; t.scale.set(1, 0.7, 1); t.castShadow = false; return t; };
async function figure(root, c) {
  const m = await model(c.f, { clip: c.clip, t: c.t, src: c.src, face: c.face });
  const holder = new THREE.Group(); holder.add(m); root.add(holder);
  m.traverse((q) => { if (q.isMesh && c.wet) { q.material = q.material.clone(); q.material.clippingPlanes = [clipUp]; q.material.needsUpdate = true; } });
  holder.position.set(c.x, 0, c.z); holder.rotation.y = c.turn || 0; holder.scale.setScalar(c.s || 1);
  holder.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(m, true);
  holder.position.y = (c.floor ?? 0) - b.min.y * (c.s || 1) + (c.y || 0) + (c.sink || 0);
  if (c.wet) foam(root, c.x, c.z, 0.5 * (c.s || 1) + 0.15);
  return holder;
}
function build(layout) {
  const g = new THREE.Group(); hs.add(g);
  setting(g);
  const SW = 'swimmer-woman.glb';
  const cast = layout === 'portrait' ? [] : [
    { f: 'coach-panic.glb', x: 0.2, z: -1.0, s: 1.5, clip: 'FreakOut', t: 0.4, face: 'panic', floor: DECK_Y, turn: 0.05 },
    { f: 'models/karen.glb', x: 2.7, z: -1.9, s: 1.3, clip: 'Complain', t: 0.4, floor: DECK_Y, turn: -0.4 },
    { f: 'fish-kid.glb', x: 4.3, z: -1.1, s: 1.25, clip: 'BucketDump', t: 0.5, floor: DECK_Y, turn: -0.3 },
    { f: 'models/dog.glb', x: -2.4, z: -0.9, s: 1.4, clip: 'Run', t: 0.3, floor: DECK_Y, turn: 0.55 },
    { f: 'leopard-man.glb', x: -4.0, z: -2.1, s: 1.25, clip: 'Panic', t: 0.6, floor: DECK_Y, turn: 0.3 },
    { f: 'models/marco.glb', x: 6.0, z: -2.4, s: 1.25, clip: 'Panic', t: 0.1, floor: DECK_Y, turn: -0.3 },
    { f: 'models/valentina.glb', x: -6.0, z: -2.6, s: 1.2, clip: 'Panic', t: 0.45, floor: DECK_Y, turn: 0.3 },
    { f: 'carl.glb', x: -1.5, z: -2.0, s: 1.35, clip: 'Cannonball', t: 0.55, floor: DECK_Y, y: 3.2, turn: 0.2 },
    // fleeing swimmers, chest-deep
    { f: SW, x: -6.4, z: 1.2, s: 1.3, clip: 'Panic', t: 0.6, floor: -1.05, wet: true, turn: 0.5 },
    { f: 'swimmer-tall-man.glb', x: -7.9, z: 0.0, s: 1.25, clip: 'Panic', t: 0.15, floor: -1.1, wet: true, turn: 0.7 },
    { f: 'swimmer-heavy-man.glb', x: 5.0, z: 1.9, s: 1.3, clip: 'Panic', t: 0.2, floor: -1.05, wet: true, turn: -0.5 },
    { f: 'swimmer-tall-woman.glb', x: 7.2, z: 0.6, s: 1.3, clip: 'Panic', t: 0.9, floor: -1.1, wet: true, turn: -0.7 },
    { f: 'seniors/senior-grandpa.glb', x: 2.6, z: 2.5, s: 1.3, clip: 'Panic', t: 0.4, floor: -1.0, wet: true, turn: -0.4 },
    { f: 'swimmer-boy.glb', x: -3.3, z: 0.6, s: 1.25, clip: 'Panic', t: 0.7, floor: -0.9, wet: true, turn: 0.4 },
  ];
  return { g, cast };
}
let built = null;
window.__hero = {
  async show(item) {
    if (built) { hs.remove(built.g); built = null; }
    built = build(item.layout || 'hero');
    for (const c of built.cast) await figure(built.g, c);
    // a shark fin cutting the water in front of the dog, splash crowns where things land
    const fin = new THREE.Shape(); fin.moveTo(-0.3, 0); fin.bezierCurveTo(-0.15, 0.3, 0, 0.7, 0.4, 1.0); fin.bezierCurveTo(0.38, 0.55, 0.42, 0.2, 0.55, 0); fin.closePath();
    const f = add(extrude(fin, 0.06, 0.03), toy(0x7a8aa0, { r: 0.4, cc: 0.5 }), -1.9, 0.0, 1.5, built.g); f.scale.setScalar(1.3); f.rotation.y = 0.5;
    foam(built.g, -1.9, 1.5, 0.55);
    for (const [x, z, r, h] of [[-1.1, 0.1, 0.6, 0.5], [3.7, 0.9, 0.5, 0.4], [-5.0, 0.4, 0.5, 0.4], [6.2, 2.0, 0.5, 0.35], [1.6, 0.3, 0.45, 0.4], [-6.9, 1.6, 0.45, 0.35]]) { const sp = splash(built.g, r, h, 12); sp.position.set(x, 0, z); }
    // toys on the water: the ring and a duck, a ball
    const ring = await model('props/carry-lifering.glb'); const rh = S.fitTo(ring, 1.1); rh.position.set(1.0, 0.15, 2.6); rh.rotation.x = 0.0; built.g.add(rh);
    for (const [x, z, col] of [[6.4, 3.0, 0xff6fa8], [-0.6, 3.4, 0xffe033]]) { const b = add(ball(0.32), toy(col, { r: 0.3, cc: 0.8 }), x, 0.22, z, built.g); }
    built.g.traverse((q) => q.layers.set(1));
    for (const l of [sun, hemi2, fill2, rim2]) l.layers.set(1);
    // the camera and the painted sky matched to its horizon
    const [W, H] = [innerWidth, innerHeight];
    const cam = w.camera, c = item.cam;
    cam.fov = c.fov; cam.aspect = W / H; cam.near = 0.2; cam.far = 600; cam.updateProjectionMatrix();
    cam.position.set(...c.pos); cam.lookAt(...c.at); cam.updateMatrixWorld(true);
    const hz = new V3(c.pos[0], c.pos[1], c.pos[2] - 4000).project(cam);
    const hy = Math.round((1 - hz.y) / 2 * H);
    const tex = sky(W, H, hy);
    S.setBackground(tex);
    const kp = cam.position.clone(), kq = cam.quaternion.clone();
    w.placeCamera = function () { this.camera.fov = c.fov; this.camera.aspect = W / H; this.camera.updateProjectionMatrix(); this.camera.position.copy(kp); this.camera.quaternion.copy(kq); this.camera.updateMatrixWorld(true); };
    w.placeCamera();
    await new Promise((r) => setTimeout(r, 400));
    return { horizonY: hy, cast: built.cast.length };
  },
  bg() {},
};
window.__studio.show = (item) => window.__hero.show(item);
window.__studio.bg = () => {};
return 1;
