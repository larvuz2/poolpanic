// Senior Aqua Fit dressed for real (1 November 2026, the creator: "The exact same approach to how the artist builds the scene:
// the props, the small clusters, the detail, edge of play, walkways, everything, and even better. More attention to the detail"):
// the Palm House Baths, est. 1926, a Victorian palm house of white cast iron and glass round a four-lane pool for a gentle crowd.
//
// The conservatory: a travertine deck, a frieze of emerald and gold round an art-deco fan mosaic pool with a mosaic swan on its
// floor, marble coping, steps and brass ladders, brass depth plates; the glazing on the far side and the far end (a dwarf wall of
// cream brick, white iron columns with brass necks, fanlights over every bay and iron lace in their spandrels, a gutter); the
// stucco back wall with fluted pilasters, a cornice and an emerald-tiled dado under a brass rail, the glass doors under a pediment
// and the club's sign, a runner with brass stair rods from the doors between the lounge's two rugs and a SALVETE doormat; the low
// brick wall on the near side. The roof, the lantern on its ridge, the cresting and the pendant lamps are the Coach Cam's.
//
// Its edge of play, every piece against the walls and the glass or in the furniture's own boxes, never where the guests walk or
// wait: the back wall hung like a Victorian salon, bay by bay between the pilasters (TODAY'S MOVES on a chalkboard; the slippers'
// corner, a rack of slippers and the flippers that should be on the other rack, a coat stand with a sun hat; the station clock, always
// time for aqua fit; the lost property cabinet, a single flipper, dentures in a glass, a toupee; the founder, Mrs. Edith Plumm, in a
// gilt frame with her plate, a picture light and her flowered cap under a glass dome; the HONEST penny scale; the umbrella stand;
// the conservatory rules under six photographs of the club; ZIMMER PARKING, four walking frames with tennis-ball feet, a basket, a
// bicycle horn, a garland and a learner's L; the bingo console under AQUA BINGO and a shield of crossed flippers; TODAY'S
// PROGRAMME; a brass sconce on every pilaster); the stations (an apothecary's cabinet for the water care, a marble washstand for
// the eyes, a mahogany fin rack, enamel boards); the spa's marble tub with towels and a rubber duck, a bucket of ducks, its board;
// the tea trolley with a knitted cosy and scones; the gramophone and its records; the reading corner's wing chairs, the knitting
// (a swimming costume, half done) and the large-print books; the steamer loungers with tartan blankets, an eye mask and a
// crossword; the canary in its cage, QUIET PLEASE and the CAP OF THE WEEK (Doris, again) on easels by the glass, fern stands, a
// hamper of towels, watering cans; geraniums and orchids on the sills, hanging baskets on every column, troughs along the near
// wall; a fan palm in a blue-and-white jardiniere, a fern and an aspidistra on pedestals. Outside, a Victorian pleasure garden in
// the late sun: a gravel walk with lamp posts and benches, standard roses with a topiary duck and her ducklings and a topiary
// swan, a yew hedge with the fountain seen through its gap, a topiary teapot pouring into its cup, a sundial, the bandstand,
// Irish yews and limes, and a painted English landscape beyond.
//
// Every asset is made by tools/venues/senior/ with the shared venue kit (tools/venues/common/), every place taken from the game's
// own plan (tools/venues/senior/plan.mjs); scene/dressed.mjs puts the model in. What moves stays the game's (scene/senior.mjs),
// placed at the model's anchors (`Anchor_<Name>`): the spa's water, bubbles and steam, the gramophone's notes, the tin of treats
// on the trolley; the late sun's shafts and motes and the window pattern the roof's ribs cast (unseen casters); the doors' leaves
// are the model's (`Door_A`/`Door_B`), swung by the game. It loads behind the menu after the Wave Pool (`loadSeniorClub`,
// app.mjs); until it has, and with ?nomodels, Senior Aqua Fit is the classic conservatory.
import {
  station,
  rescueStations,
  sanitationCorner,
  fishNetHook,
  flashlightHolder,
  fuseBox,
} from "./props.mjs";
import { THREE } from "./kit.mjs";
import { buildPool } from "./pool.mjs";
import {
  dressedVenue,
  dressModel,
  ringsFromModel,
  dressedFinStation,
  movePieces,
  cutBaked,
} from "./dressed.mjs";
import {
  seniorContext,
  glowDimmer,
  spa,
  teaTrolley,
  gramophone,
  readingLamp,
  roofShadows,
  sunlight,
} from "./senior.mjs";
import { plantSenior } from "./senior-planting.mjs";

