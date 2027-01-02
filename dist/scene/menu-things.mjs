// What stands round the main menu's painted wall (art pass, 26 December 2026): the wet deck that mirrors it, the stone coping
// and the pool's tiled walls, the hall's tiled sides and pilasters, the fat floats of the lane ropes, the clock's hands, the two
// potted palms and the warm rim of morning light on Coach Waters. All of it is the menu stage's (menu-stage.mjs) and goes with
// it: everything made here is handed to `stage.own`.
import { THREE } from "./kit.mjs";
import { RoundedBoxGeometry } from "../assets/RoundedBoxGeometry.js";
import { mergeGeometries } from "../assets/BufferGeometryUtils.js";
import { at, IMG, PX } from "./menu-hall.mjs";

const random = (n) => {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
};

// ---- the deck -----------------------------------------------------------------------------------------------------------
// Honey quarry tiles, wet: the wall's painting is mirrored in them (the wall is flat, so where a mirrored ray meets it is
// reckoned, no second drawing), and the low sun through the side windows lies across them in the windows' own shapes.
export function deckMaterial(set, painting, shared) {
  const m = new THREE.MeshStandardMaterial({
    map: set.map,
    normalMap: set.normal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    color: 0xb6a274,
    roughness: 0.3,
  });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.tPainting = { value: painting };
    shader.uniforms.uOpen = shared.uOpen;
    shader.uniforms.uDim = shared.uDim;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vDeck;")
      .replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nvDeck = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vDeck;
        uniform sampler2D tPainting;
        uniform float uOpen;
        uniform float uDim;
        // a side window's light on the floor: the point followed back toward the sun to the wall, inside the glass, less its bars
        float patchOf(float x, float y, float soft, float cx) {
          float dx = x - cx;
          float arch = y < 3.0 ? abs(dx) : length(vec2(dx, y - 3.0));
          float glass = (1.0 - smoothstep(0.62 - soft, 0.62 + soft, arch)) * smoothstep(1.08 - soft, 1.08 + soft, y);
          float bars = smoothstep(0.03, 0.03 + soft, abs(dx)) * smoothstep(0.04, 0.04 + soft, abs(y - 2.69));
          return glass * mix(1.0, bars, 0.85);
        }`,
      )
      .replace(
        "#include <opaque_fragment>",
        `{
          vec3 toEye = normalize(cameraPosition - vDeck);
          // (the tiles' own unevenness breaks the picture up)
          vec3 bumped = inverseTransformDirection(normal, viewMatrix);
          vec3 r = reflect(-toEye, normalize(vec3(bumped.x * 0.16, 1.0, bumped.z * 0.16)));
          if (r.z < -0.05) {
            vec3 hit = vDeck + r * (-vDeck.z / r.z);
            vec2 uv = vec2((hit.x / ${(IMG.w * PX).toFixed(5)}) + 0.5, 1.0 - (${IMG.floor.toFixed(1)} - hit.y / ${PX.toFixed(8)}) / ${IMG.h.toFixed(1)});
            float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(uv.y, 1.0);
            vec3 seen = texture2D(tPainting, uv, 2.2 + hit.y).rgb;
            float fresnel = 0.05 + 0.95 * pow(1.0 - max(toEye.y, 0.0), 3.0);
            outgoingLight += seen * seen * inside * fresnel * (0.95 + 0.5 * uOpen) * (1.0 - smoothstep(1.5, 3.2, vDeck.z));
          }
          // the doors' light lying on the wet tiles, a soft golden pool
          vec2 spill = vec2(vDeck.x / (1.3 + vDeck.z * 0.35), (vDeck.z - 0.35) / 1.5);
          outgoingLight += diffuseColor.rgb * vec3(1.0, 0.76, 0.34) * exp(-dot(spill, spill)) * (0.6 + 0.5 * uOpen);
          // the sun through the side windows
          float x = vDeck.x - 0.1 * vDeck.z, y = 0.6 + vDeck.z * 0.62, soft = 0.04 + vDeck.z * 0.03;
          float sun = patchOf(x, y, soft, -3.68) + patchOf(x, y, soft, 3.68);
          outgoingLight += diffuseColor.rgb * vec3(1.0, 0.78, 0.46) * sun * 0.55;
          // and the darker edges of the hall
          outgoingLight *= (1.0 - 0.55 * smoothstep(2.8, 5.4, abs(vDeck.x))) * uDim;
          outgoingLight = mix(vec3(dot(outgoingLight, vec3(0.3, 0.6, 0.1))), outgoingLight, 0.88);
        }
        #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => "menu-deck";
  return m;
}

