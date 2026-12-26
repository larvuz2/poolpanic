// Each pool's grade (the art pass, 25 December 2026, docs/art/LOOK.md): what the final pass of scene/picture.mjs does to the light of
// the picture before it is shown. The venues' own lights and colours are untouched: this is the film, not the set.
//
//   light      what the pool's own lights are multiplied by (scene.mjs, only with the pipeline): `sun` the key, `hemi` and
//              `env` the ambient (the sky's and the room's), `fill` the second lamp, `fillColor` its colour (a cool fill against a
//              warm sun). `lamps` multiplies the venue's own lamps (lanterns, bulbs, windows). `skyColor` and `groundColor` replace the ambient's two colours. The pipeline's contact shadows do the corners, so the ambient can be far lower than the flat look's.
//   exposure   a trim on the venue's own exposure                wb        white balance, a multiple of red, green, blue
//   contrast   round middle grey (1 = as the curve makes it)     saturation  1 = as made; vibrance lifts only the dull colours
//   shadows    a colour added to the dark parts (display units)  highlights  a multiple on the bright parts
//   glow       strength of the glow on true highlights           threshold  how bright (after exposure) something must be to glow
//   ao         strength of the soft contact shadows             aoTint     the colour they darken towards (never grey)
//   vignette   darkening at the corners (0 = none)

export const BASE_GRADE = Object.freeze({
  light: Object.freeze({
    sun: 1,
    hemi: 0.7,
    env: 0.75,
    fill: 0.85,
    fillColor: null,
    skyColor: null,
    groundColor: null,
  }),
  exposure: 1,
  wb: [1, 1, 1],
  contrast: 1,
  saturation: 1.08,
  vibrance: 0.14,
  shadows: [0, 0, 0],
  highlights: [1, 1, 1],
  glow: 0.5,
  threshold: 1.35,
  ao: 1,
  aoTint: [0.2, 0.14, 0.28],
  vignette: 0.12,
});

