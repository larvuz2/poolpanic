// The one gull of every sky (art pass, 26 December 2026): a few triangles, its wings bent at the elbow so that from below it reads
// as a shallow M, the tips dark. All of a sky's gulls are one instanced draw; the beat is in the vertex shader (`aBeat`, one
// number a bird). Local +z is where it flies.
import { THREE } from "./kit.mjs";

const ELBOW = 0.74;

export function gullGeometry() {
  const pos = [],
    col = [];
  const white = [1, 1, 1],
    wing = [0.86, 0.89, 0.94],
    tip = [0.22, 0.24, 0.3],
    bill = [1, 0.62, 0.12];
  const tri = (a, ca, b, cb, c, cc) => {
    pos.push(...a, ...b, ...c);
    col.push(...ca, ...cb, ...cc);
  };
  // the body: a slim spindle, a tail fan, a bill
  const nose = [0, 0.02, 0.5],
    stern = [0, 0.02, -0.46],
    ring = [
      [0.12, 0, 0.04],
      [0, 0.11, 0.06],
      [-0.12, 0, 0.04],
      [0, -0.1, 0.04],
    ];
  for (let i = 0; i < 4; i++) {
    const a = ring[i],
      b = ring[(i + 1) % 4];
    tri(nose, white, a, white, b, white);
    tri(stern, white, b, white, a, white);
  }
  tri([0, 0.02, -0.34], white, [-0.17, 0.02, -0.68], wing, [0.17, 0.02, -0.68], wing);
  tri([0, 0.0, 0.66], bill, [0.04, 0.02, 0.47], bill, [-0.04, 0.02, 0.47], bill);
  // the wings: root to elbow rising and a little forward, elbow to tip drooping and swept back
  for (const s of [1, -1]) {
    const rf = [s * 0.06, 0.03, 0.26],
      rb = [s * 0.06, 0.03, -0.3],
      ef = [s * ELBOW, 0.36, 0.34],
      eb = [s * ELBOW, 0.34, -0.2],
      mf = [s * 1.28, 0.3, 0.08],
      mb = [s * 1.2, 0.29, -0.3],
      end = [s * 1.78, 0.1, -0.42];
    tri(rf, white, ef, white, eb, wing);
    tri(rf, white, eb, wing, rb, wing);
    tri(ef, white, mf, wing, mb, wing);
    tri(ef, white, mb, wing, eb, wing);
    tri(mf, tip, end, tip, mb, tip);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
}

export function gulls(count) {
  const geometry = gullGeometry();
  const beat = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  beat.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("aBeat", beat);
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aBeat;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        {
          // the arm swings from the shoulder, the hand lags and bends the other way
          float out_ = abs(position.x);
          transformed.y += sin(aBeat) * min(out_, ${ELBOW}) * 0.8 + sin(aBeat - 0.9) * max(out_ - ${ELBOW}, 0.0) * 0.65;
          transformed.x *= 1.0 - 0.12 * abs(sin(aBeat)) * step(0.1, out_);
        }`,
      );
  };
  material.customProgramCacheKey = () => "gull";
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.name = "gulls";
  mesh.frustumCulled = false;
  return mesh;
}
