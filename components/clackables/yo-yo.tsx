"use client";

import { ball, donut, pill, puck, slab, starShape, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { ease, Spring } from "./engine/motion";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const FACE: Vec3 = [Math.PI / 2, 0, 0];
const R = 0.98;
const HOLD = 4.15; // where the loop hangs
const HIGH = 2.45; // the yo-yo wound up, and let right out
const LOW = 1.12;
// one throw, in seconds
const FALL = 0.42;
const SLEEP = 1.75;
const BACK = 2.3;

export const yoYo = defineToy({
  view: { at: [0, 2.28, 0], from: [2.3, 0.6, 5], w: 3.7, h: 5.1 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const steel = kit.ink("steel");
    const all = kit.joint(kit.root);
    const hang = kit.joint(all, [0, HOLD, 0]);
    // the loop for a finger, and its knot
    kit.add(hang, donut(0.2, 0.035), cream, { at: [0, 0.14, 0], scale: [0.85, 1.15, 1] });
    kit.add(hang, ball(0.065, 18), cream, { at: [0, -0.1, 0] });
    const line = kit.joint(hang);
    kit.add(line, pill(0.026, 1.02), cream, { at: [0, -0.5, 0] });
    const body = kit.joint(hang);
    const wheel = kit.joint(body);
    for (const s of [1, -1]) {
      const half = kit.joint(wheel, [0, 0, 0], [s > 0 ? Math.PI / 2 : -Math.PI / 2, 0, 0]);
      // flared like a butterfly: the gap is wide at the rim and closes on the axle
      kit.add(half, turned([[0, 0.07], [0.42, 0.07], [0.86, 0.15], [R, 0.24], [R, 0.4], [0.84, 0.52], [0.74, 0.46], [0, 0.44]], 0.05, 64), main);
      kit.add(half, donut(0.79, 0.03), steel, { at: [0, 0.5, 0], rot: FACE });
      kit.add(half, puck(0.62, 0.05, 0.015, 48), cream, { at: [0, 0.455, 0] });
      kit.add(half, slab(starShape(0.5, 0.5), 0.08, 0.025), main, { at: [0, 0.5, 0], rot: [-Math.PI / 2, 0, 0] });
      kit.add(half, puck(0.09, 0.06, 0.02), steel, { at: [0, 0.55, 0] });
    }
    kit.add(wheel, puck(0.3, 0.2, 0.01), cream, { rot: FACE });
    kit.ground(0);
    return { all, hang, line, body, wheel, at: -10, busy: false, slept: false, caught: true, turn: 0.2, sway: new Spring(0, 24, 1.6), tug: new Spring(0, 260, 13) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const move = reduced ? 0 : 1;
    if (tap && !s.busy) {
      Object.assign(s, { busy: true, at: time, slept: false, caught: false });
      hit("snap", { gain: 0.4, size: 1.1 });
      whoosh(1300, 380, FALL, 0.2);
      s.tug.v -= 2 * move;
      act();
    }
    const t = s.busy ? (time - s.at) / (reduced ? 0.6 : 1) : 0;
    if (s.busy && !s.slept && t > FALL) {
      s.slept = true;
      hit("wood", { size: 1.1, gain: 0.5 });
      s.tug.v += 4 * move;
      s.sway.v += 0.5 * move;
      whoosh(700, 520, SLEEP - FALL, 0.07); // it hums at the end of the string
    }
    if (s.busy && !s.caught && t > SLEEP) {
      s.caught = true;
      hit("tick", { gain: 0.5, size: 1.3 });
      s.tug.v -= 3 * move;
      whoosh(420, 1500, BACK - SLEEP, 0.2);
    }
    if (s.busy && t > BACK) {
      s.busy = false;
      hit("clack", { size: 1.35, gain: 0.8 });
      s.tug.v -= 4 * move;
      s.sway.v += 0.8 * move;
    }
    // falls faster and faster, and slows as it winds back up
    const down = !s.busy ? 0 : t < FALL ? (t / FALL) ** 1.8 : t < SLEEP ? 1 : (1 - (t - SLEEP) / (BACK - SLEEP)) ** 1.6;
    const tug = s.tug.to(0, dt);
    const y = HIGH + (LOW - HIGH) * down - tug * 0.05 + Math.sin(time * 1.4) * 0.03 * idle * (1 - down);
    const spin = !s.busy ? 0 : t < FALL ? 34 * ease(0, FALL, t) : t < SLEEP ? 34 - 12 * ((t - FALL) / (SLEEP - FALL)) : -30 * (1 - ((t - SLEEP) / (BACK - SLEEP)) * 0.5);
    s.turn += spin * dt * move;
    if (!s.busy) s.turn += (Math.round(s.turn / (Math.PI * 0.4)) * Math.PI * 0.4 - s.turn) * Math.min(1, dt * 6); // the star comes to rest upright
    s.hang.position.y = HOLD + tug * 0.03;
    s.body.position.y = y - HOLD;
    s.line.scale.y = HOLD - y - 0.1;
    s.wheel.rotation.z = -s.turn;
    s.hang.rotation.z = s.sway.to(0, dt) * 0.09 + Math.sin(time * 0.9) * 0.025 * idle;
    s.body.rotation.y = Math.sin(time * 0.6) * 0.16 * idle + pointer.x * 0.3;
    return s.busy || !s.tug.resting || !s.sway.resting;
  },
});

export function YoYo(props: ToyProps) {
  return <Toy def={yoYo} label="Yo-yo. Tap to throw it down." {...props} />;
}
