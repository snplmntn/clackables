"use client";

import * as THREE from "three";
import { ball, box, puck, ring, rod, turned } from "./engine/geo";
import { clamp, ease, Spring } from "./engine/motion";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const FACE = 2.72; // height of the dials
const WIND = 1.1; // seconds the hands take to reach twelve
const GAP = 0.68; // between strokes
const END = WIND + GAP * 12 + 0.3;
const HOME = 1; // seconds to run back to the real time

/** A four-sided roof: a turned cone with four sides, square to the tower. */
const roof = (r: number, h: number, flare: number) =>
  turned([[0, 0], [r, 0], [r, 0.07], [r * 0.72, h * flare], [0.05, h], [0, h]], 0.03, 4).rotateY(Math.PI / 4).toNonIndexed();
function sharp(g: THREE.BufferGeometry) {
  g.deleteAttribute("uv");
  g.computeVertexNormals();
  return g;
}
const clock = () => {
  const d = new Date();
  return (d.getHours() % 12) + d.getMinutes() / 60 + d.getSeconds() / 3600;
};

export const clockTower = defineToy({
  view: { at: [0, 2.86, 0], from: [2.1, 0.9, 5], w: 3.4, h: 6.75 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const cream = kit.ink("cream");
    const gold = kit.ink("yellow");
    const all = kit.joint(kit.root);
    kit.add(all, box(2.3, 0.2, 2.3, 0.07), black, { at: [0, 0.1, 0] });
    kit.add(all, box(1.95, 0.3, 1.95, 0.07), cream, { at: [0, 0.33, 0] });
    kit.add(all, box(1.55, 3.2, 1.55, 0.07), main, { at: [0, 1.95, 0] });
    for (const x of [1, -1]) for (const z of [1, -1]) kit.add(all, box(0.24, 3.2, 0.24, 0.05), main, { at: [x * 0.74, 1.95, z * 0.74] });
    kit.add(all, box(1.86, 0.12, 1.86, 0.04), cream, { at: [0, 1.86, 0] });
    kit.add(all, box(2.02, 0.18, 2.02, 0.06), cream, { at: [0, 3.6, 0] });
    // the open belfry
    for (const x of [1, -1]) for (const z of [1, -1]) kit.add(all, box(0.2, 0.8, 0.2, 0.04), main, { at: [x * 0.7, 4.06, z * 0.7] });
    kit.add(all, box(1.86, 0.14, 1.86, 0.05), cream, { at: [0, 4.5, 0] });
    kit.add(all, sharp(roof(1.36, 1.12, 0.36)), black, { at: [0, 4.56, 0] });
    kit.add(all, rod([[0, 5.6, 0], [0, 5.84, 0]], 0.03, false), gold);
    kit.add(all, ball(0.09), gold, { at: [0, 5.86, 0] });
    const bell = kit.joint(all, [0, 4.42, 0]);
    kit.add(bell, turned([[0, -0.6], [0.36, -0.6], [0.35, -0.52], [0.23, -0.36], [0.19, -0.14], [0.08, -0.04], [0, -0.04]], 0.04, 40), gold);
    kit.add(bell, ball(0.08), black, { at: [0, -0.62, 0] });

    const hands = [0, 1, 2, 3].map((k) => {
      const side = kit.joint(all, [0, 0, 0], [0, (k * Math.PI) / 2, 0]);
      // a tall window under each dial, a door at the front
      kit.add(side, box(0.42, k ? 0.72 : 0.96, 0.08, 0.035), black, { at: [0, k ? 1.12 : 0.96, 0.76] });
      if (k) for (const y of [0.98, 1.26]) kit.add(side, box(0.4, 0.035, 0.03, 0.01), cream, { at: [0, y, 0.81], line: false });
      else kit.add(side, ball(0.04), gold, { at: [0.12, 0.92, 0.82] });
      const dial = kit.joint(side, [0, FACE, 0.8]);
      kit.add(dial, puck(0.68, 0.14, 0.03, 56), black, { rot: [Math.PI / 2, 0, 0] });
      kit.add(dial, puck(0.58, 0.06, 0.02, 56), cream, { at: [0, 0, 0.06], rot: [Math.PI / 2, 0, 0], line: false });
      kit.add(dial, ring(0.585, 0.64, 0.05, 0.015, 56), gold, { at: [0, 0, 0.07], rot: [Math.PI / 2, 0, 0], line: false });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        kit.add(dial, box(i % 3 ? 0.03 : 0.055, 0.1, 0.03, 0.008), black, { at: [Math.sin(a) * 0.48, Math.cos(a) * 0.48, 0.095], rot: [0, 0, -a], line: false });
      }
      const hour = kit.joint(dial, [0, 0, 0.12]);
      kit.add(hour, box(0.085, 0.4, 0.03, 0.012), black, { at: [0, 0.13, 0], line: false });
      const minute = kit.joint(dial, [0, 0, 0.155]);
      kit.add(minute, box(0.055, 0.54, 0.03, 0.012), black, { at: [0, 0.18, 0], line: false });
      kit.add(minute, puck(0.06, 0.06, 0.015), gold, { rot: [Math.PI / 2, 0, 0], line: false });
      return { hour, minute };
    });
    kit.ground(0);
    return { all, bell, hands, at: -100, from: 0, struck: 12, notch: 0, swing: new Spring(0, 60, 2.4), jolt: new Spring(0, 240, 12) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const now = clock();
    if (tap && time - s.at > END + HOME) {
      s.at = time;
      s.from = now;
      s.struck = 0;
      hit("latch", { size: 1.3, gain: 0.5 });
      act();
    }
    const t = time - s.at;
    // the hands run on to twelve, wait for the twelve strokes, then run on to the time again
    const busy = t < END + HOME;
    const wind = reduced ? (t > 0 ? 1 : 0) : ease(0, WIND, t);
    const back = reduced ? clamp(Math.floor(t / END)) : ease(END, END + HOME, t);
    const h = busy ? s.from + (12 - s.from) * wind + now * back : now;
    const notch = Math.floor(h * 2);
    if (busy && notch !== s.notch && !reduced) hit("tick", { size: 1.3, gain: 0.3 });
    s.notch = notch;
    if (s.struck < 12 && t > WIND + 0.1 + s.struck * GAP) {
      const last = ++s.struck === 12;
      hit("bell", { size: 2.1, gain: last ? 0.5 : 0.38 });
      hit("rubber", { size: 1.2, gain: 0.18 });
      s.swing.v += (s.struck % 2 ? 1 : -1) * (reduced ? 0 : 3.4);
      s.jolt.v += reduced ? 0 : 0.5;
    }
    for (const { hour, minute } of s.hands) {
      hour.rotation.z = -(h / 12) * Math.PI * 2;
      minute.rotation.z = -(h % 1) * Math.PI * 2;
    }
    s.bell.rotation.z = clamp(s.swing.to(0, dt), -0.8, 0.8) * 0.8 + Math.sin(time * 1.2) * 0.04 * idle;
    const j = s.jolt.to(0, dt);
    s.all.scale.set(1 + j * 0.02, 1 - j * 0.03, 1 + j * 0.02);
    s.all.rotation.y = Math.sin(time * 0.4) * 0.06 * idle + pointer.x * 0.16;
    return busy || !s.swing.resting;
  },
});

export function ClockTower(props: ToyProps) {
  return <Toy def={clockTower} label="Clock tower showing the real time. Tap to strike twelve." {...props} />;
}
