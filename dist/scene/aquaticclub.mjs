// The Aquatic Centre dressed for real (31 October 2026, the creator: "Now same treatment for the next venue!!! Remember AAA indie
// quality stuff and details … the textures, the details, the props, the decoration in the corners, on the walls, benches, and towels,
// the uniqueness of the level … this game is goofy and a little bit weird"): a municipal competition hall on club championship day.
// White anti-slip tiles with a blue row every metre and a navy fascia, the pool in blue glass mosaic with its touch pads, blocks and
// backstroke flags; the timing wall in acoustic panels (the changing rooms' doors in it, lit CHANGING boxes over them, the board's
// frame, the pace clocks' housings, QUIET PLEASE · SERIOUS SWIMMING IN PROGRESS); blue-grey sports flooring, tall windows full of
// daylight, the three clubs' banners (the Otters, the Seals, the Soggy Biscuits); concrete grandstands with moulded seats where the
// crowd sits, the press box. And the meet's furniture with the game's sense of humour: the podium, the officials' table with its
// 6.0 / 5.9 / 3.2 scorecards, the team bench (towels, kit bags, swim caps, a rubber chicken nobody claims), Splashy the giant rubber
// duck in his cap and goggles, the Hall of Fame (ish) with a golden flipper and a fish-skeleton cup, the pool records board (Carl's
// slowest lap), DAYS WITHOUT A CANNONBALL: 0, the ISO-SPLASH machine, the lane-rope reel, the leaning tower of kickboards, the POOL
// PANIC TV camera, cardboard Marco. For the Coach Cam: the arched roof, its trusses and lamps, skylights, hanging banners, the near
// stand.
//
// Every asset is made by tools/venues/aquatic/ with the shared venue kit (tools/venues/common/); scene/dressed.mjs puts the model in.
// What moves stays the game's (scene/aquatic.mjs): the timing board whose lane times run with the shift, the pace clocks' hands, the
// club flags, the crowd and its cheering, the ribbons scrolling along the stands. It loads behind the menu after the Aqua Disco
// (`loadAquaticClub`, app.mjs); until it has, and with ?nomodels, the Aquatic Centre is the classic one (scene/aquatic.mjs).
import { THREE } from "./kit.mjs";
import { buildPool } from "./pool.mjs";
import {
  station,
  rescueStations,
  sanitationCorner,
  fishNetHook,
  flashlightHolder,
  fuseBox,
  medkitCabinet,
} from "./props.mjs";
import { kioskTreats } from "./resort.mjs";
import { dressedVenue, dressModel, ringsFromModel, dressedFinStation, movePieces } from "./dressed.mjs";
import { timingWall, stands, crowdLife } from "./aquatic.mjs";
import { rngOf } from "./geom.mjs";
import { seatOfficials } from "./officials.mjs";

const DESK = 0.76; // the officials' table's top (tools/venues/aquatic/kit.py OFFICIALS_DESK): they sit at it
const NAVY = 0x10284a;
const BLUE = 0x1f5fd1;
const RED = 0xe03a3a;

// Its light (over LIGHTING.aquatic, scene.mjs `withDome`): the game's cool daylight; the model's lamps lit all the time (the windows'
// daylight, the spots over the board, the CHANGING boxes), their light cool white.
export const AQUATIC_LOOKS = {
  aquatic: {
    lamps: 1,
    clouds: 0,
    lampColor: 0xe8f4ff,
  },
};

const AQUATIC = dressedVenue({ dir: "aquatic", file: "aquatic", label: "The Aquatic Centre" });
export const aquaticClubReady = AQUATIC.ready;
export const aquaticClubModel = AQUATIC.model;
export const primeAquaticClub = AQUATIC.prime;
export const aquaticClubPictures = AQUATIC.pictures;
// Fetch the model and its pictures once (a few MB); resolves to null when they cannot be had (the classic hall stays).
export const loadAquaticClub = (base) => AQUATIC.load(base);

