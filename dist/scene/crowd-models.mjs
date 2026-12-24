// The crowd made of real characters (31 October 2026, the creator: "the people on the benches need to be proxies for models … with
// very, very low triangles … all made from Meshy … generate five generic ones and then change some accessories and the color of the
// shirt … always optimized for performance"). Five Meshy spectators (a dad in a bucket hat, a mum with sunglasses on her head, a
// grandpa in a flat cap and braces, a teenager in a backwards cap, a super-fan in face paint and a bobble hat), rigged on Coach
// Waters' skeleton and baked in two still poses each, sitting and cheering, 700 triangles a pose (tools/blender/crowd_bake.py):
// dist/assets/crowd/. One atlas for all five, its alpha the white t-shirt, so every person's shirt takes its own colour; some
// wave a little flag, a few a foam finger. Drawn instanced: two meshes a spectator (one per pose) and the flags and fingers, a dozen
// draw calls for the whole hall. The same interface as the classic Crowd (scene/crowd.mjs): `update(time, cheer)`, `meshes`.
// It loads behind the menu (`loadCrowdModels`, app.mjs); until it has, and with ?nomodels, the classic crowd sits in the stands.
import { THREE } from "./kit.mjs";
import { rngOf } from "./geom.mjs";

const BASE = new URL("../assets/crowd/", import.meta.url).href;
let ready = null,
  loading = null;
export const crowdModelsReady = () => !!ready;
// (for the checks, which parse the model themselves: { scene, info, texture, mask })
export function primeCrowdModels(model) {
  ready = model ? prepare(model) : null;
}
export function loadCrowdModels(base = BASE) {
  if (ready) return Promise.resolve(ready);
  loading ||= (async () => {
    const { GLTFLoader } = await import("../assets/GLTFLoader.js");
    const loader = new THREE.TextureLoader();
    const [info, gltf, texture, mask] = await Promise.all([
      fetch(base + "crowd.json").then((r) => r.json()),
      new GLTFLoader().loadAsync(base + "crowd.glb"),
      loader.loadAsync(base + "crowd.webp"),
      loader.loadAsync(base + "crowd_mask.webp"),
    ]);
    texture.flipY = mask.flipY = false;
    texture.colorSpace = THREE.SRGBColorSpace;
    ready = prepare({ scene: gltf.scene, info, texture, mask });
    return ready;
  })().catch((error) => {
    console.warn("The crowd's models did not load; the classic crowd stays.", error);
    loading = null;
    return null;
  });
  return loading;
}

// The packed file's positions are quantized (gltfpack): plain floats again before they are moved, for a few thousand vertices.
function floats(geometry) {
  const g = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "uv"]) {
    const a = geometry.getAttribute(name);
    if (!a) continue;
    const out = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++)
      for (let c = 0; c < a.itemSize; c++) out[i * a.itemSize + c] = a.getComponent(i, c);
    g.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
  }
  if (geometry.index) g.setIndex(geometry.index.clone());
  return g;
}

function prepare({ scene, info, texture, mask }) {
  const geo = {};
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh) return;
    // (the packed file names the node, the mesh under it is mesh_N)
    const name = /_(sit|cheer)$/.test(o.name) ? o.name : o.parent?.name;
    const g = floats(o.geometry);
    g.applyMatrix4(o.matrixWorld);
    geo[name] = g;
  });
  const people = info.people.filter((p) => geo[p.name + "_sit"] && geo[p.name + "_cheer"]);
  return { info, people, geo, texture, mask };
}

// The shirts' colours: club colours, mostly, and the odd fan who did not get the memo.
const SHIRTS = [
  0x1f5fd1, 0xe03a3a, 0xf4f8fb, 0x10284a, 0xe9b949, 0x2fb6e8, 0x2fae7a, 0xff8a3a, 0xb782db, 0x1f5fd1,
  0xe03a3a,
];
const FLAGS = [0x1f5fd1, 0xe03a3a, 0xe9b949, 0x10284a, 0x2fae7a];

