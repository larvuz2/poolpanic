// Sharkfin Beach. The view looks out to sea along +X, with the public boardwalk
// on the left and the rescue pier on the right. Only the floats, boats, bell and
// shark move. The scenery shares one vertex-coloured material.
import { THREE } from "./kit.mjs";
import { paint, bake, garland, wind } from "./geom.mjs";
import { WAVE, floorAt, surfaceAt } from "../waves.mjs";
import { waveContext, water, photo, pickVolume, surfFacilities, waveLife } from "./wave.mjs";
import { swayPalm, finishPalms } from "./lagoon.mjs";
import { stationHit } from "./props.mjs";
import { buildShark } from "./shark.mjs";

const RED = 0xea4135,
  GOLD = 0xffbd26,
  WHITE = 0xfff5de,
  BLUE = 0x118996,
  INK = 0x204458;
const TAU = Math.PI * 2;

// One continuous mesh from wet sand to the horizon. Most of its samples are
// in the swim zone, where a crest can be only 30 cm wide.
function seaGrid() {
  const geo = new THREE.PlaneGeometry(1, 1, 132, 76).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const col = i % 133,
      row = Math.floor(i / 133) - 38;
    const x = -9.2 + col * 0.16 + Math.pow(Math.max(0, col - 103) / 29, 3) * 130;
    const z = row * 0.4 + Math.sign(row) * Math.pow(Math.max(0, Math.abs(row) - 25) / 13, 3) * 125;
    pos.setXYZ(i, x, 0, z);
  }
  return geo;
}

function shoreline(ctx) {
  const { w } = ctx;
  const geo = new THREE.PlaneGeometry(1, 1, 36, 80).rotateX(-Math.PI / 2);
  const { position, uv } = geo.attributes;
  const color = new THREE.Color(),
    deep = new THREE.Color(0x217e8a);
  for (let i = 0; i < position.count; i++) {
    const col = i % 37,
      z = Math.floor(i / 37) - 40;
    const x = col < 5 ? -9 - (5 - col) * 6 : -9 + (col - 5) * 0.8;
    const fringe = Math.min(1, Math.max(0, (Math.abs(z) - WAVE.halfZ) / 5));
    const dune = fringe * (0.7 * Math.sin(z) + 1.3 * Math.sin(z * 0.42));
    position.setXYZ(i, x, floorAt(x + dune), z);
    uv.setXY(i, x * 0.24, z * 0.24);
  }
  paint(geo, (x, y) => {
    if (x < -8.5) return color.setHex(0xffecbf);
    if (x < -7) return color.setHex(0xd6ab73);
    return color.setHex(0xffedbb).lerp(deep, Math.min(1, -y * 0.47));
  });
  geo.computeVertexNormals();
  const sand = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  photo(w, "sand.jpg", "#f3d594", (texture) => (sand.map = texture));
  const shore = new THREE.Mesh(geo, sand);
  shore.receiveShadow = true;
  w.scene.add(shore);
  water(ctx, seaGrid());
}

