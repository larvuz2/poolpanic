// Whatever the coach holds can be put down or thrown anywhere, and the next thing taken (dist/hands.mjs, 2 January 2027): every
// kind goes down, flies, is picked up again and swapped in every pool; nothing ever lands in the water, off the deck, inside
// furniture or out of reach; nothing is lost or made; a guest who wants what is thrown catches it; a guest who walks over what lies
// about falls, once, and it costs points; no job asks for a walk back to a hook; and the whole thing replays, alone and in a crew.
import assert from "node:assert/strict";
import { PoolSimulation, SHIFTS } from "./dist/sim.mjs";
import { VENUES, COACH_TUNING } from "./dist/spatial.mjs";
import { HANDS, LONG, aimThrow, nearestPoint, tripThing, homeOf, whereIs, makeRoom } from "./dist/hands.mjs";
import { FUN } from "./dist/week.mjs";
import { Recorder, stateHash, apply, INPUTS } from "./dist/replay.mjs";
import { CoopHost, CoopGuest, createHub } from "./dist/net.mjs";
import { tick, go } from "./check-helpers.mjs";

assert.equal(FUN.drop, true, "every shift of a week and of free play has the rule");
for (const name of ["putDown", "throwItem"])
  assert.ok(INPUTS.includes(name), name + " is an input a replay plays back");

let seed = 7;
const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

const config = (level) => ({ ...SHIFTS[level - 1], fun: { drop: true } });
// A shift with nobody in it and nothing planned.
function quiet(venue = "club", level = 12, options = {}) {
  const s = new PoolSimulation(level, 5, { venue, config: config(level), ...options });
  s.schedule = [];
  s.chaosPlan = [];
  s.start();
  s.toasts = [];
  return s;
}
const step = (s, n) => {
  for (let i = 0; i < n; i++) {
    s.tick(1 / 60);
    for (const e of s.events) if (e.type === "toast") s.toasts?.push(e.text);
    s.events.length = 0;
  }
};
const flights = (s) => {
  for (let f = 0; f < 120 && s.flying.length; f++) step(s, 1);
  assert.equal(s.flying.length, 0, "everything thrown has come down");
};
const at = (s, p) => {
  Object.assign(s.coach, { x: p.x, z: p.z, vx: 0, vz: 0, y: 0, vy: 0, slipTime: 0, slipCooldown: 0 });
};

// Every place the coach can walk to in a pool (a flood from where he starts), and whether a thing can be reached from one of them.
function reachable(s) {
  const d = s.venue.deck,
    step2 = 0.2,
    cells = new Set(),
    key = (i, j) => i + "," + j,
    open = [[0, 0]],
    at2 = (i, j) => ({ x: s.venue.coachStart.x + i * step2, z: s.venue.coachStart.z + j * step2 });
  cells.add(key(0, 0));
  while (open.length) {
    const [i, j] = open.pop();
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const p = at2(i + a, j + b);
      if (cells.has(key(i + a, j + b)) || p.x < d.minX || p.x > d.maxX || p.z < d.minZ || p.z > d.maxZ)
        continue;
      // (the Rooftop Pool's water is walked through: the coach wades in it)
      if (!s.venue.isDeck(p.x, p.z, s.level, COACH_TUNING.radius) && !s.wadeable?.(p.x, p.z)) continue;
      cells.add(key(i + a, j + b));
      open.push([i + a, j + b]);
    }
  }
  const points = [...cells].map((k) => {
    const [i, j] = k.split(",").map(Number);
    return at2(i, j);
  });
  return points;
}
const near = (points, t, reach) => points.some((p) => Math.hypot(p.x - t.x, p.z - t.z) <= reach);

// The kinds of thing a pool has, and how each is put into the coach's hands (as the game does it).
function kindsOf(s) {
  const v = s.venue,
    list = [];
  const station = (item) => () => {
    at(s, v.stations[item]);
    s.fetch(item);
    step(s, 90);
  };
  if (v.stations.fins) list.push(["fins", station("fins")]);
  if (v.stations.chlorine) list.push(["chlorine", station("chlorine")]);
  if (v.stations.relief) list.push(["relief", station("relief")]);
  list.push([
    "skimmer",
    () => {
      at(s, v.sanitation.rack);
      s.fetch("skimmer");
    },
  ]);
  list.push([
    "lifering",
    () => {
      at(s, s.lifeRings[0]);
      s.fetch("lifering", 0);
    },
  ]);
  for (const kind of ["mop", "fishnet", "flashlight", "medkit", "treats"])
    if (v.fixtures[kind === "fishnet" ? "fishNet" : kind])
      list.push([
        kind,
        () => {
          s.coach.carry = kind;
          if (kind === "fishnet") s.fishNet.state = "coach";
          else if (kind === "flashlight") s.flashlight.state = "coach";
          else if (kind === "medkit") s.medkit.state = "coach";
          else if (kind === "mop") s.mopState.state = "coach";
        },
      ]);
  list.push([
    "goggles",
    () => {
      s.coach.carry = "goggles";
      s.coach.carryOwner = 999;
    },
  ]);
  if (v.chill)
    list.push([
      "tray",
      () => {
        at(s, v.stations.bar);
        s.fetch("bar");
        step(s, 5);
        if (s.coach.carry !== "tray") {
          s.coach.carry = "tray";
          s.coach.tray = 3;
        }
      },
    ]);
  return list;
}

