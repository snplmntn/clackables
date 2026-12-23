"use client";

import * as THREE from "three";
import { ball, box, puck, ring, slab } from "./engine/geo";
import { clamp, Spring } from "./engine/motion";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const STEPS = 10;
const SWEEP = Math.PI * 1.5;
const angle = (v: number) => SWEEP / 2 - v * SWEEP; // straight up is halfway

// a grip with scooped flutes round its edge
const fluted = (r: number, n: number, depth: number) =>
  new THREE.Shape(Array.from({ length: n * 10 }, (_, i) => {
    const a = (i / (n * 10)) * Math.PI * 2;
    const d = r - depth * Math.pow(0.5 + 0.5 * Math.cos(a * n), 2);
    return new THREE.Vector2(Math.cos(a) * d, Math.sin(a) * d);
  }));

/** Where the finger meets the level `h` of a joint. */
const under = (cam: THREE.Object3D, j: THREE.Object3D, touch: THREE.Vector3, h: number) => {
  const a = j.worldToLocal(cam.position.clone());
  const b = j.worldToLocal(touch.clone()).sub(a);
  return a.addScaledVector(b, (h - a.y) / b.y);
};

export const knob = defineToy({
  view: { at: [0, 0.42, 0.02], from: [0.5, 3, 3], w: 4.3, h: 3.6 },
  drag: "hold",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const body = kit.joint(kit.root);
    kit.add(body, puck(1.86, 0.2, 0.07), black, { at: [0, 0.1, 0] });
    kit.add(body, ring(1.18, 1.3, 0.12, 0.04), steel, { at: [0, 0.22, 0] });
    // the scale: studs that fill with colour up to where it is set
    const studs = Array.from({ length: STEPS + 1 }, (_, i) => {
      const a = angle(i / STEPS);
      const at: [number, number, number] = [-Math.sin(a) * 1.57, 0.2, -Math.cos(a) * 1.57];
      const r = i % 5 ? 0.075 : 0.11;
      kit.add(body, ball(r, 16), steel, { at, scale: [1, 0.5, 1], line: false });
      const on = kit.joint(body, at);
      kit.add(on, ball(r + 0.025, 16), main, { scale: [1, 0.75, 1] });
      return on;
    });
    const turn = kit.joint(body, [0, 0.24, 0]);
    kit.add(turn, slab(fluted(1.1, 14, 0.085), 0.62, 0.07), main, { at: [0, 0.36, 0], rot: [-Math.PI / 2, 0, 0] });
    kit.add(turn, puck(0.84, 0.16, 0.05), steel, { at: [0, 0.7, 0] });
    kit.add(turn, box(0.15, 0.1, 0.72, 0.04), black, { at: [0, 0.79, -0.44] });
    kit.ground(0);
    return { body, turn, studs, cam: kit.scene.getObjectByProperty("isCamera", true)!, v: 0.4, sent: 0.4, raw: 0, last: null as number | null, seen: 0, spin: new Spring(0.4, 420, 24), jolt: new Spring(0, 300, 13) };
  },
  step(s, { dt, idle, reduced, tap, touch, pointer, props, act }) {
    const given = typeof props.value === "number" ? clamp(props.value) : null;
    if (given !== null) s.v = given;
    const set = (v: number) => {
      if (v === s.sent) return;
      s.sent = v;
      if (given === null) s.v = v;
      act(v);
    };
    if (touch) {
      const p = under(s.cam, s.body, touch, 0.9);
      const a = Math.atan2(p.x, -p.z);
      if (s.last === null) s.raw = s.sent = s.v;
      else s.raw = clamp(s.raw + Math.atan2(Math.sin(a - s.last), Math.cos(a - s.last)) / SWEEP, -0.04, 1.04);
      s.last = a;
      set(clamp(Math.round(s.raw * STEPS) / STEPS));
    } else s.last = null;
    if (tap) {
      s.sent = s.v;
      set(s.v > 0.999 ? 0 : clamp(Math.round(s.v * STEPS + 1) / STEPS));
    }
    const x = s.spin.to(s.v, dt);
    const at = clamp(Math.round(x * STEPS), 0, STEPS);
    if (at !== s.seen) {
      s.seen = at;
      hit("tick", { size: 1.5 - (at / STEPS) * 0.3, gain: 1.2 });
      hit("clack", { size: at % STEPS ? 0.95 : 1.4, gain: at % STEPS ? 0.4 : 0.8 }); // the end stops land harder
      if (!reduced) s.jolt.v += at % STEPS ? 0.9 : 2.2;
    }
    s.studs.forEach((d, i) => (d.visible = i <= at));
    s.turn.rotation.y = angle(x);
    s.turn.position.y = 0.24 - Math.abs(s.jolt.to(0, dt)) * 0.25;
    s.body.rotation.set(pointer.y * -0.04 * idle, pointer.x * 0.06 * idle, 0);
    return !s.spin.resting || !s.jolt.resting;
  },
});

export function Knob(props: ToyProps) {
  return <Toy def={knob} label="Knob. Tap for one step up, or drag round to turn." {...props} />;
}
