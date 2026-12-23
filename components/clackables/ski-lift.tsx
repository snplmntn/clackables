"use client";

import { ball, box, donut, pod, puck, rod, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { clamp, ease, Spring } from "./engine/motion";
import { drone, hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const SPAN = 1.42; // from the middle to each big wheel
const R = 0.78;
const LOW = 2.72; // cable height at the bottom station
const CLIMB = 0.5;
const N = 6;
const RIDE = 5; // seconds a run lasts
const HALF = SPAN * 2 + Math.PI * R;

const height = (x: number) => LOW + CLIMB * ((x + SPAN) / (SPAN * 2));
/** A place on the cable loop, `u` once round: position, heading, and how hard it is turning. */
function along(u: number) {
  const s = (((u % 1) + 1) % 1) * HALF * 2;
  const back = s >= HALF;
  const d = back ? s - HALF : s;
  const flip = back ? -1 : 1;
  if (d < SPAN * 2) return { x: flip * (d - SPAN), z: flip * R, yaw: back ? Math.PI : 0, bend: 0 };
  const a = (d - SPAN * 2) / R;
  return { x: flip * (SPAN + Math.sin(a) * R), z: flip * Math.cos(a) * R, yaw: a + (back ? Math.PI : 0), bend: Math.sin(a) };
}

export const skiLift = defineToy({
  view: { at: [0, 1.88, 0], from: [1.5, 1.05, 5], w: 6, h: 4.65 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const cream = kit.ink("cream");
    const snow = kit.ink("#f3f7fc", 0);
    const all = kit.joint(kit.root);
    kit.add(all, pod(2.5, 0.44, 1.5, 0.8), snow, { at: [0, 0.2, 0], rot: [0, 0, 0.06] });
    kit.add(all, ball(0.4), snow, { at: [1.7, 0.55, 0.75], scale: [1.5, 0.6, 1] });
    for (const s of [1, -1]) {
      const top = height(s * SPAN);
      const x = s * SPAN;
      // a mast on a collar, an arm, and the wheel the cable runs round
      kit.add(all, turned([[0, 0], [0.3, 0], [0.3, 0.3], [0.17, 0.4], [0.12, top - 0.3], [0, top - 0.3]], 0.04, 32), black, { at: [x, 0.35, 0] });
      kit.add(all, box(0.5, 0.16, 0.34, 0.05), black, { at: [x, top + 0.16, 0] });
      kit.add(all, ball(0.09), kit.ink("yellow"), { at: [x, top + 0.28, 0] });
    }
    const wheels = [1, -1].map((s) => {
      const g = kit.joint(all, [s * SPAN, height(s * SPAN), 0], [0, 0, Math.atan(CLIMB / (SPAN * 2))]);
      const spin = kit.joint(g);
      kit.add(spin, donut(R - 0.05, 0.065), main, { rot: [Math.PI / 2, 0, 0] });
      for (let i = 0; i < 3; i++) kit.add(spin, box(R * 2 - 0.12, 0.05, 0.1, 0.02), main, { rot: [0, (i / 3) * Math.PI, 0] });
      kit.add(spin, puck(0.18, 0.14, 0.04), steel);
      return spin;
    });
    const loop = Array.from({ length: 97 }, (_, i): Vec3 => {
      const p = along(i / 96);
      return [p.x, height(p.x) + 0.02, p.z];
    });
    kit.add(all, rod(loop, 0.028), black, { line: false });
    const chairs = Array.from({ length: N }, () => {
      const g = kit.joint(all);
      const hang = kit.joint(g);
      kit.add(g, box(0.18, 0.12, 0.12, 0.035), steel);
      // one bent arm comes down behind a bench for two
      kit.add(hang, rod([[0, 0, 0], [-0.03, -0.3, 0], [-0.3, -0.62, 0], [-0.3, -1.05, 0]], 0.04), steel);
      kit.add(hang, box(0.1, 0.5, 0.92, 0.045), main, { at: [-0.27, -1.0, 0], rot: [0, 0, 0.12] });
      kit.add(hang, box(0.5, 0.12, 0.92, 0.05), main, { at: [-0.02, -1.27, 0] });
      kit.add(hang, box(0.4, 0.05, 0.78, 0.02), cream, { at: [0, -1.2, 0], line: false });
      for (const s of [1, -1]) kit.add(hang, rod([[-0.26, -0.9, s * 0.46], [0.12, -0.92, s * 0.46], [0.24, -1.02, s * 0.46], [0.2, -1.25, s * 0.46]], 0.028), black);
      return { g, hang, sway: new Spring(0, 34, 2.8) };
    });
    // a pair of firs on the slope
    for (const [x, z, k] of [[0.15, -0.95, 1], [-0.45, -0.85, 0.72]])
      for (let i = 0; i < 3; i++) {
        const r = (0.44 - i * 0.1) * k;
        kit.add(all, turned([[0, 0], [r, 0], [r * 0.96, 0.05], [0.02, 0.6 * k], [0, 0.6 * k]], 0.03, 26), kit.ink("#1f8a55"), { at: [x, 0.6 + i * 0.34 * k, z] });
      }
    kit.ground(0);
    return { all, wheels, chairs, motor: drone("rumble"), at: -10, from: 0, u: 0.04, was: 0, stopped: true };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap && s.stopped) {
      s.at = time;
      s.from = s.u;
      s.stopped = false;
      hit("latch", { size: 1.3, gain: 0.6 });
      whoosh(250, 600, 0.8, 0.07);
      act();
    }
    const t = time - s.at;
    // it eases up to speed, carries every chair three places on, and eases to a stop
    const k = clamp(t / RIDE);
    const speed = s.stopped ? 0 : ease(0, 0.2, k) * ease(1, 0.72, k);
    if (!s.stopped) s.u = s.from + ease(0, 1, k) * 0.5;
    if (!s.stopped && k >= 1) {
      s.stopped = true;
      s.u = (s.from + 0.5) % 1;
      hit("clunk", { size: 1.4, gain: 0.45 });
      s.chairs.forEach((c) => void (c.sway.v += reduced ? 0 : 1.1));
    }
    s.motor.set(speed * 0.3);
    // each chair clicks as it passes on to a wheel
    const notch = Math.floor((s.u + 0.02) * N * 2);
    if (!s.stopped && notch !== s.was) hit("tick", { size: 1.5, gain: 0.35 });
    s.was = notch;
    const jerk = s.stopped ? 0 : ease(0, 0.12, k) * ease(0.3, 0.12, k);
    s.chairs.forEach(({ g, hang, sway }, i) => {
      const p = along(s.u + i / N);
      g.position.set(p.x, height(p.x), p.z);
      g.rotation.y = p.yaw;
      const lag = sway.to(reduced ? 0 : jerk * 0.5, dt);
      hang.rotation.set(-p.bend * speed * 0.32 * (reduced ? 0 : 1) + Math.sin(time * 1.1 + i * 2) * 0.025 * idle, 0, -lag * 0.5 + Math.sin(time * 1.4 + i) * 0.03 * idle);
    });
    for (const w of s.wheels) w.rotation.y = ((s.u * HALF * 2) / R) % (Math.PI * 2);
    s.all.rotation.y = Math.sin(time * 0.4) * 0.06 * idle + pointer.x * 0.14;
    return !s.stopped || s.chairs.some((c) => !c.sway.resting);
  },
  stop: (s) => s.motor.stop(),
});

export function SkiLift(props: ToyProps) {
  return <Toy def={skiLift} label="Ski lift. Tap to send its chairs round." {...props} />;
}