// One material for every spectator: the atlas, the shirt (where the mask says) multiplied by the person's colour.
function crowdMaterial(texture, mask) {
  const m = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.8 });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.shirtMask = { value: mask };
    shader.fragmentShader = "uniform sampler2D shirtMask;\n" + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace("#include <color_fragment>", "").replace(
      "#include <map_fragment>",
      `#ifdef USE_MAP
  vec4 crowdTexel = texture2D( map, vMapUv );
  #ifdef USE_COLOR
    diffuseColor.rgb *= mix( crowdTexel.rgb, crowdTexel.rgb * vColor * 1.15, texture2D( shirtMask, vMapUv ).r );
  #else
    diffuseColor.rgb *= crowdTexel.rgb;
  #endif
#endif`,
    );
  };
  m.customProgramCacheKey = () => "crowd-shirts";
  return m;
}

// A little flag on a stick (its pole in the hand) and a foam finger, made here: a few triangles each.
function flagGeometry() {
  const pole = new THREE.CylinderGeometry(0.01, 0.01, 0.5, 4).translate(0, 0.2, 0);
  const cloth = new THREE.PlaneGeometry(0.26, 0.17).translate(0.13, 0.36, 0);
  return [pole, cloth];
}
function fingerGeometry() {
  const hand = new THREE.BoxGeometry(0.16, 0.14, 0.06).translate(0, 0.06, 0);
  const finger = new THREE.BoxGeometry(0.05, 0.22, 0.05).translate(0.02, 0.24, 0);
  return [hand, finger];
}
function merged(parts) {
  // (two simple pieces: positions and normals only, indexed)
  const pos = [],
    nor = [],
    idx = [];
  let base = 0;
  for (const p of parts) {
    const g = p;
    const P = g.attributes.position,
      N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      pos.push(P.getX(i), P.getY(i), P.getZ(i));
      nor.push(N.getX(i), N.getY(i), N.getZ(i));
    }
    const I = g.index;
    for (let i = 0; i < I.count; i++) idx.push(base + I.getX(i));
    base += P.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex(idx);
  return out;
}

const FORWARD = 0.37; // metres from the classic crowd's spot to where the feet go, sitting on the seat (scene/aquatic.mjs stands)

