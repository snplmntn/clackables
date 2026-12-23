"use client";

import * as THREE from "three";
import { ball, puck, rod, turned } from "./engine/geo";
import { Spring, type Vec3 } from "./engine/motion";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const FIRST = 4; // leaves it starts with
const SOIL = 1.12;

// each leaf in the order it grows: which way it faces, how tall its stem is, how far it leans, its size
const LEAVES: [turn: number, tall: number, lean: number, size: number][] = [
  [0.5, 0.75, 0.85, 1], [2.75, 0.85, 0.8, 1], [4.3, 1.05, 0.62, 0.95], [1.5, 1.3, 0.42, 1.05],
  [5.5, 0.6, 0.95, 0.9], [3.5, 1.35, 0.5, 1], [0, 1.45, 0.36, 0.95], [2.1, 0.6, 1, 0.85], [4.9, 1.5, 0.16, 1],
];

/** A leaf growing up Y from its stalk: pointed, folded along the rib, its tip hanging outwards. */
function leaf(size: number) {
  const g = new THREE.SphereGeometry(1, 32, 24);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) + 1) / 2;
    const w = 0.42 * Math.pow(1 - t, 0.22) * (1 - 0.25 * t) * size;
    const x = p.getX(i) * w;
    p.setXYZ(i, x, t * 1.12 * size, p.getZ(i) * 0.035 + Math.abs(x) * 0.42 - t * t * 0.42 * size);
  }
  g.rotateY(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

export const plant = defineToy({
  view: { at: [0, 1.7, 0], from: [0.9, 1.7, 4.8], w: 4, h: 4.3 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const green = [kit.ink("#3da35d"), kit.ink("#2c8a55")];
    const pale = kit.ink("#b5e3a1", 0);
    const pot = kit.joint(kit.root);
    kit.add(pot, turned([[0, 0], [0.92, 0], [0.98, 0.12], [0, 0.12]], 0.04, 56), kit.ink("cream"));
    kit.add(pot, turned([[0, 0.1], [0.6, 0.1], [0.84, 0.92], [0.92, 0.94], [0.94, 1.22], [0.8, 1.22], [0.78, 1.06], [0, 1.06]], 0.045, 56), main);
    kit.add(pot, puck(0.8, 0.12, 0.04, 48), kit.ink("brown", 0), { at: [0, SOIL - 0.04, 0], line: false });
    for (const [x, z] of [[0.45, 0.3], [-0.5, 0.2], [0.1, 0.52]]) kit.add(pot, ball(0.07, 14), kit.ink("cream", 0), { at: [x, SOIL + 0.03, z], scale: [1.2, 0.7, 1] });

    const leaves = LEAVES.map(([turn, tall, lean, size], i) => {
      const j = kit.joint(kit.root, [Math.cos(turn) * 0.16, SOIL, -Math.sin(turn) * 0.16], [0, turn, 0]);
      const bend = kit.joint(j);
      const end: Vec3 = [Math.sin(lean) * tall * 0.75, tall, 0];
      kit.add(bend, rod([[0, -0.05, 0], [end[0] * 0.22, tall * 0.55, 0], end], 0.045), green[1]);
      const blade = kit.joint(bend, end, [0, 0, -lean]);
      kit.add(blade, leaf(size), green[i % 2]);
      // the rib follows the fold
      const rib = Array.from({ length: 9 }, (_, k): Vec3 => {
        const t = 0.02 + (k / 8) * 0.9;
        return [t * t * 0.42 * size - 0.034 * Math.sqrt(1 - (t * 2 - 1) ** 2) - 0.006, t * 1.12 * size, 0];
      });
      kit.add(blade, rod(rib, 0.018), pale, { line: false });
      const grown = i < FIRST;
      j.visible = grown;
      return { j, bend, blade, grow: new Spring(grown ? 1 : 0, 75, 9), sway: new Spring(0, 60, 5) };
    });
    kit.ground(0);
    return { pot, leaves, count: FIRST, bump: new Spring(0, 230, 12) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const move = reduced ? 0 : 1;
    if (tap) {
      if (s.count < LEAVES.length) {
        s.count++;
        // each new leaf sounds a little higher than the last
        hit("pop", { size: 1.35 - s.count * 0.07 });
        hit("paper", { size: 0.8, gain: 0.25, delay: 0.12 });
      } else {
        s.count = FIRST;
        hit("snap", { size: 0.8, gain: 0.6 });
        whoosh(1400, 500, 0.4, 0.12);
      }
      s.bump.v -= 2.4 * move;
      s.leaves.forEach((l, i) => (l.sway.v += (i % 2 ? 1 : -1) * (0.8 + (i % 3) * 0.35) * move));
      act(s.count);
    }
    let busy = false;
    s.leaves.forEach((l, i) => {
      let g = l.grow.to(i < s.count ? 1 : 0, dt);
      if (g < 0) g = l.grow.x = l.grow.v = 0;
      l.j.visible = g > 0.02;
      l.j.scale.set(0.35 + g * 0.65, g, 0.35 + g * 0.65);
      l.blade.scale.setScalar(Math.max(0.05, Math.min(1.15, g * 1.6 - 0.6)));
      const sway = l.sway.to(0, dt) * 0.12;
      l.bend.rotation.z = sway + Math.sin(time * 1.1 + i * 1.7) * 0.025 * idle - pointer.x * 0.04;
      l.blade.rotation.z = -LEAVES[i][2] + sway * 1.6 + Math.sin(time * 1.3 + i) * 0.04 * idle;
      busy ||= !l.grow.resting || !l.sway.resting;
    });
    const b = s.bump.to(0, dt);
    s.pot.scale.set(1 - b * 0.03, 1 + b * 0.05, 1 - b * 0.03);
    return busy || !s.bump.resting;
  },
});

export function Plant(props: ToyProps) {
  return <Toy def={plant} label="Plant. Tap to grow a leaf." {...props} />;
}