// Its light (over LIGHTING.senior, scene.mjs `withDome`): the game's golden late afternoon through the glass; the sconces, the
// picture light, the reading lamp and the garden's lanterns lit softly, warm; a few slow clouds over the sun.
export const SENIOR_LOOKS = {
  senior: {
    lamps: 0.45,
    lampColor: 0xffc27a,
    clouds: 0.16,
    horizon: 0xfff2dc,
  },
};

// The model (dist/assets/senior-club/) and its horizon: a painted English pleasure garden and the country past it (rose arches,
// lavender and foxgloves, urns on a balustrade, a lily pond and a gazebo, a walled kitchen garden, oaks and a copper beech, sheep
// on rolling hills, a village with a spire; tools/venues/senior/README.md) all round, 60 m out.
const SENIOR_CLUB = dressedVenue({
  dir: "senior-club",
  file: "senior",
  label: "Senior Aqua Fit",
  horizon: { radius: 60, copies: 4, aspect: 772 / 4096, base: -2.4 },
});
export const seniorClubReady = SENIOR_CLUB.ready;
export const seniorClubModel = SENIOR_CLUB.model;
export const primeSeniorClub = SENIOR_CLUB.prime;
export const seniorClubPictures = SENIOR_CLUB.pictures;
// Fetch the model and its pictures once (a few MB); resolves to null when they cannot be had (the classic conservatory stays).
export const loadSeniorClub = (base) => SENIOR_CLUB.load(base);

// Senior Aqua Fit, the model and what the game moves round it. `w` is the PoolWorld being built.
export function buildSeniorClub(w, venue) {
  const ctx = seniorContext(w, venue),
    O = seniorClubModel(),
    info = O.info,
    A = info.anchors || {},
    look = w.look;
  // the water (the game's); the basin, its mosaic, coping, steps and ladders are the model's, and the pool has no ropes
  buildPool(w, venue, look.water, {
    basin: false,
    blocks: false,
    ladderAt: [],
    posts: false,
    line: null,
    ropes: null,
    pennants: null,
  });
  // (the garden lies 1.95 m down, below the water's level: the pool's caustics stay inside the conservatory)
  const R = venue.room;
  const root = dressModel(w, O, {
    look,
    name: "seniorclub",
    deckSet: "travertine",
    caustics: [R.minX, R.maxX, R.minZ, R.maxZ],
  });
  // (a dark square stood in front of DORIS on the CAP OF THE WEEK's easel: back into the board)
  movePieces(
    root,
    { x: 6.6, z: 12.9, hx: 0.08, hz: 0.015 },
    { minY: 0.9, under: 1.05, classes: ["satin"] },
    (p) => {
      p.z += 0.07;
    },
  );
  // (her card leaned back into its board: just in front of it)
  movePieces(
    root,
    { x: 6.6, z: 12.92, hx: 0.05, hz: 0.05 },
    { minY: 0.9, under: 1.05, classes: ["signs"] },
    (p) => {
      p.z -= 0.035;
    },
  );
  // (and the easel's two front legs crossed her name: behind the board they hold)
  movePieces(
    root,
    { x: 6.6, z: 12.86, hx: 0.2, hz: 0.04 },
    { minY: -0.05, under: 0.1, classes: ["metal"] },
    (p) => {
      p.z += 0.12;
    },
  );
  if (venue.leak) clearTheDoor(root);
  const at = (f, name) => (A[name]?.[0] ? { ...f, x: A[name][0][0], z: A[name][0][2] } : f);
  for (const f of venue.furniture) {
    if (f.kind === "spa") spa(ctx, at(f, "Spa"), { body: false });
    if (f.kind === "trolley") teaTrolley(ctx, f, { body: false });
    if (f.kind === "gramophone") gramophone(ctx, at(f, "Notes"), { body: false });
  }
  readingLamp(ctx, { body: false });
  liveParts(w, venue, root, info);
  plantSenior(w, root, venue);
  roofShadows(ctx);
  sunlight(ctx);
  glowDimmer(ctx);
  w.hall = coachView(root, nearGlazing(root, venue.room));
}