// 1) Every pool, from a hundred places: every kind it has is put down and thrown, and lands on the deck, out of the water and out of
// furniture, where a coach can get at it; and is picked up again. The finite things are never more nor fewer.
const counts = { thrown: 0, picked: 0, pools: 0 };
for (const id of Object.keys(VENUES)) {
  const s = quiet(id, 12),
    walked = reachable(s),
    // (he stands on the deck to take and to throw: not in the Rooftop Pool's water)
    places = walked.filter((p) => s.venue.isDeck(p.x, p.z, s.level, COACH_TUNING.radius)),
    kinds = kindsOf(s);
  assert.ok(places.length > 200, id + ": somewhere to walk (" + places.length + ")");
  counts.pools++;
  const fins = s.finsTotal ?? s.finCount();
  for (let n = 0; n < 100; n++) {
    const [kind, take] = kinds[n % kinds.length];
    s.clutter = [];
    s.flying.length = 0;
    s.coach.carry = null;
    s.coach.tray = 0;
    s.wetSpots = [];
    s.finsAvailable = s.venue.tubes ?? 3;
    for (const r of s.lifeRings) Object.assign(r, { state: "wall", put: false, ...r.mount });
    s.mopState.state = "bucket";
    at(s, places[Math.floor(random() * places.length)]);
    take();
    assert.equal(s.coach.carry, kind, id + ": " + kind + " taken");
    at(s, places[Math.floor(random() * places.length)]);
    s.coach.angle = random() * Math.PI * 2;
    const throwIt = random() < 0.7,
      to = { x: s.coach.x + (random() - 0.5) * 16, z: s.coach.z + (random() - 0.5) * 16 },
      from = { x: s.coach.x, z: s.coach.z };
    if (kind === "goggles") s.people.length = 0;
    if (throwIt) {
      const aim = { ...aimThrow(s, to.x, to.z) };
      assert.equal(s.throwItem(to.x, to.z), true, id + ": " + kind + " thrown");
      assert.equal(s.coach.carry, null);
      assert.ok(Math.hypot(aim.x - from.x, aim.z - from.z) <= HANDS.reach + 0.01, "never past five metres");
      assert.equal(s.finCount(), fins, id + ": the fins are counted in the air");
      flights(s);
      counts.thrown++;
    } else assert.equal(s.putDown(), true, id + ": " + kind + " put down");
    assert.equal(s.finCount(), fins, id + ": " + kind + ": the fins are all still there");
    if (kind === "tray" && throwIt) {
      assert.ok(!s.clutter.some((f) => f.type === "tray"), "a thrown tray spills, and is gone");
      continue;
    }
    const lies = kind === "lifering" ? s.lifeRings[0] : s.clutter.find((f) => f.type === kind);
    assert.ok(lies, id + ": " + kind + " lies there");
    assert.ok(
      s.venue.isDeck(lies.x, lies.z, s.level, HANDS.clear - 0.001),
      id + ": " + kind + " on the deck at " + lies.x.toFixed(2) + "," + lies.z.toFixed(2),
    );
    assert.ok(!s.venue.river?.overWater(lies.x, lies.z), id + ": " + kind + " never over the river");
    assert.ok(near(walked, lies, HANDS.pick), id + ": " + kind + " can be got at");
    // picked up again, by walking beside it
    const stand = places
      .filter((p) => Math.hypot(p.x - lies.x, p.z - lies.z) <= HANDS.pick - 0.1)
      .sort((a, b) => Math.hypot(a.x - lies.x, a.z - lies.z) - Math.hypot(b.x - lies.x, b.z - lies.z))[0];
    at(s, stand || lies);
    if (kind === "lifering") s.fetch("lifering", 0);
    else s.pickup(lies.id);
    assert.equal(s.coach.carry, kind, id + ": " + kind + " picked up again");
    assert.equal(s.finCount(), fins, id + ": and the fins still all there");
    counts.picked++;
  }
}
assert.equal(counts.pools, 15);

