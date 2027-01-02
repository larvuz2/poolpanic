// Presentation layer: builds a venue with Three.js and mirrors simulation state every frame. Rendering never
// advances gameplay; cosmetic motion (bobbing, flapping, wagging) never feeds back into the simulation.
import { arrange, carried } from "./scene/parts.mjs";
import { StationHand, HAND } from "./scene/station-drag.mjs";
import { clearShade } from "./scene/floor-shade.mjs";
import { LooseProps } from "./scene/loose.mjs";
import { planCinematic, cinematicAt, COACH_SHOTS, FADE_OUT } from "./scene/intro-cinematic.mjs";
import { buildMopStation } from "./scene/wet-view.mjs";
import {
  buildMassageTable,
  poseMassageGuest,
  classicMassagePose,
  stepObject,
} from "./scene/massage-view.mjs";
import { THREE, SceneKit, COLORS, disposeScene, arrivals, letterFont } from "./scene/kit.mjs";
import {
  Picture,
  pictureSupported,
  DEFAULT_POST,
  skyDome,
  sunPatches,
  floorGlows,
  tidyShadows,
  cheapShadows,
} from "./scene/picture.mjs";
import { gradeFor } from "./scene/grades.mjs";
import { cheapOf } from "./gfx.mjs";
import { liteSurface } from "./scene/surface.mjs";
import { strip, setStrip } from "./scene/trial.mjs";
import { lookBefore } from "./scene/look.mjs";
import { splashWater } from "./scene/water.mjs";
import { Effects, observeShift, riseColumn, placeFill, placeRim } from "./scene/effects.mjs";
import { glowTexture, gradientTexture } from "./scene/textures.mjs";
import { buildClub } from "./scene/club.mjs";
import { harbourReady } from "./scene/harbourside.mjs";
import { splashReady, SPLASH_LOOKS } from "./scene/splashpark.mjs";
import { kidsReady, KIDS_LOOKS } from "./scene/kidspool.mjs";
import { lagoonClubReady } from "./scene/lagoonclub.mjs";
import { discoClubReady, DISCO_LOOKS } from "./scene/discoclub.mjs";
import { aquaticClubReady, AQUATIC_LOOKS } from "./scene/aquaticclub.mjs";
import { onsenClubReady, ONSEN_LOOKS } from "./scene/onsenclub.mjs";
import { waveClubReady, WAVE_LOOKS } from "./scene/waveclub.mjs";
import { seniorClubReady, SENIOR_LOOKS } from "./scene/seniorclub.mjs";
import { riverClubReady, RIVER_LOOKS } from "./scene/riverclub.mjs";
import { cruiseClubReady, CRUISE_LOOKS } from "./scene/cruiseclub.mjs";
import { roofClubReady, ROOF_LOOKS } from "./scene/roofclub.mjs";
import { diveClubReady, DIVE_LOOKS } from "./scene/diveclub.mjs";
import { arenaClubReady, ARENA_LOOKS } from "./scene/arenaclub.mjs";
import { buildResort } from "./scene/resort.mjs";
import { buildLagoon } from "./scene/lagoon.mjs";
import { buildArena } from "./scene/arena.mjs";
import { buildAquatic } from "./scene/aquatic.mjs";
import { buildDisco } from "./scene/disco.mjs";
import { buildKids } from "./scene/kids.mjs";
import { buildSenior } from "./scene/senior.mjs";
import { buildRiver } from "./scene/river.mjs";
import { riverPose, tubeObject } from "./scene/river-view.mjs";
import { buildBeach } from "./scene/beach.mjs";
import { buildWave } from "./scene/wave.mjs";
import { wavePose } from "./scene/wave-view.mjs";
import { buildRooftop } from "./scene/rooftop.mjs";
import { buildCruise, cruisePose } from "./scene/cruise.mjs";
import { buildOnsen } from "./scene/onsen.mjs";
import { buildDive } from "./scene/dive.mjs";
import { divePose } from "./scene/dive-view.mjs";
import { onsenPose } from "./scene/onsen-view.mjs";
import { SOAK } from "./onsen.mjs";
import { carriedModel, propModel, propReady, loadProp, propAsked, CARRY_HD } from "./scene/prop-models.mjs";
import { furnish } from "./scene/furniture.mjs";
import { buildDoorways } from "./scene/doorways.mjs";
import { itemGlow, GLOW } from "./scene/item-glow.mjs";
import { HandsView } from "./scene/hands-view.mjs";
import { away } from "./hands.mjs";
import { roofPose, roofFloorAt } from "./scene/roof-view.mjs";
import { surfaceAt } from "./waves.mjs";
import { seatState, seated, syncWheelchairs, clearWheelchairs, stockChairs } from "./scene/senior-view.mjs";
import { Sky, SCENERY, backdrop } from "./scene/sky.mjs";
import { windUniforms } from "./scene/geom.mjs";
import { dayLook, moodLook, DAY_TIMES } from "./scene/daylight.mjs";
import { character, fillClassic } from "./scene/actors.mjs";
import {
  attachCoachModel,
  dropCoachModel,
  planIntro,
  introAt,
  activeChoice,
  coachMood,
  crewModelReady,
  HEAVY_JOBS,
  liftCarry,
  liftClassic,
} from "./scene/coach-model.mjs";
import {
  attachSwimmerModel,
  dropSwimmerModel,
  setQueasy,
  stockRigs,
  modelWanted,
} from "./scene/swimmer-models.mjs";
import { stockDog } from "./scene/dog-model.mjs";
import { stockKaren } from "./scene/karen-view.mjs";
import {
  finsObject,
  lifeRingObject,
  skimmerObject,
  pooObject,
  bucket,
  gogglesObject,
} from "./scene/props.mjs";
import { IncidentView } from "./scene/incident-view.mjs";
import { buildLeakRoom, syncLeak, poseCoachBelow, swimmerDrop } from "./scene/leak-view.mjs";
import { LEAK_BASE, belowAhead, belowRig, BELOW_CAM } from "./leak-plan.mjs";
import { annoyPose } from "./scene/karen-view.mjs";
import { readTuning } from "./tuning.mjs";
import { coachInfo } from "./crew.mjs";
import { CoachCam, COACH_CAM } from "./scene/coach-cam.mjs";
import { NearEye, TagCover } from "./scene/near-eye.mjs";
import { waitingInWater, heldInWater } from "./rescue.mjs";
import { bumpLean } from "./deck-physics.mjs";
import { CLUB, doorOpening } from "./spatial.mjs";
import { danceAt } from "./dance.mjs";
import { guidanceState, cuePulse } from "./guidance.mjs";

// Lighting moods. Indoor keeps the original warm hall; resort levels choose day, sunset or night.
export const LIGHTING = {
  indoor: {
    background: 0x537e7b,
    exposure: 0.95,
    hemi: [0xcfe3e0, 0x80654d, 1.2],
    sun: [0xffd6a0, 2.45, [-12, 27, 10]],
    fill: [0x8fc3cb, 0.6, [15, 15, -18]],
    env: 0.55,
    envColors: ["#d8efe9", "#b9d5cc", "#a17c5e"],
    fog: [0x537e7b, 50, 125],
    water: { shallow: [0.2, 0.8, 0.84], deep: [0.09, 0.69, 0.79] },
    glow: 0,
  },
  day: {
    background: 0x8fd0e6,
    exposure: 0.97,
    hemi: [0xd4f1ff, 0xb08a60, 1.0],
    sun: [0xfff0d0, 2.6, [-16, 30, 6]],
    fill: [0x9fd8ea, 0.55, [14, 16, -16]],
    env: 0.7,
    envColors: ["#bfe7f7", "#e9f3ea", "#c9a57d"],
    fog: [0x9fd6e3, 55, 135],
    water: {
      shallow: [0.34, 0.86, 0.88],
      deep: [0.05, 0.56, 0.72],
      sky: [0.72, 0.92, 0.98],
      glint: [1, 0.97, 0.88],
    },
    glow: 0,
    sky: [
      [0, "#5fb4dd"],
      [0.55, "#a9dff0"],
      [1, "#f4ecd0"],
    ],
  },
  sunset: {
    background: 0xf2b27f,
    exposure: 0.98,
    hemi: [0xffd2b3, 0x7d5f63, 1.05],
    sun: [0xffb877, 2.7, [-24, 14, 12]],
    fill: [0x9e8fd6, 0.6, [14, 12, -18]],
    env: 0.65,
    envColors: ["#f7b995", "#f3d7b8", "#8f6a58"],
    fog: [0xe9a986, 50, 130],
    water: {
      shallow: [0.3, 0.8, 0.82],
      deep: [0.05, 0.47, 0.64],
      sky: [1, 0.74, 0.58],
      glint: [1, 0.82, 0.56],
      glow: 0.25,
    },
    glow: 0.15,
    sky: [
      [0, "#6b77c2"],
      [0.45, "#f09b7a"],
      [0.8, "#ffd08a"],
      [1, "#ffe9c2"],
    ],
  },
  night: {
    background: 0x1a2440,
    exposure: 1.05,
    hemi: [0x6878b8, 0x2e2a3c, 0.92],
    sun: [0x9fb6ff, 1.1, [-10, 24, 14]],
    fill: [0x5578c4, 0.35, [14, 14, -16]],
    env: 0.35,
    envColors: ["#27335a", "#3b4a73", "#2b2531"],
    fog: [0x1c2744, 45, 120],
    water: {
      shallow: [0.18, 0.72, 0.86],
      deep: [0.04, 0.4, 0.66],
      sky: [0.26, 0.34, 0.58],
      glint: [0.8, 0.88, 1],
      glow: 1,
    },
    glow: 1,
    sky: [
      [0, "#0e1631"],
      [0.6, "#233562"],
      [1, "#48507a"],
    ],
  },
};

// The Community Pool as the Harbourside Community Swim Club (scene/harbourside.mjs), late afternoon: a low golden sun through the
// long window wall and the skylight (+x, the top of the view), whose patches fall across the deck and the pool, the rest of the
// hall in a warm bounce (the hemisphere's ground the sand of the deck); the water clear over its mosaic, glinting toward the sun.
LIGHTING.harbour = {
  background: 0xd7e4e2,
  exposure: 0.96,
  hemi: [0xffeedb, 0x7d5f44, 0.74],
  sun: [0xffbf7a, 3.7, [25.2, 21.7, 11.9]],
  fill: [0xbcd6e4, 0.24, [-16, 14, -8]],
  env: 0.52,
  envColors: ["#f3e4cc", "#e2cfb2", "#8f6c4c"],
  fog: [0xe4d4ba, 80, 200],
  water: {
    shallow: [0.28, 0.76, 0.78],
    deep: [0.04, 0.42, 0.54],
    sky: [0.92, 0.86, 0.76],
    glint: [0.7, 0.58, 0.4],
    glow: 0,
    clarity: 0.5,
  },
  glow: 0,
  sky: [
    [0, "#86b8d8"],
    [0.55, "#f2dab4"],
    [1, "#ffd18e"],
  ],
};

// Open-air moods that ride the shared time-of-day scale (scene/daylight.mjs). A shift may also slide along that scale
// (`config.daylight`) and meet a storm, so the sky, light, fog, water and lamps all move together.
for (const name of ["golden", "dusk"]) LIGHTING[name] = dayLook(DAY_TIMES[name]);
// The Grand Gala arena: warm spotlights over a dark hall, pink fill from the crowd, glowing pool lamps.
LIGHTING.gala = {
  background: 0x2a2038,
  exposure: 1,
  hemi: [0xfff0dc, 0x3a2b3c, 1.05],
  sun: [0xfff0d8, 2.3, [-14, 30, 8]],
  fill: [0xff9ec0, 0.6, [14, 14, -16]],
  env: 0.6,
  envColors: ["#f6e6d0", "#d8b898", "#4a3a44"],
  fog: [0x2a2038, 70, 170],
  water: {
    shallow: [0.24, 0.82, 0.88],
    deep: [0.06, 0.6, 0.78],
    sky: [0.9, 0.75, 0.6],
    glint: [1, 0.9, 0.75],
    glow: 0.7,
  },
  glow: 0.6,
};

// The Aquatic Centre: cool daylight through glass walls on white and blue, the underwater lamps of a racing pool lit.
LIGHTING.aquatic = {
  background: 0x24425c,
  exposure: 1.02,
  hemi: [0xeef7ff, 0x5b6b7a, 1.15],
  sun: [0xf6fbff, 2.45, [-12, 30, 8]],
  fill: [0xa6d8ff, 0.6, [14, 15, -16]],
  env: 0.7,
  envColors: ["#f2f9ff", "#d2e5f1", "#5f7183"],
  fog: [0x24425c, 70, 170],
  water: {
    shallow: [0.2, 0.74, 0.95],
    deep: [0.03, 0.4, 0.78],
    sky: [0.86, 0.94, 1],
    glint: [1, 1, 1],
    glow: 0.4,
  },
  glow: 0.3,
};

// The Aqua Disco: a dark party hall, its light from the moving heads, the LEDs and the glowing water (scene/disco.mjs).
LIGHTING.disco = {
  background: 0x120a22,
  exposure: 1.05,
  hemi: [0xb3a6ff, 0x3a2050, 1.0],
  sun: [0xe8dcff, 1.7, [-12, 30, 8]],
  fill: [0xff5fc4, 0.8, [14, 14, -16]],
  env: 0.45,
  envColors: ["#4a3a8a", "#6a3a7a", "#1a1028"],
  fog: [0x120a22, 60, 150],
  water: {
    shallow: [0.16, 0.72, 0.95],
    deep: [0.06, 0.32, 0.75],
    sky: [0.65, 0.45, 0.95],
    glint: [1, 0.85, 1],
    glow: 1,
  },
  glow: 1,
};

// Senior Aqua Fit: a glass conservatory in the late afternoon. A low golden sun through the far end's glass (scene/senior.mjs,
// `SUN`), warm cream bounce off the travertine, a cool fill from the garden side, the spa-green water lit softly from within.
LIGHTING.senior = {
  background: 0x6f8b6c,
  exposure: 1.02,
  hemi: [0xfff1dc, 0x8a7458, 1.05],
  sun: [0xffcf8f, 2.85, [-6 * 1.35, 15 * 1.35, 21 * 1.35]],
  fill: [0xbcd3f0, 0.55, [-16, 14, -10]],
  env: 0.8,
  envColors: ["#fff4de", "#f0e0c2", "#8a7656"],
  fog: [0x9fb38f, 75, 210],
  water: {
    shallow: [0.3, 0.86, 0.84],
    deep: [0.03, 0.46, 0.55],
    sky: [1, 0.9, 0.76],
    glint: [1, 0.9, 0.7],
    glow: 0.35,
    clarity: 0.55, // (clear water: the fan mosaic on the floor shows through, until it gets dirty)
  },
  glow: 0.25,
};

// The Lazy River: a jungle in the late morning. Sunlight through the canopy (a warm key, green bounce from below), a soft green
// haze in the distance, the river's water clear and green-blue over a sandy bed (scene/river.mjs).
LIGHTING.river = {
  background: 0x8fd0c0,
  exposure: 0.98,
  hemi: [0xe6f6dc, 0x5f7f3c, 1.05],
  sun: [0xfff0cc, 2.7, [-14, 30, 9]],
  fill: [0xa6e0c4, 0.55, [14, 16, -16]],
  env: 0.7,
  envColors: ["#d2eedf", "#e6f0d2", "#6b8a4a"],
  fog: [0xa3cfae, 52, 135],
  water: {
    shallow: [0.3, 0.8, 0.7],
    deep: [0.04, 0.45, 0.47],
    sky: [0.76, 0.93, 0.86],
    glint: [1, 0.97, 0.86],
    glow: 0,
    clarity: 0.25, // (the sandy bed and its pebbles show through, until the water gets dirty)
  },
  glow: 0,
  sky: [
    [0, "#5fb4dd"],
    [0.55, "#a9dff0"],
    [1, "#e2f0cf"],
  ],
};

// The Wave Pool: a tropical surf park at the height of the day. A high sun from behind the beach lights the wave house's mural; the
// water is turquoise over the sand and deep blue against the wave house, clear in the shallows (scene/wave.mjs).
LIGHTING.wave = {
  background: 0x8fd3ee,
  exposure: 1.0,
  hemi: [0xe2f6ff, 0xc9a26f, 1.05],
  sun: [0xfff3d6, 2.75, [-18, 30, -7]],
  fill: [0x9fe0f0, 0.55, [14, 16, 12]],
  env: 0.72,
  envColors: ["#c4ecfa", "#f3efe0", "#d6b27c"],
  fog: [0xa4dcec, 60, 150],
  water: {
    shallow: [0.38, 0.92, 0.86],
    deep: [0.03, 0.47, 0.72],
    sky: [0.76, 0.93, 1],
    glint: [1, 0.97, 0.9],
    glow: 0,
    clarity: 0.3,
  },
  glow: 0,
  sky: [
    [0, "#4fb0e6"],
    [0.55, "#a6e2f5"],
    [1, "#fbf1d6"],
  ],
};

// A warm cross-light catches the breaker faces and the red roofs of the lifeguard posts.
LIGHTING.beach = {
  ...LIGHTING.wave,
  exposure: 0.96,
  sun: [0xffe1b0, 3.0, [-14, 21, -19]],
  hemi: [0xcdeeff, 0xffc78e, 0.82],
  fog: [0xc0e3ed, 32, 112],
  water: {
    ...LIGHTING.wave.water,
    shallow: [0.19, 0.9, 0.79],
    deep: [0.018, 0.54, 0.73],
    clarity: 0.38,
  },
};

