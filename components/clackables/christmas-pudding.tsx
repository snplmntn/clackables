"use client";

import * as THREE from "three";
import { ball, pod, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { ease, follow, seeded, Spring } from "./engine/motion";
import { createDots } from "./engine/particles";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const R = 1.3;
const Y = 1.42; // middle of the pudding
const BURN = 4.2;
const FLAMES = 26;

/** The icing: a cap over the top whose edge runs down in drips. */
function icing() {
  const g = new THREE.SphereGeometry(1, 96, 40);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const a = Math.atan2(z, x);
    const edge = 0.98 + 0.2 * Math.sin(a * 5 + 0.4) + 0.12 * Math.sin(a * 3 + 2) + 0.07 * Math.sin(a * 8);
    const u = (1 - y) / 2; // 0 at the top, 1 underneath
    const down = Math.min(1, u * 1.5) * edge;
    // thick until it reaches its edge, then it rolls under
    const r = R + (u < 0.62 ? 0.1 : 0.1 - 0.16 * ((u - 0.62) / 0.38));
    p.setXYZ(i, Math.cos(a) * Math.sin(down) * r, Math.cos(down) * r * 0.94, Math.sin(a) * Math.sin(down) * r);
  }
  g.computeVertexNormals();
  return g;
}
/** A holly leaf: a flat oval with prickles, lying along +X from its stem. */
function leaf() {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  for (const side of [1, -1]) {
    const xs = side > 0 ? [0.2, 0.42, 0.64, 0.92] : [0.64, 0.42, 0.2, 0];
    xs.forEach((x, i) => {
      const w = side * 0.32 * Math.sin((x / 0.92) * Math.PI * 0.92);
      const before = side > 0 ? x - 0.1 : x + 0.11;
      s.quadraticCurveTo(before, side * 0.1, x, i === (side > 0 ? 3 : -1) ? 0 : w);
    });
  }
  return new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2 }).rotateX(-Math.PI / 2);
}