// The near side, the player's camera's, is only the model's low brick wall: from inside the conservatory the roof's ribs ended in
// the air (26 December 2026). The far side's iron frame, columns, lace and glass, mirrored onto it (from the sill's height up,
// the ironwork of one piece with the model's classes), seen only where the rest of the roof is: the Coach Cam and the low shots.
const GLAZING = ["satin", "satin_n", "metal", "cut", "glass"];
export function nearGlazing(root, room) {
  const meshes = [],
    from = [],
    v = new THREE.Vector3(),
    n = new THREE.Vector3(),
    turn = new THREE.Matrix3();
  root.updateMatrixWorld(true);
  root.traverse((o) => o.isMesh && /^S_/.test(o.name) && from.push(o));
  for (const o of from) {
    const cls = o.name.slice(2),
      g = o.geometry;
    if (!GLAZING.includes(cls) || !g.index) continue;
    const { position, normal, uv, color } = g.attributes,
      index = g.index.array,
      out = { position: [], normal: [], uv: [], color: [] };
    turn.getNormalMatrix(o.matrixWorld);
    for (let t = 0; t + 2 < index.length; t += 3) {
      const corners = [index[t], index[t + 2], index[t + 1]].map((i) => [
        i,
        v.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld).clone(),
      ]);
      // (the far wall's own thickness, above its sill; not its column at the near end's corner, which stands there already)
      if (!corners.every(([, p]) => Math.abs(p.x - room.maxX) < 0.32)) continue;
      // (columns and mullions start in the dwarf wall; its brass cap and what stands against it stay out)
      if (corners.every(([, p]) => p.y < 0.9)) continue;
      if (corners.every(([, p]) => Math.abs(p.z - room.maxZ) < 0.25)) continue;
      for (const [i, p] of corners) {
        out.position.push(room.minX + room.maxX - p.x, p.y, p.z);
        n.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize();
        out.normal.push(-n.x, n.y, n.z);
        if (uv) out.uv.push(uv.getX(i), uv.getY(i));
        if (color) for (let c = 0; c < color.itemSize; c++) out.color.push(color.getComponent(i, c));
      }
    }
    if (!out.position.length) continue;
    const made = new THREE.BufferGeometry();
    made.setAttribute("position", new THREE.Float32BufferAttribute(out.position, 3));
    made.setAttribute("normal", new THREE.Float32BufferAttribute(out.normal, 3));
    if (uv) made.setAttribute("uv", new THREE.Float32BufferAttribute(out.uv, 2));
    if (color) made.setAttribute("color", new THREE.Float32BufferAttribute(out.color, color.itemSize));
    const mesh = new THREE.Mesh(made, o.material);
    mesh.name = "C_near_" + cls;
    mesh.receiveShadow = o.receiveShadow;
    root.add(mesh);
    meshes.push(mesh);
  }
  return meshes;
}