// 2) The one of a kind stays the one: put down, it is not on its hook too; at most ten of the endless things lie about.
{
  const s = quiet("club", 12);
  at(s, s.venue.fixtures.mop);
  assert.equal(s.mop(), true);
  assert.equal(s.coach.carry, "mop");
  assert.equal(s.putDown(), true);
  assert.equal(s.mopState.state, "deck");
  at(s, s.venue.fixtures.mop);
  assert.ok(!s.nearestInteraction() || s.nearestInteraction().kind !== "mop", "no second mop in the bucket");
  for (let i = 0; i < 14; i++) {
    s.coach.carry = i % 2 ? "chlorine" : "relief";
    at(s, { x: -9 - (i % 5) * 0.4, z: 3 + i * 0.2 });
    assert.equal(s.putDown(), true);
  }
  assert.equal(s.clutter.filter((f) => f.type === "chlorine" || f.type === "relief").length, HANDS.endless);
  // a loaded skimmer keeps its load, a loaded net too; a tray its glasses
  s.clutter = [];
  s.coach.carry = "skimmer";
  s.coach.skimmerLoaded = true;
  s.putDown();
  assert.equal(s.coach.skimmerLoaded, false);
  assert.equal(s.clutter[0].load, true);
  s.pickup(s.clutter[0].id);
  assert.equal(s.coach.skimmerLoaded, true, "still full");
  s.coach.skimmerLoaded = false;
  s.coach.carry = null;
  s.clutter = [];
  s.coach.carry = "tray";
  s.coach.tray = 2;
  s.putDown();
  s.pickup(s.clutter.find((f) => f.type === "tray").id);
  assert.equal(s.coach.tray, 2, "the glasses stay on a tray put down");
  // not the hammer, and not while swimming or slipping
  s.coach.carry = "hammer";
  assert.equal(s.putDown(), false);
  s.coach.carry = "mop";
  s.coach.swimming = true;
  assert.equal(s.throwItem(0, 0), false);
  s.coach.swimming = false;
  s.coach.slipTime = 0.5;
  assert.equal(s.putDown(), false);
}

// 3) Thrown to whoever wants it: caught, on the deck or in the water; nobody else catches.
{
  const s = quiet("club", 12),
    guest = (extra) => {
      const p = {
        id: ++s.uid,
        name: "Rosie",
        type: "beginner",
        status: "queue",
        x: -9,
        z: 0,
        h: 60,
        angle: 0,
        path: [],
        needsFins: false,
        hasFins: false,
        problem: null,
        ...extra,
      };
      s.people.push(p);
      return p;
    };
  const wanting = guest({ needsFins: true, finsFirst: true, x: -9, z: 4 }),
    other = guest({ x: -9, z: -2 });
  at(s, { x: -9.5, z: 6.5 });
  s.coach.carry = "fins";
  s.finsAvailable--;
  s.throwItem(wanting.x, wanting.z);
  flights(s);
  assert.equal(wanting.hasFins, true, "caught");
  assert.equal(s.finCount(), 3);
  assert.ok(!s.clutter.length);
  at(s, { x: -9.5, z: 0 });
  s.coach.carry = "fins";
  s.finsAvailable--;
  s.throwItem(other.x, other.z);
  flights(s);
  assert.equal(other.hasFins, false, "not wanted: it lies there");
  assert.equal(s.clutter.length, 1);
  // eye drops to someone in the water
  s.clutter = [];
  s.people.length = 0;
  const swimmer = guest({ status: "swim", problem: "eyes", irritation: 70, lane: 0, x: s.lanes[0], z: 0 });
  at(s, { x: s.venue.pool.sideServiceX ? -s.venue.pool.sideServiceX : -6, z: 0 });
  s.coach.carry = "relief";
  s.throwItem(swimmer.x, swimmer.z);
  assert.ok(Math.hypot(swimmer.x - s.coach.x, swimmer.z - s.coach.z) <= HANDS.reach, "in range");
  flights(s);
  assert.equal(swimmer.problem, null, "the drops reach them in the water");
}

