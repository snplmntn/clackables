"use client";

import * as THREE from "three";
import { ball } from "./engine/geo";
import { ease, Spring } from "./engine/motion";
import { blip, hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

/** Pulls a unit sphere into a shape, point by point. */
function sculpt(fn: (p: THREE.Vector3) => void) {
  const g = new THREE.SphereGeometry(1, 72, 48);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    fn(v.fromBufferAttribute(p, i));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

// it faces +X: a full breast, a flat keel, and a tail that turns up to a point
const body = () =>
  sculpt((p) => {
    const back = Math.max(0, -p.x);
    const front = Math.max(0, p.x);
    const y = p.y < 0 ? Math.max(p.y * 0.86, -0.74 - p.y * -0.04) : p.y * (0.72 + front * 0.22);
    const wide = 1 - 0.55 * back ** 2.4;
    p.set(p.x * (1.42 + 0.14 * back), y + 0.92 * back ** 3.2 * (0.55 + 0.45 * Math.max(0, p.y + 0.4)), p.z * 1.06 * wide);
  });
const wing = () =>
  sculpt((p) => {
    const back = Math.max(0, -p.x);
    p.set(p.x * 0.66, p.y * 0.36 * (1 - 0.45 * back * back) + back * back * 0.3, p.z * 0.17);
  });
/** A flat bill, broad and round at the tip and lifting a little there. */
const bill = () =>
  sculpt((p) => {
    const tip = (p.x + 1) / 2;
    p.set(p.x * 0.4, p.y * (0.17 - 0.09 * tip) + 0.09 * tip ** 2, p.z * (0.3 + 0.04 * tip));
  });

export const rubberDuck = defineToy({
  view: { at: [0.2, 1.4, 0], from: [2.4, 1.15, 5], w: 3.95, h: 3.5 },
  drag: "turn",
  main: "yellow",
  build(kit) {
    const main = kit.ink("main");
    const orange = kit.ink("orange");
    const duck = kit.joint(kit.root);
    kit.add(duck, body(), main, { at: [0, 0.76, 0] });
    for (const s of [1, -1]) kit.add(duck, wing(), main, { at: [-0.22, 0.98, s * 0.95], rot: [s * -0.18, s * 0.16, 0.06] });
    const head = kit.joint(duck, [0.62, 1.52, 0]);
    kit.add(head, sculpt((p) => p.set(p.x * 0.78, p.y * 0.76, p.z * 0.76)), main, { at: [0, 0.48, 0] });
    kit.add(head, bill(), orange, { at: [0.84, 0.42, 0] });
    kit.add(head, bill(), orange, { at: [0.76, 0.33, 0], rot: [0, 0, -0.1], scale: [0.8, 0.8, 0.84] });
    for (const s of [1, -1]) kit.add(head, ball(0.085, 24), kit.glow("#131316"), { at: [0.55, 0.68, s * 0.45], line: false });
    kit.ground(0.02);
    return { duck, head, at: -10, out: true, squash: new Spring(0, 260, 11), nod: new Spring(0, 150, 9) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap) {
      // air out as it is pressed, back in as it fills again
      s.at = time;
      s.out = false;
      blip(620, { to: 1180, dur: 0.13, gain: 0.13 });
      blip(1240, { to: 2300, dur: 0.11, gain: 0.03 });
      hit("rubber", { size: 0.9, gain: 0.35 });
      act();
    }
    const t = time - s.at;
    if (!s.out && t > 0.2) {
      s.out = true;
      blip(980, { to: 560, dur: 0.17, gain: 0.09 });
      s.nod.v += reduced ? 0 : 3.2;
    }
    const pressed = t < 0.2 ? ease(0, 0.09, t) : 0;
    const q = s.squash.to(pressed * (reduced ? 0.35 : 1), dt);
    s.duck.scale.set(1 + q * 0.13, 1 - q * 0.26, 1 + q * 0.13);
    s.head.position.y = 1.52 - q * 0.06;
    s.head.rotation.z = s.nod.to(0, dt) * 0.22 + Math.sin(time * 1.1) * 0.02 * idle;
    s.head.rotation.y = pointer.x * 0.25;
    // it rocks as if on water
    s.duck.rotation.set(Math.sin(time * 1.3) * 0.03 * idle, Math.sin(time * 0.5) * 0.12 * idle + pointer.x * 0.12, Math.sin(time * 1.05 + 1) * 0.025 * idle);
    s.duck.position.y = 0.04 + Math.abs(Math.sin(time * 1.3)) * 0.02 * idle;
    return t < 0.4 || !s.squash.resting || !s.nod.resting;
  },
});

export function RubberDuck(props: ToyProps) {
  return <Toy def={rubberDuck} label="Rubber duck. Tap to squeak." {...props} />;
}
