// The tester's toolkit (plain Node 22, no dependency). Starts a packed No Running! the way a player's machine does, drives it with real input
// where the system allows it (Windows: SendInput through input.ps1), reads the page through the app's own window (Chromium's remote debugging
// port, a command-line switch the app does not close), and writes pictures, texts and a result.json. It changes nothing in the game.
import { spawn, spawnSync } from "node:child_process";
import { createInterface } from "node:readline";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
  readdirSync,
  statSync,
  rmSync,
} from "node:fs";
import { tmpdir, platform } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const WIN = process.platform === "win32";
export const HERE = dirname(fileURLToPath(import.meta.url));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const now = () => Date.now();

// Words a player must never read (the brief): web, browser, preview, test, build tool, tester, debug, TODO, and the old name.
export const BANNED = [
  /\bbrowser\b/i,
  /\bweb ?(page|site|app)\b/i,
  /\bpreview\b/i,
  /\btest(er|ing)?\b/i,
  /\bdebug/i,
  /\btodo\b/i,
  /\blorem\b/i,
  /\bplaceholder\b/i,
  /\bnetlify\b/i,
  /\bgithub\b/i,
  /\bpool panic\b/i,
  /\bpoolpanic\b/i,
  /\bundefined\b/,
  /\bNaN\b/,
  /\[object /,
  /\bplaytest/i,
  /\bdev mode\b/i,
  /\bchrome\b/i,
  /\belectron\b/i,
  /\bsafari\b/i,
  /\bipad\b/i,
  /\bclaude\b/i,
];

export function findApp(dir) {
  const app = [join(dir, "resources", "app")].find((d) => existsSync(join(d, "main.cjs")));
  if (!app) throw new Error("not a packed app folder: " + dir);
  const slug =
    (readFileSync(join(app, "game", "name.mjs"), "utf8").match(/GAME_SLUG\s*=\s*"([^"]+)"/) || [])[1] ||
    "NoRunning";
  const exe = [join(dir, slug + ".exe"), join(dir, slug)].find(existsSync);
  if (!exe) throw new Error("no executable in " + dir);
  return { app, slug, exe };
}

// ---- the hands: real input on Windows, the page's own events elsewhere (a dry run on Linux) -------------------------------------------
class Hands {
  constructor(game) {
    this.game = game;
    this.queue = Promise.resolve();
    if (WIN) {
      this.ps = spawn(
        "powershell.exe",
        ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", join(HERE, "input.ps1")],
        { stdio: ["pipe", "pipe", "pipe"] },
      );
      this.rl = createInterface({ input: this.ps.stdout });
      this.waiting = [];
      this.rl.on("line", (l) => (l === "READY" ? (this.ready = true) : this.waiting.shift()?.(l)));
      this.ps.stderr.on("data", (d) => (this.err = (this.err || "") + d));
    }
  }
  async cmd(line, timeout = 30000) {
    if (!WIN) throw new Error("no hands");
    const run = async () => {
      for (let i = 0; i < 100 && !this.ready; i++) await sleep(200);
      return new Promise((res, rej) => {
        const t = setTimeout(
          () => rej(new Error("input helper silent: " + line + " " + (this.err || ""))),
          timeout,
        );
        this.waiting.push((l) => (clearTimeout(t), res(l)));
        this.ps.stdin.write(line + "\n");
      });
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => {});
    const reply = await p;
    if (reply.startsWith("ERR")) throw new Error(`${line}: ${reply}`);
    return reply;
  }
  close() {
    try {
      this.ps?.stdin.write("quit\n");
      this.ps?.kill();
    } catch {}
  }
}

// ---- a minimal DevTools-protocol client over Node's own WebSocket -------------------------------------------------------------------
class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.events = [];
    this.listeners = [];
    ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.method) for (const l of this.listeners) l(d.method, d.params || {});
      if (d.method) {
        const a = d.params || {};
        let line = null;
        if (d.method === "Runtime.consoleAPICalled") {
          if (["error", "warning", "assert"].includes(a.type))
            line =
              `console.${a.type}: ` +
              (a.args || [])
                .map((x) => x.value ?? x.description ?? "")
                .join(" ")
                .slice(0, 300);
        } else if (d.method === "Runtime.exceptionThrown")
          line =
            "EXCEPTION: " +
            (a.exceptionDetails?.exception?.description || a.exceptionDetails?.text || "").slice(0, 400);
        else if (d.method === "Log.entryAdded")
          line = `log.${a.entry.level}: ${a.entry.text} ${a.entry.url || ""}`.slice(0, 300);
        else if (d.method === "Page.frameNavigated" && !a.frame.parentId) line = "NAVIGATED " + a.frame.url;
        else if (d.method === "Inspector.targetCrashed") line = "TARGET CRASHED";
        if (line && this.events.length < 800)
          this.events.push(`[${new Date().toISOString().slice(11, 19)}] ` + line);
      }
      if (d.id && this.pending.has(d.id)) {
        const p = this.pending.get(d.id);
        this.pending.delete(d.id);
        d.error ? p.rej(new Error(d.error.message)) : p.res(d.result);
      }
    };
    ws.onclose = () => {
      for (const p of this.pending.values()) p.rej(new Error("window closed"));
      this.pending.clear();
      this.closed = true;
    };
  }
  send(method, params = {}, timeout = 90000) {
    return new Promise((res, rej) => {
      const id = ++this.id;
      const t = setTimeout(() => {
        this.pending.delete(id);
        rej(new Error("no answer to " + method));
      }, timeout);
      this.pending.set(id, { res: (v) => (clearTimeout(t), res(v)), rej: (e) => (clearTimeout(t), rej(e)) });
      try {
        this.ws.send(JSON.stringify({ id, method, params }));
      } catch (e) {
        clearTimeout(t);
        rej(e);
      }
    });
  }
  async eval(expression, timeout) {
    const r = await this.send(
      "Runtime.evaluate",
      { expression, returnByValue: true, awaitPromise: true },
      timeout,
    );
    if (r.exceptionDetails)
      throw new Error("page: " + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    return r.result.value;
  }
}

