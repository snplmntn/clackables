"use client";

import * as THREE from "three";
import { ball, donut, pill, pod, puck, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { ease, Spring } from "./engine/motion";
import { createPuffs } from "./engine/particles";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const PLATE = 0.62;
const DOWN = 0.42; // when the lid lands
const LIFT = 0.95;
const UP: Vec3 = [-0.62, 2.2, -0.35]; // where it hangs when lifted

export const roastTurkey = defineToy({
  view: { at: [0, 1.72, 0], from: [1.5, 1.7, 5], w: 4.95, h: 4.72 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const steel = kit.ink("steel");
    const cream = kit.ink("cream");
    const skin = kit.ink("#d07a2e");
    const leaf = kit.ink("#2c8f58");
    const all = kit.joint(kit.root);
    // a footed stand in the toy's colour under a silver platter
    kit.add(all, turned([[0, 0], [1.05, 0], [1, 0.1], [0.45, 0.2], [0.4, 0.3], [1.2, 0.36], [1.95, 0.46], [1.95, 0.56], [0, 0.56]], 0.05, 72), main);
    kit.add(all, turned([[0, 0.55], [1.7, 0.55], [1.74, 0.64], [1.62, 0.64], [1.5, 0.6], [0, 0.6]], 0.02, 72), steel);
    const bird = kit.joint(all, [-0.2, PLATE, 0]);
    // breast, back and the two folded wings
    kit.add(bird, pod(1.02, 0.6, 0.74, 0.88), skin, { at: [0, 0.6, 0], rot: [0, 0, 0.1] });
    kit.add(bird, pod(0.62, 0.42, 0.56, 1), skin, { at: [-0.3, 0.86, 0], rot: [0, 0, 0.1], line: false });
    for (const s of [1, -1]) {
      kit.add(bird, pod(0.42, 0.24, 0.17, 0.95), skin, { at: [-0.36, 0.66, s * 0.72], rot: [s * 0.2, 0, -0.5] });
      kit.add(bird, pod(0.3, 0.13, 0.12, 0.95), skin, { at: [-0.12, 0.5, s * 0.82], rot: [0, s * 0.2, 0.35] });
      // a drumstick with a bone end and a paper frill
      const leg = kit.joint(bird, [0.5, 0.56, s * 0.5], [0, s * -0.22, -0.95]);
      kit.add(leg, turned([[0, -0.36], [0.24, -0.32], [0.36, -0.06], [0.33, 0.22], [0.17, 0.56], [0.12, 0.74], [0, 0.74]], 0.12, 32), skin);
      kit.add(leg, turned([[0, 0.66], [0.17, 0.66], [0.19, 0.72], [0.17, 0.92], [0.09, 0.95], [0, 0.95]], 0.03, 28), cream);
      for (let i = 0; i < 9; i++) kit.add(leg, pill(0.045, 0.2), cream, { at: [Math.cos((i / 9) * 6.283) * 0.14, 0.97, Math.sin((i / 9) * 6.283) * 0.14], rot: [Math.sin((i / 9) * 6.283) * 0.35, 0, Math.cos((i / 9) * 6.283) * -0.35], line: false });
    }
    // leaves, cranberries and orange slices round the edge
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.2;
      const at: Vec3 = [Math.cos(a) * 1.36, PLATE + 0.05, Math.sin(a) * 1.3];
      if (i % 3 === 1) {
        const r: Vec3 = [Math.PI / 2 - 0.9, 0, 0];
        const g = kit.joint(all, at, [0, Math.PI / 2 - a, 0]);
        kit.add(g, puck(0.22, 0.07, 0.02), kit.ink("orange"), { at: [0, 0.1, 0], rot: r });
        kit.add(g, puck(0.17, 0.08, 0.01), kit.ink("yellow"), { at: [0, 0.1, 0], rot: r, line: false });
      } else {
        for (const k of [-0.35, 0.35]) kit.add(all, pod(0.27, 0.05, 0.12, 1), leaf, { at, rot: [0, -a + k, 0.12] });
        for (const k of [-0.1, 0.1]) kit.add(all, ball(0.09, 20), kit.ink("#c2182b"), { at: [Math.cos(a + k) * 1.42, PLATE + 0.14, Math.sin(a + k) * 1.36] });
      }
    }
    const lid = kit.joint(all, UP);
    kit.add(lid, turned([[1.5, 0], [1.56, 0], [1.56, 0.08], [1.48, 0.12], [1.42, 0.62], [1.12, 1.12], [0.6, 1.38], [0, 1.44], [0, 1.38], [0.58, 1.32], [1.08, 1.06], [1.36, 0.6], [1.42, 0.1]], 0.07, 72), steel);
    kit.add(lid, donut(1.5, 0.05), main, { at: [0, 0.14, 0], rot: [Math.PI / 2, 0, 0] });
    kit.add(lid, turned([[0, 1.4], [0.16, 1.4], [0.09, 1.52], [0.2, 1.62], [0.2, 1.74], [0, 1.82]], 0.05, 32), main);
    kit.ground(0);
    return { all, bird, lid, steam: createPuffs(kit, "cream", 24), at: -10, closed: false, opened: true, shed: 0, up: new Spring(1, 75, 10), jolt: new Spring(0, 230, 11) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap && time - s.at > 1.8) {
      s.at = time;
      s.closed = s.opened = false;
      whoosh(1100, 500, 0.35, 0.08);
      act();
    }
    const t = time - s.at;
    if (!s.closed) {
      // the lid comes down over the bird first
      s.up.x = 1 - (reduced ? 1 : ease(0, DOWN, t) ** 1.4);
      s.up.v = 0;
      if (t > DOWN) {
        s.closed = true;
        hit("metal", { size: 1.35, gain: 0.45 });
        hit("clunk", { size: 1.5, gain: 0.35 });
        s.jolt.v -= reduced ? 0 : 2.4;
      }
    } else if (t < LIFT) {
      s.up.x = s.up.v = 0;
    } else {
      if (!s.opened) {
        s.opened = true;
        hit("bell", { size: 1.05, gain: 0.35, delay: 0.12 });
        whoosh(500, 1700, 0.5, 0.12);
        s.jolt.v += reduced ? 0 : 1.6;
      }
      s.up.to(1, dt);
    }
    const u = s.up.x;
    s.lid.position.set(UP[0] * u, PLATE + 0.02 + (UP[1] - PLATE) * u + Math.sin(time * 1.3) * 0.03 * idle * u, UP[2] * u);
    s.lid.rotation.set(-0.12 * u, 0, 0.5 * u + Math.sin(time * 1.1) * 0.015 * idle * u);
    if (!reduced) {
      s.shed += dt * (s.opened && t < LIFT + 0.7 ? 14 : t > 3 ? 0.7 : 0);
      for (; s.shed > 1; s.shed--) s.steam.emit(new THREE.Vector3((Math.random() - 0.3) * 1.3, PLATE + 1.05, 0.2 + Math.random() * 0.5), new THREE.Vector3((Math.random() - 0.3) * 0.8, 1.2, 0), 0.13 + Math.random() * 0.1, 1);
    }
    const j = s.jolt.to(0, dt);
    s.bird.scale.set(1 - j * 0.03, 1 + j * 0.05, 1 - j * 0.03).multiplyScalar(0.9);
    s.all.rotation.y = Math.sin(time * 0.5) * 0.1 * idle + pointer.x * 0.18;
    const puffing = s.steam.step(dt);
    return (reduced && puffing) || t < 1.9 || !s.up.resting;
  },
});

export function RoastTurkey(props: ToyProps) {
  return <Toy def={roastTurkey} label="Roast turkey. Tap to lift its silver lid." {...props} />;
}
