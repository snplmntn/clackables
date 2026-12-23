"use client";

import * as THREE from "three";
import { ball, donut, pod, rod, turned } from "./engine/geo";
import { ease, Spring, track, type Vec3 } from "./engine/motion";
import { createPuffs } from "./engine/particles";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const HIP = 1.28; // height the legs hang from
const LAND = 0.98; // seconds until its feet are down again

/** A limb: a smooth tube through points whose thickness changes along the way, closed at both ends. */
function limb(pts: Vec3[], radii: number[], sides = 28) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const thick = new THREE.CatmullRomCurve3(radii.map((r, i) => new THREE.Vector3(i, r, 0)));
  const n = 44;
  const g = new THREE.TubeGeometry(curve, n, 1, sides);
  const p = g.attributes.position;
  const c = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    curve.getPointAt(t, c);
    const cap = Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - Math.min(t, 1 - t) / 0.07) ** 2));
    const r = thick.getPoint(t).y * cap;
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r);
    }
  }
  g.computeVertexNormals();
  return g;
}

export const reindeer = defineToy({
  view: { at: [0.12, 2.25, 0], from: [2.2, 1, 6], w: 4.5, h: 5.15 },
  drag: "turn",
  main: "brown",
  build(kit) {
    const main = kit.ink("main", 0);
    const cream = kit.ink("cream", 0.5);
    const black = kit.ink("black");
    const horn = kit.ink("#e9cfa4", 0.4);
    const deer = kit.joint(kit.root);
    const body = kit.joint(deer, [0, HIP, 0]);
    // one sweep from the rump to the chest, and the neck rising out of it
    kit.add(body, limb([[-1.12, 0.12, 0], [-0.75, 0.2, 0], [0, 0.16, 0], [0.62, 0.22, 0], [0.98, 0.34, 0]], [0.34, 0.52, 0.45, 0.52, 0.34]), main);
    const neck = kit.joint(body, [0.72, 0.4, 0]);
    kit.add(neck, limb([[-0.12, -0.2, 0], [0.18, 0.3, 0], [0.36, 0.78, 0], [0.42, 1.02, 0]], [0.44, 0.36, 0.25, 0.22]), main);
    kit.add(neck, pod(0.2, 0.36, 0.24), cream, { at: [0.3, 0.02, 0], rot: [0, 0, -0.5] });
    kit.add(neck, donut(0.29, 0.075), kit.ink("red"), { at: [0.25, 0.48, 0], rot: [Math.PI / 2, 0.36, 0], scale: [1.05, 1.05, 1] });
    kit.add(neck, ball(0.12, 24), kit.ink("yellow"), { at: [0.54, 0.28, 0] });
    const head = kit.joint(neck, [0.4, 1.06, 0]);
    kit.add(head, limb([[-0.24, 0.06, 0], [0.05, 0.06, 0], [0.38, -0.05, 0], [0.7, -0.14, 0]], [0.24, 0.3, 0.2, 0.17]), main);
    kit.add(head, ball(0.105, 24), black, { at: [0.72, -0.07, 0], scale: [0.9, 0.85, 1.2] });
    for (const s of [1, -1]) {
      kit.add(head, ball(0.045, 16), black, { at: [0.24, 0.1, s * 0.235] });
      kit.add(head, pod(0.11, 0.25, 0.06), main, { at: [-0.14, 0.24, s * 0.36], rot: [s * 1.15, 0, 0.35] });
      const main1: Vec3[] = [[-0.06, 0.26, s * 0.12], [-0.22, 0.6, s * 0.3], [-0.24, 0.95, s * 0.5], [-0.02, 1.32, s * 0.6]];
      kit.add(head, rod(main1, 0.06), horn);
      kit.add(head, ball(0.06, 14), horn, { at: main1[3] });
      for (const [a, b] of [[[-0.18, 0.52, s * 0.26], [0.16, 0.8, s * 0.3]], [[-0.24, 0.92, s * 0.48], [-0.5, 1.22, s * 0.56]]] as [Vec3, Vec3][]) {
        kit.add(head, rod([a, [(a[0] + b[0]) / 2 + (b[0] > 0 ? 0.06 : -0.06), (a[1] + b[1]) / 2 - 0.05, (a[2] + b[2]) / 2], b], 0.05), horn);
        kit.add(head, ball(0.05, 14), horn, { at: b });
      }
    }
    const tail = kit.joint(body, [-1.18, 0.34, 0]);
    kit.add(tail, pod(0.13, 0.26, 0.13), cream, { at: [-0.06, 0.1, 0], rot: [0, 0, 0.6] });
    const legs = [[0.74, 0.24, 1], [0.74, -0.24, 1], [-0.84, 0.25, -1], [-0.84, -0.25, -1]].map(([x, z, front]) => {
      const g = kit.joint(body, [x, 0.06, z]);
      kit.add(g, limb([[0, 0.12, 0], [front * 0.02, -0.25, 0], [front > 0 ? 0 : -0.05, -0.62, 0], [front > 0 ? 0.01 : 0, -1.14, 0]], [0.24, 0.23, 0.115, 0.1], 20), main);
      kit.add(g, turned([[0, -1.34], [0.13, -1.34], [0.105, -1.08], [0, -1.08]], 0.025), black);
      return { g, front };
    });
    kit.ground(0);
    return { deer, body, neck, head, tail, legs, at: -10, landed: true, squash: new Spring(0, 190, 9), nod: new Spring(0, 90, 7), snow: createPuffs(kit, "cream", 16) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const move = reduced ? 0 : 1;
    if (tap && s.landed) {
      s.at = time;
      s.landed = false;
      hit("bell", { size: 0.5, gain: 0.25 });
      hit("bell", { size: 0.44, gain: 0.25, delay: 0.14 });
      whoosh(400, 1400, 0.55, 0.13);
      act();
    }
    const t = time - s.at;
    const crouch = track(t, [[0, 0], [0.2, 1], [0.34, 0]]) * move;
    const air = Math.max(0, Math.min(1, (t - 0.28) / (LAND - 0.28)));
    const up = 4 * air * (1 - air) * move;
    if (!s.landed && t > LAND) {
      s.landed = true;
      hit("thud", { size: 0.85, gain: 0.5 });
      hit("wood", { size: 1.2, gain: 0.3, delay: 0.05 });
      [0.5, 0.44, 0.4].forEach((size, i) => hit("bell", { size, gain: 0.2, delay: i * 0.07 }));
      s.squash.v -= 3 * move;
      s.nod.v -= 3 * move;
      if (!reduced) for (let i = 0; i < 10; i++) s.snow.emit(new THREE.Vector3(i % 2 ? 0.8 : -0.8, 0.05, i % 4 < 2 ? 0.25 : -0.25), new THREE.Vector3((i - 4.5) * 0.3, 0.7, (i % 3) - 1), 0.12, 0.6);
    }
    const q = s.squash.to(0, dt);
    const low = Math.max(-0.16, Math.min(0, q * 0.12)) - crouch * 0.16;
    s.deer.position.y = up * 0.4;
    s.body.position.y = HIP + low + Math.sin(time * 1.5) * 0.008 * idle;
    // nose up on the way up, down on the way down
    s.body.rotation.z = (reduced ? 0 : Math.sin(air * Math.PI * 2) * 0.24) - crouch * 0.08;
    const stretch = ease(0, 0.3, air) * (1 - ease(0.72, 1, air)) * move;
    s.legs.forEach(({ g, front }, i) => {
      g.rotation.z = front * stretch * (1.05 + (i % 2) * 0.12);
      g.scale.y = 1 + low / 1.4;
    });
    const n = s.nod.to(0, dt);
    s.neck.rotation.z = n * 0.12 - stretch * 0.12 + Math.sin(time * 0.9) * 0.03 * idle;
    s.head.rotation.set(0, -pointer.x * 0.25 * idle + Math.sin(time * 0.6) * 0.1 * idle, n * 0.1 + pointer.y * 0.12 * idle);
    s.tail.rotation.z = Math.sin(time * 3) * 0.05 * idle - stretch * 0.5;
    s.deer.rotation.y = pointer.x * 0.12;
    const loose = s.snow.step(dt);
    return t < 1.8 || loose;
  },
});

export function Reindeer(props: ToyProps) {
  return <Toy def={reindeer} label="Reindeer. Tap to make it leap." {...props} />;
}