function piers(ctx, scenery) {
  const { w, rand } = ctx;
  for (const side of [-1, 1]) {
    const width = side < 0 ? 7.6 : 4.3;
    const z = side * (WAVE.halfZ + width / 2);
    const end = 9.2;
    // Sun-bleached planks, nailheads, braced pilings and a painted safety stripe.
    for (let i = 0; i < 45; i++) {
      const x = end - 0.2 - 0.4 * i;
      const wood = [0xd1a16d, 0xe6b883, 0xd8aa72, 0xecbd8b][Math.floor(rand() * 4)];
      w.box(0.39, 0.26, width, wood, x, -0.13, z, 0, scenery);
      for (const edge of [-1, 1])
        w.cyl(0.027, 0.027, 0.014, 0x805e49, x, 0.007, z + edge * (width / 2 - 0.32), scenery, 6);
    }
    for (let j = 0; j < 9; j++) {
      const x = end - 0.2 - 2.2 * j;
      for (const edge of [-1, 1]) {
        const outer = edge === side;
        const pz = z + edge * (width / 2 - 0.13);
        const top = outer && (side > 0 || Math.abs(x) > 1.6) ? 0.95 : 0.05;
        w.cyl(0.13, 0.16, 2 + top, 0x835644, x, top / 2 - 1, pz, scenery, 8);
        if (top > 0.1) {
          w.cyl(0.145, 0.145, 0.13, WHITE, x, top, pz, scenery, 8);
          if (j && (side > 0 || x > 1.6 || x < -3.8)) {
            for (const y of [0.4, 0.78]) w.rod([x, y, pz], [x + 2.2, y, pz], 0.033, WHITE, scenery);
          }
        }
      }
    }
    for (let j = 0; j < 18; j++)
      w.box(0.98, 0.022, 0.13, j % 2 ? WHITE : RED, end - j - 0.5, 0.014, side * 9.49, 0, scenery);
    // A rescue flag at each end of the swimming boundary.
    const pole = side * 9.78;
    w.cyl(0.05, 0.07, 3.6, WHITE, 8.85, 1.8, pole, scenery, 8);
    for (let i = 0; i < 2; i++)
      w.box(0.07, 0.41, 1.3, i ? GOLD : RED, 8.85, 3.35 - i * 0.41, pole + side * 0.65, 0, scenery);
    const strand = garland([8.85, 3.4, pole], [8.85, 2.9, side * (9.4 + width)], {
      count: side < 0 ? 12 : 7,
      size: 0.36,
      sag: 0.5,
      colors: [RED, WHITE, BLUE, GOLD],
    });
    const flags = new THREE.Mesh(
      strand.flags,
      wind(
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          side: THREE.DoubleSide,
        }),
        w.wind,
      ),
    );
    ctx.live.add(flags);
    ctx.live.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(strand.line),
        new THREE.LineBasicMaterial({ color: WHITE }),
      ),
    );
    w.cyl(0.045, 0.055, 3, WHITE, 8.85, 1.5, side * (9.4 + width), scenery, 8);
  }
  // The fuse box sits on a freestanding cabinet at the seaward end of the pier.
  const box = ctx.venue.fixtures.fuseBox;
  w.box(0.42, 2.4, 1.4, INK, box.x + 0.38, 1.2, box.z, 0, scenery);
  w.box(0.77, 0.13, 1.55, WHITE, box.x + 0.23, 2.42, box.z, 0, scenery);
  // The boardwalk continues inland past the entry gate.
  for (let j = 0; j < 30; j++)
    w.box(3.4, 0.22, 0.39, j % 2 ? 0xcd9466 : 0xe7ad76, 0, -0.12, -17.2 - j * 0.4, 0, scenery);
}

function parasol(w, parent, x, z, color, height) {
  const g = w.group(x, 0, z, parent);
  w.cyl(0.045, 0.055, height, WHITE, 0, height / 2, 0, g, 8);
  for (let j = 0; j < 12; j++) {
    const segment = new THREE.ConeGeometry(1.65, 0.68, 2, 1, false, (j * TAU) / 12, TAU / 12);
    w.mesh(segment, j % 2 ? color : WHITE, 0, height, 0, g);
  }
  w.ball(0.105, GOLD, 0, height + 0.36, 0, g);
}

function island(ctx, scenery, x, z, radius, height) {
  const { w, rand } = ctx;
  const g = w.group(x, -0.45, z, scenery);
  w.cyl(radius * 0.88, radius * 1.2, 1.2, 0xf7d39a, 0, 0, 0, g, 16);
  for (let i = 0; i < 11; i++) {
    const a = (TAU * i) / 11,
      r = (0.46 + 0.44 * rand()) * radius;
    const size = (0.14 + 0.16 * rand()) * radius;
    const rock = w.mesh(
      new THREE.DodecahedronGeometry(size),
      i % 2 ? 0x647584 : 0x556778,
      Math.sin(a) * r,
      0,
      Math.cos(a) * r,
      g,
    );
    rock.scale.y = 0.6 + 0.7 * rand();
    rock.rotation.y = a;
  }
  if (height) {
    for (let i = -1; i <= 1; i++) {
      const h = height * (i === 0 ? 1 : 0.6);
      const hill = w.mesh(
        new THREE.DodecahedronGeometry(1),
        i ? 0x498679 : 0x347570,
        0,
        0,
        i * radius * 0.46,
        g,
      );
      hill.scale.set(radius * 0.54, h, radius * 0.44);
      hill.rotation.y = i * 0.3;
    }
  }
  for (let i = 0; i < 3; i++)
    swayPalm(ctx, x - radius * 0.55, z + radius * (i - 1) * 0.38, 2.6 + rand() * 2.2, 23 + i + x, -0.53);
}

function lighthouse(w, scenery, x, z) {
  const g = w.group(x, 0, z, scenery);
  for (let j = 0; j < 5; j++) {
    w.cyl(1.15 - j * 0.1, 1.25 - j * 0.1, 1.2, j % 2 ? RED : WHITE, 0, 1.2 * j + 0.6, 0, g, 16);
    if (j % 2 === 0) w.box(0.14, 0.52, 0.34, INK, -1.19 + j * 0.1, 1.2 * j + 0.6, 0, 0, g);
  }
  w.cyl(1.2, 1.1, 0.23, INK, 0, 6, 0, g, 16);
  w.cyl(0.63, 0.63, 1.2, 0xffda6d, 0, 6.7, 0, g);
  w.cyl(0.05, 1.06, 0.78, RED, 0, 7.68, 0, g);
  for (let j = 0; j < 8; j++)
    w.cyl(0.048, 0.048, 1.24, INK, 0.65 * Math.sin((j * TAU) / 8), 6.7, 0.65 * Math.cos((j * TAU) / 8), g, 6);
  w.ball(0.16, GOLD, 0, 8.1, 0, g);
}