// ---- the pool's stone edge and tiled walls -----------------------------------------------------------------------------
// One rounded stone: its texture laid by the world's x and z (so every stone is a different piece of it) and its own tint.
function stone(w, h, d, x, y, z, n, alongZ = false) {
  const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(0.042, h * 0.45));
  g.translate(x, y, z);
  const p = g.attributes.position,
    uv = g.attributes.uv,
    colors = new Float32Array(p.count * 3),
    v = 0.93 + random(n) * 0.11;
  for (let i = 0; i < p.count; i++) {
    const a = alongZ ? p.getZ(i) : p.getX(i),
      b = alongZ ? p.getX(i) : p.getZ(i);
    uv.setXY(i, a / 2.4, (b + p.getY(i)) / 0.6);
    colors.set([v, v * (0.99 + random(n + 7) * 0.02), v * (0.98 + random(n + 13) * 0.03)], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return g;
}
export function poolsideGeometry(stage, HALL) {
  const s = stage.scene,
    { coping, brick_navy } = stage.surfaces,
    half = HALL.poolHalf,
    stones = [];
  const run = 1.15,
    span = half * 2 + 0.4,
    across = Math.round(span / run);
  for (let i = 0; i < across; i++) {
    const w = span / across;
    stones.push(stone(w - 0.004, 0.11, 0.42, -span / 2 + w * (i + 0.5), 0.005, HALL.deck + 0.13, i));
  }
  const along = Math.ceil((HALL.far - HALL.deck - 0.34) / run);
  for (const sign of [-1, 1])
    for (let i = 0; i < along; i++)
      stones.push(
        stone(
          0.4,
          0.11,
          run - 0.004,
          sign * half,
          0.005,
          HALL.deck + 0.34 + run * (i + 0.5),
          i * 3 + sign + 50,
          true,
        ),
      );
  const merged = stage.own(mergeGeometries(stones));
  stones.forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(
    merged,
    stage.own(
      new THREE.MeshStandardMaterial({
        map: coping.map,
        normalMap: coping.normal,
        color: 0xa9aaa6,
        roughness: 0.25,
        vertexColors: true,
      }),
    ),
  );
  mesh.receiveShadow = true;
  s.add(mesh);
  // the basin's walls under the coping: small deep-blue glazed tiles
  const tiles = stage.own(
    new THREE.MeshStandardMaterial({
      map: brick_navy.map,
      normalMap: brick_navy.normal,
      color: 0xb8d8e0,
      roughness: 0.16,
    }),
  );
  const depth = -HALL.water + 0.12,
    wall = (length, x, z, turn) => {
      const g = stage.own(new THREE.PlaneGeometry(length, depth)),
        uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++)
        uv.setXY(i, (uv.getX(i) * length) / 0.62, (uv.getY(i) * depth) / 0.6);
      const m = new THREE.Mesh(g, tiles);
      m.position.set(x, -depth / 2 - 0.02, z);
      m.rotation.y = turn;
      s.add(m);
    };
  wall(half * 2 - 0.2, 0, HALL.deck + 0.29, 0);
  for (const sign of [-1, 1])
    wall(HALL.far, sign * (half - 0.14), HALL.deck + 0.29 + HALL.far / 2, (-sign * Math.PI) / 2);
}

