// node film.cjs <idle|intro> <seconds> <outdir> <repo root>: one PNG (transparent) per frame at 60 fps
const { chromium } = require("playwright");
const { spawn } = require("child_process");
(async () => {
  const [, , mode, secs, out, root] = process.argv;
  const srv = spawn("python3", ["-m", "http.server", "8793", "-d", root], { stdio: "ignore" });
  await new Promise((r) => setTimeout(r, 1200));
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1920, height: 900 } });
    p.on("pageerror", (e) => console.log("err", e.message));
    await p.goto(`http://localhost:8793/marketing/steam/tools/logo/film.html?mode=${mode}`);
    await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
    const { w, h } = await p.evaluate(() => window.ready);
    await p.setViewportSize({ width: w, height: h });
    await p.evaluate(() => document.fonts.ready);
    const n = Math.round(+secs * 60);
    for (let i = 0; i < n; i++) {
      await p.evaluate((t) => window.seek(t), i / 60);
      await p.screenshot({
        path: `${out}/${String(i + 1).padStart(4, "0")}.png`,
        omitBackground: true,
        clip: { x: 0, y: 0, width: w, height: h },
      });
    }
  } finally {
    await b.close();
    srv.kill();
  }
})();
