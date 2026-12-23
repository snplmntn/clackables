"use client";

import type * as THREE from "three";
import { box, plate, puck, turned } from "./engine/geo";
import { clamp, Spring } from "./engine/motion";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const STEPS = 20;
const REACH = 1.42;
const LANE = 0.27; // half the width of the coloured part

/** Where the finger meets the level `h` of a joint. */
const under = (cam: THREE.Object3D, j: THREE.Object3D, touch: THREE.Vector3, h: number) => {
  const a = j.worldToLocal(cam.position.clone());
  const b = j.worldToLocal(touch.clone()).sub(a);
  return a.addScaledVector(b, (h - a.y) / b.y);
};

export const slider = defineToy({
  view: { at: [0, 0.3, 0], from: [0.3, 3.4, 3], w: 4.8, h: 2.75 },
  drag: "press",
  build(kit) {
    const main = kit.ink("main", 0);
    const body = kit.joint(kit.root);
    // a long round-ended bar, filled with the toy's own colour up to a big round handle
    kit.add(body, plate(3.9, 0.92, 0.4, 0.46), kit.ink("black"), { at: [0, 0.22, 0] });
    kit.add(body, puck(LANE, 0.08), main, { at: [-REACH, 0.43, 0], line: false });
    const fill = kit.joint(body, [-REACH, 0.43, 0]);
    kit.add(fill, box(1, 0.08, LANE * 2, 0.02), main, { at: [0.5, 0, 0], line: false });

    const cap = kit.joint(body, [0, 0.45, 0]);
    kit.add(cap, turned([[0, 0], [0.74, 0], [0.76, 0.3], [0.63, 0.43], [0, 0.47]], 0.08), kit.ink("cream"));
    kit.add(cap, puck(0.24, 0.05, 0.02), main, { at: [0, 0.47, 0], line: false });
    kit.ground(0);
    return { body, cap, fill, cam: kit.scene.getObjectByProperty("isCamera", true)!, v: 0.6, sent: 0.6, held: -1, off: 0, seen: 12, slide: new Spring(0.6, 520, 34), lean: new Spring(0, 240, 13), dip: new Spring(0, 500, 22) };
  },
  step(s, { time, dt, idle, reduced, tap, touch, pointer, props, act }) {
    const given = typeof props.value === "number" ? clamp(props.value) : null;
    if (given !== null) s.v = given;
    const set = (v: number) => {
      if (v === s.sent) return;
      s.sent = v;
      if (given === null) s.v = v;
      act(v);
    };
    if (touch) {
      const x = under(s.cam, s.body, touch, 0.8).x;
      if (time - s.held > 0.1) {
        // picked up by the cap it stays under the finger; anywhere else it comes to the finger
        const off = (s.v * 2 - 1) * REACH - x;
        s.off = Math.abs(off) < 0.76 ? off : 0;
        s.sent = s.v;
      }
      set(clamp(Math.round((((x + s.off) / REACH + 1) / 2) * 100) / 100));
    }
    if (tap && (time - s.held > 0.3 || s.off !== 0)) {
      s.sent = s.v;
      set(s.v > 0.99 ? 0 : clamp(Math.round(s.v * 10 + 1) / 10));
    }
    if (touch) s.held = time;
    const x = s.slide.to(s.v, dt);
    const at = clamp(Math.round(x * STEPS), 0, STEPS);
    if (at !== s.seen) {
      const end = at === 0 || at === STEPS;
      s.seen = at;
      hit(end ? "clunk" : "tick", { size: end ? 1.1 : 1.35 - (at / STEPS) * 0.45, gain: end ? 0.8 : 1 });
      if (!end) hit("plastic", { size: 0.8, gain: 0.22 });
    }
    s.cap.position.set((x * 2 - 1) * REACH, 0.45 - s.dip.to(touch ? 1 : 0, dt) * 0.03, 0);
    s.cap.rotation.z = reduced ? 0 : clamp(s.lean.to(s.slide.v * -0.05, dt), -0.09, 0.09);
    s.fill.scale.x = Math.max(0.01, x * 2 * REACH);
    s.body.rotation.set(pointer.y * -0.04 * idle, pointer.x * 0.05 * idle, 0);
    return !s.slide.resting || !s.lean.resting;
  },
});

export function Slider(props: ToyProps) {
  return <Toy def={slider} label="Slider. Tap to move it, or drag to a value." {...props} />;
}
