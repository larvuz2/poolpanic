// Six frames of an effect in the real game, side by side (3 x 2): passed to tools/art/shoot.cjs as --js, with `window.__fx` set first by
// tools/art/fx/strip.sh: { at: [x, z], cam: [from, to, fov], times: [...], start: "code", each: "code" }. P, w, s are the game's.
const F = window.__fx || FX;
window.__dump = () => {
  const out = document.createElement("canvas");
  const one = F.times.length === 1 && !F.crop, // (one moment: the whole picture)
    W = one ? w.renderer.domElement.width : 640,
    H = one ? w.renderer.domElement.height : 360;
  out.width = one || F.times.length === 1 ? W : W * 3;
  out.height = one || F.times.length === 1 ? H : H * 2;
  const g = out.getContext("2d");
  const cam = w.camera,
    keep = { p: cam.position.clone(), q: cam.quaternion.clone(), fov: cam.fov };
  const run = (code) => code && new Function("P", "w", "s", code)(P, w, s);
  run(F.start);
  let t = 0;
  F.times.forEach((until, i) => {
    while (t < until - 1e-6) {
      const dt = Math.min(1 / 30, until - t);
      t += dt;
      run(F.each);
      w.sync(s, s.time + t, dt);
    }
    const at = typeof F.cam === "string" ? run(F.cam) : F.cam; // (a camera, or code that returns one)
    if (at) {
      cam.position.set(...at[0]);
      cam.fov = at[2];
      cam.updateProjectionMatrix();
      cam.lookAt(...at[1]);
      cam.updateMatrixWorld(true);
    }
    w.render();
    w.render();
    // (F.crop: code that returns a world place; the pixels round it as the player sees them, not enlarged)
    const spot = F.crop && new w.camera.position.constructor(...run(F.crop)).project(cam);
    if (spot) {
      const d = w.renderer.domElement,
        x = Math.max(0, Math.min(d.width - W, ((spot.x + 1) / 2) * d.width - W / 2)),
        y = Math.max(0, Math.min(d.height - H, ((1 - spot.y) / 2) * d.height - H / 2));
      g.drawImage(d, x, y, W, H, (i % 3) * W, Math.floor(i / 3) * H, W, H);
    } else g.drawImage(w.renderer.domElement, (i % 3) * W, Math.floor(i / 3) * H, W, H);
    g.fillStyle = "#fff";
    g.font = "18px sans-serif";
    g.fillText(until.toFixed(2) + " s", (i % 3) * W + 8, Math.floor(i / 3) * H + 20);
  });
  cam.position.copy(keep.p);
  cam.quaternion.copy(keep.q);
  cam.fov = keep.fov;
  cam.updateProjectionMatrix();
  return out.toDataURL("image/png");
};
