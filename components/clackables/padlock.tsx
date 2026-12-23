"use client";

import { box, donut, pod, puck, ring, rod } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { Spring } from "./engine/motion";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const LEG = 0.66; // half the gap between the shackle's legs
const TOP = 1.98; // where the shackle meets the body
const FACE: Vec3 = [Math.PI / 2, 0, 0];

// the shackle: a long leg that stays in the body and a short one that comes free
const bow: Vec3[] = [
  [-LEG, -0.75, 0], [-LEG, -0.2, 0], [-LEG, 0.45, 0],
  ...Array.from({ length: 11 }, (_, i): Vec3 => {
    const a = Math.PI - ((i + 1) / 12) * Math.PI;
    return [Math.cos(a) * LEG, 0.62 + Math.sin(a) * LEG, 0];
  }),
  [LEG, 0.45, 0], [LEG, 0.1, 0], [LEG, -0.16, 0],
];

export const padlock = defineToy({
  view: { at: [0, 1.92, 0], from: [1.5, 1, 5], w: 3.4, h: 4.45 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const lock = kit.joint(kit.root);
    kit.add(lock, pod(1.24, 1, 0.56, 0.36), main, { at: [0, 1.02, 0] });
    // the keyhole, in a turned steel plate
    kit.add(lock, puck(0.46, 0.12, 0.04), steel, { at: [0, 1, 0.55], rot: FACE });
    kit.add(lock, ring(0.36, 0.4, 0.02, 0.005), black, { at: [0, 1, 0.615], rot: FACE, line: false });
    kit.add(lock, puck(0.12, 0.03, 0.01), black, { at: [0, 1.08, 0.612], rot: FACE, line: false });
    kit.add(lock, box(0.1, 0.32, 0.03, 0.012), black, { at: [0, 0.91, 0.612], line: false });
    for (const s of [1, -1]) kit.add(lock, donut(0.2, 0.065), black, { at: [s * LEG, TOP, 0], rot: FACE });
    // it swings about its long leg, so the pivot is there
    const shackle = kit.joint(lock, [-LEG, TOP, 0]);
    kit.add(shackle, rod(bow, 0.165), steel, { at: [LEG, 0, 0] });
    kit.add(shackle, puck(0.16, 0.05, 0.02), steel, { at: [LEG * 2, -0.16, 0] });
    kit.ground(0);
    return { lock, shackle, shut: false, landed: true, rise: new Spring(1, 190, 15), swing: new Spring(1, 90, 11), jolt: new Spring(0, 230, 11) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const set = typeof props.value === "boolean" ? props.value : null;
    const was = s.shut;
    if (tap) {
      if (set === null) s.shut = !s.shut;
      act(set === null ? s.shut : !set);
    }
    if (set !== null) s.shut = set;
    if (s.shut !== was) {
      s.landed = false;
      if (!s.shut) {
        s.landed = true;
        hit("latch", { size: 1.1 });
        s.jolt.v += reduced ? 0 : 1.6;
      }
    }
    // shutting: it swings over its hole first, then drops
    const swing = s.swing.to(s.shut || s.rise.x < 0.55 ? 0 : 1, dt);
    let rise = s.rise.to(s.shut && swing < 0.16 ? 0 : s.shut ? 1.1 : 1, dt);
    if (rise < 0) {
      rise = s.rise.x = 0;
      s.rise.v = 0;
    }
    if (s.shut && !s.landed && rise < 0.04) {
      s.landed = true;
      hit("clunk", { size: 1.35 });
      hit("latch", { size: 1.3, gain: 0.5, delay: 0.03 });
      s.jolt.v -= reduced ? 0 : 3;
    }
    s.shackle.position.y = TOP + rise * 0.42;
    s.shackle.rotation.y = swing * 0.55;
    const j = s.jolt.to(0, dt);
    s.lock.scale.set(1 - j * 0.04, 1 + j * 0.07, 1 - j * 0.04);
    s.lock.rotation.set(0, Math.sin(time * 0.5) * 0.08 * idle + pointer.x * 0.18, j * 0.05);
    return !s.landed || !s.rise.resting || !s.swing.resting || !s.jolt.resting;
  },
});

export function Padlock(props: ToyProps) {
  return <Toy def={padlock} label="Padlock. Tap to lock or unlock." {...props} />;
}
