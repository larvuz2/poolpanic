// music.cjs SONG SECONDS OUT.wav [PANIC_FROM]: renders one of the game's own songs (dist/music.mjs SONGS) offline, the way the game plays it
// (DiscoMusic.play for every voice, barFilter every bar), in Chromium's OfflineAudioContext, 48 kHz stereo. `panic` adds the alarm voice from PANIC_FROM seconds.
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const [song, secs, out, panicFrom] = process.argv.slice(2);
const ROOT = path.resolve(__dirname, "../../../..");
const PORT = 8900 + Math.floor(Math.random() * 90);
(async () => {
  const server = spawn("python3", ["-m", "http.server", String(PORT), "--directory", path.join(ROOT, "dist"), "--bind", "127.0.0.1"], { stdio: "ignore" });
  await new Promise((r) => setTimeout(r, 800));
  const b = await chromium.launch({ headless: true });
  try {
    const p = await b.newPage();
    await p.goto(`http://127.0.0.1:${PORT}/version.mjs`).catch(() => {});
    const b64 = await p.evaluate(
      async ([song, secs, panicFrom, port]) => {
        const M = await import(`http://127.0.0.1:${port}/music.mjs`);
        const SR = 48000;
        const ctx = new OfflineAudioContext(2, Math.ceil(SR * secs), SR);
        const master = ctx.createGain();
        master.connect(ctx.destination);
        const hiss = ctx.createBuffer(1, SR * 2, SR);
        const d = hiss.getChannelData(0);
        let s = 12345;
        for (let i = 0; i < d.length; i++) {
          s = (s * 1664525 + 1013904223) >>> 0;
          d[i] = s / 2147483648 - 1;
        }
        const audio = { ctx, master, musicBus: null, panic: false, hissBuffer: () => hiss };
        const mu = new M.DiscoMusic(audio);
        mu.setup();
        const sg = M.SONGS[song];
        mu.song = sg;
        mu.drums.gain.value = 0.9 * sg.level;
        mu.synth.gain.value = 0.85 * sg.level;
        Math.random = (() => { let x = 7; return () => ((x = (x * 16807) % 2147483647) / 2147483647); })();
        const n = Math.floor(secs / sg.step);
        for (let step = 0; step < n; step++) {
          const t = step * sg.step;
          if (step % M.STEPS_PER_BAR === 0) mu.barFilter(step / M.STEPS_PER_BAR, t, sg, null);
          const panic = panicFrom !== undefined && t >= Number(panicFrom);
          for (const note of sg.score(step, panic, null)) mu.play(note, t + (note.delay || 0));
        }
        const buf = await ctx.startRendering();
        const L = buf.getChannelData(0), R = buf.getChannelData(1);
        const o = new Float32Array(L.length * 2);
        for (let i = 0; i < L.length; i++) { o[2 * i] = L[i]; o[2 * i + 1] = R[i]; }
        let bin = "";
        const u8 = new Uint8Array(o.buffer);
        for (let i = 0; i < u8.length; i += 32768) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 32768));
        return btoa(bin);
      },
      [song, Number(secs), panicFrom, PORT],
    );
    fs.writeFileSync(out + ".f32", Buffer.from(b64, "base64"));
    require("child_process").execSync(`ffmpeg -v error -y -f f32le -ar 48000 -ac 2 -i ${out}.f32 ${out} && rm ${out}.f32`);
    console.log(out);
  } finally {
    await b.close();
    server.kill();
  }
})();
