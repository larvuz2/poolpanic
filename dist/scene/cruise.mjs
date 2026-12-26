// The cruise ship on screen (18 October 2026): "Panic of the Seas", a big white cruise ship at sea in the late afternoon, its pool
// deck seen from the stern looking forward. The sim's plan is cruise-plan.mjs; the roll is ship.mjs; nothing here moves the
// simulation.
//
// The whole ship rolls (`sim.ship.angle`): the world's scene is turned about the ship's centre line (x) while the sea, the sky and
// the horizon are turned back the other way, so on screen the deck tips left and right over a level sea (the Coach Cam rides with
// the ship: there the horizon tips). The deck is honey teak with black caulking between white-painted steel; the pool lies across
// it, its near half two lap lanes (a lane rope, lane lines on the floor, starting blocks), its far half free water past a rope of
// blue and white floats with a bench step along the far wall; the water sloshes up the low end as the ship rolls. Rows of navy
// sun loungers (they slide: their places come from the ship's state each frame), the Lido Bar under a striped awning with the
// bartender, a hot tub, the stairway lobbies at the left end, glass windscreens along both sides with the sea far below, the
// ship's white hull falling away with rows of balconies and orange lifeboats on their davits, and forward the superstructure: a
// giant outdoor screen showing a cartoon, the ship's name, the bridge, a mast with signal flags and a red funnel with its smoke.
// Steamer chairs and beach balls slide and roll about the deck too (on screen only).
import { createWater, addCaustics, waterPictures } from "./water.mjs";
import { FOAM_LACE_GLSL } from "./foam.mjs";
import { THREE } from "./kit.mjs";
import { CRUISE, LOUNGERS, loungerSpot } from "../cruise-plan.mjs";
import { rngOf } from "./geom.mjs";
import { glowTexture } from "./textures.mjs";
import {
  station,
  finRack,
  bench,
  medkitCabinet,
  rescueStations,
  sanitationCorner,
  fishNetHook,
  flashlightHolder,
  fuseBox,
  treatsTable,
} from "./props.mjs";
import { propModel } from "./prop-models.mjs";
import { roofPicture } from "./city.mjs";
import { buildCast, syncCast } from "./roof-view.mjs";
import { doorOpening } from "../spatial.mjs";
import { cruiseClubReady, buildCruiseClub } from "./cruiseclub.mjs";

const TAU = Math.PI * 2;
export const CRUISE_WATER = -0.15; // the pool's surface (the deck is at 0)
const LANE_FLOOR = -1.75,
  FREE_FLOOR = -1.24,
  BENCH = -0.62,
  SEA = -26, // the sea, far below the pool deck
  HULL = 16.45, // the ship's sides (±z)
  STERN = -15.6, // the deck's aft edge
  BOW = 17.6, // where the superstructure rises
  NAVY = 0x1d3557,
  WHITE = 0xf4f6f7,
  CHROME = 0xd9e1e6;
const P = CRUISE,
  F = CRUISE.free;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// The floor under a guest standing in the free half (scene.mjs and roof-view.mjs ask): the bench step along the far wall, then the
// floor.
export const cruiseFloorAt = (x) => {
  const t = clamp((F.x1 - 0.42 - x) / 0.3, 0, 1);
  return BENCH + (FREE_FLOOR - BENCH) * t;
};

// The live group, the shared bits every part reads, the sea's reach (also the dressed ship's: scene/cruiseclub.mjs).
export function cruiseContext(w, venue) {
  const live = new THREE.Group();
  live.name = "cruise-live";
  w.scene.add(live);
  w.liveProps.push(live);
  const ctx = { w, venue, live, rand: rngOf(83), glow: glowTexture(128) };
  w.textures.push(ctx.glow);
  w.poolUniforms = { uTime: { value: 0 }, uCaustic: { value: 1 } };
  w.chillFloorAt = cruiseFloorAt;
  // The sea runs out to the horizon, 2 km away.
  w.camera.far = 3000;
  w.camera.updateProjectionMatrix();
  return ctx;
}

export function buildCruise(w, venue) {
  // (dressed for real once its model is in: scene/cruiseclub.mjs; this classic ship till then and with ?nomodels)
  if (cruiseClubReady()) return buildCruiseClub(w, venue);
  const ctx = cruiseContext(w, venue);
  materials(ctx);
  ocean(ctx);
  hull(ctx);
  deck(ctx);
  basin(ctx);
  water(ctx);
  ropes(ctx);
  rails(ctx);
  superstructure(ctx);
  lobbies(ctx);
  loungers(ctx);
  bar(ctx);
  hotTub(ctx);
  decor(ctx);
  loose(ctx);
  station(w, "chlorine", venue.stations.chlorine, 0xe7f1f6, "WATER CARE", Math.PI / 2);
  station(w, "relief", venue.stations.relief, 0xe5f2ea, "EYE CARE", Math.PI);
  finRack(w, venue.stations.fins);
  bench(w, venue.rescue.bench.x, venue.rescue.bench.z - 0.6, Math.PI / 2);
  medkitCabinet(w, venue.fixtures.medkit);
  sanitationCorner(w, venue);
  rescueStations(w, venue);
  fishNetHook(w, venue.fixtures.fishNet);
  flashlightHolder(w, venue.fixtures.flashlight);
  fuseBox(w, venue.fixtures.fuseBox);
  treatsTable(w, venue.fixtures.treats);
  ctx.barSpot = { x: P.bar.x - 0.3, z: P.bar.z }; // (behind the counter, inside the kiosk)
  ctx.barAngle = -Math.PI / 2;
  buildCast(w, ctx);
  w.updaters.push((time, dt, world, sim) => syncCruise(w, sim, time, dt, ctx));
}

// ---- the materials and the pictures ------------------------------------------------------------------------------------

