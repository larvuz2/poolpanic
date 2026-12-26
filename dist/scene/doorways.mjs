// Behind the changing rooms' doors (26 December 2026): the leaves swing open for every guest, all shift long, and there was flat
// black behind them. On each doorway's black panel goes one flat piece whose shader looks into a room behind it: every pixel
// follows the eye's line into a box (the far wall, the side walls, the floor, the ceiling, a bench standing in it), so the room
// has its own depth from the player's camera and at eye height alike. One picture for every venue (tools/art/things/
// changing_room.py), its tiles tinted by the venue; one draw a pool; lit by a lamp of its own, dimming with the venue's lights.
// When the doors are shut the leaves cover it.
import { THREE } from "./kit.mjs";

export const ROOM_PICTURE = "things/changing-room.webp";
// venue: where the black panel stands (z), its tiles' colour, the colour of the floor and the wall's foot
export const ROOMS = {
  club: { z: -16.622, wall: [0.86, 0.97, 0.93], floor: [0.4, 0.62, 0.62] },
  resort: { z: -16.1, wall: [1.0, 0.97, 0.9], floor: [0.42, 0.62, 0.88] },
  lagoon: { z: -16.1, wall: [0.92, 0.7, 0.44], floor: [0.68, 0.46, 0.28] },
  aquatic: { z: -16.072, wall: [0.9, 0.96, 1.0], floor: [0.34, 0.52, 0.84] },
  arena: { z: -16.1, wall: [1.0, 0.9, 0.72], floor: [0.66, 0.24, 0.3] },
  disco: { z: -16.07, wall: [0.62, 0.46, 0.84], floor: [0.34, 0.22, 0.5] },
};

let picture = null,
  loading = null;
export function loadDoorways(base = new URL("../assets/", import.meta.url).href) {
  loading ||= new THREE.TextureLoader()
    .loadAsync(base + ROOM_PICTURE)
    .then((t) => {
      t.colorSpace = THREE.NoColorSpace; // (the shader writes what is drawn)
      return (picture = t);
    })
    .catch((error) => {
      console.warn("The changing rooms' picture did not load; the doorways stay dark.", error);
      loading = null;
      return null;
    });
  return loading;
}
// (a check's stand-in)
export const useDoorways = (texture) => (picture = texture);

const VERTEX = `
  attribute vec3 room;
  varying vec3 vAt;
  varying vec3 vRoom;
  void main() {
    vRoom = room;
    vec4 at = modelMatrix * vec4(position, 1.0);
    vAt = at.xyz;
    gl_Position = projectionMatrix * viewMatrix * at;
  }`;
const FRAGMENT = `
  uniform sampler2D uMap;
  uniform vec3 uWall;
  uniform vec3 uFloor;
  uniform float uLight;
  varying vec3 vAt;
  varying vec3 vRoom; // the room's left and right walls (x) and its doorway's height
  const float DEEP = 1.9;
  const float HIGH = 2.75;
  const float BENCH = 1.3;
  vec4 read(vec2 uv, float lod) { return textureLod(uMap, uv, lod); }
  void main() {
    vec3 dir = normalize(vAt - cameraPosition);
    dir.z = min(dir.z, -0.02);
    // (texels a pixel: the picture is about 220 a metre)
    float lod = log2(max(1.0, length(fwidth(vAt)) * 190.0));
    float x0 = vRoom.x, x1 = vRoom.y;
    float tz = -DEEP / dir.z;
    float tx = dir.x > 0.0 ? (x1 - vAt.x) / max(dir.x, 1e-4) : (x0 - vAt.x) / min(dir.x, -1e-4);
    float ty = dir.y > 0.0 ? (HIGH - vAt.y) / max(dir.y, 1e-4) : -vAt.y / min(dir.y, -1e-4);
    float t = min(tz, min(tx, ty));
    vec3 hit = vAt + dir * t;
    float across = clamp((hit.x - x0) / (x1 - x0), 0.0, 1.0);
    float depth = clamp((vAt.z - hit.z) / DEEP, 0.0, 1.0);
    float up = clamp(hit.y / HIGH, 0.0, 1.0);
    vec4 c;
    vec3 tint = uWall;
    if (t == ty && dir.y < 0.0) {
      c = read(vec2(0.75 + across * 0.25, 0.25 + depth * 0.75), lod);
      tint = uFloor;
    } else if (t == ty) {
      c = vec4(uWall * 0.55, 1.0);
    } else {
      float u = t == tz ? across * 0.375 : 0.375 + depth * 0.375;
      c = read(vec2(u, 0.25 + up * 0.75), lod);
      if (up < 0.32) tint = uFloor;
    }
    vec3 col = c.a < 0.75 ? c.rgb * tint : c.rgb;
    // the bench, standing in the room
    float tb = -BENCH / dir.z;
    if (tb < t) {
      vec3 b = vAt + dir * tb;
      vec2 uv = vec2((b.x - (x0 + x1) * 0.5) / 1.41 + 0.5, b.y / 0.47);
      if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
        vec4 bench = read(vec2(uv.x * 0.375, uv.y * 0.25), lod);
        if (bench.a > 0.5) {
          col = bench.rgb;
          hit = b;
          depth = BENCH / DEEP;
          up = 0.4;
        }
      }
    }
    // the corners' shade, the room falling away from the door's daylight, a warm lamp in it
    float edge = min(min(hit.x - x0, x1 - hit.x), min(hit.y + 0.12, HIGH - hit.y));
    if (t == tz) edge = max(edge, 0.0);
    else edge = max(min(edge, (hit.z - (vAt.z - DEEP)) + 0.1), 0.0);
    float shade = mix(0.62, 1.0, smoothstep(0.0, 0.45, edge)) * mix(1.0, 0.72, depth);
    vec3 lamp = vec3((x0 + x1) * 0.5, 2.35, vAt.z - 1.0);
    float glow = 1.0 / (1.0 + 1.6 * dot(hit - lamp, hit - lamp));
    col *= shade * (vec3(0.72, 0.74, 0.8) + vec3(0.75, 0.56, 0.3) * glow);
    gl_FragColor = vec4(col * mix(0.14, 1.0, uLight), 1.0);
  }`;