export class Game {
  // opts: dir (packed folder), data (data folder or null for the real %APPDATA%), env, args, port, out (result folder), label
  constructor(opts) {
    this.o = { port: 9400 + Math.floor(Math.random() * 400), env: {}, args: [], ...opts };
    this.out = opts.out;
    mkdirSync(this.out, { recursive: true });
    this.found = findApp(opts.dir);
    this.hands = new Hands(this);
    this.pics = [];
    this.notes = [];
    this.t0 = now();
  }
  note(s) {
    const line = `[${((now() - this.t0) / 1000).toFixed(0)}s] ${s}`;
    this.notes.push(line);
    console.log(line);
  }
  get dataDir() {
    return (
      this.o.data || join(process.env.APPDATA || join(process.env.HOME || ".", ".config"), this.found.slug)
    );
  }
  get logFile() {
    return join(this.dataDir, "logs", "main.log");
  }
  readLog() {
    try {
      return readFileSync(this.logFile, "utf8");
    } catch {
      return "";
    }
  }
  readSaves() {
    try {
      return JSON.parse(readFileSync(join(this.dataDir, "saves", "local", "progress.json"), "utf8"));
    } catch {
      return null;
    }
  }

  async start({ wait = true } = {}) {
    const env = {
      ...process.env,
      POOLPANIC_SOFTWARE_GL: "1",
      SteamAppId: "480",
      SteamGameId: "480",
      ...this.o.env,
    };
    delete env.ELECTRON_RUN_AS_NODE;
    if (this.o.data) env.POOLPANIC_DATA = this.o.data;
    else delete env.POOLPANIC_DATA;
    const args = [
      `--remote-debugging-port=${this.o.port}`,
      "--remote-allow-origins=*",
      ...(WIN ? [] : ["--no-sandbox"]),
      ...this.o.args,
    ];
    this.child = spawn(this.found.exe, args, { env, stdio: ["ignore", "pipe", "pipe"] });
    this.output = "";
    this.child.stdout.on("data", (d) => (this.output += d));
    this.child.stderr.on("data", (d) => (this.output += d));
    this.exited = null;
    this.child.on("exit", (code, signal) => (this.exited = { code, signal, at: now() }));
    this.note(`started pid ${this.child.pid}`);
    if (wait) await this.attach();
    return this;
  }
  async attach(timeout = 120000) {
    const end = now() + timeout;
    while (now() < end && !this.exited) {
      try {
        const list = await (await fetch(`http://127.0.0.1:${this.o.port}/json`)).json();
        const page = list.find((t) => t.type === "page" && /^app:/.test(t.url));
        if (page) {
          const ws = new WebSocket(page.webSocketDebuggerUrl);
          await new Promise((res, rej) => {
            ws.onopen = res;
            ws.onerror = () => rej(new Error("ws"));
          });
          this.cdp = new Cdp(ws);
          await this.cdp.send("Page.enable");
          await this.cdp.send("Runtime.enable").catch(() => {});
          await this.cdp.send("Log.enable").catch(() => {});
          await this.cdp.send("Inspector.enable").catch(() => {});
          return;
        }
      } catch {}
      await sleep(500);
    }
    throw new Error(
      this.exited ? "the app exited at start " + JSON.stringify(this.exited) : "the page never came up",
    );
  }
  alive() {
    return !this.exited && !this.cdp?.closed;
  }
  eval(code, timeout) {
    return this.cdp.eval(code, timeout);
  }

