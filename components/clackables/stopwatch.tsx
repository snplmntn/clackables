"use client";

import { box, donut, plate, puck, ring, rod, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { ease, Spring } from "./engine/motion";
import { createPrint, words } from "./engine/print";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const FLAT: Vec3 = [Math.PI / 2, 0, 0];
const LAP = 10; // seconds for the hand to go round
const TAU = Math.PI * 2;
const MID = 1.62;

export const stopwatch = defineToy({
  view: { at: [0, 2.02, 0], from: [1, 0.9, 5], w: 3.8, h: 4.6 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const cream = kit.ink("cream");
    const all = kit.joint(kit.root, [0, MID, 0]);
    // a pebble of a case with a steel bezel
    kit.add(all, turned([[0, -0.38], [1.05, -0.38], [1.46, -0.12], [1.46, 0.14], [1.32, 0.3], [0, 0.3]], 0.12, 80), main, { rot: FLAT });
    kit.add(all, ring(1.17, 1.33, 0.12, 0.035, 80), steel, { at: [0, 0, 0.31], rot: FLAT });
    kit.add(all, puck(1.18, 0.05, 0.005, 80), cream, { at: [0, 0, 0.3], rot: FLAT, line: false });
    for (let i = 0; i < 50; i++) {
      const a = (i / 50) * TAU;
      const long = i % 5 ? 0.07 : 0.17;
      kit.add(all, box(i % 5 ? 0.022 : 0.05, long, 0.02, 0.006), black, { at: [Math.sin(a) * (1.11 - long / 2), Math.cos(a) * (1.11 - long / 2), 0.335], rot: [0, 0, -a], line: false });
    }
    const dial = createPrint(all, { w: 1.8, h: 1.8, at: [0, 0, 0.332], px: 512 });
    const read = createPrint(all, { w: 0.62, h: 0.24, at: [0, -0.46, 0.345], px: 256 });
    const hand = kit.joint(all, [0, 0, 0.375]);
    kit.add(hand, box(0.05, 1.1, 0.03, 0.012), main, { at: [0, 0.45, 0], line: false });
    kit.add(hand, plate(0.13, 0.22, 0.03, 0.05), main, { at: [0, -0.17, 0], rot: FLAT, line: false });
    kit.add(hand, puck(0.1, 0.06, 0.02), black, { rot: FLAT, line: false });
    // stem, crown and the loop it hangs from
    kit.add(all, puck(0.21, 0.3, 0.03), steel, { at: [0, 1.52, 0] });
    kit.add(all, donut(0.4, 0.06), steel, { at: [0, 1.98, 0], scale: [1.1, 0.95, 1] });
    const crown = kit.joint(all, [0, 1.82, 0]);
    kit.add(crown, turned([[0, -0.2], [0.25, -0.2], [0.29, -0.14], [0.29, 0.12], [0.22, 0.2], [0, 0.2]], 0.04), black);
    for (let i = 0; i < 14; i++) kit.add(crown, box(0.035, 0.22, 0.03, 0.01), steel, { at: [Math.sin((i / 14) * TAU) * 0.285, -0.01, Math.cos((i / 14) * TAU) * 0.285], rot: [0, (i / 14) * TAU, 0], line: false });
    for (const s of [1, -1]) {
      const a = s * 0.72;
      kit.add(all, rod([[Math.sin(a) * 1.4, Math.cos(a) * 1.4, 0], [Math.sin(a) * 1.62, Math.cos(a) * 1.62, 0]], 0.1, false), steel);
      kit.add(all, puck(0.18, 0.15, 0.04), black, { at: [Math.sin(a) * 1.68, Math.cos(a) * 1.68, 0], rot: [0, 0, -a] });
    }
    kit.ground(0);
    return { all, dial, read, hand, crown, state: "zero" as "zero" | "going" | "held" | "back", at: 0, spent: 0, from: 0, ticks: 0, press: new Spring(0, 420, 18), shake: new Spring(0, 220, 11), settle: new Spring(0, 700, 24) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    s.dial.show("dial", (x, w) => {
      const family = getComputedStyle(document.body).fontFamily;
      x.fillStyle = "#131316";
      x.textAlign = "center";
      x.textBaseline = "middle";
      x.font = `800 ${w * 0.125}px ${family}`;
      for (const n of [2, 4, 6, 8, 10]) x.fillText(`${n}`, w / 2 + Math.sin((n / 10) * TAU) * w * 0.41, w / 2 - Math.cos((n / 10) * TAU) * w * 0.41 + w * 0.01);
    });
    if (tap && s.state !== "back") {
      const next = { zero: "going", going: "held", held: "back" } as const;
      if (s.state === "zero") Object.assign(s, { ticks: 0, spent: 0 });
      s.state = next[s.state];
      s.at = time;
      s.from = s.spent;
      hit("press", { size: s.state === "held" ? 1.1 : 0.9, gain: 0.8 });
      s.press.v -= 5;
      s.shake.v += reduced ? 0 : 1.2;
      act(s.state === "back" ? 0 : Math.round(s.spent * 10) / 10);
    }
    if (s.state === "going") {
      s.spent += dt;
      // heard for the first lap, then it runs on quietly
      const n = Math.floor(s.spent * 2);
      if (n > s.ticks && s.spent < LAP) {
        s.ticks = n;
        hit("tick", { size: n % 2 ? 1.15 : 0.95, gain: 0.35 });
        s.settle.v -= 2;
      }
    }
    if (s.state === "back") {
      // the hand flies home the short way
      const k = ease(0, reduced ? 0.05 : 0.38, time - s.at);
      s.spent = (s.from % LAP) * (1 - k);
      if (k === 1) {
        s.state = "zero";
        s.spent = 0;
        hit("snap", { size: 0.9, gain: 0.5 });
        s.settle.v += 5;
      }
    }
    s.hand.rotation.z = -((s.spent % LAP) / LAP) * TAU + s.settle.to(0, dt) * 0.12;
    const shown = `${Math.floor(s.spent / 60)}:${(s.spent % 60).toFixed(1).padStart(4, "0")}`;
    s.read.show(shown, words(shown, { pad: 0.06 }));
    s.crown.position.y = 1.82 + Math.min(0.02, s.press.to(0, dt)) * 0.5;
    const j = s.shake.to(0, dt);
    s.all.position.y = MID + Math.sin(time * 1.3) * 0.04 * idle - Math.max(0, j) * 0.06;
    s.all.rotation.set(0, Math.sin(time * 0.5) * 0.12 * idle + pointer.x * 0.22, j * 0.05 + Math.sin(time * 0.8) * 0.015 * idle);
    return s.state === "going" || s.state === "back" || !s.shake.resting;
  },
});

export function Stopwatch(props: ToyProps) {
  return <Toy def={stopwatch} label="Stopwatch. Tap to start, again to stop, again to reset." {...props} />;
}
