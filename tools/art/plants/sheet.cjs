// A contact sheet of the plant library: every species of dist/scene/plants.mjs in a tile of its own under the Splash Park's day
// light, with its triangles.
//
//   NODE_PATH=$(npm root -g) node tools/art/plants/sheet.cjs out.png [--pitch 32] [--only oak,hedge] [--tile 360] [--cols 6]
//       [--detail 1] [--dist 1] (--dist: the camera's distance as a multiple of the tile's fit)
const http = require("http"),
  fs = require("fs"),
  path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "../../..");
const A = process.argv.slice(2),
  opt = (n, d) => (A.includes("--" + n) ? A[A.indexOf("--" + n) + 1] : d);
const PAGE = `<!doctype html><meta charset="utf-8"><body style="margin:0"><script type="module">
import { THREE } from "/dist/scene/kit.mjs";
import { SPECIES, plants, loadPlants, makePlant } from "/dist/scene/plants.mjs";
import { windUniforms } from "/dist/scene/geom.mjs";
const Q = new URLSearchParams(location.search);
const only = Q.get("only"), pitch = +Q.get("pitch") * Math.PI / 180, tile = +Q.get("tile"), cols = +Q.get("cols"), far = +Q.get("dist");
await loadPlants("/dist/assets/plants/");
const names = only ? only.split(",") : Object.keys(SPECIES);
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(tile, tile); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.98; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
const out = document.createElement("canvas"); out.width = cols * tile; out.height = Math.ceil(names.length / cols) * tile;
const g = out.getContext("2d");
const settings = { hedge: { length: 2.6, roses: 0.12 }, bougainvillea: { width: 2.4, drop: 1.8 }, vine: { width: 1.4, drop: 2 }, ivy: {}, windowBox: { width: 1 }, monstera: { potted: true } };
for (const [i, name] of names.entries()) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color("#d9c7a4");
  const w = { scene, wind: windUniforms(), textures: [], look: { sun: [0xfff0d6, 3.25, [-21, 27, 13]] } };
  const hung = name === "bougainvillea" || name === "vine";
  plants.place(w, name, [{ x: 0, y: hung ? 2.2 : 0, z: 0, ...(settings[name] || {}) }]);
  const group = plants.build(w);
  const box = new THREE.Box3().setFromObject(group), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  scene.add(new THREE.HemisphereLight(0xd2ecff, 0xb8936a, 0.72 * 2.2));
  const sun = new THREE.DirectionalLight(0xfff0d6, 3.25); sun.position.set(-8, 11, 6).add(c); sun.target.position.copy(c); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); const h = Math.max(s.x, s.y, s.z) * 0.8; Object.assign(sun.shadow.camera, { left: -h, right: h, top: h, bottom: -h, far: 60 }); sun.shadow.normalBias = 0.03;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0xd8c29a, roughness: 0.9 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  if (hung) { const wall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.6, 0.1), new THREE.MeshStandardMaterial({ color: 0xf6ecda })); wall.position.set(0, 1.3, -0.05); scene.add(wall); }
  const cam = new THREE.PerspectiveCamera(22, 1, 0.1, 200);
  const d = (Math.max(s.x, s.y * Math.cos(pitch) + s.z * Math.sin(pitch)) * 0.56) / Math.tan(cam.fov * Math.PI / 360) * far + 0.3;
  cam.position.set(c.x - (hung ? 0 : d * Math.cos(pitch) * 0.3), c.y + d * Math.sin(pitch), c.z + d * Math.cos(pitch) * (hung ? 1 : 0.95)); cam.lookAt(c);
  r.render(scene, cam);
  const x = (i % cols) * tile, y = Math.floor(i / cols) * tile;
  g.drawImage(r.domElement, x, y);
  const mesh = makePlant(name, 0, settings[name] || {});
  g.fillStyle = "#111"; g.font = "bold 15px sans-serif"; g.fillText(name + "  " + mesh.triangles + " tris  " + s.y.toFixed(1) + " m", x + 8, y + 18);
}
window.done = out.toDataURL();
</script>`;
const server = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split("?")[0]);
  if (u === "/") return (s.writeHead(200, { "content-type": "text/html" }), s.end(PAGE));
  const f = path.join(ROOT, path.normalize(u));
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) return (s.writeHead(404), s.end());
  s.writeHead(200, {
    "content-type": /\.m?js$/.test(f)
      ? "text/javascript"
      : f.endsWith(".webp")
        ? "image/webp"
        : "application/octet-stream",
  });
  fs.createReadStream(f).pipe(s);
});
server.listen(0, async () => {
  const b = await chromium.launch({
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const p = await b.newPage();
  p.on(
    "console",
    (m) =>
      (m.type() === "error" || m.type() === "warning") &&
      console.log("CONSOLE " + m.type(), m.text().slice(0, 600)),
  );
  p.on("pageerror", (e) => console.log("PAGE", e.message));
  const q = new URLSearchParams({
    pitch: opt("pitch", "32"),
    tile: opt("tile", "360"),
    cols: opt("cols", "6"),
    dist: opt("dist", "1"),
  });
  if (opt("only")) q.set("only", opt("only"));
  await p.goto(`http://localhost:${server.address().port}/?${q}`);
  await p.waitForFunction("window.done", null, { timeout: 600000 });
  fs.writeFileSync(A[0], Buffer.from((await p.evaluate("window.done")).split(",")[1], "base64"));
  await b.close();
  server.close();
});
