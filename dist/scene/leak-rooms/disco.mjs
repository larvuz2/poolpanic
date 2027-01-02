// The Aqua Disco's plant room, dressed (its plan: ../../leak-rooms/disco.mjs; the hooks: top of ../leak-art.mjs): the club's own
// basement (2 January 2027). Upstairs an art-deco nightclub round a pool; down here the same people built the works, and could not
// help themselves: velvet and mirrors, black marble edged with the dance floor's squares, gold pipes, a mirror ball over the
// flood. What is drawn is in disco-shell.mjs, its shaders in disco-glow.mjs, its two doors in disco-door.mjs.
import AQUATIC, { wallLight } from "./aquatic.mjs";
import { wayLights } from "./way-lights.mjs";
import { shell, stands, pipes, lamps, clutter, extra, bed, sync, GOLD, GOLD_DEEP } from "./disco-shell.mjs";
import { deckLeaf, upperDoor, surround, makeRoom } from "./disco-door.mjs";
import { KIND } from "../leak-light.mjs";
import { LEAK_BASE } from "../../leak-plan.mjs";
import { VIS, benchBulb, beaconAt } from "../leak-room-frame.mjs";

const f = (n) => n.toFixed(2);
// The code-built mesh's surfaces: clean enamel, polished gold, wood; nothing rusts down here.
const surfaces = () => `
{
  float kind = floor(vPlantSurf.y + 0.5);
  vec3 room = vPlantP - vec3(${f(LEAK_BASE.x)}, 0.0, ${f(LEAK_BASE.z)});
  vec3 an = abs(plantN);
  vec2 q = an.y > 0.6 ? room.xz : (an.x > an.z ? room.zy : room.xy);
  vec4 n = texture2D(tPlantNoise, q * 0.11);
  if (kind == 0.0) plantAlbedo *= 0.9 + 0.2 * n.g;
  else if (kind == 1.0) { plantAlbedo *= 0.8 + 0.4 * n.g; plantRough = 0.2; }
  else if (kind == 6.0) {
    // (gold: brighter where it turns to the room, as a polished thing is)
    plantAlbedo *= 1.25 + 0.5 * pow(max(1.0 - abs(dot(plantN, normalize(cameraPosition - vPlantP))), 0.0), 2.0) + 0.25 * (n.g - 0.5);
    plantRough = min(plantRough, 0.22);
  }
  else if (kind == 4.0) { vec4 g = texture2D(tPlantNoise, vec2(q.x * 0.9, q.y * 0.09)); plantAlbedo *= 0.75 + 0.55 * g.b; }
}
`;

// The wall lamps, gold sconces: clear of the sign and of the columns.
const WALL_LAMPS = [
  [19.35, 3.1, -7.2],
  [19.35, 3.1, -1.2],
  [19.35, 3.1, 9.9],
  [4.6, 3.1, 10.4],
  [10.2, 3.1, 10.4],
  [15.4, 3.1, 10.4],
  [10.0, 3.1, -10.4],
  [15.4, 3.1, -10.4],
];

// What gold paint and the rails' tube are made of: the engine's rails and pole, gilded.
const gilt = (kit) => ({
  ...kit,
  rod: (a, b, r, color, kind, rough, seg) => kit.rod(a, b, r, color, KIND.steel, 0.22, seg),
  ball: (r, color, x, y, z) => kit.ball(r, color, x, y, z, KIND.steel, 0.2),
});

