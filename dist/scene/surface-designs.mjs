// The floor, wall and basin designs of the dressed venues (scene/surface.mjs says what each part means), keyed by the venue's asset
// folder. The camera looks from -x toward +x: up the screen is +x, to the right is +z.
// (the Lazy River's banks: its middle line sampled from spatial.mjs's river, with its half width)
const RIVER_BANKS = [
  [9.12, -17.61, 8.69, -14.3, 3],
  [8.69, -14.3, 7.26, -11.29, 3],
  [7.26, -11.29, 5.26, -8.61, 3],
  [5.26, -8.61, 2.75, -6.4, 3],
  [2.75, -6.4, 0.32, -4.11, 3],
  [0.32, -4.11, -1.88, -1.61, 3],
  [-1.88, -1.61, -2.77, 1.57, 3],
  [-2.77, 1.57, -2, 4.78, 3],
  [-2, 4.78, 0.34, 7.15, 3],
  [0.34, 7.15, 2.98, 9.2, 3],
  [2.98, 9.2, 5.5, 11.35, 3],
  [5.5, 11.35, 6.66, 14.48, 3],
];

export const VENUE_SURFACES = {
  // The Community Pool: honey quarry tiles, bottle-green glazed bricks, a green and cream mosaic round the pool and along the walls,
  // cream coping, medallions of an anchor and a compass (the floor's own paint had them flat).
  club: {
    fallback: {
      deck_tile: 0xd9a26c,
      pool_mosaic: 0x9fd8d8,
      wall_sea: 0x2f8268,
      wall_navy: 0x2a4274,
      wall_cream: 0xf0e2bc,
      plaster: 0xf2e6cc,
      timber: 0x9a5f34,
    },
    sets: {
      deck_tile: "quarry",
      pool_mosaic: "pool_aqua",
      wall_sea: "brick_green",
      wall_navy: "brick_navy",
      wall_cream: "brick_cream",
      plaster: "plaster",
      timber: "timber",
    },
    bandSets: ["mosaic_harbour", "coping"],
    bands: [
      { around: "pool", from: 0.36, width: 0.38, set: 0 },
      { around: "pool", from: -0.02, width: 0.38, set: 1 },
      { around: [0, -1.6, 14.7, 15.1], from: -1.15, width: 0.45, set: 0 },
      { around: "pool", from: 1.02, width: 0.17, set: 2 }, // (the navy line round the pool)
    ],
    decals: {
      file: "decals_club",
      cols: 2,
      rows: 1,
      list: [
        { x: -7.53, z: -1.64, w: 1.94, h: 1.94, cell: 0 },
        { x: 0, z: 11.07, w: 2.54, h: 2.54, cell: 1 },
      ],
    },
    wet: {
      boxes: "pool",
      spots: [
        [-5.4, 5, 0.5],
        [5.4, -4.1, 0.5],
        [-3.2, -8.9, 0.55],
        [0, -8.9, 0.55],
        [3.2, -8.9, 0.55],
      ],
    },
  },
  // Splash Park: honey travertine, a cobalt and lemon majolica framing the pool, warm stucco, glazed teak.
  splash: {
    dropped: [
      "travertine",
      "glass_mosaic",
      "mosaic_band",
      "stucco",
      "teak",
      "cobble",
      "hedge",
      "groundcover",
    ],
    fallback: {
      travertine: 0xe6d3ac,
      glass_mosaic: 0x8fd4d8,
      mosaic_band: 0x3c6cb0,
      stucco: 0xf2e6cc,
      teak: 0xa8703f,
      cobble: 0xc4ae88,
      hedge: 0x3f7a34,
      groundcover: 0x6a8f3a,
    },
    sets: {
      travertine: "travertine",
      glass_mosaic: "pool_aqua",
      mosaic_band: "majolica",
      stucco: "stucco_warm",
      teak: "teak",
      cobble: "stone_blocks",
      hedge: "hedge",
      groundcover: "lawn",
    },
    bandSets: ["mosaic_cobalt_lemon", "coping"],
    bands: [{ around: "pool", from: 0.72, width: 0.7, set: 0 }],
    wet: {
      boxes: "pool",
      min: 0.7,
      max: 2.1, // (the band and the gutter take the first metre and a half)
      spots: [
        [-8.6, 5, 0.5],
        [8.6, -4.1, 0.5],
        [-6.4, -8.9, 0.6],
        [-3.2, -8.9, 0.6],
        [0, -8.9, 0.6],
        [3.2, -8.9, 0.6],
        [6.4, -8.9, 0.6],
      ],
    },
  },
  // The Sunset Lagoon: teak boards in panels bound with rope, a carved band framing the pool, a turtle inlaid where the coach
  // walks, a brass compass at the far end, woven mats at the doors, thatch and bamboo tones on the walls.
  lagoon: {
    sets: {
      boardwalk: "teak_deck",
      teak: "teak",
      glass_mosaic: "pool_aqua",
      mosaic_band: "stone_blocks",
      thatch: "thatch",
      sand: "sand",
      hedge: "hedge",
    },
    bandSets: ["carved_band", "coping"],
    bands: [{ around: "pool", from: 0.72, width: 0.7, set: 0 }],
    strips: [
      // (cross-boards between the fields of planks)
      ...[-11.8, -4.0, 4.0, 11.4].map((z) => ({
        x: -13.4,
        z,
        hx: 3.6,
        hz: 0.16,
        colour: "#6a4128",
        rough: 0.32,
      })),
      ...[-11.8, -4.0, 4.0, 11.4].map((z) => ({
        x: 13.6,
        z,
        hx: 3.6,
        hz: 0.16,
        colour: "#6a4128",
        rough: 0.32,
      })),
      { x: -9.95, z: -2, hx: 0.17, hz: 13, colour: "#6a4128", rough: 0.32 },
      { x: 9.95, z: -2, hx: 0.17, hz: 13, colour: "#6a4128", rough: 0.32 },
      // (a worn path from the changing rooms)
      { x: -11.3, z: -9, hx: 0.9, hz: 5, colour: "#c9a070", alpha: 0.16, soft: 0.9 },
    ],
    decals: {
      file: "decals_lagoon",
      cols: 2,
      rows: 1,
      list: [
        { x: -11.0, z: 3.6, w: 2.5, h: 2.5, cell: 0, rough: 0.4 },
        { x: 0, z: 11.2, w: 2.4, h: 2.4, cell: 1 },
      ],
    },
    wet: {
      boxes: "pool",
      min: 0.8,
      max: 2.1,
      spots: [
        [-8.6, 5, 0.5],
        [8.6, -4.1, 0.5],
        [-6.4, -8.9, 0.6],
        [0, -8.9, 0.6],
        [6.4, -8.9, 0.6],
      ],
    },
  },
  // The Aquatic Centre: glossy porcelain, navy and ice-blue bands leading to the lanes, the club's crest inlaid, a wave mosaic
  // framing the pool, thin red and yellow lines.
  aquatic: {
    sets: {
      deck: "porcelain_warm",
      glass_mosaic: "pool_aqua",
      walltile: "porcelain_ice",
      rubberfloor: "rubber",
      teak: "teak",
      mosaic_band: "porcelain_ice",
    },
    bandSets: ["mosaic_blue", "coping"],
    bands: [
      { around: "pool", from: 0.72, width: 0.75, set: 0 },
      { around: [0, -1.9, 14.7, 15.4], from: -1.2, width: 0.45, set: 0 }, // (along the walls)
    ],
    strips: [
      // (thin grey-blue lanes across the whole deck)
      ...[-6.4, -3.2, 0, 3.2, 6.4].flatMap((z) => [
        { x: -12.4, z, hx: 2.8, hz: 0.1, colour: "#7d9cbc", rough: 0.12 },
        { x: 12.4, z, hx: 2.8, hz: 0.1, colour: "#7d9cbc", rough: 0.12 },
      ]),
      { x: 0, z: -11.6, hx: 9.6, hz: 0.1, colour: "#7d9cbc", rough: 0.12 },
      { x: 0, z: 11.6, hx: 9.6, hz: 0.1, colour: "#7d9cbc", rough: 0.12 },
      { x: -9.75, z: 0, hx: 0.05, hz: 8.6, colour: "#c8433c", rough: 0.15 },
    ],
    decals: {
      file: "decals_aquatic",
      cols: 1,
      rows: 1,
      list: [{ x: -11.5, z: 4.6, w: 2.6, h: 2.6, cell: 0, rough: 0.14 }],
    },
    wet: {
      boxes: "pool",
      min: 0.8,
      max: 2.2,
      spots: [
        [-8.6, 5, 0.5],
        [8.6, -4.1, 0.5],
        [-6.4, -8.9, 0.6],
        [-3.2, -8.9, 0.6],
        [0, -8.9, 0.6],
        [3.2, -8.9, 0.6],
        [6.4, -8.9, 0.6],
      ],
    },
  },
  // The Aqua Disco: a black mirror glass floor with brass joints, squares lit from below to the beat, a deco mosaic with brass
  // lines round the pool.
  disco: {
    sets: {
      glassfloor: "disco_glass",
      glass_mosaic: "pool_aqua",
      mosaic_band: "marble_black",
    },
    bandSets: ["mosaic_copper", "coping"],
    bands: [{ around: "pool", from: 0.72, width: 0.75, set: 0 }],
    // (brass inlay lines framing the mosaic, and along the floor's edges)
    strips: [
      ...[0.68, 1.56].flatMap((d) => [
        { x: -(6.6 + d), z: 0, hx: 0.04, hz: 8.3 + d, colour: "#d9a94a", rough: 0.2 },
        { x: 6.6 + d, z: 0, hx: 0.04, hz: 8.3 + d, colour: "#d9a94a", rough: 0.2 },
        { x: 0, z: -(8.3 + d), hx: 6.6 + d, hz: 0.04, colour: "#d9a94a", rough: 0.2 },
        { x: 0, z: 8.3 + d, hx: 6.6 + d, hz: 0.04, colour: "#d9a94a", rough: 0.2 },
      ]),
    ],
    mirror: 0.12,
    lights: { cell: 0.5, share: 0.92, colours: ["#ff2fae", "#20d8ff", "#7a4cff", "#ffb82e"] },
    wet: { boxes: "pool", min: 0.8, max: 1.9 },
  },
  // The Kids Pool: soft-play rubber with big inlaid pictures, a wave mosaic framing the pool.
  kids: {
    sets: {
      rubber: "rubber_panels",
      glass_mosaic: "pool_aqua",
      mosaic_band: "mosaic_scroll",
      hedge: "hedge",
      groundcover: "lawn",
    },
    untint: { rubber: "#feebc8" },
    bandSets: ["mosaic_scroll", "coping"],
    bands: [{ around: "pool", from: 0.5, width: 0.75, set: 0 }],
    decals: {
      file: "decals_kids",
      cols: 4,
      rows: 2,
      list: [
        { x: 1.6, z: -10.6, w: 19, h: 2.6, cell: 0, span: 4, rot: 1, rough: 0.6 },
        { x: -7.7, z: -3.4, w: 2.7, h: 2.7, cell: 4, rough: 0.6 },
        { x: -7.7, z: 4.2, w: 2.4, h: 2.4, cell: 5, rough: 0.6 },
        { x: 10.4, z: 5.6, w: 3.0, h: 3.0, cell: 6, rough: 0.6 },
        { x: 10.0, z: -4.4, w: 3.2, h: 3.2, cell: 7, rough: 0.6 },
      ],
    },
    wet: {
      boxes: "pool",
      min: 0.9,
      max: 2.2,
      spots: [
        [-5.4, 0, 0.7],
        [5.4, 0, 0.7],
      ],
    },
  },
  // Senior Aqua Fit: warm travertine, an emerald and gold mosaic round the pool and along the walls, a black line outside it, a
  // worn path from the glass doors.
  "senior-club": {
    sets: {
      travertine: "travertine",
      marble: "marble_cream",
      mosaic_band: "mosaic_emerald_gold",
      stucco: "stucco_warm",
      brick: "brick",
      teak: "timber",
      hedge: "hedge",
      groundcover: "lawn",
    },
    bandSets: ["mosaic_emerald_gold", "coping"],
    bands: [
      { around: "pool", from: 0.62, width: 0.62, set: 0 },
      { around: [0, -1.35, 15.5, 15.35], from: -1.05, width: 0.5, set: 0 }, // (along the walls)
    ],
    strips: [
      ...[1.4, 0.56].flatMap((d) => [
        { x: -(6.6 + d), z: 0, hx: 0.05, hz: 8.3 + d, colour: "#141a18", rough: 0.15 },
        { x: 6.6 + d, z: 0, hx: 0.05, hz: 8.3 + d, colour: "#141a18", rough: 0.15 },
        { x: 0, z: -(8.3 + d), hx: 6.6 + d, hz: 0.05, colour: "#141a18", rough: 0.15 },
        { x: 0, z: 8.3 + d, hx: 6.6 + d, hz: 0.05, colour: "#141a18", rough: 0.15 },
      ]),
      { x: -10.5, z: -8, hx: 0.8, hz: 5.5, colour: "#f1e0bb", alpha: 0.3, soft: 0.9 },
    ],
    wet: {
      boxes: "pool",
      spots: [
        [-6.8, 5, 0.55],
        [6.8, -4.1, 0.55],
        [-6.8, -6, 0.5],
      ],
    },
  },
  // The Jumping Pool: warm limestone, a green and gold key pattern round the pool and round the terrace, two rosettes on the far side.
  "dive-club": {
    sets: {
      travertine: "travertine_big",
      marble: "coping",
      mosaic: "pool_aqua",
      stucco: "stucco_warm",
      teak: "teak",
      lawn: "lawn",
      hedge: "hedge",
      rooftile: "roof_tiles",
      awning: "canvas_stripes",
      linen: "towelling",
    },
    untint: {},
    bandSets: ["mosaic_key", "coping"],
    bands: [
      { around: "pool", from: 0.55, width: 0.6, set: 0 },
      { around: [1.85, 0, 12.35, 16.6], from: -1.0, width: 0.55, set: 0 }, // (round the terrace, inside the hedge)
    ],
    decals: {
      file: "decals_dive",
      cols: 1,
      rows: 1,
      list: [
        { x: 9.8, z: -4.6, w: 2.8, h: 2.8, cell: 0, rough: 0.25 },
        { x: 9.8, z: 4.6, w: 2.8, h: 2.8, cell: 0, rough: 0.25 },
      ],
    },
    wet: {
      boxes: [
        [0, 0, 5.6, 8.0],
        [-8.4, -3.0, 1.1, 2.1],
      ],
      spots: [
        [-6.0, 0, 0.5],
        [6.0, 0, 0.5],
        [0, -9, 0.8],
        [0, 9, 0.8],
      ],
    },
  },
  // The Grand Gala Arena: cream and black marble with gold joints, a lapis border with gold lines round the pool, gilt rosettes.
  "arena-club": {
    sets: {
      terrazzo: "marble_grid",
      marble: "marble_cream",
      nero: "marble_black",
      mosaic: "pool_aqua",
      velvet: "velvet",
      goldleaf: "brass",
    },
    untint: { terrazzo: "#e2d6bc", velvet: "#f0ece7" },
    bandSets: ["mosaic_lapis_gold", "coping"],
    bands: [
      { around: "pool", from: 0.72, width: 0.8, set: 0 },
      { around: [0.35, -1.9, 16.65, 15.4], from: -1.1, width: 0.45, set: 0 },
    ],
    strips: [
      ...[0.66, 1.62].flatMap((d) => [
        { x: -(8.2 + d), z: 0, hx: 0.05, hz: 8.3 + d, colour: "#d6a840", rough: 0.18 },
        { x: 8.2 + d, z: 0, hx: 0.05, hz: 8.3 + d, colour: "#d6a840", rough: 0.18 },
        { x: 0, z: -(8.3 + d), hx: 8.2 + d, hz: 0.05, colour: "#d6a840", rough: 0.18 },
        { x: 0, z: 8.3 + d, hx: 8.2 + d, hz: 0.05, colour: "#d6a840", rough: 0.18 },
      ]),
    ],
    decals: {
      file: "decals_arena",
      cols: 1,
      rows: 1,
      list: [
        { x: -11.7, z: 3.8, w: 3.0, h: 3.0, cell: 0, rough: 0.1 },
        { x: 11.8, z: 0, w: 3.0, h: 3.0, cell: 0, rough: 0.1 },
      ],
    },
    mirror: 0.05,
    wet: {
      boxes: "pool",
      min: 0.8,
      max: 2.0,
      spots: [
        [-8.6, 5, 0.5],
        [8.6, -4.1, 0.5],
        [-6.4, -8.9, 0.6],
        [0, -8.9, 0.6],
        [6.4, -8.9, 0.6],
      ],
    },
  },
  // The Cruise Ship: gleaming caulked teak, a lapis and gold mosaic round the pool, a brass compass and a painted shuffleboard.
  // (the pool sits off the ship's middle: water from x -3.4 to 10.2)
  "cruise-club": {
    sets: { teak: "teak_deck", canvas: "canvas_stripes", mahogany: "timber", paint: "painted_steel" },
    untint: {},
    bandSets: ["mosaic_lapis_gold", "coping"],
    bands: [{ around: [3.4, 0, 6.8, 8.3], from: 0.7, width: 0.7, set: 0 }],
    strips: [
      // (the shuffleboard court: two lines, the scoring triangle's sides as bars)
      { x: -10.6, z: -6.6, hx: 0.05, hz: 3.2, colour: "#f4ead2", rough: 0.35 },
      { x: -8.8, z: -6.6, hx: 0.05, hz: 3.2, colour: "#f4ead2", rough: 0.35 },
      ...[-9.7, -8.6, -5.4, -4.3].map((z) => ({
        x: -9.7,
        z,
        hx: 0.9,
        hz: 0.05,
        colour: "#f4ead2",
        rough: 0.35,
      })),
      { x: -9.7, z: -9.15, hx: 0.9, hz: 0.5, colour: "#b9452f", alpha: 0.7, rough: 0.35 },
      { x: -9.7, z: -3.85, hx: 0.9, hz: 0.4, colour: "#1f4f86", alpha: 0.7, rough: 0.35 },
      // (brass lines round the mosaic)
      { x: -4.85, z: 0, hx: 0.04, hz: 9.8, colour: "#d6a840", rough: 0.15 },
      { x: 11.65, z: 0, hx: 0.04, hz: 9.8, colour: "#d6a840", rough: 0.15 },
    ],
    decals: {
      file: "decals_cruise",
      cols: 1,
      rows: 1,
      list: [{ x: -6.6, z: 4.8, w: 2.4, h: 2.4, cell: 0, rough: 0.2 }],
    },
    wet: {
      boxes: [[3.4, 0, 6.8, 8.3]],
      spots: [
        [-3.6, 5, 0.5],
        [-3.6, -5, 0.5],
        [10.4, 0, 0.8],
      ],
    },
  },
  // The Rooftop Pool: glossy teak and pale stone with a brass line, the deck by the pool wet and mirroring the sky.
  "roof-club": {
    sets: {
      teak: "teak_deck",
      travertine: "marble_cream",
      mosaic: "pool_aqua",
      linen: "towelling",
      rattan: "thatch",
      marble: "marble_cream",
    },
    untint: {},
    bandSets: ["mosaic_lapis_gold", "coping"],
    strips: [
      { x: -5.0, z: 0, hx: 0.05, hz: 11.8, colour: "#d6a840", rough: 0.12 },
      { x: 0, z: -11.8, hx: 5.0, hz: 0.05, colour: "#d6a840", rough: 0.12 },
      { x: 0, z: 11.8, hx: 5.0, hz: 0.05, colour: "#d6a840", rough: 0.12 },
    ],
    wet: {
      boxes: [[0, 0, 3.7, 10.5]],
      min: 0.8,
      max: 2.0,
      spots: [
        [-3.9, -6, 0.6],
        [-3.9, 6, 0.6],
        [0, -11, 0.6],
        [0, 11, 0.6],
      ],
    },
  },
  // The Lazy River: sandstone flags with moss in their joints, two carved idol flags, the banks wet.
  "river-club": {
    sets: { sandstone: "herringbone", planks: "teak", bamboo: "bamboo", thatch: "thatch", hedge: "hedge" },
    // (the worn way from the gate to the docks)
    strips: [
      { x: -9.4, z: -3.5, hx: 1.0, hz: 6.5, colour: "#d9c39a", alpha: 0.3, soft: 1.1 },
      // (moss only along the walls)
      { x: -15.2, z: -1.5, hx: 0.7, hz: 16, colour: "#5f7a2e", alpha: 0.45, soft: 1.0 },
      { x: 15.2, z: -1.5, hx: 0.7, hz: 16, colour: "#5f7a2e", alpha: 0.45, soft: 1.0 },
      { x: 0, z: -16.7, hx: 15.2, hz: 0.7, colour: "#5f7a2e", alpha: 0.45, soft: 1.0 },
      { x: 0, z: 13.6, hx: 15.2, hz: 0.7, colour: "#5f7a2e", alpha: 0.45, soft: 1.0 },
    ],
    decals: {
      file: "decals_river",
      cols: 2,
      rows: 1,
      list: [
        { x: -10.6, z: 5.4, w: 1.9, h: 1.9, cell: 0, rough: 0.6 },
        { x: -10.6, z: -5.2, w: 1.9, h: 1.9, cell: 0, rot: 1, rough: 0.6 },
        { x: 10.8, z: -5.0, w: 1.9, h: 1.9, cell: 0, rough: 0.6 },
      ],
    },
    wet: {
      // (the river's middle line, sampled: spatial.mjs RIVER_SPEC)
      segments: RIVER_BANKS,
      min: 0.5,
      max: 1.5,
      spots: [
        [-2.84, -5.96, 0.7],
        [2.39, -10.75, 0.7],
      ],
    },
  },
  // The Mountain Hot Springs: ice-glazed flagstones with a blue sheen that mirrors the lanterns, wet round each spring.
  "onsen-club": {
    sets: {
      flagstone: "ice_flags",
      hinoki: "teak",
      timber: "timber",
      plaster: "plaster",
    },
    mirror: 0.03,
    wet: {
      ellipses: [
        [-6.2, -1.6, 3.2, 3.7],
        [-5.6, 8.2, 2.9, 3.2],
        [5.6, -2.4, 3.3, 3.7],
        [6.0, 8.0, 2.6, 2.8],
      ],
      min: 0.5,
      max: 1.3,
    },
  },
  // The Wave Pool: cream terrazzo with brass lines and sunburst medallions, rippled sand, wet where the waves run up it.
  "wave-club": {
    sets: {
      pavers: "terrazzo_surf",
      sand: "sand",
      glass_mosaic: "pool_aqua",
      stucco: "stucco_warm",
      teak: "teak",
      boardwalk: "teak_deck",
      thatch: "thatch",
    },
    // (sunburst bands in coral and teal between brass lines, round the basin's ends and along the plaza's walls)
    bandSets: ["mosaic_surf", "coping"],
    bands: [
      // (the far end and the sides only: the rectangle runs far off past the beach)
      { around: [-20, 0, 27.2, 9.4], from: 0.55, width: 0.62, set: 0 },
      { around: [0, -6.2, 15.2, 19.8], from: -1.25, width: 0.6, set: 0 },
    ],
    strips: [
      ...[-12.6, -16.4].map((z) => ({ x: 0, z, hx: 14, hz: 0.04, colour: "#c99a45", rough: 0.2 })),
      { x: 0, z: 11.9, hx: 14, hz: 0.04, colour: "#c99a45", rough: 0.2 },
    ],
    decals: {
      file: "decals_wave",
      cols: 1,
      rows: 1,
      list: [
        { x: -3.4, z: -12.0, w: 3.2, h: 3.2, cell: 0, rough: 0.2 },
        { x: 4.6, z: -13.8, w: 2.4, h: 2.4, cell: 0, rough: 0.2 },
        { x: -1.0, z: 11.6, w: 2.4, h: 2.4, cell: 0, rough: 0.2 },
      ],
    },
    wet: {
      boxes: [[0, 0, 7.2, 9.4]],
      shore: [-7.2, 9.4],
      min: 0.5,
      max: 1.3,
    },
  },
};