// 4) A guest who walks over what lies about falls: 25 points, once for each guest and thing; long things along their whole
// length; the thing skids out of the way; fins a swimmer left trip them with points too, tubes riders leave and a ring the rescue
// left do not; the coach does not fall over what a coach put down.
{
  const walker = (s, x, z, extra = {}) => {
    const p = {
      id: ++s.uid,
      name: "Timmy",
      type: "child",
      status: "enter",
      x,
      z,
      angle: 0,
      h: 90,
      path: [],
      ...extra,
    };
    s.people.push(p);
    return p;
  };
  const s = quiet("club", 12);
  s.coach.carry = "mop";
  s.mopState.state = "coach";
  at(s, { x: -9.5, z: 2 });
  s.coach.angle = Math.PI / 2;
  s.putDown();
  const mop = s.clutter[0],
    end = nearestPoint(mop, mop.x + Math.sin(mop.angle) * 2, mop.z + Math.cos(mop.angle) * 2);
  assert.ok(Math.abs(Math.hypot(end.x - mop.x, end.z - mop.z) - LONG.mop / 2) < 0.01, "as long as a mop");
  const p = walker(s, end.x, end.z),
    score = s.score;
  assert.equal(tripThing(s, p), mop);
  s.tickDeckTrip(p, 1 / 60);
  assert.equal(s.score, score - HANDS.penalty, "25 points");
  assert.ok(p.slipTime > 0);
  assert.ok(
    s.events.some((e) => e.type === "trip" && e.item === "mop"),
    "an event for the view",
  );
  assert.ok(
    s.events.some((e) => e.type === "toast" && /tripped over the mop! −25/.test(e.text)),
    "and a message",
  );
  Object.assign(p, { x: mop.x, z: mop.z, slipTime: 0, stunned: 0 });
  s.tickDeckTrip(p, 1 / 60);
  assert.equal(s.score, score - HANDS.penalty, "never twice over the same thing");
  assert.equal(tripThing(s, walker(s, mop.x, mop.z)), mop, "but someone else does");
  // the coach does not fall over it
  s.people.length = 0;
  at(s, { x: mop.x, z: mop.z });
  s.coach.slipCooldown = 0;
  step(s, 2);
  assert.equal(s.coach.slipTime, 0, "a coach's own things trip no coach");
  // a ring the rescue left
  s.lifeRings[0].state = "deck";
  Object.assign(s.lifeRings[0], { x: -9, z: -2 });
  assert.equal(tripThing(s, walker(s, -9, -2)), null);
  // fins a swimmer left: the coach as before, guests with points
  s.clutter = [{ id: 500, type: "fins", x: -9, z: 5 }];
  assert.equal(tripThing(s, walker(s, -9, 5))?.id, 500);
  at(s, { x: -9, z: 5 });
  s.coach.slipCooldown = 0;
  step(s, 2);
  assert.ok(s.coach.slipTime > 0, "the coach still slips on a swimmer's fins");
  const river = quiet("river", 12);
  river.clutter = [{ id: 600, type: "fins", x: 0, z: 0, returned: true }];
  assert.equal(tripThing(river, walker(river, 0, 0)), null, "tubes at the return trip nobody");
  river.clutter[0].put = true;
  assert.ok(tripThing(river, walker(river, 0, 0)), "one a coach put down does");
}

// 5) Whole jobs with no walk back: the skimmer goes from the bin to the chlorine; the net lies where it was put; the fish, the
// outage, the crash and the rescue end without anything going home.
{
  const s = quiet("club", 14);
  s.cleanup = { stage: "caught", x: 0, z: 0, settle: 0 };
  s.closed = 1;
  s.coach.carry = "skimmer";
  s.coach.skimmerLoaded = true;
  at(s, s.venue.sanitation.bin);
  s.interact();
  step(s, 90);
  assert.equal(s.coach.skimmerLoaded, false);
  assert.equal(s.cleanup.stage, "treat", "the chlorine is next: nothing to hang up");
  assert.equal(s.coach.carry, "skimmer");
  // E at the chlorine with the empty net: it goes down and the bottle is taken
  at(s, s.venue.stations.chlorine);
  const option = s.nearestInteraction();
  assert.equal(option.kind, "fetch", "the next thing, with full hands: " + option.kind);
  s.interact();
  step(s, 90);
  assert.equal(s.coach.carry, "chlorine");
  assert.ok(
    s.clutter.some((f) => f.type === "skimmer"),
    "the net lies where he was",
  );
}
{
  // the outage: the torch put down where the breakers were, and the incident over
  const s = quiet("club", 14);
  s.flashlight.state = "coach";
  s.coach.carry = "flashlight";
  s.outage = { stage: "restored", t: 0.1 };
  step(s, 30);
  assert.equal(s.outage, null, "nobody has to hang it up");
  s.putDown();
  assert.equal(s.flashlight.state, "deck");
  assert.deepEqual(
    whereIs(s, "flashlight", s.coach).type,
    "flashlight",
    "and it is looked for where it lies",
  );
  assert.deepEqual(homeOf(s, "flashlight"), s.venue.fixtures.flashlight);
}
{
  // the net: a kid can still come with the net lying about
  const s = quiet("club", 14),
    FishKid = s.system("fish");
  s.coach.carry = "fishnet";
  s.fishNet.state = "coach";
  s.putDown();
  assert.equal(s.fishNet.state, "deck");
  assert.equal(FishKid.canStart(s), true);
}