export const GRADES = {
  club: {
    light: { sun: 1.3, hemi: 0.55, env: 0.72, fill: 0.85, fillColor: 0xa6a8cc },
    saturation: 0.86,
    vibrance: 0.02,
    exposure: 1.07,
    contrast: 1.05,
    shadows: [0.012, 0.016, 0.028],
    highlights: [1, 0.995, 0.98],
    glow: 0.45,
    threshold: 1.8,
    wb: [0.97, 1, 1.05],
  },
  // (fitted to its target picture: docs/art/targets/resort-wide.webp)
  resort: {
    light: { sun: 0.98, hemi: 0.27, env: 0.45, fill: 0.85, fillColor: 0x88bbe0 },
    exposure: 0.93,
    saturation: 1,
    vibrance: 0,
    wb: [0.98, 1.01, 1.02],
    contrast: 1.04,
    aoTint: [0.1, 0.19, 0.3],
    shadows: [-0.022, -0.002, 0.012],
  },
  // (fitted to its target picture: docs/art/targets/lagoon-wide.webp)
  lagoon: {
    light: { sun: 1.25, hemi: 0.3, env: 0.45, fill: 0.65 },
    exposure: 0.98,
    saturation: 0.95,
    vibrance: 0,
    wb: [1.05, 1, 0.95],
    contrast: 0.99,
    shadows: [-0.01, -0.011, -0.015],
  },
  // (fitted to its target picture: docs/art/targets/aquatic-wide.webp)
  aquatic: {
    light: { sun: 1.05, hemi: 0.37, env: 0.47, fill: 0.5, skyColor: 0xfff1dc },
    exposure: 0.87,
    saturation: 1.02,
    vibrance: 0,
    wb: [1.11, 1, 0.89],
    contrast: 0.97,
    highlights: [0.93, 0.91, 0.86],
    shadows: [0.0, 0.0, 0.0],
  },
  // (fitted to its target picture: docs/art/targets/disco-wide.webp)
  disco: {
    light: { sun: 1.7, hemi: 0.91, env: 0.83, fill: 1.1 },
    exposure: 1.18,
    saturation: 1,
    vibrance: 0,
    wb: [1.04, 1, 0.96],
    contrast: 0.98,
    shadows: [0, 0.0, 0.0],
  },
  // (fitted to its target picture: docs/art/targets/kids-wide.webp)
  kids: {
    light: { sun: 0.95, hemi: 0.37, env: 0.47, fill: 0.65 },
    exposure: 0.93,
    saturation: 1.11,
    vibrance: 0,
    wb: [0.96, 1, 1.04],
    contrast: 0.98,
    shadows: [-0.01, -0.011, -0.015],
  },
  // (fitted to its target picture: docs/art/targets/senior-wide.webp)
  senior: {
    light: { sun: 0.95, hemi: 0.37, env: 0.47, fill: 0.65 },
    exposure: 0.93,
    saturation: 1,
    vibrance: 0,
    wb: [1, 1, 1],
    contrast: 0.98,
    shadows: [-0.01, -0.011, -0.015],
  },
  // (fitted to its target picture: docs/art/targets/river-wide.webp)
  river: {
    light: {
      sun: 1.2,
      hemi: 0.4,
      env: 0.5,
      fill: 0.6,
      fillColor: 0xb6a6c2,
      skyColor: 0xffe2bc,
      groundColor: 0xb08a5c,
    },
    exposure: 0.95,
    saturation: 0.89,
    vibrance: 0,
    wb: [1.07, 0.98, 0.93],
    contrast: 1.03,
    highlights: [1.06, 1.0, 0.9],
    shadows: [-0.01, -0.011, -0.015],
  },
  // (fitted to its target picture: docs/art/targets/wave-wide.webp)
  wave: {
    light: { sun: 1.15, hemi: 0.55, env: 0.65, fill: 0.85 },
    exposure: 1,
    saturation: 1,
    vibrance: 0,
    wb: [1, 1, 1],
    contrast: 1.03,
    shadows: [0, 0.0, 0.0],
  },
  // (fitted to its target picture: docs/art/targets/beach-wide.webp)
  beach: {
    light: { sun: 0.95, hemi: 0.37, env: 0.47, fill: 0.65 },
    exposure: 0.93,
    saturation: 0.89,
    vibrance: 0,
    wb: [0.92, 1, 1.08],
    contrast: 0.98,
    shadows: [-0.01, -0.011, -0.015],
  },
  // (fitted to its target picture: docs/art/targets/roof-wide.webp)
  roof: {
    light: { sun: 0.95, hemi: 0.37, env: 0.47, fill: 0.85, lamps: 2 },
    exposure: 0.93,
    saturation: 0.89,
    vibrance: 0,
    wb: [0.96, 1, 1.04],
    contrast: 0.98,
    shadows: [0.012, 0.0132, 0.018],
  },
  // (fitted to its target picture: docs/art/targets/cruise-wide.webp)
  cruise: {
    light: { sun: 1.25, hemi: 0.36, env: 0.5, fill: 0.6, lamps: 2.2 },
    exposure: 0.96,
    saturation: 0.98,
    vibrance: 0,
    wb: [1.04, 1, 0.95],
    contrast: 0.98,
    shadows: [-0.006, 0.004, 0.035],
    glow: 0.75,
    threshold: 1.3,
    aoTint: [0.1, 0.16, 0.34],
  },
  // (fitted to its target picture: docs/art/targets/onsen-wide.webp)
  onsen: {
    light: { sun: 0.75, hemi: 0.19, env: 0.29, fill: 0.65, lamps: 2.4 },
    exposure: 0.93,
    saturation: 1.11,
    vibrance: 0,
    wb: [0.96, 1, 1.04],
    contrast: 0.98,
    shadows: [-0.01, -0.011, -0.015],
    glow: 0.95,
    threshold: 1.05,
  },
  // (fitted to its target picture: docs/art/targets/dive-wide.webp)
  dive: {
    light: { sun: 0.95, hemi: 0.37, env: 0.47, fill: 0.65 },
    exposure: 1,
    saturation: 1.08,
    vibrance: 0,
    wb: [0.955, 1, 1.065],
    contrast: 0.98,
    shadows: [-0.01, -0.011, -0.015],
    highlights: [1, 1, 1.03],
  },
  // (fitted to its target picture: docs/art/targets/arena-wide.webp)
  arena: {
    light: { sun: 0.95, hemi: 0.4, env: 0.22, fill: 0.7, lamps: 1.8 },
    exposure: 0.95,
    saturation: 1.14,
    vibrance: 0,
    wb: [1, 1, 1],
    contrast: 1.12,
    shadows: [0, 0.0, 0.0],
    glow: 0.95,
    threshold: 1.05,
    vignette: 0.34,
  },
  // The main menu's stage (scene/menu-stage.mjs) and the Aquatic Centre's flooded plant room (scene/leak-view.mjs), each tuned by
  // its own artist. Their lights are their scenes' own, so only the film here applies (not `light`).
  menu: {},
  plant: {
    exposure: 0.96,
    saturation: 1,
    vibrance: 0.04,
    contrast: 1.02,
    shadows: [-0.004, 0.004, 0.018],
    highlights: [1.03, 1.0, 0.95],
    glow: 0.65,
    threshold: 1.3,
    ao: 1.15,
    aoTint: [0.04, 0.08, 0.14],
    vignette: 0.3,
  },
};

// The grade a venue is drawn with: the base, then its own.
export const gradeFor = (venue) => ({
  ...BASE_GRADE,
  ...(GRADES[venue] || {}),
  light: { ...BASE_GRADE.light, ...GRADES[venue]?.light },
});