// ---- the hall's sides ----------------------------------------------------------------------------------------------------
// Cream glazed bricks over a green dado with a ledge between, in the half-dark, and a moulded pilaster in each far corner.
export function sideHall(stage, HALL) {
  const s = stage.scene,
    { brick_green, brick_cream } = stage.surfaces;
  const glazed = (set, color) =>
    stage.own(
      new THREE.MeshStandardMaterial({
        map: set.map,
        normalMap: set.normal,
        color,
        roughness: 0.55,
        normalScale: new THREE.Vector2(0.5, 0.5),
      }),
    );
  const green = glazed(brick_green, 0x2c5a68),
    cream = glazed(brick_cream, 0x2b3a40),
    trim = stage.own(new THREE.MeshStandardMaterial({ color: 0x17383a, roughness: 0.4 })),
    ledge = stage.own(new THREE.MeshStandardMaterial({ color: 0x7d735a, roughness: 0.45 }));
  const scaled = (w, h) => {
    const g = stage.own(new THREE.PlaneGeometry(w, h)),
      uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / 1.1, (uv.getY(i) * h) / 1.05);
    return g;
  };
  const DADO = 1.5;
  for (const sign of [-1, 1]) {
    for (const [mat, y0, y1] of [
      [green, 0, DADO],
      [cream, DADO, HALL.ceiling],
    ]) {
      const m = new THREE.Mesh(scaled(HALL.far, y1 - y0), mat);
      m.rotation.y = -sign * (Math.PI / 2);
      m.position.set(sign * HALL.half, (y0 + y1) / 2, HALL.far / 2);
      m.receiveShadow = true;
      s.add(m);
    }
    const parts = [
      // the ledge along the side wall
      [ledge, 0.1, 0.09, HALL.far, HALL.half - 0.03, DADO, HALL.far / 2],
      // the pilaster: plinth, shaft, its two collars and capital
      [trim, 0.62, 0.34, 0.5, HALL.half - 0.27, 0.17, 0.2],
      [green, 0.46, HALL.ceiling, 0.36, HALL.half - 0.28, HALL.ceiling / 2, 0.16],
      [ledge, 0.56, 0.1, 0.44, HALL.half - 0.28, DADO, 0.18],
      [ledge, 0.56, 0.08, 0.44, HALL.half - 0.28, 0.38, 0.18],
      [ledge, 0.64, 0.2, 0.5, HALL.half - 0.28, HALL.ceiling - 0.45, 0.2],
    ];
    for (const [mat, w, h, d, x, y, z] of parts) {
      const m = new THREE.Mesh(stage.own(new RoundedBoxGeometry(w, h, d, 2, 0.03)), mat);
      m.position.set(sign * x, y, z);
      m.receiveShadow = true;
      s.add(m);
    }
  }
  const ceiling = new THREE.Mesh(
    stage.own(new THREE.PlaneGeometry(HALL.half * 2, HALL.far)),
    stage.own(new THREE.MeshStandardMaterial({ color: 0x14282a, roughness: 0.9 })),
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, HALL.ceiling, HALL.far / 2);
  s.add(ceiling);
}