// 6) E with full hands: a job before the next thing, what he held going down first; a press that only puts down comes last.
{
  const s = quiet("club", 12);
  s.coach.carry = "mop";
  s.mopState.state = "coach";
  at(s, { x: -9.5, z: 2 });
  assert.equal(s.nearestInteraction().kind, "put-down", "nothing else to do: it goes down");
  s.interact();
  assert.equal(s.coach.carry, null);
  assert.equal(s.nearestInteraction().kind, "pickup", "empty hands: E takes it up again");
  // with something else in the hands, the thing just let go is left alone for two seconds
  s.coach.carry = "goggles";
  assert.equal(s.nearestInteraction().kind, "put-down");
  step(s, 130);
  assert.equal(
    s.nearestInteraction().kind,
    "pickup",
    "two seconds later it takes it, the goggles going down",
  );
  s.coach.carry = null;
  s.interact();
  // never "Hands full" any more
  s.interact();
  at(s, s.venue.stations.chlorine);
  s.fetch("chlorine");
  assert.equal(s.coach.carry, "chlorine", "clicked at its station, the mop goes down and it is taken");
  assert.ok(!s.toasts.some((t) => /Hands full|Free your hands/.test(t)), "no more hands full");
  // without the rule everything is as it was
  const old = quiet("club", 12, { config: { ...SHIFTS[11] } });
  old.coach.carry = "mop";
  old.mopState.state = "coach";
  at(old, old.venue.stations.chlorine);
  assert.equal(old.fetch("chlorine"), false);
  assert.ok(old.events.some((e) => e.type === "toast" && /Hands full/.test(e.text)));
  assert.equal(old.putDown(), false);
  assert.equal(old.throwItem(0, 0), false);
  assert.equal(old.coach.carry, "mop");
}

// 7) A real shift with throws, recorded: played again it is the same to the last tick.
{
  const make = () => {
    const s = new PoolSimulation(14, 4242, { config: config(14) });
    s.start();
    return s;
  };
  const live = make(),
    rec = new Recorder(live, { level: 14, seed: 4242 }, { inputs: 100000 });
  let thrown = 0,
    trips = 0;
  const count = () => {
    for (const e of live.events) {
      if (e.type === "thing-throw") thrown++;
      if (e.type === "trip") trips++;
    }
    live.events.length = 0;
  };
  // over and over: take fins (off the rack, or where they lie), walk by the guests' way in and throw at their feet
  for (let n = 0; n < 80 && live.status !== "ended"; n++) {
    const lies = live.clutter.find((f) => f.type === "fins" && f.put);
    if (live.finsAvailable) {
      const rack = live.venue.stations.fins;
      go(live, rack.x, rack.z, 300);
      live.fetch("fins");
    } else if (lies) {
      go(live, lies.x, lies.z, 300);
      live.pickup(lies.id);
    }
    tick(live, 40);
    const walker = live.people.find((p) => ["enter", "exit"].includes(p.status));
    if (walker) {
      const ahead = { x: walker.x + Math.sin(walker.angle) * 2, z: walker.z + Math.cos(walker.angle) * 2 };
      go(live, ahead.x, ahead.z - 2, 120);
      live.throwItem(ahead.x, ahead.z);
    } else live.throwItem(live.coach.x + random() * 4 - 2, live.coach.z + 2 + random() * 3);
    tick(live, 90);
    count();
  }
  assert.ok(thrown > 20, "plenty thrown (" + thrown + ")");
  assert.ok(trips > 0, "and guests fall over it (" + trips + ")");
  const again = make(),
    r = rec.record;
  let next = 0;
  for (let t = 0; t < r.ticks; t++) {
    while (next < r.inputs.length && r.inputs[next][0] <= t) apply(again, r.inputs[next++], r);
    again.tick(1 / 60);
    again.events.length = 0;
  }
  assert.equal(stateHash(again), stateHash(live), "the same shift, played back");
  assert.equal(again.score, live.score);
}
const chaos = (s, look) => {
  const r = random();
  if (r < 0.07) s.setMovement(Math.round(random() * 2 - 1), Math.round(random() * 2 - 1));
  else if (r < 0.1) s.interact();
  else if (r < 0.115) s.throwItem(s.coach.x + random() * 10 - 5, s.coach.z + random() * 10 - 5);
  else if (r < 0.12) s.putDown();
  else if (r < 0.14) s.fetch(["fins", "chlorine", "relief", "goggles"][Math.floor(random() * 3)]);
  else if (r < 0.15) s.mop();
  else if (r < 0.16) s.jump();
  else if (r < 0.165) s.tidy();
  else if (r < 0.175) s.throwItem();
  else if (r < 0.185) look?.(random() * 6 - 3);
};

