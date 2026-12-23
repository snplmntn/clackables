"use client";

import { box, plate, puck, rod, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { clamp, ease, Spring } from "./engine/motion";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const SIZE = 2.95;
const BOARD = 1.02; // height of the board over the rim
const FLY = 1.15; // seconds in the air
const HIGH = 1.5;
const HANG: Vec3 = [SIZE / 2 + 0.02, BOARD + 0.05, SIZE / 2 - 0.5]; // where the cord goes over the edge

export const graduationCap = defineToy({
  view: { at: [0.05, 0.92, 0], from: [0.35, 1.9, 5], w: 4.7, h: 3.7 },
  drag: "turn",
  main: "blue",
  build(kit) {
    const main = kit.ink("main", 0.5);
    const gold = kit.ink("yellow");
    const fly = kit.joint(kit.root);
    const cap = kit.joint(fly, [0, 0.06, 0], [0, 0.72, 0]);
    // the skull cap, longer at the back, dark inside
    kit.add(cap, turned([[0.98, 0], [1.08, 0], [1.05, 0.5], [0.92, 0.9], [0.6, BOARD], [0, BOARD]], 0.07, 72), main);
    kit.add(cap, turned([[1.0, 0.03], [0, 0.03]], 0, 60), kit.glow("#1b1b20"), { line: false });
    kit.add(cap, turned([[1.0, -0.01], [1.105, -0.01], [1.09, 0.16], [1.0, 0.16]], 0.03, 72), kit.ink("black"));
    // the board, with a button at its middle
    kit.add(cap, plate(SIZE, SIZE, 0.13, 0.09), main, { at: [0, BOARD + 0.03, 0] });
    kit.add(cap, puck(0.15, 0.09, 0.035), gold, { at: [0, BOARD + 0.13, 0] });
    const [x, y, z] = HANG;
    kit.add(cap, rod([[0.1, BOARD + 0.14, 0.05], [0.5, BOARD + 0.125, 0.24], [1.0, BOARD + 0.125, 0.62], [x - 0.1, BOARD + 0.13, z - 0.05], [x, y - 0.02, z]], 0.035), gold);
    // the tassel swings from the edge
    const tassel = kit.joint(cap, HANG);
    kit.add(tassel, rod([[0, 0, 0], [0.015, -0.2, 0], [0, -0.42, 0]], 0.035), gold);
    kit.add(tassel, turned([[0, -0.66], [0.13, -0.64], [0.12, -0.46], [0.06, -0.38], [0, -0.36]], 0.03, 28), gold);
    kit.add(tassel, turned([[0, -1.18], [0.2, -1.18], [0.12, -0.62], [0, -0.62]], 0.02, 28), gold);
    kit.add(tassel, puck(0.128, 0.05, 0.015, 28), kit.ink("cream"), { at: [0, -0.6, 0], line: false });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      kit.add(tassel, box(0.012, 0.48, 0.012, 0.004), kit.ink("brown"), { at: [Math.cos(a) * 0.165, -0.92, Math.sin(a) * 0.165], rot: [Math.sin(a) * -0.14, 0, Math.cos(a) * 0.14], line: false });
    }
    kit.ground(0);
    return { fly, cap, tassel, at: -10, flying: false, swing: new Spring(0, 45, 3), lift: new Spring(0, 60, 5), squash: new Spring(0, 260, 12), rock: new Spring(0, 90, 6) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const move = reduced ? 0 : 1;
    if (tap && !s.flying) {
      Object.assign(s, { flying: true, at: time });
      whoosh(350, 1300, 0.6, 0.16);
      hit("rubber", { size: 0.8, gain: 0.35 });
      s.swing.v += 3 * move;
      act();
    }
    const t = clamp((time - s.at) / (reduced ? 0.2 : FLY));
    if (s.flying && t >= 1) {
      s.flying = false;
      hit("thud", { size: 0.75, gain: 0.6 });
      hit("paper", { size: 1.5, gain: 0.25 });
      s.squash.v -= 2.6 * move;
      s.rock.v += 2 * move;
      s.lift.v += 7 * move;
      s.swing.v -= 3 * move;
    }
    const air = s.flying ? 4 * t * (1 - t) * move : 0;
    // one lazy tumble while it spins, drawn in a little so the throw stays in view
    s.fly.position.y = air * HIGH;
    s.fly.scale.setScalar(1 - air * 0.3);
    const spin = s.flying ? ease(0, 1, t) * Math.PI * 2 * move : 0;
    s.fly.rotation.set(Math.sin(t * Math.PI * 2) * 0.55 * (s.flying ? move : 0), spin + Math.sin(time * 0.5) * 0.1 * idle + pointer.x * 0.2, s.rock.to(0, dt) * 0.06 + air * 0.18);
    const q = s.squash.to(0, dt);
    s.cap.scale.set(1 - q * 0.03, 1 + q * 0.08, 1 - q * 0.03);
    // the tassel floats up as the cap falls
    const drift = s.flying ? ease(0.5, 0.95, t) * move : 0;
    s.tassel.rotation.set(-s.swing.to(0, dt) * 0.3 + Math.sin(time * 1.5) * 0.04 * idle, 0, Math.max(-0.02, s.lift.to(drift, dt)) + Math.sin(time * 1.1) * 0.02 * idle + 0.03);
    return s.flying || !s.squash.resting || !s.rock.resting || !s.swing.resting || !s.lift.resting;
  },
});

export function GraduationCap(props: ToyProps) {
  return <Toy def={graduationCap} label="Graduation cap. Tap to throw it up." {...props} />;
}
