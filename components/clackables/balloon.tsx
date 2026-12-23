"use client";

import * as THREE from "three";
import { donut, rod, slab, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { clamp, ease, Spring } from "./engine/motion";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const KNOT = 1.55; // height of the knot at rest
const SWELL = 0.3; // seconds it swells before it goes
const GONE = 1.15;
const FILL = 1.1; // seconds to blow up the next one
const SCRAPS = 16;

/** A latex teardrop, its neck at zero. */
const skin = (): [number, number][] =>
  Array.from({ length: 27 }, (_, i) => {
    const a = (i / 26) * Math.PI;
    const low = Math.max(0, Math.cos(a));
    return [Math.sin(a) * 1.16 * (1 - low * 0.26), 1.42 - Math.cos(a) * (1.36 + low * 0.06)];
  });

export const balloon = defineToy({
  view: { at: [0, 2.22, 0], from: [0.5, 0.5, 5], w: 3.4, h: 4.85 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const all = kit.joint(kit.root);
    const float = kit.joint(all, [0, KNOT, 0]);
    const bag = kit.joint(float);
    kit.add(bag, turned(skin(), 0, 72), main);
    const knot = kit.joint(float);
    kit.add(knot, turned([[0, -0.17], [0.17, -0.17], [0.05, 0], [0.09, 0.05], [0, 0.07]], 0.02, 24), main);
    kit.add(knot, donut(0.065, 0.03), main, { at: [0, -0.01, 0], rot: [Math.PI / 2, 0, 0] });
    const line = kit.joint(float);
    const wave = Array.from({ length: 13 }, (_, i): Vec3 => [Math.sin(i * 0.95) * 0.09 * Math.min(1, i / 3), -0.05 - i * 0.118, Math.cos(i * 0.8) * 0.05]);
    kit.add(line, rod(wave, 0.02), kit.ink("#8a9099"), { line: false });
    const scrap = new THREE.Shape();
    scrap.moveTo(-0.2, -0.1).quadraticCurveTo(0, -0.24, 0.22, -0.08).quadraticCurveTo(0.1, 0.02, 0.14, 0.2).quadraticCurveTo(-0.02, 0.1, -0.16, 0.16).quadraticCurveTo(-0.1, 0.02, -0.2, -0.1);
    const scraps = kit.many(all, slab(scrap, 0.03, 0.01), main, SCRAPS);
    kit.ground(0);
    const bits = Array.from({ length: SCRAPS }, () => ({ p: new THREE.Vector3(0, -99, 0), v: new THREE.Vector3() }));
    return { all, float, bag, line, scraps, bits, at: -10, stage: "full" as "full" | "swelling" | "burst" | "filling", size: new Spring(1, 150, 7), sway: new Spring(0, 30, 2.4) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap && s.stage === "full") {
      s.stage = "swelling";
      s.at = time;
      hit("rubber", { size: 0.8, gain: 0.6 });
      whoosh(500, 1400, 0.28, 0.1);
    }
    const t = time - s.at;
    if (s.stage === "swelling" && t > SWELL) {
      s.stage = "burst";
      s.at = time;
      hit("pop", { size: 1.25 });
      hit("snap", { size: 1.3, gain: 0.8 });
      act();
      s.bits.forEach((b, i) => {
        // off the skin in every direction
        const up = 1 - ((i + 0.5) / SCRAPS) * 2;
        const a = i * 2.4;
        const flat = Math.sqrt(1 - up * up);
        b.v.set(Math.cos(a) * flat, up, Math.sin(a) * flat);
        b.p.copy(b.v).multiplyScalar(0.95).add(new THREE.Vector3(0, KNOT + 1.5, 0));
        b.v.multiplyScalar(5.5);
      });
    } else if (s.stage === "burst" && t > (reduced ? 0.4 : GONE)) {
      s.stage = "filling";
      s.at = time;
      s.size.x = 0.05;
      s.size.v = 0;
      whoosh(300, 900, FILL, 0.16);
    } else if (s.stage === "filling" && t > (reduced ? 0.05 : FILL)) {
      s.stage = "full";
      hit("rubber", { size: 1.1, gain: 0.5 });
      s.sway.v += reduced ? 0 : 0.8;
    }
    if (s.stage === "filling") {
      // in three puffs
      const k = clamp(t / FILL) * 3;
      s.size.x = 0.12 + 0.88 * Math.min(1, (Math.floor(k) + ease(0, 0.7, k % 1)) / 3);
    }
    const size = s.stage === "full" ? s.size.to(1, dt) : s.stage === "swelling" ? 1 + ease(0, SWELL, t) * (reduced ? 0.02 : 0.13) : s.size.x;
    const there = s.stage !== "burst";
    s.bag.visible = there;
    s.bag.scale.set(size, size * (1 + (1 - size) * 0.2), size);
    // without its lift the string drops; the new balloon carries it back up
    const drop = s.stage === "burst" && !reduced ? Math.min(KNOT - 0.12, t * t * 4.5) : s.stage === "filling" && !reduced ? (KNOT - 0.12) * (1 - ease(0.35, 1, t / FILL)) : 0;
    s.float.position.set(Math.sin(time * 0.7) * 0.05 * idle, KNOT - drop + Math.sin(time * 1.25) * 0.08 * idle, 0);
    s.line.scale.y = Math.max(0.08, 1 - drop / KNOT);
    s.float.rotation.z = s.sway.to(0, dt) * 0.3 + Math.sin(time * 0.9) * 0.05 * idle - pointer.x * 0.08;
    const o = new THREE.Object3D();
    const flying = s.stage === "burst" && !reduced;
    s.bits.forEach((b, i) => {
      if (flying) {
        b.v.multiplyScalar(Math.exp(-3.2 * dt));
        b.v.y -= 5 * dt;
        b.p.addScaledVector(b.v, dt);
      }
      if (!flying) b.p.y = -99;
      o.position.copy(b.p);
      o.rotation.set(i + t * 6, i * 2 + t * 4, i * 3);
      o.scale.setScalar(flying ? Math.max(0.001, 1.25 * (1 - ease(0.65, GONE, t))) : 0.001);
      o.updateMatrix();
      s.scraps.setMatrixAt(i, o.matrix);
    });
    s.scraps.instanceMatrix.needsUpdate = true;
    s.all.rotation.y = Math.sin(time * 0.5) * 0.1 * idle;
    return s.stage !== "full" || !s.size.resting || !s.sway.resting;
  },
});

export function Balloon(props: ToyProps) {
  return <Toy def={balloon} label="Balloon. Tap to pop it." {...props} />;
}
