"use client";

import * as THREE from "three";
import { ball, box, donut, puck, ring, rod, slab } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { ease, Spring } from "./engine/motion";
import { createDots, createPuffs } from "./engine/particles";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const ROWS = 7;
const PER = 3;
const GAP = 0.075; // seconds between bangs
const TOP = 4.35; // the hook it swings from
const LEN = 0.86;
const N = ROWS * PER;
const LAST = 0.3 + N * GAP;
const BACK = LAST + 0.75; // when a new string starts to unroll

// every cracker hangs from the cord by its fuse end, leaning out; listed from the bottom up
const SPOTS = Array.from({ length: N }, (_, i) => {
  const row = Math.floor(i / PER);
  const a = ((i % PER) / PER) * Math.PI * 2 + (row % 2 ? Math.PI / 6 : -Math.PI / 6) + Math.PI / 2;
  return { at: new THREE.Vector3(Math.cos(a) * 0.06, -3.35 + row * 0.37, Math.sin(a) * 0.06), out: new THREE.Vector3(Math.cos(a), 0, Math.sin(a)) };
});

export const firecrackers = defineToy({
  view: { at: [0, 2.3, 0], from: [0.9, 0.5, 5], w: 3.6, h: 5.05 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const gold = kit.ink("yellow");
    const black = kit.ink("black");
    const cord = kit.joint(kit.root, [0, TOP, 0]);
    kit.add(cord, rod([[0, 0, 0], [0, -3.4, 0], [0.05, -3.8, 0], [0.16, -4.05, 0.04]], 0.035), kit.ink("cream"));
    // a gold knot and a tablet at the top
    kit.add(cord, donut(0.15, 0.045), gold, { at: [0, 0.05, 0] });
    kit.add(cord, box(0.74, 0.5, 0.2, 0.08), main, { at: [0, -0.38, 0] });
    const lozenge = new THREE.Shape([[0, 0.17], [0.17, 0], [0, -0.17], [-0.17, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
    for (const s of [1, -1]) kit.add(cord, slab(lozenge, 0.05, 0.015), gold, { at: [0, -0.38, s * 0.11] });
    kit.add(cord, box(0.82, 0.09, 0.26, 0.03), gold, { at: [0, -0.13, 0] });
    kit.add(cord, box(0.82, 0.09, 0.26, 0.03), gold, { at: [0, -0.63, 0] });

    const down = (g: THREE.BufferGeometry, y: number) => g.translate(0, y, 0);
    const bodies = kit.many(cord, down(puck(0.175, LEN, 0.05, 24), -0.16 - LEN / 2), main, N);
    const bands = [0.27, LEN - 0.02].map((y) => kit.many(cord, down(ring(0.15, 0.192, 0.1, 0.02, 24), -y - 0.02), gold, N, false));
    const fuses = kit.many(cord, rod([[0, 0, 0], [0, -0.2, 0]] as Vec3[], 0.03, false), black, N, false);
    const spark = kit.joint(cord);
    kit.add(spark, ball(0.14), kit.glow("#ffb11a"));
    kit.ground(0);
    return {
      cord, sets: [bodies, ...bands, fuses], spark, o: new THREE.Object3D(), dir: new THREE.Vector3(),
      puffs: createPuffs(kit, "cream", 60), bits: createDots(kit, { main: "#e0151d" }, 160, 0.38), sparks: createDots(kit, "#ffb11a", 120, 0.38),
      at: -10, gone: N, back: true, swing: new Spring(0, 34, 2.6), twist: new Spring(0, 40, 3),
    };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap && s.back && time - s.at > BACK + 0.6) {
      s.at = time;
      s.gone = 0;
      s.back = false;
      whoosh(2200, 5000, 0.3, 0.08);
      act();
    }
    const t = time - s.at;
    s.cord.updateWorldMatrix(true, false);
    while (s.gone < N && t > 0.3 + s.gone * GAP) {
      const { at, out } = SPOTS[s.gone];
      const p = at.clone().addScaledVector(out, 0.45).add(new THREE.Vector3(0, -0.4, 0)).applyMatrix4(s.cord.matrixWorld);
      hit("pop", { size: 0.7 + Math.random() * 0.45, gain: 0.42 });
      if (s.gone % 3 === 0) hit("snap", { size: 1.2, gain: 0.32 });
      for (let k = 0; k < 4; k++) {
        const a = k * 1.7 + s.gone;
        const off = new THREE.Vector3(Math.cos(a), Math.sin(a), 0.3 * k);
        s.puffs.emit(p.clone().addScaledVector(off, 0.13), off.multiplyScalar(0.25).addScaledVector(out, 0.5), 0.14 + ((k * 3 + s.gone) % 4) * 0.03, 0.4 + k * 0.05);
      }
      if (!reduced) {
        for (let k = 0; k < 7; k++) {
          const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.1, Math.random() - 0.5).multiplyScalar(3.4).addScaledVector(out, 1.2);
          (k % 2 ? s.bits : s.sparks).emit(p, v, 0.35 + Math.random() * 0.4);
        }
        s.swing.v += -out.x * 0.5;
        s.twist.v += out.z * 0.5;
      }
      s.gone++;
    }
    if (!s.back && t > BACK) {
      s.back = true;
      hit("paper", { gain: 0.5 });
      hit("wood", { gain: 0.35, delay: 0.42 });
    }
    // the flame runs up the cord just ahead of the bangs
    s.spark.visible = t < LAST;
    s.spark.position.y = t < 0.3 ? -4 + t * 1.8 : SPOTS[Math.min(N - 1, s.gone)].at.y;
    s.spark.scale.setScalar(1 + Math.sin(time * 50) * 0.25);
    SPOTS.forEach(({ at, out }, i) => {
      const u = s.back ? ease(0, 0.28, t - BACK - (N - i) * 0.014) : i < s.gone ? 0 : 1;
      const k = u * (1 + 0.25 * Math.sin(u * Math.PI));
      s.dir.copy(out).multiplyScalar(-0.85).add(s.o.position.set(0, 1, 0)).normalize();
      s.o.quaternion.setFromUnitVectors(s.o.up, s.dir);
      s.o.position.copy(at);
      s.o.scale.setScalar(Math.max(0.001, k));
      s.o.updateMatrix();
      s.sets.forEach((m) => m.setMatrixAt(i, s.o.matrix));
    });
    s.sets.forEach((m) => void (m.instanceMatrix.needsUpdate = true));
    s.cord.rotation.set(s.twist.to(0, dt) * 0.05, Math.sin(time * 0.5) * 0.12 * idle + pointer.x * 0.2, s.swing.to(0, dt) * 0.1 + Math.sin(time * 1.1) * 0.03 * idle);
    const loose = [s.puffs.step(dt), s.bits.step(dt, 7), s.sparks.step(dt, 4)].some(Boolean);
    return loose || t < BACK + 0.8 || !s.swing.resting;
  },
});

export function Firecrackers(props: ToyProps) {
  return <Toy def={firecrackers} label="String of firecrackers. Tap to set them off." {...props} />;
}
