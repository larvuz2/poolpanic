// The game's lace foam (art pass, 26 December 2026): one picture of it for every pool that froths (the wave machine's edge and
// breaker, the cruise ship's slosh), thin and broken, the water and whatever lies under it seen through its holes. The picture
// is the water's own (`tSurface`, blue: scene/water.mjs); put this in a water's `fragmentHead`.
export const FOAM_LACE_GLSL = `
// uv: where, in the picture; cover: 0 none, 0.72 a good froth, 1 nearly closed
float foamLace(vec2 uv, float cover) {
  float a = texture2D(tSurface, uv).b;
  return smoothstep(0.78 - 0.5 * cover, 0.98 - 0.5 * cover, a);
}`;
