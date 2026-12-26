// Sharkfin Beach. The view looks out to sea along +X, with the public boardwalk on the left and the rescue pier on the right.
// Art pass (26 December 2026): timber jetties (beach-jetty.mjs), raked sand and what the tide leaves (beach-shore.mjs), generated
// and carpentered things (beach-things.mjs), islands, boats, flags and painted clouds (beach-sea.mjs). Only the floats, boats,
// flags, bell, crabs and shark move.
import { THREE, COLORS } from "./kit.mjs";
import { WAVE } from "../waves.mjs";
import { waveContext, water, pickVolume, waveLife } from "./wave.mjs";
import { finishPalms } from "./lagoon.mjs";
import { plants } from "./plants.mjs";
import {
  station,
  rescueStations,
  sanitationCorner,
  fishNetHook,
  flashlightHolder,
  fuseBox,
} from "./props.mjs";
import { kioskTreats } from "./resort.mjs";
import { propTemplate } from "./prop-models.mjs";
import { buildShark } from "./shark.mjs";
import { Bins, grained, ropeTexture } from "./beach-kit.mjs";
import { buildJetties } from "./beach-jetty.mjs";
import { buildSand, buildTideLine, buildTowels } from "./beach-shore.mjs";
import {
  buildModels,
  buildCrabs,
  buildGate,
  buildRack,
  buildTubeHut,
  buildHuts,
  buildBell,
} from "./beach-things.mjs";
import { buildCoast, buildBoats, buildFloats, buildBunting, buildClouds } from "./beach-sea.mjs";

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

// What the patrol's guests and coach use, the same as in the other surf pool.
function facilities({ w, venue }) {
  station(w, "chlorine", venue.stations.chlorine, COLORS.yellow, "WATER CARE", -Math.PI / 2);
  station(w, "relief", venue.stations.relief, 0xddf3d7, "EYE CARE", Math.PI);
  sanitationCorner(w, venue);
  rescueStations(w, venue);
  fishNetHook(w, venue.fixtures.fishNet);
  flashlightHolder(w, venue.fixtures.flashlight);
  fuseBox(w, venue.fixtures.fuseBox);
  // (on the surf shack's own counter, where the shack is in)
  kioskTreats(w, venue.fixtures.treats, propTemplate("beach-shack") ? { top: 0.85, out: 0.06 } : {});
}

export function buildBeach(w, venue) {
  const ctx = waveContext(w, venue);
  const bins = new Bins();
  buildSand(ctx);
  water(ctx, seaGrid());
  buildTideLine(bins, ctx);
  buildTowels(bins);
  buildJetties(bins, ctx);
  buildGate(bins, ctx);
  buildRack(bins, ctx);
  buildTubeHut(bins, ctx);
  buildHuts(bins);
  buildBell(bins, ctx);
  buildModels(ctx);
  buildCrabs(ctx);
  buildCoast(bins, ctx);
  buildBoats(ctx);
  buildFloats(bins, ctx);
  buildBunting(ctx);
  buildClouds(ctx);
  gather(w, bins);
  facilities(ctx);
  finishPalms(ctx);
  plants.build(w);
  pickVolume(ctx);
  waveLife(w, breakerSpray(ctx));
  buildShark(ctx, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84 }));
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

// The gathered shapes, one mesh a material, their surfaces from the library.
function gather(w, bins) {
  const wood = grained(w, {
      set: "timber",
      mean: 0.2,
      keep: 0.06,
      contrast: 0.7,
      roughness: 0.78,
      normal: 0.7,
    }),
    paint = grained(w, { roughness: 0.62 }),
    cloth = grained(w, { set: "towelling", mean: 0.77, keep: 0.1, roughness: 0.95, side: THREE.DoubleSide }),
    cord = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, map: ropeTexture(w) });
  const root = w.scene;
  bins.mesh("wood", wood, root);
  bins.mesh("paint", paint, root);
  bins.mesh("cloth", cloth, root, { cast: false });
  bins.mesh("rope", cord, root);
}
