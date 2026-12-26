// Pictures of the water bench:  NODE_PATH=$(npm root -g) node tools/art/water-bench/shot.cjs out-prefix "view=top" "view=eye&dirty=1"
const http = require("http"),
  fs = require("fs"),
  path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "../../..");
const TYPES = {
  ".html": "text/html",
  ".mjs": "text/javascript",
  ".js": "text/javascript",
  ".webp": "image/webp",
};
const server = http.createServer((q, r) => {
  const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html"));
  if (!p.startsWith(ROOT) || !fs.existsSync(p)) return r.writeHead(404).end();
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" });
  fs.createReadStream(p).pipe(r);
});
(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const [out, ...queries] = process.argv.slice(2);
  const b = await chromium.launch({
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--ignore-gpu-blocklist",
    ],
  });
  const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (e) => console.log("PAGE ERROR", e.message));
  page.on("console", (m) => {
    if (m.type() === "error" || /THREE\./.test(m.text())) console.log("CONSOLE", m.text().slice(0, 2000));
  });
  for (const [i, q] of queries.entries()) {
    await page.goto(`http://127.0.0.1:${server.address().port}/tools/art/water-bench/?${q}`);
    await page.waitForFunction(() => window.__done, null, { timeout: 120000 });
    const file = `${out}-${i}.png`;
    await page.screenshot({ path: file });
    console.log(file, q);
  }
  await b.close();
  server.close();
})();
