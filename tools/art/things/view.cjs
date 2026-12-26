// Looks at GLBs as the game would light them: each from three quarters, the front and above, side by side, one row a file.
//   NODE_PATH=$(npm root -g) node tools/art/things/view.cjs out.png a.glb b.glb …     (--yaw 35 --pitch 25 for the first view)
const http = require("http"),
  fs = require("fs"),
  path = require("path");
const { chromium } = require("playwright");
const [out, ...rest] = process.argv.slice(2);
const under = rest.includes("--under"),
  files = rest.filter((f) => f !== "--under");
const DIST = path.resolve(__dirname, "../../../dist");
const server = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split("?")[0]);
  let f = path.join(DIST, u);
  if (u.startsWith("/f/")) f = files[+u.slice(3)].split("#")[0];
  if (u === "/") {
    r.setHeader("Content-Type", "text/html");
    return r.end("<body style=margin:0><canvas id=c></canvas>");
  }
  if (!fs.existsSync(f)) return ((r.statusCode = 404), r.end());
  if (/\.m?js$/.test(f)) r.setHeader("Content-Type", "text/javascript");
  r.end(fs.readFileSync(f));
});
server.listen(0, async () => {
  const b = await chromium.launch({
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--ignore-gpu-blocklist",
    ],
  });
  const p = await b.newPage({ viewport: { width: 1200, height: 360 * files.length } });
  p.on("console", (m) => m.type() === "error" && console.log(m.text()));
  p.on("pageerror", (e) => console.log(e.message));
  await p.goto(`http://127.0.0.1:${server.address().port}/`);
  await p.evaluate(
    async ([n, under, parts]) => {
      const THREE = await import("/assets/three.module.js");
      const { GLTFLoader } = await import("/assets/GLTFLoader.js");
      const c = document.getElementById("c");
      const r = new THREE.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true });
      r.setSize(1200, 360 * n, false);
      c.style.width = "1200px";
      r.setScissorTest(true);
      r.toneMapping = THREE.ACESFilmicToneMapping;
      r.toneMappingExposure = 1.05;
      for (let i = 0; i < n; i++) {
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0xcfd8da);
        scene.add(new THREE.HemisphereLight(0xdcefff, 0x9a7a5c, 1.6));
        const sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
        sun.position.set(3, 5, 4);
        scene.add(sun);
        const g = (await new GLTFLoader().loadAsync("/f/" + i)).scene;
        // (NAME after # keeps that one mesh of an atlas)
        if (parts[i]) for (const m of [...g.children]) if (m.name !== parts[i]) g.remove(m);
        scene.add(g);
        const box = new THREE.Box3().setFromObject(g),
          mid = box.getCenter(new THREE.Vector3()),
          size = box.getSize(new THREE.Vector3()).length();
        (under
          ? [
              [30, -45],
              [0, 89],
              [200, -70],
            ]
          : [
              [35, 25],
              [0, 5],
              [-60, 60],
            ]
        ).forEach(([yaw, pitch], k) => {
          const cam = new THREE.PerspectiveCamera(28, 400 / 360, 0.01, 200);
          const d = size * 1.85,
            y = (yaw * Math.PI) / 180,
            t = (pitch * Math.PI) / 180;
          cam.position.set(
            mid.x + d * Math.sin(y) * Math.cos(t),
            mid.y + d * Math.sin(t),
            mid.z + d * Math.cos(y) * Math.cos(t),
          );
          cam.lookAt(mid);
          const row = (n - 1 - i) * 360;
          r.setViewport(k * 400, row, 400, 360);
          r.setScissor(k * 400, row, 400, 360);
          r.render(scene, cam);
        });
      }
    },
    [files.length, under, files.map((f) => f.split("#")[1] || "")],
  );
  await p.screenshot({ path: out });
  await b.close();
  server.close();
});
