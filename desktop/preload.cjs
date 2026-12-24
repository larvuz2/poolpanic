"use strict";
// Runs in the game's window before its own scripts, with no Node in it (the window is sandboxed): it asks the main process for
// what the game may know, puts the saved progress back into localStorage before the game reads it, keeps a copy of that
// progress in a plain file (so Steam Cloud can sync it), and gives the game one small object, `window.desktop`.
const { contextBridge, ipcRenderer, webFrame } = require("electron");

const boot = ipcRenderer.sendSync("desktop:boot");

// ---- the saved progress ----------------------------------------------------------------------------------------------------
const snapshot = () => {
  const values = {};
  for (const key of boot.saveKeys) {
    try {
      const value = localStorage.getItem(key);
      if (value !== null) values[key] = value;
    } catch {}
  }
  return values;
};
const same = (a, b) => boot.saveKeys.every((key) => (a[key] ?? null) === (b[key] ?? null));

// Whose progress the page's own storage holds: whoever played last. When this start is another account's, the progress keys go first, so that one
// account never continues another's run (a fresh player gets nothing, or what that account's own file holds). The machine's settings stay.
// A storage with no owner yet (an install from before accounts) is taken as this account's: its progress is what the file will be made from.
try {
  const owner = localStorage.getItem(boot.ownerKey);
  if (owner !== null && owner !== boot.owner)
    for (const key of boot.progressKeys) localStorage.removeItem(key);
  if (owner !== boot.owner) localStorage.setItem(boot.ownerKey, boot.owner);
} catch {}
// The file is the truth when there is one: a newer one may have come down from the cloud while the game was closed.
// (When the file was damaged and the one before it is used, that older copy only fills keys that are missing: it never overwrites a value.)
const restore = (values, older) => {
  if (!values) return;
  for (const [key, value] of Object.entries(values)) {
    try {
      if (older && localStorage.getItem(key) !== null) continue;
      localStorage.setItem(key, value);
    } catch {}
  }
};
restore(boot.saves, boot.savesOlder);
restore(boot.machine, boot.machineOlder);
let saved = snapshot();
// (a file that does not exist yet is made from what the page holds at the first look, not only after the next change)
if (!boot.saves || !boot.machine) saved = {};
// (looked at every two seconds, when the page has a moment: a read of a dozen keys is cheap, but it is not made inside a frame of a
// shift; a change waits a second at most, 24 December 2026. The window's own `pagehide` copy below is what a closing window keeps.)
const look = () => {
  const now = snapshot();
  if (same(now, saved)) return;
  saved = now;
  ipcRenderer.send("desktop:save", now);
};
setInterval(
  () => (typeof requestIdleCallback === "function" ? requestIdleCallback(look, { timeout: 1000 }) : look()),
  2000,
);
// The main process asks for a last copy before QUIT or the window's X closes anything (main.cjs `leave`): the answer is what the page holds now.
ipcRenderer.on("desktop:flush", () => ipcRenderer.send("desktop:flush-reply", snapshot()));
// A last copy as the window goes (the game may have changed something since the last look).
window.addEventListener("pagehide", () => {
  const now = snapshot();
  if (!same(now, saved)) ipcRenderer.sendSync("desktop:save-now", now);
});

// ---- what the game sees ----------------------------------------------------------------------------------------------------
// Calls into Steam are fire and forget: the game never waits for Steam, and with no Steam they do nothing.
const steam = Object.freeze({
  available: !!boot.steam.available,
  name: boot.steam.name || null,
  reason: String(boot.steam.reason || "").slice(0, 200),
  onDeck: !!boot.steam.deck,
  unlock: (id) => ipcRenderer.send("steam:unlock", String(id)),
  setStat: (name, value) => ipcRenderer.send("steam:stat", String(name), Number(value)),
  richPresence: (text) => ipcRenderer.send("steam:presence", String(text)),
  // Online co-op (dist/steam-net.mjs): a friends-only lobby, the invite overlay, messages over Steam's relayed P2P. Events come
  // back as (type, ...args): "message" (from, msg), "joined"/"left" (steam id), "join-request" (lobby id).
  net: Object.freeze({
    host: (data) => ipcRenderer.invoke("steam:net-host", data || {}),
    join: (lobby) => ipcRenderer.invoke("steam:net-join", String(lobby)),
    info: () => ipcRenderer.invoke("steam:net-info"),
    pending: () => ipcRenderer.invoke("steam:net-pending"),
    send: (to, msg) => ipcRenderer.send("steam:net-send", String(to), msg),
    leave: () => ipcRenderer.send("steam:net-leave"),
    invite: () => ipcRenderer.send("steam:net-invite"),
    joinable: (on) => ipcRenderer.send("steam:net-joinable", !!on),
    onEvent: (fn) => ipcRenderer.on("steam:net", (_event, type, ...args) => fn(type, ...args)),
  }),
});

contextBridge.exposeInMainWorld(
  "desktop",
  Object.freeze({
    platform: boot.platform,
    version: boot.version,
    // Words for the crash dialog ("how to reach support"): dist/channel.mjs `supportLine`.
    support: String(boot.support || ""),
    // Why the window's page was started again, when the one before it died ("crashed", "oom"); null on an ordinary start.
    crashed: boot.crashed ? String(boot.crashed) : null,
    // Whether this build offers online co-op (a Steam build only when steam.config.json says so): dist/channel.mjs `coopEnabled`.
    coop: !!boot.coop,
    steam,
    // Only a tester build can post the game's log (desktop/main.cjs says where to; the page cannot choose).
    tester: !!boot.tester,
    ...(boot.tester && { sendReport: (text) => ipcRenderer.invoke("desktop:report", String(text)) }),
    // How many times as big the interface is drawn now (main.cjs fitPage): the 3D picture keeps its own pixels by it (dist/gfx.mjs).
    zoom: () => webFrame.getZoomFactor(),
    toggleFullscreen: () => ipcRenderer.send("desktop:fullscreen"),
    isFullscreen: () => !!ipcRenderer.sendSync("desktop:is-fullscreen"),
    onFullscreenChange: (fn) => ipcRenderer.on("desktop:fullscreen-changed", (_event, on) => fn(!!on)),
    quit: () => ipcRenderer.send("desktop:quit"),
    openExternal: (url) => ipcRenderer.send("desktop:open", String(url)),
  }),
);