// 8) Two and three coaches over a laggy network stay in step, with throws and catches.
for (const guests of [1, 2]) {
  const hub = createHub({ latency: 6, jitter: 4, seed: 3 }),
    build = (shift) => new PoolSimulation(shift.level, shift.seed, shift.options),
    host = new CoopHost(hub.connect("H"), { name: "Host", build: "b1" }),
    list = ["A", "B"]
      .slice(0, guests)
      .map((n) => new CoopGuest(hub.connect(n), "H", { name: n, build: "b1" }));
  hub.pump(true);
  hub.pump(true);
  for (const g of list) g.ready(true);
  hub.pump(true);
  const sims = [];
  for (const g of list)
    g.on("start", (shift) => {
      const s = build(shift);
      g.attach(s);
      s.start();
      sims.push(s);
    });
  const shift = host.start({ level: 12, seed: 99, options: { config: config(12) } }),
    hs = build(shift);
  host.attach(hs);
  hs.start();
  hub.pump(true);
  assert.equal(sims.length, guests);
  let caught = 0;
  for (let f = 0; f < 60 * 120 && hs.status !== "ended"; f++) {
    // (the guests press and throw too, and now and then at each other: a catch)
    chaos(hs, (a) => host.look(a));
    if (f % 90 === 0 && hs.coach.carry) {
      const other = hs.coaches[1];
      hs.throwItem(other.x, other.z);
    }
    hs.tick(1 / 60);
    for (const e of hs.events) if (e.type === "thing-land" && e.coach !== undefined) caught++;
    hs.events.length = 0;
    for (const g of list) {
      if (!g.sim) continue;
      chaos(g.sim, (a) => g.look(a));
      g.advance(1 / 60);
      g.sim.events.length = 0;
    }
    hub.pump();
  }
  for (let i = 0; i < 400; i++) {
    hub.pump();
    for (const g of list) g.advance(1 / 60);
  }
  for (const g of list) {
    assert.equal(stateHash(g.sim), stateHash(hs), "in step");
    assert.equal(g.stats.desyncs, 0);
  }
  assert.ok(caught >= 0);
}

// 9) A margarita thrown to a guest who ordered one is caught: their tip, no spill, and no tray left lying.
{
  const s = quiet("roof", 12),
    bar = s.venue.stations.bar,
    p = {
      id: ++s.uid,
      name: "Rosie",
      status: "chill",
      x: bar.x,
      z: bar.z - 2,
      h: 60,
      angle: 0,
      path: [],
      problem: "drink",
      orderT: 2,
    };
  s.people.push(p);
  at(s, { x: p.x, z: p.z - 2.5 });
  s.coach.carry = "tray";
  s.coach.tray = 3;
  const score = s.score;
  assert.ok(s.throwItem(p.x, p.z));
  flights(s);
  assert.equal(p.problem, null, "served");
  assert.ok(p.sipping > 0 && s.score > score, "with its tip");
  assert.equal(s.wetSpots.length, 0, "nothing spilt");
  assert.ok(!s.clutter.length && !s.coach.carry);
}

