"use client";

import * as THREE from "three";
import { ball, box, donut, pill, pod, puck, rod } from "./engine/geo";
import { clamp, ease, Spring } from "./engine/motion";
import { createDots } from "./engine/particles";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const L = 4;
const CROSS = 0.21; // how far each ski leans
const JUMP = 0.85;

/** A ski standing on its tail: waisted, round at the tip, the last stretch curling forward.
 *  `stripe` narrows it to a stripe that stops short of both ends. */
function board(depth: number, stripe = 0) {
  const g = new THREE.BoxGeometry(2, 1, depth, 6, 90, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5;
    const y = stripe ? 0.2 + t * (L - 0.75) : t * L;
    const round = Math.min(1, (L - y) / 0.42);
    const w = stripe || (0.27 + 0.05 * Math.cos((y / L) * Math.PI * 2)) * Math.sqrt(Math.max(0, 1 - (1 - round) ** 2));
    p.setXYZ(i, p.getX(i) * w, y, p.getZ(i) + 0.6 * Math.max(0, (y - L * 0.76) / (L * 0.24)) ** 2);
  }
  g.computeVertexNormals();
  return g;
}

export const skis = defineToy({
  view: { at: [0, 2.05, 0], from: [0.9, 0.8, 5], w: 3.61, h: 4.94 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const cream = kit.ink("cream");
    const snow = kit.ink("#f3f7fc", 0);
    const all = kit.joint(kit.root);
    kit.add(all, pod(1.72, 0.4, 0.95, 0.9), snow, { at: [0, 0.1, 0] });
    kit.add(all, ball(0.45), snow, { at: [-1.05, 0.12, 0.45], scale: [1.2, 0.7, 1] });
    kit.add(all, ball(0.36), snow, { at: [1.1, 0.1, 0.5], scale: [1.2, 0.7, 1] });
    const pairs = [1, -1].map((s) => {
      const g = kit.joint(all, [s * 0.62, 0.2, s * 0.17], [0, 0, s * CROSS]);
      kit.add(g, board(0.1), main);
      kit.add(g, board(0.03, 0.075), cream, { at: [0, 0, 0.055], line: false });
      // the binding: plate, toe piece and heel lever
      kit.add(g, box(0.36, 1.05, 0.08, 0.03), black, { at: [0, 1.5, 0.1] });
      kit.add(g, box(0.42, 0.24, 0.24, 0.07), black, { at: [0, 1.9, 0.18] });
      kit.add(g, box(0.4, 0.32, 0.22, 0.07), steel, { at: [0, 1.14, 0.18] });
      kit.add(g, box(0.16, 0.34, 0.08, 0.03), cream, { at: [0, 1.06, 0.31], rot: [-0.3, 0, 0] });
      return { g, s };
    });
    const poles = [1, -1].map((s) => {
      const g = kit.joint(all, [s * 1.32, 0.1, -0.2], [0, 0, s * 0.03]);
      kit.add(g, rod([[0, 0, 0], [0, 2.7, 0]], 0.05, false), steel);
      kit.add(g, pill(0.1, 0.62), black, { at: [0, 2.78, 0] });
      kit.add(g, puck(0.13, 0.07, 0.03), main, { at: [0, 3.07, 0] });
      kit.add(g, donut(0.2, 0.035), black, { at: [0, 0.5, 0], rot: [Math.PI / 2, 0, 0] });
      kit.add(g, donut(0.14, 0.022), black, { at: [s * 0.12, 2.86, 0], scale: [0.8, 1.6, 1] });
      return { g, s, sway: new Spring(0, 120, 6) };
    });
    kit.ground(0);
    return { all, pairs, poles, dots: createDots(kit, "#b9c8dc", 120, 0.46), at: -10, landed: true, off: true, shiver: new Spring(0, 260, 8) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap && s.landed) {
      s.at = time;
      s.landed = s.off = false;
      act();
    }
    const t = time - s.at;
    const puff = (n: number, up: number) => {
      if (!reduced) for (let i = 0; i < n; i++) s.dots.emit(new THREE.Vector3((Math.random() - 0.5) * 1.4, 0.45, 0.35), new THREE.Vector3((Math.random() - 0.5) * 3, up * (0.5 + Math.random()), Math.random() * 1.8), 0.4 + Math.random() * 0.3);
    };
    if (!s.off && t > 0.14) {
      s.off = true;
      whoosh(500, 1900, 0.5, 0.18);
      hit("wood", { size: 0.9, gain: 0.35 });
      puff(16, 1.8);
    }
    const u = clamp((t - 0.14) / JUMP);
    if (!s.landed && u >= 1) {
      s.landed = true;
      hit("thud", { size: 1.05, gain: 0.7 });
      hit("wood", { size: 1.2, gain: 0.45, delay: 0.02 });
      hit("metal", { size: 0.9, gain: 0.12, delay: 0.05 });
      s.shiver.v += reduced ? 0 : 5;
      s.poles.forEach((p) => void (p.sway.v += reduced ? 0 : p.s * 2.4));
      puff(34, 2);
    }
    const air = reduced || s.landed ? 0 : Math.sin(u * Math.PI);
    const dip = reduced || t > 0.14 ? 0 : Math.sin((t / 0.14) * Math.PI) * 0.12;
    const shiver = s.shiver.to(0, dt);
    for (const { g, s: side } of s.pairs) {
      // they pull parallel in the air, turn once and stab back into the snow
      g.position.set(side * (0.62 - air * 0.28), 0.2 - dip + air * 0.95, side * 0.17);
      g.rotation.set(0, 0, side * (CROSS - ease(0, 0.6, air) * CROSS + shiver * 0.02));
      g.rotation.order = "YXZ";
    }
    const spin = reduced || s.landed ? 0 : ease(0.05, 0.95, u) * Math.PI * 2;
    s.pairs.forEach(({ g, s: side }) => {
      const [x, z] = [g.position.x, side * 0.17];
      g.position.x = x * Math.cos(spin) + z * Math.sin(spin);
      g.position.z = z * Math.cos(spin) - x * Math.sin(spin);
      g.rotation.y = spin;
    });
    s.poles.forEach((p) => void (p.g.rotation.z = p.s * -0.05 + p.sway.to(0, dt) * 0.14));
    s.all.rotation.y = Math.sin(time * 0.5) * 0.1 * idle + pointer.x * 0.2;
    return s.dots.step(dt, 6) || !s.landed || !s.shiver.resting;
  },
});

export function Skis(props: ToyProps) {
  return <Toy def={skis} label="Skis stood in the snow. Tap to jump and land." {...props} />;
}