function picture(ctx, file, material, repeat, color, extra = {}) {
  roofPicture(ctx.w, file, (t) => ((material.map = t), (material.needsUpdate = true)), {
    repeat,
    color,
    dir: "cruise",
    ...extra,
  });
}
function materials(ctx) {
  basicMaterials(ctx);
  ctx.teak = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.66 });
  picture(ctx, "teak.jpg", ctx.teak, [1 / 2.4, 1 / 2.4], "#b98d5c");
  ctx.paint = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.05 });
  picture(ctx, "ship-paint.jpg", ctx.paint, [1 / 6, 1 / 6], "#f1f3f4");
  ctx.nonskid = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  picture(ctx, "nonskid.jpg", ctx.nonskid, [1 / 1.5, 1 / 1.5], "#a9bac5");
  ctx.tile = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.04 });
  picture(ctx, "pool-tile.jpg", ctx.tile, [1 / 1.8, 1 / 1.8], "#2f9fd6");
}
// (the plain ones, without pictures: the dressed ship's live parts need only these)
export function basicMaterials(ctx) {
  ctx.white = new THREE.MeshStandardMaterial({ color: WHITE, roughness: 0.35 });
  ctx.navy = new THREE.MeshStandardMaterial({ color: NAVY, roughness: 0.45 });
  ctx.chrome = new THREE.MeshStandardMaterial({ color: CHROME, roughness: 0.18, metalness: 0.9 });
  ctx.glass = new THREE.MeshStandardMaterial({
    color: 0x9fd3e8,
    roughness: 0.05,
    metalness: 0.3,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  ctx.darkGlass = new THREE.MeshStandardMaterial({ color: 0x1e3a4f, roughness: 0.08, metalness: 0.6 });
}

// ---- shapes ------------------------------------------------------------------------------------------------------------------

// A flat rectangle at height y with UVs in metres.
function slab(material, x0, z0, x1, z1, y = 0, parent) {
  const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position,
    uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) + (x0 + x1) / 2, pos.getZ(i) + (z0 + z1) / 2);
  const m = new THREE.Mesh(geo, material);
  m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
// A wall from (x0, z0) to (x1, z1), y0 up to y1, UVs in metres; it faces the side its winding puts it (flip turns it round).
function wall(material, x0, z0, x1, z1, y0, y1, parent, flip = false) {
  const len = Math.hypot(x1 - x0, z1 - z0),
    geo = new THREE.PlaneGeometry(len, y1 - y0);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len, uv.getY(i) * (y1 - y0) + y0);
  const m = new THREE.Mesh(geo, material);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.rotation.y = Math.atan2(-(z1 - z0), x1 - x0) + (flip ? Math.PI : 0);
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
// A picture painted on a canvas (signs, the hull's balconies, the funnel's logo).
function canvasTexture(ctx, width, height, draw, repeat = null) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  draw(c.getContext("2d"), width, height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  ctx.w.textures.push(t);
  return t;
}
// A tier's face, `width` × `height` m: white paint, a band of tall windows that hold the sky (pale at the top, deeper blue below,
// a sun streak), white mullions every 1.6 m; `name` lettered in navy above the windows.
function facadeTexture(ctx, width, height, name) {
  const ppm = 48;
  return canvasTexture(ctx, Math.round(width * ppm), Math.round(height * ppm), (g, W, H) => {
    g.fillStyle = "#f3f5f6";
    g.fillRect(0, 0, W, H);
    const wy0 = H * (name ? 0.5 : 0.22),
      wy1 = H * (name ? 0.86 : 0.78);
    const sky = g.createLinearGradient(0, wy0, 0, wy1);
    sky.addColorStop(0, "#cfe6f3");
    sky.addColorStop(0.45, "#8fbfdc");
    sky.addColorStop(1, "#4d84ab");
    g.fillStyle = sky;
    g.fillRect(0, wy0, W, wy1 - wy0);
    // A diagonal sheen across the glass.
    g.save();
    g.globalAlpha = 0.22;
    g.fillStyle = "#ffffff";
    for (let x = -W; x < W * 2; x += 9 * ppm) {
      g.beginPath();
      g.moveTo(x, wy1);
      g.lineTo(x + 1.6 * ppm, wy1);
      g.lineTo(x + 3.4 * ppm, wy0);
      g.lineTo(x + 1.8 * ppm, wy0);
      g.fill();
    }
    g.restore();
    g.fillStyle = "#f3f5f6";
    for (let x = 0; x <= W; x += 1.6 * ppm) g.fillRect(x - 0.07 * ppm, wy0, 0.14 * ppm, wy1 - wy0);
    g.fillRect(0, wy0 + (wy1 - wy0) * 0.72, W, 0.08 * ppm);
    // A navy pinstripe under the windows.
    g.fillStyle = "#1d3557";
    g.fillRect(0, wy1 + 0.14 * ppm, W, 0.1 * ppm);
    if (name) {
      g.font = `bold ${Math.round(H * 0.3)}px Georgia, 'Times New Roman', serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = "#1d3557";
      g.fillText(name.split("").join(String.fromCharCode(8202)), W / 2, H * 0.2);
    }
  });
}
const hasCanvas = () => typeof document !== "undefined" && !!document.createElement;

// ---- the sea and the sky ----------------------------------------------------------------------------------------------------

// The open sea, level however the ship rolls (`ctx.ocean` is turned back against the ship each frame): a plane far below, darker
// than the pool and the deck, with the painted horizon all round.
const OCEAN_VERTEX = `
varying vec3 vWorld;
varying vec2 vLocal;
void main() {
  vLocal = position.xz;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;
const OCEAN_FRAGMENT = `
uniform float uTime;
uniform vec2 uSunAt; // the way to the sun along the sea
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform float uLight;
varying vec3 vWorld;
varying vec2 vLocal;
uniform sampler2D tSurface;
// (The ship steams ahead along +x: the sea slides past aft.) A sea at golden hour seen from a deck: long swells with a lit line
// along each crest, and the evening in the water. Seen at a low angle it mirrors the sky it lies under (orange and pink toward the
// sun and the horizon, violet and deep blue away from it), the sun's road runs to the ship in strokes of gold, and the small waves
// go as they grow small on the screen, so that far off the sea lies in long quiet bands and nothing shimmers. The ship's own white
// water runs along her side. Every picture is the shared surface one (scene/water.mjs), seven reads of it.
// The evening sky's colour (as on the screen) where the water looks at it: e how high, s 0 away from the sun to 1 toward it.
vec3 skyAt(float e, float s) {
  vec3 low = mix(vec3(0.6, 0.5, 0.74), vec3(1.0, 0.64, 0.42), s * s);
  vec3 mid = mix(vec3(0.38, 0.4, 0.68), vec3(0.82, 0.52, 0.6), s);
  vec3 c = mix(low, mid, smoothstep(0.03, 0.2, e));
  return pow(mix(c, vec3(0.2, 0.28, 0.54), smoothstep(0.18, 0.62, e)), vec3(2.2));
}
void main() {
  vec2 p = vLocal + vec2(uTime * 7.0, 0.0);
  float t = uTime;
  // metres of sea under one pixel: each size of wave goes before it could shimmer
  float px = length(fwidth(vLocal));
  float fineK = 1.0 - smoothstep(0.15, 0.7, px);
  float chopK = 1.0 - smoothstep(0.5, 2.2, px);
  float shortK = 1.0 - smoothstep(0.8, 2.6, px);
  float longK = 1.0 - smoothstep(2.0, 6.0, px);
  // one broad bend so no crest is ruled straight, and a finer chop that only leans the surface
  vec2 warp = textureLod(tSurface, p / 170.0, 2.0).rg - 0.5;
  vec2 chop = (textureLod(tSurface, mat2(0.6, 0.8, -0.8, 0.6) * p / 58.0 - vec2(t * 0.012, -t * 0.008), 1.5).rg - 0.5) * chopK;
  // small wavelets riding the swells, for a camera that comes near
  vec2 fine = (texture2D(tSurface, mat2(0.8, -0.6, 0.6, 0.8) * p / 23.0 + vec2(t * 0.018, t * 0.01)).rg - 0.5) * fineK;
  // two trains of swell, one a little across the other: about 14 m and 7 m from crest to crest
  float p1 = dot(p, vec2(0.26, 0.37)) + warp.x * 7.0 + chop.x * 0.5 + t * 1.05;
  float p2 = dot(p, vec2(0.34, 0.83)) + warp.y * 9.0 + chop.y * 0.9 + t * 1.45;
  float h1 = sin(p1) * longK, h2 = sin(p2) * shortK;
  float h = h1 * 0.68 + h2 * 0.32;
  vec2 slope = vec2(0.26, 0.37) * cos(p1) * 0.6 * longK + vec2(0.34, 0.83) * cos(p2) * 0.2 * shortK
    + chop * 0.16 + fine * 0.13;
  vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));
  vec3 V = normalize(cameraPosition - vWorld);
  float NV = clamp(dot(N, V), 0.0, 1.0);
  // troughs dark, shoulders a clear sea teal
  vec3 color = mix(uDeep, uShallow, smoothstep(-0.7, 0.95, h));
  color *= 1.0 + clamp(fine.x * 0.55 - fine.y * 0.3, -0.16, 0.2);
  // the sky in the water, the more the flatter the eye looks along it
  vec3 R = reflect(-V, N);
  float s = smoothstep(-0.55, 1.0, dot(normalize(R.xz + vec2(1e-4)), uSunAt));
  float mirror = clamp(0.06 + 0.82 * pow(1.0 - NV, 3.3), 0.0, 0.8);
  // (close under the rail less of it: there the swells are teal, and the sky only touches them)
  mirror *= mix(0.55, 1.0, smoothstep(55.0, 230.0, length(vWorld - cameraPosition)));
  color = mix(color, skyAt(max(R.y, 0.0), s) * vec3(0.74, 0.7, 0.8), mirror); // (a shade under the sky: a horizon)
  // long quiet bands out where the waves can no longer be told apart
  float bands = sin(vLocal.y * 0.052 + vLocal.x * 0.017 + warp.x * 8.0) * sin(vLocal.y * 0.019 - vLocal.x * 0.008 + 1.7);
  color *= 1.0 + bands * 0.3 * (1.0 - shortK);
  float starboard = smoothstep(-30.0, 60.0, vLocal.y);
  // the lit crests: a line along the top of each swell, in lengths that come and go
  float lengths = smoothstep(-0.12, 0.14, warp.y + chop.x * 0.4);
  float lit = smoothstep(0.95, 0.998, sin(p1 + h2 * 0.2 + 0.35)) * lengths * longK;
  float lit2 = smoothstep(0.965, 0.999, sin(p2 + h1 * 0.2 + 0.35)) * smoothstep(0.0, 0.2, chop.y - warp.x * 0.5) * shortK;
  color += mix(vec3(0.07, 0.13, 0.22), vec3(0.5, 0.27, 0.13), s) * (lit * 0.8 + lit2 * 0.4);
  // the sun's road: from the horizon to the ship on the sun's side, wide far out and narrow near, broken into strokes of gold
  // that lie across the way to the sun
  vec2 away = vWorld.xz - cameraPosition.xz;
  float dist = length(away);
  vec2 way = away / max(dist, 1.0);
  float off = way.x * uSunAt.y - way.y * uSunAt.x;
  float wide = mix(0.07, 0.21, smoothstep(40.0, 500.0, dist)); // (narrow by the ship, wide toward the horizon)
  float road = exp(-off * off / (wide * wide)) * step(0.0, dot(way, uSunAt));
  // (the strokes are cut in the angle round the eye and in one over the distance, so that each is as wide and as thin on the screen
  // near the horizon as close by)
  float stroke = texture2D(tSurface, vec2(off * 3.1 + t * 0.006, 560.0 / max(dist, 40.0) + t * 0.09)).r - 0.5;
  float gold = smoothstep(0.16 - 0.13 * road, 0.24 - 0.11 * road, stroke + chop.y * 0.2);
  color += road * (vec3(2.1, 1.3, 0.52) * gold + vec3(0.3, 0.11, 0.03));
  // White water. Along each side: a solid wash against the hull, streaks of lace trailing out of it, and the two long waves the
  // bow throws off; astern, the churned road she leaves.
  float side = abs(vLocal.y);
  float out1 = side - ${HULL.toFixed(2)};
  float trail = texture2D(tSurface, vec2(p.x / 30.0, vLocal.y / 9.0)).g - 0.5;
  float lace = texture2D(tSurface, vec2(p.x / 17.0, vLocal.y / 10.0)).b;
  float along = smoothstep(-70.0, -20.0, vLocal.x) * (1.0 - smoothstep(48.0, 66.0, vLocal.x));
  float wash = (1.0 - smoothstep(1.6, 3.6, out1 + trail * 2.5)) * along;
  float fringe = (1.0 - smoothstep(2.5, 11.0, out1 + trail * 7.0)) * along * smoothstep(0.06, 0.6, lace + trail * 0.7);
  float fromBow = 54.0 - vLocal.x;
  float fade = smoothstep(0.0, 8.0, fromBow) * (1.0 - smoothstep(60.0, 190.0, fromBow));
  float bow = 1.0 - smoothstep(0.5, 1.7 + fromBow * 0.012, abs(out1 - 1.0 - fromBow * 0.27 + trail * 1.8));
  float bow2 = 1.0 - smoothstep(0.3, 1.3, abs(out1 - 9.0 - fromBow * 0.3 + trail * 2.5));
  float wakeW = 11.0 + max(0.0, -vLocal.x - 16.0) * 0.16;
  float wake = (1.0 - smoothstep(wakeW * 0.45, wakeW, side + trail * 6.0)) * smoothstep(-15.0, -22.0, vLocal.x)
    * (1.0 - smoothstep(-240.0, -420.0, vLocal.x));
  float foam = clamp(wash + fringe * 0.75 + (bow * 0.85 + bow2 * 0.45) * fade * (0.55 + lace)
    + wake * smoothstep(0.05, 0.65, lace + trail * 0.6 + 0.12) * 0.85, 0.0, 1.0);
  // (the sea is paler green where the air is churned into it, round the white)
  float churn = max((1.0 - smoothstep(3.0, 15.0, out1 + trail * 8.0)) * along, wake);
  color = mix(color, vec3(0.04, 0.27, 0.3), churn * 0.5);
  color = mix(color, mix(vec3(0.55, 0.72, 0.76), vec3(0.92, 0.72, 0.56), starboard * 0.6), foam * 0.88);
  // Into the sky's own colour at the horizon.
  float far = smoothstep(450.0, 1700.0, length(vLocal));
  color = mix(color, skyAt(0.0, smoothstep(-0.55, 1.0, dot(way, uSunAt))) * vec3(0.8, 0.76, 0.86), far * 0.7);
  gl_FragColor = vec4(color * mix(0.3, 1.0, uLight), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
// The way to the painting's sun along the sea: `u` across the painting (0 to 1), laid round as the cylinder lays it. A painting
// that says nothing has its sun to starboard, a little ahead.
function sunAt(u, copies, turn) {
  if (u == null) return new THREE.Vector2(0.75, 0.66);
  const a = (u / copies) * TAU + turn;
  return new THREE.Vector2(Math.sin(a), Math.cos(a));
}
// (`sky`: the painted panorama's file and folder, where its horizon lies from the top, how many times it goes round, its turn and
// how tall it stands: the classic's ocean-sky.jpg, or the dressed ship's golden hour, scene/cruiseclub.mjs)
export function ocean(
  ctx,
  {
    file = "ocean-sky.jpg",
    dir = "cruise",
    horizon = 0.55,
    copies = 2,
    turn = 0.9,
    height = 900,
    cap = null,
    sun = null,
  } = {},
) {
  const { w } = ctx;
  const group = new THREE.Group();
  group.name = "ocean";
  w.scene.add(group);
  w.liveProps.push(group);
  ctx.ocean = group;
  const geo = new THREE.CircleGeometry(1750, 96);
  geo.rotateX(-Math.PI / 2);
  const sea = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSunAt: { value: sunAt(sun, copies, turn) },
        uDeep: { value: new THREE.Color(0x062a44) },
        uShallow: { value: new THREE.Color(0x136078) },
        uLight: { value: 1 },
        tSurface: { value: waterPictures().surface },
      },
      vertexShader: OCEAN_VERTEX,
      fragmentShader: OCEAN_FRAGMENT,
    }),
  );
  sea.material.userData.sceneLinear = true;
  sea.position.y = SEA;
  sea.frustumCulled = false;
  sea.renderOrder = -40;
  group.add(sea);
  ctx.sea = sea;
  // The painted horizon all round: the open sea and the sky with the low sun (ocean-sky.jpg; its horizon at 55% down, laid at sea
  // level), not fogged.
  const pano = new THREE.ShaderMaterial({
    uniforms: {
      map: { value: null },
      uCap: { value: rawColour(cap ?? 0xffffff) },
      uFade: { value: cap == null ? 0 : 1 },
    },
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    // (with a cap, the painting's top fades into the cap's colour, so its edge never shows)
    fragmentShader: `uniform sampler2D map; uniform vec3 uCap; uniform float uFade; varying vec2 vUv;
      void main() {
        vec3 c = texture2D(map, vec2(vUv.x * ${copies.toFixed(1)}, vUv.y)).rgb;
        gl_FragColor = vec4(mix(c, uCap, smoothstep(0.78, 1.0, vUv.y) * uFade), 1.0);
      }`,
  });
  pano.visible = false;
  roofPicture(
    w,
    file,
    (t, real) => {
      pano.uniforms.map.value = t;
      pano.visible = real;
    },
    { dir },
  );
  const R = 1800,
    H = height,
    panorama = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 64, 1, true), pano);
  // (its horizon laid at sea level)
  panorama.position.y = SEA + H / 2 - (1 - horizon) * H;
  panorama.rotation.y = turn;
  panorama.renderOrder = -50;
  panorama.frustumCulled = false;
  group.add(panorama);
  // (a cap over the ring, in the sky's own colour overhead: the Coach Cam looking up sees sky, not the ring's edge)
  if (cap != null) {
    const lid = new THREE.Mesh(
      new THREE.CircleGeometry(R, 64),
      // (drawn as the painting is, its colour straight to the screen: no light, no tone mapping, the same shade)
      new THREE.ShaderMaterial({
        uniforms: { uCap: { value: rawColour(cap) } },
        side: THREE.DoubleSide,
        depthWrite: false,
        vertexShader: `void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 uCap; void main() { gl_FragColor = vec4(uCap, 1.0); }`,
      }),
    );
    lid.rotation.x = Math.PI / 2;
    lid.position.y = panorama.position.y + H / 2 - 1;
    lid.renderOrder = -50;
    lid.frustumCulled = false;
    group.add(lid);
  }
}

// A colour as the painting's own numbers (0..1 straight from the hex, as its texels reach the screen).
const rawColour = (hex) =>
  new THREE.Vector3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);

// ---- the hull --------------------------------------------------------------------------------------------------------------

// The ship's white sides falling away from the deck to the sea, with rows of balcony doors; a blue band at the waterline; the
// orange lifeboats on their davits a few decks down.
function hull(ctx) {
  const { w, live } = ctx;
  const sides = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
  if (hasCanvas())
    sides.map = canvasTexture(
      ctx,
      512,
      256,
      (g, W, Hh) => {
        g.fillStyle = "#f3f5f6";
        g.fillRect(0, 0, W, Hh);
        // Two decks of balconies per tile: tinted doors, white dividers, glass rails.
        for (const y0 of [0, Hh / 2]) {
          for (let i = 0; i < 8; i++) {
            const x0 = (i * W) / 8;
            g.fillStyle = "#28465d";
            g.fillRect(x0 + 6, y0 + 18, W / 8 - 12, Hh / 2 - 46);
            g.fillStyle = "rgba(170,215,235,0.55)";
            g.fillRect(x0 + 6, y0 + Hh / 2 - 44, W / 8 - 12, 22);
            g.fillStyle = "#dfe5e8";
            g.fillRect(x0, y0 + 10, 5, Hh / 2 - 22);
          }
          g.fillStyle = "#e6eaec";
          g.fillRect(0, y0 + Hh / 2 - 22, W, 8);
        }
      },
      [6, 4],
    );
  for (const s of [-1, 1]) {
    // The side, from the deck's edge down to the sea (the balconies, then a blue band at the waterline).
    const m = wall(sides, STERN, s * HULL, BOW + 18, s * HULL, SEA - 2, -0.6, ctx.w.scene, s > 0);
    if (sides.map) {
      const uv = m.geometry.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 34, uv.getY(i) / 22);
    }
    w.box(BOW + 18 - STERN, 2.2, 0.2, NAVY, (STERN + BOW + 18) / 2, SEA + 0.6, s * (HULL + 0.05), 0);
    // The bulwark: the deck's own edge, a rounded white cap.
    w.box(BOW + 18 - STERN, 0.65, 0.4, ctx.paint, (STERN + BOW + 18) / 2, -0.3, s * (HULL - 0.15), 0.05);
    // The lifeboats on their davits, two decks down, along both sides.
    for (const x of [-10.5, -2.5, 5.5, 13.5]) {
      const boat = propModel("lifeboat", { height: 2.6 }, (st) => {
        w.box(2.9, 1.6, 8.0, 0xff6a1f, 0, 0.8, 0, 0.6, st);
        w.box(2.4, 0.9, 6.6, WHITE, 0, 1.9, 0, 0.4, st);
      });
      boat.position.set(x, -7.4, s * (HULL + 1.9));
      live.add(boat);
      for (const dx of [-3.1, 3.1]) {
        w.box(0.25, 3.4, 0.25, ctx.paint, x + dx, -6.4, s * (HULL + 0.4), 0.05);
        w.box(0.25, 0.25, 2.2, ctx.paint, x + dx, -4.8, s * (HULL + 1.3), 0.05);
      }
    }
  }
  // The stern: the deck's aft edge drops to a lower deck (the camera's side).
  w.box(0.4, 0.65, HULL * 2, ctx.paint, STERN - 0.2, -0.3, 0, 0.05);
  slab(ctx.teak, STERN - 7, -HULL, STERN - 0.4, HULL, -3.2, ctx.w.scene);
  wall(ctx.paint, STERN - 0.4, -HULL, STERN - 0.4, HULL, -3.2, -0.6, ctx.w.scene, true);
}

// ---- the deck ----------------------------------------------------------------------------------------------------------------

function deck(ctx) {
  const { w } = ctx,
    D = P.deck,
    s = w.scene;
  const px0 = -P.halfX - 0.3,
    px1 = F.x1 + 0.3,
    pz = P.halfZ + 0.3;
  // Teak round the pool (four slabs, so none lies under the water).
  slab(ctx.teak, STERN, -HULL, px0, HULL, 0, s);
  slab(ctx.teak, px1, -HULL, BOW, HULL, 0, s);
  slab(ctx.teak, px0, -HULL, px1, -pz, 0, s);
  slab(ctx.teak, px0, pz, px1, HULL, 0, s);
  // Blue-grey non-skid walks along the rails.
  for (const z of [-1, 1])
    slab(ctx.nonskid, STERN, z < 0 ? -HULL : HULL - 0.75, BOW, z < 0 ? -HULL + 0.75 : HULL, 0.004, s);
  // The coping round the whole pool: white, with a navy inlay.
  const c = ctx.white;
  w.box(0.3, 0.06, pz * 2, c, px0 + 0.15, 0.03, 0, 0.01);
  w.box(0.3, 0.06, pz * 2, c, px1 - 0.15, 0.03, 0, 0.01);
  for (const z of [-1, 1]) w.box(px1 - px0, 0.06, 0.3, c, (px0 + px1) / 2, 0.03, z * (pz - 0.15), 0.01);
  for (const z of [-1, 1])
    w.box(px1 - px0 - 0.6, 0.065, 0.05, ctx.navy, (px0 + px1) / 2, 0.035, z * (pz - 0.15), 0);
  // The deck's name, painted on the near walk: LIDO DECK 14.
  if (hasCanvas()) {
    const sign = new THREE.MeshBasicMaterial({
      map: canvasTexture(ctx, 512, 96, (g, W, H) => {
        g.clearRect(0, 0, W, H);
        g.fillStyle = "rgba(29,53,87,0.82)";
        g.font = "bold 64px sans-serif";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText("LIDO · DECK 14", W / 2, H / 2 + 4);
      }),
      transparent: true,
      depthWrite: false,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.0), sign);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = Math.PI / 2;
    m.position.set(-4.65, 0.008, 11.8);
    s.add(m);
  }
}

// ---- the pool ----------------------------------------------------------------------------------------------------------------

function basin(ctx) {
  const { w } = ctx,
    s = w.scene,
    tile = ctx.tile,
    hz = P.halfZ,
    x0 = -P.halfX,
    xr = P.halfX,
    x1 = F.x1;
  tile.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vTileW;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvTileW = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      "#include <common>\nvarying vec3 vTileW;",
    );
    addCaustics(w, shader, {
      position: "vTileW",
      under: "1.0 - smoothstep(-0.37, -0.19, vTileW.y)",
      strength: 0.6,
    });
  };
  tile.customProgramCacheKey = () => "cruise-tile";
  // The lane half: deep, with lane lines on the floor; the free half: shallower, a bench step along the far wall.
  slab(tile, x0, -hz, xr, hz, LANE_FLOOR, s);
  slab(tile, xr, -hz, x1, hz, FREE_FLOOR, s);
  wall(tile, xr, -hz, xr, hz, LANE_FLOOR, FREE_FLOOR, s, true);
  wall(tile, x0, -hz, x0, hz, LANE_FLOOR, 0, s, false);
  wall(tile, x1, hz, x1, -hz, FREE_FLOOR, 0, s, false);
  for (const z of [-1, 1]) {
    wall(tile, x0, z * hz, xr, z * hz, LANE_FLOOR, 0, s, z > 0);
    wall(tile, xr, z * hz, x1, z * hz, FREE_FLOOR, 0, s, z > 0);
  }
  slab(tile, x1 - 0.42, -hz, x1, hz, BENCH, s);
  wall(tile, x1 - 0.42, hz, x1 - 0.42, -hz, FREE_FLOOR, BENCH, s, true);
  // Lane lines: a dark blue stripe down each lane with a T at each end.
  const line = new THREE.MeshStandardMaterial({ color: 0x173d73, roughness: 0.4 });
  for (const x of P.lanes) {
    w.box(0.25, 0.012, hz * 2 - 2.4, line, x, LANE_FLOOR + 0.008, 0, 0);
    for (const z of [-1, 1]) w.box(1.0, 0.012, 0.25, line, x, LANE_FLOOR + 0.008, z * (hz - 1.2), 0);
  }
  // A band of light under the coping, all round.
  const band = new THREE.MeshBasicMaterial({ color: 0x8ff3ff, transparent: true, opacity: 0.7 });
  ctx.poolBand = band;
  w.box(0.04, 0.05, hz * 2, band, x0 + 0.03, -0.42, 0, 0);
  w.box(0.04, 0.05, hz * 2, band, x1 - 0.03, -0.42, 0, 0);
  for (const z of [-1, 1]) w.box(x1 - x0, 0.05, 0.04, band, (x0 + x1) / 2, -0.42, z * (hz - 0.03), 0);
  // Starting blocks at the left end of each lane; chrome ladders into the lanes on the near side and into the free half.
  for (const [i, x] of P.lanes.entries()) {
    w.box(0.62, 0.62, 0.56, ctx.white, x, 0.31, -9.15, 0.05);
    w.box(0.66, 0.06, 0.6, ctx.navy, x, 0.64, -9.17, 0.03);
    if (hasCanvas()) {
      const num = new THREE.Mesh(
        new THREE.PlaneGeometry(0.4, 0.4),
        new THREE.MeshBasicMaterial({
          map: canvasTexture(ctx, 64, 64, (g) => {
            g.fillStyle = "#1d3557";
            g.fillRect(0, 0, 64, 64);
            g.fillStyle = "#ffffff";
            g.font = "bold 48px sans-serif";
            g.textAlign = "center";
            g.textBaseline = "middle";
            g.fillText(String(i + 1), 32, 35);
          }),
        }),
      );
      num.position.set(x, 0.34, -8.86);
      s.add(num);
    }
  }
  for (const [x, z, face] of [
    [-P.halfX + 0.3, -5.6, 1],
    [-P.halfX + 0.3, 5.6, 1],
    [F.x1 - 0.3, -5.6, -1],
    [F.x1 - 0.3, 5.6, -1],
  ])
    for (const dz of [-0.28, 0.28]) {
      const rail = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.03, 6, 12, Math.PI), ctx.chrome);
      rail.rotation.y = face > 0 ? Math.PI / 2 : -Math.PI / 2;
      rail.position.set(x - face * 0.12, 0.05, z + dz);
      s.add(rail);
    }
}

// The water: bright turquoise over the blue mosaic, sparkling, rings round everyone in it, and sloshing: the surface tips against
// the roll and stands up at the low end (`uSlosh`, m at the +z end, from the ship's state).
const MAX_RIPPLES = 16;
const SLOSH_LOOK = 2.1; // the drawn rise at the end of the pool, per m of the ship's slosh
// The shared water (scene/water.mjs); the ship's own: the slosh in its shape, and froth where it stands up against the low end.
const SHAPE = `
void waterShape(inout vec3 p, inout vec2 slope, inout vec4 ex) {
  float k = p.z / ${P.halfZ.toFixed(2)};
  // the first mode of a sloshing tank (most of the rise at the ends), a ripple running along it, never higher than a lip of water
  // over the coping (it spills there)
  float rise = uSlosh * (0.55 * k + 0.45 * sin(k * 1.5708)) + sin(k * 3.14159 * 1.5 + uTime * 2.2) * abs(uSlosh) * 0.14;
  p.y += min(rise, 0.24);
  slope.y += uSlosh / ${P.halfZ.toFixed(2)} * 1.1;
}`;
const DRESS = `
void waterDress(inout vec3 col, inout float foam, inout float alpha, float down, float edge) {
  float t = uTime, up = vLocal.y * sign(uSlosh);
  // where the water piles up against the low wall (26 December 2026): a metre and a half of lace, thickest at the wall, broken
  // into patches that trail off and slide with the roll, the floor and the ropes seen through it; never a sheet
  float heel = smoothstep(0.08, 0.5, abs(uSlosh)), side = sign(uSlosh);
  float patch_ = texture2D(tSurface, vLocal * 0.23 + vec2(t * 0.04, side * t * 0.07)).b;
  float d = ${P.halfZ.toFixed(2)} - up + (patch_ - 0.4) * 0.8;
  if (heel > 0.0 && d < 2.0) {
    vec2 at = vLocal * 1.3 + vec2(t * 0.09, side * t * 0.32);
    float reach = 1.0 - smoothstep(0.35, 1.9, d);
    float lip = 1.0 - smoothstep(0.1, 0.42, d);
    foam += heel * lip * (0.42 + 0.55 * foamLace(at * 1.2, 0.85));
    foam += heel * smoothstep(0.0, 0.45, reach) * smoothstep(0.02, 0.4, patch_) * foamLace(at * 0.75, 0.5 + 0.35 * reach);
  }
  // and the far end, where the water has drained away, a little darker
  col *= 1.0 - smoothstep(${(P.halfZ - 2.0).toFixed(2)}, ${P.halfZ.toFixed(2)}, -up) * smoothstep(0.1, 0.6, abs(uSlosh)) * 0.3;
}`;
export function water(ctx) {
  const { w } = ctx,
    look = w.look.water;
  const ripples = Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, 0, 0));
  const x0 = -P.halfX,
    x1 = F.x1;
  const geo = new THREE.PlaneGeometry(x1 - x0, P.halfZ * 2, 4, 40);
  geo.rotateX(-Math.PI / 2);
  w.water = createWater(w, geo, "cruise", {
    shallow: look.shallow,
    deep: look.deep,
    sky: look.sky || [0.8, 0.9, 1],
    glint: look.glint || [1, 0.9, 0.7],
    glow: look.glow || 0,
    clarity: look.clarity || 0,
    half: [(x1 - x0) / 2, P.halfZ],
    bed: LANE_FLOOR,
    level: CRUISE_WATER,
    vertexHead: "uniform float uSlosh;",
    fragmentHead: "uniform float uSlosh;" + FOAM_LACE_GLSL,
    shape: SHAPE,
    dress: DRESS,
    uniforms: { uRipples: { value: ripples }, uSlosh: { value: 0 } },
    frustumCulled: false,
  });
  w.water.material.uniforms.uSun.value.set(0.7, 0.5, 0.6);
  w.water.position.set((x0 + x1) / 2, CRUISE_WATER, 0);
  w.scene.add(w.water);
  w.poolLamps = null;
  ctx.ripples = ripples;
}

// The rope of floats between the lanes and the free half (blue and white), and the lane rope between the two lanes (red, white and
// blue). Instanced floats, riding the slosh.
export function ropes(ctx, { hooks = true } = {}) {
  const { w, live } = ctx,
    n = Math.round((P.halfZ * 2) / 0.32),
    geo = new THREE.CylinderGeometry(0.075, 0.075, 0.24, 10);
  geo.rotateX(Math.PI / 2);
  ctx.ropes = [];
  for (const [x, colors] of [
    [P.halfX, [0x1f5fbf, 0xffffff]],
    [0, [0xd8312f, 0xffffff, 0x1f5fbf]],
  ]) {
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.4 }), n);
    const m = new THREE.Matrix4(),
      c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const z = -P.halfZ + 0.16 + i * 0.32;
      m.makeTranslation(x, CRUISE_WATER + 0.02, z);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.setHex(colors[Math.floor(i / 3) % colors.length]));
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    live.add(mesh);
    ctx.ropes.push({ mesh, x, n });
    // The rope's hooks in the end walls.
    if (hooks)
      for (const s of [-1, 1]) w.box(0.12, 0.1, 0.12, ctx.chrome, x, -0.05, s * (P.halfZ - 0.05), 0.02);
  }
}

// ---- the rails ------------------------------------------------------------------------------------------------------------------

// Glass windscreens along both sides and across the stern: frameless panels on chrome posts with a teak handrail.
function rails(ctx) {
  const { w } = ctx,
    s = w.scene,
    y0 = 0.05,
    y1 = 1.15;
  for (const side of [-1, 1]) {
    const z = side * (HULL - 0.3);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(BOW - STERN, y1 - y0), ctx.glass);
    glass.position.set((STERN + BOW) / 2, (y0 + y1) / 2, z);
    s.add(glass);
    w.box(BOW - STERN, 0.08, 0.14, ctx.teak, (STERN + BOW) / 2, y1 + 0.04, z, 0.03);
    for (let x = STERN + 0.2; x <= BOW; x += 2.4) w.box(0.06, y1, 0.06, ctx.chrome, x, y1 / 2, z, 0.02);
  }
  const x = STERN + 0.3;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(HULL * 2 - 0.6, y1 - y0), ctx.glass);
  glass.rotation.y = Math.PI / 2;
  glass.position.set(x, (y0 + y1) / 2, 0);
  s.add(glass);
  w.box(0.14, 0.08, HULL * 2 - 0.6, ctx.teak, x, y1 + 0.04, 0, 0.03);
}

// ---- the superstructure ----------------------------------------------------------------------------------------------------

// Forward of the deck: tiers of white with bands of blue glass, the giant outdoor screen, the ship's name, the bridge across the
// top with its wings, a mast dressed with signal flags, and the funnel (red, white band, black top) with its smoke.
function superstructure(ctx) {
  const { w, live } = ctx,
    s = w.scene;
  const tiers = [
    [BOW, 0, 4.4, 15.6],
    [BOW + 1.2, 4.4, 8.8, 15.0],
    [BOW + 2.6, 8.8, 13.2, 14.2],
  ];
  for (const [x, y0, y1, hz] of tiers) {
    w.box(18, y1 - y0, hz * 2, ctx.paint, x + 9, (y0 + y1) / 2, 0, 0.1);
    // The face: a row of tall windows (sky in the glass, white mullions), a white sill, and on the top tier the ship's name.
    const top = y1 === tiers[2][2];
    if (hasCanvas()) {
      const face = new THREE.Mesh(
        new THREE.PlaneGeometry(hz * 2, y1 - y0),
        new THREE.MeshStandardMaterial({
          roughness: 0.25,
          metalness: 0.1,
          map: facadeTexture(ctx, hz * 2, y1 - y0, top ? "PANIC OF THE SEAS" : ""),
        }),
      );
      face.rotation.y = -Math.PI / 2;
      face.position.set(x - 0.03, (y0 + y1) / 2, 0);
      s.add(face);
    } else w.box(0.08, (y1 - y0) * 0.5, hz * 2 - 1.2, ctx.darkGlass, x - 0.02, y0 + (y1 - y0) * 0.55, 0, 0);
    w.box(0.34, 0.1, hz * 2, ctx.white, x - 0.12, y0 + 0.05, 0, 0.03);
  }
  // The café's glass front at deck level, with doors.
  for (let z = -14; z <= 14; z += 2) w.box(0.08, 3.6, 0.06, ctx.chrome, BOW - 0.05, 1.8, z, 0);
  screen(ctx);
  // The bridge across the top, its wings out past the sides, dark windows all round.
  const bx = BOW + 6;
  w.box(7, 3, 36, ctx.paint, bx + 3.5, 14.7, 0, 0.1);
  w.box(0.1, 1.3, 35, ctx.darkGlass, bx - 0.02, 15.0, 0, 0);
  w.box(7.2, 0.25, 36.4, NAVY, bx + 3.5, 16.3, 0, 0.05);
  const mx = bx + 4;
  w.cyl(0.18, 0.28, 12, ctx.white, mx, 22.2, 0);
  w.box(0.2, 0.2, 5, ctx.white, mx, 25.5, 0, 0.03);
  w.ball(1.2, ctx.white, mx, 29.2, 0);
  mastLive(ctx);
  funnel(ctx);
  smoke(ctx);
}

// The giant screen (16:9), on the second tier's face, the movie playing (`frame`: its black frame, the dressed ship has its own).
export function screen(ctx, { frame = true } = {}) {
  const { w, live } = ctx;
  const screenMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  roofPicture(w, "movie.jpg", (t) => ((screenMat.map = t), (screenMat.needsUpdate = true)), {
    dir: "cruise",
    color: "#e9a07a",
    wrap: THREE.ClampToEdgeWrapping,
  });
  const sw = 12,
    sh = 6.75;
  if (frame) w.box(0.4, sh + 0.5, sw + 0.5, 0x15181c, BOW + 0.9, 4.6 + sh / 2, 0, 0.08);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), screenMat);
  screen.rotation.y = -Math.PI / 2;
  screen.position.set(BOW + 0.68, 4.6 + sh / 2, 0);
  live.add(screen);
  ctx.screen = screenMat;
}

// The mast's radar, turning, and the signal flags strung from the masthead down to the deck's forward corners.
export function mastLive(ctx) {
  const { w, live } = ctx,
    mx = BOW + 10;
  const radar = w.box(0.25, 0.25, 3.4, 0x31363b, mx, 27, 0, 0.03);
  ctx.radar = radar;
  live.add(radar);
  const flags = new THREE.Group();
  live.add(flags);
  ctx.flagLines = [];
  const colors = [0xd8312f, 0xffd23f, 0x1f5fbf, 0xffffff, 0x2a9d48, 0xf47c20, 0x111111];
  for (const side of [-1, 1]) {
    const a = new THREE.Vector3(mx, 28, side * 0.2),
      b = new THREE.Vector3(BOW - 0.6, 4.2, side * 14.8),
      n = 26;
    for (let i = 1; i < n; i++) {
      const t = i / n,
        p = a.clone().lerp(b, t);
      p.y -= Math.sin(t * Math.PI) * 2.4;
      const flag = new THREE.Mesh(
        new THREE.PlaneGeometry(0.55, 0.7),
        new THREE.MeshStandardMaterial({
          color: colors[(i + side) % colors.length],
          side: THREE.DoubleSide,
          roughness: 0.8,
        }),
      );
      flag.position.copy(p);
      flag.position.y -= 0.35;
      flag.rotation.y = Math.PI / 2 + side * 0.4;
      flags.add(flag);
      ctx.flagLines.push({ flag, base: flag.rotation.y, phase: i * 0.7 + side });
    }
  }
}

// The funnel: an oval stack raked back, red with a white band and a black top.
function funnel(ctx) {
  const { w } = ctx,
    s = w.scene,
    fx = BOW + 15;
  const funnelGeo = new THREE.CylinderGeometry(2.0, 2.5, 8.5, 32);
  funnelGeo.scale(1.45, 1, 1);
  const red = new THREE.MeshStandardMaterial({ color: 0xc8202e, roughness: 0.45 });
  const funnel = new THREE.Mesh(funnelGeo, red);
  funnel.position.set(fx, 20.4, 0);
  funnel.rotation.z = 0.12;
  s.add(funnel);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(2.12, 2.18, 1.3, 32), ctx.white);
  band.scale.set(1.45, 1, 1);
  band.position.set(fx - 0.25, 19.2, 0);
  band.rotation.z = 0.12;
  s.add(band);
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(1.95, 2.02, 0.9, 32),
    new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.6 }),
  );
  cap.scale.set(1.45, 1, 1);
  cap.position.set(fx + 0.5, 24.45, 0);
  cap.rotation.z = 0.12;
  s.add(cap);
}

// Smoke: soft puffs drifting aft from the funnel's top.
// (`top`: where it leaves the stack; the dressed ship's funnel is raked its own way)
export function smoke(ctx, top = new THREE.Vector3(BOW + 15.6, 25.2, 0)) {
  const { live } = ctx;
  ctx.funnelTop = top;
  const smokeMat = new THREE.SpriteMaterial({
    map: ctx.glow,
    color: 0xd9dde2,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
  });
  ctx.smoke = Array.from({ length: 14 }, (_, i) => {
    const sp = new THREE.Sprite(smokeMat.clone());
    sp.userData.t = i / 14;
    live.add(sp);
    return sp;
  });
}

// ---- the stairway lobbies --------------------------------------------------------------------------------------------------

// Two glass deckhouses at the left end where the guests come up from below, each with a sliding glass door on its inner side.
// (`house: false`: the sliding leaves only, the dressed ship's deckhouses are its own)
export function lobbies(ctx, { house = true } = {}) {
  const { w, venue, live } = ctx,
    a = venue.arrival;
  ctx.doors = [];
  for (const side of [-1, 1]) {
    const x0 = side * 9.6,
      x1 = side * 13.6,
      z0 = -15.4,
      z1 = -13.3,
      cx = (x0 + x1) / 2;
    if (house) lobbyHouse(ctx, side, x0, x1, z0, z1, cx, a);
    // The sliding door: a glass leaf that slides back along z.
    const leaf = new THREE.Group();
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 2.3), ctx.glass);
    pane.rotation.y = Math.PI / 2;
    leaf.add(pane);
    w.box(0.06, 2.3, 0.06, ctx.chrome, 0, 0, -0.57, 0, leaf);
    w.box(0.06, 2.3, 0.06, ctx.chrome, 0, 0, 0.57, 0, leaf);
    leaf.position.set(x0, 1.15, a.doorZ);
    live.add(leaf);
    ctx.doors.push({ side, leaf, z: a.doorZ });
  }
}
function lobbyHouse(ctx, side, x0, x1, z0, z1, cx, a) {
  const { w } = ctx;
  {
    // Glass box on a white frame, a white roof with a navy fascia.
    w.box(4.0, 0.25, 2.1, ctx.paint, cx, 3.0, (z0 + z1) / 2, 0.06);
    w.box(4.1, 0.12, 2.2, ctx.navy, cx, 2.84, (z0 + z1) / 2, 0.02);
    for (const [x, z] of [
      [x0, z0],
      [x0, z1],
      [x1, z0],
      [x1, z1],
    ])
      w.box(0.12, 2.9, 0.12, ctx.white, x, 1.45, z, 0.02);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 2.8), ctx.glass);
    glass.position.set(cx, 1.4, z1);
    w.scene.add(glass);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.8), ctx.glass);
    back.rotation.y = Math.PI / 2;
    back.position.set(x1, 1.4, (z0 + z1) / 2);
    w.scene.add(back);
    // The stairs inside, going down.
    for (let i = 0; i < 5; i++)
      w.box(1.6, 0.12, 0.3, ctx.teak, cx + side * 0.6, -i * 0.28, z0 + 0.4 + i * 0.3, 0.01);
    // A sign: STAIRS.
    if (hasCanvas()) {
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(1.6, 0.36),
        new THREE.MeshBasicMaterial({
          map: canvasTexture(ctx, 256, 58, (g, W, H) => {
            g.fillStyle = "#1d3557";
            g.fillRect(0, 0, W, H);
            g.fillStyle = "#ffffff";
            g.font = "bold 34px sans-serif";
            g.textAlign = "center";
            g.textBaseline = "middle";
            g.fillText("⇩ STAIRS", W / 2, H / 2 + 2);
          }),
        }),
      );
      sign.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      sign.position.set(x0 + side * -0.02, 2.55, a.doorZ);
      w.scene.add(sign);
    }
  }
}

// ---- the loungers -------------------------------------------------------------------------------------------------------------

// Every lounger (the ship's state says where each is), with a rolled towel when free, a spread one under a guest, a crumpled one
// and an empty glass when messy; furled navy umbrellas in deck sockets between the pairs (they never slide).
// (`umbrellas: false`: the dressed ship furls its own)
export function loungers(ctx, { umbrellas = true } = {}) {
  const { w, live } = ctx,
    towel = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }),
    stripe = new THREE.MeshStandardMaterial({ color: NAVY, roughness: 0.95 });
  ctx.loungers = LOUNGERS.map((l) => {
    const spot = loungerSpot(null, l.id);
    const g = new THREE.Group();
    g.position.set(spot.x, 0, spot.z);
    live.add(g);
    const model = propModel("cruise-lounger", { height: 0.85 }, (st) => {
      w.box(0.72, 0.12, 1.9, WHITE, 0, 0.38, 0.05, 0.04, st);
      w.box(0.72, 0.08, 0.7, NAVY, 0, 0.62, -0.7, 0.03, st).rotation.x = -0.7;
    });
    // (The file lies along z, its back at -z: turned so its foot points the way its guest looks.)
    model.rotation.y = spot.angle;
    g.add(model);
    const rolled = new THREE.Group();
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.5, 12), towel);
    r.rotation.x = Math.PI / 2;
    rolled.add(r);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.102, 0.08, 12), stripe);
    b.rotation.x = Math.PI / 2;
    rolled.add(b);
    rolled.position.set(Math.sin(spot.angle) * 0.75, 0.48, 0);
    g.add(rolled);
    const spread = new THREE.Group();
    w.box(0.6, 0.02, 1.7, towel, 0, 0.47, 0, 0.01, spread);
    w.box(0.6, 0.022, 0.12, stripe, 0, 0.475, 0.6, 0, spread);
    spread.rotation.y = spot.angle;
    g.add(spread);
    const crumpled = new THREE.Group();
    w.ball(0.2, towel, Math.sin(spot.angle) * 0.2, 0.52, 0.05, crumpled, [1.4, 0.45, 1.1]);
    const empty = propModel("margarita", { height: 0.16 });
    empty.position.set(Math.sin(spot.angle) * 0.6, 0.44, 0.15);
    empty.rotation.z = 1.4;
    crumpled.add(empty);
    g.add(crumpled);
    return { g, rolled, spread, crumpled, x: spot.x, vz: 0 };
  });
  // Furled umbrellas between the pairs, on the head side.
  if (umbrellas)
    for (const row of P.rows)
      for (let i = 0; i < row.homes.length; i += 2) {
        const z = (row.homes[i] + row.homes[i + 1]) / 2,
          x = row.x - row.facing * 1.15;
        const u = new THREE.Group();
        w.cyl(0.035, 0.035, 2.4, 0xb5874f, 0, 1.2, 0, u, 6);
        w.cyl(0.02, 0.17, 1.35, NAVY, 0, 1.75, 0, u, 10);
        w.cyl(0.16, 0.16, 0.06, ctx.white, 0, 0.03, 0, u, 12);
        u.position.set(x, 0, z);
        ctx.w.scene.add(u);
      }
}

// ---- the Lido Bar, the hot tub and the rest ---------------------------------------------------------------------------------

function bar(ctx) {
  const { w, live } = ctx,
    B = P.bar;
  const kiosk = propModel("pool-bar", { height: 2.8 }, (st) => {
    w.box(3.0, 1.15, 3.0, WHITE, 0, 0.58, 0, 0.05, st);
    w.box(3.2, 0.08, 3.2, 0xb5874f, 0, 1.18, 0, 0.02, st);
    w.box(3.4, 0.2, 3.4, NAVY, 0, 2.7, 0, 0.05, st);
  });
  // (Its serving side, +z in the file, to the pool.)
  kiosk.rotation.y = -Math.PI / 2;
  kiosk.position.set(B.x, 0, B.z);
  live.add(kiosk);
  for (const dz of [-1.25, 1.25]) {
    const stool = propModel("bar-stool", { height: 0.8 }, (st) =>
      w.cyl(0.2, 0.2, 0.75, 0xb5874f, 0, 0.38, 0, st),
    );
    stool.position.set(B.x - B.hx - 0.35, 0, B.z + dz);
    live.add(stool);
  }
  for (const dz of [-0.7, -0.3, 0.6]) {
    const glass = propModel("margarita", { height: 0.18 }, (st) =>
      w.cyl(0.07, 0.02, 0.12, 0xe8f2b0, 0, 0.1, 0, st, 10),
    );
    glass.position.set(B.x - 1.42, 1.18, B.z + dz);
    live.add(glass);
  }
}
// (`shell: false`: the water and its bubbles only, in the dressed ship's own tub)
export function hotTub(ctx, { shell = true } = {}) {
  const { w, live } = ctx;
  for (const t of P.tubs) {
    if (shell) {
      w.cyl(t.r, t.r + 0.05, 0.55, ctx.teak, t.x, 0.27, t.z, w.scene, 32);
      w.cyl(t.r + 0.06, t.r + 0.06, 0.06, ctx.white, t.x, 0.56, t.z, w.scene, 32);
    }
    const tub = new THREE.Mesh(
      new THREE.CircleGeometry(t.r - 0.12, 32),
      new THREE.MeshStandardMaterial({
        color: 0x7fe3f0,
        roughness: 0.1,
        metalness: 0.2,
        emissive: 0x1b8ea3,
        emissiveIntensity: 0.35,
      }),
    );
    tub.rotation.x = -Math.PI / 2;
    tub.position.set(t.x, 0.5, t.z);
    live.add(tub);
    ctx.tubWater = tub;
    // Bubbles.
    const bubbles = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.05, 6, 4),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }),
      40,
    );
    bubbles.frustumCulled = false;
    live.add(bubbles);
    ctx.bubbles = { mesh: bubbles, t };
  }
}
// The ship's bell (it swings when the bell rings a swell: syncCruise).
export function shipBell(ctx) {
  const { w, venue, live } = ctx,
    f = venue.furniture.find((q) => q.kind === "ship-bell");
  if (!f) return;
  const g = propModel("ship-bell", { height: 1.6 }, (st) => {
    w.cyl(0.05, 0.05, 1.4, WHITE, 0, 0.7, 0, st, 8);
    w.cyl(0.08, 0.2, 0.3, 0xc99a3a, 0, 1.25, 0.25, st, 12);
  });
  g.position.set(f.x, 0, f.z);
  g.rotation.y = Math.PI;
  live.add(g);
  ctx.bell = g;
}
function decor(ctx) {
  const { w, venue, live } = ctx;
  const put = (name, fit, x, z, angle, fallback) => {
    const g = propModel(name, fit, fallback);
    g.position.set(x, 0, z);
    g.rotation.y = angle;
    live.add(g);
    return g;
  };
  for (const f of venue.furniture) {
    if (f.kind === "ship-bell") shipBell(ctx);
    else if (f.kind === "lifejacket-box")
      put("lifejacket-box", { height: 0.84 }, f.x, f.z, f.z > 0 ? Math.PI : 0, (st) =>
        w.box(1.3, 0.8, 0.8, WHITE, 0, 0.4, 0, 0.06, st),
      );
    else if (f.kind === "towel-cart")
      put("towel-cart", { height: 1.05 }, f.x, f.z, Math.PI / 2, (st) =>
        w.box(1.2, 1.0, 0.6, CHROME, 0, 0.5, 0, 0.03, st),
      );
    else if (f.kind === "palm")
      put("palm-planter", { height: 3.6 }, f.x, f.z, f.x + f.z, (st) => {
        w.box(0.9, 0.9, 0.9, WHITE, 0, 0.45, 0, 0.04, st);
        w.ball(0.7, 0x4f8a3a, 0, 3.0, 0, st, [1.4, 0.4, 1.4]);
      });
  }
  // Two open umbrellas over the deck chairs by the bell, and a few potted plants by the lobbies.
  for (const [x, z] of [
    [3.4, 13.4],
    [7.4, 12.2],
  ])
    put("deck-umbrella", { height: 2.6 }, x, z, 0.3, (st) => w.cyl(0.02, 1.2, 0.5, NAVY, 0, 2.3, 0, st, 10));
  for (const x of [-8.2, 8.2])
    put("potted-plant", { height: 1.3 }, x, -15.0, 0, (st) => w.ball(0.4, 0x2e6f5e, 0, 0.6, 0, st));
}

// Things that slide and roll about the deck as the ship rolls (on screen only): steamer chairs and beach balls, and a ball afloat
// in the free half.
export function loose(ctx) {
  const { w, live } = ctx;
  ctx.loose = [];
  for (const [x, z, a, lo, hi] of [
    [3.0, 11.6, 0.1, 9.4, 15.2],
    [4.6, 12.4, -0.2, 9.4, 15.2],
    [6.2, 11.4, 0.25, 9.4, 15.2],
    [8.0, 13.6, -0.1, 9.4, 15.2],
    [5.6, -12.6, 2.9, -15.2, -9.4],
    [7.6, -11.8, 3.3, -15.2, -9.4],
  ]) {
    const g = propModel("steamer-chair", { height: 1.0 }, (st) => {
      w.box(0.6, 0.12, 1.4, 0xb5874f, 0, 0.35, 0, 0.03, st);
      w.box(0.55, 0.06, 1.3, NAVY, 0, 0.44, 0, 0.02, st);
    });
    g.position.set(x, 0, z);
    g.rotation.y = a;
    live.add(g);
    // (they join the deck's loose props: knocked about by the coach and the guests, sliding with the roll, scene/loose.mjs)
    w.loose?.adopt(g, "steamer", { drag: 1.4 });
    ctx.loose.push({ g, lo, hi });
  }
  const ballMat = (i) =>
    new THREE.MeshStandardMaterial({ color: [0xd8312f, 0xffd23f, 0x1f8fd8][i % 3], roughness: 0.4 });
  for (const [i, x, z, lo, hi] of [
    [0, -6.0, 10.8, 9.2, 15.2],
    [1, 2.2, -12.2, -15.2, -9.5],
  ]) {
    const b = new THREE.Group();
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12), ballMat(i));
    b.add(s);
    const white = new THREE.Mesh(
      new THREE.SphereGeometry(0.252, 16, 12, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }),
    );
    b.add(white);
    b.position.set(x, 0.25, z);
    live.add(b);
    w.loose?.adopt(b, "ball", { r: 0.25, ownPivot: true, drag: 0.35 });
    ctx.loose.push({ g: b, lo, hi });
  }
  const afloat = new THREE.Group();
  afloat.add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), ballMat(1)));
  afloat.position.set(7.0, CRUISE_WATER + 0.12, 2.0);
  live.add(afloat);
  ctx.afloat = { g: afloat, z: 2.0, vz: 0 };
}

// ---- every frame ----------------------------------------------------------------------------------------------------------------

export function syncCruise(w, sim, time, dt, ctx) {
  const S = sim?.ship,
    angle = S?.angle || 0,
    motion = w.reducedMotion?.matches ? 0 : 1;
  // The roll: the ship turns about its centre line; the sea and the sky are turned back, so they stay level.
  w.scene.rotation.x = angle;
  w.scene.updateMatrix();
  w.scene.matrixWorld.copy(w.scene.matrix);
  ctx.ocean.rotation.x = -angle;
  if (w.sky?.group) {
    if (w.sky.group.parent !== ctx.ocean) ctx.ocean.add(w.sky.group);
  }
  const light = w.water?.material.uniforms.uLight.value ?? 1;
  ctx.sea.material.uniforms.uTime.value = time;
  ctx.sea.material.uniforms.uLight.value = light;
  // The pool's water: the slosh, and the rings round everyone in it.
  if (w.water) {
    w.water.material.uniforms.uSlosh.value = (S?.slosh || 0) * SLOSH_LOOK;
    const ripples = ctx.ripples,
      stirring = (sim?.people || [])
        .filter(
          (p) =>
            p.status === "swim" || p.status === "fell-in" || (p.status === "exit" && p.exitPhase === "water"),
        )
        .map((p) => ({
          p,
          k: 0.3 + Math.min(1, (p.actualSpeed || 0) * 1.2) + (p.status === "fell-in" ? 1 : 0),
        }))
        .sort((a, b) => b.k - a.k);
    for (let i = 0; i < ripples.length; i++) {
      const s = stirring[i];
      if (s) ripples[i].set(s.p.x, s.p.z, s.k, (s.p.id || 0) * 1.7);
      else ripples[i].set(0, 0, 0, 0);
    }
  }
  // The ropes ride the slosh.
  const slosh = (S?.slosh || 0) * SLOSH_LOOK;
  for (const r of ctx.ropes || []) {
    const m = new THREE.Matrix4();
    for (let i = 0; i < r.n; i++) {
      const z = -P.halfZ + 0.16 + i * 0.32;
      m.makeTranslation(
        r.x,
        CRUISE_WATER +
          0.02 +
          Math.min(0.24, slosh * (0.55 * (z / P.halfZ) + 0.45 * Math.sin((z / P.halfZ) * 1.5708))) +
          Math.sin(time * 1.6 + i * 0.5) * 0.015 * motion,
        z,
      );
      r.mesh.setMatrixAt(i, m);
    }
    r.mesh.instanceMatrix.needsUpdate = true;
  }
  // The loungers where the ship has slid them, and their towels.
  const beds = sim?.roof?.beds;
  ctx.loungers.forEach((l, id) => {
    const z = S?.loungers?.[id]?.z ?? LOUNGERS[id].home;
    // (A little shudder while one slides.)
    const sliding = Math.abs(S?.loungers?.[id]?.vz || 0) > 0.1;
    l.g.position.set(l.x, sliding ? Math.abs(Math.sin(time * 40 + id)) * 0.015 * motion : 0, z);
    const bed = beds?.[id];
    l.rolled.visible = !!bed && !bed.guest && !bed.messy;
    l.spread.visible = !!bed?.guest && sim.get(bed.guest)?.status === "lounge";
    l.crumpled.visible = !!bed?.messy;
  });
  // The stairway doors slide open as a guest comes or goes.
  for (const d of ctx.doors || []) {
    const open = doorOpening(sim?.doors?.[d.side] || 0);
    d.leaf.position.z = d.z - open * 1.15;
  }
  // The flags flutter, the radar turns, the smoke drifts aft, the bell swings when it rings.
  for (const f of ctx.flagLines || [])
    f.flag.rotation.y = f.base + Math.sin(time * 6 + f.phase) * 0.35 * motion;
  if (ctx.radar) ctx.radar.rotation.y = time * 1.4 * motion;
  for (const sp of ctx.smoke || []) {
    const t = (sp.userData.t + time * 0.06) % 1;
    sp.position.set(
      ctx.funnelTop.x - t * 22,
      ctx.funnelTop.y + t * 6 + Math.sin(t * 9) * 0.5,
      Math.sin(t * 5 + sp.userData.t * 9) * 1.5,
    );
    sp.scale.setScalar(2 + t * 7);
    sp.material.opacity = 0.42 * (1 - t) * light;
  }
  if (ctx.bell) {
    if (S?.phase === "warn") ctx.bellSwing = 1;
    ctx.bellSwing = Math.max(0, (ctx.bellSwing || 0) - dt * 0.5);
    ctx.bell.rotation.z = Math.sin(time * 9) * 0.25 * ctx.bellSwing * motion;
  }
  // The screen glows; the hot tub bubbles.
  if (ctx.bubbles) {
    const { mesh, t } = ctx.bubbles,
      m = new THREE.Matrix4();
    for (let i = 0; i < 40; i++) {
      const a = i * 2.4,
        r = ((i * 0.37) % 1) * (t.r - 0.25),
        k = (time * 0.9 + i * 0.13) % 1;
      m.makeTranslation(
        t.x + Math.cos(a + time * 0.3) * r,
        0.5 + k * 0.08 * motion,
        t.z + Math.sin(a + time * 0.3) * r,
      );
      mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  // Loose things slide (and the balls roll) downhill, on screen only: the slope's pull for the deck's loose props (scene/loose.mjs,
  // which also lets the coach and the guests knock them about).
  const sin = Math.sin(angle);
  if (w.loose) w.loose.tilt.z = 9.8 * sin;
  if (ctx.afloat) {
    const a = ctx.afloat;
    a.vz += (sin * 2.2 - a.vz * 0.6) * dt;
    a.z = clamp(a.z + a.vz * dt, -P.halfZ + 0.5, P.halfZ - 0.5);
    a.g.position.set(
      7.0 + Math.sin(time * 0.3) * 1.2,
      CRUISE_WATER + 0.12 + slosh * (a.z / P.halfZ) + Math.sin(time * 2) * 0.03,
      a.z,
    );
  }
  syncCast(w, sim, time, dt, ctx);
}

// A guest who slid into the pool (ship.mjs `fell-in`): treading water by the end wall, soaked, both arms waving for the coach,
// splashing. True when it has posed them.
export function cruisePose(w, sim, p, g, time, dt) {
  if (p.status !== "fell-in") return false;
  const u = g.userData,
    motion = w.reducedMotion?.matches ? 0 : 1;
  u.root.position.set(0, 0, 0);
  u.root.rotation.set(0, 0, 0);
  u.root.scale.setScalar(u.baseScale || 1);
  u.puppet.arms = u.puppet.legs = false;
  u.f.visible = false;
  u.shadow.visible = false;
  const lanes = p.x < P.halfX;
  g.position.set(p.x, (lanes ? -1.15 : -0.95) + Math.sin(time * 5 + (u.phase || 0)) * 0.06 * motion, p.z);
  g.rotation.set(0, p.z < 0 ? Math.PI : 0, 0);
  u.hit.position.y = 1.3;
  if (motion && Math.random() < dt * 6) w.splash(p.x, CRUISE_WATER + 0.05, p.z, 2, true, 0xe8ffff);
  try {
    u.rig?.update(dt, { speed: 0, panic: true, puppet: u.puppet, classic: u });
  } catch (error) {
    console.error(error);
  }
  return true;
}
