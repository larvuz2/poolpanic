// Injected into the page before its own scripts (memory.cjs): what the page has asked the graphics card to hold and has not given back, by kind and
// in bytes, and where each thing was made. three.js counts its pictures and shapes; this counts what the card is really given, the shadow maps'
// depth, the frame's own buffers and everything three.js forgets. The draw calls are left out (no graphics card here, and none is needed to count).
(() => {
  const GL = WebGL2RenderingContext.prototype,
    KINDS = [
      ["texture", "createTexture", "deleteTexture"],
      ["buffer", "createBuffer", "deleteBuffer"],
      ["renderbuffer", "createRenderbuffer", "deleteRenderbuffer"],
      ["framebuffer", "createFramebuffer", "deleteFramebuffer"],
      ["vao", "createVertexArray", "deleteVertexArray"],
      ["program", "createProgram", "deleteProgram"],
    ],
    ELEMENTS = 0x8893,
    CUBE = 0x8513,
    isFace = (target) => target >= 0x8515 && target <= 0x851a,
    // bytes a pixel, by internal format; four where it is not listed
    BYTES = {
      0x8229: 1, // R8
      0x822b: 2, // RG8
      0x8051: 3, // RGB8
      0x8c41: 3, // SRGB8
      0x1907: 3, // RGB
      0x81a5: 2, // DEPTH_COMPONENT16
      0x822d: 2, // R16F
      0x881a: 8, // RGBA16F
      0x8230: 8, // RG32F
      0x8814: 16, // RGBA32F
    },
    live = {};
  for (const [kind] of KINDS) live[kind] = new Map();
  const size = (w, h, format) => w * h * (BYTES[format] || 4);
  const wrap = (name, before) => {
    const was = GL[name];
    if (was)
      GL[name] = function (...args) {
        before.call(this, args);
        return was.apply(this, args);
      };
  };
  Error.stackTraceLimit = 30;
  const maker = () =>
    new Error().stack
      .split("\n")
      .slice(3)
      .map((l) =>
        l
          .trim()
          .replace(/^at /, "")
          .replace(/https?:\/\/[^/]+\//g, "")
          .replace(/\?[^:)]*/g, ""),
      )
      .filter((l) => !/three\.module/.test(l))
      .slice(0, 4)
      .join(" < ");
  const card = (window.__card = { live, tag: "launch" }); // (`tag`: which shift is on, written by memory.cjs)
  for (const [kind, make, drop] of KINDS) {
    const was = GL[make];
    GL[make] = function (...args) {
      const thing = was.apply(this, args);
      if (thing) live[kind].set(thing, { bytes: 0, size: "", tag: card.tag, from: maker() });
      return thing;
    };
    wrap(drop, ([thing]) => live[kind].delete(thing));
  }
  // What is bound, so a call that names no object is laid to the right one.
  const buffers = new Map(),
    elements = new Map(), // (a vertex array has its own)
    textures = new Map();
  let vao = null,
    renderbuffer = null,
    unit = 0;
  const texture = (target) => live.texture.get(textures.get(unit + ":" + (isFace(target) ? CUBE : target)));
  wrap("bindBuffer", ([target, b]) => (target === ELEMENTS ? elements.set(vao, b) : buffers.set(target, b)));
  wrap("bindVertexArray", ([v]) => (vao = v));
  wrap("bindRenderbuffer", ([, r]) => (renderbuffer = r));
  wrap("activeTexture", ([u]) => (unit = u));
  wrap("bindTexture", ([target, t]) => textures.set(unit + ":" + target, t));
  wrap("bufferData", ([target, data]) => {
    const e = live.buffer.get(target === ELEMENTS ? elements.get(vao) : buffers.get(target));
    if (e) e.bytes = typeof data === "number" ? data : data?.byteLength || 0;
  });
  const hold = (e, bytes, label) => e && Object.assign(e, { bytes, size: label });
  wrap("texStorage2D", ([target, levels, format, w, h]) => {
    let bytes = 0;
    for (let i = 0; i < levels; i++) bytes += size(Math.max(1, w >> i), Math.max(1, h >> i), format);
    hold(texture(target), bytes * (target === CUBE ? 6 : 1), w + "x" + h);
  });
  wrap("texStorage3D", ([target, levels, format, w, h, d]) =>
    hold(texture(target), size(w, h, format) * d * (levels > 1 ? 1.34 : 1), w + "x" + h + "x" + d),
  );
  wrap("texImage2D", (a) => {
    if (a[1] !== 0) return;
    const [w, h] = a.length >= 8 ? [a[3], a[4]] : [a[5]?.width || 0, a[5]?.height || 0];
    hold(texture(a[0]), size(w, h, a[2]) * (isFace(a[0]) ? 6 : 1), w + "x" + h);
  });
  wrap("renderbufferStorage", ([, format, w, h]) =>
    hold(live.renderbuffer.get(renderbuffer), size(w, h, format), w + "x" + h),
  );
  wrap("renderbufferStorageMultisample", ([, samples, format, w, h]) =>
    hold(live.renderbuffer.get(renderbuffer), size(w, h, format) * samples, `${w}x${h} x${samples}`),
  );
  for (const n of [
    "drawElements",
    "drawArrays",
    "drawElementsInstanced",
    "drawArraysInstanced",
    "drawRangeElements",
  ])
    GL[n] = function () {};

  card.megabytes = () => {
    let bytes = 0;
    for (const kind in live) for (const e of live[kind].values()) bytes += e.bytes;
    return Math.round(bytes / 1048576);
  };
  // What was made in an earlier shift and is still held, the biggest first.
  card.old = () => {
    const rows = new Map();
    for (const kind in live)
      for (const e of live[kind].values()) {
        if (e.tag === card.tag || e.tag === "launch" || !e.bytes) continue;
        const key = `${kind} ${e.size} | ${e.from}`,
          row = rows.get(key) || { n: 0, bytes: 0 };
        row.n++;
        row.bytes += e.bytes;
        rows.set(key, row);
      }
    return [...rows]
      .sort((a, b) => b[1].bytes - a[1].bytes)
      .slice(0, 12)
      .map(
        ([key, r]) => `${(r.bytes / 1048576).toFixed(1).padStart(7)} MB  ${String(r.n).padStart(3)} x ${key}`,
      );
  };
})();
