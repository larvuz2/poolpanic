// cards.cjs OUTDIR: the pool-rule sign cards of the trailer as PNG frames (60 fps), one folder a card (edit.json lists them).
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "../../../..");
const edit = JSON.parse(fs.readFileSync(path.join(__dirname, "../../trailer/edit.json"), "utf8"));
const out = process.argv[2];
const only = process.argv[3];
(async () => {
  const PORT = 8800 + Math.floor(Math.random() * 90);
  const server = spawn("python3", ["-m", "http.server", String(PORT), "--directory", ROOT, "--bind", "127.0.0.1"], { stdio: "ignore" });
  await new Promise((r) => setTimeout(r, 800));
  const b = await chromium.launch({ headless: true });
  try {
    const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
    for (const c of edit.cards) {
      if (only && c.id !== only) continue;
      const dur = c.beats * 60 / edit.bpm;
      const qs = new URLSearchParams({ text: c.text, dur, ...(c.num ? { num: c.num } : {}), ...(c.small ? { small: c.small } : {}), ...(c.style ? { style: c.style } : {}) });
      await p.goto(`http://127.0.0.1:${PORT}/marketing/steam/tools/trailer/cards.html?${qs}`);
      await p.waitForFunction(() => window.ready);
      const n = Math.round(dur * 60);
      fs.mkdirSync(path.join(out, c.id), { recursive: true });
      for (let i = 0; i < n; i++) {
        await p.evaluate((ms) => window.seek(ms), (i / 60) * 1000);
        await p.screenshot({ path: path.join(out, c.id, String(i).padStart(4, "0") + ".png") });
      }
      console.log(c.id, n, "frames");
    }
  } finally {
    await b.close();
    server.kill();
  }
})();
