"use client";

import * as THREE from "three";
import { ball, pill, rod, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { lerp, seeded, Spring } from "./engine/motion";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const LIP = 1.9; // the top of the cone
const SIT = [2.6, 3.5, 4.28]; // where each scoop rests
const SIZE = [0.98, 0.86, 0.72];
const cone = (y: number) => lerp(0.1, 0.94, y / LIP);
const SKY = 3.6; // how far above its seat a scoop starts

/** A scoop: a ball with the ragged skirt the spoon leaves round its foot. */
function scoop(r: number, seed: number) {
  const g = new THREE.SphereGeometry(r, 72, 44);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).divideScalar(r);
    const a = Math.atan2(v.x, v.z);
    const frill = Math.sin(a * 7 + seed) * 0.5 + Math.sin(a * 11 + seed * 3) * 0.35;
    const skirt = Math.exp(-((v.y + 0.42 + frill * 0.07) ** 2) / 0.013) * (0.15 + frill * 0.05);
    const pit = Math.sin(v.x * 9 + seed) * Math.sin(v.y * 8) * Math.sin(v.z * 9 + seed) * 0.018;
    const flat = v.y < -0.55 ? 0.55 / -v.y : 1;
    p.setXYZ(i, v.x * r * (1 + skirt + pit), v.y * r * flat * (1 + pit), v.z * r * (1 + skirt + pit));
  }
  g.computeVertexNormals();
  return g;
}

export const iceCream = defineToy({
  view: { at: [0, 2.72, 0], from: [0.7, 0.75, 5], w: 3.6, h: 6.4 },
  drag: "turn",
  build(kit) {
    const all = kit.joint(kit.root);
    const wafer = kit.ink("#e6a04e");
    const dark = kit.ink("#b96f2a", 0);
    kit.add(all, turned([[0, 0], [0.1, 0], [cone(LIP), LIP], [1.0, LIP + 0.02], [1.0, LIP + 0.2], [0.86, LIP + 0.2], [0.6, LIP - 0.2], [0, LIP - 0.3]], 0.04, 56), wafer);
    // the pressed lattice, wound both ways round the cone
    for (const way of [1, -1])
      for (let i = 0; i < 9; i++) {
        const pts = Array.from({ length: 15 }, (_, k): Vec3 => {
          const y = 0.12 + (k / 14) * (LIP - 0.2);
          const a = (i / 9) * Math.PI * 2 + way * (k / 14) * 1.5;
          return [Math.sin(a) * (cone(y) + 0.004), y, Math.cos(a) * (cone(y) + 0.004)];
        });
        kit.add(all, rod(pts, 0.022), dark, { line: false });
      }
    const rnd = seeded(8);
    const scoops = SIT.map((y, i) => {
      const g = kit.joint(all, [0, y, 0]);
      kit.add(g, scoop(SIZE[i], i * 2 + 1), kit.ink((["main", "cream", "mint"] as const)[i]));
      return { g, y, x: 0, v: 0, in: true, thump: false, squash: new Spring(0, 230, 10) };
    });
    // chips in the top one, sprinkles on the middle one
    const on = (i: number, high: number): [Vec3, Vec3] => {
      const a = i * 2.4 + 0.5;
      const y = high - rnd() * 0.75;
      const r = Math.sqrt(1 - y * y);
      return [[Math.sin(a) * r, y, Math.cos(a) * r], [rnd() * 3, a, rnd() * 3]];
    };
    for (let i = 0; i < 16; i++) {
      const [at, rot] = on(i, 0.72);
      kit.add(scoops[2].g, ball(0.055, 10), kit.ink("#4a2a18"), { at: at.map((v) => v * SIZE[2]) as unknown as Vec3, rot, scale: [1.3, 0.8, 1] });
    }
    for (let i = 0; i < 24; i++) {
      const [at, rot] = on(i, 0.5);
      kit.add(scoops[1].g, pill(0.026, 0.14), kit.ink((["main", "yellow", "blue"] as const)[i % 3]), { at: at.map((v) => v * SIZE[1] * 1.01) as unknown as Vec3, rot, line: false });
    }
    const cherry = kit.joint(scoops[2].g, [0, SIZE[2] + 0.13, 0]);
    kit.add(cherry, ball(0.23), kit.ink("#c4122c"), { scale: [1, 0.92, 1] });
    kit.add(cherry, rod([[0, 0.17, 0], [0.04, 0.36, 0], [0.2, 0.56, 0]], 0.026), kit.ink("#3f7a34"));
    kit.ground(-0.12);
    return { all, scoops, at: -10, running: false, nod: new Spring(0, 90, 7) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap) {
      // everything is whisked away, then piled up again from the bottom
      s.running = true;
      s.at = time;
      whoosh(500, 1900, 0.35, 0.16);
      for (const c of s.scoops) Object.assign(c, { in: false, thump: false });
      act();
    }
    const t = time - s.at;
    let busy = false;
    s.scoops.forEach((c, i) => {
      if (!c.in) {
        const drop = 0.34 + i * 0.36;
        if (t < drop) {
          c.x = reduced ? 0 : Math.min(SKY, c.x + dt * (9 + (2 - i) * 2));
          c.g.scale.setScalar(Math.max(0.001, 1 - t / 0.24 + i * 0.02));
          c.g.visible = t < 0.24 && !reduced;
          c.v = 0;
        } else {
          if (!c.g.visible) c.x = reduced ? 0 : 2.1;
          c.g.visible = true;
          c.v -= 26 * dt;
          c.x += c.v * dt;
          c.g.scale.setScalar(Math.min(1, 0.6 + (t - drop) * 3));
          if (c.x <= 0) {
            Object.assign(c, { x: 0, v: 0, in: true });
            c.g.scale.setScalar(1);
            hit("rubber", { size: 1.05 - i * 0.14, gain: 0.7 });
            hit("pop", { size: 1.3 - i * 0.18, gain: 0.3 });
            if (i === 2) hit("tick", { size: 1.3, gain: 0.4, delay: 0.08 });
            // it lands on the others and they all give
            for (let k = 0; k <= i; k++) s.scoops[k].squash.v -= reduced ? 0 : 5 - (i - k) * 1.4;
            s.nod.v += reduced ? 0 : (i % 2 ? -1 : 1) * 0.7;
          }
        }
        busy = true;
      }
      const q = c.squash.to(0, dt);
      if (c.in) c.g.scale.set(1 - q * 0.13, 1 + q * 0.2, 1 - q * 0.13);
      busy ||= !c.squash.resting;
    });
    // a scoop rides down as the ones under it squash
    let give = 0;
    s.scoops.forEach((c, i) => {
      c.g.position.set(Math.sin(i * 1.9) * 0.05, c.y + c.x + give, 0);
      give += c.in ? c.squash.x * 0.16 : 0;
    });
    s.running = busy;
    s.all.position.y = Math.sin(time * 1.3) * 0.04 * idle;
    s.all.rotation.set(0, Math.sin(time * 0.5) * 0.14 * idle + pointer.x * 0.25, s.nod.to(0, dt) * 0.06 + Math.sin(time * 0.9) * 0.02 * idle);
    return busy || !s.nod.resting;
  },
});

export function IceCream(props: ToyProps) {
  return <Toy def={iceCream} label="Ice cream. Tap to stack the scoops again." {...props} />;
}