  // geometry: the page's CSS pixels to screen pixels (client origin plus a scale taken from the real client size)
  async geometry() {
    const v = await this.eval(`({w:innerWidth,h:innerHeight,dpr:devicePixelRatio})`);
    if (!WIN) return { x: 0, y: 0, s: 1, ...v };
    const r = (await this.hands.cmd(`client ${this.child.pid}`)).split(" ");
    const x = +r[1],
      y = +r[2],
      cw = +r[3],
      ch = +r[4];
    return { x, y, cw, ch, s: cw / v.w, ...v, raw: r.slice(5).join(" ") };
  }
  async rect(selector) {
    return this
      .eval(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)return null;const r=e.getBoundingClientRect(),c=getComputedStyle(e);
      if(e.hidden||r.width<1||r.height<1||c.visibility==='hidden'||c.display==='none'||+c.opacity===0)return null;return{x:r.x,y:r.y,w:r.width,h:r.height}})()`);
  }
  async visible(selector) {
    return !!(await this.rect(selector));
  }
  async waitFor(selector, timeout = 60000, what) {
    const end = now() + timeout;
    while (now() < end) {
      if (!this.alive()) throw new Error("the app is gone while waiting for " + (what || selector));
      if (await this.visible(selector).catch(() => false)) return true;
      await sleep(500);
    }
    throw new Error("timed out waiting for " + (what || selector));
  }
  // a real click on the middle of a page element (CSS px -> screen px)
  async click(selector, opts = {}) {
    const r = await this.rect(selector);
    if (!r) throw new Error("nothing to click: " + selector);
    return this.clickAt(r.x + r.w / 2, r.y + r.h / 2, opts);
  }
  // a real click on the smallest visible element whose own text matches (a button's words, wherever it sits)
  async clickText(re, opts = {}) {
    const src = re.source,
      fl = re.flags;
    const r = await this
      .eval(`(()=>{const re=new RegExp(${JSON.stringify(src)},${JSON.stringify(fl)});let best=null;
      for(const e of document.querySelectorAll('button,[role=button],a')){const t=(e.innerText||'').trim();if(!re.test(t))continue;const r=e.getBoundingClientRect(),c=getComputedStyle(e);
        if(e.hidden||r.width<2||r.height<2||c.visibility==='hidden'||c.display==='none')continue;if(!best||r.width*r.height<best.a)best={x:r.x+r.width/2,y:r.y+r.height/2,a:r.width*r.height,t}}
      return best})()`);
    if (!r) return false;
    await this.clickAt(r.x, r.y, opts);
    return r.t;
  }
  async fps(seconds = 5) {
    return this.eval(
      `new Promise(r=>{let n=0;const t0=performance.now();const f=()=>{n++;performance.now()-t0<${seconds * 1000}?requestAnimationFrame(f):r(+(n/${seconds}).toFixed(2))};requestAnimationFrame(f)})`,
      120000,
    );
  }

  // ---- round 2: the drawing switched off, and a hand on the running shift (no change in the build) ----------------------------------------
  // Draw calls return at once unless globalThis.__qaDraw is true; everything else (page, clock, simulation, saves, sound) stays real. So do the
  // picture pipeline's copies and clears of whole surfaces: in software they alone cost 200 ms a frame, and the clock ran at a quarter of its speed.
  async drawOff() {
    const src = `(()=>{if(globalThis.__qaWrapped)return;globalThis.__qaWrapped=true;globalThis.__qaDraw=false;
      const names=['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements','blitFramebuffer','clear','clearBufferfv','clearBufferiv','clearBufferuiv','clearBufferfi'];
      for(const C of [globalThis.WebGL2RenderingContext,globalThis.WebGLRenderingContext]){if(!C)continue;for(const f of names){const o=C.prototype[f];if(!o)continue;C.prototype[f]=function(...a){return globalThis.__qaDraw?o.apply(this,a):undefined}}}
      const ge=WebGL2RenderingContext.prototype.getExtension;
      WebGL2RenderingContext.prototype.getExtension=function(n){const e=ge.call(this,n);if(e&&/multi_draw/.test(String(n))&&!e.__qa){let o=e;const seen=new Set();while(o&&o!==Object.prototype){for(const k of Object.getOwnPropertyNames(o)){if(/^multiDraw/.test(k)&&!seen.has(k)){seen.add(k);const f=e[k];if(typeof f==='function')e[k]=function(...a){return globalThis.__qaDraw?f.apply(this,a):undefined}}}o=Object.getPrototypeOf(o)}e.__qa=true}return e};
    })()`;
    await this.cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: src });
    await this.eval(src);
    this.drawIsOff = true;
  }
  // The running module's variables through the debugger: stop in the first line of frame(), read them with getters, let it go.
  async reach() {
    const cdp = this.cdp;
    const text = await this.eval("fetch('/app.mjs').then(r=>r.text())", 60000);
    const idx = text.split("\n").findIndex((l) => /^function frame\(t\) \{/.test(l));
    if (idx < 0) throw new Error("function frame(t) not found in app.mjs");
    await cdp.send("Debugger.enable");
    const paused = new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error("the debugger never paused in frame()")), 90000);
      cdp.listeners.push((m, p) => {
        if (m === "Debugger.paused" && !this._got) {
          clearTimeout(t);
          res(p);
        }
      });
    });
    const bp = await cdp.send("Debugger.setBreakpointByUrl", { urlRegex: "app\\.mjs$", lineNumber: idx + 1 });
    const p = await paused;
    this._got = true;
    const r = await cdp.send("Debugger.evaluateOnCallFrame", {
      callFrameId: p.callFrames[0].callFrameId,
      expression:
        "globalThis.__qa = { get sim(){return sim}, get mode(){return mode}, get world(){return world}, get week(){return weekUi}, get audio(){return audio} }; 1",
    });
    await cdp.send("Debugger.removeBreakpoint", { breakpointId: bp.breakpointId });
    await cdp.send("Debugger.resume");
    await cdp.send("Debugger.disable");
    this._got = false;
    if (r.exceptionDetails) throw new Error("reach: " + JSON.stringify(r.exceptionDetails).slice(0, 300));
    return true;
  }
  // A picture with the drawing on for four frames
  async pic(name, opts = {}) {
    if (this.drawIsOff)
      await this.eval(
        `globalThis.__qaDraw=true;new Promise(r=>{let n=0;const f=()=>{++n>=4?r():requestAnimationFrame(f)};requestAnimationFrame(f)})`,
        180000,
      ).catch(() => {});
    const f = await this.shot(name, opts);
    if (this.drawIsOff) await this.eval("globalThis.__qaDraw=false").catch(() => {});
    return f;
  }
  // The page's own sorter (NOT the coach bot): sends each waiting guest to a lane by their skill, in the pools that have plain lanes
  async sorter(on = true) {
    await this
      .eval(`(()=>{clearInterval(globalThis.__qaSort);if(!${on})return;globalThis.__qaSort=setInterval(()=>{try{const q=globalThis.__qa;if(!q||q.mode!=='playing')return;const s=q.sim;const v=s.venue;
      if(v.roof||v.onsen||v.dive||v.river||v.waves||v.cruise)return;
      for(const p of s.people.filter(p=>p.status==='queue'&&!(p.finsFirst&&!p.hasFins))){s.select(p.id);
        if(v.kids){s.assign(s.poolLane());}else if(v.class){s.assign([...s.lanes.keys()].sort((a,b)=>s.occupancy(a)-s.occupancy(b))[0]);}
        else{const n=s.lanes.length;const five=n>=5;const m=five?{beginner:0,aqua:1,intermediate:2,advanced:Math.min(4,n-1)}:{beginner:0,aqua:0,intermediate:1,advanced:n-1};s.assign(Math.min(n-1,m[p.type]??0));}}
      s.selected=null}catch(e){globalThis.__qaSortErr=String(e)}},400)})()`);
  }
  async rate(seconds = 10) {
    // (wait until two animation frames in a row come within 40 ms, 30 s at most: a picture taken just before leaves the software renderer busy)
    await this.eval(
      `new Promise(r=>{let last=0,ok=0;const t0=performance.now();const f=t=>{if(last&&t-last<40)ok++;else ok=0;last=t;if(ok>=2||performance.now()-t0>30000)r();else requestAnimationFrame(f)};requestAnimationFrame(f)})`,
      60000,
    ).catch(() => {});
    return this.eval(
      `new Promise(r=>{const q=globalThis.__qa;const t0=performance.now(),s0=q?.sim?.time??0;let n=0;const f=()=>{n++;if(performance.now()-t0<${seconds * 1000})requestAnimationFrame(f);else r({fps:+(n/${seconds}).toFixed(1),simSeconds:+((q?.sim?.time??0)-s0).toFixed(2),wallSeconds:+((performance.now()-t0)/1000).toFixed(2)})};requestAnimationFrame(f)})`,
      120000,
    );
  }
  async mem() {
    return this
      .eval(`(()=>{const q=globalThis.__qa;const m=performance.memory||{};let info=null;try{const r=q.world.renderer||q.world.scene?.renderer;info=r?.info?{geometries:r.info.memory.geometries,textures:r.info.memory.textures,programs:r.info.programs?.length}:null}catch(e){}
      return {heapMB:+(m.usedJSHeapSize/1048576||0).toFixed(1),info}})()`);
  }
  async state() {
    return this.eval(
      `(()=>{const q=globalThis.__qa;if(!q)return null;try{const s=q.sim;return {mode:q.mode,time:+(s?.time??0).toFixed(1),status:s?.status,score:s?.score,level:s?.level,people:s?.people?.length}}catch(e){return {err:String(e)}}})()`,
    );
  }
  async clickAt(cx, cy, opts = {}) {
    if (WIN) {
      const g = await this.geometry();
      await this.hands.cmd(
        `click ${Math.round(g.x + cx * g.s)} ${Math.round(g.y + cy * g.s)}${opts.button ? " " + opts.button : ""}`,
      );
    } else {
      const button = opts.button === "right" ? "right" : "left";
      await this.cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: cx, y: cy });
      await this.cdp.send("Input.dispatchMouseEvent", {
        type: "mousePressed",
        x: cx,
        y: cy,
        button,
        clickCount: 1,
      });
      await this.cdp.send("Input.dispatchMouseEvent", {
        type: "mouseReleased",
        x: cx,
        y: cy,
        button,
        clickCount: 1,
      });
    }
    await sleep(opts.after ?? 400);
  }
  async key(spec, hold = 0) {
    if (WIN) {
      if (!this.noFocus) await this.hands.cmd(`focus ${this.child.pid}`).catch(() => {});
      await this.hands.cmd(`key ${spec} ${hold}`);
    } else {
      const parts = spec.split("+"),
        k = parts.pop();
      const mods =
        (parts.includes("ctrl") ? 2 : 0) |
        (parts.includes("alt") ? 1 : 0) |
        (parts.includes("shift") ? 8 : 0);
      const map = { ESC: "Escape", ENTER: "Enter", TAB: "Tab", SPACE: " " };
      const key =
        map[k.toUpperCase()] || (/^F\d+$/i.test(k) ? k.toUpperCase() : k.length === 1 ? k.toLowerCase() : k);
      await this.cdp.send("Input.dispatchKeyEvent", {
        type: "rawKeyDown",
        key,
        code: key,
        modifiers: mods,
        windowsVirtualKeyCode: key.length === 1 ? key.toUpperCase().charCodeAt(0) : 0,
      });
      await sleep(hold || 40);
      await this.cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key, code: key, modifiers: mods });
    }
    await sleep(350);
  }
  async focus() {
    if (WIN) await this.hands.cmd(`focus ${this.child.pid}`);
  }

  // pictures: the page's own picture (always: the window's software-drawn surface is not seen by a screen grab on a machine with no graphics
  // card), and with `screen: true` also a grab of the real screen where the window is, to see the window's frame and anything outside the page
  async shot(name, { screen = false } = {}) {
    const file = join(this.out, `${name}.png`);
    mkdirSync(dirname(file), { recursive: true });
    try {
      const r = await this.cdp.send("Page.captureScreenshot", { format: "png" }, 60000);
      writeFileSync(file, Buffer.from(r.data, "base64"));
      this.pics.push(name);
      if (WIN && screen) await this.hands.cmd(`shot ${join(this.out, `${name}.screen.png`)}`);
    } catch (e) {
      this.note(`picture ${name} failed: ${e.message}`);
    }
    return file;
  }
  async windowState() {
    try {
      const v = await (await fetch(`http://127.0.0.1:${this.o.port}/json/version`)).json();
      const list = await (await fetch(`http://127.0.0.1:${this.o.port}/json`)).json();
      const page = list.find((t) => t.type === "page" && /^app:/.test(t.url));
      const ws = new WebSocket(v.webSocketDebuggerUrl);
      await new Promise((res, rej) => {
        ws.onopen = res;
        ws.onerror = () => rej(new Error("ws"));
      });
      const c = new Cdp(ws);
      const w = await c.send("Browser.getWindowForTarget", { targetId: page.id });
      ws.close();
      return w.bounds;
    } catch (e) {
      return { error: e.message };
    }
  }

  // what the page says right now: every visible text, per element, the visible buttons and whether any is outside the view or overlapped
  async texts() {
    return this.eval(`(()=>{
      const out={text:document.body.innerText.replace(/\\n{2,}/g,'\\n').trim(),buttons:[],outside:[],overlaps:[],w:innerWidth,h:innerHeight};
      const vis=(e)=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);if(e.hidden||r.width<2||r.height<2||c.visibility==='hidden'||c.display==='none'||+c.opacity<0.05)return null;
        for(let p=e.parentElement;p;p=p.parentElement){const pc=getComputedStyle(p);if(p.hidden||pc.display==='none'||pc.visibility==='hidden'||+pc.opacity<0.05)return null}return r};
      const D=[...document.querySelectorAll('dialog[open]')].pop();for(const b of document.querySelectorAll('button,[role=button],a[href],input,select')){if(D&&!D.contains(b))continue;const r=vis(b);if(!r)continue;
        const label=(b.innerText||b.value||b.getAttribute('aria-label')||b.title||b.id||'').trim().replace(/\\s+/g,' ').slice(0,60);
        out.buttons.push({id:b.id||'',label,x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)});
        if(r.left<-1||r.top<-1||r.right>innerWidth+1||r.bottom>innerHeight+1)out.outside.push({id:b.id||'',label,x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)})}
      const bs=out.buttons;for(let i=0;i<bs.length;i++)for(let j=i+1;j<bs.length;j++){const a=bs[i],b=bs[j];
        const ox=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x),oy=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);
        if(ox>6&&oy>6&&!document.querySelector('#'+CSS.escape(a.id||'x'))?.contains(document.querySelector('#'+CSS.escape(b.id||'y'))))out.overlaps.push([a.label||a.id,b.label||b.id,ox,oy])}
      return out})()`);
  }
  bannedIn(text) {
    return BANNED.filter((re) => re.test(text)).map((re) => re.source);
  }

  // leaving
  async quit(how = "close", timeout = 20000) {
    if (this.exited) return this.exited;
    if (how === "kill") {
      if (WIN) spawnSync("taskkill", ["/PID", String(this.child.pid), "/T", "/F"]);
      else this.child.kill("SIGKILL");
    } else if (how === "close") {
      if (WIN) await this.hands.cmd(`close ${this.child.pid}`).catch(() => {});
      else this.child.kill("SIGTERM");
    } else if (how === "altf4") await this.key("alt+F4");
    const end = now() + timeout;
    while (!this.exited && now() < end) await sleep(300);
    if (!this.exited) {
      this.note("did not leave in " + timeout / 1000 + " s: killing it");
      if (WIN) spawnSync("taskkill", ["/PID", String(this.child.pid), "/T", "/F"]);
      else this.child.kill("SIGKILL");
      await sleep(1000);
      return { stuck: true, ...(this.exited || {}) };
    }
    return this.exited;
  }
  saveEvents() {
    try {
      writeFileSync(join(this.out, "page-events.txt"), (this.cdp?.events || []).join("\n"));
      writeFileSync(join(this.out, "main.log"), this.readLog());
    } catch {}
  }
  async finish() {
    this.saveEvents();
    try {
      await this.quit("kill", 5000);
    } catch {}
    this.hands.close();
  }
}

