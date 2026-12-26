// The furniture every pool shares (the art pass, 26 December 2026): the benches, loungers, parasols, the lifeguard's chair and
// the starting blocks, ours in place of the ones baked in a dressed venue's model, where the plan has them (spatial.mjs: the
// footprint the simulation blocks). Only where the model really had one: a piece goes in when something of the model's own was
// taken out of its footprint, so a venue that dresses a place its own way keeps it.
import { whenThings, placeThing, placeSign } from "./things.mjs";

const KINDS = {
  bench: { name: "bench" },
  lounger: { name: "lounger" },
  umbrella: { name: "parasol", half: [0.4, 0.4], canopy: 1.52 }, // (its pole and foot, and what is spread over them)
  chair: { name: "lifeguard-chair" },
};
// What of the old models hung above those places and stood outside the boxes cleared for them, so it was left in the air
// (26 December 2026; hanging-check.mjs): cut by the whole piece, only what lies wholly above `minY`.
const over = (x, z, hx, hz, minY, classes, maxY = 5) => ({ x, z, hx, hz, minY, maxY, classes, whole: 0.6 });
// (the thin head of the old fish net's board, left above ours in the halls built from one plan)
const NET_HEAD = over(16.5, -2.8, 0.2, 0.8, 3.0, ["satin"]);
export const LEFTOVERS = {
  resort: [NET_HEAD],
  aquatic: [NET_HEAD],
  arena: [NET_HEAD],
  // (the chlorine hut's eaves strip at the Mountain Hot Springs; its boards' roofs are moved down instead: scene/onsenclub.mjs)
  onsen: [over(-14.16, 3.2, 0.4, 1.2, 2.3, ["matte"])],
  // the old thatched parasol's fringe round ours, and the thatch roofs of the old WATER CARE and EYE CARE huts
  lagoon: [
    NET_HEAD,
    over(-12.3, 11.7, 2, 2, 1.7, ["matte", "satin"], 2.5),
    over(13.65, 8.1, 1, 1.6, 2.3, ["tile_thatch"]),
    over(14.17, 0.4, 1, 1.4, 2.3, ["tile_thatch"]),
  ],
  // the posts, yellow knobs and foot plates of the old skimmer board, a hand wider than ours
  kids: [
    [-14.52, -3.8],
    [-14.52, 0.02],
    [14.6, -3.0],
    [14.6, -2.2],
  ].map(([x, z]) => over(x, z, 0.16, 0.16, -0.01, ["satin", "metal"], 3.4)), // (and the old fish net's two)
  // the coconuts of the crowns taken away, and the red bar over the old WATER CARE
  wave: [
    over(-13.3, -14.2, 1, 1, 4, ["satin"], 8),
    over(-14.35, 0.2, 1, 1, 4, ["satin"], 8),
    over(10.47, -12.7, 0.5, 1.3, 2.3, ["satin"]),
    over(-15.0, -1.4, 0.4, 1.1, 3.2, ["satin", "matte"]),
  ],
};
const ENOUGH = 24; // (triangles of the model's own that say something stood there)

export function furnish(w, venue) {
  if (!w.clearBaked) return; // (a pool drawn by code keeps its own)
  const clear = w.clearBaked;
  whenThings(w, () => {
    for (const f of venue.furniture || []) {
      const kind = KINDS[f.kind];
      if (!kind || !Number.isFinite(f.x)) continue;
      if (f.kind === "bench" && venue.id === "kids") continue; // (the playground keeps its own rainbow benches)
      // (a parasol only where the model's own stood over the place: its canopy, up high; the loungers round it prove nothing)
      if (
        f.kind === "umbrella" &&
        clear({ x: f.x, z: f.z, hx: 0.35, hz: 0.35 }, { minY: 1.6, probe: true }) < 4
      )
        continue;
      // (a bench's plan box lies along z already; `angle` is the plan's turn of it)
      // (by the piece: a canopy wider than its place left its rim behind, and the drinks beside a pole stay)
      let gone = clear(
        {
          x: f.x,
          z: f.z,
          hx: (kind.half?.[0] ?? f.hx) + 0.12,
          hz: (kind.half?.[1] ?? f.hz) + 0.12,
        },
        { whole: 0.35, maxY: 3.6 },
      );
      if (kind.canopy)
        gone += clear(
          { x: f.x, z: f.z, hx: kind.canopy, hz: kind.canopy },
          { whole: 0.35, minY: 1.5, maxY: 3.6 },
        );
      if (gone < ENOUGH) continue;
      // (long things lie along their footprint and face the pool)
      const turn =
        f.hz > f.hx * 1.3 && f.kind !== "lounger"
          ? f.x > 0
            ? -Math.PI / 2
            : Math.PI / 2
          : f.kind === "lounger" && f.hx > f.hz
            ? Math.PI / 2
            : f.kind === "chair"
              ? f.x > 0
                ? -Math.PI / 2
                : Math.PI / 2
              : 0;
      placeThing(w, kind.name, { x: f.x, z: f.z, turn });
    }
    // the bunting's poles, where the model had its own (scene/pool.mjs: a metre outside the pool, near both ends)
    // (a lesson's narrow pool, harbourside.mjs: the model's own went when the wide one was built, and nothing is left there to say so)
    const narrow = !!w.narrowFloor,
      post = (venue.pool?.halfX ?? 0) + 1;
    for (const x of w.bunting && post > 1 && !w.ownFittings ? [-post, post] : [])
      for (const z of [-5.7, 5.7])
        if (clear({ x, z, hx: 0.4, hz: 0.4 }) >= ENOUGH || narrow) placeThing(w, "bunting-pole", { x, z });
    for (const area of LEFTOVERS[venue.id] || []) clear(area, { ...area, fresh: true });
    if (venue.blocks === false || w.ownFittings) return;
    (venue.blockXs || venue.lanes || []).forEach((x, i) => {
      if (clear({ x, z: -9.15, hx: 0.66, hz: 0.62 }) < ENOUGH && !narrow) return;
      placeThing(w, "start-block", { x, z: -9.15 });
      placeSign(
        w,
        { x, z: -9.15 },
        {
          x: -0.56,
          y: 0.55,
          z: 0,
          width: 0.4,
          height: 0.4,
          words: String(i + 1),
          ink: "#174958",
          face: -Math.PI / 2,
        },
      );
    });
  });
}
