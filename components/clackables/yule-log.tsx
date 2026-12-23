"use client";

import * as THREE from "three";
import { ball, pod, puck, rod, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { clamp, ease, seeded, Spring } from "./engine/motion";
import { createDots } from "./engine/particles";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const R = 0.72;
const L = 3;
const MID = 1.06; // height of the log's middle
const FLECKS = 260;
const DUST = 2.5; // seconds of shaking
const ALONG: Vec3 = [0, 0, Math.PI / 2];
const HOME = new THREE.Vector3(1.05, 3, 0);

/** A log of chocolate cream along Y, raked into bark. */
function bark(r: number, h: number, seed: number) {
  const g = new THREE.CylinderGeometry(1, 1, h, 84, 30);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const far = Math.hypot(p.getX(i), p.getZ(i));
    const y = p.getY(i);
    const end = Math.max(0, (Math.abs(y) / h - 0.46) / 0.04);
    const rake = 0.035 * Math.sin(a * 21 + Math.sin(y * 2.2 + seed) * 1.6) + 0.02 * Math.sin(a * 9 + y * 1.4);
    const k = far * (r + rake) * (1 - 0.07 * end * end);
    p.setXYZ(i, Math.cos(a) * k, y, Math.sin(a) * k);
  }
  g.computeVertexNormals();
  return g;
}
/** The swirl of cream on a cut end, facing +Y. */
const swirl = (r: number) => rod(Array.from({ length: 60 }, (_, i): Vec3 => {
  const a = (i / 59) * Math.PI * 5.4;
  const k = r * (0.1 + 0.86 * (i / 59));
  return [Math.cos(a) * k, 0, Math.sin(a) * k];
}), 0.045);

