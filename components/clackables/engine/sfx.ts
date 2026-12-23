// Sound for the toys: CC0 recordings (clips.ts), plus a small drum machine for music. Browsers allow
// audio only after a click, tap or key, so nothing plays before the first one. The recordings are
// decoded ahead of it, so the first tap is already in time.

import { clamp } from "./motion";

export type Cue = "click" | "switch" | "key" | "chime" | "ping" | "clunk" | "servo" | "throw" | "impact";

// each cue's place in the mix: clicks quiet, impacts louder
const LEVEL: Record<Cue, number> = {
  click: 0.35, switch: 0.45, key: 0.4, chime: 0.4, ping: 0.35, clunk: 0.5, servo: 0.3, throw: 0.45, impact: 0.7,
};
// objects being struck, with a lift for the recordings that are quiet for their peak
const HITS = {
  clack: 1, clunk: 1, press: 1.4, tick: 1, snap: 1, latch: 1, thud: 1, wood: 1, plastic: 1, rubber: 1.5,
  metal: 1, glass: 1.6, bell: 1.4, coin: 1, paper: 2, pop: 1,
};
export type Hit = keyof typeof HITS;
const BEEP_HZ = 4042; // the pitch of the recorded beep
const STORE = "clackables:sound";
const MASTER = 0.62;

let ctx: AudioContext | null = null;
let out: GainNode;
let shots: GainNode; // short sounds: cut by every new tap
let held: GainNode; // motors and music: cut when another toy is tapped
let noise: AudioBuffer;
const clips = new Map<string, { buf: AudioBuffer; from: number }>();
let loading = false;
let muted = false;
const listeners = new Set<() => void>();

