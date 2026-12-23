"use client";

import * as THREE from "three";
import { ball, box, pill, puck, rod, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { clamp, Spring } from "./engine/motion";
import { createDots } from "./engine/particles";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const CLAPS = [0.34, 0.72, 1.1];
const APART = 1.08;

/** An outline blown up into a soft solid. */
function puffed(pts: [number, number][], depth: number, round: number) {
  const shape = new THREE.Shape(new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(...p))).getPoints(110));
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - round * 2, bevelEnabled: true, bevelThickness: round, bevelSize: round * 0.7, bevelOffset: -round * 0.7, bevelSegments: 8, curveSegments: 24 });
  g.translate(0, 0, round - depth / 2);
  return g;
}

export const mittens = defineToy({
  view: { at: [0, 1.72, 0], from: [0.7, 0.8, 5], w: 4.3, h: 3.9 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const black = kit.ink("black");
    const all = kit.joint(kit.root, [0, 0.3, 0]);
    const hands = [1, -1].map((s) => {
      const g = kit.joint(all, [s * APART, 0, 0]);
      // hand and thumb, thumb towards the middle
      const out = ([[-0.52, 0.7], [-0.68, 1.3], [-0.72, 1.9], [-0.55, 2.5], [-0.05, 2.78], [0.45, 2.52], [0.62, 1.95], [0.6, 1.72]] as [number, number][]).map(([x, y]): [number, number] => [x, y]);
      const thumb: [number, number][] = [[0.68, 1.56], [0.84, 1.78], [1.08, 1.86], [1.2, 1.66], [1.08, 1.34], [0.8, 0.98], [0.52, 0.7], [0, 0.66], [-0.52, 0.7]];
      const pts = [...out, ...thumb].map(([x, y]): [number, number] => [x * -s, y]);
      kit.add(g, puffed(s > 0 ? pts : [...pts].reverse(), 0.74, 0.32), main);
      // a deep ribbed cuff
      kit.add(g, turned([[0, 0], [0.5, 0], [0.56, 0.1], [0.55, 0.7], [0.46, 0.82], [0, 0.82]], 0.08, 48), cream, { scale: [1.08, 1, 0.78] });
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2;
        kit.add(g, pill(0.055, 0.66), cream, { at: [Math.cos(a) * 0.6, 0.4, Math.sin(a) * 0.435] });
      }
      kit.add(g, puck(0.46, 0.03, 0.01, 40), black, { at: [0, -0.01, 0], scale: [1.08, 1, 0.78], line: false });
      // knitted bands and a snowflake on the back of the hand
      const flake = kit.joint(g, [s * 0.08, 1.86, 0.385]);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const arm = kit.joint(flake, [0, 0, 0], [0, 0, a]);
        kit.add(arm, box(0.075, 0.42, 0.05, 0.02), cream, { at: [0, 0.21, 0], line: false });
        for (const k of [1, -1]) kit.add(arm, box(0.06, 0.17, 0.05, 0.02), cream, { at: [k * 0.055, 0.32, 0], rot: [0, 0, k * -0.8], line: false });
      }
      for (let i = 0; i < 5; i++) kit.add(g, box(0.1, 0.1, 0.05, 0.02), cream, { at: [s * 0.08 + (i - 2) * 0.2, 1.1, 0.385], rot: [0, 0, Math.PI / 4], line: false });
      return { g, s };
    });
    // the string that keeps a pair together
    const cord = ([[-APART, 0.06, 0], [-0.9, -0.14, 0.1], [-0.35, -0.2, 0.16], [0.35, -0.2, 0.16], [0.9, -0.14, 0.1], [APART, 0.06, 0]] as Vec3[]);
    const string = kit.joint(all);
    kit.add(string, rod(cord, 0.05), black);
    kit.add(string, ball(0.1, 20), main, { at: [0, -0.22, 0.16] });
    kit.ground(0);
    return { all, hands, string, dots: createDots(kit, "#b9c8dc", 120, 0.44), at: -10, next: 3, near: new Spring(0, 420, 26), puff: new Spring(0, 260, 11) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap && time - s.at > 1.5) {
      s.at = time;
      s.next = 0;
      act();
    }
    const t = time - s.at;
    // palms turn in, then meet three times
    const facing = t < 1.3 && !reduced ? 1 : 0;
    const last = CLAPS.find((c) => t < c + 0.06);
    const close = facing && last !== undefined && t > last - 0.13 ? 1 : 0;
    const k = s.near.to(facing ? 0.45 + close * 0.55 : 0, dt);
    if (s.next < 3 && t > CLAPS[s.next]) {
      s.next++;
      hit("rubber", { size: 0.62, gain: 0.7 });
      hit("thud", { size: 0.6, gain: 0.4 });
      s.puff.v += reduced ? 0 : 3;
      if (!reduced) for (let i = 0; i < 22; i++) s.dots.emit(new THREE.Vector3(0, 1.4 + Math.random() * 1.3, 0.3), new THREE.Vector3((Math.random() - 0.5) * 1.6, (Math.random() - 0.3) * 2.6, 0.4 + Math.random() * 2), 0.35 + Math.random() * 0.3);
    }
    const q = s.puff.to(0, dt);
    for (const { g, s: side } of s.hands) {
      const c = clamp(k, 0, 1.03);
      g.position.x = side * (APART - c * 0.7);
      g.rotation.y = side * Math.min(1, c * 2.2) * 1.25;
      g.rotation.z = side * (-0.09 + Math.min(1, c * 2.2) * 0.13 + Math.sin(time * 1.2 + side) * 0.02 * idle);
      g.scale.set(1 + q * 0.03, 1 + q * 0.03, 1 - q * 0.06);
    }
    s.string.scale.set(1 - clamp(k) * 0.62, 1 + clamp(k) * 1.1, 1);
    s.all.position.y = 0.3 + Math.sin(time * 1.4) * 0.04 * idle + q * 0.03;
    s.all.rotation.y = Math.sin(time * 0.5) * 0.08 * idle + pointer.x * 0.18;
    return s.dots.step(dt, 4) || t < 1.6 || !s.near.resting;
  },
});

export function Mittens(props: ToyProps) {
  return <Toy def={mittens} label="Mittens. Tap to clap." {...props} />;
}
