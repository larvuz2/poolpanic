import { AUDIO_FILES, SFX, sfxUrl } from "./audio-files.mjs";
import { DiscoMusic } from "./music.mjs";
import { flickerTicks } from "./flicker.mjs";
import {
  BUSES,
  SNAPSHOTS,
  SNAPSHOT_FADE,
  DUCKS,
  DUCK_ATTACK,
  DUCK_RELEASE,
  dbToGain,
  limitFor,
  VOICE_CAP,
  placement,
  ROOMS,
  venueSound,
  swimmersLevel,
  stepSurface,
  stride,
  stepGain,
  RUN_SPEED,
  voiceOf,
  VOCALS,
  VOCAL_GAP,
  impulse,
  INCIDENT_SOUNDS,
} from "./sound-mix.mjs";

// The menu's recordings (ElevenLabs Music and Sound Effects, 20 October 2026; see assets/audio/README.md).
// The menu's stage's sounds (2 January 2027): the recording's key (audio-files.mjs SFX) and a synthesised stand-in for each.
const MENU_THINGS = {
  fly: ["menu-fly", (a, t) => a.tone(210, t, 1.6, 0.025, "sawtooth", 240)],
  clap: ["menu-clap", (a, t) => a.noise(t, 0.07, 0.16, 900)],
  rustle: ["menu-rustle", (a, t) => a.noise(t, 0.7, 0.04, 2800)],
  plop: ["menu-plop", (a, t) => a.tone(420, t, 0.12, 0.08, "sine", 900)],
  mop: [
    "menu-mop",
    (a, t) => (a.noise(t, 0.3, 0.03, 1500), a.tone(190, t + 0.35, 0.12, 0.12, "triangle", 90)),
  ],
  bucket: [
    "menu-bucket",
    (a, t) => (a.tone(520, t, 0.4, 0.05, "triangle", 470), a.noise(t, 0.5, 0.03, 1200)),
  ],
  clock: ["menu-clock", (a, t) => (a.noise(t, 0.9, 0.02, 5000), a.tone(1760, t + 1, 0.5, 0.06))],
  cloth: ["menu-cloth", (a, t) => a.noise(t, 0.25, 0.05, 600)],
  knock: ["menu-knock", (a, t) => [0, 0.22].forEach((d) => a.tone(160, t + d, 0.09, 0.14, "sine", 80))],
  birds: ["menu-birds", (a, t) => [0, 0.09, 0.18, 0.3].forEach((d) => a.noise(t + d, 0.05, 0.025, 1800))],
  tile: ["menu-tile", (a, t) => a.tone(2300, t, 0.05, 0.05)],
};

export const MENU_AUDIO = {
  theme: new URL("./assets/audio/menu-theme.mp3", import.meta.url).href,
  return: new URL("./assets/audio/menu-return.mp3", import.meta.url).href,
  ambience: new URL("./assets/audio/menu-ambience.mp3", import.meta.url).href,
  hover: new URL("./assets/audio/ui-hover.mp3", import.meta.url).href,
  click: new URL("./assets/audio/ui-click.mp3", import.meta.url).href,
};
// Where a recorded loop really starts and ends: the first and the last sample above silence (an mp3 carries a little
// padding at both ends, which would be a gap at every turn of the loop).
export function loopPoints(buffer, floor = 1e-4) {
  const data = buffer.getChannelData(0);
  let a = 0,
    b = data.length - 1;
  while (a < b && Math.abs(data[a]) < floor) a++;
  while (b > a && Math.abs(data[b]) < floor) b--;
  if (b - a < buffer.sampleRate) return [0, buffer.duration];
  return [a / buffer.sampleRate, (b + 1) / buffer.sampleRate];
}
const HISS_SECONDS = 3; // the longest burst of noise is 1.4 s
// Every sound is a little chain of nodes that is over a moment after it starts, and the music alone makes about 70 of them a
// second. A chain is let go of when its source ends (Safari holds on to a finished one that is still connected, and the page
// had been dying about 45 s into a shift: whether this is why is not known).
const release = (...nodes) => {
  for (const node of nodes)
    try {
      node.disconnect();
    } catch {}
};

