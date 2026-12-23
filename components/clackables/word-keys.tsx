"use client";

import { box } from "./engine/geo";
import * as THREE from "three";
import type { Vec3 } from "./engine/motion";
import { clamp, Spring } from "./engine/motion";
import { createPrint, words } from "./engine/print";
import { blip, hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const FROM: Vec3 = [0.6, 4.9, 3.3];
const PITCH = 1.1;
const TALL = 0.86;
const REST = 0.66;
const TRAVEL = 0.4;
const MOST = 28; // keys on the board
const WAVE = 0.1; // between keys when the word plays by itself
const SCALE = [0, 2, 4, 7, 9]; // five notes that sound right in any order
const TONES = [0, 1, 0, 2, 0, 0, 2, 0, 1, 0]; // main, cream, black

/** A tall keycap, wide at the foot, with a shallow dish for the finger. */
function cap() {
  const g = box(1.02, TALL, 1.02, 0.17);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 - 0.2 * (p.getY(i) / TALL + 0.5);
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
  }
  return g;
}

/** Rows of letters: a row to each part, or to each word when there is one part. A long word alone takes two. */
function rowsOf(text: string) {
  let parts = text.split(text.includes("|") ? "|" : /\s+/).map((t) => t.trim().toUpperCase()).filter(Boolean);
  if (parts.length === 1 && parts[0].length > 6) parts = [parts[0].slice(0, Math.ceil(parts[0].length / 2)), parts[0].slice(Math.ceil(parts[0].length / 2))];
  let left = MOST;
  return parts.map((t) => [...t].slice(0, Math.max(0, left)).map((ch) => (left--, ch))).filter((r) => r.length);
}

export const wordKeys = defineToy({
  view: { at: [0, 0.4, 0], from: FROM, w: 6.1, h: 4.3 },
  drag: "press",
  build(kit) {
    const own = new THREE.Color();
    kit.tint(own, "#e0151d");
    const board = kit.joint(kit.root);
    const keys = Array.from({ length: MOST }, (_, i) => {
      const tone = TONES[i % TONES.length];
      const seat = kit.joint(board);
      kit.add(seat, box(PITCH + 0.1, 0.34, PITCH + 0.1, 0.1), kit.ink("steel"), { at: [0, 0.17, 0] });
      kit.add(seat, box(1.0, 0.1, 1.0, 0.04), kit.ink("#1d1d22", 0), { at: [0, 0.31, 0], line: false });
      const joint = kit.joint(seat, [0, REST, 0]);
      kit.add(joint, cap(), kit.ink((["main", "cream", "black"] as const)[tone], 0.35));
      const print = createPrint(joint, { w: 0.72, h: 0.72, at: [0, TALL / 2 + 0.008, 0], rot: [-Math.PI / 2, 0, 0], px: 192 });
      return { seat, joint, print, tone, hit: -10, down: new Spring(0, 520, 17) };
    });
    kit.ground(0);
    return { own, board, keys, held: -1, struck: -10, wave: -10, sink: new Spring(0, 240, 13) };
  },
  step(s, { time, dt, idle, reduced, tap, touch, pointer, props, act }) {
    const rows = rowsOf(props.text?.trim() || "PLAY | THIS");
    const cols = Math.max(...rows.map((r) => r.length));
    const size = Math.min(1.35, 5.2 / (cols * PITCH + 0.1), 3.75 / (rows.length * PITCH * 0.76 + 0.7));
    s.board.scale.setScalar(size);
    const placed: { col: number; row: number; ch: string }[] = [];
    rows.forEach((r, row) => r.forEach((ch, c) => placed.push({ ch, row: row - (rows.length - 1) / 2, col: c - (r.length - 1) / 2 })));
    const pale = s.own.getHSL({ h: 0, s: 0, l: 0 }).l < 0.62; // letters that read on the chosen colour
    const strike = (i: number, gain = 1) => {
      const note = SCALE[i % 5] + 12 * Math.floor((i % 15) / 5);
      const hz = 261.6 * 2 ** (note / 12);
      s.keys[i].hit = time;
      // a soft mallet: the note, an overtone that dies at once, and the key itself
      blip(hz, { dur: 0.9, gain: 0.2 * gain });
      blip(hz * 4, { dur: 0.12, gain: 0.05 * gain });
      hit("press", { size: 1.1, gain: 0.35 * gain });
      s.sink.v -= reduced ? 0 : 0.8;
    };
    let held = -1;
    if (touch) {
      // slide the press along the view until it is as high as the caps
      const k = ((REST + TALL / 2) * size - touch.y) / FROM[1];
      const x = (touch.x + FROM[0] * k) / (PITCH * size);
      const z = (touch.z + FROM[2] * k) / (PITCH * size);
      held = placed.findIndex((p) => Math.abs(x - p.col) <= 0.5 && Math.abs(z - p.row) <= 0.5);
      s.struck = time;
    }
    if (held !== s.held && held >= 0) {
      strike(held);
      act(placed[held].ch);
    }
    s.held = held;
    // no one key was pressed, so the word plays itself
    if (tap && time - s.struck > 0.5) s.wave = time;
    const front = (time - s.wave) / WAVE;
    const running = front < placed.length + 2;
    let moving = running || held >= 0;
    s.keys.forEach((key, i) => {
      const at = placed[i];
      key.seat.visible = !!at;
      if (!at) return;
      key.seat.position.set(at.col * PITCH, 0, at.row * PITCH);
      const color = key.tone === 1 || (key.tone === 0 && !pale) ? "#131316" : "#ffffff";
      key.print.show(at.ch + color, words(at.ch, { color, pad: 0.04, weight: 900 }));
      if (running && front >= i && front - dt / WAVE < i) strike(i, 0.8);
      // neighbours are nudged as the ring of a press goes past them
      let nudge = 0;
      for (let k = 0; k < placed.length; k++) {
        const age = time - s.keys[k].hit;
        if (k === i || age > 0.7 || reduced) continue;
        const d = Math.hypot(placed[k].col - at.col, placed[k].row - at.row);
        nudge += Math.exp(-((age * 7 - d) ** 2) * 3) * 0.34 * Math.exp(-d * 0.28);
      }
      const down = key.down.to(i === held || time - key.hit < 0.14 ? 1 : 0, dt);
      const breathe = Math.sin(time * 1.5 - at.col * 0.7 - at.row * 0.9) * 0.035 * idle;
      key.joint.position.y = REST + breathe - TRAVEL * Math.min(1.05, down) + clamp(nudge, 0, 0.4);
      moving ||= Math.abs(down) > 0.002 || time - key.hit < 1;
    });
    s.board.position.y = s.sink.to(0, dt) * 0.05;
    s.board.rotation.set(0, pointer.x * 0.05, 0);
    return moving;
  },
});

export function WordKeys(props: ToyProps) {
  return <Toy def={wordKeys} label="Word keys. Press a letter to play its note, or tap to play the word." {...props} />;
}