// The Aquatic Centre, the model and what the game moves round it. `w` is the PoolWorld being built.
export function buildAquaticClub(w, venue) {
  const A = aquaticClubModel(),
    info = A.info,
    look = w.look;
  // the water, the lane ropes and the pennants (the game's); the basin, the blocks and the backstroke posts are the model's
  buildPool(w, venue, look.water, {
    basin: false,
    blocks: false,
    ladderAt: [],
    posts: false,
    line: 0x0c2240,
    ropes: [0xffffff, BLUE, RED],
    pennants: [RED, 0xffffff, BLUE],
  });
  // (the caustics stay in the pool's box: the hall's floor and the stands lie below the water's level too)
  const P = venue.pool,
    box = [-P.halfX - 0.05, P.halfX + 0.05, -P.halfZ - 0.05, P.halfZ + 0.05];
  const root = dressModel(w, A, { look, name: "aquaticclub", deckSet: "deck", caustics: box });
  // (the three plates under the trophies lay behind the shelf's lip and a rail: brought in front of both)
  movePieces(
    root,
    { x: -14.6, z: -15.645, hx: 1, hz: 0.02 },
    { minY: 0.04, under: 0.1, classes: ["signs"] },
    (p) => {
      p.z += 0.03;
    },
  );
  liveParts(w, venue, root, info);
  // the near stand (the Coach Cam's) and its crowd live in a group of their own, shown with the ceiling
  const near = new THREE.Group();
  near.name = "aquatic-near";
  w.scene.add(near);
  w.liveProps.push(near);
  const hall = { coach: false, live: near, ctx: { g: near } };
  const ctx = { w, venue, hall, rand: rngOf(53), crowds: [], ribbons: [] };
  timingWall(ctx, { wall: false });
  stands(ctx, { tiers: false, models: true });
  crowdLife(ctx);
  // the Chief Judge and the Starter at the officials' table, glaring (scene/officials.mjs), once they are in
  seatOfficials(w);
  w.hall = coachView(root, hall);
}

// What the game moves or asks for: the stations' hit boxes and labels, the rings, the fins, the doors, the treats on the officials'
// table, the first-aid cabinet.
function liveParts(w, venue, root, info) {
  const S = venue.stations,
    F = venue.fixtures;
  // (the fin station: the model's own rack taken out, the shared one at the plan's place, 18 November 2026)
  nameBand(w, root);
  dressedFinStation(w, root, venue);
  station(w, "chlorine", S.chlorine, 0, "", -Math.PI / 2, { body: false });
  station(w, "relief", S.relief, 0, "", -Math.PI / 2, { body: false });
  rescueStations(w, venue, { mounts: false });
  w.ringAt = ringsFromModel(venue, info);
  sanitationCorner(w, venue, { board: false, bin: false });
  fishNetHook(w, F.fishNet, { board: false });
  const torch = info.anchors?.Flashlight?.[0];
  flashlightHolder(w, F.flashlight, { post: false, at: torch && { x: torch[0], y: torch[1], z: torch[2] } });
  fuseBox(w, F.fuseBox);
  medkitCabinet(w, F.medkit, { cabinet: false });
  kioskTreats(w, F.treats, { top: DESK });
  for (const [name, side] of [
    ["Door_A", -1],
    ["Door_B", 1],
  ]) {
    const hinge = root.getObjectByName(name);
    if (hinge) w.lockerDoors.push({ side, hinge });
  }
}

