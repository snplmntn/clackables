"use client";

import * as THREE from "three";
import { box, puck, rod, turned } from "./engine/geo";
import { clamp, Spring } from "./engine/motion";
import { blip, hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const R = 0.86;
const LOW = 0.42; // floor and brim of the water
const HIGH = 2.72;
const BUBBLES = 14;

export const waterBottle = defineToy({
  view: { at: [0.06, 2.06, 0], from: [0.8, 0.95, 5], w: 3.4, h: 4.7 },
  drag: "hold",
  main: "orange",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const cream = kit.ink("cream");
    const all = kit.joint(kit.root);
    const body = kit.joint(all);
    // a bumper at the foot, clear walls, a screw lid with a spout and a carrying loop
    kit.add(body, turned([[0, 0], [0.84, 0], [R + 0.06, 0.12], [R + 0.06, 0.44], [R - 0.04, 0.5], [0, 0.5]], 0.07, 64), main);
    kit.add(body, turned([[R, 0.46], [R, 2.55], [0.8, 2.82], [0.72, 2.92]], 0.08, 64), kit.glass(), { line: false });
    kit.add(body, turned([[0, 2.86], [0.8, 2.86], [0.82, 3.3], [0.66, 3.5], [0, 3.5]], 0.07, 64), main);
    for (let i = 0; i < 28; i++) kit.add(body, box(0.05, 0.3, 0.04, 0.014), main, { at: [Math.sin((i / 28) * Math.PI * 2) * 0.815, 3.08, Math.cos((i / 28) * Math.PI * 2) * 0.815], rot: [0, (i / 28) * Math.PI * 2, 0], line: false });
    kit.add(body, turned([[0, 3.48], [0.3, 3.48], [0.27, 3.66], [0, 3.66]], 0.03), black);
    const spout = kit.joint(body, [0, 3.62, 0]);
    kit.add(spout, turned([[0, 0], [0.19, 0], [0.17, 0.2], [0.24, 0.26], [0.22, 0.4], [0, 0.42]], 0.035, 32), cream);
    kit.add(body, rod([[0.5, 3.3, 0], [0.98, 3.36, 0], [1.16, 3.1, 0], [1.1, 2.72, 0], [0.8, 2.66, 0]], 0.075), black);
    for (let i = 0; i <= 4; i++) kit.add(body, box(i % 2 ? 0.2 : 0.32, 0.045, 0.03, 0.012), cream, { at: [Math.sin(0.5) * (R + 0.01), LOW + 0.2 + i * 0.5, Math.cos(0.5) * (R + 0.01)], rot: [0, 0.5, 0] });
    // the water: a column, and a lid of lighter water that tips as it slops
    const column = kit.joint(body, [0, LOW, 0]);
    kit.add(column, turned([[0, 0], [R - 0.06, 0], [R - 0.06, 1], [0, 1]], 0, 56), kit.ink("blue"), { line: false });
    const top = kit.joint(body, [0, 1, 0]);
    kit.add(top, puck(R - 0.055, 0.05, 0.01, 56), kit.ink("#a5d8ff"), { line: false });
    const bubbles = kit.many(body, new THREE.SphereGeometry(1, 14, 10), kit.ink("#d8f0ff"), BUBBLES, false);
    kit.ground(0);
    return { all, body, spout, column, top, bubbles, v: 0.6, sent: 0.6, held: false, seen: 12, stir: 0, level: new Spring(0.6, 34, 7.5), slop: new Spring(0, 90, 3.6), jolt: new Spring(0, 220, 12) };
  },
  step(s, { time, dt, idle, reduced, tap, touch, pointer, props, act }) {
    const given = typeof props.value === "number" ? clamp(props.value) : null;
    if (touch && s.held) {
      const v = Math.round(clamp((s.body.worldToLocal(touch.clone()).y - LOW) / (HIGH - LOW)) * 50) / 50;
      if (v !== s.sent) act((s.sent = v));
      if (given === null) s.v = v;
    }
    s.held = touch !== null;
    if (tap) {
      // a quarter more each time; full, it is drunk down to the last mouthful
      const next = (given ?? s.v) > 0.97 ? 0.1 : Math.min(1, Math.floor((given ?? s.v) * 4 + 1.01) / 4);
      if (given === null) s.v = next;
      act((s.sent = next));
      hit("plastic", { size: 1.3, gain: 0.4 });
      s.jolt.v += reduced ? 0 : 1.4;
      s.slop.v += reduced ? 0 : 2.6;
      s.stir = 1;
    }
    if (given !== null) s.v = given;
    const x = clamp(s.level.to(s.v, dt), 0.01, 1.02);
    const at = Math.floor(x * 20);
    if (at !== s.seen) {
      // the note climbs as it fills, the way a bottle under a tap does
      s.seen = at;
      blip(240 + at * 24, { to: 330 + at * 34, dur: 0.07, gain: 0.07 });
    }
    const flow = Math.abs(s.level.v);
    s.stir = Math.max(s.stir * Math.exp(-1.6 * dt), Math.min(1, flow * 2));
    if (!reduced) s.slop.v += Math.sin(time * 9) * flow * dt * 14;
    const tip = s.slop.to(0, dt) * 0.3 + Math.sin(time * 1.6) * 0.012 * idle;
    const y = LOW + x * (HIGH - LOW);
    s.column.scale.y = Math.max(0.02, y - LOW - Math.abs(tip) * 0.35);
    s.top.position.y = y - Math.abs(tip) * 0.35;
    s.top.rotation.z = tip * 0.4;
    const m = new THREE.Matrix4();
    for (let i = 0; i < BUBBLES; i++) {
      const k = (time * (0.5 + (i % 5) * 0.12) + i * 0.37) % 1;
      const a = i * 2.4;
      const size = (0.035 + (i % 3) * 0.018) * Math.min(1, s.stir * 1.6) * (reduced ? 0 : 1);
      const r = R - 0.05; // against the wall, where they can be seen
      m.makeScale(size, size, size).setPosition(Math.sin(a) * r, LOW + 0.1 + k * Math.max(0, y - LOW - 0.15), Math.abs(Math.cos(a)) * r);
      s.bubbles.setMatrixAt(i, size > 0.004 ? m : m.makeTranslation(0, -99, 0));
    }
    s.bubbles.instanceMatrix.needsUpdate = true;
    const j = s.jolt.to(0, dt);
    s.body.scale.set(1 - j * 0.03, 1 + j * 0.04, 1 - j * 0.03);
    s.body.rotation.z = j * 0.03;
    s.all.rotation.y = -0.12 + Math.sin(time * 0.5) * 0.1 * idle + pointer.x * 0.2;
    return !s.level.resting || !s.jolt.resting || Math.abs(s.slop.v) > 0.02;
  },
});

export function WaterBottle(props: ToyProps) {
  return <Toy def={waterBottle} label="Water bottle. Tap to fill it, or drag to set how full." {...props} />;
}
