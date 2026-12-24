// The perf probe (24 December 2026). Injected before the page's own scripts (Playwright addInitScript, tools/perf/run.mjs), it records,
// for every animation frame the driver steps, what that frame cost and what it sent to the graphics card, and for the rare events
// (a program linked, a pipeline combination drawn for the first time, a picture or a buffer sent, a forced layout, a storage write…)
// the event itself with its stack. It changes nothing the page sees: every hook calls the original and returns its result.
//
// How it is meant to cost little: the hot calls (draws, state changes) only bump counters and keep a version number; the
// "first time" key of a draw is built only when some state changed since the last draw; stacks are taken only for events that are
// rare (a link, a first combination, a picture over 128 x 128, a buffer over 16 KB, a read that took long enough to have laid the page out).
// `window.__perfLight` (set before the page starts) leaves WebGL alone and keeps the frame clock, the heap and the layout hooks: for numbers
// that must not include the probe's own work (script time, memory made).
(() => {
  if (window.__perf) return;
  const now = () => performance.now();
  const KEYS = [
    // WebGL, counted on the context
    "draws",
    "tris",
    "progLinks",
    "shaders",
    "combos",
    "syncN",
    "syncMs",
    "glMs",
    "texN",
    "texPix",
    "texBytes",
    "texBig",
    "texMs",
    "mips",
    "mipPix",
    "bufN",
    "bufBytes",
    "bufBig",
    "fboBinds",
    "clears",
    "contexts",
    // the page
    "readN",
    "forcedN",
    "layoutMs",
    "rootStyle",
    "rootClass",
    "mutAttr",
    "mutChild",
    "mutText",
    "decodeN",
    "decodePix",
    "audioDec",
    "audioBytes",
    "audioStarts",
    "lsN",
    "lsBytes",
    "lsMs",
    "fetchN",
    "xhrN",
    "rafs",
    "timers",
  ];
  const C = {};
  for (const k of KEYS) C[k] = 0;
  const P = (window.__perf = {
    KEYS,
    C,
    frames: [],
    events: [],
    hold: false,
    held: [],
    frame: -1,
    phase: "boot",
    t0: now(),
    light: !!window.__perfLight,
    lastScript: 0,
    world: null,
    sim: null,
    motion: null,
    stacks: Object.create(null),
    longTasks: [],
    loafs: [],
    resources: [],
    counts: Object.create(null),
    programs: [],
    combosSeen: 0,
    plant: null,
  });
  const lib = /\/assets\/(three\.module|GLTFLoader|SkeletonUtils|BufferGeometryUtils|RoundedBoxGeometry)/;
  void lib;
  function stack(skip = 2) {
    const old = Error.stackTraceLimit;
    Error.stackTraceLimit = 40;
    const s = new Error().stack || "";
    Error.stackTraceLimit = old;
    return s
      .split("\n")
      .slice(skip + 1, skip + 41)
      .map((l) => l.trim().replace(/^at /, "").replace(location.origin, ""))
      .join("\n");
  }
  P.stack = stack;
  // an event: kept (the report keeps the first 400 of each kind), with the frame and phase it came in
  const kindCount = Object.create(null);
  function event(kind, data, withStack = true) {
    const n = (kindCount[kind] = (kindCount[kind] || 0) + 1);
    if (n > 400) return;
    P.events.push({
      kind,
      frame: P.frame,
      phase: P.phase,
      t: +now().toFixed(2),
      ...data,
      ...(withStack && { stack: stack(3) }),
    });
  }
  P.event = event;
  const stamp = (name, a) => (P.counts[name] = (P.counts[name] || 0) + (a || 1));

  // ---- WebGL ------------------------------------------------------------------------------------------------------
  const SYNC = [
    "getProgramParameter",
    "getShaderParameter",
    "getProgramInfoLog",
    "getShaderInfoLog",
    "getError",
    "readPixels",
    "finish",
    "getSyncParameter",
    "clientWaitSync",
    "getQueryParameter",
    "getBufferSubData",
    "checkFramebufferStatus",
    "getActiveUniform",
    "getActiveAttrib",
    "getUniformLocation",
    "getAttribLocation",
    "getUniformBlockIndex",
    "getActiveUniformBlockParameter",
    "getFragDataLocation",
    "isContextLost",
  ];
  const PIPE = 0x0b44; // CULL_FACE
  void PIPE;
  const GL = {
    BLEND: 0x0be2,
    DEPTH_TEST: 0x0b71,
    CULL_FACE: 0x0b44,
    TRIANGLES: 4,
    TRIANGLE_STRIP: 5,
    TRIANGLE_FAN: 6,
  };
  const states = new WeakMap(); // context -> its tracked state
  const progIds = new WeakMap();
  const texInfo = new WeakMap(),
    fboInfo = new WeakMap(),
    rbInfo = new WeakMap(),
    vaoInfo = new WeakMap(),
    shaderSrc = new WeakMap(),
    progShaders = new WeakMap();
  let progCount = 0;
  const shaderName = (src) => (/#define SHADER_NAME (\S+)/.exec(src || "") || [])[1] || "";
  function st(gl) {
    let s = states.get(gl);
    if (!s) {
      let aa = false;
      try {
        aa = !!gl.getContextAttributes().antialias;
      } catch {}
      s = {
        prog: null,
        vao: null,
        fbo: null,
        rb: null,
        ver: 0,
        seen: -1,
        blend: false,
        bf: "1,0,1,0",
        be: "32774,32774",
        dt: false,
        dm: true,
        df: 513,
        cull: false,
        cf: 1029,
        cm: "1111",
        db: "",
        combos: new Set(),
        unit: 0,
        tex: Object.create(null),
        defaultVao: { a: Object.create(null), key: null },
        canvasKey: "canvas:aa" + +aa,
        lastKey: "",
      };
      states.set(gl, s);
    }
    return s;
  }
  const vaoOf = (s) =>
    s.vao
      ? vaoInfo.get(s.vao) || (vaoInfo.set(s.vao, { a: Object.create(null), key: null }), vaoInfo.get(s.vao))
      : s.defaultVao;
  function vaoKey(v) {
    if (v.key !== null) return v.key;
    let k = "";
    for (const loc of Object.keys(v.a)) if (v.a[loc].on) k += loc + ":" + v.a[loc].f + ";";
    return (v.key = k);
  }
  function targetKey(s) {
    if (!s.fbo) return s.canvasKey;
    const f = fboInfo.get(s.fbo);
    if (!f) return "fbo?";
    let k = "";
    for (const a in f) {
      const o = f[a];
      const t = o.tex ? texInfo.get(o.tex) : o.rb ? rbInfo.get(o.rb) : null;
      k += a + "=" + (t ? t.fmt + "x" + (t.samples || 0) : "?") + ";";
    }
    return "fbo:" + k + s.db;
  }
  // one draw: the counters, and the "first time" test when some state has changed since the last draw
  function drawn(gl, mode, count, inst) {
    C.draws++;
    const n = inst > 1 ? inst : 1;
    if (mode === GL.TRIANGLES) C.tris += (count / 3) * n;
    else if (mode === GL.TRIANGLE_STRIP || mode === GL.TRIANGLE_FAN) C.tris += Math.max(0, count - 2) * n;
    const s = st(gl);
    if (s.ver === s.seen) return;
    s.seen = s.ver;
    const v = vaoKey(vaoOf(s));
    const prog = s.prog ? progIds.get(s.prog) : null;
    const key =
      (prog ? prog.id : "-") +
      "|" +
      v +
      "|b" +
      (s.blend ? s.bf + "/" + s.be : 0) +
      "|d" +
      (s.dt ? 1 : 0) +
      (s.dm ? 1 : 0) +
      "/" +
      s.df +
      "|c" +
      (s.cull ? s.cf : 0) +
      "|m" +
      s.cm +
      "|" +
      targetKey(s);
    if (s.combos.has(key)) return;
    s.combos.add(key);
    C.combos++;
    P.combosSeen++;
    event("combo", {
      key,
      program: prog ? prog.name || "#" + prog.id : "none",
      progId: prog ? prog.id : -1,
      blend: s.blend ? s.bf : "off",
      depth: (s.dt ? "test" : "no") + (s.dm ? "+write" : ""),
      cull: s.cull ? s.cf : "off",
      mask: s.cm,
      target: targetKey(s),
      vao: v,
    });
  }
  const bpp = (fmt, type) => {
    if (type === 0x1406) return 16; // FLOAT
    if (type === 0x140b || type === 0x8d61) return 8; // HALF_FLOAT
    if (fmt === 0x1907) return 3;
    if (fmt === 0x1906 || fmt === 0x1909 || fmt === 0x1903) return 1;
    if (fmt === 0x190a) return 2;
    return 4;
  };
  const srcDims = (src) =>
    src
      ? [
          src.videoWidth || src.naturalWidth || src.displayWidth || src.width || 0,
          src.videoHeight || src.naturalHeight || src.displayHeight || src.height || 0,
        ]
      : [0, 0];
  function uploaded(gl, kind, w, h, level, bytes, ms, extra) {
    C.texN++;
    C.texPix += w * h;
    C.texBytes += bytes;
    C.texMs += ms;
    if (w * h > 128 * 128) {
      C.texBig++;
      event("texture", { w, h, level, bytes, ms: +ms.toFixed(3), call: kind, ...extra });
    }
  }
  function boundTex(s, target) {
    return s.tex[s.unit + ":" + target];
  }
  function hookGL(proto, ver) {
    const tag = (n) => "gl." + n;
    const wrap = (name, make) => {
      const orig = proto[name];
      if (typeof orig !== "function") return;
      const w = make(orig);
      try {
        Object.defineProperty(w, "name", { value: name });
      } catch {}
      proto[name] = w;
    };
    const timed = (name, after) =>
      wrap(
        name,
        (orig) =>
          function () {
            const t = now();
            const r = orig.apply(this, arguments);
            const d = now() - t;
            C.glMs += d;
            if (after) after.call(this, r, d, arguments);
            return r;
          },
      );
    // draws: counters and the first-time test; the call itself untimed (a draw's cost is the card's)
    const COUNT = {
      drawElements: [1, -1],
      drawArrays: [2, -1],
      drawElementsInstanced: [1, 4],
      drawArraysInstanced: [2, 3],
      drawRangeElements: [3, -1],
    };
    for (const name of Object.keys(COUNT)) {
      const [ci, ii] = COUNT[name];
      wrap(
        name,
        (orig) =>
          function (mode) {
            // (--nodraw: after the warm-up the draw is counted and not made, so a software card never blocks the page and a frame's script time is the game's own)
            if (P.nodraw) {
              drawn(this, mode, arguments[ci], ii < 0 ? 1 : arguments[ii]);
              return undefined;
            }
            const r = orig.apply(this, arguments);
            drawn(this, mode, arguments[ci], ii < 0 ? 1 : arguments[ii]);
            return r;
          },
      );
    }
    // state that makes up a pipeline
    const bump = (name, fn) =>
      wrap(
        name,
        (orig) =>
          function () {
            const r = orig.apply(this, arguments);
            const s = st(this);
            s.ver++;
            if (fn) fn(s, arguments, r);
            return r;
          },
      );
    bump("useProgram", (s, a) => (s.prog = a[0]));
    bump("bindVertexArray", (s, a) => (s.vao = a[0]));
    bump("enable", (s, a) =>
      a[0] === GL.BLEND
        ? (s.blend = true)
        : a[0] === GL.DEPTH_TEST
          ? (s.dt = true)
          : a[0] === GL.CULL_FACE
            ? (s.cull = true)
            : 0,
    );
    bump("disable", (s, a) =>
      a[0] === GL.BLEND
        ? (s.blend = false)
        : a[0] === GL.DEPTH_TEST
          ? (s.dt = false)
          : a[0] === GL.CULL_FACE
            ? (s.cull = false)
            : 0,
    );
    bump("blendFunc", (s, a) => (s.bf = a[0] + "," + a[1] + "," + a[0] + "," + a[1]));
    bump("blendFuncSeparate", (s, a) => (s.bf = a[0] + "," + a[1] + "," + a[2] + "," + a[3]));
    bump("blendEquation", (s, a) => (s.be = a[0] + "," + a[0]));
    bump("blendEquationSeparate", (s, a) => (s.be = a[0] + "," + a[1]));
    bump("depthFunc", (s, a) => (s.df = a[0]));
    bump("depthMask", (s, a) => (s.dm = !!a[0]));
    bump("cullFace", (s, a) => (s.cf = a[0]));
    bump(
      "colorMask",
      (s, a) => (s.cm = (a[0] ? 1 : 0) + "" + (a[1] ? 1 : 0) + (a[2] ? 1 : 0) + (a[3] ? 1 : 0)),
    );
    bump("drawBuffers", (s, a) => (s.db = "db" + Array.from(a[0] || []).join(",")));
    bump("bindFramebuffer", (s, a) => {
      if (a[0] === 0x8d40 || a[0] === 0x8ca9) {
        s.fbo = a[1];
        C.fboBinds++;
      }
    });
    bump("framebufferTexture2D", (s, a) => {
      if (!s.fbo) return;
      const f = fboInfo.get(s.fbo) || (fboInfo.set(s.fbo, {}), fboInfo.get(s.fbo));
      f[a[1]] = { tex: a[3] };
    });
    bump("framebufferTextureLayer", (s, a) => {
      if (!s.fbo) return;
      const f = fboInfo.get(s.fbo) || (fboInfo.set(s.fbo, {}), fboInfo.get(s.fbo));
      f[a[1]] = { tex: a[2] };
    });
    bump("framebufferRenderbuffer", (s, a) => {
      if (!s.fbo) return;
      const f = fboInfo.get(s.fbo) || (fboInfo.set(s.fbo, {}), fboInfo.get(s.fbo));
      f[a[1]] = { rb: a[3] };
    });
    const attr = (s, a, ints) => {
      const v = vaoOf(s);
      const o = v.a[a[0]] || (v.a[a[0]] = { on: false, f: "", div: 0 });
      o.f = a[1] + "," + a[2] + "," + (ints ? "i" : a[3] ? "n" : "f") + (o.div ? ",d" + o.div : "");
      o.base = [a[1], a[2], ints ? "i" : a[3] ? "n" : "f"];
      v.key = null;
    };
    bump("vertexAttribPointer", (s, a) => attr(s, a, false));
    bump("vertexAttribIPointer", (s, a) => attr(s, [a[0], a[1], a[2]], true));
    bump("enableVertexAttribArray", (s, a) => {
      const v = vaoOf(s);
      (v.a[a[0]] || (v.a[a[0]] = { on: false, f: "", div: 0 })).on = true;
      v.key = null;
    });
    bump("disableVertexAttribArray", (s, a) => {
      const v = vaoOf(s);
      (v.a[a[0]] || (v.a[a[0]] = { on: false, f: "", div: 0 })).on = false;
      v.key = null;
    });
    bump("vertexAttribDivisor", (s, a) => {
      const v = vaoOf(s);
      const o = v.a[a[0]] || (v.a[a[0]] = { on: false, f: "", div: 0 });
      o.div = a[1];
      if (o.base) o.f = o.base.join(",") + (o.div ? ",d" + o.div : "");
      v.key = null;
    });
    // objects
    wrap(
      "createVertexArray",
      (orig) =>
        function () {
          const r = orig.call(this);
          vaoInfo.set(r, { a: Object.create(null), key: null });
          return r;
        },
    );
    wrap(
      "createProgram",
      (orig) =>
        function () {
          const r = orig.call(this);
          progIds.set(r, { id: ++progCount, name: "", links: 0, vs: "", fs: "" });
          progShaders.set(r, []);
          return r;
        },
    );
    wrap(
      "shaderSource",
      (orig) =>
        function (sh, src) {
          shaderSrc.set(sh, src);
          return orig.call(this, sh, src);
        },
    );
    wrap(
      "attachShader",
      (orig) =>
        function (p, sh) {
          progShaders.get(p)?.push(sh);
          return orig.call(this, p, sh);
        },
    );
    timed("compileShader", () => {
      C.shaders++;
    });
    timed("linkProgram", function (r, d, a) {
      C.progLinks++;
      const info = progIds.get(a[0]) || { id: -1 };
      info.links++;
      const shs = progShaders.get(a[0]) || [];
      const srcs = shs.map((x) => shaderSrc.get(x) || "");
      info.name = srcs.map(shaderName).find(Boolean) || "";
      P.programs.push({
        id: info.id,
        name: info.name,
        frame: P.frame,
        phase: P.phase,
        ms: +d.toFixed(2),
        vsBytes: srcs[0]?.length || 0,
        fsBytes: srcs[1]?.length || 0,
      });
      event("program", {
        id: info.id,
        name: info.name,
        ms: +d.toFixed(2),
        vsBytes: srcs[0]?.length || 0,
        fsBytes: srcs[1]?.length || 0,
      });
    });
    // synchronous questions to the driver
    for (const name of SYNC)
      wrap(
        name,
        (orig) =>
          function () {
            const t = now();
            const r = orig.apply(this, arguments);
            const d = now() - t;
            C.syncN++;
            C.syncMs += d;
            C.glMs += d;
            stamp("sync:" + name);
            if (d > 0.5 || name === "readPixels" || name === "finish")
              event("sync", { call: name, ms: +d.toFixed(3) });
            return r;
          },
      );
    // textures
    wrap(
      "activeTexture",
      (orig) =>
        function (u) {
          st(this).unit = u - 0x84c0;
          return orig.call(this, u);
        },
    );
    wrap(
      "bindTexture",
      (orig) =>
        function (target, tex) {
          const s = st(this);
          s.tex[s.unit + ":" + target] = tex;
          return orig.call(this, target, tex);
        },
    );
    wrap(
      "bindRenderbuffer",
      (orig) =>
        function (target, rb) {
          st(this).rb = rb;
          return orig.call(this, target, rb);
        },
    );
    wrap(
      "renderbufferStorage",
      (orig) =>
        function (target, fmt, w, h) {
          const s = st(this);
          if (s.rb) rbInfo.set(s.rb, { fmt, w, h, samples: 0 });
          return orig.call(this, target, fmt, w, h);
        },
    );
    wrap(
      "renderbufferStorageMultisample",
      (orig) =>
        function (target, samples, fmt, w, h) {
          const s = st(this);
          if (s.rb) rbInfo.set(s.rb, { fmt, w, h, samples });
          return orig.call(this, target, samples, fmt, w, h);
        },
    );
    const note = (gl, target, info) => {
      const t = boundTex(st(gl), target);
      if (t) texInfo.set(t, { ...(texInfo.get(t) || {}), ...info });
    };
    for (const name of ["texStorage2D", "texStorage3D"])
      wrap(
        name,
        (orig) =>
          function (target, levels, fmt, w, h) {
            const t0 = now();
            const r = orig.apply(this, arguments);
            note(this, target, { fmt, w, h, samples: 0, levels });
            C.glMs += now() - t0;
            C.texN++;
            return r;
          },
      );
    wrap(
      "texImage2D",
      (orig) =>
        function (target, level, internal) {
          const a = arguments;
          const t0 = now();
          const r = orig.apply(this, a);
          const d = now() - t0;
          C.glMs += d;
          let w, h, fmt, type, bytes;
          if (a.length >= 8) {
            w = a[3];
            h = a[4];
            fmt = a[6];
            type = a[7];
            const data = a[8];
            bytes = data && data.byteLength ? data.byteLength : w * h * bpp(fmt, type);
          } else {
            [w, h] = srcDims(a[5]);
            fmt = a[3];
            type = a[4];
            bytes = w * h * bpp(fmt, type);
          }
          if (level === 0) note(this, target, { fmt: internal, w, h, samples: 0 });
          uploaded(this, "texImage2D", w, h, level, bytes, d, {
            internal,
            source: a[a.length - 1]?.constructor?.name || "",
          });
          return r;
        },
    );
    wrap(
      "texSubImage2D",
      (orig) =>
        function (target, level) {
          const a = arguments;
          const t0 = now();
          const r = orig.apply(this, a);
          const d = now() - t0;
          C.glMs += d;
          let w, h, fmt, type, bytes;
          if (a.length >= 9) {
            w = a[4];
            h = a[5];
            fmt = a[6];
            type = a[7];
            const data = a[8];
            bytes = data && data.byteLength ? data.byteLength : w * h * bpp(fmt, type);
          } else {
            [w, h] = srcDims(a[6]);
            fmt = a[4];
            type = a[5];
            bytes = w * h * bpp(fmt, type);
          }
          uploaded(this, "texSubImage2D", w, h, level, bytes, d, {
            source: a[a.length - 1]?.constructor?.name || "",
          });
          return r;
        },
    );
    for (const name of ["texImage3D", "texSubImage3D"])
      wrap(
        name,
        (orig) =>
          function () {
            const a = arguments;
            const t0 = now();
            const r = orig.apply(this, a);
            const d = now() - t0;
            C.glMs += d;
            const sub = name === "texSubImage3D";
            const w = sub ? a[5] : a[3],
              h = sub ? a[6] : a[4],
              depth = sub ? a[7] : a[5];
            uploaded(this, name, w * (depth || 1), h, a[1], w * h * (depth || 1) * 4, d, {});
            return r;
          },
      );
    for (const name of ["compressedTexImage2D", "compressedTexSubImage2D", "compressedTexImage3D"])
      wrap(
        name,
        (orig) =>
          function () {
            const a = arguments;
            const t0 = now();
            const r = orig.apply(this, a);
            const d = now() - t0;
            C.glMs += d;
            const big = a[a.length - 1];
            const bytes = big?.byteLength || 0;
            uploaded(
              this,
              name,
              name === "compressedTexSubImage2D" ? a[4] : a[3],
              name === "compressedTexSubImage2D" ? a[5] : a[4],
              a[1],
              bytes,
              d,
              { compressed: true },
            );
            return r;
          },
      );
    wrap(
      "generateMipmap",
      (orig) =>
        function (target) {
          const t0 = now();
          const r = orig.call(this, target);
          const d = now() - t0;
          C.glMs += d;
          C.mips++;
          const t = boundTex(st(this), target);
          const info = t && texInfo.get(t);
          const pix = info ? ((info.w || 0) * (info.h || 0) * 4) / 3 : 0;
          C.mipPix += pix;
          if (pix > 128 * 128) event("mipmap", { w: info.w, h: info.h, ms: +d.toFixed(3) });
          return r;
        },
    );
    // geometry
    const sized = (a, off) => {
      const d = a[off];
      if (typeof d === "number") return d;
      if (!d) return 0;
      const len = a[off + 2] || a[off + 3];
      return d.byteLength !== undefined && len === undefined
        ? d.byteLength
        : (len || d.byteLength || 0) * (d.BYTES_PER_ELEMENT || 1);
    };
    wrap(
      "bufferData",
      (orig) =>
        function () {
          const t0 = now();
          const r = orig.apply(this, arguments);
          const d = now() - t0;
          C.glMs += d;
          const b = sized(arguments, 1);
          C.bufN++;
          C.bufBytes += b;
          if (b >= 16384) {
            C.bufBig++;
            event("buffer", { bytes: b, ms: +d.toFixed(3), call: "bufferData" });
          }
          return r;
        },
    );
    wrap(
      "bufferSubData",
      (orig) =>
        function () {
          const t0 = now();
          const r = orig.apply(this, arguments);
          const d = now() - t0;
          C.glMs += d;
          const b = sized(arguments, 2);
          C.bufN++;
          C.bufBytes += b;
          if (b >= 16384) {
            C.bufBig++;
            event("buffer", { bytes: b, ms: +d.toFixed(3), call: "bufferSubData" });
          }
          return r;
        },
    );
    wrap(
      "clear",
      (orig) =>
        function () {
          C.clears++;
          return orig.apply(this, arguments);
        },
    );
    void ver;
    void tag;
  }
  if (!P.light) {
    if (window.WebGL2RenderingContext) hookGL(WebGL2RenderingContext.prototype, 2);
    if (window.WebGLRenderingContext) hookGL(WebGLRenderingContext.prototype, 1);
    // the multi-draw extension's calls (three's batched meshes) are held back by --nodraw too
    const gx = (proto) => {
      const orig = proto.getExtension;
      proto.getExtension = function (name) {
        const e = orig.apply(this, arguments);
        if (e && /multi_draw/.test(name) && !e.__perfHooked) {
          e.__perfHooked = true;
          for (const k of Object.keys(Object.getPrototypeOf(e)).concat(
            Object.getOwnPropertyNames(Object.getPrototypeOf(e)),
          )) {
            const f = e[k];
            if (typeof f === "function" && /^multiDraw/.test(k))
              e[k] = function () {
                C.draws++;
                if (P.nodraw) return undefined;
                return f.apply(this, arguments);
              };
          }
        }
        return e;
      };
    };
    if (window.WebGL2RenderingContext) gx(WebGL2RenderingContext.prototype);
    const gc = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type) {
      const r = gc.apply(this, arguments);
      if (r && /webgl/.test(type)) C.contexts++;
      return r;
    };
  }

  // ---- the page: layouts and style ---------------------------------------------------------------------------------
  // A geometry read costs about a microsecond when the page is clean and a layout when it is not: one that took over 0.08 ms is counted
  // as forced and keeps its stack (the report adds up what each stack cost).
  const sigs = Object.create(null);
  function forced(what, d) {
    C.forcedN++;
    C.layoutMs += d;
    const stk = stack(3);
    const sig = what + "\n" + stk.split("\n").slice(0, 6).join("\n");
    const o =
      sigs[sig] || (sigs[sig] = { what, count: 0, ms: 0, stack: stk, first: P.frame, phase: P.phase });
    o.count++;
    o.ms += d;
  }
  P.forcedSites = sigs;
  const readers = [
    [
      Element.prototype,
      [
        "offsetWidth",
        "offsetHeight",
        "offsetTop",
        "offsetLeft",
        "clientWidth",
        "clientHeight",
        "clientTop",
        "clientLeft",
        "scrollWidth",
        "scrollHeight",
        "scrollTop",
        "scrollLeft",
      ],
    ],
    [
      HTMLElement.prototype,
      ["offsetWidth", "offsetHeight", "offsetTop", "offsetLeft", "offsetParent", "innerText"],
    ],
  ];
  for (const [proto, names] of readers)
    for (const n of names) {
      const desc = Object.getOwnPropertyDescriptor(proto, n);
      if (!desc || !desc.get) continue;
      const get = desc.get;
      Object.defineProperty(proto, n, {
        ...desc,
        get() {
          const t = now();
          const r = get.call(this);
          const d = now() - t;
          C.readN++;
          if (d > 0.08) forced(n, d);
          return r;
        },
      });
    }
  for (const [proto, n] of [
    [Element.prototype, "getBoundingClientRect"],
    [Element.prototype, "getClientRects"],
    [Element.prototype, "scrollIntoView"],
    [HTMLElement.prototype, "focus"],
    [window, "getComputedStyle"],
    [Document.prototype, "elementFromPoint"],
  ]) {
    const orig = proto[n];
    if (typeof orig !== "function") continue;
    proto[n] = function () {
      const t = now();
      const r = orig.apply(this, arguments);
      const d = now() - t;
      C.readN++;
      if (d > 0.08) forced(n, d);
      return r;
    };
  }
  for (const n of ["innerWidth", "innerHeight", "scrollX", "scrollY", "outerWidth"]) {
    const desc = Object.getOwnPropertyDescriptor(window, n);
    if (!desc || !desc.get) continue;
    Object.defineProperty(window, n, {
      ...desc,
      get() {
        const t = now();
        const r = desc.get.call(this);
        const d = now() - t;
        C.readN++;
        if (d > 0.08) forced("window." + n, d);
        return r;
      },
    });
  }
  // what makes the whole page's style stale: a custom property on the root, a class on the body or the root
  const rootSites = Object.create(null);
  P.rootSites = rootSites;
  const setProp = CSSStyleDeclaration.prototype.setProperty;
  CSSStyleDeclaration.prototype.setProperty = function (name) {
    if (document.documentElement && this === document.documentElement.style) {
      C.rootStyle++;
      const stk = stack(2).split("\n").slice(0, 5).join("\n");
      const o =
        rootSites["style " + name + " " + stk] ||
        (rootSites["style " + name + " " + stk] = {
          what: "root style " + name,
          count: 0,
          stack: stk,
          first: P.frame,
        });
      o.count++;
    }
    return setProp.apply(this, arguments);
  };
  // (class changes on body and html: the className setter and classList both end in the element's attribute)
  const mo = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === "attributes") {
        C.mutAttr++;
        if (
          (m.target === document.body || m.target === document.documentElement) &&
          m.attributeName === "class"
        )
          C.rootClass++;
      } else if (m.type === "childList") C.mutChild += m.addedNodes.length + m.removedNodes.length;
      else C.mutText++;
    }
  });
  const observe = () =>
    document.documentElement &&
    mo.observe(document.documentElement, {
      attributes: true,
      childList: true,
      subtree: true,
      characterData: true,
    });
  if (document.documentElement) observe();
  else document.addEventListener("readystatechange", observe, { once: true });

  // ---- decoding, sound, storage, the network -----------------------------------------------------------------------
  const cib = window.createImageBitmap;
  if (cib)
    window.createImageBitmap = function () {
      const t = now();
      const r = cib.apply(this, arguments);
      return r.then((b) => {
        C.decodeN++;
        C.decodePix += b.width * b.height;
        if (b.width * b.height > 128 * 128)
          event(
            "decode",
            { w: b.width, h: b.height, ms: +(now() - t).toFixed(2), call: "createImageBitmap" },
            false,
          );
        return b;
      });
    };
  const idecode = HTMLImageElement.prototype.decode;
  HTMLImageElement.prototype.decode = function () {
    const t = now(),
      img = this;
    return idecode.call(this).then((x) => {
      C.decodeN++;
      C.decodePix += img.naturalWidth * img.naturalHeight;
      event(
        "decode",
        {
          w: img.naturalWidth,
          h: img.naturalHeight,
          ms: +(now() - t).toFixed(2),
          call: "img.decode",
          src: (img.src || "").slice(-60),
        },
        false,
      );
      return x;
    });
  };
  window.addEventListener(
    "load",
    (e) => {
      const i = e.target;
      if (i instanceof HTMLImageElement) {
        C.decodeN++;
        C.decodePix += i.naturalWidth * i.naturalHeight;
      }
    },
    true,
  );
  const AC = window.BaseAudioContext;
  if (AC) {
    const dec = AC.prototype.decodeAudioData;
    AC.prototype.decodeAudioData = function (buf) {
      const t = now();
      C.audioDec++;
      C.audioBytes += buf?.byteLength || 0;
      const r = dec.apply(this, arguments);
      if (r && r.then)
        r.then(() =>
          event("sound-decode", { bytes: buf?.byteLength || 0, ms: +(now() - t).toFixed(2) }, false),
        ).catch(() => {});
      return r;
    };
  }
  if (window.AudioBufferSourceNode) {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function () {
      C.audioStarts++;
      return start.apply(this, arguments);
    };
  }
  const SP = Storage.prototype;
  for (const n of ["setItem", "removeItem", "clear"]) {
    const orig = SP[n];
    SP[n] = function (k, v) {
      const t = now();
      const r = orig.apply(this, arguments);
      const d = now() - t;
      C.lsN++;
      C.lsMs += d;
      const bytes = (k ? String(k).length : 0) + (v ? String(v).length : 0);
      C.lsBytes += bytes;
      if (bytes > 2048 || d > 0.5)
        event("storage", { call: n, key: String(k).slice(0, 40), bytes, ms: +d.toFixed(3) });
      return r;
    };
  }
  const rf = window.fetch;
  window.fetch = function (input) {
    C.fetchN++;
    const url = typeof input === "string" ? input : input?.url;
    const t = now();
    const r = rf.apply(this, arguments);
    r.then(() =>
      event(
        "fetch",
        { url: String(url).replace(location.origin, "").slice(0, 100), ms: +(now() - t).toFixed(1) },
        false,
      ),
    ).catch(() => {});
    return r;
  };
  const xo = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function () {
    C.xhrN++;
    return xo.apply(this, arguments);
  };
  // long tasks and long animation frames (their scripts name the function and the file that ran)
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries())
        P.longTasks.push({ start: +e.startTime.toFixed(1), dur: +e.duration.toFixed(1) });
    }).observe({ type: "longtask", buffered: true });
  } catch {}
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries())
        P.loafs.push({
          start: +e.startTime.toFixed(1),
          dur: +e.duration.toFixed(1),
          block: +(e.blockingDuration || 0).toFixed(1),
          style: +(e.styleAndLayoutStart ? e.startTime + e.duration - e.styleAndLayoutStart : 0).toFixed(1),
          scripts: (e.scripts || []).map((s) => ({
            dur: +s.duration.toFixed(1),
            forced: +(s.forcedStyleAndLayoutDuration || 0).toFixed(1),
            src: String(s.sourceURL || "").replace(location.origin, ""),
            fn: s.sourceFunctionName,
            line: s.sourceCharPosition,
            kind: s.invokerType,
          })),
        });
    }).observe({ type: "long-animation-frame", buffered: true });
  } catch {}

  // ---- the frame clock ---------------------------------------------------------------------------------------------
  // requestAnimationFrame is held: the driver steps one frame at a time with its own clock, so a frame costs what it costs and the
  // simulation's rhythm (the page's own accumulator) is the page's. A callback registered inside a frame runs in the next, as in a browser.
  const realRaf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = function (cb) {
    C.rafs++;
    if (P.hold) {
      P.held.push(cb);
      return P.held.length;
    }
    if (P.live) return realRaf((t) => runFrame([cb], t));
    return realRaf(cb);
  };
  window.cancelAnimationFrame = ((orig) => (id) => {
    if (!P.hold) orig(id);
  })(window.cancelAnimationFrame.bind(window));
  const mem = () => {
    const m = performance.memory;
    return m ? m.usedJSHeapSize : 0;
  };
  // where the drawn coach and one walking guest are on screen: the world's own groups through its camera (a frame's motion must be even)
  function screenOf(world, obj) {
    if (!obj || !world?.camera) return null;
    const e = obj.matrixWorld.elements;
    const cam = world.camera;
    cam.updateMatrixWorld?.();
    const v = cam.matrixWorldInverse.elements,
      p = cam.projectionMatrix.elements;
    const x = e[12],
      y = e[13],
      z = e[14];
    const vx = v[0] * x + v[4] * y + v[8] * z + v[12],
      vy = v[1] * x + v[5] * y + v[9] * z + v[13],
      vz = v[2] * x + v[6] * y + v[10] * z + v[14],
      vw = v[3] * x + v[7] * y + v[11] * z + v[15];
    const cx = p[0] * vx + p[4] * vy + p[8] * vz + p[12] * vw,
      cy = p[1] * vx + p[5] * vy + p[9] * vz + p[13] * vw,
      cw = p[3] * vx + p[7] * vy + p[11] * vz + p[15] * vw;
    if (!cw) return null;
    const size = world.viewSize ? world.viewSize() : { w: innerWidth, h: innerHeight };
    return [
      +(((cx / cw) * 0.5 + 0.5) * size.w).toFixed(2),
      +((1 - ((cy / cw) * 0.5 + 0.5)) * size.h).toFixed(2),
    ];
  }
  let guestId = null;
  function motion() {
    const w = P.world,
      s = P.sim;
    if (!w || !s) return null;
    let guest = null;
    try {
      let g = guestId !== null ? s.people.find((p) => p.id === guestId) : null;
      // (one walking guest: walking in or out, not swimming; picked again when they have gone)
      if (!g || !(g.status === "exit" || g.status === "enter" || g.status === "arriving")) {
        g = s.people.find((p) => (p.status === "exit" || p.status === "enter") && w.people.get(p.id));
        guestId = g ? g.id : null;
      }
      if (g) guest = [g.id, screenOf(w, w.people.get(g.id))];
    } catch {}
    let coach = null;
    try {
      coach = screenOf(w, w.coach);
    } catch {}
    return { coach, guest };
  }
  // one frame: called by the driver with the clock `t` (ms). Returns the frame's own numbers (the counters go in the row).
  P.step = function (t, extra) {
    return runFrame(P.held.splice(0), t, extra);
  };
  // live mode (real time, the browser's own animation frames): every callback is timed as its own frame; callbacks of the same frame time are one row
  P.live = false;
  P.release = function () {
    P.hold = false;
    P.live = true;
    for (const cb of P.held.splice(0)) realRaf((t) => runFrame([cb], t));
  };
  function runFrame(cbs, t, extra) {
    const last = P.frames[P.frames.length - 1];
    if (P.live && last && last.t === t && !extra) {
      const b0 = now();
      for (const cb of cbs) {
        try {
          cb(t);
        } catch (e) {}
      }
      last.script += now() - b0;
      return last.script;
    }
    const row = { i: ++P.frame, t, phase: P.phase, snap: KEYS.map((k) => C[k]), heap: mem(), w0: now() };
    const rf0 = P.world?.renderer?.info?.render?.frame;
    const before = now();
    row.n = cbs.length;
    for (const cb of cbs) {
      try {
        cb(t);
      } catch (e) {
        (P.errors || (P.errors = [])).push(String(e && e.stack ? e.stack : e).slice(0, 400));
      }
    }
    row.script = now() - before;
    const rf1 = P.world?.renderer?.info?.render?.frame;
    row.drew = P.light
      ? rf1 !== undefined && rf0 !== undefined && rf1 > rf0
        ? 1
        : 0
      : C.draws - row.snap[0];
    row.w1 = now();
    row.ticks = P.ticks | 0;
    row.tk = P.tickAbs ? P.tickAbs() : 0;
    if (P.stageMs) {
      const o = {};
      for (const k in P.stageMs) if (P.stageMs[k]) o[k] = +P.stageMs[k].toFixed(2);
      row.stages = o;
    }
    P.ticks = 0;
    row.motion = motion();
    if (P.signature) row.sig = P.signature();
    if (extra) row.extra = extra;
    const inf = P.world?.renderer?.info;
    if (inf) {
      row.prog = inf.programs ? inf.programs.length : 0;
      row.tex = inf.memory.textures;
      row.geo = inf.memory.geometries;
      row.calls = inf.render.calls;
    }
    P.frames.push(row);
    return row.script;
  }
  P.close = function () {
    P.frames.push({
      i: ++P.frame,
      t: -1,
      phase: "end",
      snap: KEYS.map((k) => C[k]),
      heap: mem(),
      w0: now(),
      w1: now(),
      script: 0,
      n: 0,
      ticks: 0,
    });
    try {
      P.resources = performance
        .getEntriesByType("resource")
        .map((e) => ({
          name: e.name.replace(location.origin, "").slice(0, 100),
          start: +e.startTime.toFixed(1),
          end: +e.responseEnd.toFixed(1),
          size: e.transferSize || e.encodedBodySize || 0,
          type: e.initiatorType,
        }));
    } catch {}
    return {
      keys: KEYS,
      frames: P.frames,
      events: P.events,
      programs: P.programs,
      counts: P.counts,
      forced: Object.values(sigs),
      root: Object.values(rootSites),
      longTasks: P.longTasks,
      loafs: P.loafs,
      resources: P.resources,
      errors: P.errors || [],
      combosSeen: P.combosSeen,
      timeOrigin: performance.timeOrigin,
    };
  };
})();
