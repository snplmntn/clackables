"use client";

import * as THREE from "three";
import { box, plate, slab } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { Spring } from "./engine/motion";
import { createPrint, words, type Draw } from "./engine/print";
import { blip, hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const KEYS = ["C", "%", "⌫", "÷", "7", "8", "9", "×", "4", "5", "6", "−", "1", "2", "3", "+", "0", ".", "="];
const SUM = ["C", "2", "4", "+", "1", "8", "="]; // what a tap from the keyboard adds up
const STEP = 0.66;
const FRONT: Vec3 = [Math.PI / 2, 0, 0];
const TILT = -0.42;
const KEYZ = 0.36;
/** Middle and width of a key: the last one is two wide. */
const place = (i: number) => {
  const wide = i === KEYS.length - 1;
  return [((i % 4) - 1.5 + (wide ? 0.5 : 0)) * STEP, 2.4 - Math.floor(i / 4) * 0.52, wide ? STEP * 2 - 0.12 : STEP - 0.12] as const;
};
const sums: Record<string, (a: number, b: number) => number> = { "+": (a, b) => a + b, "−": (a, b) => a - b, "×": (a, b) => a * b, "÷": (a, b) => a / b };
const tidy = (n: number) => (Number.isFinite(n) ? String(Number(n.toPrecision(8))) : "Error");
const comma = (v: string) => (/^-?\d+(\.\d*)?$/.test(v) ? v.replace(/^(-?\d+)/, (d) => d.replace(/\B(?=(\d{3})+$)/g, ",")) : v);

/** The number set to the right, with the sum so far small above it. */
const readout = (big: string, small: string): Draw => (x, w, h) => {
  const family = getComputedStyle(document.body).fontFamily;
  x.fillStyle = "#1d2a22";
  x.textAlign = "right";
  x.font = `700 ${h * 0.62}px ${family}`;
  x.font = `700 ${h * 0.62 * Math.min(1, (w * 0.93) / Math.max(1, x.measureText(big).width))}px ${family}`;
  x.fillText(big, w * 0.97, h * 0.88);
  x.font = `600 ${h * 0.24}px ${family}`;
  x.fillText(small, w * 0.97, h * 0.27);
};

export const calculator = defineToy({
  view: { at: [0, 1.92, -0.7], from: [1.25, 1.75, 4.6], w: 4.3, h: 4.55 },
  drag: "press",
  build(kit) {
    const black = kit.ink("black");
    const cream = kit.ink("cream");
    const all = kit.joint(kit.root);
    const body = kit.joint(all, [0, 0.05, 0], [TILT, 0, 0]);
    kit.add(body, plate(3, 4, 0.42, 0.36), kit.ink("main", 0), { at: [0, 2, 0], rot: FRONT });
    kit.add(body, plate(2.76, 2.72, 0.05, 0.22), black, { at: [0, 1.5, 0.22], rot: FRONT });
    // the window, and a strip of solar cells over it
    kit.add(body, plate(2.62, 0.72, 0.06, 0.12), black, { at: [0, 3.27, 0.22], rot: FRONT });
    kit.add(body, plate(2.46, 0.57, 0.03, 0.07), kit.glow("#c3d6bd"), { at: [0, 3.27, 0.252], rot: FRONT, line: false });
    const screen = createPrint(body, { w: 2.4, h: 0.55, at: [0, 3.27, 0.275], px: 768 });
    for (let i = 0; i < 4; i++) kit.add(body, box(0.27, 0.13, 0.04, 0.015), black, { at: [0.36 + i * 0.29, 3.79, 0.22] });
    // a wedge behind keeps it up
    const side = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(1.45, 0), new THREE.Vector2(1.45, 3.05)]);
    kit.add(all, slab(side, 2.3, 0.06), black, { at: [0, 0.03, -0.22], rot: [0, Math.PI / 2, 0] });
    const keys = KEYS.map((name, i) => {
      const [x, y, w] = place(i);
      const g = kit.joint(body, [x, y, KEYZ]);
      const equals = name === "=";
      const digit = /[\d.]/.test(name);
      kit.add(g, box(w, 0.42, 0.26, 0.08), equals ? kit.ink("yellow") : digit ? cream : kit.ink("steel"));
      createPrint(g, { w: 0.36, h: 0.34, at: [0, 0, 0.135], px: 128 }).show(name, words(name, { pad: 0 }));
      return { g, until: -1, down: false, push: new Spring(0, 1000, 36) };
    });
    kit.ground(0);
    return { all, body, screen, keys, shown: "", left: 0, op: "", fresh: true, sum: "", held: -1, queue: [] as string[], next: 0, glee: new Spring(0, 260, 9) };
  },
  step(s, { time, dt, idle, reduced, tap, touch, pointer, props, act }) {
    const enter = (key: string) => {
      const i = KEYS.indexOf(key);
      s.keys[i].until = time + 0.1;
      const now = Number(s.shown || props.text?.replace(/,/g, "") || 0) || 0;
      if (/[\d.]/.test(key)) {
        const was = s.fresh ? "" : s.shown;
        if (was.length < 9 && !(key === "." && was.includes("."))) s.shown = key === "." && !was ? "0." : was === "0" && key !== "." ? key : was + key;
        s.fresh = false;
      } else if (key === "C") Object.assign(s, { shown: "0", left: 0, op: "", sum: "", fresh: true });
      else if (key === "⌫") s.shown = s.fresh || s.shown.length < 2 ? "0" : s.shown.slice(0, -1);
      else if (key === "%") Object.assign(s, { shown: tidy(now / 100), fresh: true });
      else {
        const total = s.op && !(s.fresh && key !== "=") ? sums[s.op](s.left, now) : now;
        if (key === "=") {
          if (s.op) s.sum = `${comma(tidy(s.left))} ${s.op} ${comma(tidy(now))} =`;
          s.op = "";
          act(total);
          blip(1047, { dur: 0.09, gain: 0.06, delay: 0.05 });
          blip(1568, { dur: 0.18, gain: 0.06, delay: 0.13 });
          s.glee.v += reduced ? 0 : 1.6;
        } else {
          s.op = key;
          s.sum = `${comma(tidy(total))} ${key}`;
        }
        Object.assign(s, { left: total, shown: tidy(total), fresh: true });
      }
    };
    if (touch) {
      const p = s.body.worldToLocal(touch.clone());
      // the press is measured on a plane through the middle, so follow the sight line down to the keys
      const eye = s.body.worldToLocal(touch.clone().add(LOOK)).sub(p);
      p.addScaledVector(eye, (KEYZ - p.z) / eye.z);
      const near = KEYS.findIndex((_, i) => {
        const [x, y, w] = place(i);
        return Math.abs(p.x - x) < w / 2 + 0.06 && Math.abs(p.y - y) < 0.26;
      });
      if (near >= 0) {
        if (time - s.held > 0.06) {
          s.queue = [];
          enter(KEYS[near]);
        } else s.keys[near].until = Math.max(s.keys[near].until, s.keys[near].down ? time + 0.05 : 0);
      }
      s.held = time;
    }
    if (tap && time - s.held > 0.3 && !s.queue.length) Object.assign(s, { queue: [...SUM], next: time });
    if (s.queue.length && time >= s.next) {
      enter(s.queue.shift()!);
      s.next = time + 0.2;
    }
    let busy = s.queue.length > 0;
    s.keys.forEach((k, i) => {
      const down = time < k.until;
      if (down !== k.down) {
        k.down = down;
        hit("clack", { size: (down ? 0.98 : 0.8) - (i % 4) * 0.03, gain: down ? 0.85 : 0.35 });
      }
      k.g.position.z = KEYZ - k.push.to(down ? 1 : 0, dt) * 0.11;
      busy ||= down || !k.push.resting;
    });
    const big = comma(s.shown || props.text?.trim() || "1,250");
    s.screen.show(big + s.sum, readout(big, s.sum));
    s.body.rotation.x = TILT + s.glee.to(0, dt) * 0.015;
    s.all.rotation.y = pointer.x * 0.05 * idle;
    return busy || !s.glee.resting;
  },
});
const LOOK = new THREE.Vector3(1.25, 1.75, 4.6).normalize();

export function Calculator(props: ToyProps) {
  return <Toy def={calculator} label="Calculator. Tap the keys to add things up." {...props} />;
}