// The Rooftop Pool: golden hour going to dusk, 185 m up. A low warm sun over the city past the infinity edge, a lavender fill from
// the sky behind the camera, the water dark teal and glassy, mirroring the sunset (`roofSky`, its zenith and horizon), the haze
// over the city far below (fog that starts far out: the deck is never in it).
LIGHTING.roof = {
  background: 0xe7a07c,
  exposure: 1.02,
  hemi: [0xffd9c2, 0x6b5a73, 1.15],
  sun: [0xffb36b, 2.55, [22, 13, 9]],
  fill: [0xb7a6e8, 0.85, [-16, 15, -8]],
  env: 0.7,
  envColors: ["#f6b996", "#f3d4bd", "#6f5a6a"],
  fog: [0xe9a585, 260, 1900],
  water: {
    shallow: [0.1, 0.42, 0.44],
    deep: [0.02, 0.24, 0.3],
    sky: [1, 0.72, 0.56],
    glint: [1, 0.78, 0.5],
    glow: 0.5,
    clarity: 0.2,
  },
  roofSky: { zenith: 0x5f62ad, horizon: 0xffa97c },
  glow: 0.45,
  sky: [
    [0, "#4f5aa6"],
    [0.45, "#d98b8c"],
    [0.8, "#ffb07a"],
    [1, "#ffd9a8"],
  ],
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// The cruise ship: a late afternoon at sea. A warm low sun from forward and to starboard, a cool blue fill from the open sky, the
// sea a deep blue far below with haze toward the horizon (fog that starts far out: the deck is never in it), the pool's water bright
// turquoise over its mosaic.
LIGHTING.cruise = {
  background: 0x9cc6e6,
  exposure: 1.0,
  hemi: [0xdcefff, 0x9a7a58, 1.1],
  sun: [0xffe2b8, 2.75, [20, 19, 17]],
  fill: [0xa9cdf0, 0.75, [-14, 16, -12]],
  env: 0.75,
  envColors: ["#cfe6f7", "#e9eef2", "#8f7656"],
  fog: [0xc3d7e4, 420, 2500],
  water: {
    shallow: [0.22, 0.8, 0.88],
    deep: [0.03, 0.48, 0.72],
    sky: [0.78, 0.88, 0.97],
    glint: [1, 0.9, 0.72],
    glow: 0.1,
    clarity: 0.55,
  },
  glow: 0.1,
  sky: [
    [0, "#3f78bd"],
    [0.5, "#8fbde3"],
    [0.85, "#cfe2ee"],
    [1, "#f2dcc0"],
  ],
};

// The Mountain Hot Springs: the blue hour in the snow. The sun just down behind the peaks leaves a warm glow low on the far side,
// the sky deep blue overhead and the snow lit cool by it; the hot water glows turquoise from below, the lanterns and the
// bathhouse's windows warm (scene/onsen.mjs). Bright enough to play: the deck and everyone on it read clearly.
LIGHTING.onsen = {
  background: 0x9fb4d0,
  exposure: 0.94,
  hemi: [0xdde8ff, 0x8f96ad, 1.15],
  sun: [0xffcf9e, 2.3, [24, 15, -9]],
  fill: [0xa6bdea, 0.95, [-16, 18, 10]],
  env: 0.85,
  envColors: ["#bfd2ef", "#eef2f8", "#ccd5e4"],
  fog: [0xb7c6da, 48, 170],
  water: {
    shallow: [0.5, 0.84, 0.86],
    deep: [0.14, 0.52, 0.62],
    sky: [0.86, 0.91, 1],
    glint: [1, 0.88, 0.72],
    glow: 0.35,
    clarity: 0.1,
  },
  glow: 0.35,
  sky: [
    [0, "#3d5a92"],
    [0.5, "#8fa6cf"],
    [0.82, "#e6c7c4"],
    [1, "#f4d8bc"],
  ],
};

// The Jumping Pool: a country club at midday in high summer. A high, clean sun; the deep pool a rich blue over its mosaic, clear
// enough to see the targets on its floor; the lawns and hedges green, the travertine warm (scene/dive.mjs).
LIGHTING.dive = {
  background: 0x97cfee,
  exposure: 1.02,
  hemi: [0xe6f5ff, 0x9fae78, 1.05],
  sun: [0xfff2d8, 2.7, [-16, 32, -9]],
  fill: [0xa9dbef, 0.55, [14, 16, 12]],
  env: 0.7,
  envColors: ["#c6e8fa", "#f2eee0", "#b7c98e"],
  fog: [0xb4dcee, 70, 200],
  water: {
    shallow: [0.08, 0.46, 0.8],
    deep: [0.02, 0.2, 0.52],
    sky: [0.7, 0.88, 1],
    glint: [1, 0.97, 0.9],
    glow: 0,
    clarity: 0.3,
  },
  glow: 0,
  sky: [
    [0, "#4a9fe0"],
    [0.55, "#a5d8f2"],
    [1, "#f6f0d8"],
  ],
};

const BUILDERS = {
  club: buildClub,
  resort: buildResort,
  lagoon: buildLagoon,
  arena: buildArena,
  aquatic: buildAquatic,
  disco: buildDisco,
  kids: buildKids,
  senior: buildSenior,
  river: buildRiver,
  wave: buildWave,
  beach: buildBeach,
  roof: buildRooftop,
  cruise: buildCruise,
  onsen: buildOnsen,
  dive: buildDive,
};
// (the Community Pool takes the Harbourside's look once its model is in: scene/harbourside.mjs; the classic pool till then)
const defaultLighting = (venue) =>
  venue.lighting || (venue.id === "club" && harbourReady() ? "harbour" : venue.indoor ? "indoor" : "day");
// The venues dressed for real from their own models (scene/dressed.mjs): whether the model is in, and the venue's own light at each
// hour (merged over the shared moods by `withDome`). A venue built from its model has no lighting name of its own.
const DRESSED = {
  resort: [splashReady, SPLASH_LOOKS],
  kids: [kidsReady, KIDS_LOOKS],
  // (the Sunset Lagoon keeps the game's own light: its shifts slide from golden hour into dusk and meet storms, and the model
  // follows the hour itself: scene/lagoonclub.mjs)
  lagoon: [lagoonClubReady, {}],
  disco: [discoClubReady, DISCO_LOOKS],
  aquatic: [aquaticClubReady, AQUATIC_LOOKS],
  onsen: [onsenClubReady, ONSEN_LOOKS],
  wave: [waveClubReady, WAVE_LOOKS],
  senior: [seniorClubReady, SENIOR_LOOKS],
  river: [riverClubReady, RIVER_LOOKS],
  cruise: [cruiseClubReady, CRUISE_LOOKS],
  roof: [roofClubReady, ROOF_LOOKS],
  dive: [diveClubReady, DIVE_LOOKS],
  arena: [arenaClubReady, ARENA_LOOKS],
};
const dressedFor = (venue) => !!DRESSED[venue.id]?.[0]();
// A lighting preset with the sky dome's colours: the classic moods sit at fixed points of the day scale, and the
// dome's horizon takes the preset's own fog colour so the far ground melts into the sky without a seam.
function withDome(name, venue) {
  // (a venue dressed for real has its own light at each hour: SPLASH_LOOKS, KIDS_LOOKS)
  const own = dressedFor(venue) ? DRESSED[venue.id][1][name] : null;
  const base = own ? { ...LIGHTING[name], ...own } : LIGHTING[name];
  if (base.dome) return base;
  const time = DAY_TIMES[name];
  if (time === undefined) return base;
  const dome = moodLook(name, { azimuth: venue.sunAzimuth ?? 2.65 }).dome;
  dome.fog = new THREE.Color(base.fog[0]);
  return { ...base, dome };
}

// The pictures of a material that are sharpened at a slant (PoolWorld.sharpenTextures).
// (a point on its way to the screen, project and screenPoint: every tag asks every frame, so not a new vector each time)
const CARRY_HOME = [0.58, 0.9, 0.25]; // (where a coach holds what he carries, unless his model says)
const SCREEN_A = new THREE.Vector3(),
  SCREEN_B = new THREE.Vector3();
// What the follow camera (PoolWorld.followCoach) works with, made once: the target, the points it keeps on screen (a pool of vectors
// and the list of them), the ray and plane that bring a point back, and a place on the screen (24 December 2026).
const FOLLOW = {
  target: new THREE.Vector3(),
  pool: [],
  made: 0,
  points: [],
  ray: new THREE.Raycaster(),
  plane: new THREE.Plane(),
  hit: new THREE.Vector3(),
  ndc: new THREE.Vector2(),
  up: new THREE.Vector3(0, 1, 0),
  screen: { x: 0, y: 0, visible: false },
};
// What decides which guests the mixer may skip a frame for (PoolWorld.thinFor): the picture's frustum, made once a frame.
const THIN = {
  frustum: new THREE.Frustum(),
  matrix: new THREE.Matrix4(),
  sphere: new THREE.Sphere(),
  view: false,
  keepA: -1,
  keepB: -1,
};
// How far outside the picture a guest must stand before it is not stepped at all: its own height, and a shadow the low sun of an evening
// throws (a 1.8 m guest at 15 degrees: 6.7 m).
const THIN_REACH = 8;
function followPoint(points, x, y, z) {
  const v = (FOLLOW.pool[FOLLOW.made] ||= new THREE.Vector3());
  FOLLOW.made++;
  v.focus = v.moment = false;
  points.push(v.set(x, y, z));
}
// The lanes' glow: a soft frame of light just inside the lane's edge, a fainter fill within, nothing at the edge itself (so
// three lanes side by side read as three places to click, not three tiles). One picture for every lane of every venue: 3 m by
// 16 m at 6 cm a pixel.
let laneGlow = null;
function laneGlowTexture() {
  if (laneGlow) return laneGlow;
  const W = 48,
    H = 256,
    canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d");
  if (g?.createImageData) {
    const img = g.createImageData(W, H),
      ease = (t) => t * t * (3 - 2 * t),
      metre = 3 / W;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        // (how far in from the nearest edge, in metres)
        const d = (Math.min(x, W - 1 - x, y, H - 1 - y) + 0.5) * metre,
          frame = Math.exp(-(((d - 0.3) / 0.2) ** 2)),
          a = ease(Math.min(1, d / 0.16)) * (0.42 + 0.58 * frame),
          k = (y * W + x) * 4;
        img.data[k] = img.data[k + 1] = img.data[k + 2] = 255;
        img.data[k + 3] = Math.round(a * 255);
      }
    g.putImageData(img, 0, 0);
  }
  laneGlow = new THREE.CanvasTexture(canvas);
  laneGlow.colorSpace = THREE.SRGBColorSpace;
  return laneGlow;
}
// (an empty list to loop over: nothing made each frame)
const NONE = Object.freeze([]);
// How many frames nothing is made ahead after someone new has come (`makeAhead`): a third of a second.
const AHEAD_REST = 20;
const SHARP_SLOTS = ["map", "normalMap", "roughnessMap", "emissiveMap", "aoMap"];
// The shadows' own materials (13 November 2026). three.js draws every shadow with one depth material, and works its shader out
// again each time the thing it draws changes kind: a character on a skeleton, then a bench, then the crowd (one mesh drawn many
// times), then a character again: five to ten times a frame, each a list of a hundred settings made and compared. With a depth
// material of their own for the characters and one for the crowd, each keeps its shader and three.js's own keeps the rest. The
// shadows are drawn by the very same shaders as before.
const SKINNED_DEPTH = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }),
  INSTANCED_DEPTH = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }),
  COLOURED_DEPTH = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), // (a crowd with a colour each: another shader)
  // (and the pool's things, drawn as one batch: another kind again, three lookups a frame without this; 26 December 2026)
  BATCHED_DEPTH = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }),
  BATCHED_COLOURED_DEPTH = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
SKINNED_DEPTH.name = "shadow:skinned";
INSTANCED_DEPTH.name = "shadow:instanced";
COLOURED_DEPTH.name = "shadow:coloured";
BATCHED_DEPTH.name = "shadow:batched";
BATCHED_COLOURED_DEPTH.name = "shadow:batched-coloured";
// (a material three.js would give a depth material of its own anyway: cut out by its picture, pushed out, clipped)
const ownDepth = (m) => !!m && (m.alphaTest > 0 || !!m.displacementMap || m.clipShadows === true);
function shadowKind(o) {
  if (!o.castShadow) return;
  const skinned = o.isSkinnedMesh === true,
    instanced = o.isInstancedMesh === true,
    batched = o.isBatchedMesh === true;
  if (!batched && skinned === instanced) return; // (neither, or both: three.js's own)
  const m = o.material,
    g = o.geometry;
  if (Array.isArray(m) ? m.some(ownDepth) : ownDepth(m)) return;
  if (g?.morphAttributes?.position) return;
  if (batched) return o.colorTexture ? BATCHED_COLOURED_DEPTH : BATCHED_DEPTH;
  return skinned ? SKINNED_DEPTH : o.instanceColor ? COLOURED_DEPTH : INSTANCED_DEPTH;
}
// It is given at the thing's first shadow, whoever made it (24 December 2026). Until then it was handed out by the look over the scene every
// two seconds (`tendScene`), so for up to two seconds a guest who had just come in was drawn with three.js's own: a shader made in the
// middle of play the first time (nothing in the warm-up is drawn so), and the working out again, twice a frame, that this is here to stop.
for (const kind of [THREE.SkinnedMesh, THREE.InstancedMesh, THREE.BatchedMesh])
  Object.defineProperty(kind.prototype, "customDepthMaterial", {
    configurable: true,
    get() {
      const depth = shadowKind(this);
      if (depth) this.customDepthMaterial = depth; // (kept on it: asked once)
      return depth;
    },
    set(value) {
      Object.defineProperty(this, "customDepthMaterial", {
        value,
        writable: true,
        configurable: true,
        enumerable: true,
      });
    },
  });
// three.js asks every character on a skeleton for the sphere round it at its first draw, to sort what it draws by depth, and works it out
// bone by bone for every corner of the body: 4 ms for the dog, 16 for Karen on a slow machine, in the very frame they walk in, and for
// bodies that are never left out of the picture by it (`frustumCulled` false: the visitors, the coaches). Those take their shape's own
// sphere, worked out once for all of them (24 December 2026). The guests' are set as their models load (swimmer-models.mjs `bounded`).
const sphereByBones = THREE.SkinnedMesh.prototype.computeBoundingSphere;
THREE.SkinnedMesh.prototype.computeBoundingSphere = function () {
  if (this.frustumCulled || !this.geometry?.attributes?.position) return sphereByBones.call(this);
  if (!this.geometry.boundingSphere) this.geometry.computeBoundingSphere();
  this.boundingSphere = (this.boundingSphere || new THREE.Sphere()).copy(this.geometry.boundingSphere);
};
// A shape with no thickness, by how it was made and by its own measure (kept on it): a ring, a disc, a plane left flat.
const FLAT_SHAPES = new Set(["RingGeometry", "CircleGeometry", "PlaneGeometry"]);
function flatShape(g) {
  if (!g || !FLAT_SHAPES.has(g.type)) return false;
  const u = g.userData;
  if (u.flat === undefined) {
    if (!g.boundingBox) g.computeBoundingBox();
    const b = g.boundingBox;
    u.flat = Math.min(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) < 1e-4;
  }
  return u.flat;
}
// The carried item in the coach's right hand (the hammer at the leaking tank, incidents/leak.mjs), as the hand turns with his clip:
// its handle in the grip, its head out past the fist. Render only; nothing made in a frame.
const HAND_TURN = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)),
  _handQ = new THREE.Quaternion(),
  _rootQ = new THREE.Quaternion(),
  _handP = new THREE.Vector3();
function holdInHand(u, rig) {
  const hand = rig.lift?.hands?.[1];
  if (!hand || !u.carry.visible) return;
  hand.getWorldPosition(_handP);
  u.root.worldToLocal(_handP);
  hand.getWorldQuaternion(_handQ);
  u.root.getWorldQuaternion(_rootQ);
  u.carry.quaternion.copy(_rootQ.invert().multiply(_handQ).multiply(HAND_TURN));
  u.carry.position.copy(_handP);
  u.carry.scale.setScalar(1.15);
}

const SENIOR_SKY = Object.freeze({
  top: "#8db9d8",
  horizon: "#f6e7c4",
  below: "#6f8b6c",
  cloud: "#fffaec",
  shade: "#d8c9b6",
});
const AQUATIC_SUN = [
  [-7.5, -11.6, 3.2, 5.4, 0.55],
  [-2.2, -12, 3.2, 5.4, 0.55],
  [3.4, -11.8, 3, 5, 0.55],
  [-12.2, -4.6, 3, 4.6, 0.55],
];
const ARENA_SPOTS = [
  [-11, -9, 4.2],
  [-11, 9, 4.2],
  [0, -12.5, 4.2],
  [0, 12.5, 4.2],
  [11.5, -9, 4.2],
  [11.5, 9, 4.2],
];
const inside = (o, groups) => {
  for (; o; o = o.parent) if (groups?.includes(o)) return true;
  return false;
};
const NO_SHARE = Object.freeze({ sun: 1, hemi: 1, env: 1, fill: 1, fillColor: null });

// The picture pipeline's settings of the moment (gfx.mjs `post`), less what a trial's switches take out (tuning.mjs).
function trialPost(tuning) {
  const plan = () => globalThis.__poolGfx?.plan?.post || DEFAULT_POST;
  const off = {};
  if (tuning.has("noao")) off.ao = 0;
  if (tuning.has("noglow")) off.glow = 0;
  if (tuning.has("nocopy")) off.copy = false;
  return Object.keys(off).length ? () => ({ ...plan(), ...off }) : plan;
}

// The floor, and a spot for where a point of the screen meets it (PoolWorld floorUnder, aimAt).
const FLOOR = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
  FLOOR_SPOT = new THREE.Vector3();