export const isMuted = () => muted;
export function setMuted(next: boolean) {
  muted = next;
  localStorage.setItem(STORE, next ? "off" : "on");
  if (ctx) out.gain.setTargetAtTime(next ? 0 : MASTER, ctx.currentTime, 0.03);
  listeners.forEach((fn) => fn());
}
export function onMuted(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

function load() {
  if (loading) return;
  loading = true;
  const decoder = new OfflineAudioContext(1, 1, 44100); // decodes without a gesture
  void import("./clips").then(({ CLIPS }) => {
    for (const [name, data] of Object.entries(CLIPS))
      decoder
        .decodeAudioData(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer)
        .then((buf) => {
          const first = buf.getChannelData(0).findIndex((v) => Math.abs(v) > 0.02);
          clips.set(name, { buf, from: Math.max(0, first / buf.sampleRate - 0.001) });
        })
        .catch((e) => console.warn(`sound "${name}" did not load`, e));
  });
}

function channel(c: AudioContext) {
  const g = c.createGain();
  g.connect(out);
  return g;
}
/** Silences a channel, with whatever is still queued on it, and hands back a fresh one. */
function cut(c: AudioContext, old: GainNode) {
  old.gain.setTargetAtTime(0, c.currentTime, 0.01);
  window.setTimeout(() => old.disconnect(), 80);
  return channel(c);
}

// One toy is heard at a time. A toy that lost its turn stays quiet until it is tapped again.
let speaker: object | null = null;
let acting: object | null = null;
const quiet = new WeakSet<object>();
/** A new tap: stops what was sounding, and gives this toy the floor. */
export function takeTurn(toy: object) {
  quiet.delete(toy);
  const other = speaker !== toy;
  if (other && speaker) quiet.add(speaker);
  speaker = toy;
  if (!ctx) return;
  shots = cut(ctx, shots);
  if (!other) return;
  current?.stop();
  held = cut(ctx, held);
}
/** Runs a toy's own code, so that the sounds it makes are known to be its own. */
export function actAs<T>(toy: object, run: () => T): T {
  acting = toy;
  try {
    return run();
  } finally {
    acting = null;
  }
}

function unlock(e: Event) {
  if (!e.isTrusted) return; // only a real press may start sound
  if (!ctx) {
    ctx = new AudioContext();
    out = ctx.createGain();
    out.gain.value = muted ? 0 : MASTER;
    // a limiter, so five toys going at once never clip
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -8;
    limit.ratio.value = 12;
    limit.attack.value = 0.002;
    limit.release.value = 0.12;
    out.connect(limit).connect(ctx.destination);
    shots = channel(ctx);
    held = channel(ctx);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended" && !document.hidden) void ctx.resume();
}

let users = 0;
const GESTURES = ["pointerdown", "keydown", "touchend", "click"] as const;
const onVisibility = () => {
  if (ctx) void (document.hidden ? ctx.suspend() : ctx.resume());
};
/** Every mounted toy calls this; the listeners exist once, while any toy is on the page. */
export function startSound() {
  if (users++ === 0) {
    muted = localStorage.getItem(STORE) === "off";
    listeners.forEach((fn) => fn());
    load();
    GESTURES.forEach((g) => window.addEventListener(g, unlock, { capture: true }));
    document.addEventListener("visibilitychange", onVisibility);
  }
  return () => {
    if (--users > 0) return;
    GESTURES.forEach((g) => window.removeEventListener(g, unlock, { capture: true }));
    document.removeEventListener("visibilitychange", onVisibility);
  };
}

const live = () => (ctx && !muted && !document.hidden && !(acting && quiet.has(acting)) ? ctx : null);

// ---------- one-shots ----------

/** Starts a recording at its first audible moment, so MP3 padding never makes it late. */
function start(name: string, level: number, rate: number, delay = 0) {
  const c = live();
  const clip = clips.get(name);
  if (!c || !clip) return null;
  const at = c.currentTime + delay;
  const src = c.createBufferSource();
  src.buffer = clip.buf;
  src.playbackRate.value = rate;
  const g = c.createGain();
  g.gain.value = level;
  src.connect(g).connect(shots);
  src.start(at, clip.from);
  return { src, g, at, length: clip.buf.duration - clip.from };
}

/** Plays a recorded cue. `delay` is in seconds. */
export function play(cue: Cue, o: { rate?: number; gain?: number; delay?: number } = {}) {
  start(cue, LEVEL[cue] * (o.gain ?? 1), o.rate ?? 1, o.delay);
}

/** A real object being struck. `size` above 1 is a bigger, deeper object; `delay` is in seconds. */
export function hit(name: Hit, o: { size?: number; gain?: number; delay?: number } = {}) {
  start(`hit-${name}`, 0.5 * HITS[name] * (o.gain ?? 1), (0.97 + Math.random() * 0.06) / (o.size ?? 1), o.delay);
}

type Voice = { at?: number; dur: number; gain?: number; into?: AudioNode };

function shaped(c: AudioContext, { at = 0, dur, gain = 0.2, into = shots }: Voice, attack = 0.004) {
  const t = Math.max(c.currentTime, at);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(into);
  return { g, t };
}
function note(c: AudioContext, o: Voice & { from: number; to?: number; type?: OscillatorType; attack?: number }) {
  const { g, t } = shaped(c, o, o.attack);
  const osc = c.createOscillator();
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(o.from, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + o.dur * 0.8);
  osc.connect(g);
  osc.start(t);
  osc.stop(t + o.dur + 0.02);
}
function air(c: AudioContext, o: Voice & { from: number; to?: number; pass?: BiquadFilterType; q?: number; attack?: number }) {
  const { g, t } = shaped(c, o, o.attack);
  const src = c.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = o.pass ?? "bandpass";
  f.Q.value = o.q ?? 0.8;
  f.frequency.setValueAtTime(o.from, t);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + o.dur);
  src.connect(f).connect(g);
  src.start(t, Math.random() * 0.5);
  src.stop(t + o.dur + 0.02);
}

/** An instrument's voice, for what no single recording can play in tune: strings, drums, horns, motors. */
export function tone(from: number, o: { to?: number; dur?: number; gain?: number; type?: OscillatorType; delay?: number } = {}) {
  const c = live();
  if (c) note(c, { from, to: o.to, dur: o.dur ?? 0.12, gain: o.gain ?? 0.12, type: o.type ?? "square", at: c.currentTime + (o.delay ?? 0) });
}
/** A jet of gas or steam, a snare, a cymbal: plain filtered noise. */
export function hiss(from: number, to: number, dur: number, gain = 0.25) {
  const c = live();
  if (c) air(c, { from, to, dur, gain, attack: dur * 0.35 });
}
/** A recorded beep tuned to a pitch, which can slide. `delay` is in seconds. */
export function blip(from: number, o: { to?: number; dur?: number; gain?: number; delay?: number } = {}) {
  const dur = o.dur ?? 0.12;
  const gain = 1.2 * (o.gain ?? 0.12);
  const v = start("blip", gain, from / BEEP_HZ, o.delay);
  if (!v) return;
  if (o.to) v.src.playbackRate.setValueAtTime(from / BEEP_HZ, v.at).exponentialRampToValueAtTime(o.to / BEEP_HZ, v.at + dur * 0.8);
  v.src.loop = true; // the recording is one steady tone, so a long note can repeat it
  v.src.loopStart = 0.06;
  v.src.loopEnd = 0.14;
  v.g.gain.setValueAtTime(0.0001, v.at).exponentialRampToValueAtTime(gain, v.at + 0.004).setValueAtTime(gain, v.at + 0.004 + dur * 0.3).exponentialRampToValueAtTime(0.0001, v.at + dur);
  v.src.stop(v.at + dur + 0.02);
}
/** A recorded whoosh stretched to `dur`, rising or falling the way the two pitches do. */
export function whoosh(from: number, to: number, dur: number, gain = 0.25) {
  const length = clips.get("whoosh")?.buf.duration ?? 0.5;
  const rate = clamp(length / dur, 0.25, 3);
  const v = start("whoosh", 0.0001, rate);
  if (!v) return;
  const bend = clamp((to / from) ** 0.2, 0.7, 1.4);
  v.src.loop = dur * rate > v.length * 1.3; // a very long one breathes more than once
  v.src.playbackRate.setValueAtTime(rate / Math.sqrt(bend), v.at).linearRampToValueAtTime(rate * Math.sqrt(bend), v.at + dur);
  v.g.gain.setValueAtTime(0.0001, v.at).linearRampToValueAtTime(gain * 0.8, v.at + dur * 0.15);
  v.g.gain.setValueAtTime(gain * 0.8, v.at + dur * 0.7).linearRampToValueAtTime(0.0001, v.at + dur);
  v.src.stop(v.at + dur + 0.02);
}

// ---------- held sounds ----------

const LOOP = { engine: 36602 / 44100, rumble: 68355 / 44100 };
export type Drone = { set(level: number): void; stop(): void };
/** A continuous sound whose loudness and pitch follow `set(0..1)`; it makes nothing until set. */
export function drone(kind: "engine" | "rumble"): Drone {
  let src: AudioBufferSourceNode | null = null;
  let on: GainNode;
  let gain: GainNode;
  let filter: BiquadFilterNode;
  return {
    set(level) {
      const l = clamp(level);
      if (src && on !== held) {
        src.stop(ctx!.currentTime + 0.1); // another toy took the floor
        src = null;
      }
      if (!src) {
        const c = l > 0.02 ? live() : null;
        const buf = clips.get(kind)?.buf;
        if (!c || !buf) return;
        gain = c.createGain();
        gain.gain.value = 0;
        filter = c.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = kind === "engine" ? 6000 : 300;
        src = c.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.loopStart = 0.06; // clear of the MP3's padding; the recording repeats exactly after LOOP seconds
        src.loopEnd = src.loopStart + LOOP[kind];
        on = held;
        src.connect(filter).connect(gain).connect(on);
        src.start(0, 0.06);
      }
      const t = ctx!.currentTime;
      gain.gain.setTargetAtTime(l < 0.02 ? 0 : kind === "engine" ? l * 0.5 : l * 0.75, t, 0.06);
      if (kind === "engine") src.playbackRate.setTargetAtTime(0.7 + l * 0.95, t, 0.07);
      else filter.frequency.setTargetAtTime(300 + l * 1500, t, 0.08);
    },
    stop() {
      if (!src) return;
      gain.gain.setTargetAtTime(0, ctx!.currentTime, 0.05);
      src.stop(ctx!.currentTime + 0.3);
      src = null;
    },
  };
}

// ---------- drum machine ----------

/** Voices for a looped pattern; `at` is the audio clock time to sound on. */
export type Band = {
  kick(at: number): void;
  snare(at: number): void;
  hat(at: number, open?: boolean): void;
  bass(at: number, hz: number, dur: number): void;
  keys(at: number, hz: readonly number[], dur: number): void;
};
export type Loop = {
  /** Steps played so far, fractional. It follows the audio clock, so what moves is what sounds. */
  position(): number;
  /** False once it has reached its end, been stopped, or given way to another loop. */
  playing(): boolean;
  stop(): void;
};

/** Every beat is this many sixteenths: four bars, then it winds down by itself. */
export const LOOP_STEPS = 64;
let current: Loop | null = null;

/** Runs `onStep` just ahead of the audio clock, `stepSeconds` apart, for LOOP_STEPS or until stopped.
 *  One loop plays at a time: starting another stops the last. */
export function startLoop(stepSeconds: number, onStep: (band: Band, step: number, at: number) => void): Loop | null {
  const c = ctx;
  if (!c || (acting && quiet.has(acting))) return null;
  current?.stop();
  const bus = c.createGain();
  const tone = c.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 9000;
  bus.connect(tone).connect(held);
  const band: Band = {
    kick(at) {
      note(c, { at, from: 150, to: 44, dur: 0.32, gain: 0.85, into: bus });
      air(c, { at, from: 2500, dur: 0.02, gain: 0.25, into: bus });
    },
    snare(at) {
      air(c, { at, from: 1900, dur: 0.17, gain: 0.55, q: 0.5, into: bus });
      note(c, { at, from: 210, to: 150, dur: 0.1, gain: 0.3, type: "triangle", into: bus });
    },
    hat: (at, open) => air(c, { at, from: 8000, pass: "highpass", dur: open ? 0.2 : 0.045, gain: open ? 0.13 : 0.16, into: bus }),
    bass(at, hz, dur) {
      note(c, { at, from: hz, dur, gain: 0.42, type: "triangle", attack: 0.012, into: bus });
      note(c, { at, from: hz, dur, gain: 0.25, attack: 0.012, into: bus });
    },
    keys(at, hz, dur) {
      for (const f of hz) {
        note(c, { at, from: f, dur, gain: 0.075, type: "triangle", attack: 0.015, into: bus });
        note(c, { at, from: f * 2.003, dur: dur * 0.6, gain: 0.03, attack: 0.01, into: bus });
      }
    },
  };
  const start = c.currentTime + 0.12;
  let next = 0;
  const pump = () => {
    if (c.currentTime >= start + LOOP_STEPS * stepSeconds) return loop.stop();
    while (next < LOOP_STEPS && start + next * stepSeconds < c.currentTime + 0.12) {
      const at = start + next * stepSeconds;
      if (at > c.currentTime - 0.05) onStep(band, next, at); // a stalled tab skips, it doesn't burst
      next++;
    }
  };
  let over = false;
  const timer = window.setInterval(pump, 25);
  const loop: Loop = {
    position: () => (c.currentTime - start) / stepSeconds,
    playing: () => !over,
    stop() {
      if (over) return;
      over = true;
      if (current === loop) current = null;
      window.clearInterval(timer);
      const t = c.currentTime;
      // a tape stop: the top end sinks as the reels run down
      tone.frequency.cancelScheduledValues(t);
      tone.frequency.setValueAtTime(5000, t);
      tone.frequency.exponentialRampToValueAtTime(90, t + 0.4);
      bus.gain.setTargetAtTime(0, t + 0.2, 0.09);
      window.setTimeout(() => bus.disconnect(), 900);
    },
  };
  current = loop;
  pump();
  return loop;
}
