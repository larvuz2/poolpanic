// The soft shade painted into a dressed floor under its things (floor_ao, tools/art/things/floor_shade.py) moves with a station
// that is dragged off (2 January 2027: the fin table left its shadow behind, feet and all). The floor's shader is told, for each
// station, where it stood and where it stands: the old place is read as clean as its rim, and the new one takes the shade the old
// one had. Only uniforms change when something moves, so nothing is compiled or sent.
import { THREE } from "./kit.mjs";
import { KEYS } from "../layout.mjs";

const N = KEYS.length,
  ROUND = 0.34; // how far a thing's shade reaches past its footprint (floor_shade.py)

export function floorShade(w) {
  return (w.floorShade ||= {
    uShadeAny: { value: 0 },
    uShadeAt: { value: Array.from({ length: N }, () => new THREE.Vector4()) },
    uShadeHalf: { value: Array.from({ length: N }, () => new THREE.Vector2()) },
    on: 0, // (a bit for each station away from home)
  });
}

// The station `item` (layout.mjs) now has its point at (x, z); `away`: not where it was built.
export function shadeFor(w, item, x, z, away) {
  const s = floorShade(w),
    i = KEYS.indexOf(item.key),
    half = s.uShadeHalf.value[i];
  if (away) {
    s.uShadeAt.value[i].set(item.x + item.dx, item.z + item.dz, x + item.dx, z + item.dz);
    half.set(item.sx ?? item.hx + ROUND, item.sz ?? item.hz + ROUND);
    s.on |= 1 << i;
  } else {
    half.set(0, 0);
    s.on &= ~(1 << i);
  }
  s.uShadeAny.value = s.on ? 1 : 0;
}

// For a floor's fragment shader that has `uFloorAO` and `uPaintRect` declared: movedShade(floor point, its shade). Points are
// world places, as the stations' are; a floor that reads its painted shade somewhere else (the narrowed lesson pool,
// harbourside.mjs) defines SHADE_READ(p) before it.
export const SHADE_GLSL = `
uniform int uShadeAny;
uniform vec4 uShadeAt[${N}];
uniform vec2 uShadeHalf[${N}];
#ifndef SHADE_READ
#define SHADE_READ(p) textureLod(uFloorAO, vec2(((p).x - uPaintRect.x) / uPaintRect.z, 1.0 - ((p).y - uPaintRect.y) / uPaintRect.z), 0.0).r
#endif
float shadeRead(vec2 p) {
  return SHADE_READ(p);
}
float shadeClean(vec2 c, vec2 h, vec2 d) {
  return max(max(shadeRead(c + vec2(-h.x, d.y)), shadeRead(c + vec2(h.x, d.y))),
             max(shadeRead(c + vec2(d.x, -h.y)), shadeRead(c + vec2(d.x, h.y))));
}
float movedShade(vec2 p, float ao) {
  if (uShadeAny == 0) return ao;
  for (int i = 0; i < ${N}; i++) {
    vec2 h = uShadeHalf[i], d = p - uShadeAt[i].xy;
    if (abs(d.x) < h.x && abs(d.y) < h.y) ao = max(ao, shadeClean(uShadeAt[i].xy, h, d));
  }
  for (int i = 0; i < ${N}; i++) {
    vec2 h = uShadeHalf[i], d = p - uShadeAt[i].zw, c = uShadeAt[i].xy;
    if (abs(d.x) < h.x && abs(d.y) < h.y) ao *= min(1.0, shadeRead(c + d) / max(shadeClean(c, h, d), 0.01));
  }
  return ao;
}
`;

export function shadeUniforms(w, shader) {
  const s = floorShade(w);
  shader.uniforms.uShadeAny = s.uShadeAny;
  shader.uniforms.uShadeAt = s.uShadeAt;
  shader.uniforms.uShadeHalf = s.uShadeHalf;
}

// A new pool: nothing has moved.
export function clearShade(w) {
  const s = floorShade(w);
  for (const half of s.uShadeHalf.value) half.set(0, 0);
  s.uShadeAny.value = s.on = 0;
}