export function newDataDir(tag = "data") {
  return mkdtempSync(join(tmpdir(), `qa-${tag}-`));
}

// A scenario's outcome: checks (each a pass or a fail with proof), findings (what Valve would send it back for, by severity), pictures, timing.
export class Report {
  constructor(id, title) {
    this.id = id;
    this.title = title;
    this.checks = [];
    this.findings = [];
    this.t0 = now();
    this.data = {};
  }
  check(name, ok, proof = "") {
    this.checks.push({ name, ok: !!ok, proof: String(proof).slice(0, 600) });
    console.log(`${ok ? "PASS" : "FAIL"} ${name}${proof ? " :: " + String(proof).slice(0, 200) : ""}`);
    return !!ok;
  }
  find(severity, text, proof = "") {
    this.findings.push({ severity, text, proof: String(proof).slice(0, 800) });
    console.log(`FINDING[${severity}] ${text}`);
  }
  done(game) {
    const result = {
      id: this.id,
      title: this.title,
      ok: this.checks.every((c) => c.ok) && !this.findings.some((f) => f.severity === "reject"),
      seconds: Math.round((now() - this.t0) / 1000),
      checks: this.checks,
      findings: this.findings,
      data: this.data,
      notes: game?.notes?.slice(-400) || [],
      pictures: game?.pics || [],
      platform: process.platform,
    };
    writeFileSync(join(game?.out || ".", "result.json"), JSON.stringify(result, null, 2));
    return result;
  }
}

// the app's own log: lines that mean something went wrong
export const BAD_LOG = [
  /UNCAUGHT EXCEPTION/,
  /UNHANDLED REJECTION/,
  /process is gone/,
  /failed to load/,
  /A process of the app is gone/,
  /console: .*(Uncaught|TypeError|ReferenceError|SyntaxError|Failed to load|404|ERR_)/i,
  /not responding/,
];
export function badLines(log) {
  return log.split("\n").filter((l) => BAD_LOG.some((re) => re.test(l)));
}
