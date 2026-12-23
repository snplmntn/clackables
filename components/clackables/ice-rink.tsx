"use client";

import * as THREE from "three";
import { ball, box, pill, puck, ring, rod, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { clamp, ease, Spring } from "./engine/motion";
import { createDots } from "./engine/particles";
import { blip, hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const ICE = 0.3;
const GLIDE = 1.35; // one lap to gather speed
const SPIN = 2.2;
const LAP = 1.05; // radius of the lap
const FRONT = 0.7; // turned so its arms and leg show from the front at rest
const TUNE = [659, 784, 988, 880, 784, 1175];

export const iceRink = defineToy({
  view: { at: [0, 1.42, 0], from: [0.8, 2, 5], w: 4.7, h: 4.63 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const cream = kit.ink("cream");
    const snow = kit.ink("#f3f7fc", 0);
    const all = kit.joint(kit.root);
    kit.add(all, puck(2.2, 0.2, 0.08, 80), snow, { at: [0, 0.1, 0] });
    kit.add(all, puck(1.92, 0.12, 0.02, 80), kit.ink("#cfe6f7"), { at: [0, ICE - 0.06, 0], line: false });
    // low boards with a rail on top
    kit.add(all, ring(1.9, 2.02, 0.42, 0.03, 80), main, { at: [0, 0.38, 0] });
    kit.add(all, ring(1.87, 2.05, 0.08, 0.03, 80), cream, { at: [0, 0.62, 0] });
    // lamps round the far side with a string of bulbs between them
    const posts = Array.from({ length: 5 }, (_, i) => Math.PI * (1.08 + (i / 4) * 0.84));
    const at = (a: number, y: number): Vec3 => [Math.cos(a) * 1.96, y, Math.sin(a) * 1.96];
    for (const a of posts) {
      kit.add(all, rod([at(a, 0.2), at(a, 1.72)], 0.045, false), black);
      kit.add(all, ball(0.09, 20), kit.ink("yellow"), { at: at(a, 1.76) });
    }
    for (let i = 0; i < 4; i++) {
      const wire = Array.from({ length: 9 }, (_, k): Vec3 => at(posts[i] + ((posts[i + 1] - posts[i]) * k) / 8, 1.68 - Math.sin((k / 8) * Math.PI) * 0.24));
      kit.add(all, rod(wire, 0.014), black, { line: false });
      for (const k of [2, 4, 6]) kit.add(all, ball(0.065, 14), k === 4 ? main : kit.glow("#ffd24a"), { at: [wire[k][0], wire[k][1] - 0.06, wire[k][2]] });
    }

    // the skater, drawn plainly: hat, head, coat, and four limbs
    const move = kit.joint(all, [0, ICE, 0]);
    const lean = kit.joint(move);
    move.scale.setScalar(1.28);
    kit.add(lean, rod([[0, 0.12, 0], [0.01, 0.45, 0], [0, 0.82, 0]], 0.075), black);
    kit.add(lean, box(0.34, 0.12, 0.13, 0.05), cream, { at: [0.04, 0.11, 0] });
    kit.add(lean, box(0.4, 0.05, 0.035, 0.012), steel, { at: [0.04, 0.025, 0] });
    kit.add(lean, turned([[0, 0.72], [0.4, 0.72], [0.42, 0.78], [0.2, 1.06], [0.16, 1.14], [0.21, 1.4], [0.15, 1.54], [0.06, 1.6], [0, 1.6]], 0.05, 40), main);
    kit.add(lean, turned([[0.32, 0.7], [0.43, 0.7], [0.44, 0.8], [0.32, 0.8]], 0.03, 40), cream);
    kit.add(lean, ball(0.2, 32), kit.ink("#e6b58c"), { at: [0, 1.77, 0] });
    kit.add(lean, turned([[0, 0.02], [0.215, 0.0], [0.215, 0.09], [0.19, 0.12], [0.13, 0.25], [0, 0.28]], 0.04, 32), main, { at: [-0.01, 1.8, 0] });
    kit.add(lean, ring(0.17, 0.235, 0.1, 0.035, 32), cream, { at: [-0.01, 1.84, 0] });
    kit.add(lean, ball(0.075, 18), cream, { at: [-0.01, 2.1, 0] });
    const leg = kit.joint(lean, [-0.04, 0.84, 0]);
    kit.add(leg, rod([[0, 0, 0], [-0.38, 0.02, 0], [-0.74, 0.1, 0]], 0.07), black);
    kit.add(leg, box(0.13, 0.32, 0.13, 0.05), cream, { at: [-0.79, 0.07, 0], rot: [0, 0, 0.15] });
    kit.add(leg, box(0.035, 0.38, 0.035, 0.012), steel, { at: [-0.885, 0.09, 0], rot: [0, 0, 0.15] });
    const arms = [1, -1].map((s) => {
      const g = kit.joint(lean, [0, 1.44, s * 0.15]);
      kit.add(g, pill(0.065, 0.62), main, { at: [0, 0.27, 0] });
      kit.add(g, ball(0.075, 18), cream, { at: [0, 0.6, 0] });
      return { g, s };
    });
    kit.ground(0);
    return { all, move, lean, leg, arms, frost: createDots(kit, "#8fb4d6", 120, 0.34), at: -10, note: 9, shed: 0, tuck: new Spring(0, 90, 13), pose: new Spring(0, 120, 9), done: true };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const END = GLIDE + SPIN;
    if (tap && time - s.at > END + 0.3) {
      s.at = time;
      s.note = 0;
      s.done = false;
      whoosh(1300, 3200, 0.8, 0.12);
      act();
    }
    const t = time - s.at;
    if (s.note < 6 && t > 0.1 + s.note * 0.42) {
      blip(TUNE[s.note], { dur: 0.6, gain: 0.05 });
      if (s.note === 3) whoosh(1800, 3800, 1.2, 0.09);
      s.note++;
    }
    if (!s.done && t > END) {
      s.done = true;
      hit("tick", { size: 1.3, gain: 0.45 });
      hit("bell", { size: 0.9, gain: 0.3 });
      s.pose.v += reduced ? 0 : 3;
    }
    // a lap, then on the spot: arms in to spin fast, arms out to stop
    const lap = reduced ? 1 : ease(0, GLIDE, t);
    const a = lap * Math.PI * 2;
    const going = t < GLIDE && !reduced;
    const wide = going ? Math.sin(clamp(t / GLIDE) * Math.PI) ** 0.7 : 0;
    s.move.position.set(Math.sin(a) * LAP * wide, ICE, Math.cos(a) * LAP * wide * 0.85);
    const u = clamp((t - GLIDE) / SPIN);
    const turns = reduced ? 0 : (u - Math.sin(u * Math.PI * 2) / (Math.PI * 2)) * 6;
    s.move.rotation.y = going ? a + FRONT * (1 - wide) : FRONT + turns * Math.PI * 2 + Math.sin(time * 0.6) * 0.16 * idle;
    const spinning = t > GLIDE && t < END - 0.45;
    const tuck = s.tuck.to(spinning ? 1 : 0, dt);
    const pose = s.pose.to(0, dt);
    s.leg.rotation.z = 0.1 + tuck * 1.02 + Math.sin(time * 1.4) * 0.03 * idle + pose * 0.1;
    s.leg.scale.x = 1 - tuck * 0.25;
    for (const { g, s: side } of s.arms) g.rotation.set(side * (1.32 - tuck * 1.18 - pose * 0.15) + Math.sin(time * 1.3) * 0.03 * idle, 0, (1 - tuck) * -0.12);
    s.lean.rotation.z = -0.14 * wide - pose * 0.05;
    s.lean.rotation.x = -0.2 * wide;
    if (!reduced && (going || spinning))
      for (s.shed += dt * (spinning ? 60 : 34); s.shed > 1; s.shed--) {
        const b = Math.random() * Math.PI * 2;
        s.frost.emit(s.move.position.clone().setY(ICE + 0.05), new THREE.Vector3(Math.cos(b) * 1.3, 0.5 + Math.random() * 0.8, Math.sin(b) * 1.3), 0.35 + Math.random() * 0.25);
      }
    s.all.rotation.y = Math.sin(time * 0.4) * 0.06 * idle + pointer.x * 0.14;
    return s.frost.step(dt, 3.5) || t < END + 0.8;
  },
});

export function IceRink(props: ToyProps) {
  return <Toy def={iceRink} label="Ice rink. Tap and the skater does a spin." {...props} />;
}
