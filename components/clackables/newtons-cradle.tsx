"use client";

import { ball, box, donut, puck, rod } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { clamp, ease, Spring } from "./engine/motion";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const R = 0.45;
const GAP = R * 2 + 0.006;
const TOP = 3.62; // height of the rails
const LOW = 1.32; // height the balls hang at
const DEEP = 0.86; // half the distance between the rails
const WIDE = 2.28;
const LIFT = 0.3; // seconds a ball is drawn back for
const SWING = 0.52; // seconds from one clack to the next
const FAR = 0.56; // how far out a ball swings, in radians

/** One side of the frame: up, along and down again, with soft corners. */
function hoop(z: number) {
  const r = 0.42;
  const pts: Vec3[] = [[-WIDE, 0.3, z], [-WIDE, 1.2, z], [-WIDE, 2.2, z]];
  for (let i = 0; i <= 6; i++) pts.push([-WIDE + r - Math.cos((i / 6) * (Math.PI / 2)) * r, TOP - r + Math.sin((i / 6) * (Math.PI / 2)) * r, z]);
  pts.push([-0.8, TOP, z], [0.8, TOP, z]);
  for (let i = 0; i <= 6; i++) pts.push([WIDE - r + Math.sin((i / 6) * (Math.PI / 2)) * r, TOP - r + Math.cos((i / 6) * (Math.PI / 2)) * r, z]);
  pts.push([WIDE, 2.2, z], [WIDE, 1.2, z], [WIDE, 0.3, z]);
  return rod(pts, 0.085);
}

export const newtonsCradle = defineToy({
  view: { at: [0, 1.82, 0], from: [1.7, 1.15, 5], w: 6.1, h: 4.75 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const all = kit.joint(kit.root);
    kit.add(all, box(5.3, 0.36, 2.5, 0.15), main, { at: [0, 0.24, 0] });
    kit.add(all, box(4.9, 0.12, 2.1, 0.04), black, { at: [0, 0.06, 0] });
    for (const s of [1, -1]) {
      kit.add(all, hoop(s * DEEP), black);
      for (const x of [1, -1]) kit.add(all, puck(0.17, 0.1, 0.035), steel, { at: [x * WIDE, 0.45, s * DEEP] });
    }
    const balls = Array.from({ length: 5 }, (_, i) => {
      const g = kit.joint(all, [(i - 2) * GAP, TOP, 0]);
      const drop = LOW - TOP;
      kit.add(g, ball(R, 48), steel, { at: [0, drop, 0] });
      kit.add(g, puck(0.09, 0.09, 0.025), black, { at: [0, drop + R + 0.02, 0] });
      for (const s of [1, -1]) {
        kit.add(g, rod([[0, drop + R + 0.05, 0], [0, -0.05, s * DEEP]], 0.014, false), black, { line: false });
        kit.add(g, donut(0.115, 0.03), steel, { at: [0, 0, s * DEEP], rot: [0, Math.PI / 2, 0], line: false });
      }
      return g;
    });
    kit.ground(0);
    return { all, balls, on: false, at: -10, from: 0, count: 2, clacks: 0, out: 0, shake: new Spring(0, 420, 12) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap) {
      s.on = true;
      s.at = time;
      s.from = s.out;
      s.clacks = 0;
      s.count = s.count === 1 ? 2 : 1; // one ball, then a pair
      hit("tick", { size: 1.4, gain: 0.4 });
      act();
    }
    const t = time - s.at - LIFT;
    const far = reduced ? 0.16 : FAR;
    let out = 0; // below zero the left side swings, above it the right
    if (s.on && t < 0) out = s.from + (-far - s.from) * ease(0, LIFT, t + LIFT);
    else if (s.on) {
      // let go at the top: half a swing down, then a clack every half swing after
      const beat = t / SWING + 0.5;
      const power = Math.exp(-t / 3.1);
      out = -Math.sin(beat * Math.PI) * far * power;
      const n = Math.floor(beat);
      if (n > s.clacks) {
        s.clacks = n;
        hit("clack", { size: 1.05, gain: clamp(power * 1.1, 0, 1) });
        hit("metal", { size: 0.62, gain: 0.22 * power });
        s.shake.v += (n % 2 ? 1 : -1) * power * (reduced ? 0 : 1.6);
      }
      if (power < 0.045) s.on = false;
    } else out = Math.sin(time * 1.3) * 0.006 * idle;
    s.out = out;
    const jolt = s.shake.to(0, dt);
    s.balls.forEach((g, i) => {
      const mine = out < 0 ? i < s.count : i >= 5 - s.count;
      // the ones in the middle only shiver as the blow goes through them
      g.rotation.z = mine ? out : clamp(jolt * 0.05 + out * 0.012, -0.02, 0.02);
    });
    s.all.rotation.set(0, Math.sin(time * 0.4) * 0.08 * idle + pointer.x * 0.2, 0);
    return s.on || !s.shake.resting;
  },
});

export function NewtonsCradle(props: ToyProps) {
  return <Toy def={newtonsCradle} label="Newton's cradle. Tap to swing it." {...props} />;
}