export class PoolWorld extends SceneKit {
  constructor(container, onPick, { headless = false, venue = CLUB, lighting } = {}) {
    super();
    this.container = container;
    this.onPick = onPick;
    this.headless = headless;
    this.keptDraw = () => this.draw();
    this.picture = null; // (scene/picture.mjs; null draws straight to the canvas)
    this.cheap = {}; // (the level's cheaper ways: gfx.mjs cheapOf)
    this.brightness = 1; // Settings' brightness (setBrightness)
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 180);
    this.raycaster = new THREE.Raycaster();
    this.floorRay = new THREE.Ray(); // (floorUnder)
    this.unturn = new THREE.Matrix4();
    this.pointer = new THREE.Vector2();
    this.zoom = 1;
    this.autoZoom = 1;
    // "overview" is the classic across-the-pool camera; "coach" is the first-person Coach Cam.
    this.viewMode = "overview";
    // The player's hand on the stations (scene/station-drag.mjs). `drag` is the app's: which shift, whether it may, the move, the sounds.
    this.hand = new StationHand(this);
    this.drag = null;
    this.effectSeed = 719;
    this.clock = 0;
    this.version = 0;
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    // Switches for isolating a crash on someone's device (tuning.mjs, README): the app hands over its own, and a
    // headless world reads none.
    const tuning = (this.tune = globalThis.__poolTuning || readTuning(globalThis.location?.search || ""));
    this.noParticles = tuning.has("noparticles");
    if (!headless) {
      // (with the picture pipeline the antialiasing is the scene target's own, not the canvas's: scene/picture.mjs)
      const pipeline = !tuning.has("nopost");
      this.renderer = new THREE.WebGLRenderer({
        antialias: !pipeline && !tuning.has("noaa"),
        alpha: false,
        powerPreference: "high-performance",
      });
      this.renderer.setPixelRatio(this.pixelRatio(container.clientWidth, container.clientHeight));
      this.renderer.shadowMap.enabled = !tuning.has("noshadow");
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      container.appendChild(this.renderer.domElement);
      // (the level's cheaper ways, which an address can say otherwise: gfx.mjs cheapOf)
      const cheap = (this.cheap = cheapOf(
        globalThis.__poolGfx?.plan?.post || DEFAULT_POST,
        (name) => tuning.text?.(name) || "",
        (name) => tuning.has(name),
      ));
      setStrip((name) => tuning.has(name));
      if (cheap.pcf5 || cheap.pcf1) cheapShadows(cheap.pcf1);
      liteSurface(cheap.surfLite);
      if (pipeline && pictureSupported(this.renderer))
        this.picture = new Picture(this.renderer, {
          cheap,
          post: trialPost(tuning),
          noaa: tuning.has("noaa") && !globalThis.__poolGfx?.plan?.flags.includes("noaa"),
        });
      this.renderer.picture = this.picture; // (the menu's stage draws with this renderer too: scene/menu-stage.mjs)
      this.renderer.domElement.addEventListener("webglcontextrestored", () => (this.cardBlank = true)); // (fillCard)
    }
    this.build(venue, lighting);
    if (!headless) {
      window.addEventListener("resize", () => this.resize());
      this.bindInput();
    }
    this.resize();
  }

  // What a pool made and does not have in its scene when it is taken down (24 December 2026: about 45 shapes stayed on the graphics card at every
  // change of pool, with all they are made of): the shapes shared out by the kit that only the warm-up's cast or something now gone used, the
  // spares, and what the last warm-up made for itself.
  disposeUnseen() {
    for (const shape of this.geometries.values()) shape.dispose();
    for (const chair of this.chairSpare || []) chair.traverse?.((o) => o.geometry?.dispose());
    for (const shape of this.castShapes || []) shape.dispose();
    this.castShapes = null;
    this.handsView?.dispose();
    for (const rings of this.waterTargets || []) rings.dispose(); // (the water's ripple targets, scene/water.mjs)
    this.waterTargets = [];
  }
  // Whatever the world still points at in the pool taken down is let go of (24 December 2026). What only some venues have, the ropes, the
  // trampoline's bed, the medkit on its rack, the parrots, the hot tub's light, stayed until the next venue that has one, and through `parent`
  // its whole pool with it, up to five old pools at a time.
  forget(old) {
    const inside = (v) => {
      if (!v?.isObject3D) return false;
      while (v.parent) v = v.parent;
      return v === old;
    };
    if (inside(this.camera)) this.camera.removeFromParent(); // (the Coach Cam puts it on the scene it walks in, scene/coach-cam.mjs)
    const holds = (v) =>
      inside(v) || (!!v && typeof v === "object" && !v.isObject3D && Object.values(v).some(inside));
    for (const key of Object.keys(this))
      if (holds(this[key]) || (Array.isArray(this[key]) && this[key].some(holds))) this[key] = null;
  }
  // (Re)build every scene object for a venue and lighting mood. Old GPU resources are released.
  build(venue, lighting) {
    lighting ||= defaultLighting(venue);
    const old = this.scene;
    if (this.scene) {
      disposeScene(this.scene);
      if (this.coachCam) disposeScene(this.coachCam.scene);
      for (const t of this.textures) t.dispose();
      this.envTarget?.dispose();
      this.picture?.dropRoom();
      this.picture?.shadows.drop();
      this.disposeUnseen();
    }
    this.venue = venue;
    this.lightingName = lighting;
    // (a new sun and new materials: the Look tuner puts its values on them again, scene/look.mjs)
    this.lookValues = null;
    this.lookMaterialKey = null;
    this.dressed = dressedFor(venue);
    this.staticLook = withDome(lighting, venue);
    this.look = this.staticLook;
    this.dynamicLook = false;
    this.ambience = { glow: this.look.glow ?? 0, lamp: 1, storm: 0 };
    this.wind = windUniforms();
    this.dimmers = [];
    this.liveProps = [];
    this.updaters = [];
    this.beforeDraw = []; // (what follows the camera that is about to draw: the lane floats' two shapes)
    this.waterTargets = [];
    this.floaters = [];
    this.cineSpots = {}; // (the venue's subjects for its own intro shots: scene/intro-cinematic.mjs)
    this.cheer = 0;
    // What only some venues have: never carry the last venue's hall, glass or lamps into this one.
    this.hall = null;
    this.windowGlass = null;
    this.lightShafts = null;
    this.stringLights = null;
    this.poolLamps = null;
    this.riverHighlight = null;
    this.riverRim = null;
    this.waveBreak = null;
    this.springHighlights = null;
    this.springRims = null;
    this.lostTubes = null;
    this.incidentLight = 1;
    this.lookKey = null;
    this.staticBackground = null;
    this.resetKit();
    this.clearBaked = null; // (a dressed pool sets it: scene/dressed.mjs)
    this.boards = null; // (the hanging boards placed: scene/stations.mjs)
    this.thingLamps = null;
    this.parts = null; // (what belongs to each station, and the plan they stand by: scene/parts.mjs)
    this.partKey = null;
    this.arranged = null;
    clearShade(this);
    this.bunting = false;
    this.things = null; // (the shared things of this pool, one batch: scene/things.mjs)
    this.signBoard = null;
    this.anchors = null;
    this.ringOwn = null; // (rings that hang on the shared boards: scene/stations.mjs)
    this.scene = new THREE.Scene();
    this.clickables = [];
    this.people = new Map();
    this.handsView = null;
    this.aim = null;
    this.particles = [];
    this.dropHitShape();
    this.chairSpare = []; // (wheelchairs made ahead: scene/senior-view.mjs stockChairs)
    this.shadowTurn = 0; // (frames drawn, for Medium's every-second-frame shadows: render)
    this.particleSpare = []; // (faded particles, kept for the next splash: scene/effects.mjs)
    this.aheadRest = 0; // (frames left in which nothing is made ahead: newcomer)
    this.flags = [];
    this.lockerDoors = [];
    this.paintedSky = false; // (a venue that paints its own clouds: scene/beach-sea.mjs)
    this.wheelchairs = null;
    this.labels = [];
    this.handoffs = [];
    this.bobs = [];
    this.finPairs = [];
    this.ringModels = [];
    this.ringAt = null;
    this.target = new THREE.Vector3(-1.5, 0.45, -3.2);
    this.glowMap = glowTexture();
    this.textures.push(this.glowMap);
    this.buildLights();
    // (The Rooftop Pool's builder sees a city 2 km out; everywhere else the room is all there is.)
    this.camera.far = 180;
    this.camera.updateProjectionMatrix();
    this.floatY = -0.15; // (where a floater bobs: the pool's surface; the Jumping Pool's raised hot tub sets its own)
    // (loose things to knock about, on screen only: a builder may hand in its own, then the venue's kit, scene/loose.mjs)
    this.loose = new LooseProps(this, venue);
    this.ringLand = null; // (set by a venue that paints its horizon: scene/dressed.mjs)
    (BUILDERS[venue.id] || buildClub)(this, venue, lighting);
    furnish(this, venue); // (benches, loungers, blocks: scene/furniture.mjs)
    buildDoorways(this, venue); // (the rooms behind the changing doors: scene/doorways.mjs)
    this.loose.populate();
    buildMopStation(this, venue); // (every pool has the mop: incidents/wet.mjs)
    buildMassageTable(this, venue); // (only where the venue has one: incidents/massage.mjs)
    buildLeakRoom(this, venue); // (the PLANT ROOM door and the pool's plant room: incidents/leak.mjs)
    this.sky = venue.scenery ? new Sky(this, SCENERY[venue.scenery]) : null;
    this.closeRoom();
    this.batchStatic();
    // (a garden sky behind the conservatory's glass, where there was one flat colour)
    this.backdrop = venue.id === "senior" ? backdrop(this, SENIOR_SKY) : null;
    if (this.backdrop) this.scene.add(this.backdrop);
    this.hand.build();
    this.fx = new Effects(this); // (after the batching: its two meshes are its own, scene/effects.mjs)
    // (the Aquatic Centre's windows throw their light across its deck, with the pipeline)
    if (this.picture && venue.id === "aquatic") this.layLight(sunPatches(AQUATIC_SUN));
    if (this.picture) this.lampPools(venue);
    this.coach = this.makeCoach();
    this.scene.add(this.coach);
    // (a co-op crew's coaches, one group each: the first is this one until the crew is known, syncCoach)
    this.coachGroups = [this.coach];
    this.coachHalo = this.ring(0.57, 0xffd54d);
    this.scene.add(this.coachHalo);
    this.actionHalo = this.ring(0.66, 0xffe484);
    this.scene.add(this.actionHalo);
    this.actionHalo.visible = false;
    this.selection = this.ring(0.6, 0xffd22e, { width: 0.11, fill: 0.34, opacity: 1 });
    const rise = riseColumn(this, 0.64, 0xffe36a, 0.55);
    rise.rotation.x = Math.PI / 2; // (the ring lies flat: its own z is up)
    rise.scale.set(1, 1.5, 1);
    this.selection.add(rise);
    this.scene.add(this.selection);
    this.selection.visible = false;
    // (The Lazy River's one "lane" is the river itself: its builder made the highlight in the river's shape.)
    this.laneHighlights = this.springHighlights
      ? this.springHighlights
      : this.riverHighlight
        ? [this.riverHighlight]
        : this.laneSpots().map((spot) => {
            // Light lying on the water of each lane, the place to click while a waiting guest is selected (13 November 2026, the
            // creator: "a very, very subtle glow on the lanes"; the art pass: light, never a veil). scene/effects.mjs.
            const m = placeFill(
              this,
              new THREE.PlaneGeometry(spot.w, spot.l).rotateX(-Math.PI / 2),
              -spot.l / 2,
              [spot.x, spot.w / 2, spot.l / 2],
            );
            m.position.set(spot.x, -0.12, 0);
            this.scene.add(m);
            return m;
          });
    this.hoverLane = -1;
    // (A pool whose builder made no place to click, the rooftop's water: one over each glow, so the glow never lies.)
    if (
      !this.springHighlights &&
      !this.riverHighlight &&
      !this.clickables.some((c) => c.userData?.kind === "lane")
    )
      this.laneSpots().forEach((spot, i) => {
        const pick = new THREE.Mesh(
          new THREE.BoxGeometry(spot.w, 0.2, spot.l),
          new THREE.MeshBasicMaterial({ visible: false }),
        );
        pick.position.set(spot.x, -0.12, 0);
        pick.userData = { kind: "lane", lane: i };
        this.scene.add(pick);
        this.clickables.push(pick);
      });
    this.buildGuidance();
    this.incidentView = new IncidentView(this);
    // (the throw's arc, ring and puffs: on the scene from here, so its list does not grow in a shift; hands.mjs)
    this.handsView = new HandsView(this);
    const look = this.coachCam && {
      yaw: this.coachCam.yaw,
      pitch: this.coachCam.pitch,
      hfov: this.coachCam.hfov,
    };
    this.coachCam = new CoachCam(this);
    if (look) Object.assign(this.coachCam, look);
    if (this.coachCam.inline) this.coachCam.inline.visible = this.viewMode === "coach";
    if (this.tune.has("nolights")) this.stripLocalLights();
    if (this.tune.has("nopoints"))
      for (const root of [this.scene, this.coachCam.scene])
        root.traverse((o) => {
          if (o.isPoints) o.visible = false;
        });
    if (old) this.forget(old);
    this.version++;
  }
  setVenue(venue, lighting) {
    lighting ||= defaultLighting(venue);
    // A pool is always built as the venue drew it; stations the player has dragged are then moved to where they are
    // (scene/parts.mjs), so a move never rebuilds it.
    const base = venue.base || venue;
    // (the same venue and light, unless a venue's model came in since: Splash Park, scene/splashpark.mjs)
    if (base === this.venue && lighting === this.lightingName && this.dressed === dressedFor(base)) {
      if (venue !== this.arranged) this.rearrange(venue);
      return false;
    }
    this.build(base, lighting);
    this.rearrange(venue);
    this.resize();
    return true;
  }
  // Every station where `venue` (the simulation's plan) has it.
  rearrange(venue) {
    // (what somebody else moved, a crew mate or "put the stations back", glides there: scene/station-drag.mjs)
    const was = this.arranged ? [...(this.parts?.values() || [])].map((p) => [p, p.x, p.z]) : [];
    if (!arrange(this, venue)) return;
    for (const [part, x, z] of was)
      if ((part.x !== x || part.z !== z) && !this.hand.eases.has(part.key))
        this.hand.easeFrom(part.key, x, z);
    // (the shadows that never move are drawn again with the station where it is now; `drop` would stop them being kept at all)
    if (this.picture) this.picture.shadows.key = null;
    if (this.loose) this.loose.makeRoom(venue);
  }

  // Settings' brightness (1 = as made): the exposure of every venue's light.
  setBrightness(value) {
    this.brightness = value;
    if (this.renderer && this.look) this.renderer.toneMappingExposure = this.look.exposure * value;
  }
  buildLights() {
    const look = this.look;
    this.scene.background = look.sky ? gradientTexture(look.sky) : new THREE.Color(look.background);
    if (look.sky) this.textures.push(this.scene.background);
    this.scene.fog = new THREE.Fog(look.fog[0], look.fog[1], look.fog[2]);
    if (this.renderer) this.renderer.toneMappingExposure = look.exposure * this.brightness;
    // (the pipeline's share of each light, the pool's own in scene/grades.mjs: less ambient, so that the sun shapes things)
    const share = (this.share = this.picture ? gradeFor(this.venue.id).light : NO_SHARE);
    this.hemi = new THREE.HemisphereLight(...look.hemi);
    this.hemi.intensity *= share.hemi;
    if (share.skyColor != null) this.hemi.color.set(share.skyColor);
    if (share.groundColor != null) this.hemi.groundColor.set(share.groundColor);
    this.scene.add(this.hemi);
    const sun = new THREE.DirectionalLight(look.sun[0], look.sun[1]);
    sun.intensity *= share.sun;
    sun.position.set(...look.sun[2]);
    sun.castShadow = true;
    const shadowSize = globalThis.__poolGfx?.plan?.shadow || 2048; // the chosen quality's (gfx.mjs QUALITY)
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    sun.shadow.camera.left = -27;
    sun.shadow.camera.right = 27;
    sun.shadow.camera.top = 27;
    sun.shadow.camera.bottom = -27;
    sun.shadow.camera.far = 90;
    sun.shadow.normalBias = 0.035;
    sun.shadow.bias = -0.00025;
    sun.shadow.radius = 4;
    this.scene.add(sun);
    this.sun = sun;
    this.fill = new THREE.DirectionalLight(look.fill[0], look.fill[1]);
    this.fill.position.set(...look.fill[2]);
    this.fill.intensity *= share.fill;
    if (share.fillColor != null) this.fill.color.set(share.fillColor);
    this.scene.add(this.fill);
    // Emergency glow used during blackouts (off otherwise).
    this.emergency = new THREE.HemisphereLight(0xff6a4d, 0x1a2230, 0);
    this.scene.add(this.emergency);
    this.baseLight = {
      hemi: this.hemi.intensity,
      sun: sun.intensity,
      fill: this.fill.intensity,
      env: look.env * share.env,
    };
    this.buildEnvironment();
  }
  // Soft image-based lighting from a tiny gradient room, so glazed tiles and water catch highlights.
  buildEnvironment() {
    if (!this.renderer) return;
    const [top, mid, bottom] = this.look.envColors;
    const env = new THREE.Scene();
    const geo = new THREE.SphereGeometry(10, 32, 16);
    const colors = [],
      c = new THREE.Color(),
      a = new THREE.Color(top),
      m = new THREE.Color(mid),
      b = new THREE.Color(bottom);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 10;
      if (y > 0) c.copy(m).lerp(a, y);
      else c.copy(m).lerp(b, Math.min(1, -y * 2));
      colors.push(c.r, c.g, c.b);
    }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    env.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(6, 3),
      new THREE.MeshBasicMaterial({ color: 0xfff4dc }),
    );
    panel.position.set(-4, 6, -6);
    panel.lookAt(0, 0, 0);
    env.add(panel);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTarget = pmrem.fromScene(env, 0.04);
    pmrem.dispose();
    geo.dispose();
    panel.geometry.dispose();
    this.scene.environment = this.envTarget.texture;
    this.scene.environmentIntensity = this.look.env * (this.share || NO_SHARE).env;
  }

  batchStatic() {
    // Bake fixed furniture into material batches; flags, water, inventory, fixtures and agents stay live.
    this.scene.updateMatrixWorld(true);
    const live = new Set(
      [
        ...this.flags,
        ...this.finPairs.filter((p) => p.isObject3D),
        ...this.lockerDoors.map((d) => d.hinge),
        this.sanitationGroup,
        ...this.ringModels,
        this.fishNetRack,
        this.flashlightRack,
        this.medkitRack,
        this.fuseLever,
        this.trampolineBed,
        ...(this.liveProps || []),
        this.loose?.group,
        ...(this.loose?.items || []).map((it) => it.object),
      ].filter(Boolean),
    );
    const batches = new Map();
    // A group flagged `batchOwner` (the hall's upper structure) keeps its own batches, so hiding the group hides them.
    const ownerOf = (m) => {
      for (let p = m.parent; p; p = p.parent) if (p.userData?.batchOwner) return p;
      return this.scene;
    };
    this.scene.traverse((m) => {
      if (!m.isMesh || m.isInstancedMesh || !m.material.isMeshStandardMaterial) return;
      if (m.material.onBeforeCompile && m.material.customProgramCacheKey?.().startsWith("caustics")) return;
      // A model from a file is never joined with the furniture (24 December 2026: since a shift's models are in before its venue is built,
      // the Rooftop's twenty glasses are models here, not their stand-ins): a character moves on its skeleton, a prop's model
      // (prop-models.mjs `propModel`) is swapped and hidden by itself, and both keep their shapes in packed numbers this cannot join.
      if (m.isSkinnedMesh) return;
      const at = m.geometry.attributes.position;
      if (!at || at.isInterleavedBufferAttribute || !(at.array instanceof Float32Array)) return;
      for (let p = m; p; p = p.parent) if (live.has(p) || p.userData?.prop) return;
      // What does not show as the pool is built is not furniture: something made ahead and parked, which its own code shows later (joined, it
      // would show from now on, for good: the spare snow monkeys' stand-ins stood in the middle of the Hot Springs, a monkey made of balls, in
      // every shift from 24 to 26 December 2026).
      const owner = ownerOf(m);
      for (let p = m; p && p !== owner; p = p.parent) if (!p.visible) return;
      const key = owner.uuid + ":" + m.material.uuid + ":" + m.castShadow + ":" + m.receiveShadow;
      if (!batches.has(key)) batches.set(key, []);
      batches.get(key).push(m);
    });
    for (const meshes of batches.values()) {
      if (meshes.length < 2) continue;
      const geometries = meshes.map((m) => {
        const g = m.geometry.index ? m.geometry.clone() : m.geometry.clone();
        return g.applyMatrix4(m.matrixWorld);
      });
      const withColor = geometries.some((g) => g.attributes.color);
      let vertexCount = 0,
        indexCount = 0;
      for (const g of geometries) {
        vertexCount += g.attributes.position.count;
        indexCount += g.index?.count || g.attributes.position.count;
      }
      const positions = new Float32Array(vertexCount * 3),
        normals = new Float32Array(vertexCount * 3),
        uv = new Float32Array(vertexCount * 2),
        colors = withColor ? new Float32Array(vertexCount * 3).fill(1) : null,
        indices = new Uint32Array(indexCount);
      let v = 0,
        j = 0;
      for (const g of geometries) {
        const count = g.attributes.position.count;
        positions.set(g.attributes.position.array, v * 3);
        normals.set(g.attributes.normal.array, v * 3);
        if (g.attributes.uv) uv.set(g.attributes.uv.array, v * 2);
        if (colors && g.attributes.color) colors.set(g.attributes.color.array, v * 3);
        if (g.index) {
          for (const index of g.index.array) indices[j++] = index + v;
        } else for (let i = 0; i < count; i++) indices[j++] = v + i;
        v += count;
        g.dispose();
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      geo.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
      geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      if (colors) geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      geo.setIndex(new THREE.BufferAttribute(indices, 1));
      geo.computeBoundingSphere();
      const merged = new THREE.Mesh(geo, meshes[0].material);
      merged.castShadow = meshes[0].castShadow;
      merged.receiveShadow = meshes[0].receiveShadow;
      merged.userData.static = true; // (never moves: its shadow is drawn once, scene/picture.mjs StillShadows)
      ownerOf(meshes[0]).add(merged);
      for (const m of meshes) m.removeFromParent();
    }
  }

  buildGuidance() {
    this.guideAura = new THREE.Group();
    // (a soft light that climbs round them, not a shell: the art pass)
    const shell = riseColumn(this, 0.6, 0xffdf52, 0.3);
    shell.position.y = 0.04;
    this.guideAura.add(shell);
    const halo = this.ring(0.72, 0xffd52e, { width: 0.1, fill: 0.22 });
    halo.position.y = 0.07;
    this.guideAura.add(halo);
    this.guideAura.userData = { shell, halo };
    this.scene.add(this.guideAura);
    this.laneRims = this.springRims
      ? this.springRims
      : this.riverRim
        ? [this.riverRim]
        : this.laneSpots().map((spot) => {
            const a = spot.w / 2 - 0.05,
              b = spot.l / 2 - 0.05,
              points = [
                [-a, -b],
                [a, -b],
                [a, b],
                [-a, b],
              ].map(([x, z]) => new THREE.Vector3(spot.x + x, -0.1, z));
            const rim = placeRim(this, [points], 0.34, -b);
            this.scene.add(rim);
            return rim;
          });
    // Fixed, reusable speed streaks. No particle allocation in the dash loop.
    this.dashTrail = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const line = new THREE.Mesh(
        new THREE.BoxGeometry(0.035, 0.035, 0.65 + i * 0.12),
        new THREE.MeshBasicMaterial({ color: 0xffed92, transparent: true, opacity: 0.7, depthWrite: false }),
      );
      line.position.set(
        (i % 2 ? 1 : -1) * (0.25 + Math.floor(i / 2) * 0.18),
        0.3 + (i % 2) * 0.24,
        -0.9 - Math.floor(i / 2) * 0.2,
      );
      this.dashTrail.add(line);
    }
    this.scene.add(this.dashTrail);
  }

  // Compatibility helpers used by older callers and checks.
  character(p) {
    return character(this, p);
  }
  finsObject() {
    return finsObject(this);
  }
  lifeRingObject() {
    return lifeRingObject(this);
  }
  skimmerObject() {
    return skimmerObject(this);
  }
  pooObject() {
    return pooObject(this);
  }
  bucket(x, y, z, parent) {
    return bucket(this, x, y, z, parent);
  }

  // Someone new is in the scene (a guest, a visitor): nothing is made ahead for a moment (`makeAhead`).
  newcomer() {
    this.aheadRest = AHEAD_REST;
  }
  addPerson(p) {
    this.newcomer();
    let g = character(this, p, { bare: modelWanted(p) });
    // The five swimmer models when they are loaded and wanted (swimmer-models.mjs); a swimmer who cannot have one stays classic.
    try {
      attachSwimmerModel(g, p);
    } catch (error) {
      console.error(error);
      dropSwimmerModel(g);
      // (a body built without its balls and boxes, for a model that then broke: the whole classic body instead)
      if (g.userData.bare) {
        this.clickables = this.clickables.filter((x) => x !== g.userData.hit);
        g = character(this, p);
      }
    }
    this.people.set(p.id, g);
    this.scene.add(g);
    return g;
  }
  removePerson(id) {
    const g = this.people.get(id);
    if (!g) return;
    this.clickables = this.clickables.filter((x) => x !== g.userData.hit);
    dropSwimmerModel(g);
    this.scene.remove(g);
    this.people.delete(id);
  }
  // A new shift starts with an empty deck: swimmers and visitors of the last one (their ids start again from 1) must
  // not be picked up by the next.
  resetActors() {
    for (const id of [...this.people.keys()]) this.removePerson(id);
    clearWheelchairs(this);
    this.incidentView.clearVisitors();
    this.warmPending = true; // (the first frame of the shift compiles what its incidents will show: warmShaders)
    this.staged = []; // (late models shown for two frames: admitLate)
    this.warmWaits = []; // (what the shift is still fetching: holdWarmUp)
    this.warmAsked = performance.now();
    this.loose?.reset(); // (the loose props stand where they stood)
    this.introPlan = null; // the coach walks in again
    this.coachMoments = null; // and nothing has startled him yet
  }
  // The coach: Coach Waters when the model is loaded and wanted, else the classic one (coach-model.mjs).
  makeCoach(choice = activeChoice(), look = "waters") {
    const group = character(this, { type: "coach", skin: 1, shape: 0.5 });
    attachCoachModel(group, choice, look);
    group.userData.wants = look;
    return group;
  }
  // Co-op (22 October 2026): every coach of the crew, each in its player's look; the local player's coach is the one the
  // camera follows, the Coach Cam looks through and the yellow ring marks; the others wear a ring in their player's colour
  // and their name (setCrewNames). One coach (single player) is exactly as before.
  crewGroup(sim, i) {
    const look = sim.coaches[i]?.look || "waters";
    let g = this.coachGroups[i];
    // (a coach's own model once it has loaded: until then he is Coach Waters)
    if (g && g.userData.wants === look && (g.userData.look === look || !crewModelReady(look))) return g;
    if (g) {
      this.scene.remove(g);
      if (g.userData.crewHalo) this.scene.remove(g.userData.crewHalo);
      if (g.userData.nameTag) this.scene.remove(g.userData.nameTag);
    }
    g = this.makeCoach(activeChoice(), look);
    this.scene.add(g);
    this.coachGroups[i] = g;
    if (i === 0) this.coach = g;
    return g;
  }
  setCrewNames(names = []) {
    this.crewNames = names;
    for (const g of this.coachGroups) if (g?.userData.nameTag) g.userData.nameTag.userData.text = null;
  }
  crewDecor(sim, i, g, local) {
    const u = g.userData;
    if (local) {
      if (u.crewHalo) u.crewHalo.visible = false;
      if (u.nameTag) u.nameTag.visible = false;
      return;
    }
    const info = coachInfo(sim.coaches[i].look),
      colour = new THREE.Color(info.colour);
    if (!u.crewHalo) {
      u.crewHalo = this.ring(0.57, colour);
      this.scene.add(u.crewHalo);
    }
    const c = sim.coaches[i];
    u.crewHalo.position.set(c.x, 0.034, c.z);
    u.crewHalo.visible = sim.status !== "ready" && !c.swimming && !c.waterTransition;
    const text = this.crewNames?.[i] || info.short;
    if (!u.nameTag) {
      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 64;
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: new THREE.CanvasTexture(canvas),
          depthTest: false,
          transparent: true,
        }),
      );
      sprite.scale.set(2.6, 0.65, 1);
      sprite.renderOrder = 10;
      sprite.userData.canvas = canvas;
      u.nameTag = sprite;
      this.scene.add(sprite);
    }
    if (u.nameTag.userData.text !== text) {
      const { canvas } = u.nameTag.userData,
        x = canvas.getContext("2d");
      x.clearRect(0, 0, 256, 64);
      x.font = letterFont(40, 800);
      x.textAlign = "center";
      x.textBaseline = "middle";
      x.lineWidth = 8;
      x.strokeStyle = "rgba(10,20,40,0.85)";
      x.strokeText(text, 128, 34);
      x.fillStyle = info.colour;
      x.fillText(text, 128, 34);
      u.nameTag.material.map.needsUpdate = true;
      u.nameTag.userData.text = text;
    }
    u.nameTag.position.set(g.position.x, g.position.y + 2.5, g.position.z);
    u.nameTag.visible = sim.status !== "ready";
  }
  // Change the coach's look now (How to play), keeping the classic one for going back.
  swapCoach(choice) {
    this.scene.remove(this.coach);
    this.coach = this.makeCoach(choice);
    this.scene.add(this.coach);
  }
  // Change the swimmers' look now (How to play): everyone on the deck is built again, the next sync makes them as chosen (a
  // cannonball man in the middle of his incident too).
  swapSwimmers() {
    for (const id of [...this.people.keys()]) this.removePerson(id);
    this.incidentView.clearVisitors();
  }
  slipPose(u, remaining, duration) {
    if (!(remaining > 0)) return;
    const elapsed = 1 - Math.min(1, remaining / duration),
      smooth = (t) => {
        t = Math.max(0, Math.min(1, t));
        return t * t * (3 - 2 * t);
      };
    const down = this.reducedMotion.matches
      ? 1
      : elapsed < 0.22
        ? smooth(elapsed / 0.22)
        : elapsed > 0.58
          ? 1 - smooth((elapsed - 0.58) / 0.42)
          : 1;
    // Characters face local +Z: negative X rotation puts their back on the deck.
    u.root.rotation.set((-Math.PI / 2) * down, 0, 0);
    u.root.position.set(0, (u.depth ?? 0.37) * down, -0.12 * (u.fit || 1) * down);
    u.arms.forEach((a, i) => a.rotation.set(-1.15 * down, 0, (i ? -0.35 : 0.35) * down));
    u.legs.forEach((l) => (l.rotation.x = 0.24 * down));
    u.puppet.arms = u.puppet.legs = true;
  }

  // `dt` drives the world, `realDt` the camera (the same, since the game no longer slows for a sting nor stops for a save: moments.mjs).
  sync(sim, time, dt = 0.016, realDt = dt) {
    const began = performance.now();
    this.clock = time;
    this.realDt = realDt;
    // (a station dragged somewhere else, by this player or a crew mate)
    if (sim.venue !== this.arranged && (sim.venue.base || sim.venue) === this.venue)
      this.rearrange(sim.venue);
    this.hand.update(sim, realDt);
    if (this.moment) this.moment.left -= realDt;
    this.shake = Math.max(0, (this.shake || 0) - dt * 1.4);
    for (const door of this.lockerDoors)
      door.hinge.rotation.y = door.side * 1.35 * doorOpening(sim.doors?.[door.side] || 0);
    const guide = guidanceState(sim),
      pulse = cuePulse(time, this.reducedMotion.matches);
    this.thinStart(sim, guide);
    this.syncSanitation(sim, time);
    syncLeak(this, sim, time, realDt); // (the pool's water level and the plant room: scene/leak-view.mjs)
    const light = this.incidentView.lightLevel(sim, time);
    const uniforms = this.water.material.uniforms;
    uniforms.uTime.value = time;
    // (At the Jumping Pool the water care is the hot tub's: its own water shows the dirt, scene/dive-view.mjs; the diving pool stays
    // clear.)
    const tubOnly = !!sim.venue?.dive;
    uniforms.uDirty.value = tubOnly ? 0 : sim.contamination / 100;
    uniforms.uBrown.value = tubOnly ? 0 : sim.waterBrown || 0;
    uniforms.uYellow.value = tubOnly ? 0 : sim.waterYellow || 0;
    uniforms.uLight.value = light.water;
    this.poolUniforms.uTime.value = time;
    this.poolUniforms.uCaustic.value = light.caustic * (this.leakRoom?.wet ?? 1); // (a drained pool is dry)
    this.flags.forEach((f, i) => {
      f.rotation.x = Math.sin(time * 1.4 + i * 0.5) * 0.06;
    });
    const active = (this.activeIds ||= new Set()); // (one set kept for every frame, 24 December 2026)
    active.clear();
    this.crowd = !!sim.crowdPanic?.(); // a cannonball man is in the pool: the swimmers in it hold still, and everyone panics
    for (const p of sim.people) {
      if (p.status === "gone") continue;
      active.add(p.id);
      const g = this.people.get(p.id) || this.addPerson(p);
      this.syncSwimmer(sim, p, g, time, dt);
    }
    for (const id of this.people.keys()) if (!active.has(id)) this.removePerson(id);
    syncWheelchairs(this, sim); // (Senior Aqua Fit's chairs, with their seniors or parked: scene/senior-view.mjs)
    this.syncCoach(sim, time, dt);
    this.syncRescue(sim, time);
    for (let i = this.handoffs.length - 1; i >= 0; i--) {
      const f = this.handoffs[i];
      f.elapsed += dt;
      const t = Math.min(1, f.elapsed / 0.3);
      f.mesh.position.set(
        f.from.x + (f.to.x - f.from.x) * t,
        1.1 + Math.sin(t * Math.PI) * 0.75 - t * 0.65,
        f.from.z + (f.to.z - f.from.z) * t,
      );
      f.mesh.rotation.y = t * 3;
      if (t === 1) {
        f.mesh.removeFromParent();
        this.handoffs.splice(i, 1);
      }
    }
    this.finPairs.forEach((g, i) => (g.visible = i < sim.finsAvailable));
    const selected = sim.get(sim.selected);
    this.selection.visible = !!selected;
    if (selected) {
      this.selection.position.set(selected.x, selected.status === "swim" ? -0.11 : 0.035, selected.z);
      this.selection.scale.setScalar(1 + Math.sin(time * 5) * 0.08);
    }
    // (2 January 2027: in the first guided shift, what the big hand points at shines more, app.mjs updateHand: the guest's
    // ring, wider, and their lane's glow below)
    const pointed = this.handFocus,
      shown = pointed?.target === "swimmer" ? sim.get(pointed.id) : null;
    if (shown) {
      this.selection.visible = true;
      this.selection.position.set(shown.x, 0.035, shown.z);
      this.selection.scale.setScalar(1.4 + Math.sin(time * 5) * 0.16);
    }
    const focus = sim.get(guide.swimmerId);
    this.guideAura.visible = !!focus;
    if (focus) {
      this.guideAura.position.set(focus.x, 0, focus.z);
      this.guideAura.userData.shell.material.opacity = 0.45 + pulse * 0.4;
      this.guideAura.userData.halo.scale.setScalar(1 + pulse * 0.22);
      this.guideAura.userData.shell.scale.set(1 + pulse * 0.1, 2.1 + pulse * 0.15, 1 + pulse * 0.1);
    }
    // The places a guest can be sent glow while one is selected: softly, a slow breath; the one under the mouse brighter, with
    // its rim, so it is plain that a click there sends them (`hoverLane`, bindInput).
    // (a lane whose swimmers are unhappy shows faintly: found in one pass over the guests, the lists of a filter for each lane made
    // a frame each until 24 December 2026)
    const lanesN = this.laneHighlights.length,
      unhappyIn = (this.unhappyLanes ||= []);
    unhappyIn.length = lanesN;
    for (let i = 0; i < lanesN; i++) unhappyIn[i] = false;
    if (lanesN)
      for (const p of sim.people)
        if (p.status === "swim" && p.h < 30 && p.lane >= 0 && p.lane < lanesN && Number.isInteger(p.lane))
          unhappyIn[p.lane] = true;
    for (let i = 0; i < this.laneHighlights.length; i++) {
      const m = this.laneHighlights[i],
        danger = sim.laneLocked ? sim.laneLocked(i) : false,
        open = !!guide.lanes && i !== guide.laneExcept,
        // (where the whole pool is the one place, any of it under the mouse)
        hot =
          open &&
          !danger &&
          (i === this.hoverLane || (this.laneHighlights.length === 1 && this.hoverLane >= 0)),
        unhappy = !danger && !open && unhappyIn[i],
        // (the lane the big hand points at: its frame at its strongest, the fill as any open lane's, so the water keeps its colour)
        aimed = open && !danger && pointed?.target === "lane" && pointed.lane === i;
      m.material.opacity = danger
        ? 0.1 + pulse * 0.16
        : aimed
          ? 0.3 + pulse * 0.12
          : hot
            ? 0.8
            : open
              ? 0.32 + pulse * 0.12
              : unhappy
                ? 0.07
                : 0;
      // (a glow that is not there is not drawn: it was, with an opacity of nothing, a transparent draw call for every lane in every frame;
      // the colour is worked out when it changes, not 3 powers a lane a frame; 24 December 2026. The warm-up draws it, as it does all that is hidden.)
      m.visible = m.material.opacity > 0.001;
      const hex = danger ? 0xff7a3d : open ? 0xffd84a : 0xff5d31;
      if (m.userData.glowHex !== hex) {
        m.userData.glowHex = hex;
        m.material.color.set(hex);
      }
      const rim = this.laneRims[i];
      if (rim) {
        rim.visible = open && !danger;
        rim.material.opacity = aimed ? 0.72 + pulse * 0.28 : hot ? 1 : 0.22 + pulse * 0.2;
      }
    }
    this.fx.begin();
    this.clock = time;
    this.syncClutter(sim, dt);
    this.updateEnvironment(sim, time, dt);
    this.loose?.update(sim, dt);
    if (this.cinematic) this.updateCinematic(this.realDt ?? dt);
    this.incidentView.sync(sim, time, dt);
    observeShift(this.fx, sim, time, dt);
    this.fx.light(this.incidentView.light);
    this.fx.update(dt, time);
    this.fx.end();
    this.makeAhead(realDt, began);
  }
  // What the shift will want is made ahead, a little a frame and never in a frame that is already long (24 December 2026): the
  // guests' models with their mixers and actions (swimmer-models.mjs `stockRigs`). Only what an arrival would otherwise build
  // in its own frame goes here.
  makeAhead(realDt, began = null) {
    // (and not in the frame of a newcomer, nor in the few after it: the next spare is made when the scene is quiet again)
    if (this.aheadRest > 0) return void this.aheadRest--;
    // (the frame's own cost, not the world's time step: on a screen held at 30 pictures a second the step is two ticks and a machine
    // that slow is the one that needs this most. Only a frame that has already cost a good deal is left alone.)
    if (began === null || performance.now() - began < 9)
      stockRigs() || stockDog() || stockKaren() || (this.venue?.seniors && stockChairs(this));
  }

  // Time of day, weather and the world beyond the deck. Indoor venues keep their fixed light. A shift with
  // `config.daylight = [from, to]` slides along the day scale as it plays; a storm (sim.stormLevel) darkens whatever
  // hour it is. Everything derives from one look, so the sky, fog, light, water and lamps never disagree.
  updateEnvironment(sim, time, dt) {
    // Reduced motion stills the scenery: flags, palms, fans, spotlights, waves and clouds hold one pose, and the
    // crowd stays seated. Content that follows the game (the scoreboard, the hour, the weather) still updates.
    const calm = this.reducedMotion.matches;
    time = calm ? 4.2 : time;
    this.wind.uWindTime.value = time;
    this.cheer = calm ? 0 : Math.max(0, this.cheer - dt * 0.22);
    this.hall?.update(time, dt, this, sim);
    for (const update of this.updaters) update(time, dt, this, sim);
    if (!this.sky) return;
    const cfg = sim.config || {},
      storm = sim.stormLevel?.() ?? 0,
      span = cfg.daylight;
    if (span || storm > 0.001) {
      const progress = clamp((sim.time || 0) / (cfg.duration || 1), 0, 1),
        t = span ? span[0] + (span[1] - span[0]) * progress : (DAY_TIMES[this.lightingName] ?? 0),
        key = Math.round(t * 2000) + ":" + Math.round(storm * 100);
      // The look only changes as fast as the sun moves: derive it again when that has made a difference.
      if (key !== this.lookKey || !this.dynamicLook) {
        this.lookKey = key;
        this.applyLook(dayLook(t, { azimuth: this.venue.sunAzimuth ?? 2.65, storm }), true);
      }
    } else if (this.dynamicLook) {
      this.lookKey = null;
      this.applyLook(this.staticLook, false);
    }
    this.ambience.storm = storm;
    this.sky.update(time, dt, this.look, {
      camera: this.camera,
      coach: this.viewMode === "coach",
      storm,
      reduced: this.reducedMotion.matches,
    });
    // A bolt in the storm: the app hears it as thunder, like a strike during a blackout.
    if (this.sky.consumeStrike()) this.incidentView.struck = true;
  }
  // Put a look on the lights, fog, water and lamps. `dynamic` looks come from the day scale each frame; the static
  // look is restored once when the shift no longer slides along it.
  applyLook(look, dynamic) {
    this.look = look;
    this.dynamicLook = dynamic;
    const share = this.share || NO_SHARE;
    this.hemi.color.set(share.skyColor ?? look.hemi[0]);
    this.hemi.groundColor.set(share.groundColor ?? look.hemi[1]);
    this.sun.color.set(look.sun[0]);
    this.sun.position.set(...look.sun[2]);
    this.fill.color.set(share.fillColor ?? look.fill[0]);
    this.fill.position.set(...look.fill[2]);
    this.baseLight.hemi = look.hemi[2] * share.hemi;
    this.baseLight.sun = look.sun[1] * share.sun;
    this.baseLight.fill = look.fill[1] * share.fill;
    this.baseLight.env = look.env * share.env;
    this.scene.fog.color.set(look.fog[0]);
    this.scene.fog.near = look.fog[1];
    this.scene.fog.far = look.fog[2];
    if (this.renderer) this.renderer.toneMappingExposure = look.exposure * this.brightness;
    if (dynamic) {
      this.bgColor ||= new THREE.Color();
      this.staticBackground ||= this.scene.background;
      this.scene.background = this.bgColor.set(look.background);
    } else if (this.staticBackground) {
      this.scene.background = this.staticBackground;
      this.staticBackground = null;
    }
    const u = this.water.material.uniforms,
      water = look.water;
    u.uShallow.value.set(...water.shallow);
    u.uDeep.value.set(...water.deep);
    u.uSky.value.set(...water.sky);
    u.uGlint.value.set(...water.glint);
    u.uGlow.value = water.glow || 0;
    if (u.uClarity) u.uClarity.value = water.clarity || 0;
    if (dynamic && look.dome) {
      const d = look.dome;
      u.uSun.value.copy(d.sunDir.y > 0.05 ? d.sunDir : d.moonDir);
    } else u.uSun.value.set(-0.35, 0.9, 0.3);
    this.ambience.glow = look.glow ?? 0;
    // Pool lamps: as built for the classic moods, following the hour on a sliding day.
    this.ambience.lamp = dynamic ? 0.3 + 0.7 * Math.min(1, (look.glow ?? 0) * 1.6) : 1;
  }

  syncSwimmer(sim, p, g, time, dt = 0.016) {
    const u = g.userData;
    // The Lazy River: a guest in a tube (or away round the loop) is the river view's (scene/river-view.mjs).
    if (sim.venue?.river && riverPose(this, sim, p, g, time, dt)) return;
    // The Wave Pool: a bather in the waves rides them (scene/wave-view.mjs).
    if (sim.venue?.waves && wavePose(this, sim, p, g, time, dt)) return;
    // The Rooftop Pool: chest-deep in the water, on a sunbed, up on the edge, in the gutter (scene/roof-view.mjs).
    if (p.chill && roofPose(this, sim, p, g, time, dt)) return;
    // The cruise ship: someone who slid into the pool, treading water (scene/cruise.mjs).
    if (sim.ship && cruisePose(this, sim, p, g, time, dt)) return;
    // The hot springs: anyone in a spring, sitting to the shoulders, wading or panicking (scene/onsen-view.mjs).
    if (sim.venue?.onsen && onsenPose(this, sim, p, g, time, dt)) return;
    // The Jumping Pool: a diver on the stairs, the board, in the air or swimming out; a guest in the hot tub (scene/dive-view.mjs).
    if (sim.venue?.dive && divePose(this, sim, p, g, time, dt)) return;
    // The crowd panics while a cannonball man is in the pool: a swimmer in the water is held where it is, upright, and hops with
    // its hands up like those who wait on the deck.
    const crowd = !!this.crowd,
      held = heldInWater(sim, p, crowd);
    const lying =
      (p.status === "swim" && (p.type !== "aqua" || p.aquaSwim)) ||
      (p.status === "evacuating" && p.evacWater) ||
      (p.status === "exit" && p.exitPhase === "water") ||
      p.status === "switch" ||
      (p.status === "fleeing" && p.fleePhase === "swim");
    // A swimmer on its front who is held stands up in the water (and lies down again when let go) over a third of a second,
    // not at once: `u.stand` goes from 0, on its front, to 1, standing. The crawl plays while it is mostly lying.
    const goal = held ? 1 : 0;
    // A dancer of the Aqua Disco's class (dance.mjs): in the water, in place, nothing wrong.
    const dancer =
        !!sim.venue?.class &&
        p.type === "aqua" &&
        p.status === "swim" &&
        !p.problem &&
        !p.aquaSwim &&
        !held &&
        !crowd,
      move = dancer ? danceAt(sim.time || 0) : null;
    u.stand = lying && u.lying ? u.stand + Math.max(-dt * 3, Math.min(dt * 3, goal - u.stand)) : goal;
    u.lying = lying;
    const swim = lying && u.stand < 0.5;
    const fit = u.fit || 1; // a model's height as a share of the classic swimmer's: how far back a swim or a climb sits it
    u.puppet.arms = u.puppet.legs = false;
    const walking =
      p.status === "enter" ||
      (p.status === "exit" && !["water", "climb"].includes(p.exitPhase) && !(p.highTen > 0)) ||
      (p.status === "evacuating" && !p.evacWater) ||
      (p.status === "arriving" && p.arrivalHold <= 0) ||
      (p.status === "queue" && p.type === "child" && p.path?.length > 0) || // a kid running about the Kids Pool's deck
      (p.status === "recovering" && p.recoveryStage === "to-bench") ||
      (p.status === "fleeing" && p.fleePhase === "run") ||
      (p.status === "trampoline" && ["toStairs"].includes(p.jumpStage)) ||
      (p.status === "massage" && p.massage === "walk") || // (off to the massage table)
      p.status === "racewalk"; // (the big moment's racers on their way to the blocks)
    g.position.set(
      p.x,
      swim ? -0.39 : held ? (p.type === "aqua" ? -0.75 : -0.82) : p.status === "swim" ? -0.75 : 0,
      p.z,
    );
    g.rotation.set(0, p.angle || 0, 0);
    u.root.rotation.set(0, 0, 0);
    u.root.position.set(0, 0, 0);
    // (the guests' limbs are set in loops, not by a closure each: a few for every guest in every frame, 24 December 2026)
    for (let i = 0; i < u.legs.length; i++) u.legs[i].visible = !u.rig; // a swimmer model's own legs show instead
    u.f.visible = p.hasFins && !sim.venue?.river && !sim.venue?.waves; // (a tube there, under the arm)
    u.hit.position.y = swim ? 0.25 : 0.9;
    u.shadow.visible = !swim && !held && p.status !== "swim";
    u.bandage.visible = !!p.bandaged;
    const base = u.baseScale || 1;
    const standing = (0.94 + (p.shape || 0) * 0.12) * base;
    if (swim) {
      u.root.rotation.x = Math.PI / 2;
      u.root.position.y = 0.27;
      u.root.scale.setScalar(0.85 * base);
      u.root.position.z = -0.65 * fit;
      const tempo =
        p.status === "evacuating" || p.status === "fleeing"
          ? 12
          : p.problem
            ? 0
            : Math.max(p.actualSpeed, p.status === "switch" ? 2 : 0) * 3.2;
      for (let i = 0; i < u.arms.length; i++)
        u.arms[i].rotation.set(Math.sin(time * tempo + u.phase + i * Math.PI) * 1.4, 0, i === 0 ? -0.2 : 0.2);
      for (let i = 0; i < u.legs.length; i++)
        u.legs[i].rotation.x = Math.sin(time * tempo * 1.4 + i * Math.PI) * 0.35;
      if (p.h < 35) u.root.rotation.z = Math.sin(time * 10) * 0.06;
    } else {
      u.root.scale.setScalar(standing);
      u.root.position.z = 0;
      const tempo = walking ? time * (p.status === "fleeing" ? 14 : 9) : time * 2.2;
      const movement = walking ? 0.55 : p.type === "aqua" ? 0.8 : 0.09;
      // An aqua guest warms up with aerobics arms while standing (in the queue, in the water); walking, they walk like
      // everyone else: the model plays its Walk clip and the classic arms swing plainly (the warm-up laid over a walk was the
      // flailing "spaghetti" arms the creator saw at the Aqua Disco, 17 October 2026).
      const aerobics = p.type === "aqua" && !walking;
      for (let i = 0; i < u.arms.length; i++)
        u.arms[i].rotation.set(
          Math.sin(tempo + u.phase + i * Math.PI) * movement,
          0,
          aerobics ? Math.sin(tempo) * 0.9 * (i ? 1 : -1) : 0,
        );
      // (The aerobics arms are in none of the clips; a dancer whose model has the routine's clip dances with it instead.)
      if (aerobics && !(dancer && u.rig?.actions[move.clip])) u.puppet.arms = true;
      // The Aqua Disco's class dances the instructor's routine, on the beat: a model plays the dance clips (syncModel below), a
      // classic swimmer's arms follow the same moves.
      if (dancer) {
        const up = (i) =>
          (move.move === "both" || (move.move === "right") === (i === 0) ? 1 : 0) *
          (0.55 + 0.45 * Math.cos(move.phase * Math.PI * 2));
        u.arms.forEach((a, i) => a.rotation.set(0, 0, (i ? -1 : 1) * (0.4 + 2.4 * up(i))));
      }
      for (let i = 0; i < u.legs.length; i++)
        u.legs[i].rotation.x = walking ? Math.sin(tempo + i * Math.PI) * 0.52 : 0;
      u.root.position.y = Math.sin(tempo * 2) * (walking ? 0.025 : 0.017);
      if (p.queasy) u.root.rotation.z = Math.sin(time * 2.6) * 0.085;
    }
    if (p.exitPhase === "climb" && p.status === "exit") {
      const t = p.exitProgress;
      g.position.y = -0.39 * (1 - t);
      u.root.rotation.x = (Math.PI / 2) * (1 - t);
      u.root.position.y = 0.27 * (1 - t);
      u.root.position.z = -0.65 * (1 - t) * fit;
      u.arms.forEach((a) => a.rotation.set(-1.5 * (1 - t), 0, 0));
      u.legs.forEach((l) => (l.rotation.x = -0.5 * Math.sin(t * Math.PI)));
      u.puppet.arms = u.puppet.legs = true;
    }
    u.soreEyes.visible = p.problem === "eyes";
    if (p.stomachWarning && !swim) {
      u.arms[0].rotation.x = -1.1;
      u.root.rotation.z = Math.sin(time * 4) * 0.08;
      u.puppet.arms = true;
    }
    let panicClip = false,
      lift = 0; // (how high a hop takes the classic swimmer off its feet)
    if (
      (p.status === "panic" ||
        ((sim.cleanup || (crowd && !sim.leak?.empty)) && p.status === "queue") ||
        held ||
        p.status === "fleeing" ||
        p.cheering > 0) && // (the hop after a high ten, incidents/asks.mjs)
      !seated(p) // (a senior in a wheelchair does not hop)
    ) {
      const running = p.status === "fleeing" || p.panicStyle === "circles";
      // A swimmer model that has the Panic clip hops on the spot with it, arms and all (with reduced motion it stands with
      // its hands up instead, like the classic swimmer).
      panicClip = !running && !this.reducedMotion.matches && !!u.rig?.actions.panic;
      u.arms.forEach((a, i) =>
        a.rotation.set(running ? Math.sin(time * 16 + i) * 0.4 : 0, 0, i ? -2.7 : 2.7),
      );
      u.puppet.arms = !panicClip; // hands up
      if (!running) {
        lift = panicClip || this.reducedMotion.matches ? 0 : Math.abs(Math.sin(time * 8 + u.phase)) * 0.42;
        u.root.position.y = lift;
        u.legs.forEach((l) => (l.rotation.x = -0.15));
        u.puppet.legs = !panicClip;
        if (panicClip) u.f.visible = false; // the fins stay on the floor: the feet are in the air
      } else if (!swim) {
        u.legs.forEach((l, i) => (l.rotation.x = Math.sin(time * 16 + i * Math.PI) * 0.7));
        u.root.position.y = this.reducedMotion.matches ? 0 : Math.abs(Math.sin(time * 16 + u.phase)) * 0.12;
      }
    }
    // Stopped for a high ten (incidents/asks.mjs): both hands up, waiting for the coach.
    if (p.highTen > 0 && !p.cheering) {
      u.arms.forEach((a, i) => a.rotation.set(-2.75, 0, i ? -0.3 : 0.3));
      u.puppet.arms = true;
    }
    if (lying && u.stand > 0 && u.stand < 1) {
      // On the way between lying on the water and standing in it: the pose is turned up, set into the water and grown as it goes.
      const flat = 1 - u.stand;
      g.position.y = -0.39 - 0.43 * u.stand;
      u.root.rotation.x = (Math.PI / 2) * flat;
      u.root.position.set(0, 0.27 * flat + lift, -0.65 * fit * flat);
      u.root.scale.setScalar((0.85 + (standing / base - 0.85) * u.stand) * base);
    }
    if (!swim && p.status !== "swim") {
      const lean = bumpLean(p, this.reducedMotion.matches);
      u.root.rotation.x += lean.x;
      u.root.rotation.z += lean.z;
    }
    if (waitingInWater(sim, p) || (p.status === "exit" && p.rescueRecover && p.exitPhase === "water")) {
      const struggling = sim.rescue?.victim === p.id && p.problem === "cramp",
        dazed = p.problem === "injured",
        motion = this.reducedMotion.matches ? 0 : 1;
      const wave = Math.sin(time * (struggling ? 8 : 3) + u.phase);
      g.position.y = -0.82;
      u.root.rotation.set(
        struggling ? wave * 0.09 * motion : 0,
        0,
        struggling
          ? Math.sin(time * 5 + u.phase) * 0.12 * motion
          : dazed
            ? Math.sin(time * 2.2 + u.phase) * 0.2 * motion
            : 0,
      );
      u.root.position.set(0, wave * (struggling ? 0.15 : 0.065) * motion, 0);
      u.root.scale.setScalar(base);
      u.shadow.visible = false;
      u.hit.position.y = 0.9;
      for (let i = 0; i < u.arms.length; i++) {
        const paddle = Math.sin(time * (struggling ? 10 : 3) + u.phase + i * Math.PI) * motion;
        u.arms[i].rotation.set(
          struggling ? 0.25 + paddle * 0.5 : paddle * 0.08,
          0,
          p.rescueRecover || dazed
            ? i
              ? -0.6
              : 0.6
            : (i ? -1 : 1) * (2.7 + paddle * (struggling ? 0.3 : 0.07)),
        );
      }
      for (let i = 0; i < u.legs.length; i++) {
        u.legs[i].rotation.x = 0;
        u.legs[i].visible = false;
      }
      u.f.visible = false;
      u.puppet.arms = u.puppet.legs = true;
    }
    if (p.status === "recovering" && p.recoveryStage === "resting") {
      g.position.y = 0.22 + (0.45 - (u.hipsY ?? 0.45)); // the hips stay where the classic swimmer's are, on the bench
      u.root.position.set(0, 0, 0);
      u.root.rotation.set(0, 0, 0);
      u.legs.forEach((l) => (l.rotation.x = -Math.PI / 2));
      u.arms.forEach((a) => a.rotation.set(-0.3, 0, 0));
      u.puppet.arms = u.puppet.legs = true;
    }
    swimmerDrop(this, p, g); // (the pool losing its water: scene/leak-view.mjs)
    this.incidentView.pose(sim, p, g, time);
    if (p.status === "massage") poseMassageGuest(this, sim, p, g, time);
    // Karen is near: hands over the ears, hunched, head shaking, until she has gone (a model's arms are the classic arms' while
    // they are up: the puppet).
    if (
      annoyPose(u, !swim && p.status !== "swim" && p.karenAnnoyed > 0, time, this.reducedMotion.matches) >
      0.001
    )
      u.puppet.arms = true;
    if (!swim && p.status !== "swim") this.slipPose(u, p.slipTime, 0.65);
    if (p.status === "swim" && p.actualSpeed > 0.3 && Math.random() < 0.04)
      this.splash(p.x, -0.16, p.z, 2, true);
    if (dancer && u.rig?.actions[move.clip]) u.puppet.arms = false; // the clip has the arms
    // The hot springs: cold through in the snow, hugging themselves and shivering (the ColdHug clip; the classic figure's arms
    // crossed over the chest).
    u.coldHug = !!sim.venue?.onsen && p.status === "queue" && (p.cold || 0) > SOAK.coldFrom;
    if (u.coldHug) {
      const shiver = this.reducedMotion?.matches
        ? 0
        : Math.sin(time * 38 + (u.phase || 0)) * 0.012 * (p.cold || 0);
      g.position.x += shiver;
      if (u.rig?.actions.cold) u.puppet.arms = false;
      else {
        u.arms[0].rotation.set(-1.25, 0.2, 0.95);
        u.arms[1].rotation.set(-1.25, -0.2, -0.95);
        u.puppet.arms = true;
      }
    }
    this.syncModel(p, g, swim, dt, panicClip, dancer ? move : null);
  }
  // Which guests need their skeleton stepped every frame (24 December 2026, the creator: "this lag should never happen"; the ordinary
  // frame's own share): the mixer is the biggest cost a guest has (24 bones, three or four tracks each), and nobody sees a guest far
  // outside the picture, nor the breathing of one standing in a queue at half the rate. `thinStart` makes the picture's frustum for the
  // frame, or none where the camera is not the overview's (the Coach Cam, the intro, the plant room, a ship that rolls the world).
  thinStart(sim, guide) {
    const cam = this.camera;
    THIN.view =
      !!cam &&
      this.viewMode !== "coach" &&
      !this.cinematic &&
      !this.belowCam &&
      !this.debugCam &&
      !sim.ship &&
      !this.tune?.has?.("nothin");
    THIN.keepA = sim.selected ?? -1;
    THIN.keepB = guide.swimmerId ?? -1;
    if (THIN.view)
      THIN.frustum.setFromProjectionMatrix(
        THIN.matrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
      );
  }
  // 0: every frame; 1: every second frame (waiting in the queue, standing, nothing posing it, not the one the player chose nor the one
  // the guide points at); 2: not at all (outside the picture by more than a long shadow).
  thinFor(p, g, u, rig) {
    if (!THIN.view || p.id === THIN.keepA || p.id === THIN.keepB) return 0;
    const sphere = THIN.sphere;
    sphere.center.set(g.position.x, 1, g.position.z);
    sphere.radius = THIN_REACH;
    if (!THIN.frustum.intersectsSphere(sphere)) return 2;
    if (
      p.status === "queue" &&
      !rig.moving &&
      (rig.current === "idle" || rig.current === "scratch") &&
      !u.puppet.arms &&
      !u.puppet.legs &&
      rig.weights.arms < 0.01 &&
      rig.weights.legs < 0.01
    )
      return 1;
    return 0;
  }
  // A swimmer model's clip and poses (swimmer-models.mjs): how fast the swimmer covers the ground, whether it swims, and
  // which limbs the poses above were set for.
  syncModel(p, g, swim, dt, panic = false, dance = null) {
    const u = g.userData;
    if (!u.rig) return;
    // (where it stood a frame ago, kept in two numbers and the rig's arguments in one object of the guest's own: a guest made a new
    // object of each for every frame, 24 December 2026)
    if (u.stepSeen) {
      const ax = u.stepX,
        az = u.stepZ;
      u.stepX = p.x;
      u.stepZ = p.z;
      if (dt > 0) u.footSpeed = Math.sqrt((p.x - ax) * (p.x - ax) + (p.z - az) * (p.z - az)) / dt;
    } else {
      u.stepSeen = true;
      u.stepX = p.x;
      u.stepZ = p.z;
    }
    setQueasy(g, !!p.queasy);
    try {
      const args = (u.rigArgs ||= {});
      const seat = seatState(p, u.footSpeed || 0);
      args.speed = swim ? 0 : u.footSpeed || 0;
      args.swim = swim;
      // The stroke follows the swimmer's pace; a swimmer in trouble barely moves, one fleeing flails.
      args.stroke =
        p.status === "evacuating" || p.status === "fleeing"
          ? 1.4
          : p.problem
            ? 0.25
            : Math.max(0.4, Math.min(1.5, Math.max(p.actualSpeed, p.status === "switch" ? 2 : 0) * 0.32));
      args.panic = panic;
      args.dance = dance;
      args.cold = !!u.coldHug;
      args.seat = seat.seat;
      args.stand = seat.stand;
      args.puppet = u.puppet;
      args.classic = u;
      // (the thinning is for this one call: another path that steps this rig, the river's, the roof's, a visitor's, is never thinned by it)
      u.rig.thin = this.thinFor(p, g, u, u.rig);
      u.rig.update(dt, args);
      u.rig.thin = 0;
    } catch (error) {
      // A failing model must not stop the shift: this swimmer is classic from here on.
      console.error(error);
      dropSwimmerModel(g);
      fillClassic(this, g, p);
    }
  }

  // A fresh model of a carried item (the third-person coach and the Coach Cam hands each hold their own): its Meshy model
  // (29 November 2026, prop-models.mjs `carriedModel`) in the place and at the size of the code-built item, which stands in.
  // `close`: seen in the Coach Cam's hands, so the finer pictures where they are in.
  carryObject(kind, close = false) {
    const item = this.incidentView.carryModel(kind);
    if (item) return item;
    const nameOf = (name) => (close && propReady(name + "-hd") ? name + "-hd" : name);
    const old = (build) => {
      const g = new THREE.Group();
      build(g);
      return g;
    };
    if (kind === "fins" && (this.venue.river || this.venue.waves)) {
      // A tube, held on edge.
      const g = new THREE.Group();
      const tube = carriedModel(nameOf("carry-tube"), tubeObject(this, 0, 0.72));
      tube.rotation.set(0, 0, Math.PI / 2);
      g.add(tube);
      return g;
    }
    if (kind === "fins") return carriedModel(nameOf("carry-fins"), finsObject(this));
    if (kind === "lifering") return carriedModel(nameOf("carry-lifering"), lifeRingObject(this));
    if (kind === "skimmer") {
      const skimmer = skimmerObject(this);
      return carriedModel(nameOf("carry-skimmer"), skimmer, [skimmer.getObjectByName("caught-waste")]);
    }
    if (kind === "chlorine")
      return carriedModel(
        nameOf("carry-chlorine"),
        old((g) => bucket(this, 0, 0, 0, g)),
      );
    if (kind === "relief")
      return carriedModel(
        nameOf("carry-relief"),
        old((g) => {
          this.cyl(0.12, 0.12, 0.36, 0x78c7ce, 0, 0, 0, g);
          this.cyl(0.08, 0.11, 0.1, 0xf9f2cf, 0, 0.24, 0, g);
        }),
      );
    if (kind === "goggles") return carriedModel(nameOf("carry-goggles"), gogglesObject(this));
    if (kind === "tray") {
      // The bar's tray (29 November 2026: held up over his head it is seen): round and silver, a margarita on it for each one
      // still to serve (`c.tray`, syncOneCoach).
      const g = carriedModel(
        nameOf("carry-tray"),
        old((t) => this.cyl(0.25, 0.23, 0.03, 0xc9d3d8, 0, 0, 0, t, 20)),
      );
      for (let i = 0; i < 3; i++) {
        const glass = propModel("margarita", { height: 0.18 }, (st) =>
          this.cyl(0.08, 0.02, 0.12, 0xe8f2b0, 0, 0.1, 0, st, 10),
        );
        glass.name = "tray-glass";
        glass.position.set(Math.cos(i * 2.09) * 0.13, 0.015, Math.sin(i * 2.09) * 0.13);
        g.add(glass);
      }
      return g;
    }
    return null;
  }
  // Something happened to the coach (app.mjs passes the shift's events): a new incident startles him, a save relieves
  // him, something gone wrong dismays him. His face and his Startle clip read these (syncCoach).
  coachMoment(type) {
    const m = (this.coachMoments ||= { clock: 0 });
    const kind = { incident: "startle", save: "save", catastrophe: "fail", "streak-broken": "fail" }[type];
    if (!kind) return;
    m[kind] = m.clock;
    if (kind === "startle") m.fresh = true;
  }
  syncCoach(sim, time, dt) {
    const crew = sim.coaches || [sim.coach];
    if (crew.length === 1) return this.syncOneCoach(sim, 0, this.coach, time, dt, true);
    const me = (this.meIndex = sim.actor ?? 0);
    for (let i = 0; i < crew.length; i++) {
      const g = this.crewGroup(sim, i);
      // (each coach as itself: what the sim says of "the coach" is this one while he is drawn)
      sim.as(i, () => this.syncOneCoach(sim, i, g, time, dt, i === me));
      this.crewDecor(sim, i, g, i === me);
    }
    for (let i = crew.length; i < this.coachGroups.length; i++)
      if (this.coachGroups[i]) this.coachGroups[i].visible = false;
  }
  syncOneCoach(sim, index, cg, time, dt, local) {
    const c = sim.coach,
      cu = cg.userData;
    const firstPerson = local && this.viewMode === "coach";
    if (local) {
      this.coachCam.want(c.look || "waters"); // (their own arms for the Coach Cam, asked for in good time)
      if (firstPerson) this.coachCam.update(sim, time, dt);
      else if (c.below || this.debugCam) this.followBelow(c, this.realDt ?? dt);
      else if (this.viewDirection && sim.status !== "ready") {
        if (this.belowCam) this.leaveBelow();
        this.followCoach(this.drawnAt?.(c) || c, this.realDt ?? dt, this.attention(sim));
      }
    }
    const rig = cu.rig;
    // Coach Waters walks in while the countdown runs, and is at the spawn point when it reaches zero. (A crew's other
    // coaches wait at their places.)
    let intro = null;
    if (rig && sim.status === "countdown" && index === 0) {
      this.introPlan ||= planIntro(sim);
      if (this.introPlan.length > 0)
        intro = { ...introAt(this.introPlan, sim.countdown), rate: this.introPlan.rate };
    }
    // (the intro cinematic's shots of the venue and its people are theirs alone: the coaches step out of them)
    cg.visible = !firstPerson && (!this.cinematic?.kind || COACH_SHOTS.has(this.cinematic.kind));
    // (a guest's own coach is drawn a little ahead of the shift, where the stick is taking him: net.mjs Predictor)
    const ahead = local && this.drawAhead ? this.drawAhead : null;
    cg.position.set(
      intro ? intro.x : c.x + (ahead?.dx || 0),
      c.y || 0,
      intro ? intro.z : c.z + (ahead?.dz || 0),
    );
    // (Swimming in the Wave Pool, he rides the swell like everyone in it.)
    if (sim.venue?.waves && c.swimming) cg.position.y += surfaceAt(sim.waves?.list || [], c.x);
    // (Wading in the rooftop pool: his feet on its floor.)
    if (sim.venue?.chill && c.wading) cg.position.y = (this.chillFloorAt || roofFloorAt)(c.x);
    const angle = intro ? intro.angle : c.angle || 0;
    // (0.3 of the way a tick, whatever the frame: 24 December 2026, it was 0.3 of the way a frame, which turned a coach faster the more
    // frames the screen drew)
    cg.rotation.y +=
      Math.atan2(Math.sin(angle - cg.rotation.y), Math.cos(angle - cg.rotation.y)) *
      (1 - Math.pow(0.7, Math.min(dt, 0.1) * 60));
    // (down in the plant room: on what he stands on, or hanging from the pipe, turned with the swing: scene/leak-view.mjs)
    const hanging = poseCoachBelow(cg, c, cu.look || c.look, this.leakRoom?.plan);
    if (!hanging && cg.rotation.x) cg.rotation.x = cg.rotation.z = 0;
    const walking = Math.hypot(c.vx || 0, c.vz || 0) > 0.2,
      air = (c.y || 0) > 0.03;
    cu.root.position.set(0, 0, 0);
    cu.root.rotation.set(0, 0, 0);
    const home = cu.carryHome || CARRY_HOME;
    cu.carry.position.set(home[0], home[1], home[2]);
    cu.carry.rotation.set(0, 0, 0);
    cu.arms.forEach((a) => (a.rotation.z = 0));
    cu.arms.forEach(
      (a, i) =>
        (a.rotation.x =
          c.carry && i === 1 ? -0.9 : air ? -0.5 : walking ? Math.sin(time * 12 + i * Math.PI) * 0.65 : 0),
    );
    cu.legs.forEach(
      (l, i) => (l.rotation.x = air ? -0.3 : walking ? Math.sin(time * 12 + i * Math.PI) * 0.65 : 0),
    );
    cu.root.position.y = walking && !air && !rig ? Math.abs(Math.sin(time * 12)) * 0.045 : 0; // the model bobs in its clips
    cu.root.rotation.x = c.dashTime > 0 && !this.reducedMotion.matches ? 0.25 : 0;
    if (local) {
      this.dashTrail.visible =
        !firstPerson && c.dashTime > 0 && sim.status === "playing" && !this.reducedMotion.matches;
      this.dashTrail.position.copy(cg.position);
      this.dashTrail.rotation.y = c.angle;
    }
    const coachLean = bumpLean(c, this.reducedMotion.matches);
    cu.root.rotation.x += coachLean.x;
    cu.root.rotation.z += coachLean.z;
    const scaleY = c.landing ? 1 - 0.17 * (c.landing / 0.18) : air ? 1 + Math.max(0, c.vy || 0) * 0.017 : 1;
    cu.root.scale.set(1 / Math.sqrt(scaleY), scaleY, 1 / Math.sqrt(scaleY));
    cu.shadow.position.y = 0.03 - (c.y || 0);
    cu.shadow.scale.setScalar(1 + (c.y || 0) * 0.25);
    if (local) {
      this.coachHalo.position.set(cg.position.x, (c.below ? c.ground || 0 : 0) + 0.034, cg.position.z);
      this.coachHalo.scale.setScalar(c.dashTime > 0 ? 1.18 : 1);
      this.coachHalo.visible = sim.status !== "ready" && !firstPerson && !this.cinematic;
      const offered = this.offer(sim),
        nearby = offered?.kind === "put-down" ? null : offered,
        marker = nearby || c.goal;
      this.actionHalo.visible = !!marker && sim.status === "playing";
      if (marker) {
        this.actionHalo.position.set(marker.x, (marker.y ?? 0) + 0.055, marker.z);
        this.actionHalo.scale.setScalar(1 + Math.sin(time * 5) * 0.08);
      }
    }
    cu.carry.visible = !!c.carry && !c.pole; // (both hands on the pipe: scene/leak-view.mjs)
    cu.carry.scale.setScalar(1 + (c.feedback || 0) * 1.1);
    if (c.carry !== cu.carryKind) {
      cu.glow?.dispose();
      cu.glow = null;
      cu.carry.clear();
      cu.carryKind = c.carry;
      // (which of the creator's placements it takes over his head, scene/carry-places.mjs: the fins are a tube at the river and
      // the waves)
      cu.carryPlace = c.carry === "fins" && (this.venue.river || this.venue.waves) ? "tube" : c.carry;
      const item = this.carryObject(c.carry);
      if (item) {
        cu.carry.add(item);
        // (lit up so it reads as an item from the game's camera: item-glow.mjs, the creator's look from the Coach Carry Bench)
        if (!this.headless) cu.glow = itemGlow(THREE, item, this.glowLook || GLOW);
      }
    }
    cu.glow?.update(time);
    if (c.carry === "tray") {
      let k = 0;
      for (const o of cu.carry.children[0]?.children || NONE)
        if (o.name === "tray-glass") o.visible = k++ < (c.tray || 0);
    }
    if (c.carry === "lifering") {
      cu.carry.position.set(0, 1.02, 0.55);
      cu.arms.forEach((a) => a.rotation.set(-1.15, 0, 0));
    }
    this.incidentView.poseCoach(sim, cu, time);
    // At the massage table: bent over the guest (the model plays its Massage clip), a short coach up on a little step.
    const massaging = !!c.massaging && !c.swimming,
      step = massaging ? coachInfo(cu.look || "waters").massageStep || 0 : 0;
    if (massaging) classicMassagePose(cu, time);
    cg.position.y += step;
    if (step && !cu.step) cg.add((cu.step = stepObject(this, step)));
    if (cu.step) cu.step.visible = step > 0;
    if (c.swimming || c.waterTransition) {
      const transition = c.waterTransition;
      const prone = transition
        ? transition.kind === "dive"
          ? Math.min(1, transition.t * 2)
          : 1 - transition.t
        : 1;
      cu.root.rotation.set((Math.PI / 2) * prone, 0, 0);
      cu.root.position.set(0, 0.27 * prone, -0.65 * prone);
      cu.root.scale.setScalar(1);
      cu.shadow.visible = false;
      const reaching = c.carry === "lifering" || c.carry === "fishnet";
      cu.arms.forEach((a, i) =>
        a.rotation.set(reaching ? Math.PI : Math.sin(time * 9 + i * Math.PI) * 1.3, 0, 0),
      );
      cu.legs.forEach((l, i) => (l.rotation.x = Math.sin(time * 13 + i * Math.PI) * 0.24));
      if (c.carry === "lifering") cu.carry.position.set(0, 1.88, 0.05);
      if (c.carry === "fishnet") {
        // Root is prone here: its local +Y points forward, so the pole is laid along +Y ahead of the coach.
        cu.carry.position.set(0, 0.7, -0.45);
        cu.carry.rotation.set(-Math.PI / 2 + 0.28, 0, 0);
        cu.carry.scale.setScalar(0.6);
      }
      if (local) {
        this.coachHalo.visible = false;
        this.dashTrail.visible = false;
      }
    } else cu.shadow.visible = true;
    if (!c.swimming && !c.waterTransition) this.slipPose(cu, c.slipTime, c.slipLength || 0.7);
    if (c.carry === "skimmer") {
      const waste = cu.carry.getObjectByName("caught-waste");
      if (waste) waste.visible = !!c.skimmerLoaded;
      cu.carry.visible = !(c.scoopTimer > 0);
    }
    // Something carried, on his feet and with nothing else to do with his hands: held up over his head with both arms, twice
    // its size (29 November 2026, the creator: "so they are clearly visible… both arms straight up and item is above head").
    // The model raises its arms over whatever its legs are doing (coach-model.mjs `lift`, the file's CarryUp), the classic
    // coach his two arms. Not in the water (SwimRing), at a job (the mop swept, a guest calmed, the massage), sliding on ice.
    // (And a high ten, incidents/asks.mjs: the same raised arms, empty-handed.)
    const lifting =
      (c.highTen > 0 || (!!c.carry && cu.carry.visible && cu.carry.children.length > 0)) &&
      !c.swimming &&
      !c.waterTransition &&
      !c.busy &&
      !c.calming &&
      !massaging &&
      !c.hammering && // (the hammer in his hand at the tank, its Hammer clip: incidents/leak.mjs)
      !c.pole &&
      !(c.onIce && c.sliding);
    if (!rig) liftClassic(cu, lifting);
    if (!rig && c.highTen > 0 && lifting) cu.arms.forEach((a, i) => a.rotation.set(0, 0, i ? -2.7 : 2.7));
    if (rig) {
      try {
        // What troubles him (render only): a new incident (the jolt), a heavy job, something urgent going unanswered.
        // (each coach his own moments: what startles one need not startle another, coachMoment)
        const moments = local ? (this.coachMoments ||= { clock: 0 }) : (cu.moments ||= { clock: 0 });
        moments.clock += dt;
        const since = (k) => (moments[k] == null ? null : moments.clock - moments[k]);
        const speed = Math.hypot(c.vx || 0, c.vz || 0);
        const heavy = !!c.busy && HEAVY_JOBS.has(c.busy.kind);
        // (the loudest problem is looked for again every twentieth of a second, not every frame: it sorts a list of them, and the face
        // that reads it eases over a tenth; 24 December 2026)
        let urgency = 0;
        if (sim.status === "playing") {
          if (!(moments.clock - (moments.alertAt ?? -1) < 0.05) || moments.clock < moments.alertAt) {
            moments.alertAt = moments.clock;
            moments.urgency = sim.loudestAlert?.()?.urgency || 0;
          }
          urgency = moments.urgency;
        }
        // (the intro cinematic: he stands where he will walk in from, then jumps and freaks out on cue)
        const cine = local && this.cinematic ? this.cinematic.coach : null;
        const startle = !!moments.fresh || !!cine?.startle;
        moments.fresh = false;
        if (cine) cine.startle = false;
        rig.update(dt, {
          speed: cine ? 0 : speed,
          intro: cine ? null : intro,
          prone: !!(c.swimming || c.waterTransition),
          ring: c.carry === "lifering",
          busy: !!c.busy,
          ice: c.onIce ? (c.sliding ? "slide" : "skate") : null,
          heavy,
          startle,
          urgent: cine ? !!cine.urgent : urgency >= 80,
          massage: massaging,
          lift: lifting,
          pole: !!c.pole,
          hammer: !!c.hammering,
        });
        liftCarry(cu, rig);
        if (c.hammering) holdInHand(cu, rig); // (the hammer in his right hand while he pounds: not over his head)
        rig.face?.update(dt, {
          mood: coachMood({
            slipping: c.slipTime > 0,
            startled: since("startle"),
            struggling: heavy || (!!c.swimming && c.carry === "lifering" && !!sim.rescue),
            saved: since("save"),
            failed: since("fail"),
            urgency: cine ? cine.urgency : urgency,
            moving: !cine && (speed > 0.9 || !!c.swimming),
          }),
          still: this.reducedMotion?.matches,
        });
      } catch (error) {
        // A failing model must not stop the shift: show the classic coach from here on.
        console.error(error);
        dropCoachModel(cg);
      }
    }
    // The coach's sounds (render side: audio.coachFrame, the app's): his footsteps, and his voice as a trouble clip starts.
    this.onCoach?.(index, c, { local, clip: rig?.current ?? null, look: cu.look || c.look || "waters" });
  }

  syncRescue(sim, time) {
    for (const r of sim.lifeRings || []) {
      const g = this.ringModels[r.id],
        hit = this.ringHits[r.id],
        glow = this.ringGlows[r.id],
        light = this.ringLights[r.id];
      g.visible = r.state !== "coach" && r.state !== "air"; // (in the air: scene/hands-view.mjs)
      g.rotation.set(0, 0, 0);
      g.scale.setScalar(1);
      const pulse = this.reducedMotion.matches ? 1 : 0.5 + 0.5 * Math.sin(time * 5);
      const needed = !!sim.rescue && sim.rescue.stage === "stranded";
      if (r.state === "wall") {
        // (where the venue's board holds it, when its builder says: scene/harbourside.mjs; else on the classic mount)
        // (a board dragged somewhere else takes its ring: parts.mjs)
        const at = this.ringOwn?.[r.id] || this.ringAt?.[r.id],
          part = this.parts?.get("ring" + r.id);
        g.position.set(at?.x ?? r.mount.x, at?.y ?? 1.65, at?.z ?? r.mount.z);
        if (part?.moved) {
          // (the mount is the board's own point now; the ring keeps its place before the board)
          const was = this.venue.ringMounts[r.id];
          carried(part, at?.x ?? was.x, at?.z ?? was.z, g.position);
        }
        g.rotation.y = r.mount.angle;
        if (needed) g.scale.setScalar(1.04 + pulse * 0.08);
      } else if (r.state === "deck") {
        g.position.set(r.x, 0.17, r.z);
        g.rotation.x = -Math.PI / 2;
      } else if (r.state === "victim") {
        const p = sim.get(r.owner);
        if (p) {
          const y =
            p.status === "injured"
              ? 0.17
              : p.exitPhase === "water"
                ? -0.1
                : p.exitPhase === "climb"
                  ? -0.1 + p.exitProgress * 0.9
                  : 0.8;
          g.position.set(p.x + (p.status === "injured" ? 0.9 : 0), y, p.z);
          g.rotation.x = -Math.PI / 2;
        }
      }
      hit.position.copy(g.position);
      if (r.state === "coach") hit.position.set(r.mount.x, 1.65, r.mount.z);
      hit.layers.mask = sim.level >= 2 && ["wall", "deck", "coach"].includes(r.state) ? 1 : 0;
      glow.visible = needed && ["wall", "deck"].includes(r.state);
      const a = r.state === "wall" ? r.mount.angle : 0;
      glow.position.set(r.x + Math.sin(a) * 0.55, 0.035, r.z + Math.cos(a) * 0.55);
      glow.scale.setScalar(0.93 + pulse * 0.16);
      glow.children[0].material.opacity = 0.22 + pulse * 0.24;
      light.position.set(glow.position.x, 0.65, glow.position.z);
      light.intensity = glow.visible ? 1.8 + pulse * 2 : 0;
    }
  }

  // What lies about the deck and what is in the air (hands.mjs), and where a throw would land while the player aims
  // (scene/hands-view.mjs).
  syncClutter(sim, dt) {
    const view = (this.handsView ||= new HandsView(this));
    view.prepare();
    view.sync(sim, this.clock, dt);
  }
  // Where the mouse points on the floor, or the guest under it: where a thrown thing goes (the right button, app.mjs).
  aimAt(x, y) {
    const floor = this.floorUnder(x, y, FLOOR_SPOT),
      over = this.raycaster.intersectObjects(this.clickables, false)[0]?.object;
    if (over?.userData.kind === "swimmer") {
      // (their place in the scene's own space, as the floor's is)
      const p = this.scene.worldToLocal(over.getWorldPosition(FLOOR_SPOT));
      return { x: p.x, z: p.z };
    }
    if (!floor || this.floorRay.direction.y > -0.05) return null; // (above the floor's horizon: straight ahead)
    return { x: floor.x, z: floor.z };
  }
  // The floor under (x, y) of the screen (-1 to 1) in the scene's own space, into `out`; null where the ray never comes down to it.
  // The cruise ship's roll is the scene's own turn, so the ray is taken into the scene before it meets the floor (2 January 2027: met
  // with the world's floor, a throw and a dragged station landed up to 2 m beside the pointer on a rolling deck). `this.camera` is
  // the eye of the view in use, the Coach Cam's too. `raycaster` is left aimed in the world's space, for picking.
  floorUnder(x, y, out) {
    this.pointer.set(x, y);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const ray = this.floorRay.copy(this.raycaster.ray),
      turn = this.scene.rotation;
    if (turn.x || turn.y || turn.z) ray.applyMatrix4(this.unturn.copy(this.scene.matrixWorld).invert());
    return ray.intersectPlane(FLOOR, out);
  }
  showIncident(x, z) {
    if (!this.incident) {
      this.incident = pooObject(this);
      this.scene.add(this.incident);
    }
    this.incident.visible = true;
    this.incident.position.set(x, 0, z);
  }
  syncSanitation(sim, time) {
    const q = sim.cleanup,
      c = sim.coach;
    this.sanitationGroup.visible = sim.level >= 3;
    this.skimmerRack.visible = !away(sim, "skimmer");
    if (q?.stage === "floating") {
      this.showIncident(q.x, q.z);
      this.incident.position.y = (this.floatY ?? -0.15) + Math.sin(time * 3) * 0.065;
      this.incident.rotation.y = q.elapsed * 0.55;
    } else if (this.incident) this.incident.visible = false;
    // A wee in the pool: a yellow cloud spreading from where it happened, fading as the chlorine clears the water.
    if (q?.kind === "pee") {
      if (!this.peeCloud) {
        this.peeCloud = this.decal(this.glowMap, 1, 1, 0xffe14a, 0.75, false);
        this.peeCloud.rotation.x = -Math.PI / 2;
        this.scene.add(this.peeCloud);
      }
      const r = Math.min(7, 1.2 + q.elapsed * 0.9);
      this.peeCloud.visible = true;
      this.peeCloud.position.set(q.x, (this.floatY ?? -0.15) + 0.18, q.z);
      this.peeCloud.scale.set(r * 2, r * 2, 1);
      this.peeCloud.material.opacity = Math.min(0.8, (sim.waterYellow || 0) * 1.1);
    } else if (this.peeCloud) this.peeCloud.visible = false;
    this.scoopCast.visible = !!(c.scoopTimer > 0 && c.scoopTarget);
    if (this.scoopCast.visible) {
      const from = new THREE.Vector3(c.x, 1.05, c.z),
        progress = 1 - c.scoopTimer / 0.42,
        to = new THREE.Vector3(
          c.scoopTarget.x,
          (this.floatY ?? -0.15) + 0.07 + Math.sin(progress * Math.PI) * 0.35,
          c.scoopTarget.z,
        ),
        delta = to.clone().sub(from);
      this.scoopShaft.position.copy(from).add(to).multiplyScalar(0.5);
      this.scoopShaft.scale.y = delta.length();
      this.scoopShaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
      this.scoopNet.position.copy(to);
    }
  }

  // (the click target of what lies on the deck, one shape for all; made with the venue so the first fin dropped makes nothing)
  dropHitShape() {
    return this.geo("drop-hit", () => new THREE.SphereGeometry(0.52, 6, 5));
  }
  // The effects are painted sprites in two instanced meshes with fixed buffers (scene/effects.mjs; 26 December 2026), particles
  // from a fixed pool: nothing is made when a splash falls. These are the names the game calls.
  // One of each for the shift's warm-up: written into the buffers, so the first frame sends them and the atlas to the card.
  warmParticles() {
    const before = this.particles.length,
      cheer = this.cheer; // (a burst makes the crowd cheer: not at the start of a shift)
    this.splash(0, 0, 0, 1, true);
    this.splash(0, 0, 0, 1, false);
    this.bigSplash(0, 0, 0.03);
    this.sparkle(0, 0, 2);
    this.fireworks(0, 0, 1);
    this.confetti();
    this.burst(0, 0, false);
    this.cheer = cheer;
    this.fx.begin();
    this.fx.update(0);
    this.fx.end();
    for (const p of this.particles.splice(before)) this.particleSpare.push(p);
    return new THREE.Group();
  }
  splash(x, y, z, n = 9, quiet = false, color = 0xc4f7e8) {
    if (y < 0.1) splashWater(this, x, z, quiet ? 0.4 : 1);
    if (!this.noParticles) this.fx.splash(x, y, z, n, quiet, color);
  }
  // Big radial splash for cannonballs, fish drops and trampoline landings.
  bigSplash(x, z, size = 1) {
    splashWater(this, x, z, size * 1.4);
    if (!this.noParticles) this.fx.bigSplash(x, z, size);
  }
  // Rising sparkles for first aid.
  sparkle(x, z, n = 16) {
    if (!this.noParticles) this.fx.sparkle(x, z, n);
  }
  // Fireworks (Phase 3: the big moment's headline drop and its wins): a few bursts of bright sparks high over the pool.
  fireworks(x = 0, z = 0, bursts = 4) {
    if (!this.noParticles) this.fx.fireworks(x, z, bursts);
  }
  confetti() {
    if (!this.noParticles) this.fx.confetti();
  }

  // What the overview must not have in its way, the near walls, the ceiling and the sky, as the view of the moment wants them: up for the
  // Coach Cam and for the intro's low shots. (Whatever takes them for a moment gives them back through here: the room's reflections, taken
  // during the intro's first shot, left the coach before an empty sky: 26 December 2026.)
  closeRoom() {
    const k = this.cinematic,
      coach = this.viewMode === "coach";
    this.hall?.setCoach(k ? k.kind !== "crane" : coach);
    this.showSky(k ? this.venue.id !== "onsen" : coach); // (the springs have their own painted sky round them)
  }
  // The sky, up or down. Its colours, clouds and balloons follow the hour only while it is up, so they are brought up to date as it comes: the
  // first picture with it had a white sky, and a balloon's basket in the middle of the pool (26 December 2026).
  showSky(on) {
    const sky = this.sky;
    sky?.setVisible(on);
    if (on)
      sky?.update(sky.time || 0, 0, this.look, {
        camera: this.camera,
        storm: sky.storm || 0,
        reduced: this.reducedMotion?.matches,
      });
  }
  // Switch between the overview camera and the first-person Coach Cam (hands, head bob, mouse look).
  setViewMode(mode, sim = null) {
    const next = mode === "coach" ? "coach" : "overview";
    if (next === this.viewMode && !sim) return;
    if (next === "coach" && propAsked("carry-fins")) for (const name of CARRY_HD) loadProp(name);
    this.viewMode = next;
    // The sky, the horizon and the hall's upper structure are only for the Coach Cam: the overview looks down on
    // the room like a dollhouse and would find them in its way.
    this.closeRoom();
    if (this.coachCam?.inline) this.coachCam.inline.visible = next === "coach"; // ?handsinline: not in the overview
    if (next === "coach" && sim) this.coachCam.reset(sim);
    if (next !== "coach" && typeof document !== "undefined" && document.pointerLockElement)
      document.exitPointerLock?.();
    this.resize();
  }
  // How many drawing pixels a CSS pixel gets: the app's graphics plan (gfx.mjs: a budget of pixels on a touch device, a lighter tier
  // after a crash, the governor's scale), else the screen's own ratio, at most 1.7 (or what ?dpr asks for).
  pixelRatio(w, h) {
    if (this.lookScale) return Math.min(2.5, Math.max(0.5, this.lookScale)); // (the Look tuner's pixel ratio)
    const gfx = globalThis.__poolGfx;
    if (gfx?.plan) return gfx.plan.ratio(w, h, gfx.scale);
    return Math.min(devicePixelRatio, Math.max(0.5, this.tune.number("dpr", 1.7)));
  }
  // Sharper pictures at a slant (anisotropic filtering): every picture a material draws with gets the level, looked for every
  // 2 s (a guest, a visitor or a model may have come) and at once in the shift's warm-up (`force`). A picture the graphics card
  // does not hold yet takes the level with its first upload. One it holds already is told directly, one parameter on its
  // texture (`setSharpness`): until 13 November 2026 it was flagged as changed instead, and the whole picture was sent again,
  // which is what stalled the game a second or two after a visitor came in (Carl's and the dog's 1024 px, Karen's two 1536 px:
  // 8 to 20 ms where it was measured, 1.3 s once under load). Nothing is made here: no arrays, no closures per material.
  sharpenTextures(force = false) {
    const want = this.lookAniso || globalThis.__poolGfx?.plan?.anisotropy;
    this.sharpLevel =
      want && this.renderer
        ? Math.max(1, Math.min(want, this.renderer.capabilities.getMaxAnisotropy?.() || 1))
        : 0;
    if (!this.scene) return;
    if (!force && performance.now() - (this.tendedAt || 0) < 2000) return;
    this.tendScene();
  }
  // One walk over the scene for what its materials need looking after: their pictures' sharpness (above) and the flat
  // see-through shapes (below).
  tendScene() {
    this.tendVisit ||= (o) => {
      const m = o.material;
      if (!m) return;
      if (Array.isArray(m)) for (let i = 0; i < m.length; i++) this.tendMaterial(m[i], o);
      else this.tendMaterial(m, o);
    };
    this.tendedAt = performance.now();
    this.scene.traverse(this.tendVisit);
    this.coachCam?.scene?.traverse(this.tendVisit);
  }
  tendMaterial(m, o) {
    if (this.sharpLevel) this.sharpenMaterial(m);
    // A see-through, two-sided material is drawn by three.js in two passes (its back, then its front), and flagged as changed
    // before each: its shader is looked up and its uniforms sent again, twice a frame. On a flat shape (the rings round the
    // guests and stations, the discs, the decals) one pass draws exactly the same picture, so those are drawn in one
    // (13 November 2026: twelve of them in every pool, a third of what a frame allocated).
    if (
      m.transparent === true &&
      m.side === THREE.DoubleSide &&
      m.forceSinglePass === false &&
      m.isMeshBasicMaterial &&
      flatShape(o.geometry)
    )
      m.forceSinglePass = true;
  }
  sharpenMaterial(m) {
    const level = this.sharpLevel;
    for (let k = 0; k < SHARP_SLOTS.length; k++) {
      const t = m[SHARP_SLOTS[k]];
      if (t && t.isTexture && t.anisotropy !== level) this.setSharpness(t, level);
    }
  }
  // The level on a picture; on the graphics card's copy too if it has one, as three.js would set it on an upload (the same
  // conditions: WebGLTextures' setTextureParameters), without the upload.
  setSharpness(t, level) {
    t.anisotropy = level;
    const r = this.renderer,
      props = r.properties?.get(t),
      held = props?.__webglTexture;
    if (!held) return;
    const ext = r.extensions?.has("EXT_texture_filter_anisotropic")
      ? r.extensions.get("EXT_texture_filter_anisotropic")
      : null;
    // (a kind of texture this does not know, or no way to reach it: the old way, the whole picture again)
    if (
      !r.state?.bindTexture ||
      t.isCubeTexture ||
      t.isData3DTexture ||
      t.isDataArrayTexture ||
      t.isCompressedArrayTexture
    ) {
      t.needsUpdate = true;
      return;
    }
    if (!ext || t.magFilter === THREE.NearestFilter) return;
    if (t.minFilter !== THREE.NearestMipmapLinearFilter && t.minFilter !== THREE.LinearMipmapLinearFilter)
      return;
    if (t.type === THREE.FloatType && !r.extensions.has("OES_texture_float_linear")) return;
    const gl = r.getContext();
    r.state.bindTexture(gl.TEXTURE_2D, held);
    gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, level);
    props.__currentAnisotropy = level;
    this.sharpenedLive = (this.sharpenedLive || 0) + 1; // (for checks and the log: pictures told without an upload)
  }
  // Where a guest can be sent in a pool with a basin, as rectangles on the water (x across, its width, its length): each lane,
  // zone or lap lane; or the whole pool where it is one place (the Kids Pool, the rooftop's water).
  laneSpots() {
    const v = this.venue,
      P = v.pool || {};
    // (one place to click: the Kids Pool's or the rooftop's water, and a guided shift's pool one lane wide, spatial.mjs withLanes)
    if ((v.kids || (v.lanes.length === 1 && !v.laneRopes)) && P.halfX && P.halfZ)
      return [{ x: 0, w: P.halfX * 2 - 0.5, l: P.halfZ * 2 - 0.6 }];
    return v.lanes.map((x) => ({ x, w: 3.0, l: 16 }));
  }
  // The view's size in CSS pixels, kept from the last resize: reading the container's size in a frame, after the tags over the
  // guests had moved, made the browser lay the whole page out again, once for every guest (3 November 2026). A ResizeObserver
  // forgets it when the container changes size some other way.
  viewSize() {
    if (!this.view) {
      this.view = { w: this.container.clientWidth, h: this.container.clientHeight };
      if (!this.viewWatch && typeof ResizeObserver === "function") {
        this.viewWatch = new ResizeObserver(() => (this.view = null));
        this.viewWatch.observe(this.container);
      }
    }
    return this.view;
  }
  resize() {
    this.view = null;
    const { w, h } = this.viewSize();
    if (this.renderer) {
      const ratio = this.pixelRatio(w, h);
      if (ratio !== this.renderer.getPixelRatio()) this.renderer.setPixelRatio(ratio);
      // (drawn with fewer pixels than the screen has: the last pass sharpens them up, scene/picture.mjs)
      if (this.picture) this.picture.sharpen = ratio < (globalThis.devicePixelRatio || 1) * 0.92 ? 0.3 : 0;
    }
    this.renderer?.setSize(w, h);
    if (this.viewMode === "coach") {
      // Full-screen first-person projection: no view offset for the overview's HUD framing.
      this.camera.clearViewOffset();
      this.camera.aspect = w / h;
      this.camera.near = 0.06;
      this.camera.fov = this.coachCam.verticalFov(w / h);
      this.camera.updateProjectionMatrix();
      this.coachCam.resize(w / h);
      return;
    }
    // (the overview never comes nearer than about 14 m to anything: a near plane at 1 m, not 0.1, gives the depth buffer ten times
    // the precision, so a surface a few mm over another never fights it for the pixels on any graphics card)
    this.camera.near = 1;
    this.camera.aspect = w / h;
    this.camera.fov = 42;
    const reserve = w <= 620 ? (h <= 740 ? Math.max(220, 820 - h * 0.9) : 150) : h <= 540 ? 86 : 0;
    this.playHeight = Math.max(150, h - reserve);
    // Extend the camera below the play area: room scenery fills behind the touch HUD too.
    this.camera.setViewOffset(w, this.playHeight, 0, 0, w, h);
    // Frame for width instead of shrinking the entire room to fit inside a tabletop margin.
    this.viewDirection = new THREE.Vector3(-0.65, 0.76, 0).normalize();
    const distance = Math.max(
      20.5,
      Math.min(64, 30 / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect)),
    );
    this.cameraDistance = distance * (this.venue.cameraScale || 1);
    this.placeCamera();
  }
  // ?nolights: only the sun, the fill and the two sky lights stay (every lamp, the fuse box and the flashlight go).
  stripLocalLights() {
    const gone = [];
    for (const root of [this.scene, this.coachCam?.scene])
      root?.traverse((o) => {
        if (o.isPointLight || o.isSpotLight) gone.push(o);
      });
    for (const light of gone) light.removeFromParent();
  }
  placeCamera() {
    this.camera.position
      .copy(this.target)
      .addScaledVector(this.viewDirection, this.cameraDistance / (this.zoom * this.autoZoom));
    this.camera.lookAt(this.target);
    if (this.shake > 0 && !this.reducedMotion.matches) {
      const s = this.shake * 0.35;
      this.camera.position.x += Math.sin(this.clock * 61) * s;
      this.camera.position.z += Math.cos(this.clock * 53) * s;
      this.camera.position.y += Math.sin(this.clock * 47) * s * 0.5;
    }
    this.camera.updateMatrixWorld(true);
  }
  // The intro cinematic (scene/intro-cinematic.mjs): three short shots before the countdown, the coach standing where he will walk
  // in from. Returns its length in seconds. The app holds the shift meanwhile (app.mjs) and ends it early on a key or a click.
  startCinematic(sim, { hold = false } = {}) {
    this.introPlan ||= planIntro(sim);
    const c = sim.coach,
      at =
        this.introPlan.length > 0
          ? introAt(this.introPlan, sim.countdown || this.introPlan.seconds)
          : { x: c.x, z: c.z, angle: c.angle ?? Math.PI / 2 };
    const side = this.viewDirection || { x: -0.65, z: 0 };
    this.cinematic = {
      t: 0,
      plan: planCinematic(sim.venue, at, { x: side.x, z: side.z }, this.cineSpots || {}),
      shot: -1,
      coach: {},
      hold, // (the page holds the clock while it comes up from black: app.mjs)
    };
    this.fx?.clear(); // (confetti of the last shift's win still in the air would pass across the lens: 26 December 2026)
    this.updateCinematic(0);
    return this.cinematic.plan.total;
  }
  endCinematic() {
    if (!this.cinematic) return;
    this.cinematic = null;
    this.closeRoom();
    this.resize(); // (the overview's own lens, framing and near plane back)
    this.onCinematic?.(-1, null);
  }
  updateCinematic(dt) {
    const k = this.cinematic;
    // (a long frame, a hitch or the first frame's warm-up, never eats into a shot)
    if (!k.hold) k.t += Math.min(dt, 1 / 20);
    const at = cinematicAt(k.plan, k.t, this.clock, this.reducedMotion.matches);
    if (!at) return this.endCinematic();
    k.inShot = at.inShot; // (for the venue's own subjects: the snow monkey peeking out)
    // (its last half second: the page dips to black, app.mjs)
    if (!k.dipping && k.plan.total - k.t <= FADE_OUT) {
      k.dipping = true;
      this.onCinematicDip?.(FADE_OUT);
    }
    if (at.index !== k.shot) {
      k.shot = at.index;
      // the coach acts each shot: still and sure of himself, then a jolt and the freak-out (syncCoach reads k.coach)
      k.coach = at.kind === "nervous" ? { startle: true, urgent: true, urgency: 95 } : { urgency: 0 };
      k.kind = at.kind;
      // (in or out of the picture from this frame: syncCoach, which drew him already, has the last shot's kind)
      if (this.coach) this.coach.visible = COACH_SHOTS.has(at.kind);
      // (a low shot looks where the overview never does: the room's near walls and roof are up for it, as for the Coach Cam)
      this.closeRoom();
      this.onCinematic?.(at.index, at.kind);
    }
    const { w, h } = this.viewSize(),
      cam = this.camera;
    cam.clearViewOffset();
    cam.aspect = w / h;
    cam.near = 0.15;
    cam.fov = at.fov;
    cam.updateProjectionMatrix();
    // (in the venue's frame: on the Cruise Ship the camera rides the deck as she rolls)
    const pos = new THREE.Vector3(at.pos.x, at.pos.y, at.pos.z).applyMatrix4(this.scene.matrixWorld),
      look = new THREE.Vector3(at.look.x, at.look.y, at.look.z).applyMatrix4(this.scene.matrixWorld);
    cam.position.copy(pos);
    cam.up.set(0, 1, 0);
    cam.lookAt(look);
    cam.updateMatrixWorld(true);
  }
  // Brief camera shake for big moments (skipped with reduced motion).
  kick(amount = 0.5) {
    this.shake = Math.max(this.shake || 0, amount);
  }
  // An incident sting: for a moment the overview makes room for the incident as well as the coach. The Coach
  // Cam never turns the player's head, and reduced motion keeps the camera still.
  focusMoment(x, z, seconds) {
    if (this.viewMode === "coach" || this.reducedMotion.matches || !Number.isFinite(x + z)) return;
    this.moment = { x, z, left: seconds };
  }
  // What the shift says happened that shows on somebody (app.mjs hands on every event): hearts for a happy goodbye, the clap of a
  // high ten, the whistle's rings, the streaks of a slip. View only.
  feel(e, sim) {
    const fx = this.fx;
    if (this.noParticles || !fx) return;
    if (e.type === "served" && e.happy) {
      const g = this.people.get(e.id);
      if (g?.visible) fx.hearts(g.position.x, g.position.y + 1.9, g.position.z);
    } else if (e.type === "high-ten") fx.clap(e.x, 2.3, e.z);
    else if (e.type === "whistle") fx.whistle(sim.coach.x, (sim.coach.y || 0) + 1.5, sim.coach.z);
    else if (e.type === "slip") fx.skid(e.x, e.z, this.people.get(e.id)?.rotation.y || 0);
    else if (e.type === "coach-slip" && !e.below) fx.skid(e.x, e.z, sim.coach.angle || 0);
  }
  // Save payoff: a fountain of confetti from the spot.
  burst(x, z, big = true) {
    if (this.noParticles) return;
    this.cheer = Math.min(1, this.cheer + (big ? 0.7 : 0.3));
    this.fx.burst(x, z, big);
  }
  cameraBounds() {
    const { w, h } = this.viewSize(),
      portrait = w <= 620;
    // (the left strip holds the column of messages, the right one the water check; nothing over the top since 5 November 2026,
    // the coins and the clock at the bottom corners: index.html `#hud-rail`, `.hud-plaque`)
    return {
      left: portrait ? 24 : Math.min(300, w * 0.22),
      right: w - (portrait ? 24 : Math.min(245, w * 0.22)),
      top: portrait ? 151 : 72,
      bottom: portrait ? Math.max(300, h - 366) : h <= 540 ? h - 145 : h - 135,
    };
  }
  // Points the follow camera keeps on screen when the coach stands near them.
  cameraAnchors() {
    const v = this.venue;
    return [
      ...Object.values(v.stations),
      v.sanitation.rack,
      v.sanitation.bin,
      ...Object.values(v.fixtures || {}).filter((p) => p && Number.isFinite(p.x)),
    ];
  }
  // The same points, put on the follow camera's list one by one (24 December 2026: the list of them was made again every frame; it cannot
  // be kept, the fin station's place arrives with its model after the first frame): in the order `cameraAnchors` has them.
  anchorPoints(points, c) {
    const v = this.venue;
    for (const key in v.stations) this.anchorPoint(points, c, v.stations[key]);
    this.anchorPoint(points, c, v.sanitation.rack);
    this.anchorPoint(points, c, v.sanitation.bin);
    const fixtures = v.fixtures;
    if (fixtures)
      for (const key in fixtures) {
        const p = fixtures[key];
        if (p && Number.isFinite(p.x)) this.anchorPoint(points, c, p);
      }
  }
  anchorPoint(points, c, p) {
    const dx = c.x - p.x,
      dz = c.z - p.z;
    if (dx * dx + dz * dz < 3.3 * 3.3) {
      followPoint(points, p.x, 0.1, p.z - 0.65);
      followPoint(points, p.x, 2.7, p.z + 0.65);
    }
  }
  // Big moments the camera should frame alongside the coach: the trampoline tower during a jump, the stranded
  // victims of a crash, and (for the length of its sting) wherever a new incident just started.
  attention(sim) {
    if (this.moment?.left > 0) {
      const m = new THREE.Vector3(this.moment.x, 1.2, this.moment.z);
      m.moment = true;
      return [m];
    }
    if (sim.rescue?.kind === "crash")
      return (sim.strandedVictims?.() || [])
        .sort((a, b) => b.x - a.x)
        .slice(0, 1)
        .map((v) => new THREE.Vector3(v.x, 1.6, v.z));
    const tr = this.venue.trampoline,
      j = tr && sim.get?.(sim.jumper);
    if (!j || !["waiting", "climbing", "boarding", "bouncing", "flying"].includes(j.jumpStage)) return [];
    return [
      new THREE.Vector3(tr.bedX - 1.2, tr.bedY + 2.4, tr.z),
      new THREE.Vector3(this.venue.lanes[tr.lane], 0, tr.landZ),
    ];
  }
  followCoach(c, dt, focus = []) {
    const follow = this.venue.cameraFollow || { kx: 0.22, maxX: 2.4 };
    // (24 December 2026: nothing here is made in a frame any more, the vectors, the ray, the plane, the list of points and the
    // screen places were all new each time; the sums and their order are the same)
    // (`biasX` leans the view toward one side of the deck, the Jumping Pool's far side with its HIGH boards.)
    const target = FOLLOW.target.set(
      clamp(c.x * follow.kx, -follow.maxX, follow.maxX) + (follow.biasX || 0),
      0.45,
      clamp(c.z * 0.13, -1.5, 1.5) - 3.2,
    );
    // Ease out while something spectacular needs to share the screen with the coach: the zoom goal keeps
    // widening until the focus fits (within limits) and relaxes again afterwards.
    const ease = 1 - Math.exp(-dt * 2.5),
      bounds = this.cameraBounds();
    if (focus.length) {
      const top = this.projectTo(FOLLOW.screen, focus[0].x, focus[0].y, focus[0].z).y,
        settled = Math.abs(this.autoZoom - (this.zoomGoal ?? 0.9)) < 0.015;
      this.zoomGoal = clamp(
        (this.zoomGoal ?? 0.9) +
          (!settled ? 0 : top < bounds.top + 10 ? -0.25 : top > bounds.top + 70 ? 0.15 : 0) * dt,
        0.72,
        0.95,
      );
      target.x = (target.x + focus[0].x * 0.35) / 1.35;
    } else this.zoomGoal = null;
    this.autoZoom += ((this.zoomGoal ?? 1) - this.autoZoom) * ease;
    this.target.lerp(target, ease);
    this.placeCamera();
    // Keep the close view, but pan far enough to retain the coach and nearby equipment. Focus points go
    // first so the coach always wins when both cannot fit.
    const points = FOLLOW.points;
    points.length = 0;
    for (const p of focus) {
      p.focus = true;
      points.push(p);
    }
    FOLLOW.made = 0;
    followPoint(points, c.x, c.y + 0.1, c.z - 0.5);
    followPoint(points, c.x, c.y + 2.15, c.z + 0.5);
    this.anchorPoints(points, c);
    const { w, h } = this.viewSize(),
      ray = FOLLOW.ray,
      plane = FOLLOW.plane,
      hit = FOLLOW.hit,
      screen = FOLLOW.screen;
    for (let pass = 0; pass < 3; pass++)
      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        this.projectTo(screen, p.x, p.y, p.z);
        const x = clamp(screen.x, bounds.left, bounds.right),
          y = clamp(screen.y, bounds.top, bounds.bottom);
        if (Math.abs(x - screen.x) + Math.abs(y - screen.y) < 0.1) continue;
        ray.setFromCamera(FOLLOW.ndc.set((x / w) * 2 - 1, 1 - (y / h) * 2), this.camera);
        plane.set(FOLLOW.up, -p.y);
        if (ray.ray.intersectPlane(plane, hit)) {
          // Only correct the clamped axis (screen up/down is world X, left/right is world Z) so fixes never
          // drift sideways with the perspective. Focus points only ever pull the view up or down; a new
          // incident's point pulls both ways, but softly, so the view glides over instead of cutting.
          const k = p.moment ? 1 - Math.exp(-dt * 5) : 1;
          if (Math.abs(y - screen.y) > 0.05) this.target.x += (p.x - hit.x) * k;
          if (Math.abs(x - screen.x) > 0.05 && (!p.focus || p.moment)) this.target.z += (p.z - hit.z) * k;
          this.placeCamera();
        }
      }
  }
  // The plant room's camera (the leak, incidents/leak.mjs): a platformer's, close behind the coach and a little above him, looking
  // down at him the way the deck's camera looks (screen up is +x, right is +z, so the controls mean the same), easing after him,
  // its height following the floor he stands on more slowly than his jumps. The room has no wall on the camera's side and no
  // ceiling, so it never looks through one; it keeps inside the room's width. Nothing made in a frame.
  followBelow(c, dt) {
    const cam = this.camera;
    let b = this.belowCam;
    if (!b) {
      b = this.belowCam = {
        pos: new THREE.Vector3(),
        look: new THREE.Vector3(),
        want: new THREE.Vector3(),
        aim: new THREE.Vector3(),
        h: (c.ground || 0) + (c.y || 0),
        fresh: true,
      };
    }
    // (its own lens: a window resized meanwhile gave the camera the overview's back)
    if (cam.near !== 0.1 || cam.fov !== BELOW_CAM.fov) {
      cam.near = 0.1;
      cam.fov = BELOW_CAM.fov;
      cam.updateProjectionMatrix();
    }
    const feet = c.pole ? 1 : (c.ground || 0) + (c.pole ? 0 : Math.min(c.y || 0, 0.4)),
      k = b.fresh ? 1 : 1 - Math.exp(-dt * 5),
      kh = b.fresh ? 1 : 1 - Math.exp(-dt * 2.5);
    b.h += (feet - b.h) * kh;
    // (a look ahead the way he is going, eased: the next dry spot is in the picture before he jumps for it)
    const ahead = belowAhead(c.vx, c.vz, c.pole),
      ka = b.fresh ? 1 : 1 - Math.exp(-dt * 2);
    b.ax = (b.ax || 0) + (ahead.ax - (b.ax || 0)) * ka;
    b.az = (b.az || 0) + (ahead.az - (b.az || 0)) * ka;
    // (where the camera stands and looks: leak-plan.mjs `belowRig`, the same sum the sweep in leak-camera-check.mjs asks)
    const rig = belowRig(b.h, c.x, c.z, b.ax, b.az, (b.rig ||= {}), this.leakRoom?.plan);
    b.aim.set(rig.lx, rig.ly, rig.lz);
    b.want.set(rig.px, rig.py, rig.pz);
    b.pos.lerp(b.want, k);
    b.look.lerp(b.aim, k);
    if (b.fresh) {
      b.pos.copy(b.want);
      b.look.copy(b.aim);
      b.fresh = false;
    }
    // (a check's or a screenshot's own view, set by hand with ?debug: `world.debugCam = { pos, look }`)
    const d = this.debugCam;
    cam.position.copy(d ? d.pos : b.pos);
    cam.up.set(0, 1, 0);
    cam.lookAt(d ? d.look : b.look);
    cam.updateMatrixWorld(true);
  }
  // Back on the deck: the overview's own lens and framing.
  leaveBelow() {
    this.belowCam = null;
    this.resize();
  }
  zoomBy(f) {
    // In the Coach Cam, zoom narrows or widens the field of view instead.
    if (this.viewMode === "coach") this.coachCam.adjustFov(f > 1 ? -3 : 3);
    // (closer than 1.3 since 24 December 2026: a player may come in to see the faces; the view still keeps the coach in it)
    else this.zoom = clamp(this.zoom * f, 0.9, 1.8);
    this.resize();
  }
  resetView() {
    this.zoom = 1;
    this.coachCam.hfov = COACH_CAM.hfov;
    this.resize();
  }
  // What the Coach Cam crosshair is on (a clickable's userData), or null.
  centerTarget() {
    return this.viewMode === "coach" ? this.coachCam.centerTarget(this.raycaster, this.clickables) : null;
  }
  pickAt(nx, ny) {
    this.pointer.set(nx, ny);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickables, false);
    if (hits[0]) this.onPick(hits[0].object.userData);
  }
  handoff(from, to, item) {
    const mesh =
      item === "margarita"
        ? propModel("margarita", { height: 0.22 }, (s) =>
            this.cyl(0.08, 0.02, 0.12, 0xe8f2b0, 0, 0.1, 0, s, 10),
          )
        : item === "fins"
          ? this.carryObject("fins")
          : new THREE.Group();
    if (item !== "fins" && item !== "margarita")
      this.ball(
        0.15,
        item === "relief" ? 0x78c7ce : item === "medkit" ? 0xe0513f : COLORS.navy,
        0,
        0,
        0,
        mesh,
      );
    this.scene.add(mesh);
    this.handoffs.push({ mesh, from, to, elapsed: 0 });
  }
  // Screen position of a world point, whether it is behind the camera (the Coach Cam can face away), and how far
  // it sits to the right (1) or left (-1) of the camera's back.
  // Who is near the Coach Cam's eye, as boxes on the screen, for the tags (near-eye.mjs); nothing in the overview.
  tagCover() {
    if (this.viewMode !== "coach" || this.belowCam || this.cinematic) return null;
    const { w, h } = this.viewSize();
    return (this.cover ||= new TagCover()).fill(
      this.camera,
      w,
      h,
      this.people,
      this.incidentView?.visitors,
      this.coachGroups,
      this.meIndex,
    );
  }
  screenPoint(x, y, z) {
    const v = SCREEN_A.set(x, y, z).applyMatrix4(this.scene.matrixWorld),
      local = SCREEN_B.copy(v).applyMatrix4(this.camera.matrixWorldInverse),
      { w, h } = this.viewSize();
    v.project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * w,
      y: (-v.y * 0.5 + 0.5) * h,
      behind: local.z > 0,
      lean: local.x / (Math.hypot(local.x, local.z) || 1),
    };
  }
  project(x, y, z) {
    return this.projectTo({ x: 0, y: 0, visible: false }, x, y, z);
  }
  // (the same, into an object the caller owns: the follow camera asks for a dozen of these in a frame)
  projectTo(out, x, y, z) {
    // (The scene's own turn: the cruise ship's roll, scene/cruise.mjs; nothing anywhere else.)
    const v = SCREEN_A.set(x, y, z).applyMatrix4(this.scene.matrixWorld).project(this.camera),
      { w, h } = this.viewSize();
    out.x = (v.x * 0.5 + 0.5) * w;
    out.y = (-v.y * 0.5 + 0.5) * h;
    out.visible = v.z < 1;
    return out;
  }
  bindInput() {
    const canvas = this.renderer.domElement;
    let start = null;
    const ndc = (e) => {
      const rect = canvas.getBoundingClientRect();
      return [
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        (-(e.clientY - rect.top) / rect.height) * 2 + 1,
      ];
    };
    const locked = () => document.pointerLockElement === canvas;
    // Where the hand is: the pointer, or the crosshair once the mouse is captured.
    const aim = (e) => (this.viewMode === "coach" && locked() ? [0, 0] : ndc(e));
    const letGo = () => {
      this.hand.cancel();
      start = null;
    };
    // (on the main menu the pool stands unseen behind the 3D stage, and the mouse is the stage's, menu-tap.mjs: nothing here is
    // pointed at, clicked, dragged or zoomed)
    const unseen = () => !!this.unseen?.();
    canvas.addEventListener("pointerdown", (e) => {
      if (unseen()) return;
      start = { x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: 0 };
      if (e.button === 0 && this.hand.down(...aim(e), e.clientX, e.clientY) && !locked())
        try {
          canvas.setPointerCapture?.(e.pointerId);
        } catch {}
    });
    canvas.addEventListener("pointercancel", letGo);
    window.addEventListener("blur", letGo); // (a button let go while the window was away is never heard of)
    // (Esc and the right button put what is in hand back, and do nothing else: ahead of the pause menu's Esc)
    window.addEventListener(
      "keydown",
      (e) => {
        if (e.key !== "Escape" || !this.hand.held) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        letGo();
      },
      { capture: true },
    );
    window.addEventListener(
      "mousedown",
      (e) => {
        if (e.button !== 2 || !this.hand.held) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        letGo();
      },
      { capture: true },
    );
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    canvas.addEventListener("pointerup", (e) => {
      if (e.button > 0) return;
      if (unseen()) return letGo();
      if (this.hand.up(...aim(e))) {
        start = null;
        return;
      }
      if (this.viewMode === "coach") {
        // Coach Cam: with the mouse captured, a click acts on whatever the crosshair names. Otherwise a click
        // captures the mouse for looking around, and a tap acts on what was tapped.
        if (locked()) {
          const target = this.centerTarget();
          if (target) this.onPick(target);
        } else if (start && start.moved < 10) {
          if (e.pointerType === "mouse" && this.canLook?.()) {
            try {
              const request = canvas.requestPointerLock?.();
              request?.catch?.(() => {});
            } catch {}
          } else this.pickAt(...ndc(e));
        }
        start = null;
        return;
      }
      const slop = this.hand.sloppy ? HAND.far : 10;
      if (!start || Math.hypot(start.x - e.clientX, start.y - e.clientY) > slop) return;
      this.pickAt(...ndc(e));
      start = null;
    });
    canvas.addEventListener("pointermove", (e) => {
      if (unseen()) return void (this.hoverLane = -1);
      const holding = this.hand.move(...aim(e), e.clientX, e.clientY, this.viewMode !== "coach");
      if (this.viewMode === "coach") {
        if (locked()) this.coachCam.look(e.movementX || 0, e.movementY || 0);
        else if (start && (e.buttons || e.pointerType !== "mouse")) {
          // Drag to look (touch, or a mouse that has not been captured).
          const dx = e.clientX - start.lastX,
            dy = e.clientY - start.lastY;
          start.lastX = e.clientX;
          start.lastY = e.clientY;
          start.moved += Math.abs(dx) + Math.abs(dy);
          this.coachCam.look(
            dx,
            dy,
            e.pointerType === "mouse" ? COACH_CAM.sensitivity * 1.6 : COACH_CAM.touchSensitivity,
          );
        }
        canvas.style.cursor = locked() ? "none" : "grab";
        return;
      }
      if (holding) {
        canvas.style.cursor = "grabbing";
        this.hoverLane = -1;
        return;
      }
      const grab = this.hand.pick(...ndc(e));
      this.pointer.set(...ndc(e));
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const over = this.raycaster.intersectObjects(this.clickables, false)[0]?.object.userData;
      canvas.style.cursor = grab ? "grab" : over ? "pointer" : "default";
      // (the lane, zone, spring or board under the mouse: its glow answers, sync)
      this.hoverLane = over?.kind === "lane" ? over.lane : -1;
    });
    canvas.addEventListener("pointerleave", () => (this.hoverLane = -1));
    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        if (!unseen()) this.zoomBy(e.deltaY < 0 ? 1.035 : 0.966);
      },
      { passive: false },
    );
    // 🧹 Throwing (hands.mjs, 2 January 2027): the right button held aims at the floor under the mouse (or the guest under it),
    // let go and it flies. These listen first (capture) and keep the right button from the clicks above.
    const right = (e) => e.button === 2,
      screen = (e) => (this.viewMode === "coach" && locked() ? [0, 0] : ndc(e));
    canvas.addEventListener(
      "pointerdown",
      (e) => {
        // (a station being dragged is put back by the right button: that listener's, not a throw)
        if (!right(e) || this.hand?.held) return;
        e.stopImmediatePropagation();
        if (!this.canThrow?.()) return;
        this.aim = { screen: screen(e) };
        try {
          canvas.setPointerCapture?.(e.pointerId);
        } catch {}
      },
      true,
    );
    canvas.addEventListener(
      "pointermove",
      (e) => {
        if (this.aim?.screen) this.aim.screen = screen(e);
      },
      true,
    );
    canvas.addEventListener(
      "pointerup",
      (e) => {
        if (!right(e) || this.hand?.held) return;
        e.stopImmediatePropagation();
        const aim = this.aim;
        if (!aim?.screen) return;
        this.aim = null;
        this.onThrow?.(this.aimAt(...screen(e)));
      },
      true,
    );
  }
  // A light that is not a number (from anywhere) would turn every lit thing black: the venue's own are put back. And the
  // room's light is taken once more, early in the shift, if pictures came in after it was taken.
  guardLights() {
    const env = this.scene.environmentIntensity,
      sum = this.hemi.intensity + this.sun.intensity + this.fill.intensity + env;
    if (!Number.isFinite(sum)) {
      const base = this.baseLight;
      this.hemi.intensity = base.hemi || 1;
      this.sun.intensity = base.sun || 2;
      this.fill.intensity = base.fill || 0.5;
      this.scene.environmentIntensity = base.env || 0.5;
      if (this.incidentView) this.incidentView.light = 1;
      this.onLight?.("a light was not a number: the venue's own put back (" + this.venue.id + ")");
    }
    const lit = this.lit;
    if (!lit || lit.version !== this.version) return;
    const since = performance.now() - lit.at;
    if (since > 8000) this.lit = null;
    else if (since > 1200 && arrivals.n !== lit.arrivals) {
      this.probedVersion = 0;
      try {
        this.captureRoom();
      } catch (error) {
        console.error(error);
      }
      this.lit = null; // (once)
      this.onLight?.("the room's light taken again after late pictures (" + this.venue.id + ")");
    }
  }
  // Warm light on the floor beside the lamps: the venue's lanterns, and the arena's spots between darker marble (art pass).
  lampPools(venue) {
    // (the model's own low lamps: their places are in the lamps' uniforms, scene/dressed.mjs)
    const lit = this.scene.children.find((o) => o.userData.lamps)?.userData.lamps,
      low = [];
    for (let i = 0; i < (lit?.lampCount.value || 0); i++) {
      const at = lit.lamps.value[i];
      if (at.y < 3.4) low.push([at.x, at.z, 2.3]);
    }
    const pools = {
      onsen: [low, "#ff9038", 0.5],
      roof: [low, "#ffb468", 0.3],
      arena: [ARENA_SPOTS, "#ffcf7a", 0.3],
    }[venue.id];
    if (pools?.[0].length) this.layLight(floorGlows(...pools));
  }
  // Light laid on a floor as a picture of light: it goes out with the power.
  layLight(group) {
    const { strength, full } = group.userData.glow;
    this.scene.add(group);
    this.dimmers.push((k) => (strength.value = full * Math.max(0, Math.min(1, k))));
  }
  // The card's own time for one frame drawn by `draw`, ms (Auto, gfx.mjs): a few frames, then one pixel read back to wait
  // for them all.
  measureFrame(draw, frames = 12) {
    const r = this.renderer,
      gl = r.getContext(),
      pixel = new Uint8Array(4),
      wait = () => {
        r.setRenderTarget(null);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      };
    draw();
    wait();
    const from = performance.now();
    for (let i = 0; i < frames; i++) draw();
    wait();
    return (performance.now() - from) / frames;
  }
  // The room's own light and reflections (the art pass): once a venue is built and its models are in, it is captured from the
  // pool's middle, without its people, with the ceiling as the Coach Cam sees it, and takes the gradient ball's place.
  captureRoom() {
    const size = this.picture?.settings().probe;
    if (!size || this.probedVersion === this.version) return;
    this.probedVersion = this.version;
    const hidden = [],
      hide = (o) => {
        if (o?.visible) {
          hidden.push(o);
          o.visible = false;
        }
      };
    this.scene.traverse((o) => (o.isSkinnedMesh || o.isPoints || o.isSprite) && hide(o));
    for (const o of [this.water, ...this.coachGroups, this.coachHalo, this.actionHalo, this.selection])
      hide(o);
    this.hall?.setCoach(true);
    this.showSky(this.venue.id !== "onsen"); // (a pool that opens without its intro has never shown its sky; the springs have their own)
    const colour = (hex) => "#" + new THREE.Color(hex).getHexString(),
      stops = this.look.sky || [
        [0, colour(this.look.background)],
        [1, colour(this.look.fog[0])],
      ],
      // (an open-air venue has its own sky, moved to the probe for the capture; a hall gets the look's colours behind it)
      dome = this.sky || this.backdrop ? null : skyDome(stops),
      background = this.scene.background;
    this.scene.background = null;
    if (dome) this.scene.add(dome);
    const pool = this.venue.pool,
      wall = this.venue.room || this.venue.deck || { minX: -20, maxX: 20, minZ: -20, maxZ: 20 },
      open = this.venue.indoor ? 0 : 30;
    const position = new THREE.Vector3(
      pool ? (pool.minX + pool.maxX) / 2 || 0 : 0,
      1.6,
      pool ? (pool.minZ + pool.maxZ) / 2 || 0 : 0,
    );
    try {
      this.picture.prepare(this.camera, this.venue.id);
      this.sky?.dome.position.copy(position);
      const light = this.picture.capture(this.scene, {
        position,
        box: new THREE.Box3(
          new THREE.Vector3(wall.minX - open, -1, wall.minZ - open),
          new THREE.Vector3(wall.maxX + open, this.venue.indoor ? 9 : 40, wall.maxZ + open),
        ),
        size,
        colors: this.look.envColors,
      });
      // (never a light that is not a number or black: the plain gradient ball stays, and the log says so)
      if (this.picture.good(light.texture)) {
        this.envTarget?.dispose();
        this.envTarget = light;
        this.scene.environment = light.texture;
      } else {
        light.dispose();
        this.picture.dropRoom();
        if (!this.picture.good(this.envTarget?.texture)) {
          this.envTarget?.dispose();
          this.buildEnvironment();
        }
        this.onLight?.("the room's captured light was bad: the plain one stands in (" + this.venue.id + ")");
      }
      this.lit = { at: performance.now(), arrivals: arrivals.n, version: this.version };
    } finally {
      for (const o of hidden) o.visible = true;
      this.scene.background = background;
      if (dome) {
        dome.removeFromParent();
        dome.geometry.dispose();
        dome.material.dispose();
      }
      this.sky?.dome.position.copy(this.camera.position);
      this.closeRoom();
    }
  }
  // The shift's warm-up (4 November 2026, the creator: "every time the dog enters… the game lags for a second"). The first time
  // a material is drawn, the graphics card compiles its shader, which stops the page for a moment: up to a second for the dog,
  // the blackout, Karen and Carl's splash target, measured. So the first frame of a shift draws everything at once, unseen:
  // every hidden thing shown, nothing left out for being off screen, and one of everything an incident brings (warmCast), then
  // the frame is drawn again as it really is before the page shows it. The shaders are kept (a material is never thrown away),
  // so nothing compiles mid-shift.
  // What E would do, asked once in a frame and handed to everyone who draws it (with full hands the list is built twice over,
  // hands.mjs). The frame opens it after its ticks and shuts it when drawn (app.mjs frame): at any other time it is asked
  // afresh, so a click or a tick is never answered with what was true before it.
  offer(sim) {
    if (!this.offering) return sim.nearestInteraction();
    if (this.offered === undefined) this.offered = sim.nearestInteraction();
    return this.offered;
  }
  warmShaders() {
    const t0 = performance.now(),
      before = this.renderer.info.programs?.length ?? 0;
    try {
      this.captureRoom();
    } catch (error) {
      console.error("The room's reflections could not be taken; the plain ones stay.", error);
    }
    this.leakRoom?.art.capture(this); // (the plant room's flood mirrors its own room: scene/leak-art.mjs)
    // (what the warm-up's guests put in the lists the world keeps is taken out again: their click targets would stay, invisible, in the
    // middle of the view, taking the clicks of the lanes behind them)
    const clickable = new Set(this.clickables);
    const cast = this.incidentView?.warmCast?.() || [];
    cast.push(...(this.handsView?.warm() || [])); // (and what can be put down or thrown, off the scene again after: hands.mjs)
    const ahead = new THREE.Vector3();
    this.camera.getWorldDirection(ahead);
    ahead.multiplyScalar(8).add(this.camera.position);
    cast.forEach((g, i) => {
      g.position.set(ahead.x + (i - cast.length / 2) * 0.8, 0, ahead.z);
      this.scene.add(g);
    });
    // The shadows of cut-out things (leaves, a fence: a material with an alpha test) are drawn with a depth material three.js makes for each
    // material the first time one is in the sun's view, and only the ones in view then: a plane of each, in the middle of the deck, makes
    // them all now (24 December 2026: the river linked one a few seconds into a shift).
    {
      const cut = new Set();
      this.scene.traverse((o) => {
        if (o.isMesh && o.castShadow && !o.isSkinnedMesh && !o.isInstancedMesh && ownDepth(o.material))
          cut.add(o.material);
      });
      this.cutShape ||= new THREE.PlaneGeometry(0.2, 0.2);
      for (const m of cut) {
        const plane = new THREE.Mesh(this.cutShape, m);
        plane.castShadow = true;
        plane.position.set(ahead.x, 1, ahead.z);
        this.scene.add(plane);
        cast.push(plane);
      }
    }
    // (what is too small or flat to leave a shadow stops casting; what never moves is remembered, to be cast once)
    if (this.picture) {
      tidyShadows(this.scene, (o) => inside(o, this.coachGroups));
      this.picture.shadows.watch(this.scene, this.sun);
    }
    // (trials, one page only: scene/trial.mjs)
    if (strip.normal || strip.alpha)
      this.scene.traverse((o) => {
        for (const m of [].concat(o.material || [])) {
          if (strip.normal && m.normalMap) m.normalMap = null;
          if (strip.alpha && m.alphaTest) m.alphaTest = 0;
          m.needsUpdate = true;
        }
      });
    // (the cast's pictures, and any that came since the last look, take their sharpness before they are first sent)
    this.sharpenTextures(true);
    const shown = [],
      culled = [];
    this.scene.traverse((o) => {
      if (o.visible === false) {
        shown.push(o);
        o.visible = true;
      }
      if (o.frustumCulled && (o.isMesh || o.isSprite || o.isPoints || o.isLine)) {
        culled.push(o);
        o.frustumCulled = false;
      }
    });
    const shadows = this.renderer.shadowMap || {};
    shadows.needsUpdate = true;
    try {
      // Every program is started first, all together (24 December 2026): drawn one after the other, each first draw links its
      // program and three.js asks the driver for its log at once (`getProgramInfoLog`, in `onFirstUse`), so the driver's own
      // threads never compiled two side by side: on a cold machine that was most of the wait before a shift. `compile` links them
      // all without asking; the draw below then finds each ready (and still asks for its log, so a broken shader reaches the
      // console as before). The shadow passes' own materials (three.js makes them as it draws) are not in this.
      // (drawn as the shift draws: a program made for the canvas is not the one used in the pipeline's target, and the Coach
      // Cam's hands are made now too, so that looking through them compiles nothing)
      try {
        if (this.picture) {
          this.picture.compile(this.scene, this.camera, this.venue?.id);
          this.picture.compile(this.coachCam.scene, this.coachCam.camera, this.venue?.id);
        } else this.renderer.compile?.(this.scene, this.camera);
      } catch (error) {
        console.error(error);
      }
      this.draw();
      // And again as the shift really is (24 December 2026): with every hidden thing shown there were more lights than there are in play,
      // and a program's lights are part of what it is: the shadows' depth programs of the characters were made for that crowd of lights
      // and made again, mid-shift, for the real ones when the first guest walked in. The cast stays for this second drawing, the hidden
      // things hidden again, so each program is made for the lights the shift has.
      for (const o of shown) o.visible = false;
      shown.length = 0;
      // (twice: three.js draws the shadows before it counts the frame's lights, so a frame's shadow programs are made for the lights of the
      // frame before; the second of these is the first that has the shift's own)
      for (let pass = 0; pass < 2; pass++) {
        shadows.needsUpdate = true;
        this.draw();
      }
      this.coachCam?.warm(this.renderer); // (the arms' shaders and pictures, though the overview is on)
    } finally {
      for (const o of shown) o.visible = false;
      for (const o of culled) o.frustumCulled = true;
      const shapes = new Set();
      for (const g of cast) {
        g.removeFromParent();
        dropSwimmerModel(g);
        g.traverse((o) => {
          if (o.isSkinnedMesh) o.skeleton?.dispose?.();
          if (o.geometry) shapes.add(o.geometry);
        });
      }
      // (the shapes the cast before this one had made for itself alone, a life ring's, a skimmer's: let go of now. One that is in this cast too is
      // shared, a model's or the kit's, and stays)
      const kit = new Set(this.geometries.values());
      for (const shape of this.castShapes || []) if (!shapes.has(shape) && !kit.has(shape)) shape.dispose();
      this.castShapes = shapes;
      this.clickables = this.clickables.filter((c) => clickable.has(c));
      // (its splashes, paper and fireworks out of the effects' buffers: the frame drawn next is the one the page shows)
      this.fx.begin();
      this.fx.update(0);
      this.fx.end();
      this.water?.userData.ripples?.still(this.renderer); // (and their rings out of the water)
      shadows.needsUpdate = true;
    }
    this.warmed = {
      ms: Math.round(performance.now() - t0),
      programs: (this.renderer.info.programs?.length ?? 0) - before,
      cast: cast.length,
    };
    (this.warmLog ||= []).push(this.warmed);
    if (this.warmLog.length > 6) this.warmLog.shift();
  }
  // At the launch: every shader of the pool as it stands, and of the menu's stage, asked for at once, then waited for without
  // holding the page, where the driver compiles them side by side (KHR_parallel_shader_compile; where it cannot, asking ahead
  // would save nothing and make a few programs the first frames do not need). `limit` ms at the most; nothing with no card.
  compileAhead(stage, limit) {
    const r = this.renderer;
    if (!r?.compile || this.headless || !r.extensions?.has("KHR_parallel_shader_compile"))
      return Promise.resolve();
    if (this.picture) this.picture.compile(this.scene, this.camera, this.venue?.id);
    else r.compile(this.scene, this.camera);
    if (stage?.ready) {
      if (this.picture) this.picture.compile(stage.scene, stage.camera, "menu");
      else r.compile(stage.scene, stage.camera);
    }
    const until = performance.now() + limit;
    return new Promise((done) => {
      const poll = () => {
        const ready = (r.info.programs || []).every((p) => p.isReady?.() !== false);
        if (ready || performance.now() > until) done();
        else setTimeout(poll, 20);
      };
      poll();
    });
  }
  // Make a late model ready without stopping the shift (24 December 2026): its shaders are compiled in the background
  // (`compileAsync`, which the browser does on another thread where it can) and its pictures are sent to the graphics card one a
  // frame, sharpened first, so that when it is shown nothing is left to compile or upload. For something that was made after the
  // shift's warm-up (a model that arrived late); everything made before it is drawn by `warmShaders` instead. Resolves when it is
  // ready (at once with no graphics card: a headless world, a check).
  prepare(object) {
    const r = this.renderer;
    if (!r || this.headless) return Promise.resolve(object);
    const pictures = new Set();
    object.traverse((o) => {
      if (!o.material) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material])
        for (const key of SHARP_SLOTS) if (m[key]?.isTexture) pictures.add(m[key]);
    });
    this.sharpenTextures(true);
    const start = () => r.compileAsync(object, this.camera, this.scene);
    const compiled = !r.compileAsync
      ? Promise.resolve()
      : this.picture
        ? this.picture.compile(this.scene, this.camera, this.venue?.id, start)
        : start();
    return compiled
      .catch((error) => console.error(error))
      .then(async () => {
        for (const t of pictures) {
          if (this.sharpLevel) t.anisotropy = this.sharpLevel;
          try {
            r.initTexture(t);
          } catch (error) {
            console.error(error);
          }
          await new Promise((done) => requestAnimationFrame(() => done()));
        }
        return object;
      });
  }
  // The warm-up draws what the shift can show, so what the shift fetches must be in first (24 December 2026): a model that came
  // after it would be drawn for the first time in the middle of play (and asked for a second warm-up of everything). `loads` are
  // the promises of the models it asks for as it begins; the warm-up waits for them, 2.5 s at most (the intro, or the countdown,
  // is on screen meanwhile), and a model later than that is prepared by itself (`prepare`) or falls back to a second warm-up.
  holdWarmUp(loads) {
    const waits = (this.warmWaits = []);
    for (const load of loads)
      if (load?.then) {
        const wait = { done: false };
        waits.push(wait);
        const done = () => {
          wait.done = true;
          // (one that comes after the warm-up has drawn: its guest is prepared by itself, `admitLate`)
          if (!this.warmPending && this.warmed)
            for (const make of this.incidentView?.lateGuests?.() || []) this.admitLate(make);
        };
        load.then(done, done);
      }
  }
  warmHeld() {
    return (
      !!this.warmWaits?.length &&
      !this.warmWaits.every((w) => w.done) &&
      performance.now() - this.warmAsked < 2500
    );
  }
  // A model that came after the warm-up (24 December 2026): no second warm-up of everything in the middle of play, even on a slow
  // disk. `make` gives a copy of what it brings (one of the cast's, as the warm-up would show it); its shaders are compiled in the
  // background and its pictures sent one a frame (`prepare`), then it is drawn for two frames far under the floor, to send its shapes; then taken away. Nothing else waits for it: the stand-in plays until then.
  admitLate(make) {
    let object = null;
    const clickable = new Set(this.clickables);
    try {
      object = make();
    } catch (error) {
      console.error(error);
    }
    this.clickables = this.clickables.filter((c) => clickable.has(c)); // (a copy of a guest is never clickable)
    if (!object) return Promise.resolve();
    return this.prepare(object).then(() => {
      if (this.headless || !this.scene) return;
      const ahead = new THREE.Vector3();
      this.camera.getWorldDirection(ahead);
      ahead.multiplyScalar(8).add(this.camera.position);
      object.position.set(ahead.x, -12, ahead.z); // (far under every venue's floor and basin: drawn, never seen)
      object.traverse((o) => {
        if (o.isMesh || o.isSprite) o.frustumCulled = false;
      });
      this.scene.add(object);
      (this.staged ||= []).push({ object, frames: 2 });
    });
  }
  // One frame as it is shown: through the picture pipeline, or straight to the canvas.
  draw() {
    for (const view of this.beforeDraw || []) view(this.camera);
    const hands = this.viewMode === "coach" && !this.tune.has("nohands");
    if (this.picture)
      this.picture.render(this.scene, this.camera, {
        // (down in the plant room, its own grade)
        venue: this.belowCam ? "plant" : this.venue?.id,
        hands: hands && !this.coachCam.inline ? this.handsLayer() : null,
      });
    else {
      this.renderer.render(this.scene, this.camera);
      if (hands) this.coachCam.render(this.renderer);
    }
  }
  // The Coach Cam's hands as the pipeline draws them: kept, not made each frame.
  handsLayer() {
    const layer = (this.hands3d ||= { draw: (r) => this.coachCam.render(r) });
    layer.camera = this.coachCam.camera;
    return layer;
  }
  // (the frame, with the still things' shadows kept: not while the hour slides the sun)
  drawKept() {
    // (the light leans with the ship, and so must the top of its picture: else the kept shadows, drawn at another lean, lie turned on the deck;
    // 26 December 2026. Level everywhere else.)
    const lean = this.scene.rotation.x;
    this.sun?.shadow?.camera.up.set(0, Math.cos(lean), Math.sin(lean));
    const kept = this.picture?.shadows;
    if (kept) kept.frame(this.keptDraw, this.dynamicLook);
    else this.draw();
  }
  // A graphics context lost and given back (a driver that started again, a laptop that slept) comes back blank. three.js sends the models and the
  // pictures again; what the card itself drew once and keeps is drawn again here: the room's light and reflections, the plant room's, the
  // water's rings (26 December 2026: the pool stayed dark, its water flat, for the rest of the shift).
  fillCard() {
    this.cardBlank = false;
    const rings = this.water?.userData.ripples;
    if (rings) rings.fresh = true;
    try {
      this.buildEnvironment();
      this.probedVersion = 0;
      this.captureRoom();
      this.leakRoom?.art.capture(this, true);
    } catch (error) {
      console.error("The room's light could not be taken again; the plain one stays.", error);
    }
  }
  render() {
    if (this.cardBlank) this.fillCard();
    if (strip.env) this.scene.environment = null; // (a trial)
    // (the whole frame is counted, all its passes: tools and the perf log read it)
    if (this.renderer.info) {
      this.renderer.info.autoReset = false;
      this.renderer.info.reset();
    }
    this.sharpenTextures();
    if (this.staged?.length)
      for (let i = this.staged.length - 1; i >= 0; i--)
        if (--this.staged[i].frames < 0) {
          const { object } = this.staged.splice(i, 1)[0];
          object.removeFromParent();
          dropSwimmerModel(object);
          object.traverse((o) => o.isSkinnedMesh && o.skeleton?.dispose?.());
        }
    if (this.warmPending && !this.warmHeld()) {
      this.warmPending = false;
      try {
        this.warmShaders();
      } catch (error) {
        console.error("The warm-up failed; the shift goes on.", error);
      }
    }
    // (the Look tuner's values, dev mode only: look-tuner.mjs, scene/look.mjs; what it leans on for this frame is put back after)
    const undo = lookBefore(this, this.lookSource?.(this.venue?.id));
    // Medium's and Standard's shadows are drawn every second frame (gfx.mjs `shadowEvery`): the map of the frame before stands in between, and a
    // new map (a venue's first frame) is always drawn.
    const every = globalThis.__poolGfx?.plan?.shadowEvery || 1,
      shadowMap = this.renderer.shadowMap;
    // (down in the plant room nothing on the deck is seen, and the room has its own painted shadows: no shadow map is drawn)
    if (this.belowCam) shadowMap.autoUpdate = false;
    else if (every <= 1) shadowMap.autoUpdate = true;
    else if (shadowMap.enabled) {
      shadowMap.autoUpdate = false;
      if (++this.shadowTurn % every === 1 || !this.sun?.shadow?.map) shadowMap.needsUpdate = true;
    }
    if (this.picture) this.guardLights();
    // (in the Coach Cam, whatever is at arm's length of the eye stands out of the picture: near-eye.mjs)
    const close = this.viewMode === "coach" && !this.belowCam && !this.cinematic;
    if (close) {
      const mine = (this.nearEye ||= new NearEye());
      mine.hide(this.camera, this.people, this.incidentView?.visitors, this.coachGroups, this.meIndex);
    }
    this.drawKept();
    if (close) this.nearEye.show();
    undo?.();
  }
}