export const christmasPudding = defineToy({
  view: { at: [0, 1.62, 0], from: [0.7, 1.4, 5], w: 4.3, h: 4.1 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const all = kit.joint(kit.root);
    kit.add(all, turned([[0, 0], [1, 0], [1.05, 0.12], [1.5, 0.2], [1.98, 0.38], [1.92, 0.44], [1.45, 0.29], [0, 0.26]], 0.05, 72), main);
    kit.add(all, turned([[1.33, 0.27], [1.42, 0.29], [1.42, 0.31], [1.33, 0.29]], 0, 72), kit.ink("cream"), { line: false });
    const cake = kit.joint(all, [0, 0.28, 0]);
    kit.add(cake, pod(R, R * 0.93, R, 0.96), kit.ink("#7a4526"), { at: [0, Y - 0.28, 0] });
    // fruit, set into the sides
    const rand = seeded(11);
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4;
      const y = -0.72 + rand() * 1.05;
      const r = Math.sqrt(1 - y * y) * R;
      kit.add(cake, ball(0.055 + rand() * 0.045, 14), kit.ink(i % 4 ? "#3a1d10" : "orange"), { at: [Math.cos(a) * r, Y - 0.28 + y * R * 0.93, Math.sin(a) * r], line: false });
    }
    kit.add(cake, icing(), kit.ink("#fffaf0"), { at: [0, Y - 0.28, 0] });
    const sprig = kit.joint(cake, [0, Y - 0.28 + R * 0.94 + 0.05, 0]);
    for (const [i, a] of [0.35, 2.5, 4.4].entries()) kit.add(sprig, leaf(), kit.ink("#1f8a55"), { rot: [0, a, -0.1], at: [Math.cos(a) * 0.1, 0.02 + i * 0.015, -Math.sin(a) * 0.1] });
    for (const at of [[0.15, 0.17, 0.1], [-0.15, 0.17, 0.08], [0, 0.18, -0.15], [0, 0.32, 0.02]] as Vec3[]) kit.add(sprig, ball(0.15, 24), kit.ink("#c2182b"), { at });

    // brandy flames: a ring round the foot and another over the icing
    const tongue = turned([[0, 0], [0.12, 0.02], [0.2, 0.16], [0.17, 0.36], [0.09, 0.62], [0.04, 0.82], [0, 0.95]], 0.12, 18);
    const bend = tongue.attributes.position;
    for (let i = 0; i < bend.count; i++) bend.setX(i, bend.getX(i) + 0.075 * Math.sin(bend.getY(i) * 5.2) * bend.getY(i) * 1.4);
    const flames = [["#3a7bff", 1], ["#c9ecff", 0.58]].map(([c, k]) => ({ k: k as number, mesh: kit.many(all, tongue.clone(), kit.glow(c as string), FLAMES, k === 1) }));
    const spots = Array.from({ length: FLAMES }, (_, i) => {
      const low = i < 16;
      const a = (i / (low ? 16 : 10)) * Math.PI * 2 + (low ? 0 : 0.3);
      const r = low ? 1.36 : 0.86;
      return { at: new THREE.Vector3(Math.cos(a) * r, low ? 0.34 : Y + 0.9, Math.sin(a) * r), a, big: low ? 1 : 0.85, seed: rand() * 20 };
    });
    kit.ground(0);
    return { all, cake, sprig, flames, spots, o: new THREE.Object3D(), embers: createDots(kit, "#5b97ff", 70, 0.36), at: -10, heat: 0, shed: 0, wobble: new Spring(0, 150, 6) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap && time - s.at > BURN) {
      s.at = time;
      hit("snap", { gain: 0.3, size: 0.9 });
      whoosh(300, 1500, 0.7, 0.2);
      whoosh(420, 260, BURN, 0.05);
      s.wobble.v += reduced ? 0 : 2.6;
      act();
    }
    const t = time - s.at;
    const burning = t < BURN - 0.7;
    s.heat = follow(s.heat, burning ? 1 : 0, burning ? 7 : 3.4, dt);
    s.spots.forEach(({ at, a, big, seed }, i) => {
      // the fire runs round from where it was lit
      const lit = s.heat * ease(0, 0.25, t - (i % 16) * 0.035);
      const lick = reduced ? 1 : 0.78 + 0.26 * Math.sin(time * 11 + seed) + 0.16 * Math.sin(time * 23 + seed * 2);
      s.flames.forEach(({ mesh, k }) => {
        const size = Math.max(0.0001, lit * big);
        s.o.position.copy(at);
        if (k < 1) s.o.position.add({ x: Math.cos(a) * 0.17, y: 0.02, z: Math.sin(a) * 0.17 });
        s.o.rotation.set(Math.sin(time * 7 + seed) * 0.12 * idle, 0, Math.sin(time * 9 + seed) * 0.16 * idle);
        s.o.scale.set(size * k * 1.25, size * lick * k * 1.05, size * k * 1.25);
        s.o.updateMatrix();
        mesh.setMatrixAt(i, s.o.matrix);
      });
    });
    s.flames.forEach(({ mesh }) => void (mesh.instanceMatrix.needsUpdate = true));
    if (!reduced && burning && t > 0.4)
      for (s.shed += dt * 16; s.shed > 1; s.shed--) {
        const q = s.spots[Math.floor(Math.random() * FLAMES)];
        s.embers.emit(q.at.clone().setY(q.at.y + 0.7), new THREE.Vector3((Math.random() - 0.5) * 0.5, 1 + Math.random(), (Math.random() - 0.5) * 0.5), 0.45 + Math.random() * 0.4);
      }
    const w = s.wobble.to(0, dt);
    s.cake.rotation.z = w * 0.03;
    s.cake.scale.set(1 - w * 0.015, 1 + w * 0.025, 1 - w * 0.015);
    s.sprig.rotation.z = w * 0.06 + Math.sin(time * 1.3) * 0.02 * idle;
    s.all.rotation.y = Math.sin(time * 0.5) * 0.12 * idle + pointer.x * 0.2;
    return s.embers.step(dt) || t < BURN || s.heat > 0.01;
  },
});

export function ChristmasPudding(props: ToyProps) {
  return <Toy def={christmasPudding} label="Christmas pudding. Tap to light it." {...props} />;
}