// A lane float: a fat disc with rounded shoulders, threaded along the rope (z).
export function beadGeometry() {
  const profile = [
    [0.02, -0.078],
    [0.07, -0.076],
    [0.096, -0.055],
    [0.102, 0],
    [0.096, 0.055],
    [0.07, 0.076],
    [0.02, 0.078],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(profile, 10);
  g.rotateX(Math.PI / 2);
  return g;
}

// ---- the clock ---------------------------------------------------------------------------------------------------------
// Its hands over the painted face: five to seven when the menu comes up, creeping on to seven as it waits, the second hand
// ticking.
export function clockHands(stage) {
  const ink = stage.own(new THREE.MeshBasicMaterial({ color: 0x171310 })),
    red = stage.own(new THREE.MeshBasicMaterial({ color: 0x9c2a1c }));
  const hand = (length, width, tail, z, mat) => {
    const shape = new THREE.Shape();
    shape.moveTo(-width / 2, -tail);
    shape.lineTo(width / 2, -tail);
    shape.lineTo(width * 0.22, length);
    shape.lineTo(-width * 0.22, length);
    const mesh = new THREE.Mesh(stage.own(new THREE.ShapeGeometry(shape)), mat);
    mesh.position.set(...at(1448, 545, z));
    stage.scene.add(mesh);
    return mesh;
  };
  const hands = {
    hour: hand(46 * PX, 11 * PX, 9 * PX, 0.095, ink),
    minute: hand(70 * PX, 8 * PX, 12 * PX, 0.105, ink),
    second: hand(72 * PX, 3.2 * PX, 18 * PX, 0.115, red),
  };
  const hub = new THREE.Mesh(stage.own(new THREE.CircleGeometry(7 * PX, 16)), ink);
  hub.position.set(...at(1448, 545, 0.12));
  stage.scene.add(hub);
  return hands;
}
export function turnHands(hands, time) {
  if (!hands) return;
  const minute = Math.min(60, 55 + time / 60),
    turn = Math.PI * 2;
  hands.minute.rotation.z = (-minute / 60) * turn;
  hands.hour.rotation.z = (-(6 + minute / 60) / 12) * turn;
  hands.second.rotation.z = (-Math.floor(time) / 60) * turn;
}

// ---- the palms -----------------------------------------------------------------------------------------------------------
// The painting's two potted palms as models (tools/art/things, from the painting itself), where they stood on it.
export async function palms(stage) {
  const { GLTFLoader } = await import("../assets/GLTFLoader.js");
  const gltf = await new GLTFLoader().loadAsync(new URL("../assets/menu/palm.glb", import.meta.url).href);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    // (a little of its own colour, so it reads against the teal in the half-dark)
    m.emissive = new THREE.Color(0xffffff);
    m.emissiveMap = m.map;
    m.emissiveIntensity = 0.14;
    stage.own(o.geometry);
    stage.own(m);
    for (const map of new Set([m.map, m.normalMap, m.roughnessMap, m.metalnessMap, m.aoMap]))
      if (map) stage.own(map);
  });
  for (const [px, turn] of [
    [582, 0.25],
    [1472, -0.5],
  ]) {
    const palm = gltf.scene.clone(),
      uniforms = { uPush: { value: new THREE.Vector2() }, uAge: { value: 0 }, uAmp: { value: 0 } };
    palm.traverse((o) => o.isMesh && (o.material = bending(stage, o.material, uniforms)));
    palm.position.set(at(px, IMG.floor, 0.32)[0], 0, 0.32);
    palm.rotation.y = turn;
    stage.scene.add(palm);
    stage.palms.push({ x: palm.position.x, z: 0.32, turn, uniforms });
  }
}
// A palm that bends when it is pushed (2 January 2027, menu-play.mjs): above the pot, more the higher, the leaves' tips a
// moment behind the stem, swinging about `uPush` and dying away. At rest (`uAmp` 0) it stands exactly as modelled.
function bending(stage, material, uniforms) {
  const m = stage.own(material.clone());
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      "uniform vec2 uPush;\nuniform float uAge;\nuniform float uAmp;\n" + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      {
        float h = clamp((position.y - 0.68) / 1.27, 0.0, 1.0);
        float late = length(position.xz) * 0.24 + h * 0.08;
        float a = max(uAge - late, 0.0);
        float s = uAmp * exp(-a * 2.1) * sin(a * 8.0);
        transformed.xz += uPush * s * h * (0.35 + 0.65 * h);
        transformed.y -= abs(s) * h * 0.22;
      }`,
    );
  };
  m.customProgramCacheKey = () => "menu-palm";
  return m;
}

// ---- the coach's light -----------------------------------------------------------------------------------------------------
// He is the star: a warm rim from the windows round him and a soft warm key on his front, on copies of his materials (his
// shift's are left as they are).
export function rimLight(stage, model) {
  const copies = new Map(),
    // (from him towards the doors and the windows behind him, in the world: the stage turns it as he walks)
    toLight = (stage.toLight = { value: new THREE.Vector3(0, 0.5, -1) });
  const copy = (m) => {
    if (copies.has(m)) return copies.get(m);
    const c = stage.own(m.clone()),
      before = m.onBeforeCompile,
      key = m.customProgramCacheKey.call(m);
    c.onBeforeCompile = (shader, renderer) => {
      before.call(c, shader, renderer);
      shader.uniforms.uToLight = toLight;
      shader.fragmentShader = "uniform vec3 uToLight;\n" + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `{
          float facing = saturate(dot(normal, normalize(vViewPosition)));
          vec3 from = normalize((viewMatrix * vec4(uToLight, 0.0)).xyz);
          float rim = pow(1.0 - facing, 2.6) * smoothstep(-0.05, 0.75, dot(normal, from));
          outgoingLight += vec3(1.0, 0.56, 0.2) * (diffuseColor.rgb * 0.5 + 0.25) * rim * 0.55;
          // (the lift is for what is dim: his white shirt and eyes are bright already)
          float dim = 1.0 - smoothstep(0.35, 0.8, dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)));
          outgoingLight += diffuseColor.rgb * vec3(1.0, 0.93, 0.84) * (0.08 + 0.12 * facing) * (0.3 + 0.7 * dim);
        }
        #include <opaque_fragment>`,
      );
    };
    c.customProgramCacheKey = () => key + "|menu-coach";
    copies.set(m, c);
    return c;
  };
  model.traverse((o) => {
    if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(copy) : copy(o.material);
  });
}