// The doorways of the pool being built (after its builder: the leaves are in `w.lockerDoors`, shut). Leaves that meet in one
// doorway look into one room.
export function buildDoorways(w, venue) {
  const spec = ROOMS[venue.id];
  // (only in the dressed venue, whose walls these are: the classic stand-ins have their own doorways)
  if (!spec || !w.lockerDoors.length || !w.clearBaked) return null;
  if (!picture) {
    // (the first pool is built behind the menu, before the picture is in)
    if (typeof Image === "function" && !globalThis.__poolTuning?.has?.("nomodels")) {
      const pool = w.textures; // (a new list for each pool built)
      loadDoorways().then((t) => t && w.textures === pool && buildDoorways(w, venue));
    }
    return null;
  }
  const openings = [];
  const box = new THREE.Box3();
  for (const { hinge } of w.lockerDoors) {
    const open = hinge.rotation.y;
    hinge.rotation.y = 0; // (its place when shut)
    hinge.updateWorldMatrix(true, true);
    box.setFromObject(hinge);
    hinge.rotation.y = open;
    if (box.isEmpty()) continue;
    openings.push({ x0: box.min.x + 0.02, x1: box.max.x - 0.02, y: box.max.y - 0.02 });
  }
  openings.sort((a, b) => a.x0 - b.x0);
  for (let i = openings.length - 1; i > 0; i--) {
    const a = openings[i - 1],
      b = openings[i];
    if (b.x0 - a.x1 < 0.15) {
      a.x1 = b.x1;
      a.y = Math.min(a.y, b.y);
      openings.splice(i, 1);
    }
  }
  const position = [],
    room = [],
    index = [];
  for (const [i, o] of openings.entries()) {
    const wider = o.x1 - o.x0 < 1.8 ? 0.45 : 0.25; // (the room is wider than its door)
    position.push(o.x0, 0.01, spec.z, o.x1, 0.01, spec.z, o.x0, o.y, spec.z, o.x1, o.y, spec.z);
    for (let k = 0; k < 4; k++) room.push(o.x0 - wider, o.x1 + wider, o.y);
    index.push(...[0, 1, 2, 2, 1, 3].map((k) => i * 4 + k));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("room", new THREE.Float32BufferAttribute(room, 3));
  g.setIndex(index);
  const light = { value: 1 };
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: picture },
      uWall: { value: new THREE.Vector3(...spec.wall) },
      uFloor: { value: new THREE.Vector3(...spec.floor) },
      uLight: light,
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  });
  const mesh = new THREE.Mesh(g, material);
  mesh.name = "doorways";
  w.scene.add(mesh);
  (w.liveProps ||= []).push(mesh);
  w.textures?.push(picture); // (freed with the venue, sent again with the next)
  w.dimmers?.push((k, dark) => (light.value = dark ? 0 : Math.max(0, Math.min(1, k))));
  return mesh;
}
