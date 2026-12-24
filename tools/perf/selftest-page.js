// The self-test's page (tools/perf/selftest.mjs): a triangle drawn every frame, and at set frames something the rig must find and name:
// a new shader, a 1024 x 1024 picture, a 30 ms block, a forced layout, a new blend state, a big buffer, a storage write, a root style write.
// Each is its own function so the report can name it.
const gl = document.getElementById("c").getContext("webgl2", { antialias: false });
const VS = "#version 300 es\nin vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }";
const FS = (c) => `#version 300 es\n#define SHADER_NAME ${c}\nprecision mediump float; out vec4 o; void main(){ o = vec4(${c === "Base" ? "1.,0.,0." : "0.,1.,0."},1.); }`;
function program(name, tint) {
  const mk = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, mk(gl.VERTEX_SHADER, VS));
  gl.attachShader(p, mk(gl.FRAGMENT_SHADER, FS(name).replace("0.,1.,0.", tint || "0.,1.,0.")));
  gl.linkProgram(p);
  gl.getProgramParameter(p, gl.LINK_STATUS);
  return p;
}
const base = program("Base");
const vao = gl.createVertexArray();
gl.bindVertexArray(vao);
const buf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buf);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, 0, 0.5]), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0);
gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
function draw(prog) {
  gl.useProgram(prog);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function plantShader() {
  draw(program("Planted", "0.,0.,1."));
}
function plantPicture() {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1024, 1024, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(1024 * 1024 * 4));
  gl.generateMipmap(gl.TEXTURE_2D);
}
function plantBusy() {
  const t = performance.now();
  while (performance.now() - t < 30);
}
function plantLayout() {
  const box = document.getElementById("box");
  box.style.width = 50 + (frame % 7) + "px";
  return box.offsetWidth; // a forced layout: a write, then a read
}
function plantCombo() {
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  draw(base);
  gl.disable(gl.BLEND);
}
function plantBuffer() {
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(64 * 1024), gl.DYNAMIC_DRAW);
}
function plantStorage() {
  localStorage.setItem("perf-selftest", "x".repeat(5000));
}
function plantRoot() {
  document.documentElement.style.setProperty("--cue", String(frame));
}
const PLANTS = { 30: plantShader, 50: plantPicture, 70: plantBusy, 90: plantLayout, 110: plantCombo, 130: plantBuffer, 150: plantStorage, 170: plantRoot };
let frame = 0;
function loop() {
  frame++;
  draw(base);
  PLANTS[frame]?.();
  requestAnimationFrame(loop);
}
window.__plants = Object.fromEntries(Object.entries(PLANTS).map(([f, fn]) => [fn.name, +f]));
requestAnimationFrame(loop);
