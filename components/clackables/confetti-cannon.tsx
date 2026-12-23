"use client";

import * as THREE from "three";
import { ball, box, donut, puck, ring, rod, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { Spring } from "./engine/motion";

import type { Kit } from "./engine/ink";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const AIM = -0.5; // how far the barrel leans from upright
const AXLE: Vec3 = [-0.25, 0.92, 0];
const MOUTH = 2.05; // from the axle to the lip of the barrel
const X: Vec3 = [Math.PI / 2, 0, 0];

/** Paper that is thrown, slows in the air, and flutters down. */
function paper(kit: Kit, count: number) {
  const sets = (["main", "yellow", "cream", "blue"] as const).map((p) => kit.many(kit.root, box(0.22, 0.02, 0.14, 0.008), kit.ink(p, 0), count, false));
  const bits = Array.from({ length: count * sets.length }, (_, i) => ({ set: sets[i % sets.length], slot: Math.floor(i / sets.length), p: new THREE.Vector3(0, -99, 0), v: new THREE.Vector3(), spin: i * 1.7, life: 0 }));
  const o = new THREE.Object3D();
  return {
    fire(at: THREE.Vector3, dir: THREE.Vector3) {
      for (const b of bits) {
        const r = () => Math.random() - 0.5;
        b.p.copy(at);
        b.v.copy(dir).multiplyScalar(1.5 + Math.random() * 4).add(o.position.set(r() * 5 - 1.2, r() * 3 + 0.6, r() * 4));
        b.life = 1.7 + Math.random() * 1.2;
      }
    },
    step(dt: number) {
      let alive = false;
      for (const b of bits) {
        b.life -= dt;
        if (b.life > 0) {
          alive = true;
          b.v.multiplyScalar(Math.exp(-2.5 * dt));
          b.v.y -= 3.6 * dt;
          b.p.addScaledVector(b.v, dt);
          b.p.x += Math.sin(b.spin + b.life * 5) * dt * 0.6;
          if (b.p.y < 0.03) b.p.y = 0.03;
        }
        o.position.copy(b.p);
        const flat = b.p.y <= 0.031;
        o.rotation.set(flat ? 0 : b.spin + b.life * 8, b.spin, flat ? 0 : b.life * 6);
        o.scale.setScalar(Math.max(0.0001, Math.min(1, b.life * 4)));
        o.updateMatrix();
        b.set.setMatrixAt(b.slot, o.matrix);
      }
      for (const s of sets) s.instanceMatrix.needsUpdate = true;
      return alive;
    },
  };
}

export const confettiCannon = defineToy({
  view: { at: [0.12, 1.62, 0], from: [0.9, 0.95, 5], w: 3.9, h: 3.95 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const cream = kit.ink("cream");
    const all = kit.joint(kit.root);
    const barrel = kit.joint(all, AXLE, [0, 0, AIM]);
    // round breech, tapering tube, and a flared lip with a real bore
    const tube = [[0, -0.78], [0.3, -0.74], [0.56, -0.5], [0.62, -0.1], [0.54, 0.9], [0.5, 1.72], [0.64, 1.8], [0.64, 2.02], [0.44, 2.05], [0.4, 1.3], [0, 1.28]] as const;
    kit.add(barrel, turned(tube, 0.07, 56), main);
    kit.add(barrel, ball(0.17), steel, { at: [0, -0.88, 0] });
    for (const [y, r] of [[0.02, 0.625], [0.92, 0.55]]) kit.add(barrel, ring(r - 0.05, r + 0.045, 0.16, 0.03, 56), cream, { at: [0, y, 0] });
    kit.add(barrel, rod([[0.3, -0.66, 0], [0.46, -0.76, 0], [0.5, -0.92, 0]], 0.025), cream);
    // the carriage: two cheeks and a trail that rests on the ground
    for (const s of [1, -1]) {
      kit.add(all, rod([[-0.05, 0.92, s * 0.7], [-0.7, 0.62, s * 0.66], [-1.5, 0.12, s * 0.5]], 0.12), black);
      const wheel: Vec3 = [AXLE[0], 0.78, s * 0.95];
      kit.add(all, donut(0.68, 0.1), black, { at: wheel });
      kit.add(all, donut(0.58, 0.035), steel, { at: wheel, line: false });
      kit.add(all, puck(0.17, 0.26, 0.05), steel, { at: wheel, rot: X });
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI + 0.35;
        const [c, d] = [Math.cos(a) * 0.62, Math.sin(a) * 0.62];
        kit.add(all, rod([[wheel[0] - c, wheel[1] - d, wheel[2]], [wheel[0] + c, wheel[1] + d, wheel[2]]], 0.045, false), cream);
      }
    }
    kit.add(all, rod([[-1.5, 0.12, -0.5], [-1.5, 0.12, 0.5]], 0.12, false), black);
    kit.add(all, rod([[AXLE[0], 0.85, -0.95], [AXLE[0], 0.85, 0.95]], 0.1, false), steel);
    kit.ground(0);
    return { all, barrel, paper: paper(kit, 24), kick: new Spring(0, 130, 11), roll: new Spring(0, 60, 9), tilt: new Spring(0, 200, 10), fuse: -1 };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap && s.fuse < 0) {
      s.fuse = reduced ? 0 : 0.16;
      hit("tick", { size: 1.3, gain: 0.5 });
      if (!reduced) s.tilt.v = 1.4; // dips before it goes off
    }
    if (s.fuse >= 0 && (s.fuse -= dt) < 0) {
      const dir = new THREE.Vector3(-Math.sin(AIM), Math.cos(AIM), 0);
      const at = new THREE.Vector3(...AXLE).addScaledVector(dir, MOUTH - 0.1);
      s.paper.fire(at, dir);

      hit("pop", { size: 1.9 });
      hit("thud", { size: 1.2, gain: 0.8 });
      whoosh(2600, 500, 0.7, 0.14);
      s.kick.v = reduced ? 0 : -9;
      s.roll.v = reduced ? 0 : -2.6;
      s.tilt.v = reduced ? 0 : 2.2;
      act();
    }
    const kick = s.kick.to(0, dt);
    s.barrel.position.set(AXLE[0] - Math.sin(AIM) * kick * 0.4, AXLE[1] + Math.cos(AIM) * kick * 0.4, 0);
    s.barrel.rotation.z = AIM + s.tilt.to(0, dt) * 0.8 + Math.sin(time * 1.1) * 0.025 * idle;
    s.all.position.x = s.roll.to(0, dt) * 0.8;
    s.all.rotation.y = Math.sin(time * 0.5) * 0.06 * idle + pointer.x * 0.16;
    const flying = s.paper.step(dt);
    return flying || s.fuse >= 0 || !s.kick.resting;
  },
});

export function ConfettiCannon(props: ToyProps) {
  return <Toy def={confettiCannon} label="Confetti cannon. Tap to fire." {...props} />;
}
