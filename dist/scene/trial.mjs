// Trial switches (the art pass, 26 December 2026): the address takes one thing out of the lit materials for one page, so that a
// real card says what each costs (tuning.mjs lists them, gfx.mjs cheapOf reads them, scene.mjs sets them before anything is
// compiled). Nothing here is a level's setting: with no switch every flag is false.
export const strip = {
  env: false, // &noenv      the room's reflections and ambient light
  normal: false, // &nonormal   normal pictures, the library's and the models'
  surf: false, // &nosurf     the library's sets and the detail picture (colour, relief, roughness)
  decals: false, // &nodecals   the floor's mosaic bands, inlaid strips and decals
  wet: false, // &nowet      the wet deck and its mirror
  lamps: false, // &nolamps    a venue's own lamps
  web: false, // &noweb      the web of light on solid things
  skin: false, // &noskin     the skin's and cloth's own terms
  alpha: false, // &noalpha    the leaves' cut-out test
};
export const setStrip = (has) => {
  for (const k of Object.keys(strip)) strip[k] = !!has("no" + k);
};