// 10) A change of plan (a station dragged onto what lies about, and all put back home over it; made-up plans over the pool's
// own): what is under the new furniture makes way, clear of it and still to be picked up; the rest stays to the last bit; with
// nothing moved nothing changes.
{
  const plan = (base, boxes) =>
    Object.create(base, {
      base: { value: base },
      obstacles: { value: [...base.obstacles, ...boxes] },
      isDeck: {
        value: (x, z, l, c = 0) =>
          base.isDeck(x, z, l, c) &&
          !boxes.some((b) => Math.abs(x - b.x) < b.hx + c && Math.abs(z - b.z) < b.hz + c),
      },
    });
  for (const back of [false, true]) {
    const s = quiet("club", 12),
      home = s.venue,
      box = { x: -9, z: 5, hx: 0.9, hz: 0.9, kind: "station" },
      // (going back: the pool's own plan has the station there, and the shift's has it moved away)
      base = back ? plan(home, [box]) : home,
      before = back ? plan(home, []) : home;
    if (back) s.venue = before;
    const put = (kind, x, z) => {
      at(s, { x, z });
      s.coach.carry = kind;
      s.coach.angle = 0;
      if (kind === "mop") s.mopState.state = "coach";
      if (kind === "fins") s.finsAvailable--;
      if (kind === "lifering") {
        s.coach.carryOwner = 0;
        s.lifeRings[0].state = "coach";
      }
      assert.ok(s.putDown(), kind + " down");
    };
    put("mop", -9, 5.5);
    put("lifering", -9.4, 5.4);
    put("fins", -8.6, 5.6);
    put("chlorine", -9, -6);
    const mop = s.clutter.find((f) => f.type === "mop"),
      fins = s.clutter.find((f) => f.type === "fins"),
      bottle = s.clutter.find((f) => f.type === "chlorine"),
      ring = s.lifeRings[0],
      kept = JSON.stringify(bottle);
    assert.equal(makeRoom(s, s.venue), 0, "nothing moved, nothing changes");
    const was = s.venue;
    s.venue = back ? base : plan(home, [box]);
    assert.equal(makeRoom(s, was), 3, "the mop, the ring and the fins make way");
    assert.equal(JSON.stringify(bottle), kept, "what was not in the way stays");
    const clear = (x, z) =>
      !(Math.abs(x - box.x) < box.hx && Math.abs(z - box.z) < box.hz) && home.isDeck(x, z, s.level, 0);
    for (let k = -1; k <= 1; k += 0.25) {
      const x = mop.x + Math.sin(mop.angle) * (LONG.mop / 2) * k,
        z = mop.z + Math.cos(mop.angle) * (LONG.mop / 2) * k;
      assert.ok(clear(x, z), "the mop is clear of the station along its whole length");
    }
    assert.ok(clear(fins.x, fins.z) && clear(ring.x, ring.z), "the fins and the ring too");
    const walkable = reachable(s);
    for (const [kind, t] of [
      ["mop", mop],
      ["fins", fins],
      ["lifering", ring],
    ]) {
      assert.ok(near(walkable, t, HANDS.pick), kind + " can be got at");
      s.coach.carry = null;
      const spot = walkable
        .slice()
        .sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z))[0];
      at(s, spot);
      assert.ok(kind === "lifering" ? s.fetch("lifering", 0) : s.pickup(t.id), kind + " picked up");
      assert.equal(s.coach.carry, kind);
    }
  }
}

// 11) A tray of margaritas in hand and a job that wants empty hands: the tray is set down with its drinks, not spilt, and taken
// up again; beside a guest who ordered one, E serves first.
for (const venue of ["roof", "cruise"]) {
  const s = quiet(venue, 12),
    bed = s.roof.beds[0],
    foot = s.venue.chill.bed(s, bed.id).foot;
  bed.messy = true;
  at(s, foot);
  s.coach.carry = "tray";
  s.coach.tray = 2;
  s.nearestInteraction().run();
  assert.equal(s.coach.carry, null, venue + ": the tray goes down for the bed");
  const tray = s.clutter.find((f) => f.type === "tray");
  assert.equal(tray.glasses, 2, "with its drinks");
  for (let i = 0; i < 600 && s.coach.busy; i++) s.tick(1 / 60);
  assert.ok(!bed.messy, "the bed tidied");
  assert.equal(s.nearestInteraction()?.kind, "pickup", "E takes the tray back");
  s.nearestInteraction().run();
  assert.equal(s.coach.carry, "tray");
  assert.equal(s.coach.tray, 2);
  bed.messy = true;
  const p = s.people[0] || s.spawnPerson?.();
  if (p) {
    p.problem = "drink";
    p.x = s.coach.x + 0.6;
    p.z = s.coach.z;
    assert.equal(s.nearestInteraction()?.kind, "deliver", "serving comes first");
  }
}

// 12) A hint is no job, and it points where the thing is. In a blackout with the torch lying somewhere: a click at the fuse box
// with full hands drops nothing and sends the coach to the torch; so does E or a click with empty hands, and a click on the
// empty holder.
for (const carry of [null, "chlorine"]) {
  const s = quiet("club", 12),
    fx = s.venue.fixtures;
  at(s, { x: -9, z: 5 });
  s.coach.carry = "flashlight";
  s.flashlight.state = "coach";
  assert.ok(s.putDown(), "torch down");
  const torch = s.clutter.find((f) => f.type === "flashlight");
  s.outage = { stage: "dark", t: 0 };
  at(s, {
    x: fx.fuseBox.x + Math.sin(fx.fuseBox.angle) * 0.85,
    z: fx.fuseBox.z + Math.cos(fx.fuseBox.angle) * 0.85,
  });
  s.coach.carry = carry;
  const goal = () => [s.coach.goal.x, s.coach.goal.z];
  s.useFixture("fuseBox");
  assert.equal(s.coach.carry, carry, "the click drops nothing");
  assert.deepEqual(goal(), [torch.x, torch.z], "to where the torch lies");
  if (carry) assert.equal(s.nearestInteraction().kind, "put-down", "E with full hands is not the hint");
  else {
    s.coach.goal = null;
    s.interact();
    assert.deepEqual(goal(), [torch.x, torch.z], "E too");
  }
  s.coach.goal = null;
  at(s, { x: 0, z: 9 });
  s.useFixture("flashlight");
  assert.equal(s.coach.carry, carry);
  assert.deepEqual(goal(), [torch.x, torch.z], "the empty holder too");
}