// ---- the dark corner behind the menu --------------------------------------------------------------------------------------
// Kept calm and dark, with a few things to be guessed there, between the words and never under them: three towels on pegs and a
// lifebuoy on the side wall, a mop and its bucket in the far corner.
function towel(stage, color, stripe, length) {
  const g = stage.own(new THREE.BoxGeometry(0.07, length, 0.34, 3, 14, 8)),
    p = g.attributes.position,
    colors = new Float32Array(p.count * 3),
    a = new THREE.Color(color),
    b = new THREE.Color(stripe);
  for (let i = 0; i < p.count; i++) {
    const down = 0.5 - p.getY(i) / length, // 0 at the peg, 1 at the hem
      wide = 0.34 + 0.66 * Math.min(1, down * 2.4), // gathered at the peg
      z = p.getZ(i);
    p.setZ(i, z * wide);
    p.setX(i, p.getX(i) * (1.5 - down * 0.5) + Math.sin(z * 34 + down * 2) * 0.028 * down);
    const band = down > 0.7 && down < 0.86 ? b : a;
    colors.set([band.r, band.g, band.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}
export async function cornerThings(stage) {
  const wall = -5.56,
    wood = stage.own(new THREE.MeshStandardMaterial({ color: 0x6e4a2a, roughness: 0.5 })),
    cloth = stage.own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  const put = (mesh, x, y, z) => {
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    stage.scene.add(mesh);
    return mesh;
  };
  put(new THREE.Mesh(stage.own(new RoundedBoxGeometry(0.06, 0.13, 1.7, 2, 0.02)), wood), wall, 2.12, 2.45);
  stage.towels = [];
  [
    [0xc4553a, 0xf0e3c4, 0.82, 1.92],
    [0xe9dcbc, 0x2f7f7c, 0.95, 2.45],
    [0x2f7f7c, 0xd9a84c, 0.74, 2.98],
  ].forEach(([color, stripe, length, z]) => {
    stage.towels.push(
      put(new THREE.Mesh(towel(stage, color, stripe, length), cloth), wall + 0.1, 2.1 - length / 2, z),
    );
    put(new THREE.Mesh(stage.own(new THREE.SphereGeometry(0.04, 10, 8)), wood), wall + 0.12, 2.11, z);
  });
  const { GLTFLoader } = await import("../assets/GLTFLoader.js");
  const loader = new GLTFLoader(),
    base = new URL("../assets/props/", import.meta.url).href;
  // a prop from the shared shelf, `size` metres at its longest, held by its middle
  const thing = async (name, size) => {
    const { scene } = await loader.loadAsync(base + name + ".glb");
    scene.traverse((o) => {
      if (!o.isMesh) return;
      stage.own(o.geometry);
      stage.own(o.material);
      for (const map of new Set(Object.values(o.material).filter((v) => v?.isTexture))) stage.own(map);
    });
    const box = new THREE.Box3().setFromObject(scene),
      span = box.getSize(new THREE.Vector3()),
      middle = box.getCenter(new THREE.Vector3()),
      k = size / Math.max(span.x, span.y, span.z),
      group = new THREE.Group();
    scene.scale.multiplyScalar(k);
    scene.position.sub(middle.multiplyScalar(k));
    group.add(scene);
    group.userData.span = span.multiplyScalar(k);
    stage.scene.add(group);
    return group;
  };
  const [ring, bucket, mop] = await Promise.all([
      thing("carry-lifering", 0.8),
      thing("mop-bucket", 0.55),
      thing("carry-mop", 1.55),
    ]),
    { span } = ring.userData;
  // (hung flat on the side wall, whichever way the model lies)
  if (span.y < span.x && span.y < span.z) ring.rotation.z = -Math.PI / 2;
  else if (span.z < span.x) ring.rotation.y = Math.PI / 2;
  ring.position.set(wall + 0.12, 2.72, 1.35);
  bucket.position.set(-4.98, bucket.userData.span.y / 2, 0.55);
  // (leant back against the wall beside it)
  mop.position.set(-4.62, mop.userData.span.y / 2 - 0.02, 0.36);
  mop.rotation.set(-0.16, 0, 0.1);
  Object.assign(stage, { ring, bucket, mop });
}
