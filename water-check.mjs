// The shared water (scene/water.mjs, 25 December 2026): every pool has its settings, the states other code writes exist on every
// water material, the old stripes of light are gone, and no wall is lit by x and z alone.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { THREE } from "./dist/scene/kit.mjs";
import { WATER_LOOKS, waterMaterial, waterLook, CAUSTIC_GLSL } from "./dist/scene/water.mjs";
import { POOL_IDS } from "./dist/week.mjs";

for (const id of [...POOL_IDS, "tub", "menu", "leak"])
  assert.ok(WATER_LOOKS[id], `no water settings for ${id}`);

const w = { textures: [], updaters: [] };
for (const name of Object.keys(WATER_LOOKS)) {
  const look = waterLook(name);
  for (const [key, value] of Object.entries(look))
    if (value !== null)
      assert.ok([].concat(value).flat().every(Number.isFinite), `${name}.${key} is not a number`);
  const material = waterMaterial(w, name, { half: [6, 8] }),
    u = material.uniforms;
  for (const state of ["uTime", "uDirty", "uBrown", "uYellow", "uLight", "uGlow", "uClarity", "uCaustic"])
    assert.ok(u[state] && typeof u[state].value === "number", `${name}: ${state}`);
  for (const colour of ["uShallow", "uDeep", "uSky", "uGlint", "uSun"])
    assert.ok(u[colour]?.value instanceof THREE.Vector3, `${name}: ${colour}`);
  assert.equal(material.userData.sceneLinear, true);
  assert.ok(material.fragmentShader.includes("#include <colorspace_fragment>"));
}
assert.ok(CAUSTIC_GLSL.includes("uCausticSun.xz * down"), "the light slants with depth: no upright bars");
// What stands out of the water is never drawn bent in it (26 December 2026: a bather in front of the wave pool's wave grew an orange tail, their own
// dry thigh drawn out along its steep face). The shader works the place of a bent sample out of the lens: checked here with the same sums.
{
  const m = waterMaterial(w, "wave", {});
  assert.ok(m.uniforms.uSpread?.value.isVector2, "the water knows the lens");
  assert.match(
    m.fragmentShader,
    /vec2 turn = slope - vSlope \* 0\.85;/,
    "a wave's own slope hardly bends what is behind it",
  );
  assert.match(
    m.fragmentShader,
    /max\(vRise, 0\.0\) \* 1\.2 > 0\.03\) \{ off = vec2\(0\.0\)/,
    "nothing above the water at rest is bent",
  );
  const cam = new THREE.PerspectiveCamera(47, 16 / 9, 0.1, 100);
  cam.position.set(-6, 2.2, 1.5);
  cam.lookAt(1, -0.2, -0.4);
  cam.updateMatrixWorld(true);
  const lens = cam.projectionMatrix.elements,
    spread = [1 / lens[0], 1 / lens[5]],
    e = cam.matrixWorldInverse.elements,
    row = (i) => new THREE.Vector3(e[i], e[4 + i], e[8 + i]);
  const at = new THREE.Vector3(-0.5, -0.1, 0.3), // a point of the surface
    beyond = new THREE.Vector3(0.4, 0.35, -0.6); // somebody's hip behind it, dry
  const uv = (p) => p.clone().project(cam).multiplyScalar(0.5),
    depth = (p) => -p.clone().applyMatrix4(cam.matrixWorldInverse).z;
  const off = uv(beyond).sub(uv(at)),
    seen = cam.position
      .clone()
      .sub(at)
      .divideScalar(depth(at))
      .addScaledVector(row(0), -off.x * 2 * spread[0])
      .addScaledVector(row(1), -off.y * 2 * spread[1])
      .multiplyScalar(-depth(beyond))
      .add(cam.position);
  assert.ok(seen.distanceTo(beyond) < 1e-4, `the bent sample's place: ${seen.toArray()}`);
}

const files = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = `${dir}/${f}`;
    return statSync(p).isDirectory() ? (f === "assets" ? [] : files(p)) : p.endsWith(".mjs") ? [p] : [];
  });
for (const file of files("dist")) {
  const text = readFileSync(file, "utf8");
  assert.ok(!/causticLayer/.test(text), `${file}: the old net of light`);
  assert.ok(!/caustic\([^)]*\.xz/.test(text), `${file}: light sampled by x and z alone`);
}
// The plant room's flood reads every picture at a soft level: the pools' fine ripples and lace down there read as wet gravel.
{
  const art = readFileSync("dist/scene/leak-art.mjs", "utf8"),
    dress = art.slice(art.indexOf("function floodDress"), art.indexOf("function buildFlood"));
  assert.ok(dress.includes("textureLod(tSurface"), "the flood's swells");
  assert.ok(
    !/texture(2D)?\((tSurface|tCaustic)/.test(dress),
    "the flood reads a picture sharp: speckle again",
  );
}
// The round hot tubs wear the shared water, not a flat disc with beads on it.
for (const file of ["dist/scene/cruise.mjs", "dist/scene/senior.mjs"])
  assert.ok(readFileSync(file, "utf8").includes("hotTubWater("), `${file}: the tub's water`);
// A wave's crest carries a torn lip of foam, as strong as the wave is tall: bare, it was a ruled cut seen from the water.
assert.ok(
  readFileSync("dist/scene/wave.mjs", "utf8").includes("smoothstep(0.22, 0.75, vCrest)"),
  "the crest's lip",
);
for (const picture of ["caustics", "surface"])
  assert.ok(statSync(`dist/assets/water/${picture}.webp`).size < 200_000, picture);
console.log(
  `Water checks passed: ${Object.keys(WATER_LOOKS).length} waters with their settings and states, no old net of light, its two pictures.`,
);