export class ModelCrowd {
  // `seats` are { x, y, z, ry } (y is where the feet are, ry the way they face), as for the classic Crowd; `shirts` and `flags` the
  // venue's own colours (the Grand Gala Arena's evening clothes and gold flags), the Aquatic Centre's by default.
  constructor(
    w,
    parent,
    seats,
    { seed = 1, scale = 1, waveAxis = "z", shirts = SHIRTS, flags = FLAGS } = {},
  ) {
    const M = ready;
    // (its pictures reach the GPU through the crowd's own shader, which taking the scene down never sees: freed with the venue)
    w.textures?.push(M.texture, M.mask);
    this.seats = seats;
    this.waveAxis = waveAxis;
    const rand = rngOf(seed + 101),
      material = crowdMaterial(M.texture, M.mask),
      kinds = M.people.length;
    const counts = new Array(kinds).fill(0);
    this.people = seats.map(() => {
      const kind = Math.floor(rand() * kinds);
      const prop = rand();
      return {
        kind,
        slot: counts[kind]++,
        shirt: shirts[Math.floor(rand() * shirts.length)],
        phase: rand() * 6.28,
        size: (0.93 + rand() * 0.12) * scale,
        turn: (rand() - 0.5) * 0.5,
        eager: 0.4 + rand() * 0.6,
        holds: prop < 0.3 ? "flag" : prop < 0.4 ? "finger" : null,
        flag: flags[Math.floor(rand() * flags.length)],
        pose: -1,
      };
    });
    const color = new THREE.Color();
    this.meshes = [];
    this.bodies = M.people.map((p, k) => {
      const make = (pose) => {
        const m = new THREE.InstancedMesh(M.geo[p.name + "_" + pose], material, Math.max(1, counts[k]));
        m.count = counts[k];
        m.name = "crowd-" + p.name + "-" + pose;
        this.meshes.push(m);
        return m;
      };
      // (`owner`: who is drawn at each instance, so a shirt's colour is only written when the order changes)
      return { sit: make("sit"), cheer: make("cheer"), hand: p.handR, owner: { sit: [], cheer: [] } };
    });
    for (const b of this.bodies)
      for (const pose of ["sit", "cheer"]) b[pose].setColorAt(0, color.set(0xffffff));
    this.color = color;
    // what they hold: a flag in the club's colours, a foam finger
    const holders = (what) => this.people.filter((p) => p.holds === what);
    this.held = [];
    for (const [what, parts, colorOf] of [
      ["flag", flagGeometry(), (p) => p.flag],
      ["finger", fingerGeometry(), () => 0xff7a1a],
    ]) {
      const who = holders(what);
      if (!who.length) continue;
      const mesh = new THREE.InstancedMesh(
        merged(parts),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, side: THREE.DoubleSide }),
        who.length,
      );
      mesh.name = "crowd-" + what;
      who.forEach((p, j) => {
        p.heldSlot = j;
        p.heldMesh = mesh;
        mesh.setColorAt(j, color.set(colorOf(p)));
      });
      this.meshes.push(mesh);
      this.held.push(mesh);
    }
    for (const m of this.meshes) {
      m.frustumCulled = false;
      m.castShadow = false;
      m.receiveShadow = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      parent.add(m);
    }
    this.dummy = new THREE.Object3D();
    this.hand = new THREE.Vector3();
    this.update(0, 0);
  }

  // `cheer` (0..1) is how excited the hall is: 0 sits and sways, 1 is up with a wave rolling through the seats.
  // Each pose's mesh draws only the people in that pose, one after another (3 November 2026: the other pose used to be drawn too,
  // shrunk to nothing, which still cost the graphics card every one of its triangles: about 150k a frame in a full hall).
  // A calm hall (24 December 2026: nobody cheering, `cheer` exactly 0) sways by millimetres, and its whole instance buffers (about 390 KB)
  // went to the card every second frame. Now a calm hall, once one full pass has put everyone in their seat, moves a third of itself each
  // call, and only that third's matrices go to the card (`addUpdateRange`): each spectator is moved ten times a second, 3 mm at most
  // between two moves. A cheer (or anything else that changes who is on their feet) is the full pass again, as before.
  calmPlace(i, time) {
    const s = this.seats[i],
      p = this.people[i],
      d = this.dummy;
    d.position.set(
      s.x + Math.sin(s.ry) * FORWARD,
      s.y + Math.sin(time * 2.4 + p.phase) * 0.012,
      s.z + Math.cos(s.ry) * FORWARD,
    );
    d.rotation.set(0, s.ry + p.turn + Math.sin(time * 0.4 + p.phase) * 0.08, 0);
    d.scale.setScalar(p.size);
    d.updateMatrix();
  }
  updateCalm(time) {
    const part = (this.part = ((this.part ?? -1) + 1) % 3),
      d = this.dummy;
    for (const b of this.bodies) {
      const n = b.n.sit,
        lo = Math.floor((n * part) / 3),
        hi = Math.floor((n * (part + 1)) / 3);
      if (hi <= lo) continue;
      for (let at = lo; at < hi; at++) {
        this.calmPlace(b.seatAt[at], time);
        b.sit.setMatrixAt(at, d.matrix);
      }
      b.sit.instanceMatrix.addUpdateRange(lo * 16, (hi - lo) * 16);
      b.sit.instanceMatrix.needsUpdate = true;
    }
    const total = this.seats.length,
      from = Math.floor((total * part) / 3),
      to = Math.floor((total * (part + 1)) / 3),
      lo = new Map(),
      hi = new Map();
    for (let i = from; i < to; i++) {
      const p = this.people[i];
      if (!p.heldMesh) continue;
      this.calmPlace(i, time);
      const b = this.bodies[p.kind],
        h = b.hand.sit;
      this.hand.set(h[0], h[1], h[2]).applyMatrix4(d.matrix);
      d.position.copy(this.hand);
      d.rotation.set(0, d.rotation.y, 0.25);
      d.scale.setScalar(p.size * 0.8);
      d.updateMatrix();
      p.heldMesh.setMatrixAt(p.heldSlot, d.matrix);
      lo.set(p.heldMesh, Math.min(lo.get(p.heldMesh) ?? Infinity, p.heldSlot));
      hi.set(p.heldMesh, Math.max(hi.get(p.heldMesh) ?? -1, p.heldSlot));
    }
    for (const [mesh, first] of lo) {
      mesh.instanceMatrix.addUpdateRange(first * 16, (hi.get(mesh) - first + 1) * 16);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  update(time, cheer = 0) {
    if (cheer === 0 && this.calm) return this.updateCalm(time);
    const d = this.dummy,
      wavePos = time * 2.2;
    for (const b of this.bodies) {
      if (b.n) b.n.sit = b.n.cheer = 0;
      else b.n = { sit: 0, cheer: 0 };
    }
    this.seats.forEach((s, i) => {
      const p = this.people[i],
        b = this.bodies[p.kind],
        along = this.waveAxis === "x" ? s.x : s.z,
        wave = cheer * Math.max(0, Math.sin(along * 0.42 - wavePos * 2 + p.phase * 0.15)) * p.eager,
        up = wave * 1.4 + cheer * 0.3 * Math.max(0, Math.sin(time * 6 + p.phase)) > 0.5,
        bob =
          Math.sin(time * 2.4 + p.phase) * 0.012 +
          (up ? 0.05 + 0.04 * Math.abs(Math.sin(time * 9 + p.phase)) : 0),
        k = p.size,
        pose = up ? "cheer" : "sit";
      // (the classic crowd's spot is a little behind the seat: these sit on its pan, their backs to its back)
      d.position.set(s.x + Math.sin(s.ry) * FORWARD, s.y + bob, s.z + Math.cos(s.ry) * FORWARD);
      d.rotation.set(0, s.ry + p.turn * (up ? 0.3 : 1) + Math.sin(time * 0.4 + p.phase) * 0.08, 0);
      d.scale.setScalar(k);
      d.updateMatrix();
      const at = b.n[pose]++;
      b[pose].setMatrixAt(at, d.matrix);
      if (pose === "sit") (b.seatAt ||= [])[at] = i;
      if (b.owner[pose][at] !== p) {
        b.owner[pose][at] = p;
        b[pose].setColorAt(at, this.color.set(p.shirt));
        b[pose].instanceColor.needsUpdate = true;
      }
      if (p.heldMesh) {
        // in the right hand, waved about in a cheer
        const h = b.hand[pose];
        this.hand.set(h[0], h[1], h[2]).applyMatrix4(d.matrix);
        d.position.copy(this.hand);
        d.rotation.set(0, d.rotation.y, up ? Math.sin(time * 8 + p.phase) * 0.5 : 0.25);
        d.scale.setScalar(up ? k : k * 0.8);
        d.updateMatrix();
        p.heldMesh.setMatrixAt(p.heldSlot, d.matrix);
      }
    });
    for (const b of this.bodies) {
      b.sit.count = b.n.sit;
      b.cheer.count = b.n.cheer;
    }
    for (const m of this.meshes) {
      m.instanceMatrix.clearUpdateRanges();
      m.instanceMatrix.needsUpdate = true;
    }
    // (everyone sitting, in the order of the seats: the calm pass may take over)
    this.calm = cheer === 0 && this.bodies.every((b) => b.n.cheer === 0);
    this.part = -1;
  }
}
