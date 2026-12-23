"use client";

import * as THREE from "three";
import { ball, box, pill, plate, puck, ring, rod, slab } from "./engine/geo";
import { clamp, Spring } from "./engine/motion";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const PIVOT = 0.5;
const SWING = 0.72;
const X: [number, number, number] = [Math.PI / 2, 0, 0];

// the quadrant the lever runs along: a fan with a notch at each end
const fan = () => {
  const s = new THREE.Shape();
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 60; i++) {
    const a = 0.32 + ((Math.PI - 0.64) * i) / 60;
    const notch = Math.min(Math.abs(a - (Math.PI / 2 - SWING)), Math.abs(a - (Math.PI / 2 + SWING)));
    const r = notch < 0.055 ? 1.36 : 1.5;
    pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
  }
  s.moveTo(0.5, -0.32).lineTo(pts[0].x, pts[0].y);
  pts.forEach((p) => s.lineTo(p.x, p.y));
  s.lineTo(-0.5, -0.32).lineTo(0.5, -0.32);
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.98, 0.62, Math.PI - 0.62, false);
  hole.absarc(0, 0, 0.62, Math.PI - 0.62, 0.62, true);
  s.holes.push(hole);
  return s;
};

export const lever = defineToy({
  view: { at: [0, 1.5, 0], from: [1.4, 1.1, 4.5], w: 5, h: 4.1 },
  drag: "hold",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const body = kit.joint(kit.root);
    kit.add(body, plate(3, 1.5, 0.2, 0.26), black, { at: [0, 0.1, 0] });
    for (const x of [-1.25, 1.25]) for (const z of [-0.5, 0.5]) kit.add(body, puck(0.1, 0.08, 0.03, 6), steel, { at: [x, 0.23, z], line: false });
    for (const z of [-0.27, 0.27]) kit.add(body, slab(fan(), 0.14, 0.035), main, { at: [0, PIVOT, z] });
    kit.add(body, puck(0.24, 0.9, 0.04), steel, { at: [0, PIVOT, 0], rot: X });

    const arm = kit.joint(body, [0, PIVOT, 0], [0, 0, SWING]);
    kit.add(arm, box(0.24, 1.9, 0.2, 0.06), steel, { at: [0, 0.95, 0] });
    kit.add(arm, rod([[0, 1.7, 0], [0, 2.7, 0]], 0.08, false), steel);
    kit.add(arm, pill(0.17, 0.92), black, { at: [0, 2.24, 0] });
    kit.add(arm, ring(0.08, 0.21, 0.1, 0.03), steel, { at: [0, 1.76, 0] });
    kit.add(arm, ball(0.25), main, { at: [0, 2.78, 0] });
    // the catch rod down the side, which lifts out of the notch as it goes
    const latch = kit.joint(arm);
    kit.add(latch, rod([[-0.19, 1.3, 0], [-0.19, 1.95, 0], [-0.28, 2.3, 0]], 0.035), steel);
    kit.add(latch, box(0.13, 0.22, 0.8, 0.04), black, { at: [0, 1.46, 0] });

    kit.add(body, puck(0.17, 0.08, 0.03), steel, { at: [0.7, 0.23, 0.55] });
    const lamp = kit.joint(body, [0.7, 0.29, 0.55]);
    kit.add(lamp, ball(0.12, 16), kit.glow("#58e08a"));
    kit.ground(0);
    return { body, arm, latch, lamp, on: false, side: false, grab: null as number | null, pull: 0, swing: new Spring(-1, 150, 13), jolt: new Spring(0, 260, 12), lift: new Spring(0, 500, 26) };
  },
  step(s, { dt, idle, reduced, tap, touch, pointer, props, act }) {
    const set = typeof props.value === "boolean" ? props.value : null;
    const flip = () => {
      if (set === null) s.on = !s.on;
      hit("latch", { size: 1.25, gain: 0.7 });
      act(set === null ? s.on : !set);
    };
    if (set !== null) s.on = set;
    // dragged, it comes along with the hand and falls to whichever side it was left on
    if (touch) {
      const a = clamp(Math.atan2(touch.x, touch.y - PIVOT) / SWING, -1, 1);
      if (s.grab === null) s.grab = a;
      s.pull = Math.abs(a - s.grab) > 0.12 ? a : 0;
    } else if (s.grab !== null) {
      s.grab = null;
      if (s.pull && s.pull > 0 !== s.on) flip();
      s.pull = 0;
    }
    if (tap) flip();
    const goal = s.pull || (s.on ? 1 : -1);
    let x = s.swing.to(goal, dt);
    if (Math.abs(x) > 1) {
      if (s.side !== x > 0) {
        s.side = x > 0;
        hit("clunk", { size: 1.5, gain: 1.2 });
        hit("metal", { size: 2.2, gain: 0.3 });
        if (!reduced) s.jolt.v += s.side ? 2 : -2;
      }
      s.swing.v *= -0.25;
      x = s.swing.x = Math.sign(x);
    }
    s.lamp.visible = s.side;
    s.arm.rotation.z = -x * SWING;
    s.latch.position.y = s.lift.to(Math.abs(x) < 0.94 ? 1 : 0, dt) * 0.13;
    s.body.rotation.set(0, pointer.x * 0.1 * idle, -s.jolt.to(0, dt) * 0.035);
    return Math.abs(goal - x) > 0.01 || !s.jolt.resting || !s.lift.resting;
  },
});

export function Lever(props: ToyProps) {
  return <Toy def={lever} label="Lever. Tap or drag to pull it over." {...props} />;
}
