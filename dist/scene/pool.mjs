// Shared basin builder: mosaic basin with animated caustics, coping, lane ropes, starting blocks, pennants,
// ladders, the water surface and lane pick volumes. Every dimension derives from the venue's lane count.
import { THREE, COLORS } from "./kit.mjs";
import { ropeFloatGeometry, ropeFloatClose, CLOSE_VIEW, hangPennants } from "./props.mjs";
import { mergeGeometries } from "../assets/BufferGeometryUtils.js";
import {
  mosaicTexture,
  tileTextures,
  paverTextures,
  plasterTexture,
  plankTextures,
  checkerTextures,
} from "./textures.mjs";
import { addCaustics, createWater } from "./water.mjs";

// Adds the pool's caustics (scene/water.mjs) to a lit material: sunlight on whatever lies under the water.
export function withCaustics(w, material, strength = 1) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vCausticPos;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvCausticPos = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      "#include <common>\nvarying vec3 vCausticPos;",
    );
    addCaustics(w, shader, {
      position: "vCausticPos",
      under: "1.0 - smoothstep(-0.37, -0.19, vCausticPos.y)",
      strength,
    });
  };
  material.customProgramCacheKey = () => "caustics" + strength;
  return material;
}

export function buildPool(
  w,
  venue,
  {
    shallow = [0.2, 0.8, 0.84],
    deep = [0.09, 0.69, 0.79],
    sky = [0.7, 0.93, 0.95],
    glint = [1, 0.96, 0.86],
    glow = 0,
    clarity = 0,
  } = {},
  // A pool's own dress (the Aquatic Centre's racing pool, the Aqua Disco's open water: `line`, `ropes` and `pennants` null leave
  // them out, and a venue with `blocks: false` has no starting blocks); without it, the toy pool every venue had. Senior Aqua Fit
  // brings its own pictures for the basin (`floorMap`, `wallMap`, repeats set by the caller), a marble `coping`, a frieze `band`
  // at the waterline and brass `ladders`.
  {
    floorTiles = ["#5cc2cb", "#bfe9e6"],
    wallTiles = ["#72cdd2", "#cdeeea"],
    line = COLORS.navy,
    ropes = [0xffe3a2, 0x3593c1, 0xed7556],
    blockTop = COLORS.blue,
    pennants = [COLORS.coral, COLORS.cream, COLORS.teal],
    floorMap = null,
    wallMap = null,
    coping: copingLook = null,
    band: bandColor = 0x2d7f8c,
    ladders = { color: 0xe4e9dc, metalness: 0.35, rung: 0xe7e9d8 },
    // How deep the basin's floor lies (a diving pool's is deep: the Jumping Pool), and where its ladders stand ([x, z] pairs).
    depth = 1.42,
    ladderAt = null,
    // The Community Pool dressed as the Harbourside (scene/harbourside.mjs) brings its own basin, coping, blocks and flag posts:
    // `basin: false` leaves out the floor, walls, waterline, lines and coping, `blocks: false` the starting blocks, `posts: false`
    // the pennants' posts (the lines and pennants still hang where the posts' rings are).
    basin = true,
    blocks = venue.blocks !== false,
    posts = true,
  } = {},
) {
  const lanes = venue.lanes,
    P = venue.pool,
    halfX = P.halfX,
    halfZ = P.halfZ,
    width = halfX * 2;
  w.poolUniforms = { uTime: { value: 0 }, uCaustic: { value: 1 } };
  if (basin) buildBasin();
  function buildBasin() {
    // Basin floor and walls in a caustic-lit mosaic.
    const floorTex = floorMap || mosaicTexture({ seed: 3, base: floorTiles[0], grout: floorTiles[1] });
    if (!floorMap) floorTex.repeat.set(width / 2, (halfZ * 2) / 2);
    w.textures.push(floorTex);
    const floorMat = withCaustics(
      w,
      new THREE.MeshStandardMaterial({
        map: floorTex,
        color: 0xffffff,
        roughness: 0.55,
        envMapIntensity: 0.4,
      }),
      1.2,
    );
    const floor = new THREE.Mesh(new THREE.BoxGeometry(width + 0.05, 0.15, halfZ * 2 + 0.4), floorMat);
    floor.position.set(0, -depth, 0);
    floor.receiveShadow = true;
    w.scene.add(floor);
    const wallTex = wallMap || mosaicTexture({ seed: 17, base: wallTiles[0], grout: wallTiles[1] });
    if (!wallMap) wallTex.repeat.set(4, 0.6);
    w.textures.push(wallTex);
    const wallMat = withCaustics(
      w,
      new THREE.MeshStandardMaterial({ map: wallTex, color: 0xffffff, roughness: 0.5, envMapIntensity: 0.4 }),
      0.8,
    );
    const wallH = depth - 0.22,
      wallY = -0.25 - wallH / 2;
    for (const x of [-halfX, halfX]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, wallH, halfZ * 2 + 0.4), wallMat);
      m.position.set(x, wallY, 0);
      m.receiveShadow = true;
      w.scene.add(m);
    }
    for (const z of [-halfZ, halfZ]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(width + 0.1, wallH, 0.16), wallMat);
      m.position.set(0, wallY, z);
      m.receiveShadow = true;
      w.scene.add(m);
    }
    // Classic dark waterline band just under the coping.
    const band = w.mat(bandColor, { roughness: 0.35 });
    for (const x of [-halfX + 0.11, halfX - 0.11]) w.box(0.03, 0.16, halfZ * 2, band, x, -0.36, 0, 0);
    for (const z of [-halfZ + 0.09, halfZ - 0.09]) w.box(width - 0.2, 0.16, 0.03, band, 0, -0.36, z, 0);
    if (line !== null) {
      // Regulation lane lines, T ends and wall targets.
      for (const x of lanes) {
        w.box(0.15, 0.016, 13.8, line, x, -1.33, 0, 0);
        for (const z of [-6.9, 6.9]) w.box(1.65, 0.019, 0.18, line, x, -1.325, z, 0);
        for (const z of [-halfZ + 0.12, halfZ - 0.12]) {
          w.box(0.16, 0.72, 0.03, line, x, -0.91, z, 0);
          w.box(1.15, 0.16, 0.032, line, x, -0.74, z, 0);
        }
      }
    }
    // Rounded stone coping and drainage channels (`coping: false`: the venue's model brings its own round the basin, the
    // Harbourside's for a narrow lesson pool: scene/harbourside.mjs warpBasin).
    if (copingLook === false) return;
    const stone = copingLook?.map || plasterTexture({ seed: 31, strength: 0.12 });
    if (!copingLook?.map) stone.repeat.set(3, 3);
    w.textures.push(stone);
    const coping = w.mat(copingLook?.color ?? 0xdcc394, {
      map: stone,
      roughness: copingLook?.roughness ?? 0.62,
    });
    for (const x of [-halfX - 0.2, halfX + 0.2]) {
      w.box(0.35, 0.18, halfZ * 2 + 0.9, coping, x, 0.02, 0, 0.05);
      const gutter = x + (x > 0 ? 0.38 : -0.38);
      w.box(0.2, 0.025, halfZ * 2 + 0.7, 0x5f7f7f, gutter, -0.001, 0, 0.01);
      for (let z = -halfZ - 0.1; z < halfZ + 0.2; z += 0.24)
        w.box(0.2, 0.035, 0.06, 0xd3ded1, gutter, 0.008, z, 0.008);
    }
    for (const z of [-halfZ - 0.3, halfZ + 0.3]) w.box(width + 0.7, 0.18, 0.38, coping, 0, 0.02, z, 0.05);
  }
  // Water surface (scene/water.mjs: each pool's own settings by the venue's id).
  const waterGeo = new THREE.PlaneGeometry(width - 0.1, halfZ * 2 - 0.1, Math.round(width * 3.6), 58);
  waterGeo.rotateX(-Math.PI / 2);
  w.water = createWater(w, waterGeo, venue.id, {
    shallow,
    deep,
    sky,
    glint,
    glow,
    clarity,
    half: [halfX, halfZ],
    bed: -depth + 0.075,
  });
  w.water.position.y = -0.25;
  w.scene.add(w.water);
  // Underwater lamps: glowing lenses on the long walls, lit in the evening (they die in a blackout).
  w.poolLamps = null;
  if (glow > 0) {
    const lens = new THREE.MeshBasicMaterial({ color: 0xbff4ff });
    const geo = new THREE.CircleGeometry(0.16, 16);
    for (const side of [-1, 1])
      for (const z of [-6, -2, 2, 6]) {
        const m = new THREE.Mesh(geo, lens);
        m.position.set(side * (halfX - 0.115), -0.78, z);
        m.rotation.y = -side * (Math.PI / 2);
        w.scene.add(m);
      }
    w.poolLamps = { material: lens, base: new THREE.Color(0xbff4ff) };
  }
  // Invisible lane volumes for click assignment.
  // (a pool that is one place to click, the rooftop's water or a guided shift's pool one lane wide, is clicked anywhere on it:
  // spatial.mjs withLanes)
  const whole = lanes.length === 1 && !venue.laneRopes;
  lanes.forEach((x, i) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(whole ? halfX * 2 - 0.3 : 3.18, 0.2, whole ? halfZ * 2 - 0.2 : 16.5),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    m.position.set(x, -0.12, 0);
    m.userData = { kind: "lane", lane: i };
    w.scene.add(m);
    w.clickables.push(m);
  });
  // (the lane ropes in a group of their own, kept out of the merged meshes, so they can float down with the water: the leak,
  // scene/leak-view.mjs)
  w.laneRopes = null;
  if (ropes) {
    const rg = (w.laneRopes = new THREE.Group());
    rg.name = "lane-ropes";
    w.scene.add(rg);
    if (venue.leak) w.liveProps?.push(rg);
    // Lane ropes: blue and cream mid-pool, red within the turn zones. All the floats of a pool are one instanced mesh, each
    // in its colour (26 December 2026: three draws a rope before); they cast no shadow.
    const count = 72;
    // (along each lane's edges: a basin full of lanes has them 3.2 m apart from wall to wall, a guided shift's fewer lanes their own)
    const ropeXs =
      venue.laneRopes || Array.from({ length: lanes.length + 1 }, (_, j) => -halfX + 0.2 + j * 3.2);
    const floats = new THREE.InstancedMesh(
        w.geo("rope-float", ropeFloatGeometry),
        w.mat(0xffffff, { roughness: 0.32, vertexColors: true }),
        ropeXs.length * count,
      ),
      dummy = new THREE.Object3D(),
      tint = new THREE.Color(),
      lines = [];
    let n = 0;
    for (const x of ropeXs) {
      lines.push(
        new THREE.CylinderGeometry(0.022, 0.022, halfZ * 2, 5).rotateX(Math.PI / 2).translate(x, -0.19, 0),
      );
      for (let k = 0; k < count; k++, n++) {
        const z = -8.08 + k * (16.16 / (count - 1));
        dummy.position.set(x, -0.19, z);
        dummy.updateMatrix();
        floats.setMatrixAt(n, dummy.matrix);
        floats.setColorAt(n, tint.set(ropes[Math.abs(z) > 5.8 ? 2 : k % 2]));
      }
    }
    floats.name = "thing:floats";
    rg.add(floats);
    // (the same floats, round, for a camera down among them: the Coach Cam, the intro's low shots; both shapes are sent to the
    // card by the shift's warm-up, so changing between them sends nothing)
    const close = new THREE.InstancedMesh(w.geo("rope-float-close", ropeFloatClose), floats.material, 0);
    close.instanceMatrix = floats.instanceMatrix;
    close.instanceColor = floats.instanceColor;
    close.name = "thing:floats-close";
    floats.computeBoundingSphere();
    close.boundingSphere = floats.boundingSphere;
    rg.add(close);
    // (by the number drawn, not by hiding one: a mesh of none is still sent to the card)
    const total = floats.count;
    close.count = 0;
    (w.beforeDraw ||= []).push((camera) => {
      close.count = camera.position.y < CLOSE_VIEW ? total : 0;
      floats.count = total - close.count;
    });
    w.mesh(mergeGeometries(lines), 0xd4e5d2, 0, 0, 0, rg).castShadow = false;
  }
  if (blocks) {
    // Starting blocks with tilted tops, grips and visible lane numbers (where the basin has them: spatial.mjs `blockXs`).
    (venue.blockXs || lanes).forEach((x, i) => {
      w.box(0.65, 0.85, 0.75, 0xd1ded3, x, 0.48, -9.15, 0.07);
      const top = w.box(1.18, 0.19, 1.1, w.mat(blockTop, { roughness: 0.45 }), x, 0.97, -9.13, 0.08);
      top.rotation.x = 0.12;
      w.box(0.18, 0.11, 0.88, 0xebc14e, x + 0.45, 1.09, -9.1, 0.02);
      w.rod([x - 0.38, 0.6, -8.85], [x + 0.38, 0.6, -8.85], 0.055, 0xdde8e0);
      const number = w.textPlane(
        String(i + 1),
        0.35,
        0.36,
        "#d1ded3",
        "#174958",
        x - 0.336,
        0.53,
        -9.15,
        w.scene,
        100,
      );
      number.rotation.y = -Math.PI / 2;
      const label = w.textPlane(
        "0" + (i + 1),
        1.2,
        0.75,
        "#e8eee3",
        "#267682",
        x,
        0.018,
        -10.75,
        w.scene,
        100,
      );
      label.rotation.x = -Math.PI / 2;
      label.rotation.z = -Math.PI / 2;
    });
  }
  if (pennants) {
    // Backstroke pennants strung across the lanes near both ends.
    const postX = halfX + 1,
      cloth = [],
      lines = [];
    for (const z of [-5.7, 5.7]) {
      for (const x of posts ? [-postX, postX] : []) {
        // (a fat striped pole in a weighted foot, a brass knob on top)
        for (let b = 0; b < 8; b++)
          w.cyl(0.095, 0.095, 0.4, b % 2 ? 0xfff1d6 : COLORS.coral, x, 0.34 + b * 0.4, z, w.scene, 14);
        w.cyl(0.27, 0.34, 0.14, COLORS.navy, x, 0.09, z, w.scene, 18);
        w.cyl(0.14, 0.2, 0.12, COLORS.navy, x, 0.2, z, w.scene, 14);
        const brass = w.mat(0xd9a441, { metalness: 0.65, roughness: 0.3 });
        w.cyl(0.12, 0.12, 0.08, brass, x, 3.36, z, w.scene, 14);
        w.ball(0.15, brass, x, 3.5, z);
      }
      const sag = (x) => 3.32 - 0.3 * (1 - (x / postX) ** 2);
      const points = [];
      for (let k = 0; k <= 30; k++) {
        const x = -postX + (k * postX * 2) / 30;
        points.push(new THREE.Vector3(x, sag(x), z));
      }
      lines.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 36, 0.018, 5, false));
      const flags = Math.round((postX * 2 - 1.2) / 0.77);
      for (let k = 0; k < flags; k++) {
        const x = -postX + 0.6 + k * 0.77;
        cloth.push({ x, y: sag(x), z, color: pennants[k % 3] });
      }
    }
    hangPennants(w, cloth, lines);
  }
  // Pool ladders with rails and submerged rungs.
  for (const [x, z] of ladderAt || [
    [-halfX, 5],
    [halfX, -4.1],
  ]) {
    const out = x < 0 ? -1 : 1;
    for (const zz of [z - 0.45, z + 0.45]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x, -0.95, zz),
        new THREE.Vector3(x, 0.4, zz),
        new THREE.Vector3(x + out * 0.45, 0.8, zz),
        new THREE.Vector3(x + out * 0.7, 0.3, zz),
        new THREE.Vector3(x + out * 0.7, 0.03, zz),
      ]);
      w.mesh(
        new THREE.TubeGeometry(curve, 48, 0.047, 14, false),
        w.mat(ladders.color, { roughness: 0.25, metalness: ladders.metalness }),
      );
    }
    for (const y of [-0.85, -0.45, -0.1]) w.rod([x, y, z - 0.45], [x, y, z + 0.45], 0.055, ladders.rung);
  }
}