export const yuleLog = defineToy({
  view: { at: [0, 1.75, 0], from: [1.9, 1.7, 5], w: 4.55, h: 4.1 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const steel = kit.ink("steel");
    const cream = kit.ink("cream");
    const choc = kit.ink("#7b4424");
    const sponge = kit.ink("#c98a4b");
    const green = kit.ink("#1f8a55");
    const all = kit.joint(kit.root);
    // a long oval dish
    kit.add(all, turned([[0, 0], [1.45, 0], [1.5, 0.1], [1.9, 0.18], [2.12, 0.34], [2.06, 0.4], [1.85, 0.26], [0, 0.24]], 0.05, 80), main, { scale: [1, 1, 0.62] });
    const log = kit.joint(all, [0, 0, 0]);
    kit.add(log, bark(R, L, 1), choc, { at: [0, MID - 0.06, 0], rot: ALONG });
    const stub = kit.joint(log, [0.35, MID + 0.32, 0.32], [0.95, 0, -0.35]);
    kit.add(stub, bark(0.34, 0.95, 4), choc, { at: [0, 0.4, 0] });
    kit.add(stub, puck(0.29, 0.05, 0.02), sponge, { at: [0, 0.87, 0] });
    kit.add(stub, swirl(0.26), cream, { at: [0, 0.89, 0], scale: [1, 0.7, 1], line: false });
    for (const s of [1, -1]) {
      kit.add(log, puck(R - 0.08, 0.06, 0.02, 48), sponge, { at: [s * (L / 2), MID - 0.06, 0], rot: ALONG });
      kit.add(log, swirl(R - 0.12), cream, { at: [s * (L / 2 + 0.03), MID - 0.06, 0], rot: [0, 0, s * -Math.PI / 2], line: false });
    }
    // holly at the foot of it
    for (const [x, a] of [[-0.95, 0.5], [-0.95, 2.6], [-0.95, 1.6]]) kit.add(all, pod(0.34, 0.06, 0.15, 1), green, { at: [x + Math.cos(a) * 0.26, 0.4, 0.86 + Math.sin(a) * 0.1], rot: [0.3, a, 0.2] });
    for (const [x, y, z] of [[-1.02, 0.46, 0.96], [-0.82, 0.46, 0.98], [-0.92, 0.6, 0.92]]) kit.add(all, ball(0.12, 24), main, { at: [x, y, z] });

    // sugar: flecks lying on the upper side of the log, and on the dish
    const rand = seeded(8);
    const sugar = kit.many(log, ball(0.05, 8), kit.ink("#ffffff", 0), FLECKS, false);
    const flecks = Array.from({ length: FLECKS }, (_, i) => {
      const x = (rand() - 0.5) * (L - 0.12);
      if (i % 7 === 0) {
        const a = rand() * Math.PI * 2;
        return { at: new THREE.Vector3(Math.cos(a) * 1.72, 0.28, Math.sin(a) * 1.02), x: Math.cos(a) * 1.72, size: 0.5 + rand() * 0.5 };
      }
      const a = (rand() + rand() - 1) * 1.25; // thickest along the top
      return { at: new THREE.Vector3(x, MID - 0.06 + Math.cos(a) * (R + 0.025), Math.sin(a) * (R + 0.025)), x, size: 0.7 + rand() * 0.9 };
    });
    const shaker = kit.joint(kit.root);
    kit.add(shaker, turned([[0, -0.42], [0.37, -0.42], [0.36, -0.1], [0.42, 0.55], [0.38, 0.66], [0, 0.66]], 0.04, 48), main);
    kit.add(shaker, turned([[0, -0.62], [0.3, -0.58], [0.41, -0.46], [0.42, -0.28], [0, -0.3]], 0.05, 48), steel);
    for (let i = 0; i < 7; i++) kit.add(shaker, ball(0.035, 10), kit.ink("black"), { at: [i ? Math.cos(i * 1.047) * 0.19 : 0, -0.61 + (i ? 0.015 : 0), i ? Math.sin(i * 1.047) * 0.19 : 0], line: false });
    kit.add(shaker, turned([[0.3, 0.02], [0.4, 0.02], [0.42, 0.26], [0.3, 0.26]], 0.02, 48), cream, { line: false });
    kit.ground(0);
    return { all, log, sugar, flecks, shaker, m: new THREE.Matrix4(), powder: createDots(kit, "#c8d3e2", 200, 0.3), at: -10, beat: 99, shed: 0, tilt: new Spring(0, 90, 10), bob: new Spring(0, 220, 12) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap && time - s.at > DUST + 0.5) {
      s.at = time;
      s.beat = 0;
      act();
    }
    const t = time - s.at;
    const u = clamp((t - 0.3) / (DUST - 0.4));
    const on = t < DUST;
    // the shaker sweeps down the log and back, knocking as it goes
    const sweep = 1.05 - 2.1 * ease(0, 0.95, u);
    const tilt = s.tilt.to(on ? 1 : 0, dt);
    if (s.beat < 9 && t > 0.35 + s.beat * 0.22) {
      hit("plastic", { size: 1.05, gain: 0.35 });
      hit("paper", { size: 0.8, gain: 0.22, delay: 0.03 });
      s.bob.v -= reduced ? 0 : 3;
      s.beat++;
    }
    const bob = s.bob.to(0, dt);
    const back = ease(DUST - 0.1, DUST + 0.7, t);
    const x = on || t < DUST + 0.7 ? sweep * (1 - back) + HOME.x * back : HOME.x;
    s.shaker.position.set(reduced ? HOME.x : x, HOME.y + bob * 0.12 + Math.sin(time * 1.3) * 0.04 * idle, 0);
    s.shaker.rotation.z = 0.32 - tilt * 0.2 + bob * 0.1;
    s.flecks.forEach(({ at, x: along, size }, i) => {
      // last time's sugar has melted in; the new coat lands where the shaker has been
      const k = t < DUST + 0.6 ? Math.max(1 - ease(0, 0.28, t), ease(0, 0.12, u - (1.05 - along) / 2.9 - (i % 9) * 0.012)) : 1;
      s.sugar.setMatrixAt(i, s.m.makeScale(Math.max(1e-4, k * size), Math.max(1e-4, k * size * 0.6), Math.max(1e-4, k * size)).setPosition(at));
    });
    s.sugar.instanceMatrix.needsUpdate = true;
    if (!reduced && u > 0 && u < 0.97)
      for (s.shed += dt * 90; s.shed > 1; s.shed--) s.powder.emit(new THREE.Vector3(x + (Math.random() - 0.5) * 0.5, HOME.y - 0.62, (Math.random() - 0.5) * 0.6), new THREE.Vector3((Math.random() - 0.5) * 0.4, -1.2, (Math.random() - 0.5) * 0.5), 0.5);
    s.log.scale.y = 1 + bob * 0.01;
    s.all.rotation.y = Math.sin(time * 0.5) * 0.06 * idle + pointer.x * 0.14;
    return s.powder.step(dt, 2.5) || t < DUST + 0.9;
  },
});

export function YuleLog(props: ToyProps) {
  return <Toy def={yuleLog} label="Yule log. Tap to dust it with sugar." {...props} />;
}
