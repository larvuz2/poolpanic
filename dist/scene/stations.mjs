// The stations as models (the art pass, 25 December 2026): one handcrafted thing each, the same in every pool in its own paint
// (scene/things.mjs: one draw for all of them), in the place the plan says, inside the footprint the simulation blocks. The game's
// lettering stays its own: a crisp sign on the model's blank panel. In a dressed venue the model's own baked thing is taken out
// as ours goes in (the world's `clearBaked`, scene/dressed.mjs); the floor's painted contact shade stays. Things that have not
// arrived (or ?nomodels, and the checks) leave whatever stood there before: each of these returns false and changes nothing.
import { THREE } from "./kit.mjs";
import { whenThings, placeThing, placeSign, shapeOf } from "./things.mjs";
import { partOf } from "./parts.mjs";

// name; the sign [middle's height, width, height]; half the width and depth of what it replaces; its words
const THINGS = {
  chlorine: {
    name: "water-station",
    sign: [1.95, 0.86, 0.33],
    half: [1.1, 0.75],
    words: "WATER CARE",
    ink: "#2f5a63",
  },
  relief: {
    name: "eye-station",
    sign: [1.96, 0.7, 0.2],
    half: [1.0, 1.2],
    words: "EYE CARE",
    ink: "#2f6f6a",
  },
  "waste-bin": {
    name: "waste-bin",
    sign: [0.74, 0.46, 0.2],
    half: [0.7, 0.7],
    words: "WASTE",
    ink: "#1f4d55",
  },
  treats: { name: "treat-table", half: [0.62, 0.62] }, // (with the sign its old posts held up)
  medkit: { name: "medkit-cabinet", half: [0.84, 0.62] }, // (the dressed halls' own is deeper than ours)
};
// The boards on the walls: how far behind its place the panel's face stands.
const BOARDS = {
  ring: { name: "ring-board", sign: [2.69, 1.3, 0.38], face: -0.14, words: "LIFE RING", ink: "#245c63" },
  skimmer: {
    name: "skimmer-board",
    sign: [1.72, 1.2, 0.34],
    face: -0.05,
    words: "POOL SKIMMER",
    ink: "#24506e",
    half: 2.05,
  },
  net: { name: "net-board", sign: [3.06, 1.0, 0.34], face: -0.1, words: "FISH NET", ink: "#245c4a" },
};
// How far a venue's own wall comes in from the plan's place where its model's boards hung flat on it: Senior Aqua Fit's brick and
// its sill, the Jumping Pool's rose hedge (our boards stand on feet in front of it).
const PROUD = {
  senior: { ring: 0.22, net: 0.22, skimmer: 0.22, fuses: 0.1 },
  dive: { ring: 0.66, net: 0.64, skimmer: 0.42, fuses: 0.6 },
};
// Where a board clears by the piece and no wider than itself: the Kids Pool's rope fence, which goes on behind it.
const CLEARS = { kids: { ring: 0.68, net: 0.6, skimmer: 1.85 } };
// A board that clears nothing: the Wave Pool's ring on its lifeguard tower, whose own model has no board there (the cut took a
// bite out of the tower and left black shards).
const KEEPS = { wave: [[-10.75, 2]] };

// (how far forward the shape's surface lies at height y, looking at it from the front)
const depths = new Map();
function faceAt(name, y) {
  const key = name + y;
  if (!depths.has(key)) {
    const g = shapeOf(name),
      mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })),
      hit = new THREE.Raycaster(
        new THREE.Vector3(0, g.boundingBox.min.y + y, 5),
        new THREE.Vector3(0, 0, -1),
      ).intersectObject(mesh)[0];
    depths.set(key, hit ? hit.point.z : g.boundingBox.max.z);
  }
  return depths.get(key);
}

const signOn = (w, place, name, [y, width, height], words, ink, back = 0) =>
  placeSign(w, place, {
    y,
    z: back + faceAt(name, y) + 0.012,
    width: width * 0.92,
    height: height * 0.82,
    words,
    ink,
  });

// What of a baked model hangs wholly above this is not a station's (a wall's neon, a gallery's front): it stays when ours goes in.
const OVER = 3.2;