// The PLANT ROOM door stands in the back wall at x 7.2 (2 January 2027), so what hung and stood there moves to the left of its
// bay, whole: the six photographs and the rules under them, and ZIMMER PARKING, which keeps three frames of four (the basket,
// the one with the horn, the learner's) with its yellow lines and its painted name.
function clearTheDoor(root) {
  const classes = ["metal", "tile_teak", "signs", "satin", "matte", "gloss", "cut"];
  const slide = (x, z, hx, hz, minY, under, by) =>
    movePieces(root, { x, z, hx, hz }, { minY, under, classes }, (p) => {
      p.x -= by;
    });
  slide(5.8, -15.92, 1.45, 0.12, 1.0, 4.2, 0.95);
  // (the frame with the garland goes, and the line at the far end of its bay)
  for (const area of [
    { x: 6.3, z: -15.67, hx: 0.3, hz: 0.26 },
    { x: 7.73, z: -15.63, hx: 0.08, hz: 0.4 },
  ])
    cutBaked(root, area, { whole: 0.2, minY: -0.05, maxY: 1.0, fresh: true, classes });
  slide(4.35, -15.67, 0.3, 0.26, -0.05, 1.0, 0.4);
  slide(5.3, -15.67, 0.3, 0.26, -0.05, 1.0, 0.45);
  slide(7.25, -15.67, 0.3, 0.26, -0.05, 1.0, 1.5);
  for (const [x, by] of [
    [3.87, 0.4],
    [4.83, 0.43],
    [5.8, 0.5],
    [6.77, 0.52],
  ])
    slide(x, -15.63, 0.08, 0.4, -0.05, 0.02, by);
  slide(5.8, -14.75, 0.3, 0.4, -0.05, 0.05, 0.95);
}

// What the game moves or asks for: the stations' hit boxes and labels, the fin station (the shared one; the model's own rack cut out), the rings on their boards, the
// skimmer on its hooks, the net, the torch on its pedestal, the fuse box and its lever, the doors' leaves, the glass a storm darkens.
function liveParts(w, venue, root, info) {
  const S = venue.stations,
    F = venue.fixtures;
  // (the fin station: the model's own rack taken out, the shared one at the plan's place, 18 November 2026)
  dressedFinStation(w, root, venue);
  station(w, "chlorine", S.chlorine, 0, "", -Math.PI / 2, { body: false });
  station(w, "relief", S.relief, 0, "", -Math.PI / 2, { body: false });
  sanitationCorner(w, venue, { board: false, bin: false });
  rescueStations(w, venue, { mounts: false });
  w.ringAt = ringsFromModel(venue, info);
  fishNetHook(w, F.fishNet, { board: false });
  const torch = info.anchors?.Flashlight?.[0];
  flashlightHolder(w, F.flashlight, { post: false, at: torch && { x: torch[0], y: torch[1], z: torch[2] } });
  fuseBox(w, F.fuseBox);
  for (const [name, side] of [
    ["Door_A", -1],
    ["Door_B", 1],
  ]) {
    const hinge = root.getObjectByName(name);
    if (hinge) w.lockerDoors.push({ side, hinge });
  }
  const glass = [];
  root.traverse((o) => {
    if (o.isMesh && (/^[SC]_glass/.test(o.name) || /^[SC]_glass/.test(o.parent?.name || ""))) glass.push(o);
  });
  w.windowGlass = glass; // (darkened in a storm: incident-view.mjs)
}

// The Coach Cam sees the conservatory from inside: the glass roof, its rafters and purlins, the lantern on the ridge, the cresting,
// the gables and the pendant lamps (the model's C_ meshes: tools/venues/senior/kit.py COACH_PARTS). None of it casts a shadow: the
// window pattern on the deck is the unseen casters' (roofShadows).
function coachView(root, near) {
  const coach = [...near];
  for (const m of near) m.castShadow = false;
  root.traverse((o) => {
    if (near.includes(o)) return;
    // (the packed model keeps the class's name on the node over each mesh)
    if (o.isMesh && (/^C_/.test(o.name) || /^C_/.test(o.parent?.name || ""))) {
      o.castShadow = false;
      coach.push(o);
    }
  });
  const hall = {
    coach: false,
    setCoach(on) {
      this.coach = on;
      for (const m of coach) m.visible = on;
    },
    update() {},
  };
  hall.setCoach(false);
  return hall;
}