export default {
  ...AQUATIC,
  id: "disco",
  colours: {
    ...AQUATIC.colours,
    edge: GOLD_DEEP,
    iron: GOLD_DEEP,
    rail: GOLD,
    pole: GOLD,
    hanger: GOLD_DEEP,
    bed: 0x161028,
    machine: { ...AQUATIC.colours.machine, COPPER: 0xd0804a, IRON: 0x8a6a34, BRASS: GOLD },
  },
  kit: surfaces,
  // Violet air, a soft warm key so that wood and the coach keep their own colours, the water's light thrown up blue.
  shade: {
    low: [0.15, 0.09, 0.27],
    high: [0.3, 0.23, 0.46],
    key: [0.46, 0.38, 0.34],
    shaft: [0.55, 0.32, 0.8],
    web: [0.18, 0.5, 1.05],
    rim: [0.17, 0.04, 0.3],
  },
  wallLamps: WALL_LAMPS,
  lights: (plan) => [
    ...WALL_LAMPS.map(wallLight).map(([x, y, z, reach]) => [x, y, z, reach, 2.7, 1.45, 0.55]),
    // (pink from the left, cyan from the right, violet at the far end)
    [8.0, 2.8, -9.0, 8.0, 1.9, 0.08, 1.0],
    [16.0, 2.8, -9.0, 8.0, 1.5, 0.08, 1.25],
    [8.0, 2.8, 9.0, 8.0, 0.05, 1.4, 2.2],
    [16.0, 2.8, 9.0, 8.0, 0.08, 1.0, 2.4],
    [17.5, 3.4, 6.2, 6.0, 1.0, 0.35, 1.8],
    ...wayLights(plan),
  ],
  posts: [
    [15.6, 1.4],
    [15.4, 6.8],
  ],
  duck: [9.6, 0.2],
  drips: [
    [15.6, 4.3, 1.4],
    [8.4, 4.3, 10.3],
    [3.2, 2.75, -2.8],
    [17.2, 5.0, -4.4],
    [9.4, 4.2, -3.0],
  ],
  puffs: (plan) => [
    [plan.spray.x, plan.spray.z, 0.15],
    [plan.tank.minX - 0.3, plan.tank.minZ, 2.6],
    [17.8, 1.2, 2.7],
    [12.2, VIS.minZ + 0.6, 2.8],
  ],
  // Indigo to teal, clear enough to see the dance floor through it, the neon and the lamps drawn down it.
  flood: {
    ...AQUATIC.flood,
    shallow: [0.1, 0.16, 0.45],
    deep: [0.07, 0.06, 0.3],
    sky: [0.2, 0.08, 0.34],
    glint: [1, 0.6, 0.9],
    base: [0.07, 0.08, 0.33],
    low: [0.05, 0.03, 0.22],
    high: [0.04, 0.2, 0.46],
    near: [0.08, 0.34, 0.62],
    crescent: [0.25, 0.5, 0.95],
    web: [0.25, 0.72, 0.95],
    ring: [0.62, 0.82, 1.0],
    alpha: 0.64,
    lamps: (plan) => [
      [7.5, 2.9, VIS.minZ, 1.0, 0.04, 0.5],
      [12.6, 2.9, VIS.minZ, 0.9, 0.04, 0.6],
      [12.6, 2.9, VIS.maxZ, 0.03, 0.7, 1.0],
      [17.6, 2.9, VIS.maxZ, 1.0, 0.05, 0.6],
      [19.4, 2.6, 6.35, 0.9, 0.15, 0.9],
      [19.4, 3.1, -1.2, 1.0, 0.55, 0.12],
      [19.4, 3.1, -7.2, 1.0, 0.55, 0.12],
      [19.4, 2.4, 3.0, 0.05, 0.6, 1.0],
      [...benchBulb(plan.bench), 1.0, 0.6, 0.2],
      [...beaconAt(plan.tank), 1.0, 0.04, 0.02],
    ],
  },
  shell,
  stands,
  rails: (ctx) => AQUATIC.rails({ ...ctx, kit: gilt(ctx.kit) }),
  poles: (ctx) => AQUATIC.poles(ctx),
  pipes,
  lamps,
  clutter,
  extra,
  bed,
  sync,
  door: {
    ...AQUATIC.door,
    sign: null,
    upperSign: null,
    surround,
    room: makeRoom,
    leaf: deckLeaf,
    upper: upperDoor,
    lampAt: [0, 3.42, 0.14],
  },
  // (no lining: the Aqua Disco's own pool has its mirror-ball floor)
  basin: { ...AQUATIC.basin, lining: false },
};