// How a thing sounds coming down on the deck.
function landed(play, item, gain) {
  if (item === "mop" || item === "skimmer" || item === "fishnet") return play("clatter", { gain });
  if (item === "tray") return play("tray", { gain });
  if (item === "lifering") return play("bonk", { gain: gain * 0.6, rate: 0.85 });
  if (item === "chlorine" || item === "relief" || item === "treats")
    return play("set-down", { gain, rate: 0.8 });
  return play("set-down", { gain });
}
export class PoolAudio {
  constructor() {
    this.buffers = new Map();
    this.pending = []; // (sounds waiting to be built between two frames: `effect`)
    this.defer = false;
    this.ctx = null;
    this.enabled = true;
    this.step = 0;
    this.next = 0;
    this.urgency = 0;
    this.heat = 0; // the happy streak's tier (0 to 4): the song lifts with it
    this.playing = false;
    this.panic = false;
    // The Aqua Disco plays its own song on the shift's clock (music.mjs): `clock` is set by the app and says where the shift
    // is (null when no disco plays).
    this.clock = null;
    this.disco = new DiscoMusic(this);
    // Settings' volumes (0 to 1); `dest` is where a sound goes while the song's scheduler is making it (else the effects).
    this.volume = { master: 1, music: 1, effects: 1 };
    this.dest = null;
    this.menu = null; // the menu's recorded music (startMenu)
    this.menuToken = 0;
    // The mix (sound-mix.mjs): the voices playing, the last start of each sound, the loops, the snapshot, the coaches' state.
    // `listen(x, z)` (set by the app) says where a place on the deck is for the ear: { sx, distance } or null.
    // `who(e)` (set by the app) says which coach an event is about: { index, look, local, x, z } or null.
    this.voices = [];
    this.lastStart = {};
    this.loops = new Map();
    this.loopBufs = {};
    this.ducks = {};
    this.snap = null;
    this.room = null;
    this.route = null;
    this.listen = null;
    this.who = null;
    this.coachState = [];
  }
  masterLevel() {
    return this.enabled ? 0.36 * this.volume.master : 0;
  }
  // Where a sound made now goes: the song's scheduler's bus, else the place on the deck the event being played is at (`route`,
  // effect), else the one-shots' bus.
  out() {
    return this.dest || this.route || this.buses?.sfx || this.fxBus || this.master;
  }
  // Settings' sliders: heard at once.
  setVolumes({ master = this.volume.master, music = this.volume.music, effects = this.volume.effects } = {}) {
    this.volume = { master, music, effects };
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.masterLevel(), t, 0.03);
    this.musicBus.gain.setTargetAtTime(music, t, 0.03);
    this.fxBus.gain.setTargetAtTime(effects, t, 0.03);
    this.uiBus?.gain.setTargetAtTime(effects * BUSES.ui, t, 0.03);
  }
  init() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx,
      gain = (value, to) => {
        const g = ctx.createGain();
        g.gain.value = value;
        if (to) g.connect(to);
        return g;
      };
    // The bus tree (sound-mix.mjs, 4 November 2026):
    //   master → the bus compressor (the game's own, as it always was) → a limiter → the speakers
    //   the game's mix → a low-pass (the snapshots': paused is heard as through a door) → master
    //     music (Settings' music slider) → its snapshot level → its ducker → the game's mix
    //     effects (Settings' effects slider) → the game's mix
    //       one-shots, footsteps, voices (each its own level), and the ambience → its ducker → effects
    //       the reverb: a send from the one-shots, footsteps and voices → the venue's room → effects
    //   the interface (the menu's buttons; Settings' effects slider) → master, never muffled or ducked
    this.master = gain(this.masterLevel());
    const compressor = ctx.createDynamicsCompressor(),
      limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -2;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.12;
    this.master.connect(compressor);
    compressor.connect(limiter);
    limiter.connect(ctx.destination);
    this.lowpass = ctx.createBiquadFilter();
    this.lowpass.type = "lowpass";
    this.lowpass.frequency.value = 20000;
    this.lowpass.Q.value = 0.5;
    this.lowpass.connect(this.master);
    this.awayGain = gain(1, this.lowpass); // (the page hidden: the shift's sound waits silent, away)
    this.game = gain(1, this.awayGain);
    this.musicDuck = gain(1, this.game);
    this.musicSnap = gain(1, this.musicDuck);
    this.musicBus = gain(this.volume.music, this.musicSnap);
    this.fxBus = gain(this.volume.effects, this.game);
    this.uiBus = gain(this.volume.effects * BUSES.ui, this.master);
    this.ambDuck = gain(1, this.fxBus);
    this.buses = {
      sfx: gain(BUSES.sfx, this.fxBus),
      foley: gain(BUSES.foley, this.fxBus),
      voice: gain(BUSES.voice, this.fxBus),
      amb: gain(BUSES.amb, this.ambDuck),
    };
    this.reverb = ctx.createConvolver();
    this.reverbIn = gain(0, this.reverb);
    this.reverb.connect(this.fxBus);
    this.sends = {};
    for (const [bus, share] of [
      ["sfx", 1],
      ["foley", 0.6],
      ["voice", 0.8],
    ])
      this.buses[bus].connect((this.sends[bus] = gain(share, this.reverbIn)));
    this.setRoom("outdoor");
    this.snapshot("menu", 0);
    this.next = this.ctx.currentTime + 0.05;
    this.timer = setInterval(() => this.schedule(), 70);
    this.loadSfx();
  }
  // ---- the recorded sound effects (audio-files.mjs SFX, 3 November 2026) ----------------------------------------------------
  // Every take is fetched and decoded once, when the sound starts (about 0.9 MB in all); until a sound's takes are in, and if one
  // will not load, its synthesised version plays.
  loadSfx() {
    if (this.sfxTakes || !this.ctx) return;
    this.sfxTakes = {};
    this.sfxLast = {};
    for (const [key, { takes }] of Object.entries(SFX)) {
      this.sfxTakes[key] = [];
      if (key.startsWith("amb-")) continue; // (the ambience beds: one at a time, when their venue is played: loopBuffer)
      for (let n = 1; n <= takes; n++)
        this.buffer(new URL(sfxUrl(key, n), import.meta.url).href).then(
          (b) => b && this.sfxTakes[key].push(b),
        );
    }
  }
  // Plays one take of the recorded `key` at `t` (+`delay`), `gain` times its own level and `rate` times its speed (a little more or
  // less each time, so no two splashes are the same). False when it has none ready: the caller plays the synthesised one.
  // The mix's voice limits (sound-mix.mjs LIMITS): a second start of a sound within its `gap` is dropped (still true: the caller
  // must not play its synthesised one instead), past its `max` at once the oldest of it is stolen, past VOICE_CAP in all the
  // oldest footstep (else the oldest anything). `bus`: where it goes (else `out()`). Returns the voice.
  sfx(key, t = this.ctx?.currentTime || 0, { gain = 1, rate = 1, delay = 0, bus = null } = {}) {
    const takes = this.sfxTakes?.[key];
    if (!this.ctx || !this.enabled || !takes?.length) return false;
    const limit = limitFor(key),
      at = t + delay,
      last = this.lastStart[key];
    if (last != null && Math.abs(at - last) < limit.gap) return true;
    this.lastStart[key] = at;
    const same = this.voices.filter((v) => v.key === key);
    if (same.length >= limit.max) this.steal(same[0]);
    if (this.voices.length >= VOICE_CAP)
      this.steal(this.voices.find((v) => v.key.startsWith("step-")) || this.voices[0]);
    let i = Math.floor(Math.random() * takes.length);
    if (takes.length > 1 && i === this.sfxLast[key]) i = (i + 1) % takes.length;
    this.sfxLast[key] = i;
    const s = this.ctx.createBufferSource(),
      g = this.ctx.createGain();
    s.buffer = takes[i];
    s.playbackRate.value = rate * (0.94 + Math.random() * 0.12);
    g.gain.value = SFX[key].gain * gain;
    s.connect(g);
    g.connect(bus || this.out());
    const voice = { key, s, g, at, length: takes[i].duration / s.playbackRate.value };
    this.voices.push(voice);
    s.onended = () => {
      const k = this.voices.indexOf(voice);
      if (k >= 0) this.voices.splice(k, 1);
      release(s, g);
    };
    s.start(at);
    return voice;
  }
  // A voice let go of early: faded out in a few milliseconds (no click).
  steal(voice) {
    if (!voice) return;
    const k = this.voices.indexOf(voice);
    if (k >= 0) this.voices.splice(k, 1);
    const t = this.ctx.currentTime;
    try {
      voice.g.gain.setTargetAtTime(0, t, 0.01);
      voice.s.stop(t + 0.06);
    } catch {}
  }
  // ---- the mix (sound-mix.mjs) ----------------------------------------------------------------------------------------------
  // A param moved smoothly from where it is now (a change mid-ramp does not jump).
  glide(param, value, seconds) {
    const t = this.ctx.currentTime;
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(t);
    else {
      param.cancelScheduledValues(t);
      param.setValueAtTime(param.value, t);
    }
    if (seconds <= 0) param.setValueAtTime(value, t);
    else param.setTargetAtTime(value, t, seconds / 3);
  }
  // The page hidden or back: the loops and everything of the shift silent while it is away.
  away(hidden) {
    if (this.ctx) this.glide(this.awayGain.gain, hidden ? 0 : 1, hidden ? 0.05 : 0.6);
  }
  // A snapshot (SNAPSHOTS): each group's level and the game's low-pass, blended in over its fade.
  snapshot(name, fade = SNAPSHOT_FADE[name] ?? 0.5) {
    if (!this.ctx || this.snap === name || !SNAPSHOTS[name]) return;
    this.snap = name;
    const m = SNAPSHOTS[name];
    this.glide(this.musicSnap.gain, m.music, fade);
    for (const bus of ["sfx", "amb", "foley", "voice"])
      this.glide(this.buses[bus].gain, BUSES[bus] * m[bus], fade);
    this.glide(this.lowpass.frequency, m.lowpass, fade);
  }
  // Sidechain ducking: the music and the ambience dip by [music dB, ambience dB] and come back after `hold` (the deeper of two
  // ducks at once, held to the later end).
  duck([music, amb, hold]) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const [node, db, k] of [
      [this.musicDuck, music, "music"],
      [this.ambDuck, amb, "amb"],
    ]) {
      const d = (this.ducks[k] ||= { db: 0, until: 0 }),
        on = t < d.until;
      d.db = on ? Math.min(d.db, db) : db;
      d.until = Math.max(on ? d.until : 0, t + hold);
      this.glide(node.gain, dbToGain(d.db), DUCK_ATTACK);
      node.gain.setTargetAtTime(1, d.until, DUCK_RELEASE / 3);
    }
  }
  // A place on the deck, for the ear: a little chain (pan, distance level, distance dullness) into `bus`, let go of after
  // `life` seconds. Null when the place is where the ear is anyway (no chain needed) or nobody has said where the ear is.
  placeAt(x, z, bus = this.buses?.sfx, life = 7) {
    const at = this.listen?.(x, z);
    if (!at || !this.ctx) return null;
    const p = placement(at.sx, at.distance);
    if (Math.abs(p.pan) < 0.04 && p.gain > 0.98) return null;
    const ctx = this.ctx,
      g = ctx.createGain(),
      f = ctx.createBiquadFilter(),
      pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    g.gain.value = p.gain;
    f.type = "lowpass";
    f.frequency.value = p.lowpass;
    f.Q.value = 0.5;
    if (pan) {
      pan.pan.value = p.pan;
      pan.connect(g);
    }
    g.connect(f);
    f.connect(bus);
    setTimeout(() => release(...(pan ? [pan] : []), g, f), life * 1000);
    return pan || g;
  }
  // The venue's room (ROOMS), made once per room and kept.
  setRoom(name) {
    if (!this.ctx || this.room === name || !ROOMS[name]) return;
    this.room = name;
    this.rooms ||= {};
    this.reverb.buffer = this.rooms[name] ||= impulse(this.ctx, ROOMS[name]);
    this.glide(this.reverbIn.gain, ROOMS[name].send, 0.3);
  }
  // A loop's sound: the ambience beds are fetched when first wanted (and the last venue's bed let go of); the others are among
  // the sounds loaded at the start. Null until it is in.
  loopBuffer(key) {
    if (!key.startsWith("amb-")) {
      const takes = this.sfxTakes?.[key];
      return takes?.length ? takes[Math.floor(Math.random() * takes.length)] : null;
    }
    const have = this.loopBufs[key];
    if (have) return have === "failed" ? null : have === "loading" ? null : have;
    this.loopBufs[key] = "loading";
    const url = new URL(sfxUrl(key, 1), import.meta.url).href;
    this.buffer(url).then((b) => {
      this.loopBufs[key] = b || "failed";
    });
    return null;
  }
  // A shift's ambience bed and its swimmers' layer fetched and decoded before the shift (24 December 2026: they used to start on the
  // shift's first frames, the decode of a 20 s recording landing in play). Called while the doors open / the venue loads.
  warmBed(venue) {
    if (!this.ctx || !this.enabled) return;
    const v = venueSound(venue);
    if (!v) return;
    this.loopBuffer("amb-" + v.bed);
    if (v.swimmers) this.loopBuffer("amb-swimmers");
  }
  forgetBed(key) {
    if (!key || key === "amb-swimmers") return;
    delete this.loopBufs[key];
    this.buffers.delete(new URL(sfxUrl(key, 1), import.meta.url).href);
  }
  // A loop driven by a parameter (FMOD's event with a parameter): `id` keeps one running, its sound `key` at `level` (0 to 1,
  // times its own gain), faded to new levels; another key crossfades; level 0 fades it out and stops it.
  loop(id, key, level, { fade = 1.5, bus = this.buses?.amb, pan = 0 } = {}) {
    if (!this.ctx) return;
    const L = this.loops.get(id);
    if (L && L.key === key && level > 0.001) {
      if (Math.abs(L.level - level) > 0.01) {
        L.level = level;
        this.glide(L.g.gain, SFX[key].gain * level, fade);
      }
      if (L.pan && Math.abs(L.pan.pan.value - pan) > 0.02) this.glide(L.pan.pan, pan, 0.25);
      return;
    }
    if (L) {
      this.loops.delete(id);
      this.glide(L.g.gain, 0, fade);
      setTimeout(
        () => {
          try {
            L.s.stop();
          } catch {}
          release(L.s, L.g, L.pan);
        },
        fade * 1000 + 200,
      );
      if (L.key !== key && id === "bed") this.forgetBed(L.key);
    }
    if (!key || level <= 0.001 || !this.enabled) return;
    const buf = this.loopBuffer(key);
    if (!buf) return; // (in a moment: the next frame asks again)
    const ctx = this.ctx,
      s = ctx.createBufferSource(),
      g = ctx.createGain(),
      p = ctx.createStereoPanner ? ctx.createStereoPanner() : null,
      [from, to] = loopPoints(buf);
    s.buffer = buf;
    s.loop = true;
    s.loopStart = from;
    s.loopEnd = to;
    g.gain.value = 0;
    s.connect(g);
    if (p) {
      p.pan.value = pan;
      g.connect(p);
      p.connect(bus);
    } else g.connect(bus);
    s.start(ctx.currentTime, from + Math.random() * (to - from));
    this.glide(g.gain, SFX[key].gain * level, fade);
    this.loops.set(id, { key, level, s, g, pan: p });
  }
  // Once a frame, from the app: the snapshot for the game's mode, the venue's room and ambience bed, the swimmers' layer by how
  // many are in the water, and a stranded swimmer's struggle (the cramp, a wipeout: the rescue's victims waiting for a ring),
  // placed where they are.
  frame({ snapshot, venue = null, swimmers = 0, distress = null }) {
    if (!this.ctx || !this.enabled) return;
    this.snapshot(snapshot);
    const v = venue ? venueSound(venue) : null;
    if (v) this.setRoom(v.room);
    this.venueId = venue;
    this.loop("bed", v ? "amb-" + v.bed : null, v ? v.bedLevel : 0, { fade: 2.5 });
    this.loop("swimmers", v?.swimmers ? "amb-swimmers" : null, v?.swimmers ? swimmersLevel(swimmers) : 0, {
      fade: 2,
    });
    const at = distress && this.listen?.(distress.x, distress.z);
    this.loop("distress", distress ? "cramp-panic" : null, distress ? 1 : 0, {
      fade: 0.4,
      bus: this.buses.sfx,
      pan: at ? placement(at.sx, at.distance).pan : 0,
    });
  }
  // The leak (incidents/leak.mjs), once a frame from the app: the pool's drain gurgling on the deck ("drain"), the tank's spray in
  // the plant room ("spray"), or neither (null).
  leakFrame(leak) {
    if (!this.ctx || !this.enabled) return;
    this.loop("leak", leak ? (leak === "spray" ? "leak-spray" : "pool-drain") : null, leak ? 1 : 0, {
      fade: 0.8,
      bus: this.buses.sfx,
    });
  }
  // Once a frame for each coach (the scene, render side): a footstep every stride on what is under them (stepSurface), and a
  // sound of theirs when one of their trouble clips starts (Startle, Haul, FreakOut).
  coachFrame(index, c, { local = true, clip = null, look = "waters" } = {}) {
    if (!this.ctx || !this.enabled) return;
    const st = (this.coachState[index] ||= { walked: 0, x: c.x, z: c.z, clip: null, mouth: 0, said: {} });
    const moved = Math.hypot(c.x - st.x, c.z - st.z);
    st.x = c.x;
    st.z = c.z;
    const surface = this.snap === "shift" || this.snap === "replay" ? stepSurface(this.venueId, c) : null,
      speed = Math.hypot(c.vx || 0, c.vz || 0);
    if (!surface || moved > 3) st.walked = 0.7 * stride(surface || "tile", speed);
    else {
      st.walked += moved;
      const length = stride(surface, speed);
      if (st.walked >= length) {
        st.walked = Math.min(st.walked - length, length);
        this.footstep(surface, speed, local, c);
      }
    }
    if (clip !== st.clip) {
      st.clip = clip;
      if (clip && VOCALS["clip:" + clip]) this.vocal("clip:" + clip, index, look, local, c);
    }
  }
  footstep(surface, speed, local, at) {
    const run = speed > RUN_SPEED;
    this.sfx("step-" + surface, this.ctx.currentTime, {
      gain: stepGain(speed, local),
      rate: run ? 1.04 : 0.96,
      bus: (!local && this.placeAt(at.x, at.z, this.buses.foley, 2)) || this.buses.foley,
    });
  }
  // A coach's effort (never a word): by chance, not too soon after the same one, one sound at a time from one mouth, in the
  // coach's own voice (VOICES); the music leans back a little under it.
  vocal(what, index, look, local, at) {
    const rule = VOCALS[what];
    if (!rule || !this.ctx) return;
    const t = this.ctx.currentTime,
      st = (this.coachState[index] ||= { walked: 0, x: at.x, z: at.z, clip: null, mouth: 0, said: {} });
    if (t < st.mouth || t < (st.said[rule.kind] || 0) || Math.random() > rule.chance) return;
    const voice = voiceOf(look),
      bus = (!local && at.x != null && this.placeAt(at.x, at.z, this.buses.voice, 3)) || this.buses.voice;
    const v = this.sfx(`vo-${voice.set}-${rule.kind}`, t, { rate: voice.pitch, gain: local ? 1 : 0.75, bus });
    if (!v || v === true) return;
    let length = v.length;
    if (rule.then && Math.random() < rule.then.chance) {
      const next = this.sfx(`vo-${voice.set}-${rule.then.kind}`, t, {
        delay: v.length * 0.8,
        rate: voice.pitch,
        gain: local ? 1 : 0.75,
        bus,
      });
      if (next && next !== true) length = v.length * 0.8 + next.length;
    }
    st.mouth = t + Math.max(VOCAL_GAP, length * 0.85);
    st.said[rule.kind] = t + rule.cooldown;
    this.duck(DUCKS.voice);
  }
  vocalFor(type, e) {
    const w = this.who?.(e);
    if (w) this.vocal(type, w.index, w.look, w.local, w);
  }
  tone(freq, time, duration, vol = 0.15, type = "sine", endFreq = null) {
    if (!this.ctx || !this.enabled) return;
    const o = this.ctx.createOscillator(),
      g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, time);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, time + duration);
    g.gain.setValueAtTime(0, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.009);
    g.gain.exponentialRampToValueAtTime(0.001, time + duration);
    o.connect(g);
    g.connect(this.out());
    o.onended = () => release(o, g);
    o.start(time);
    o.stop(time + duration + 0.03);
  }
  // White noise for every hiss, tick and thump, made once (the music asked for a new buffer nine times a second).
  hissBuffer() {
    if (!this.hiss) {
      const rate = this.ctx.sampleRate,
        b = this.ctx.createBuffer(1, Math.floor(rate * HISS_SECONDS), rate),
        d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.hiss = b;
    }
    return this.hiss;
  }
  // A burst of it from a random place, fading out over its length.
  noise(t, duration, vol = 0.06, freq = 1400) {
    if (!this.ctx || !this.enabled) return;
    const hiss = this.hissBuffer(),
      s = this.ctx.createBufferSource(),
      g = this.ctx.createGain(),
      f = this.ctx.createBiquadFilter();
    s.buffer = hiss;
    f.type = "highpass";
    f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.linearRampToValueAtTime(0, t + duration);
    s.connect(f);
    f.connect(g);
    g.connect(this.out());
    s.onended = () => release(s, f, g);
    s.start(t, Math.random() * Math.max(0, hiss.duration - duration), duration);
  }
  // A recorded sound from audio-files.mjs, loaded once. Resolves to false when there is none (or it will not
  // load), so the caller can fall back to the synthesised placeholder.
  async playFile(key) {
    const urls = AUDIO_FILES[key] || [];
    if (!this.ctx || !this.enabled || !urls.length) return false;
    const url = new URL(urls[Math.floor(Math.random() * urls.length)], import.meta.url).href;
    try {
      if (!this.buffers.has(url))
        this.buffers.set(
          url,
          fetch(url)
            .then((r) => r.arrayBuffer())
            .then((data) => this.ctx.decodeAudioData(data)),
        );
      const source = this.ctx.createBufferSource();
      source.buffer = await this.buffers.get(url);
      source.connect(this.out());
      source.onended = () => release(source);
      source.start();
      return true;
    } catch {
      this.buffers.delete(url);
      AUDIO_FILES[key] = urls.filter((u) => new URL(u, import.meta.url).href !== url);
      return false;
    }
  }
  // Placeholder for Karen's voice: a little burst of nasal syllables, each at its own pitch, going up at the end
  // like a question. Swapped for recordings as soon as audio-files.mjs lists some.
  karenBabble(t = this.ctx.currentTime) {
    const syllables = 3 + Math.floor(Math.random() * 3),
      base = 210 + Math.random() * 70;
    for (let i = 0; i < syllables; i++) {
      const at = t + i * 0.13,
        pitch = base * (0.85 + Math.random() * 0.45) * (i === syllables - 1 ? 1.25 : 1);
      this.tone(pitch, at, 0.11, 0.07, "sawtooth", pitch * (0.8 + Math.random() * 0.5));
      this.tone(pitch * 2.02, at, 0.08, 0.025, "square");
      this.noise(at, 0.04, 0.03, 2500);
    }
  }
  schedule() {
    this.dest = this.musicBus;
    try {
      this.scheduleSong();
    } finally {
      this.dest = null;
    }
  }
  scheduleSong() {
    if (!this.ctx || !this.playing || !this.enabled) {
      if (this.ctx) this.next = this.ctx.currentTime + 0.05;
      return;
    }
    if (this.disco.tick(this.clock?.() ?? null)) {
      this.next = this.ctx.currentTime + 0.05;
      return;
    }
    while (this.next < this.ctx.currentTime + 0.17) {
      const t = this.next,
        s = this.step % 32,
        bar = Math.floor(this.step / 16) % 4;
      const roots = this.panic ? [45, 45, 46, 40] : [48, 53, 55, 53],
        root = roots[bar],
        note = (n) => 440 * Math.pow(2, (n - 69) / 12);
      const melody = [
        12,
        null,
        19,
        16,
        null,
        14,
        12,
        null,
        16,
        null,
        19,
        21,
        19,
        null,
        16,
        null,
        14,
        null,
        17,
        21,
        null,
        19,
        17,
        null,
        16,
        14,
        12,
        null,
        14,
        16,
        19,
        null,
      ];
      if (s % 4 === 0) {
        this.tone(145, t, 0.12, 0.3, "sine", 40);
        this.tone(note(root + (s % 8 === 4 ? 7 : 0)), t, 0.2, 0.22, "triangle");
      }
      if (s % 4 === 2) {
        this.noise(t, 0.08, 0.075, 1100);
        this.tone(195, t, 0.07, 0.07, "sine");
      }
      this.noise(t, 0.025, s % 2 === 0 ? 0.023 : 0.013, 6500);
      if (melody[s] !== null) {
        this.tone(
          note(root + melody[s] - (this.panic && melody[s] === 16 ? 1 : 0)),
          t,
          0.17,
          this.panic ? 0.13 : 0.09,
          this.panic ? "triangle" : "sine",
        );
        this.tone(note(root + melody[s] + 12), t, 0.065, 0.025, "triangle");
      }
      if (s % 8 === 0) {
        (this.panic ? [0, 3, 6] : [0, 4, 7]).forEach((n, i) =>
          this.tone(note(root + n + 12), t + i * 0.012, 0.15, 0.035, "triangle"),
        );
      }
      if (this.panic && s % 4 === 0) this.tone(s % 8 === 0 ? 660 : 880, t, 0.13, 0.08, "square");
      // The happy streak lifts the song (Phase 3): from ON A ROLL a sparkle of high notes, from ON FIRE handclaps on the
      // off-beats too.
      if (!this.panic && this.heat >= 2 && s % 2 === 1)
        this.tone(note(root + [24, 28, 31, 36][(s >> 1) % 4]), t, 0.06, 0.018 + this.heat * 0.004, "sine");
      if (!this.panic && this.heat >= 3 && s % 8 === 6) this.noise(t, 0.05, 0.06, 1900);
      this.step++;
      this.next += 60 / (this.panic ? 154 : 108 + this.urgency * 18 + (this.heat >= 4 ? 6 : 0)) / 4;
    }
  }
  // A moment of the game, heard: the music and the ambience make room for it (DUCKS), the coach it happened to may make a
  // sound (VOCALS), and what it makes is placed where it happened (`route`), then its recording, else its synthesised sound.
  effect(type, e = {}) {
    if (!this.ctx || !this.enabled) return;
    // The game asks for its sounds in the frame of what happens, and a sound's own parts (its oscillators, gains, filters and the chain
    // that places it on the deck: ten to twenty nodes, 3 to 7 ms with a monkey's frame) were built in that frame. With `defer` on, they are
    // built in the next gap between two frames, one sound to a task: it starts a frame later (under 17 ms), the ear cannot tell, and the
    // frame that also draws the newcomer is not the one that pays. (24 December 2026; the checks leave it off and hear at once.)
    if (this.later(() => this.effect(type, e))) return;
    const t = this.ctx.currentTime;
    if (DUCKS[type]) this.duck(DUCKS[type]);
    if (VOCALS[type]) this.vocalFor(type, e);
    this.route = e.x != null && e.z != null ? this.placeAt(e.x, e.z) : null;
    try {
      this.effectAt(type, e, t);
    } finally {
      this.route = null;
    }
  }
  // True when `make` waits for the gap between two frames (with `defer` on); false when the sound is to be made now.
  later(make) {
    if (!this.defer || this.draining) return false;
    this.pending.push(make);
    this.kick();
    return true;
  }
  // One waiting sound a task, until they are all made.
  kick() {
    if (this.kicked) return;
    this.kicked = true;
    setTimeout(() => {
      this.kicked = false;
      const make = this.pending.shift();
      if (make) {
        this.draining = true;
        try {
          make();
        } catch (error) {
          console.error(error);
        } finally {
          this.draining = false;
        }
      }
      if (this.pending.length) this.kick();
    }, 0);
  }
  effectAt(type, e, t) {
    if (this.recorded(type, e, t)) return;
    if (this.waveEffect(type, e, t)) return;
    if (this.roofEffect(type, e, t)) return;
    if (this.shipEffect(type, e, t)) return;
    if (this.onsenEffect(type, e, t)) return;
    if (this.diveEffect(type, e, t)) return;
    // The leak's synthesised stand-ins (until the recordings are in): a clang, a gush and a chord, a door, a grip on the pipe.
    if (type === "hammer-hit") {
      this.tone(880, t, 0.25, 0.12, "square", 620);
      this.tone(1320, t, 0.4, 0.05, "sine", 1250);
      this.noise(t, 0.05, 0.1, 3200);
      return;
    }
    if (type === "leak-fixed") {
      this.noise(t, 1.2, 0.07, 700);
      [523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + 0.15 + i * 0.07, 0.25, 0.07, "triangle"));
      return;
    }
    if (type === "leak-door") {
      this.noise(t, 0.08, 0.1, 1800);
      this.tone(140, t, 0.12, 0.1, "square", 90);
      return;
    }
    if (type === "pole-grab") {
      this.tone(300, t, 0.15, 0.08, "triangle", 220);
      return;
    }
    if (type === "doors-open") {
      // The menu's doors (scene/menu-stage.mjs): the latch, the morning air rushing in, a warm chord swelling up.
      this.noise(t, 0.05, 0.12, 2600);
      this.tone(180, t, 0.09, 0.1, "square", 90);
      this.noise(t + 0.08, 1.5, 0.06, 380);
      [262, 330, 392, 523, 659].forEach((f, i) => this.tone(f, t + 0.2 + i * 0.05, 1.8, 0.045, "sine"));
      return;
    }
    if (type === "streak-tier") {
      // A tier of the happy streak: a quick rising run, higher for each tier, and a bright chord on top.
      const base = 523 * Math.pow(2, Math.max(0, (e.mult || 1.2) - 1.2) * 0.75);
      [1, 1.25, 1.5, 2].forEach((k, i) => this.tone(base * k, t + i * 0.055, 0.16, 0.09, "triangle"));
      [1, 1.26, 1.5].forEach((k) => this.tone(base * 2 * k, t + 0.24, 0.45, 0.04, "sine"));
      this.noise(t + 0.22, 0.2, 0.03, 7000);
      return;
    }
    // The big moment (big-moment.mjs): a drum roll building under the countdown, a fanfare when it goes live, the race's
    // whistle and starter's horn, a bell at the finish, a sad trombone when it goes wrong.
    if (type === "big-announce") {
      for (let i = 0; i < 32; i++) this.noise(t + i * 0.25 * (1 - i / 48), 0.06, 0.02 + i * 0.0018, 900);
      [196, 247, 294].forEach((f, i) => this.tone(f, t + i * 0.12, 0.5, 0.05, "triangle"));
      return;
    }
    if (type === "big-live") {
      [392, 494, 587, 784].forEach((f, i) => this.tone(f, t + i * 0.09, 0.3, 0.1, "triangle"));
      this.tone(98, t, 0.4, 0.2, "sine", 60);
      return;
    }
    if (type === "whistle") {
      this.tone(2900, t, 0.5, 0.09, "sine", 3100);
      this.tone(2950, t + 0.02, 0.48, 0.05, "square", 3150);
      return;
    }
    if (type === "race-marks") {
      if (!e.byCoach) this.tone(220, t, 0.6, 0.12, "sawtooth", 210);
      return;
    }
    if (type === "race-go") {
      this.tone(440, t, 0.7, 0.14, "square", 430);
      this.noise(t, 0.4, 0.08, 1200);
      return;
    }
    if (type === "race-finish") {
      [1047, 1319, 1568].forEach((f, i) => this.tone(f, t + i * 0.18, 0.6, 0.06, "sine"));
      return;
    }
    if (type === "big-done") {
      if (e.result === "miss")
        [392, 370, 349, 294].forEach((f, i) =>
          this.tone(f, t + i * 0.28, i === 3 ? 0.8 : 0.3, 0.09, "sawtooth", i === 3 ? 270 : null),
        );
      return;
    }
    // The asks on the deck (incidents/asks.mjs): a guest's two soft notes, a clap, and a warm word.
    if (type === "ask-open") {
      this.tone(659, t, 0.1, 0.05, "triangle");
      this.tone(880, t + 0.11, 0.14, 0.05, "triangle");
      return;
    }
    if (type === "high-ten") {
      this.noise(t + 0.08, 0.05, 0.22, 2200);
      [880, 1175].forEach((f, i) => this.tone(f, t + 0.12 + i * 0.07, 0.14, 0.06, "triangle"));
      return;
    }
    if (type === "reassured") {
      [523, 659, 880].forEach((f, i) => this.tone(f, t + i * 0.08, 0.2, 0.05, "sine"));
      return;
    }
    if (type === "tip-ask") {
      // A swimmer calls the coach: a bright little two-note "coach!".
      this.tone(784, t, 0.09, 0.07, "triangle");
      this.tone(1047, t + 0.1, 0.12, 0.07, "triangle");
      return;
    }
    if (type === "tip") {
      // The coach's tip: a whistle chirp and a happy chime.
      this.tone(2300, t, 0.08, 0.06, "sine", 2700);
      [659, 880, 1175].forEach((f, i) => this.tone(f, t + 0.09 + i * 0.06, 0.16, 0.07, "triangle"));
      return;
    }
    if (type === "tip-missed") {
      this.tone(392, t, 0.25, 0.05, "triangle", 311);
      return;
    }
    if (type === "streak-broken") {
      // The streak breaks: a glassy crack and a falling slide.
      this.noise(t, 0.12, 0.1, 5200);
      this.tone(880, t, 0.42, 0.08, "triangle", 220);
      this.tone(660, t + 0.04, 0.38, 0.05, "square", 150);
      return;
    }
    if (type === "dog-notice" || type === "dog-steal" || type === "dog-bowl") {
      const n = type === "dog-notice" ? 3 : 2;
      for (let i = 0; i < n; i++) {
        this.tone(
          type === "dog-notice" ? 520 : 330,
          t + i * 0.16,
          0.09,
          0.14,
          "square",
          type === "dog-notice" ? 680 : 240,
        );
        this.noise(t + i * 0.16, 0.06, 0.05, 900);
      }
    } else if (type === "dog-shake") {
      for (let i = 0; i < 6; i++) this.noise(t + i * 0.05, 0.05, 0.05, 2400);
    } else if (type === "red-card") {
      [2400, 2600, 2400, 2600, 2400].forEach((f, i) => this.tone(f, t + i * 0.05, 0.06, 0.07, "sine"));
      this.tone(2500, t + 0.3, 0.35, 0.08, "sine");
    } else if (type === "karen-voice") {
      this.playFile("karen").then((played) => played || this.karenBabble());
    } else if (type === "karen-arrive") {
      // A stomp, and an indignant "HELLO?!".
      this.tone(90, t, 0.18, 0.2, "sine", 50);
      this.tone(380, t + 0.05, 0.28, 0.1, "sawtooth", 520);
      this.tone(380 * 1.5, t + 0.05, 0.2, 0.04, "square", 700);
    } else if (type === "team-up") {
      // Another pair of hands on a hold-E job (teamwork.mjs): a quick rising "ba-dum!", higher for a third.
      const up = Math.max(0, (e.helpers || 2) - 2) * 3;
      [523, 659, 784].forEach((f, i) => this.tone(f * 2 ** (up / 12), t + i * 0.06, 0.16, 0.11, "square"));
      this.tone(1046 * 2 ** (up / 12), t + 0.2, 0.3, 0.09, "triangle");
    } else if (type === "massage-lie") {
      // Flopping face down onto the padded table: a soft thump and a contented hum.
      this.tone(110, t, 0.22, 0.16, "sine", 70);
      this.noise(t, 0.18, 0.05, 500);
      this.tone(262, t + 0.18, 0.4, 0.06, "triangle", 247);
    } else if (type === "massage-done") {
      // Bliss: a long "aaah" sliding down, then a warm major chime.
      this.tone(392, t, 0.8, 0.09, "triangle", 262);
      this.noise(t, 0.6, 0.04, 600);
      [523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + 0.5 + i * 0.08, 0.3, 0.08, "sine"));
    } else if (type === "massage-angry") {
      // Up off the table in a huff: a slap on the cushion and a cross "hmph!".
      this.noise(t, 0.08, 0.14, 1600);
      this.tone(180, t + 0.05, 0.25, 0.14, "sawtooth", 120);
      this.tone(300, t + 0.3, 0.18, 0.1, "square", 220);
    } else if (type === "influencer-trip") {
      // A bump and a stumble.
      this.noise(t, 0.08, 0.14, 700);
      this.tone(220, t + 0.04, 0.2, 0.1, "triangle", 120);
    } else if (type === "influencer-done") {
      // The phone put away: a last shutter click and a small happy chime.
      this.noise(t, 0.04, 0.1, 4200);
      [659, 784, 988].forEach((f, i) => this.tone(f, t + 0.2 + i * 0.08, 0.18, 0.09, "sine"));
    } else if (type === "karen-calmed") {
      // A long sigh down, then a small relieved chime.
      this.noise(t, 0.7, 0.07, 700);
      this.tone(330, t, 0.7, 0.1, "triangle", 150);
      [659, 784, 988].forEach((f, i) => this.tone(f, t + 0.55 + i * 0.09, 0.2, 0.1, "sine"));
    } else if (type === "carl-windup") {
      this.tone(160, t, 0.5, 0.12, "sawtooth", 420);
    } else if (type === "carl-jump") {
      this.tone(420, t, 0.7, 0.1, "triangle", 900);
    } else if (type === "cannonball") {
      this.tone(70, t, 0.6, 0.35, "sine", 35);
      this.noise(t, 0.9, 0.3, 250);
      this.noise(t + 0.15, 0.7, 0.18, 1200);
    } else if (type === "outage-flicker") {
      // (on the very moments the lights drop: flicker.mjs)
      for (const at of flickerTicks(0, 1.9)) this.tone(120, t + at, 0.08, 0.06, "square");
    } else if (type === "blackout") {
      this.tone(880, t, 0.9, 0.15, "sawtooth", 55);
    } else if (type === "power-restored") {
      this.tone(80, t, 0.6, 0.12, "sawtooth", 900);
      [523, 784, 1047].forEach((f, i) => this.tone(f, t + 0.45 + i * 0.08, 0.18, 0.1, "triangle"));
    } else if (type === "thunder") {
      this.noise(t + 0.2, 1.4, 0.22, 90);
      this.tone(48, t + 0.2, 1.2, 0.2, "sine", 30);
    } else if (type === "busy") {
      this.tone(300, t, 0.05, 0.06, "square");
    } else if (type === "trampoline-bounce") {
      this.tone(150, t, 0.28, 0.16, "sine", 420);
      this.tone(300, t, 0.2, 0.05, "triangle", 700);
    } else if (type === "trampoline-launch") {
      this.tone(260, t, 0.55, 0.12, "triangle", 1400);
      this.noise(t, 0.4, 0.06, 2600);
    } else if (type === "trampoline-splash") {
      this.noise(t, 0.6, 0.22, 380);
      [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, t + 0.12 + i * 0.06, 0.2, 0.11, "triangle"));
    } else if (type === "crash") {
      this.tone(90, t, 0.5, 0.35, "sine", 40);
      this.noise(t, 0.8, 0.28, 300);
      [440, 415, 392, 311].forEach((f, i) => this.tone(f, t + 0.2 + i * 0.14, 0.22, 0.14, "sawtooth"));
    } else if (type === "healed") {
      [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, t + i * 0.05, 0.18, 0.09, "sine"));
    } else if (type === "lane-switch") {
      this.noise(t, 0.15, 0.06, 900);
      this.tone(420, t, 0.12, 0.06, "sine", 620);
    } else if (type === "fish-dumped") {
      this.noise(t, 0.5, 0.2, 400);
      [660, 523, 392, 262].forEach((f, i) => this.tone(f, t + 0.1 + i * 0.12, 0.2, 0.15, "sawtooth"));
    } else if (type === "fish-dart") {
      this.noise(t, 0.12, 0.06, 1200);
      this.tone(520, t, 0.08, 0.05, "sine", 900);
    } else if (type === "fish-caught" || type === "prevented") {
      [523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + i * 0.08, 0.2, 0.13, "triangle"));
    } else if (type === "kid-dodge") {
      this.noise(t, 0.18, 0.08, 1500);
      this.tone(700, t, 0.12, 0.06, "sine", 1100);
    } else if (type === "cramp-alarm") {
      [880, 1047, 880].forEach((f, i) => this.tone(f, t + i * 0.16, 0.12, 0.14, "sine"));
    } else if (type === "rescue-safe") {
      [523, 659, 784].forEach((f, i) => this.tone(f, t + i * 0.09, 0.2, 0.13, "triangle"));
    } else if (type === "stomach-warning") {
      this.tone(220, t, 0.2, 0.13, "triangle", 120);
      this.tone(660, t + 0.15, 0.13, 0.1, "sine");
      this.tone(660, t + 0.35, 0.13, 0.1, "sine");
    } else if (type === "scoop-cast") {
      this.noise(t, 0.3, 0.08, 700);
    } else if (type === "scooped" || type === "waste-bin" || type === "reopened") {
      [523, 659, 784].forEach((f, i) => this.tone(f, t + i * 0.075, 0.16, 0.12, "triangle"));
    } else if (type === "scoop-miss") {
      this.tone(180, t, 0.15, 0.1, "triangle", 90);
    } else if (type === "door-open") {
      this.noise(t, 0.065, 0.055, 700);
      this.tone(135, t, 0.2, 0.045, "triangle", 210);
      this.tone(784, t + 0.08, 0.17, 0.11, "sine");
      this.tone(1047, t + 0.17, 0.23, 0.09, "sine");
    } else if (type === "countdown") {
      this.tone(440, t, 0.14, 0.15, "sine");
    } else if (type === "go") {
      this.tone(880, t, 0.22, 0.17, "sine");
      this.tone(1320, t, 0.3, 0.08, "triangle");
    } else if (type === "dash") {
      this.noise(t, 0.13, 0.075, 900);
      this.tone(180, t, 0.12, 0.055, "triangle", 370);
    } else if (type === "jump") {
      this.tone(210, t, 0.13, 0.075, "sine", 470);
    } else if (type === "thing-throw") {
      this.noise(t, 0.18, 0.05, 1400);
    } else if (type === "thing-down" || (type === "thing-land" && !e.caught)) {
      this.tone(190, t, 0.08, 0.08, "triangle", 90);
      this.noise(t, 0.05, 0.06, 1800);
    } else if (type === "trip") {
      this.tone(140, t, 0.18, 0.17, "triangle", 55);
      this.noise(t, 0.075, 0.13, 500);
    } else if (type === "drop") {
      this.tone(210, t, 0.1, 0.09, "triangle", 100);
    } else if (type === "land") {
      this.tone(105, t, 0.075, 0.09, "triangle", 65);
    } else if (type === "pickup") {
      this.tone(740, t, 0.1, 0.12);
      this.tone(1100, t + 0.055, 0.12, 0.075);
    } else if (type === "assigned" || type === "action") {
      this.tone(540, t, 0.08, 0.1, "sine");
      this.tone(800, t + 0.045, 0.1, 0.075, "sine");
    } else if (type === "served" || type === "helped" || type === "handoff") {
      [72, 76, 79].forEach((n, i) =>
        this.tone(440 * 2 ** ((n - 69) / 12), t + i * 0.065, 0.19, 0.12, "sine"),
      );
    } else if (type === "splash") {
      this.noise(t, 0.2, 0.12, 600);
      this.tone(330, t, 0.11, 0.045, "sine", 90);
    } else if (type === "collision" || type === "slip" || type === "coach-slip") {
      this.tone(140, t, 0.18, 0.17, "triangle", 55);
      this.noise(t, 0.075, 0.13, 500);
    } else if (type === "catastrophe") {
      [392, 370, 330, 261].forEach((f, i) => this.tone(f, t + i * 0.15, 0.25, 0.18, "sawtooth"));
    } else if (type === "vip") {
      [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, t + i * 0.07, 0.3, 0.09, "triangle"));
      this.tone(196, t, 0.25, 0.1, "sine");
    } else if (type === "ended") {
      [523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + i * 0.13, 0.35, 0.13, "triangle"));
    } else if (type === "select") {
      this.tone(659, t, 0.11, 0.13, "sine");
      this.tone(988, t + 0.055, 0.16, 0.09, "sine");
    } else if (type === "tube-bump") {
      // The Lazy River: two rubber tubes bonk into each other.
      this.tone(240, t, 0.16, 0.14, "sine", 140);
      this.tone(420, t + 0.03, 0.12, 0.06, "triangle", 300);
    } else if (type === "board") {
      // Sitting down into a tube: a squeak of rubber, then the plop into the water.
      this.tone(900, t + 0.35, 0.12, 0.05, "sine", 1300);
      this.noise(t + 0.8, 0.22, 0.1, 700);
    } else if (type === "tube-returned") {
      this.tone(300, t, 0.1, 0.08, "triangle", 200);
    } else if (type === "coach-fell") {
      // Coach Waters misses his jump: a big splash and a sad trombone.
      this.noise(t, 0.5, 0.2, 400);
      [392, 370, 349, 294].forEach((f, i) =>
        this.tone(f, t + 0.25 + i * 0.22, i === 3 ? 0.5 : 0.2, 0.08, "sawtooth"),
      );
    }
  }
  // The effects that are real-world sounds, played from recordings (audio-files.mjs SFX, 3 November 2026): water, weather, animals,
  // crowds, whistles, bells, doors, bumps and glass. A musical part some of them have (a sad trombone, a guest's chime, a "whoa")
  // stays synthesised over the recording. False when `type` is not one of them or its recording is not in yet: the synthesised
  // effect below plays instead.
  recorded(type, e, t) {
    const play = (key, opts) => this.sfx(key, t, opts);
    switch (type) {
      // ---- a station in the player's hand (scene/station-drag.mjs) ----
      case "station-lift":
        return play("whoosh", { gain: 0.45, rate: 1.5 });
      case "station-drop":
        return play("flop", { gain: 0.6, rate: 0.8 });
      case "station-landed":
        return play("thud", { gain: 0.7, rate: 0.85 });
      case "station-back":
        return play("whoosh", { gain: 0.35, rate: 1.1 });
      // ---- what the coach puts down and throws (hands.mjs) ----
      case "thing-throw":
        return play("whoosh", { rate: 1.25, gain: 0.55 });
      case "thing-down":
        return landed(play, e.item, 0.6);
      case "thing-land":
        // (caught in a hand: the hand's own chime says so; a spilt tray is "tray-spill")
        return e.caught || e.spilt || landed(play, e.item, 1);
      case "tray-spill":
        return play("spill");
      case "trip": // a guest over what lies about: the fall, and the thing skidding off
        if (!play("thud", { gain: 0.9 })) return false;
        landed(play, e.item, 0.7);
        return true;
      // ---- water ----
      case "splash": // a swimmer into the pool (the creator: "very mechanical now"); a small one softer and lighter
        return play("splash", e.small ? { gain: 0.55, rate: 1.12 } : undefined);
      case "cannonball":
        return play("cannonball");
      case "trampoline-splash":
        if (!play("cannonball", { gain: 0.8 })) return false;
        [523, 659, 784, 1047, 1319].forEach((f, i) =>
          this.tone(f, t + 0.12 + i * 0.06, 0.2, 0.11, "triangle"),
        );
        return true;
      case "fish-dumped":
        if (!play("splash", { rate: 0.9 })) return false;
        [660, 523, 392, 262].forEach((f, i) => this.tone(f, t + 0.1 + i * 0.12, 0.2, 0.15, "sawtooth"));
        return true;
      case "coach-fell": // the Lazy River's jump that falls short: a big splash and a sad trombone
        if (!play("fall-in")) return false;
        [392, 370, 349, 294].forEach((f, i) =>
          this.tone(f, t + 0.25 + i * 0.22, i === 3 ? 0.5 : 0.2, 0.08, "sawtooth"),
        );
        return true;
      case "fell-in": // the cruise ship: "whoa-oa!" and a splash
        if (!play("fall-in", { delay: 0.3 })) return false;
        this.tone(620, t, 0.32, 0.09, "triangle", 300);
        return true;
      case "overboard": // the rooftop: a falling wail and a splash below
        if (!play("fall-in", { delay: 0.55 })) return false;
        this.tone(900, t, 0.6, 0.1, "sawtooth", 250);
        return true;
      case "board": // into a tube: a squeak of rubber, then the plop
        if (!play("plop", { delay: 0.8 })) return false;
        this.tone(900, t + 0.35, 0.12, 0.05, "sine", 1300);
        return true;
      case "spill":
      case "drop-splash":
        return play("spill");
      case "scoop-cast":
        return play("net-swish");
      case "knockout": // under they go
        return play("glug", { delay: 0.1 });
      case "step-in":
        return play("step-in");
      case "wave-launch":
      case "wave-break": {
        // (a bigger wave: the same water louder and slower, so deeper)
        const k =
          type === "wave-launch"
            ? e.kind === "monster"
              ? 2.2
              : e.kind === "big"
                ? 1.4
                : 1
            : e.kind === "monster"
              ? 2
              : e.kind === "big"
                ? 1.35
                : 1;
        return play(type === "wave-launch" ? "wave-launch" : "wave-crash", {
          gain: Math.min(1.8, k),
          rate: 1.06 / Math.sqrt(k),
        });
      }
      case "dive-splash":
        if (e.ball) return play("cannonball");
        if (e.flat) return play("bellyflop") && (play("ooh", { delay: 0.3 }), true);
        return play(e.outcome === "clean" ? "rip" : "splash");
      // ---- weather, machines and the sea ----
      case "thunder":
        return play("thunder", { delay: 0.2 });
      case "roll": // the hull's timbers creak as she leans
        return play("creak", { gain: e.big ? 1.6 : 1 });
      case "shark-bell":
        return play("ship-bell", { rate: 1.25 });
      case "shark-scare":
        return play("bellyflop") && (play("ooh", { delay: 0.25 }), true);
      case "swell-warning": // the ship's bell, and the foghorn under it
        return play("ship-bell") && (play("foghorn", { delay: 0.1 }), true);
      case "waves-horn":
        return play("air-horn");
      case "monster-warning":
        return play("siren");
      // (the flicker and the power coming back stay synthesised: the creator, 4 November 2026, "leave the original")
      case "blackout":
        return play("power-down");
      // ---- animals ----
      case "dog-notice":
        return play("dog-bark");
      case "dog-steal":
      case "dog-bowl":
        return play("dog-growl");
      case "dog-shake":
        return play("dog-shake");
      case "monkey":
        return play("monkey");
      case "monkey-in": // in it goes: a plop, and a happy hoot
        return play("plop", { rate: 0.85 }) && (play("monkey", { delay: 0.3, rate: 1.1 }), true);
      case "monkey-shooed":
        return play("monkey-screech") && (e.out && play("plop", { rate: 0.85 }), true);
      // ---- people and things ----
      case "whistle":
        return play("whistle");
      case "chaos": // (the runner comes out giggling, incidents/runner.mjs)
        return e.kind === "runner" && play("kid-giggle");
      case "runner-fall":
        return play("flop");
      case "red-card":
        return play("whistle") && (play("whistle", { delay: 0.3, rate: 1.04 }), true);
      case "race-go":
        return play("starter");
      case "collision":
      case "slip":
      case "coach-slip":
        return play("thud");
      case "door-open": // the door itself, and the little chime that says a guest has come
        if (!play("door")) return false;
        this.tone(784, t + 0.08, 0.17, 0.11, "sine");
        this.tone(1047, t + 0.17, 0.23, 0.09, "sine");
        return true;
      case "door-close": // a changing room's door swinging shut behind the last one through (the app, from sim.doors)
        return play("door-close");
      case "incident": {
        // the incident itself, heard as it begins (sound-mix.mjs INCIDENT_SOUNDS); its sting is music, played apart
        let any = false;
        for (const [key, opts] of INCIDENT_SOUNDS[e.kind] || []) any = !!play(key, opts) || any;
        return any;
      }
      case "carl-charge": // Carl's signature: the war whoop on his run-up…
        return play("carl-whoop");
      case "carl-jump": // …a falling bomb's whistle while he is in the air (0.8 s), then the cannonball's boom
        return play("bomb-whistle", { rate: 1.5 });
      // ---- the leak (incidents/leak.mjs) ----
      case "hammer-hit": // a blow on the tank's steel
        return play("hammer-hit", { rate: 0.95 + (e.helpers || 1) * 0.04 });
      case "leak-fixed": // the water rushing back into the pool, and a little fanfare
        if (!play("pool-refill")) return false;
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + 0.15 + i * 0.07, 0.25, 0.07, "triangle"));
        return true;
      case "leak-door": // through the PLANT ROOM door
        return play("door");
      case "pole-grab":
        return play("thud", { gain: 0.5, rate: 1.3 });
      case "massage-lie": // flopping onto the padded table, and a contented hum
        if (!play("flop")) return false;
        this.tone(262, t + 0.18, 0.4, 0.06, "triangle", 247);
        return true;
      case "tube-bump":
      case "tube-lost":
      case "bather-bump":
        return play("bonk");
      case "order":
        return play("service-bell");
      case "serve": // the clink of a glass, and an "ahh"
        if (!play("clink")) return false;
        this.tone(330, t + 0.12, 0.3, 0.04, "triangle", 260);
        return true;
      case "tray":
        return play("tray");
      case "selfie-start":
        return play("shutter");
      case "influencer-trip": // someone walks into the influencer: a bump and an "ooh"
        if (!play("bonk")) return false;
        play("ooh", { delay: 0.12, gain: 0.7 });
        return true;
      case "tidy":
      case "towel":
        return play("towel");
      case "loungers-slide":
        return play("scrape");
      case "straightened":
        return play("knock");
      case "dive-bounce": // the second bounce deeper
        return play("springboard", { rate: e.k ? 0.85 : 1 });
      case "dive-launch":
        return play("whoosh", { rate: 1.1 - Math.min(0.3, (e.h || 0) * 0.1) });
      case "dive-result": // the crowd: a cheer for a clean dive, laughter for a flop, a groan for a bored one
        if (e.outcome === "clean" && e.diff >= 0) {
          if (!play("cheer", { delay: 0.1 })) return false;
          [523, 659, 784].forEach((f, i) => this.tone(f, t + 0.1 + i * 0.06, 0.25, 0.05, "triangle"));
          return true;
        }
        if (e.outcome === "flop") return play("laugh", { delay: 0.3 });
        if (e.diff < 0) return play("groan", { delay: 0.1 });
        return false;
    }
    return false;
  }
  // The Wave Pool's sounds (wave-pool.mjs, waves.mjs). True when `type` was one of them.
  waveEffect(type, e, t) {
    if (type === "waves-horn") {
      // The wave pool's horn: two long low blasts (a fifth apart, slightly out of tune with each other, like the real thing).
      for (const [d, f] of [
        [0, 110],
        [0.75, 110],
      ]) {
        this.tone(f, t + d, 0.6, 0.11, "sawtooth", f * 0.99);
        this.tone(f * 1.5, t + d, 0.6, 0.07, "sawtooth", f * 1.49);
        this.tone(f * 2.01, t + d, 0.55, 0.04, "square");
      }
    } else if (type === "wave-launch") {
      // The machine pushes a wave out of its chamber: a deep thump and a rush of water, bigger for a big one.
      const k = e.kind === "monster" ? 2.2 : e.kind === "big" ? 1.4 : 1;
      this.tone(70, t, 0.45 * k, 0.12 * Math.min(1.6, k), "sine", 40);
      this.noise(t, 0.7 * k, 0.05 * k, 260);
    } else if (type === "wave-break") {
      // The crest breaks: a long hiss of white water, a crash for a big one.
      const k = e.kind === "monster" ? 2 : e.kind === "big" ? 1.35 : 1;
      this.noise(t, 1.1 * k, 0.07 * k, 420);
      this.noise(t + 0.05, 0.5 * k, 0.05 * k, 1600);
      if (k > 1) this.tone(90, t, 0.35, 0.1 * k, "sine", 50);
    } else if (type === "monster-warning") {
      // The siren: a wail up and down, twice.
      for (const d of [0, 1.1]) {
        this.tone(440, t + d, 0.55, 0.09, "sawtooth", 880);
        this.tone(880, t + d + 0.55, 0.5, 0.08, "sawtooth", 440);
      }
    } else if (type === "dizzy") {
      // Seeing stars: a wobbly boing, falling.
      for (let i = 0; i < 5; i++) this.tone(760 - i * 70, t + i * 0.07, 0.09, 0.07, "sine", 900 - i * 90);
    } else if (type === "knockout") {
      // Under they go: a glug of bubbles.
      for (let i = 0; i < 6; i++)
        this.tone(300 + ((i * 137) % 260), t + 0.2 + i * 0.06, 0.06, 0.07, "sine", 900);
      this.noise(t, 0.5, 0.12, 500);
    } else if (type === "chant") {
      // "WAVES! WAVES! WAVES!": the crowd's voices, three shouts.
      for (let i = 0; i < 3; i++) {
        this.noise(t + i * 0.42, 0.26, 0.09, 700);
        this.tone(196, t + i * 0.42, 0.24, 0.05, "sawtooth", 175);
        this.tone(247, t + i * 0.42, 0.24, 0.035, "sawtooth", 220);
      }
    } else if (type === "waves-stopped") {
      // The machine winds down.
      this.tone(220, t, 0.9, 0.09, "sawtooth", 55);
      this.noise(t, 0.4, 0.04, 300);
    } else if (type === "tube-lost" || type === "bather-bump") {
      // A rubber squeak and a bonk.
      this.tone(type === "tube-lost" ? 1100 : 260, t, 0.14, 0.09, "sine", type === "tube-lost" ? 600 : 150);
      this.noise(t + 0.05, 0.2, 0.08, 800);
    } else if (type === "tube-ashore") {
      this.tone(320, t, 0.1, 0.07, "triangle", 220);
    } else if (type === "towel") {
      this.noise(t, 0.12, 0.04, 2400);
    } else return false;
    return true;
  }
  // The Rooftop Pool's sounds (rooftop.mjs). True when `type` was one of them.
  roofEffect(type, e, t) {
    if (type === "order") {
      // A guest orders: a little service bell.
      this.tone(1568, t, 0.5, 0.06, "sine");
      this.tone(2349, t, 0.35, 0.025, "sine");
    } else if (type === "serve") {
      // Served: the clink of a glass, and an "ahh".
      this.tone(2637, t, 0.25, 0.07, "sine");
      this.tone(3520, t + 0.02, 0.18, 0.04, "sine");
      this.tone(330, t + 0.12, 0.3, 0.04, "triangle", 260);
    } else if (type === "tray") {
      // A tray off the bar: glasses chinking.
      for (let i = 0; i < 3; i++) this.tone(2200 + i * 330, t + i * 0.05, 0.12, 0.04, "sine");
    } else if (type === "tipsy") {
      // Hic!
      this.tone(520, t, 0.08, 0.1, "square", 880);
      this.noise(t, 0.05, 0.05, 2000);
    } else if (type === "selfie-start") {
      // A phone camera's shutter, twice.
      for (const d of [0, 0.18]) {
        this.noise(t + d, 0.04, 0.12, 4200);
        this.tone(1900, t + d + 0.02, 0.03, 0.05, "square");
      }
    } else if (type === "overboard") {
      // A falling wail and a big splash below.
      this.tone(900, t, 0.6, 0.1, "sawtooth", 250);
      this.noise(t + 0.55, 0.8, 0.18, 380);
      this.tone(80, t + 0.55, 0.4, 0.14, "sine", 45);
    } else if (type === "drop") {
      // The drop: the crowd's "WOO!" over the bass (the song plays the drop itself).
      this.noise(t, 0.9, 0.08, 1200);
      for (const f of [330, 392, 494]) this.tone(f, t, 0.7, 0.03, "sawtooth", f * 1.25);
    } else if (type === "drop-splash") {
      this.noise(t, 0.6, 0.1, 500);
    } else if (type === "tidy") {
      // Fresh towels: a flap and a pat.
      this.noise(t, 0.12, 0.06, 1800);
      this.noise(t + 0.15, 0.06, 0.05, 900);
    } else return false;
    return true;
  }
  // The Cruise Ship's sounds (ship.mjs). True when `type` was one of them.
  shipEffect(type, e, t) {
    if (type === "swell-warning") {
      // The ship's bell, three double rings, and the foghorn under it.
      for (let i = 0; i < 3; i++)
        for (const d of [0, 0.22]) {
          this.tone(1318, t + i * 0.7 + d, 0.9, 0.06, "sine");
          this.tone(1318 * 2.76, t + i * 0.7 + d, 0.3, 0.012, "sine");
        }
      this.tone(98, t + 0.1, 1.6, 0.12, "sawtooth", 96);
      this.tone(147, t + 0.1, 1.6, 0.06, "sawtooth", 145);
    } else if (type === "roll") {
      // The hull's timbers creak as she leans (louder in a big swell).
      const vol = e.big ? 0.05 : 0.03;
      for (let i = 0; i < 4; i++) this.tone(140 + i * 23, t + i * 0.19, 0.22, vol, "sawtooth", 95 + i * 17);
    } else if (type === "loungers-slide") {
      // Lounger feet scraping across the teak.
      for (let i = 0; i < 5; i++) this.noise(t + i * 0.09, 0.12, 0.04, 700 + i * 80);
    } else if (type === "spill") {
      // A wash of water over the coping.
      this.noise(t, 0.9, 0.12, 600);
      this.noise(t + 0.1, 0.5, 0.06, 2200);
    } else if (type === "fell-in") {
      // "Whoa-oa!" and a splash.
      this.tone(620, t, 0.32, 0.09, "triangle", 300);
      this.noise(t + 0.3, 0.7, 0.16, 500);
      this.tone(90, t + 0.3, 0.3, 0.12, "sine", 50);
    } else if (type === "straightened") {
      // The loungers knocked back into line: thunk, thunk, thunk.
      for (let i = 0; i < 3; i++) this.tone(150, t + i * 0.12, 0.08, 0.1, "sine", 90);
    } else return false;
    return true;
  }
  // The Mountain Hot Springs' sounds (onsen.mjs). True when `type` was one of them.
  onsenEffect(type, e, t) {
    if (type === "monkey") {
      // A snow monkey out of the woods: a quick "ook-ook-ook" chatter.
      for (let i = 0; i < 3; i++) this.tone(640 + i * 40, t + i * 0.11, 0.08, 0.07, "triangle", 980 + i * 60);
    } else if (type === "monkey-in") {
      // In it goes: a plop, and a happy hoot.
      this.noise(t, 0.35, 0.12, 600);
      this.tone(70, t, 0.25, 0.1, "sine", 45);
      this.tone(520, t + 0.25, 0.3, 0.07, "triangle", 900);
    } else if (type === "monkey-shooed") {
      // A screech and a scamper through the snow.
      this.tone(1400, t, 0.18, 0.07, "sawtooth", 2100);
      for (let i = 0; i < 5; i++) this.noise(t + 0.15 + i * 0.07, 0.05, 0.05, 1500);
      if (e.out) this.noise(t, 0.3, 0.1, 700);
    } else if (type === "step-in") {
      // Stepping down into the hot water.
      this.noise(t, 0.25, 0.05, 700);
    } else if (type === "sit-in") {
      // Settling in up to the shoulders: a contented "ahh".
      this.tone(330, t, 0.5, 0.03, "triangle", 262);
      this.noise(t, 0.4, 0.03, 500);
    } else return false;
    return true;
  }
  // The Jumping Pool's sounds (dive.mjs). True when `type` was one of them.
  diveEffect(type, e, t) {
    if (type === "dive-bounce") {
      // The springboard: a twangy boing, deeper on the second bounce.
      this.tone(e.k ? 150 : 210, t, 0.32, 0.12, "triangle", e.k ? 340 : 420);
      this.noise(t, 0.05, 0.04, 1200);
    } else if (type === "dive-launch") {
      // Off the board: a whoosh, longer from higher up.
      this.noise(t, 0.25 + (e.h || 0) * 0.15, 0.05, 2400);
    } else if (type === "dive-splash") {
      if (e.ball) {
        // A cannonball: a deep boom and a wall of water.
        this.tone(70, t, 0.6, 0.3, "sine", 32);
        this.noise(t, 1.1, 0.24, 380);
        this.noise(t + 0.1, 0.8, 0.12, 1600);
      } else if (e.flat) {
        // A flop: SMACK! (a sharp crack and a slap of water), and the crowd's "ooooh".
        this.noise(t, 0.08, 0.35, 5200);
        this.tone(130, t, 0.18, 0.22, "square", 60);
        this.noise(t + 0.04, 0.6, 0.15, 650);
        [392, 370, 349].forEach((f, i) => this.tone(f, t + 0.25 + i * 0.12, 0.3, 0.035, "sine", f * 0.94));
      } else if (e.outcome === "clean") {
        // A rip entry: a neat little plop.
        this.tone(900, t, 0.08, 0.08, "sine", 380);
        this.noise(t, 0.25, 0.06, 1800);
      } else {
        // Splashy.
        this.noise(t, 0.45, 0.12, 900);
        this.tone(220, t, 0.15, 0.08, "sine", 120);
      }
    } else if (type === "dive-result") {
      // The crowd at the poolside: a cheer for a clean dive, laughter for a flop, a groan for a bored one.
      if (e.outcome === "clean" && e.diff >= 0) {
        this.noise(t + 0.1, 0.9, 0.06, 1500);
        [523, 659, 784].forEach((f, i) => this.tone(f, t + 0.1 + i * 0.06, 0.25, 0.05, "triangle"));
      } else if (e.outcome === "flop")
        for (let i = 0; i < 5; i++)
          this.tone(480 + (i % 2) * 90, t + 0.3 + i * 0.09, 0.07, 0.04, "triangle", 420);
      else if (e.diff < 0) this.tone(240, t + 0.1, 0.5, 0.05, "sawtooth", 160);
    } else if (type === "dive-scared") {
      // A nervous gulp.
      this.tone(320, t, 0.12, 0.06, "sine", 180);
      this.tone(260, t + 0.18, 0.1, 0.05, "sine", 150);
    } else if (type === "dive-chicken") {
      // Bawk-bawk-bawk.
      for (let i = 0; i < 3; i++) this.tone(720 + i * 30, t + i * 0.13, 0.08, 0.08, "square", 520);
    } else if (type === "dive-check") {
      // The coach checks a show-off: a ding, or a "wah-wah" when they were bluffing.
      if (e.real) this.tone(1320, t, 0.3, 0.07, "sine");
      else
        [392, 370, 349, 330].forEach((f, i) => this.tone(f, t + i * 0.16, 0.18, 0.07, "triangle", f * 0.97));
    } else if (type === "board-open") {
      // A whistle: the next board is open.
      this.tone(2100, t, 0.12, 0.07, "sine", 2300);
      this.tone(2100, t + 0.18, 0.3, 0.07, "sine", 2500);
    } else return false;
    return true;
  }
  // Incident sting: a brass-style stab under a short motif of its own, so each problem is recognisable by ear.
  // The first sighting gets a longer tail while the lesson is on screen.
  sting(kind, first = false) {
    if (!this.ctx || !this.enabled) return;
    if (this.later(() => this.sting(kind, first))) return;
    this.duck(DUCKS.sting);
    const t = this.ctx.currentTime,
      danger = [
        "cramp",
        "spill",
        "fish-loose",
        "blackout",
        "tower-go",
        "crash",
        "knockout",
        "overboard",
        "monkey-in",
        "dive-fail",
      ].includes(kind);
    // The hit: a low thump, a burst of air, and a two-note stab (a tritone when someone is in danger).
    this.tone(95, t, 0.35, 0.3, "sine", 45);
    this.noise(t, 0.25, 0.12, 700);
    for (const f of danger ? [233, 330] : [262, 392]) {
      this.tone(f, t, 0.42, 0.09, "sawtooth");
      this.tone(f * 2, t + 0.01, 0.3, 0.035, "square");
    }
    const at = t + 0.22,
      motif = {
        cramp: () => [988, 1175, 988, 1175].forEach((f, i) => this.tone(f, at + i * 0.1, 0.09, 0.1, "sine")),
        stomach: () => {
          this.tone(196, at, 0.2, 0.16, "triangle", 185);
          this.tone(147, at + 0.24, 0.35, 0.16, "triangle", 131);
        },
        spill: () =>
          [392, 370, 349, 262].forEach((f, i) =>
            this.tone(f, at + i * 0.13, 0.2, 0.12, "sawtooth", f * 0.97),
          ),
        fish: () =>
          [523, 659, 784, 1047].forEach((f, i) => this.tone(f, at + i * 0.05, 0.08, 0.08, "sine", f * 1.3)),
        "fish-loose": () => {
          this.noise(at, 0.35, 0.14, 500);
          [880, 740, 587].forEach((f, i) => this.tone(f, at + 0.08 + i * 0.1, 0.12, 0.1, "sine", f * 0.8));
        },
        dog: () =>
          [0, 0.2].forEach((d) => {
            this.tone(420, at + d, 0.1, 0.16, "square", 620);
            this.noise(at + d, 0.07, 0.07, 900);
          }),
        karen: () => {
          [0, 1, 2].forEach((i) =>
            this.tone(520 - i * 70, at + i * 0.17, 0.2, 0.12, "sawtooth", 360 - i * 50),
          );
          this.noise(at + 0.5, 0.15, 0.06, 2800);
        },
        // A spa's three soft bells, rising (someone is waiting on the massage table).
        massage: () => [659, 784, 988].forEach((f, i) => this.tone(f, at + i * 0.16, 0.35, 0.09, "sine")),
        carl: () => {
          this.tone(1800, at, 0.3, 0.07, "sine", 2400);
          this.tone(160, at + 0.05, 0.45, 0.12, "sawtooth", 420);
        },
        flicker: () => flickerTicks(0, 1.4).forEach((d) => this.tone(118, at + d, 0.05, 0.08, "square")),
        blackout: () => this.tone(660, at, 0.7, 0.13, "sawtooth", 60),
        tower: () => [0, 1, 2, 3, 4, 5, 6].forEach((i) => this.noise(at + i * 0.055, 0.04, 0.09, 1800)),
        "tower-go": () => {
          [0, 1, 2, 3, 4, 5, 6, 7, 8].forEach((i) => this.noise(at + i * 0.04, 0.03, 0.1, 1800));
          this.tone(300, at + 0.36, 0.3, 0.12, "triangle", 1200);
        },
        crash: () =>
          [440, 415, 392, 311].forEach((f, i) => this.tone(f, at + i * 0.12, 0.2, 0.12, "sawtooth")),
        rush: () => {
          this.tone(233, at, 0.16, 0.14, "square");
          this.tone(311, at + 0.2, 0.3, 0.14, "square");
        },
        closure: () => [0, 1, 2].forEach((i) => this.tone(880, at + i * 0.16, 0.08, 0.1, "square")),
        team: () => this.tone(1500, at, 0.4, 0.09, "sine", 2300),
        storm: () => {
          this.noise(at, 0.7, 0.16, 320);
          this.tone(92, at, 0.8, 0.16, "sawtooth", 46);
          [0.34, 0.5].forEach((d) => this.noise(at + d, 0.05, 0.08, 2400));
        },
        dizzy: () =>
          [0, 1, 2, 3].forEach((i) =>
            this.tone(700 - i * 60, at + i * 0.09, 0.1, 0.09, "sine", 860 - i * 80),
          ),
        knockout: () => {
          this.noise(at, 0.6, 0.16, 300);
          [523, 392, 330, 262].forEach((f, i) =>
            this.tone(f, at + 0.1 + i * 0.1, 0.12, 0.1, "sine", f * 0.7),
          );
        },
        shark: () =>
          [0, 0.34, 0.62, 0.8].forEach((d, i) =>
            this.tone(i % 2 ? 123 : 98, at + d, 0.23, 0.15, "sawtooth", 74),
          ),
        monster: () => [0, 0.45].forEach((d) => this.tone(440, at + d, 0.4, 0.1, "sawtooth", 880)),
        // (the influencer on the deck: the same three shutter clicks, then a little "ding")
        influencer: () => {
          [0, 0.16, 0.32].forEach((d) => {
            this.noise(at + d, 0.04, 0.12, 4200);
            this.tone(1900, at + d + 0.02, 0.03, 0.05, "square");
          });
          this.tone(1320, at + 0.5, 0.25, 0.07, "sine");
        },
        selfie: () =>
          [0, 0.16, 0.32].forEach((d) => {
            this.noise(at + d, 0.04, 0.12, 4200);
            this.tone(1900, at + d + 0.02, 0.03, 0.05, "square");
          }),
        overboard: () => {
          this.tone(1200, at, 0.55, 0.1, "sine", 300);
          this.noise(at + 0.5, 0.5, 0.14, 420);
        },
        monkey: () =>
          [0, 1, 2, 3].forEach((i) =>
            this.tone(700 + (i % 2) * 180, at + i * 0.09, 0.08, 0.09, "triangle", 1100),
          ),
        "monkey-in": () => {
          this.noise(at, 0.4, 0.14, 500);
          [1200, 1500, 1200].forEach((f, i) =>
            this.tone(f, at + 0.2 + i * 0.1, 0.09, 0.08, "sawtooth", f * 1.3),
          );
        },
        // A failed jump: a slide-whistle fall and a belly-smack.
        "dive-fail": () => {
          this.tone(1400, at, 0.6, 0.09, "sine", 220);
          this.noise(at + 0.6, 0.12, 0.2, 4800);
        },
        // A line-cutter: an indignant "hey-hey!".
        "line-cut": () => [0, 0.18].forEach((d) => this.tone(620, at + d, 0.12, 0.1, "sawtooth", 480)),
        "big-showcase": () =>
          [523, 659, 784, 1047].forEach((f, i) => this.tone(f, at + i * 0.08, 0.2, 0.08, "triangle")),
        class: () =>
          [0, 1, 2, 3, 4].forEach((i) =>
            this.tone(500 + i * 90, at + i * 0.06, 0.1, 0.07, "sine", 900 + i * 60),
          ),
      }[kind];
    motif?.();
    if (first)
      (danger ? [233, 277, 330] : [262, 330, 392]).forEach((f, i) =>
        this.tone(f, t + 0.75 + i * 0.02, 1.1, 0.045, "triangle"),
      );
  }
  // A save: the crowd on the deck cheers (a swell of voices and a scatter of claps) over a rising fanfare.
  cheer(tier = 1) {
    if (!this.ctx || !this.enabled) return;
    if (this.later(() => this.cheer(tier))) return;
    const t = this.ctx.currentTime,
      big = tier > 1,
      length = big ? 1.4 : 0.8;
    // The crowd recorded (a cheer, a roar for a big one), the game's own little fanfare on top; synthesised voices without it.
    if (this.sfx(big ? "roar" : "cheer", t)) {
      (big ? [523, 659, 784, 1047] : [659, 784, 1047]).forEach((n, i) =>
        this.tone(n, t + i * 0.07, 0.22, big ? 0.11 : 0.08, "triangle"),
      );
      return;
    }
    const b = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * length), this.ctx.sampleRate),
      d = b.getChannelData(0);
    // Voices: noise with a quick swell and a long fall, gently wobbling like a crowd.
    for (let i = 0; i < d.length; i++) {
      const x = i / d.length,
        env = Math.min(1, x * 9) * Math.pow(1 - x, 1.6);
      d[i] = (Math.random() * 2 - 1) * env * (0.75 + 0.25 * Math.sin(i / 700));
    }
    const s = this.ctx.createBufferSource(),
      f = this.ctx.createBiquadFilter(),
      g = this.ctx.createGain();
    s.buffer = b;
    f.type = "bandpass";
    f.frequency.value = 1100;
    f.Q.value = 0.7;
    g.gain.value = big ? 0.2 : 0.12;
    s.connect(f);
    f.connect(g);
    g.connect(this.out());
    s.onended = () => release(s, f, g);
    s.start(t);
    for (let i = 0; i < (big ? 12 : 6); i++)
      this.noise(t + 0.05 + Math.random() * length * 0.7, 0.03, 0.08, 2600);
    (big ? [523, 659, 784, 1047] : [659, 784, 1047]).forEach((n, i) =>
      this.tone(n, t + i * 0.07, 0.22, big ? 0.11 : 0.08, "triangle"),
    );
    this.tone(110, t, 0.18, 0.2, "sine", 60);
  }
  // ---- the menu's recorded music and its buttons (20 October 2026) ----------------------------------------------------
  // Recorded once and looped (assets/audio/menu-*.mp3, made seamless before encoding): `startMenu` fades a track up with the
  // ambience of the empty hall under it, `stopMenu` fades it out. The encoder's padding is left out of the loop by looping
  // between the first and the last sound in the file.
  async buffer(url) {
    if (!this.ctx) return null;
    if (!this.buffers.has(url))
      this.buffers.set(
        url,
        fetch(url)
          .then((r) => {
            if (!r.ok) throw new Error("HTTP " + r.status);
            return r.arrayBuffer();
          })
          .then((data) => this.ctx.decodeAudioData(data)),
      );
    try {
      return await this.buffers.get(url);
    } catch {
      this.buffers.delete(url);
      return null;
    }
  }
  preloadMenu() {
    if (!this.ctx) return;
    for (const url of Object.values(MENU_AUDIO)) this.buffer(url);
  }
  async startMenu(track = "theme", { fade = 3, level = 1 } = {}) {
    if (!this.ctx) return;
    if (this.menu?.track === track) {
      this.menuToken++;
      return this.menuLevel(level, fade);
    }
    this.stopMenu(0.8); // (which also cancels a track still loading)
    const token = this.menuToken;
    const [music, air] = await Promise.all([
      this.buffer(MENU_AUDIO[track]),
      this.buffer(MENU_AUDIO.ambience),
    ]);
    if (token !== this.menuToken || !music) return;
    const ctx = this.ctx,
      t = ctx.currentTime + 0.05,
      gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(level, t + fade);
    gain.connect(this.musicBus);
    const nodes = [];
    for (const [buf, vol] of [
      [music, 1],
      [air, 0.5],
    ]) {
      if (!buf) continue;
      const source = ctx.createBufferSource(),
        g = ctx.createGain(),
        [from, to] = loopPoints(buf);
      source.buffer = buf;
      source.loop = true;
      source.loopStart = from;
      source.loopEnd = to;
      g.gain.value = vol;
      source.connect(g);
      g.connect(gain);
      source.start(t, from);
      nodes.push(source, g);
    }
    this.menu = { track, gain, nodes, level };
  }
  menuLevel(level, fade = 1) {
    const m = this.menu;
    if (!m || !this.ctx) return;
    const t = this.ctx.currentTime,
      g = m.gain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(level, t + fade);
    m.level = level;
  }
  stopMenu(fade = 1) {
    this.menuToken++;
    const m = this.menu;
    if (!m || !this.ctx) return;
    this.menu = null;
    const t = this.ctx.currentTime,
      g = m.gain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0, t + fade);
    setTimeout(
      () => {
        for (const node of m.nodes)
          try {
            node.stop?.();
          } catch {}
        release(...m.nodes, m.gain);
      },
      fade * 1000 + 150,
    );
  }
  // The page hidden: the menu's music waits silent (it is not the shift's, which `playing` stops).
  menuHush(hushed) {
    if (this.menu) this.menuLevel(hushed ? 0 : this.menu.level, hushed ? 0.2 : 1.2);
  }
  // The little things of the menu's stage (2 January 2027): `name` is a key of MENU_THINGS ("fly", "clap", "mop"…), played from
  // its recording, or as a small synthesised one until that is in. Returns the recording's voice (`steal` stops it early).
  menuSound(name) {
    const thing = MENU_THINGS[name];
    if (!thing || !this.ctx || !this.enabled) return false;
    const [key, standIn] = thing,
      t = this.ctx.currentTime;
    return this.sfx(key, t) || void standIn(this, t);
  }
  // A menu button: "hover" (a soft tick, a hair different every time) or "click" (with a short tail).
  ui(kind) {
    if (!this.ctx || !this.enabled) return;
    const url = MENU_AUDIO[kind === "hover" ? "hover" : "click"];
    const ready = this.buffers.get(url);
    if (!ready) return void this.buffer(url);
    ready.then(
      (buf) => {
        if (!buf || !this.ctx) return;
        const source = this.ctx.createBufferSource(),
          g = this.ctx.createGain();
        source.buffer = buf;
        source.playbackRate.value = kind === "hover" ? 0.96 + Math.random() * 0.08 : 1;
        g.gain.value = kind === "hover" ? 0.45 : 0.8;
        source.connect(g);
        g.connect(this.uiBus);
        source.onended = () => release(source, g);
        source.start();
      },
      () => {},
    );
  }
  // A thing on the menu's stage that was clicked (scene/menu-play.mjs, 2 January 2027), on the interface's mix: its recording
  // (`menu-<name>`, audio-files.mjs) when it is in, else a small synthesised stand-in. `seconds`: how long the fly is about.
  // Returns a handle for what may have to be cut short (the fly, when START is pressed).
  menuTap(name, seconds = 1) {
    if (!this.ctx || !this.enabled || !this.uiBus) return null;
    const t = this.ctx.currentTime,
      key = "menu-" + ({ startle: "cloth", slide: "cloth", ding: "clock" }[name] || name);
    // (the clock's recording is its whole whirl and ding; the other two have no recording of their own)
    if (name === "ding" && this.sfxTakes?.[key]?.length) return null;
    const voice = name === "startle" ? false : this.sfx(key, t, { bus: this.uiBus });
    if (voice) {
      if (name !== "fly" || voice === true) return null;
      voice.s.loop = true;
      voice.s.stop(t + seconds);
      return { stop: () => this.steal(voice) };
    }
    const out = this.ctx.createGain();
    out.connect(this.uiBus);
    const nodes = [out];
    const note = (freq, at, length, vol, type = "sine", to = null) => {
      const o = this.ctx.createOscillator(),
        g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t + at);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t + at + length);
      g.gain.setValueAtTime(0, t + at);
      g.gain.linearRampToValueAtTime(vol, t + at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + at + length);
      o.connect(g);
      g.connect(out);
      o.onended = () => release(o, g);
      o.start(t + at);
      o.stop(t + at + length + 0.03);
      return o;
    };
    // a puff of filtered hiss: rustles, cloth, water
    const puff = (at, length, vol, freq, type = "bandpass", q = 0.8) => {
      const s = this.ctx.createBufferSource(),
        f = this.ctx.createBiquadFilter(),
        g = this.ctx.createGain(),
        hiss = this.hissBuffer();
      s.buffer = hiss;
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      g.gain.setValueAtTime(0, t + at);
      g.gain.linearRampToValueAtTime(vol, t + at + length * 0.25);
      g.gain.linearRampToValueAtTime(0, t + at + length);
      s.connect(f);
      f.connect(g);
      g.connect(out);
      s.onended = () => release(s, f, g);
      s.start(t + at, Math.random() * Math.max(0, hiss.duration - length), length);
    };
    if (name === "fly") {
      // a thin buzz that wavers as it goes round
      const o = this.ctx.createOscillator(),
        g = this.ctx.createGain(),
        f = this.ctx.createBiquadFilter();
      o.type = "sawtooth";
      f.type = "lowpass";
      f.frequency.value = 900;
      for (let at = 0; at < seconds; at += 0.16) {
        o.frequency.linearRampToValueAtTime(190 + Math.random() * 60, t + at);
        g.gain.linearRampToValueAtTime(0.008 + Math.random() * 0.018, t + at);
      }
      g.gain.linearRampToValueAtTime(0, t + seconds);
      o.connect(f);
      f.connect(g);
      g.connect(out);
      o.onended = () => release(o, f, g, out);
      o.start(t);
      o.stop(t + seconds + 0.05);
      return {
        stop: () => {
          out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
          o.stop(this.ctx.currentTime + 0.1);
        },
      };
    }
    if (name === "clap") puff(0, 0.07, 0.3, 1500, "bandpass", 1.4);
    else if (name === "startle") note(420, 0, 0.16, 0.08, "triangle", 760);
    else if (name === "rustle") for (let i = 0; i < 4; i++) puff(i * 0.09, 0.14, 0.07, 3600 - i * 300);
    else if (name === "plop") {
      note(320, 0, 0.14, 0.14, "sine", 880);
      puff(0.02, 0.16, 0.05, 2400);
    } else if (name === "mop") {
      note(190, 0, 0.09, 0.16, "triangle", 90);
      puff(0, 0.14, 0.12, 700);
      note(160, 0.22, 0.07, 0.08, "triangle", 90);
    } else if (name === "slide" || name === "cloth") puff(0, 0.28, 0.06, 1100);
    else if (name === "bucket") {
      note(620, 0, 0.22, 0.05, "triangle", 590);
      puff(0.14, 0.3, 0.08, 1700);
    } else if (name === "clock") for (let i = 0; i < 18; i++) puff(i * 0.09, 0.02, 0.1, 3200, "bandpass", 4);
    else if (name === "ding") {
      note(1568, 0, 0.9, 0.09);
      note(2093, 0, 0.6, 0.035);
    } else if (name === "knock")
      for (const at of [0, 0.28]) {
        note(150, at, 0.1, 0.22, "sine", 80);
        puff(at, 0.05, 0.12, 900);
      }
    else if (name === "birds")
      for (const [at, f] of [
        [0.1, 2700],
        [0.24, 3100],
        [0.62, 2500],
        [0.75, 2900],
      ])
        note(f, at, 0.09, 0.028, "sine", f * 1.25);
    else if (name === "tile") note(1750, 0, 0.18, 0.06, "sine", 1700);
    setTimeout(() => release(...nodes), 2500);
    return null;
  }
  toggle() {
    this.enabled = !this.enabled;
    if (this.master) this.master.gain.setTargetAtTime(this.masterLevel(), this.ctx.currentTime, 0.05);
    if (this.enabled) this.init();
    return this.enabled;
  }
}