// Deck slab around the basin with a single world-UV textured top surface (pool cut out).
export function buildDeck(
  w,
  venue,
  {
    base,
    grout,
    pavers = false,
    planks = false,
    checker = null,
    slab = 0x398d94,
    rim = 0xb28363,
    side = COLORS.tile,
    // The foundation and its rim frame the basin, so that the clear water shows its floor (25 December 2026; `openBasin: false`
    // runs them solid under the whole room, hiding it).
    openBasin = true,
  },
) {
  const room = venue.room,
    P = venue.pool,
    halfX = P.halfX,
    halfZ = P.halfZ;
  const cx = (room.minX + room.maxX) / 2,
    cz = (room.minZ + room.maxZ) / 2,
    rw = room.maxX - room.minX,
    rd = room.maxZ - room.minZ;
  // Tabletop foundation.
  if (openBasin) {
    const frame = (h, y, color, r, grow) => {
      const x0 = room.minX - grow,
        x1 = room.maxX + grow,
        z0 = room.minZ - grow / 2,
        z1 = room.maxZ + grow / 2;
      w.box(-halfX - x0, h, z1 - z0, color, (x0 - halfX) / 2, y, (z0 + z1) / 2, r);
      w.box(x1 - halfX, h, z1 - z0, color, (x1 + halfX) / 2, y, (z0 + z1) / 2, r);
      w.box(halfX * 2 + 0.1, h, z1 - halfZ, color, 0, y, (z1 + halfZ) / 2, 0.02);
      w.box(halfX * 2 + 0.1, h, -halfZ - z0, color, 0, y, (z0 - halfZ) / 2, 0.02);
    };
    frame(1.25, -1.25, slab, 0.2, 0.3);
    frame(0.21, -0.59, rim, 0.1, 0.25);
  } else {
    w.box(rw + 0.6, 1.25, rd, slab, cx, -1.25, cz, 0.45);
    w.box(rw + 0.5, 0.21, rd - 0.1, rim, cx, -0.59, cz, 0.2);
  }
  // Solid slabs with tile-coloured sides.
  w.box(-halfX - room.minX, 0.45, rd, side, (room.minX - halfX) / 2, -0.25, cz, 0.14);
  w.box(room.maxX - halfX, 0.45, rd, side, (room.maxX + halfX) / 2, -0.25, cz, 0.14);
  w.box(halfX * 2 + 0.1, 0.45, room.maxZ - halfZ, side, 0, -0.25, (room.maxZ + halfZ) / 2, 0.09);
  w.box(halfX * 2 + 0.1, 0.45, -halfZ - room.minZ, side, 0, -0.25, (room.minZ - halfZ) / 2, 0.09);
  // Textured top: a shape with the basin as a hole, UVs in world units.
  const tex = planks
    ? plankTextures({ base, grout })
    : checker
      ? checkerTextures(checker)
      : pavers
        ? paverTextures({ base, grout })
        : tileTextures({ base, grout, seed: 7 });
  const scale = 1 / 4;
  for (const t of [tex.map, tex.bump]) {
    t.repeat.set(scale, scale);
    w.textures.push(t);
  }
  // Shape Y holds -worldZ so rotating by -90° about X yields an upward-facing surface at world (x, z).
  const shape = new THREE.Shape();
  shape.moveTo(room.minX, -room.maxZ);
  shape.lineTo(room.maxX, -room.maxZ);
  shape.lineTo(room.maxX, -room.minZ);
  shape.lineTo(room.minX, -room.minZ);
  shape.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-halfX, -halfZ);
  hole.lineTo(-halfX, halfZ);
  hole.lineTo(halfX, halfZ);
  hole.lineTo(halfX, -halfZ);
  hole.closePath();
  shape.holes.push(hole);
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position,
    uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i), pos.getZ(i));
  const top = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      map: tex.map,
      bumpMap: tex.bump,
      bumpScale: 1.4,
      roughness: 0.74,
      color: 0xffffff,
    }),
  );
  top.position.y = -0.018;
  top.receiveShadow = true;
  w.scene.add(top);
  w.deckTop = top;
  return top;
}