function sailboat(ctx, x, z, color, material) {
  const { w, live } = ctx;
  const hull = w.group(x, 0, z, live);
  w.cyl(1, 0.7, 0.64, WHITE, 0, 0.04, 0, hull, 10).scale.z = 2.6;
  w.cyl(1.02, 1, 0.18, color, 0, 0.38, 0, hull, 10).scale.z = 2.6;
  w.rod([0, 0, 0], [0, 5.6, 0], 0.055, INK, hull);
  for (const side of [-1, 1]) {
    const sail = new THREE.Shape();
    sail.moveTo(0.12, 0.8);
    sail.lineTo(2.15, 0.62);
    sail.lineTo(0.12, side < 0 ? 5.5 : 4.4);
    sail.closePath();
    const mesh = w.mesh(
      new THREE.ExtrudeGeometry(sail, { depth: 0.035, bevelEnabled: false }),
      side < 0 ? color : WHITE,
      0,
      0,
      0,
      hull,
    );
    mesh.rotation.y = (-side * Math.PI) / 2;
  }
  bake(hull, material).castShadow = false;
  w.updaters.push((time) => {
    hull.position.y = -0.15 + 0.14 * Math.sin(2.4 * time + x);
    hull.position.z = z + 5 * Math.sin(time * 0.055 + x);
    hull.rotation.set(0.045 * Math.sin(time * 1.5 + z), 0.4, 0.1 * Math.sin(time + x));
  });
}

function coast(ctx, scenery, material) {
  const { w, rand } = ctx;
  island(ctx, scenery, 21, -18, 4.9, 0);
  lighthouse(w, scenery, 21, -18);
  island(ctx, scenery, 30, 23, 8.6, 8.8);
  island(ctx, scenery, 54, -5, 10.5, 6.4);
  sailboat(ctx, 16, 9, RED, material);
  sailboat(ctx, 26, -8, GOLD, material);
  // Little striped sun shelters beyond the patrol and rocks at the feet of the piers.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const z = side * (18 + 3.7 * i);
      parasol(w, scenery, -11.2 - rand() * 2, z, [RED, BLUE, GOLD][i % 3], 2.6);
      swayPalm(ctx, -16 - rand() * 3, z + 0.6, 4.3 + rand() * 2, z);
    }
    for (let i = 0; i < 20; i++) {
      const r = 0.34 + rand() * 0.95;
      const rock = w.mesh(
        new THREE.DodecahedronGeometry(r),
        i % 2 ? 0x677e85 : 0x556c76,
        -7 + rand() * 6,
        -0.31,
        side * ((side < 0 ? 18.8 : 15.2) + rand() * 2),
        scenery,
      );
      rock.rotation.set(rand(), rand(), rand());
    }
  }
  // A row of broad candy-striped beach huts behind the sand.
  for (let i = 0; i < 9; i++) {
    const g = w.group(-20, 0, -14 + i * 3.6, scenery);
    const color = [RED, BLUE, GOLD, 0x54aea1][i % 4];
    w.box(2.8, 2.6, 3.1, color, 0, 1.3, 0, 0, g);
    for (let k = -3; k <= 3; k++) w.box(0.06, 2.58, 0.19, WHITE, 1.41, 1.3, k * 0.43, 0, g);
    w.box(0.08, 2.1, 1.03, INK, 1.47, 1.05, 0, 0, g);
    for (const s of [-1, 1]) w.box(3.4, 0.14, 2, WHITE, 0, 2.93, s * 0.88, 0, g).rotation.x = s * 0.42;
  }
}

function buoys(ctx, material) {
  const { w, live } = ctx;
  const rope = w.group(7.1, WAVE.water, 0, live);
  w.rod([0, 0, -9.4], [0, 0, 9.4], 0.035, WHITE, rope);
  for (let j = -9; j <= 9; j++) {
    const float = w.cyl(0.14, 0.16, 0.45, j % 2 ? RED : WHITE, 0, 0, j, rope, 8);
    float.rotation.x = Math.PI / 2;
  }
  bake(rope, material).castShadow = false;
  w.updaters.push((time, dt, world, sim) => {
    rope.position.y = WAVE.water + 0.035 + surfaceAt(sim.waves?.list || [], 7.1);
    rope.rotation.x = Math.sin(time * 1.8) * 0.005;
  });
}

