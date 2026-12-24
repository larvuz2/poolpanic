// endcard.cjs OUTDIR SECONDS: the logo end card as transparent PNG frames (60 fps): the logo drops in with a splash. Composed over the closing shot by build.sh.
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "../../../..");
const [out, secs] = [process.argv[2], Number(process.argv[3] || 4.2)];
(async () => {
  const PORT = 8700 + Math.floor(Math.random() * 90);
  const server = spawn("python3", ["-m", "http.server", String(PORT), "--directory", ROOT, "--bind", "127.0.0.1"], { stdio: "ignore" });
  await new Promise((r) => setTimeout(r, 800));
  const b = await chromium.launch({ headless: true });
  try {
    const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
    await p.goto(`http://127.0.0.1:${PORT}/marketing/steam/tools/trailer/endcard.html`);
    await p.waitForFunction(() => window.ready);
    fs.mkdirSync(out, { recursive: true });
    const n = Math.round(secs * 60);
    for (let i = 0; i < n; i++) {
      await p.evaluate((ms) => window.seek(ms), (i / 60) * 1000);
      await p.screenshot({ path: path.join(out, String(i).padStart(4, "0") + ".png"), omitBackground: true });
    }
    console.log(n, "frames");
  } finally { await b.close(); server.kill(); }
})();