// The station `item` at `point`, turned by `angle` (its front is +z turned so). `title` replaces its words. `later`: nothing
// stands there but the dressed model's own, so ours may take its place when it arrives. True when ours stands there now.
export function stationModel(w, item, point, angle = 0, { title = "", later = false } = {}) {
  const thing = THINGS[item];
  if (!thing) return false;
  // (a station's doors look at the pool, whatever way the venue's own model was turned)
  if (Math.sin(angle) * point.x + Math.cos(angle) * point.z > 1) angle += Math.PI;
  // (which way its front is, for when it is dragged somewhere else; the medical cabinet stands beside its point and never turns)
  if (w.partKey && item !== "medkit") partOf(w).facing = angle;
  return whenThings(
    w,
    () => {
      const across = Math.abs(Math.sin(angle)) > 0.5; // (turned a quarter: its width lies along z)
      w.clearBaked?.({
        x: point.x,
        z: point.z,
        hx: thing.half[across ? 1 : 0],
        hz: thing.half[across ? 0 : 1],
        maxY: OVER,
      });
      placeThing(w, thing.name, { x: point.x, z: point.z, turn: angle });
      if (thing.sign)
        signOn(
          w,
          { x: point.x, z: point.z, turn: angle },
          thing.name,
          thing.sign,
          title || thing.words,
          thing.ink,
        );
    },
    later,
  );
}

// The fuse box's cabinet on the wall (the lever and the sparks are the game's: props.mjs fuseBox), its foot at 0.9 m, in place of
// `stand` (the boxes, which show until it is here). `place` is the fuse box's {x, z, angle}.
export function fuseCabinet(w, place, stand) {
  return whenThings(w, () => {
    // (the Lazy River's own box: a front of planks that hid our door; what hangs behind ours stays)
    const nx = Math.sin(place.angle),
      nz = Math.cos(place.angle),
      across = Math.abs(nx) > 0.5;
    w.clearBaked?.(
      {
        x: place.x + nx * 0.14,
        z: place.z + nz * 0.14,
        hx: across ? 0.09 : 0.66,
        hz: across ? 0.66 : 0.09,
        maxY: OVER,
      },
      { minY: 0.8 },
    );
    const box = shapeOf("fuse-box").boundingBox,
      back = 0.08 - (box.max.z - box.min.z) / 2,
      turn = place.angle,
      at = { x: place.x, z: place.z, turn };
    placeThing(w, "fuse-box", {
      x: place.x + Math.sin(turn) * back,
      y: 0.9,
      z: place.z + Math.cos(turn) * back,
      turn,
    });
    placeSign(w, at, { y: 2.02, z: 0.1, width: 0.8, height: 0.16, words: "⚡ FUSES", ink: "#1d3a42" });
    stand.visible = false;
  });
}

// (only in the dressed venue: the classic's walls are the plan's)
export const standsProud = (w, kind) => (w.anchors && PROUD[w.venue?.id]?.[kind]) || 0;

// How far the venue's own wall stands in from the plan's place (Splash Park's glass balustrade is half a metre inside the ring
// mounts): the model's LifeRing anchors on the same wall say.
export function wallInset(w, place, kind = "ring") {
  const nx = Math.sin(place.angle),
    nz = Math.cos(place.angle);
  let inset = standsProud(w, kind);
  for (const [x, , z] of w.anchors?.LifeRing || []) {
    const out = (x - place.x) * nx + (z - place.z) * nz,
      along = Math.abs((x - place.x) * nz - (z - place.z) * nx);
    if (out < 0.8 && out > inset && along < 6) inset = out;
  }
  return inset;
}

// A board for something that hangs (a life ring, the fish net, the skimmer) at `place` {x, z, angle}, in place of the dressed
// model's baked one. `later` as stationModel's; `placed` is told how far in from the plan's place ours stands.
export function hangingBoard(w, kind, place, { later = false, placed = null } = {}) {
  const b = BOARDS[kind];
  return whenThings(
    w,
    () => {
      const nx = Math.sin(place.angle),
        nz = Math.cos(place.angle),
        across = Math.abs(nx) > 0.5,
        own = CLEARS[w.venue?.id]?.[kind],
        half = own || b.half || 1.05;
      // (a venue's baked board stands up to 0.6 m out from the plan's place or just behind it)
      if (!KEEPS[w.venue?.id]?.some(([x, z]) => x === place.x && z === place.z))
        w.clearBaked?.(
          {
            x: place.x + nx * 0.14,
            z: place.z + nz * 0.14,
            hx: across ? 0.74 : half,
            hz: across ? half : 0.74,
            maxY: OVER,
          },
          own ? { whole: 0.35 } : {},
        );
      const inset = wallInset(w, place, kind),
        back = inset + b.face - faceAt(b.name, 1.3);
      const at = { x: place.x + nx * back, z: place.z + nz * back };
      placeThing(w, b.name, { ...at, turn: place.angle });
      const part = partOf(w);
      if (part) Object.assign(part, { anchor: at, facing: place.angle });
      (w.boards ||= []).push({ kind, name: b.name, ...at, angle: place.angle }); // (the Hot Springs' snow lies on them)
      signOn(w, { x: place.x, z: place.z, turn: place.angle }, b.name, b.sign, b.words, b.ink, back);
      placed?.(nx * inset, nz * inset);
    },
    later,
  );
}