// The centre's name across the far end's top was navy, a hand's width behind the navy window frames: nobody could read it
// (26 December 2026). It is a lit sign now: a navy board out past the frames with a red line under it, the model's own letters
// taken off the wall and set on it in white. One piece, its colours unlit (a lamp's own), dimming with the hall's power.
// (the window heads reach 24.14 and up to 11.6 m: the board and its letters stand out past them, the letters clear above)
const NAME = {
  x: 0.4,
  y: 12.32,
  z: 24.5,
  wide: 10.4,
  high: 1.55,
  larger: 1.2,
  lift: 0.42,
  out: 0.35,
  deep: 0.43,
};
const LETTERS = { x0: -3.4, x1: 4.2, y0: 11.4, y1: 12.45, z0: 24.36, z1: 24.51 };
// (the letters' triangles, out of the model once a shape, which a hall played again shares)
function takeLetters(root) {
  const found = [],
    v = new THREE.Vector3(),
    n = new THREE.Vector3();
  root.traverse((o) => {
    const g = o.isMesh && o.geometry;
    if (!g?.index || o.name !== "S_satin") return;
    if (!g.userData.letters) {
      const out = (g.userData.letters = []),
        index = g.index.array,
        { position, normal, color } = g.attributes,
        inside = (i) => {
          v.fromBufferAttribute(position, i);
          const L = LETTERS;
          // (only the navy ones: a ventilation grille hangs in the same place, and was taken and painted white)
          if (color.getZ(i) < color.getX(i) * 2) return false;
          return v.x > L.x0 && v.x < L.x1 && v.y > L.y0 && v.y < L.y1 && v.z > L.z0 && v.z < L.z1;
        };
      for (let t = 0; t + 2 < index.length; t += 3) {
        const corners = [index[t], index[t + 1], index[t + 2]];
        if (corners[0] === corners[1] || !corners.every(inside)) continue;
        for (const i of corners) {
          v.fromBufferAttribute(position, i);
          n.fromBufferAttribute(normal, i).normalize();
          out.push([v.x, v.y, v.z, n.z < -0.5]);
        }
        index[t + 1] = index[t + 2] = index[t];
        g.index.needsUpdate = true;
      }
    }
    found.push(...g.userData.letters);
  });
  return found;
}
export function nameBand(w, root) {
  const position = [],
    colour = [],
    index = [];
  for (const [y, high, deep, rgb] of [
    [NAME.y, NAME.high, NAME.deep, [0.012, 0.035, 0.095]],
    [NAME.y - NAME.high / 2 - 0.06, 0.12, NAME.deep + 0.02, [0.55, 0.03, 0.04]],
  ]) {
    const g = new THREE.BoxGeometry(NAME.wide, high, deep).translate(NAME.x, y, NAME.z - deep / 2),
      from = position.length / 3;
    position.push(...g.attributes.position.array);
    for (let i = 0; i < g.attributes.position.count; i++) colour.push(...rgb);
    index.push(...[...g.index.array].map((i) => i + from));
  }
  const letters = takeLetters(root);
  for (const [x, y, z, front] of letters) {
    index.push(position.length / 3);
    const middle = NAME.y - NAME.lift; // (where the model has them)
    position.push(NAME.x + (x - NAME.x) * NAME.larger, NAME.y + (y - middle) * NAME.larger, z - NAME.out);
    colour.push(...(front ? [0.85, 0.83, 0.76] : [0.2, 0.22, 0.28])); // (their faces white, their sides in shade)
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colour, 3));
  g.setIndex(index);
  const material = new THREE.MeshBasicMaterial({ vertexColors: true }),
    board = new THREE.Mesh(g, material);
  board.name = "name-board";
  root.add(board);
  w.dimmers.push((k, dark) =>
    material.color.setScalar(dark ? 0.12 : 0.3 + 0.7 * Math.max(0, Math.min(1, k))),
  );
  return letters.length / 3;
}

// The Coach Cam sees the hall from inside: the arched roof, its trusses, lamps, skylights and banners, the near stand (the model's C_
// meshes: tools/venues/aquatic/kit.py COACH_PARTS) and the near stand's crowd and ribbon. None of it casts a shadow (the game's
// light comes from above, through where the roof would be).
function coachView(root, hall) {
  const coach = [];
  root.traverse((o) => {
    // (the packed model keeps the class's name on the node over each mesh)
    if (o.isMesh && (/^C_/.test(o.name) || /^C_/.test(o.parent?.name || ""))) {
      o.castShadow = false;
      coach.push(o);
    }
  });
  coach.push(hall.live);
  const set = (on) => {
    hall.coach = on;
    for (const m of coach) m.visible = on;
  };
  set(false);
  return { setCoach: set, update() {} };
}