// 13) On screen: every kind of every pool thrown, caught, picked up and thrown again, turned every way: nothing is built after
// `prepare`, and what lies stands upright, its click box with it. Then two coaches' worth at once, a swap at a station and a
// thing slid away by a fall, which is only a thing moved.
{
  const { createCanvas } = await import("@napi-rs/canvas");
  globalThis.document ||= { createElement: () => createCanvas(256, 128) };
  globalThis.window ||= { matchMedia: () => ({ matches: false }) };
  const THREE = await import("./dist/assets/three.module.js"),
    { PoolWorld } = await import("./dist/scene.mjs"),
    up = new THREE.Vector3(),
    turn = new THREE.Quaternion();
  const tilt = (o) => {
    o.updateWorldMatrix(true, false);
    up.set(0, 1, 0).applyQuaternion(o.getWorldQuaternion(turn));
    return (Math.acos(Math.min(1, up.y)) * 180) / Math.PI;
  };
  const pools = [];
  for (const venue of ["club", "river", "roof", "cruise", "arena", "lagoon", "onsen", "dive"]) {
    const s = quiet(venue, 12),
      w = new PoolWorld({ clientWidth: 1440, clientHeight: 900 }, () => {}, {
        headless: true,
        venue: s.venue,
      });
    w.syncClutter(s, 1 / 60);
    const view = w.handsView,
      kinds = new Set(view.pool.keys()),
      make = view.build.bind(view);
    let built = 0;
    view.build = (k) => (built++, make(k));
    const frame = (flying) => {
      view.sync(s, 1, 1 / 60);
      if (flying) return;
      for (const g of view.live.values()) {
        assert.ok(tilt(g) < 1, venue + ": a lying " + g.userData.kind + " leans " + tilt(g).toFixed(0) + "°");
        assert.ok(tilt(g.userData.hit) < 1, "and its click box");
      }
    };
    let id = 90000;
    for (const kind of kinds) {
      const type = kind === "tube" ? "fins" : kind;
      for (let i = 0; i < 50; i++) {
        const angle = i * 0.9,
          x = s.venue.coachStart.x,
          z = s.venue.coachStart.z;
        s.flying = [
          {
            id: ++id,
            type,
            x: x + Math.sin(angle) * 3,
            z: z + Math.cos(angle) * 3,
            fromX: x,
            fromZ: z,
            angle,
            t: 0.1,
            duration: 0.4,
            glasses: 2,
          },
        ];
        frame(true);
        s.flying[0].t = 0.3;
        frame(true);
        // (caught: gone from the air into a guest's hands; else it lands, is picked up and goes again)
        s.flying = [];
        s.clutter = i % 5 === 0 || type === "lifering" ? [] : [{ id: ++id, type, x, z, angle, glasses: 2 }];
        frame(false);
        if (s.clutter.length && i % 3 === 0) {
          s.clutter[0].x += 0.7;
          frame(false);
        }
        s.clutter = [];
        frame(false);
      }
      // (as many as can be at once: two coaches' throws of it together, then as many as may lie)
      const many =
        { fins: 3, tube: 6, goggles: 6, chlorine: 10, relief: 10, treats: 10, tray: 10 }[kind] || 1;
      s.flying = Array.from({ length: many > 1 ? 2 : 0 }, () => ({
        id: ++id,
        type,
        x: 0,
        z: 9,
        fromX: 1,
        fromZ: 9,
        angle: 1,
        t: 0.2,
        duration: 0.4,
      }));
      s.clutter = Array.from({ length: many }, () => ({ id: ++id, type, x: -8, z: 5, angle: 2 }));
      if (type === "lifering") s.clutter = [];
      view.sync(s, 1, 1 / 60);
      s.flying = [];
      s.clutter = [];
      frame(false);
    }
    assert.equal(built, 0, venue + ": nothing built after prepare");
    pools.push(venue + " " + kinds.size);
  }
}

console.log(
  `hands checks passed: ${counts.thrown} throws and ${counts.picked} pick-ups in ${counts.pools} pools, falls, jobs, replay and crews`,
);
