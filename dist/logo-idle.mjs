// The title logo's idle animation (the creator's, 24 December 2026: "very subtle movement, like water splashing and drops
// disappearing, a very subtle loop that will live in the main menu").
//
// The vector logo is cut into layers (marketing/steam/tools/logo/pieces.py -> assets/brand/logo-idle/*.webp, geometry in
// logo-idle-pieces.mjs). Laid back in order they ARE the still logo; each layer is moved by CSS with `transform` and `opacity`
// only (style.css, "The idle logo"), so the browser's compositor does the work: there is no script per frame here.
// Reduce motion (Settings, or the system's on Auto: `html.no-motion`, app.mjs applySettings) keeps the still logo.
// The same module lays the layers out for the trailer's film (marketing/steam/trailer/logo/).

const loops = [12, 6, 4, 3]; // every length divides 12 s, so a film of 12 s loops without a seam

// How each layer moves. Phases are negative delays, so the animation is already going when the page is first shown.
function plan(pieces) {
  const letterOrder = ["N1", "sign", "R1", "U1", "N2", "N3", "I1", "N4", "G1", "bang1"];
  const phase = (of) => {
    const i = letterOrder.indexOf(of);
    return i < 2 ? -(i * 2.6) : -((i - 2) * 0.55); // NO and the sign slower and apart; RUNNING! a wave, left to right
  };
  const tilts = { N1: -1, sign: 1, R1: -1, U1: 1, N2: -1, N3: 1, I1: -1, N4: 1, G1: -1, bang1: 1 };
  const plans = new Map();
  const slow = (of) => of === "N1" || of === "sign";
  for (const p of pieces) {
    const of = p.of;
    if (p.kind === "letter") {
      plans.set(p.name, {
        cls: "tsi-bob",
        v: {
          "--dur": `${slow(of) ? 12 : 6}s`,
          "--delay": `${phase(of)}s`,
          "--rise": slow(of) ? "0.9cqw" : "1.15cqw",
          "--tilt": `${0.9 * tilts[of]}deg`,
        },
      });
    } else if (p.kind === "crown") {
      const t = { sl: [6, 0], sr: [4, -1.5], sl2: [12, -4], sr2: [6, -2] }[p.side];
      plans.set(p.name, {
        cls: "tsi-swell",
        v: { "--dur": `${t[0]}s`, "--delay": `${t[1]}s`, "--grow": p.side.endsWith("2") ? "1.05" : "1.035" },
      });
    }
  }
  // three drops take turns to fly off and form again (one flight every four seconds); the rest only stay with their splash
  const flyers = ["sl-drop0", "sr-drop3", "sr2-drop1"];
  flyers.forEach((n, i) => {
    const p =
      pieces.find((q) => q.name === n) || pieces.find((q) => q.kind === "drop" && q.side === n.split("-")[0]);
    if (!p) return;
    const len = Math.hypot(p.fx, p.fy) || 1;
    const dx = (-p.fx / len) * 7,
      dy = (-p.fy / len) * 7;
    plans.set(p.name, {
      cls: "tsi-drop",
      v: {
        "--dur": "12s",
        "--delay": `${-i * 4}s`,
        "--dx": `${dx.toFixed(2)}cqw`,
        "--dy": `${dy.toFixed(2)}cqw`,
      },
    });
  });
  return plans;
}

// The one-shot: letters drop in and bounce, the sign slaps on last, a splash bursts and its drops rain down.
function introPlan(pieces) {
  const order = ["N1", "sign", "R1", "U1", "N2", "N3", "I1", "N4", "G1", "bang1"];
  const plans = new Map();
  for (const p of pieces) {
    const i = order.indexOf(p.of);
    if (p.kind === "letter" && p.of === "sign")
      plans.set(p.name, { cls: "tsi-slap", v: { "--delay": "0.72s" } });
    else if (p.kind === "letter") {
      const d = i < 1 ? 0 : 0.1 + (i - 2) * 0.07;
      plans.set(p.name, {
        cls: "tsi-in",
        v: { "--delay": `${d.toFixed(2)}s`, "--r0": `${i % 2 ? 9 : -9}deg` },
      });
    } else if (p.kind === "crown") plans.set(p.name, { cls: "tsi-burst", v: { "--delay": "0.78s" } });
    else if (p.kind === "drop") {
      const len = Math.hypot(p.fx, p.fy) || 1;
      plans.set(p.name, {
        cls: "tsi-rain",
        v: {
          "--delay": `${(0.8 + ((p.fx * 7 + p.fy * 3) % 5) * 0.025).toFixed(2)}s`,
          "--fx": `${p.fx.toFixed(2)}cqw`,
          "--fy": `${p.fy.toFixed(2)}cqw`,
          "--up": `${(10 + len / 8).toFixed(1)}cqw`,
        },
      });
    }
  }
  return plans;
}