function alarm(ctx, scenery, material) {
  const { w, venue, live } = ctx,
    p = venue.fixtures.bell;
  // A rescue flag above the tower reads from the overview as well as the sand.
  const tower = venue.furniture.find((f) => f.kind === "lifeguard-tower");
  const flag = w.group(tower.x, 0, tower.z + 0.72, scenery);
  w.cyl(0.043, 0.055, 4.9, WHITE, 0, 2.45, 0, flag, 8);
  w.box(0.05, 0.96, 1.36, RED, 0, 4.39, 0.68, 0, flag);
  w.box(0.07, 0.18, 0.68, WHITE, 0, 4.39, 0.68, 0, flag);
  w.box(0.07, 0.68, 0.18, WHITE, 0, 4.39, 0.68, 0, flag);
  const post = w.group(p.x, 0, p.z, scenery);
  w.cyl(0.085, 0.11, 2.2, RED, -0.24, 1.1, 0, post);
  w.box(0.72, 0.12, 0.15, RED, 0.01, 2.15, 0, 0, post);
  const bell = w.group(p.x + 0.15, 2.1, p.z, live);
  w.cyl(0.16, 0.34, 0.58, GOLD, 0, -0.36, 0, bell);
  w.cyl(0.38, 0.42, 0.12, GOLD, 0, -0.66, 0, bell);
  w.ball(0.105, INK, 0, -0.76, 0, bell);
  bake(bell, material);
  stationHit(w, { kind: "fixture", item: "bell" }, p, 1.1, 2.3);
  const beacon = w.ring(1.13, 0xffcc16);
  beacon.position.set(p.x, 0.06, p.z);
  live.add(beacon);
  w.updaters.push((time, dt, world, sim) => {
    const shark = sim.shark;
    beacon.visible = !!shark && !shark.retreat;
    if (beacon.visible) beacon.scale.setScalar(1 + 0.13 * Math.sin(time * 8));
    bell.rotation.x = shark?.warned ? Math.sin(time * 14) * shark.retreat * 0.21 : 0;
  });
}

// One reusable batch instead of a separate sphere per drop. Successive breakers are
// spaced farther apart than a spray's flight. Only update the buffer while it's airborne.
function breakerSpray({ w, live, rand }) {
  const drops = Array.from({ length: 104 }, () => ({
    x: -rand() * 0.28,
    z: (rand() - 0.5) * 0.48,
    speed: 0.45 + rand() * 1.4,
    lift: 0.9 + rand() * 2.1,
    radius: 0.022 + rand() * 0.038,
  }));
  const spray = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial({ color: 0xf0ffff }),
    drops.length,
  );
  spray.name = "Breaker spray";
  spray.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  spray.frustumCulled = false;
  spray.visible = false;
  live.add(spray);
  const matrix = new THREE.Matrix4();
  let age = 0;
  function advance(dt) {
    age += dt;
    if (age >= 0.75) {
      spray.visible = false;
      return;
    }
    for (let i = 0; i < spray.count; i++) {
      const d = drops[i],
        r = d.radius * (1 - age / 0.75);
      matrix
        .makeScale(r, r, r)
        .setPosition(
          d.x - age * d.speed,
          age * (d.lift - 4.9 * age),
          (i / (spray.count - 1) - 0.5) * 17.2 + d.z,
        );
      spray.setMatrixAt(i, matrix);
    }
    spray.instanceMatrix.needsUpdate = true;
  }
  w.updaters.push((time, dt) => {
    if (spray.visible) advance(dt);
  });
  return (e) => {
    if (w.noParticles) return;
    spray.position.set(e.x - 0.15, WAVE.water + e.a * WAVE.show, 0);
    spray.count = e.kind === "monster" ? drops.length : e.kind === "big" ? 54 : 24;
    spray.visible = true;
    age = 0;
    advance(0);
  };
}

export function buildBeach(w, venue) {
  const ctx = waveContext(w, venue);
  const scenery = w.group();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84 });
  shoreline(ctx);
  piers(ctx, scenery);
  coast(ctx, scenery, material);
  buoys(ctx, material);
  alarm(ctx, scenery, material);
  bake(scenery, material);
  surfFacilities(ctx);
  finishPalms(ctx);
  pickVolume(ctx);
  waveLife(w, breakerSpray(ctx));
  buildShark(ctx, material);
  // A low arrival over the surf, lifting to show the patrol and its two piers.
  w.cineSpots.venue = {
    cam: {
      from: { x: -6.6, y: 0.85, z: 6.4 },
      to: { x: -7.2, y: 4.1, z: -5.4 },
      lookFrom: { x: 8, y: 1.1, z: -5.5 },
      lookTo: { x: 6, y: 0.3, z: 1.5 },
      sweep: true,
    },
  };
}
