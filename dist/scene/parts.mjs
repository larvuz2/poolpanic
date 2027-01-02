// What on screen belongs to each station the player can drag (2 January 2027, layout.mjs), and moving it: every builder of a
// station runs inside `inPart`, which remembers what it added (objects, instances of the shared things, sign corners, labels,
// clickables), also when its model comes in late (`whenThings` keeps the key). `arrange` then moves each part rigidly to where
// the plan has it, and `lift` shows one in the player's hand. Nothing is built or compiled by either.
import { THREE } from "./kit.mjs";
import { layoutOf } from "../layout.mjs";
import { shadeFor } from "./floor-shade.mjs";

const UP = new THREE.Vector3(0, 1, 0);
const FACING = -Math.PI / 2; // (a moved board faces the camera: layout.mjs)
const qTurn = new THREE.Quaternion(),
  mTurn = new THREE.Matrix4(),
  mBack = new THREE.Matrix4(),
  mOut = new THREE.Matrix4(),
  v = new THREE.Vector3();

export function partOf(w, key = w.partKey) {
  if (!key) return null;
  let part = (w.parts ||= new Map()).get(key);
  if (!part)
    w.parts.set(
      key,
      (part = {
        key,
        objects: [],
        instances: [],
        signs: [],
        labels: [],
        anchor: null, // (where the thing stands as built, when not at the plan's point: a board on its wall)
        facing: null,
        stand: null, // (something to stand on once moved: { item, y, show(on) })
        x: NaN,
        z: NaN,
        lift: NaN,
        turn: NaN,
        count: 0,
        moved: false,
      }),
    );
  return part;
}

// Build something that belongs to the station `key`.
export function inPart(w, key, place) {
  if (!key || w.partKey) return place();
  const part = partOf(w, key),
    scene = w.scene,
    sg = w.sanitationGroup,
    n = scene.children.length,
    m = sg?.children.length ?? 0,
    labels = w.labels.length,
    picks = w.clickables.length;
  w.partKey = key;
  try {
    return place();
  } finally {
    w.partKey = null;
    const add = (o) => {
      // (the shared batch and the lettering are everybody's: their instances and corners are recorded by themselves)
      if (o.userData?.thing || o === w.sanitationGroup || o.userData?.ringPart) return;
      part.objects.push({ o, p: null, q: null });
      (w.liveProps ||= []).push(o); // (never joined with the still furniture: it moves)
    };
    for (let i = n; i < scene.children.length; i++) add(scene.children[i]);
    const group = w.sanitationGroup;
    if (group) for (let i = group === sg ? m : 0; i < group.children.length; i++) add(group.children[i]);
    for (let i = labels; i < w.labels.length; i++)
      part.labels.push({ data: w.labels[i], x: w.labels[i].x, z: w.labels[i].z });
    for (let i = picks; i < w.clickables.length; i++) w.clickables[i].userData.part = key;
    // (a model that came in after the pool was arranged goes where its station now is)
    if (w.arranged && part.moved) arrangePart(w, part, w.arranged, true);
  }
}

// A station's own pieces of the dressed model put into the scene, inside its `inPart`, to move with it (dressed.mjs
// `takeBaked`). True when there were any.
export function ownBaked(w, name, area) {
  const meshes = w.takeBaked?.(name, area) || [];
  for (const mesh of meshes) w.scene.add(mesh);
  return meshes.length > 0;
}