const mk = (tag, cls) => Object.assign(document.createElement(tag), { className: cls });
function place(el, p) {
  el.style.cssText += `left:${p.x}%;top:${p.y}%;width:${p.w}%;height:${p.h}%;transform-origin:${p.ox}% ${p.oy}%;`;
}

/** Lays the layers into `host` (an empty element); resolves when every picture has decoded. mode: "idle" or "intro". */
export async function layIdle(host, { pieces, aspect, dir, mode = "idle", ext = null }) {
  host.style.setProperty("--ar", String(1 / aspect));
  const plans = (mode === "intro" ? introPlan : plan)(pieces);
  const groups = { splash: mk("div", "tsi-g"), key: mk("div", "tsi-g"), body: mk("div", "tsi-g") };
  const sign = mk("div", "tsi-sign");
  const base = pieces.find((p) => p.name === "sign-base");
  sign.style.transformOrigin = `${base.x + (base.w * base.ox) / 100}% ${base.y + (base.h * base.oy) / 100}%`;
  const imgs = [];
  for (const p of pieces) {
    const img = mk("img", "tsi");
    img.alt = "";
    img.draggable = false;
    img.decoding = "async";
    img.src = `${dir}/${ext ? p.file.replace(/\.\w+$/, ext) : p.file}`;
    place(img, p);
    if (p.kind === "sign") {
      // the sign's layers move together (the wrapper takes the sign's float); the runner and his whistle add a bounce of their own
      if (mode === "idle" && p.layer === "runner")
        apply(img, { cls: "tsi-run", v: { "--dur": "12s", "--delay": "-6.24s" } }, "50% 92%");
      if (mode === "idle" && p.layer === "whistle")
        apply(img, { cls: "tsi-whistle", v: { "--dur": "12s", "--delay": "-6.24s" } }, "92% 94%");
      sign.appendChild(img);
    } else {
      apply(img, plans.get(p.name), null);
      if (p.group === "key" && p.of === "sign") img.style.transformOrigin = sign.style.transformOrigin;
      groups[p.group].appendChild(img);
    }
    imgs.push(img);
  }
  if (sign.children.length) {
    apply(sign, plans.get("key-sign"));
    groups.body.appendChild(sign);
  }
  host.replaceChildren(groups.splash, groups.key, groups.body);
  await Promise.all(imgs.map((i) => i.decode().catch(() => {})));
}

function apply(el, pl, origin) {
  if (!pl) return;
  el.classList.add(pl.cls);
  for (const [k, v] of Object.entries(pl.v)) el.style.setProperty(k, v);
  if (origin) el.style.transformOrigin = origin;
}

/** The menu's logo: starts once the layers have decoded, swaps the still for them, and goes back to the still on Reduce motion. */
export function installLogoIdle() {
  const brand = document.querySelector(".ts-brand");
  const still = brand?.querySelector(".ts-logo");
  if (!brand || !still) return;
  const root = document.documentElement;
  const reduced = () => root.classList.contains("no-motion");
  let host = null;
  let loading = false;
  const show = (on) => {
    brand.classList.toggle("idle-on", on);
    host?.classList.toggle("run", on);
  };
  const start = async () => {
    if (reduced() || loading) return;
    if (host) return show(true);
    loading = true;
    try {
      const m = await import("./logo-idle-pieces.mjs");
      const h = mk("div", "ts-idle");
      h.setAttribute("aria-hidden", "true");
      await layIdle(h, { pieces: m.PIECES, aspect: m.ASPECT, dir: "assets/brand/logo-idle" });
      brand.appendChild(h);
      host = h;
      show(!reduced());
    } catch (e) {
      // the still logo stays
    }
    loading = false;
  };
  new MutationObserver(() => (reduced() ? show(false) : start())).observe(root, {
    attributes: true,
    attributeFilter: ["class"],
  });
  setTimeout(start, 1200); // after the settings have been read (applySettings sets `no-motion`)
}
