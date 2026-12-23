"use client";

import { ball, box, donut, puck, turned } from "./engine/geo";
import { ease, Spring } from "./engine/motion";
import { drone, hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const EDGE = 1.32; // widest part
const LEAN = 0.68; // how far over it lies when its edge is on the floor
const TIP = 0.035;
const RUN = 6.2; // seconds it stays up
const TAU = Math.PI * 2;

export const spinningTop = defineToy({
  view: { at: [0, 1.22, 0], from: [0.6, 1.9, 5], w: 3.9, h: 3.95 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const spot = kit.joint(kit.root);
    const tilt = kit.joint(spot); // leans, and carries the lean round
    const top = kit.joint(tilt); // spins about its own stem
    kit.add(top, turned([[0, 0], [0.05, 0.02], [0.12, 0.2], [0.14, 0.34], [0, 0.34]], 0.03), steel);
    kit.add(top, turned([[0, 0.3], [0.2, 0.3], [0.62, 0.62], [1.14, 0.9], [EDGE, 1.1], [EDGE, 1.24], [1.12, 1.42], [0.62, 1.56], [0.26, 1.7], [0, 1.7]], 0.12, 72), main);
    for (const [r, y, w] of [[1.29, 1.165, 0.045], [0.86, 0.745, 0.035]]) kit.add(top, donut(r + 0.02, w), cream, { at: [0, y, 0], rot: [Math.PI / 2, 0, 0] });
    // pegs and inlays on the shoulder: they are what you see turning
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      kit.add(top, puck(0.13, 0.05, 0.02), i % 2 ? kit.ink("yellow") : cream, { at: [Math.sin(a) * 0.88, 1.5, Math.cos(a) * 0.88], rot: [0.27 * Math.cos(a), 0, -0.27 * Math.sin(a)] });
    }
    kit.add(top, turned([[0, 1.62], [0.34, 1.62], [0.3, 1.74], [0.12, 1.84], [0.1, 2.3], [0.17, 2.4], [0.17, 2.5], [0, 2.56]], 0.05), black);
    kit.add(top, ball(0.15, 28), cream, { at: [0, 2.56, 0] });
    kit.add(top, box(0.3, 0.05, 0.05, 0.02), cream, { at: [0, 2.12, 0] });
    kit.ground(0);
    return { spot, tilt, top, hum: drone("rumble"), at: -100, up: false, spin: 0.4, way: 0.5, rate: 0, lean: new Spring(LEAN, 60, 9), hop: new Spring(0, 240, 12), clacks: 0 };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const move = reduced ? 0 : 1;
    if (tap) {
      s.at = time;
      s.up = true;
      s.hop.v += 3 * move;
      s.clacks = 0;
      hit("wood", { size: 0.9, gain: 0.4 });
      whoosh(300, 1300, 0.45, 0.2);
      act();
    }
    const t = (time - s.at) / (reduced ? 0.25 : 1);
    if (s.up && t > RUN) {
      s.up = false;
      s.clacks = 1;
      hit("wood", { size: 1.35, gain: 0.7 });
      hit("wood", { size: 1.3, gain: 0.35, delay: 0.14 });
      hit("wood", { size: 1.25, gain: 0.2, delay: 0.25 });
      s.hop.v += 1.6 * move;
    }
    // fast, then it tires: the slower it spins the wider it swings round
    const tire = s.up ? ease(0.4, RUN, t) : 1;
    const speed = s.up ? (32 * (1 - tire) ** 1.3 + 3.5) * move : 0;
    s.rate += (speed - s.rate) * Math.min(1, dt * (s.up ? 9 : 3));
    s.spin += s.rate * dt;
    s.way += s.rate * dt * (s.up ? 0.1 + 0.3 * tire ** 2 : 0.42) + (s.up ? 1.1 * dt * move : 0);
    const early = Math.exp(-t * 1.7) * 0.16;
    const goal = s.up ? 0.045 + early + 0.42 * tire ** 3 : LEAN;
    const a = Math.min(LEAN, s.lean.to(goal, dt)); // the floor stops it at its edge
    s.tilt.rotation.set(0, 0, 0);
    s.tilt.rotateY(s.way);
    s.tilt.rotateX(a);
    s.tilt.rotateY(-s.way);
    s.top.rotation.y = -s.spin;
    s.spot.position.set(s.up ? Math.sin(s.way * 0.5) * 0.06 * move : 0, TIP + Math.max(0, s.hop.to(0, dt)) * 0.12, 0);
    // lying down, its middle is off to one side: slide it back into the picture
    const over = Math.sin(a) * 1.1;
    s.spot.position.x -= Math.sin(s.way) * over;
    s.spot.position.z -= Math.cos(s.way) * over * 0.6;
    s.hum.set(s.up && move ? 0.1 + (1 - tire) * 0.24 : 0);
    s.spot.parent!.rotation.y += pointer.x * 0.25 + Math.sin(time * 0.6) * 0.05 * idle * (s.up ? 0 : 1);
    return s.up || s.rate > 0.05 || !s.hop.resting;
  },
  stop: (s) => s.hum.stop(),
});

export function SpinningTop(props: ToyProps) {
  return <Toy def={spinningTop} label="Spinning top. Tap to spin it." {...props} />;
}