// Where `part` goes: its point (x, z), `lift` above the floor, turned by `turn` more than it was built.
function put(w, part, item, x, z, lift, turn, force = false) {
  const count = part.objects.length + part.instances.length + part.signs.length + part.labels.length;
  if (
    !force &&
    x === part.x &&
    z === part.z &&
    lift === part.lift &&
    turn === part.turn &&
    count === part.count
  )
    return false;
  part.x = x;
  part.z = z;
  part.lift = lift;
  part.turn = turn;
  part.count = count;
  const home = x === item.x && z === item.z && !turn && !lift,
    ax = part.anchor?.x ?? item.x,
    az = part.anchor?.z ?? item.z,
    tx = home ? ax : x,
    tz = home ? az : z,
    c = Math.cos(turn),
    s = Math.sin(turn);
  part.moved = !home;
  part.home = item;
  shadeFor(w, item, x, z, !(x === item.x && z === item.z));
  qTurn.setFromAxisAngle(UP, turn);
  for (let i = 0; i < part.objects.length; i++) {
    const e = part.objects[i],
      o = e.o;
    if (!e.p) {
      e.p = o.position.clone();
      e.q = o.quaternion.clone();
    }
    const rx = e.p.x - ax,
      rz = e.p.z - az;
    o.position.set(tx + rx * c + rz * s, e.p.y + lift, tz - rx * s + rz * c);
    o.quaternion.multiplyQuaternions(qTurn, e.q);
    o.updateMatrixWorld(true);
  }
  mTurn
    .makeTranslation(tx, lift, tz)
    .multiply(mOut.makeRotationY(turn))
    .multiply(mBack.makeTranslation(-ax, 0, -az));
  for (let i = 0; i < part.instances.length; i++) {
    const e = part.instances[i];
    if (!e.m) e.m = e.batch.getMatrixAt(e.id, new THREE.Matrix4());
    e.batch.setMatrixAt(e.id, mOut.multiplyMatrices(mTurn, e.m));
  }
  const board = w.signBoard?.mesh.geometry.attributes.position;
  for (let i = 0; i < part.signs.length && board; i++) {
    const e = part.signs[i];
    if (!e.p) e.p = board.array.slice(e.n * 12, e.n * 12 + 12);
    for (let k = 0; k < 4; k++) {
      v.fromArray(e.p, k * 3).applyMatrix4(mTurn);
      board.setXYZ(e.n * 4 + k, v.x, v.y, v.z);
    }
    board.needsUpdate = true;
  }
  for (let i = 0; i < part.labels.length; i++) {
    const e = part.labels[i],
      rx = e.x - ax,
      rz = e.z - az;
    e.data.x = tx + rx * c + rz * s;
    e.data.z = tz - rx * s + rz * c;
  }
  const stand = part.stand;
  if (stand) {
    stand.show(!home);
    if (!home) stand.item.position.set(x, stand.y + lift, z);
  }
  return true;
}

// How far a thing turns when its point is at (x, z): a board to face the camera, a station's doors to face the pool.
function turnAt(part, item, x, z) {
  if (x === item.x && z === item.z) return 0;
  if (item.board) return FACING - (part.facing ?? (item.key === "skimmer" ? Math.PI / 2 : item.angle));
  const f = part.facing;
  if (f === null) return 0;
  // (a station whose front looks along the camera's line faces the camera wherever it is set down, as the boards do: its
  // footprint is the same either way round. One that faces along z only turns its back to stay facing the pool.)
  if (Math.abs(Math.sin(f)) > 0.7) return FACING - f;
  return Math.sin(f) * x + Math.cos(f) * z > 1 ? Math.PI : 0;
}

function arrangePart(w, part, venue, force = false) {
  const item = layoutOf(venue).byKey[part.key];
  if (!item) return false;
  const at = venue.places?.[part.key],
    x = at ? at.x : item.x,
    z = at ? at.z : item.z;
  return put(w, part, item, x, z, 0, turnAt(part, item, x, z), force);
}

// Every part where `venue` has it. True when something moved.
export function arrange(w, venue) {
  w.arranged = venue;
  let moved = false;
  for (const part of w.parts?.values() || []) moved = arrangePart(w, part, venue) || moved;
  return moved;
}

// One part in the hand: its point over (x, z), `height` off the floor, turned a little more by `wobble`.
export function lift(w, key, x, z, height, wobble = 0) {
  const part = w.parts?.get(key),
    item = w.arranged && layoutOf(w.arranged).byKey[key];
  if (!part || !item) return false;
  return put(w, part, item, x, z, height, turnAt(part, item, x, z) + wobble);
}

// Where a point that stood by a part as built (x, z) is now it has moved, written into `into`'s x and z.
export function carried(part, x, z, into) {
  const dx = x - (part.anchor?.x ?? part.home.x),
    dz = z - (part.anchor?.z ?? part.home.z),
    c = Math.cos(part.turn),
    s = Math.sin(part.turn);
  into.x = part.x + dx * c + dz * s;
  into.z = part.z - dx * s + dz * c;
  return into;
}
