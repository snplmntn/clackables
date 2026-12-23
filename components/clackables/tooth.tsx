"use client";

import * as THREE from "three";
import { box, slab, starShape, turned } from "./engine/geo";
import { ease, lerp, Spring, track } from "./engine/motion";
import { createPuffs } from "./engine/particles";
import { blip, drone, hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const RUB = 2; // seconds under the polisher
const DONE = 3.1;
const MID = 1.72; // height of the crown's middle

type Ball = readonly [x: number, y: number, z: number, r: number];
// a molar: four cusps, a broad crown, and two roots that curl in at the tips
const MOLAR: Ball[] = [
  ...[1, -1].flatMap((x): Ball[] => [
    ...[1, -1].map((z): Ball => [x * 0.46, 0.5, z * 0.36, 0.42]),
    [x * 0.38, 0, 0, 0.6], [x * 0.42, -0.4, 0, 0.42], [x * 0.49, -0.75, 0, 0.32], [x * 0.51, -1.05, 0, 0.25], [x * 0.49, -1.33, 0, 0.18], [x * 0.44, -1.55, 0, 0.11],
  ]),
];
/** Distance to the balls melted into one solid; below zero is inside. */
const melted = (x: number, y: number, z: number, k = 0.085) => -k * Math.log(MOLAR.reduce((a, b) => a + Math.exp((b[3] - Math.hypot(x - b[0], y - b[1], z - b[2])) / k), 0));
/** A sphere shrunk onto that solid. */
function molar() {
  const g = new THREE.SphereGeometry(1, 104, 96);
  const { position: p, normal: n } = g.attributes;
  const e = 0.003;
  for (let i = 0; i < p.count; i++) {
    const [dx, dy, dz] = [p.getX(i), p.getY(i), p.getZ(i)];
    let t = 2.4;
    for (let k = 0; k < 60 && t > 0.05; k++) {
      const far = melted(dx * t, dy * t, dz * t);
      t -= far * 0.9;
      if (Math.abs(far) < 0.0015) break;
    }
    const [x, y, z] = [dx * t, dy * t, dz * t];
    const f = melted(x, y, z);
    const slope = [melted(x + e, y, z) - f, melted(x, y + e, z) - f, melted(x, y, z + e) - f];
    const l = Math.hypot(...slope);
    p.setXYZ(i, x, y, z);
    n.setXYZ(i, slope[0] / l, slope[1] / l, slope[2] / l);
  }
  return g;
}

export const tooth = defineToy({
  view: { at: [0.24, 1.36, 0], from: [0.55, 1.15, 5], w: 3.75, h: 3.7 },
  drag: "turn",
  main: "mint",
  build(kit) {
    const main = kit.ink("main");
    const steel = kit.ink("steel");
    const all = kit.joint(kit.root);
    const body = kit.joint(all);
    kit.add(body, molar(), kit.ink("cream"), { at: [0, MID, 0] });
    // the polisher: a slim handle with a soft cup set square to its head
    const tool = kit.joint(all);
    const yaw = kit.joint(tool);
    kit.add(yaw, turned([[0, -2.25], [0.15, -2.25], [0.19, -1.9], [0.17, -1.2], [0.13, -0.62], [0, -0.62]], 0.05), main);
    kit.add(yaw, turned([[0, -0.66], [0.1, -0.66], [0.085, -0.1], [0, -0.1]], 0.02), steel);
    for (let i = 0; i < 4; i++) kit.add(yaw, turned([[0.1, -0.02], [0.185, -0.02], [0.185, 0.02], [0.1, 0.02]], 0.01), kit.ink("black"), { at: [0, -1.25 - i * 0.12, 0], line: false });
    kit.add(yaw, turned([[0, -0.16], [0.15, -0.16], [0.17, 0.1], [0.1, 0.17], [0, 0.17]], 0.04), main, { rot: [Math.PI / 2, 0, 0], at: [0, 0, 0.12] });
    const cup = kit.joint(yaw, [0, 0, -0.08]);
    kit.add(cup, turned([[0, 0], [0.09, 0], [0.16, 0.2], [0.11, 0.2], [0, 0.14]], 0.02), kit.ink("black"), { rot: [-Math.PI / 2, 0, 0] });
    for (let i = 0; i < 3; i++) kit.add(cup, box(0.03, 0.03, 0.16, 0.01), steel, { at: [Math.cos(i * 2.1) * 0.13, Math.sin(i * 2.1) * 0.13, -0.1], line: false });
    const stars = ([[-0.5, 2.3, 0.86, 0.36], [0.42, 1.78, 0.78, 0.26], [-0.36, 1.42, 0.78, 0.2]] as const).map(([x, y, z, r]) => {
      const g = kit.joint(all, [x, y, z]);
      kit.add(g, slab(starShape(r, 0.3, 4), 0.05, 0.015), kit.ink("yellow", 0));
      return g;
    });
    kit.ground(0);
    return { all, body, tool, yaw, cup, stars, foam: createPuffs(kit, "cream", 40), motor: drone("engine"), at: -10, rung: 3, shed: 0, hop: new Spring(0, 190, 9) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap && time - s.at > DONE - 0.4) {
      Object.assign(s, { at: time, rung: 0 });
      hit("latch", { size: 0.7, gain: 0.4 });
      act();
    }
    const t = time - s.at;
    const on = t < DONE;
    const near = on ? track(t, [[0, 0], [0.4, 1], [RUB, 1], [RUB + 0.45, 0]]) : 0;
    const rub = on ? ease(0.3, 0.5, t) * (1 - ease(RUB - 0.1, RUB + 0.1, t)) : 0;
    s.motor.set(rub * 0.22);
    const a = t * 5.2;
    s.tool.position.set(lerp(1.24, Math.cos(a) * 0.36 * rub + 0.05, near), lerp(2.14, 1.84 + Math.sin(a) * 0.27 * rub, near), lerp(0.16, 0.86, near) + Math.sin(near * Math.PI) * 0.35);
    s.tool.rotation.set(near * -0.42, 0, lerp(0.08, 0.95, near));
    s.yaw.rotation.y = lerp(Math.PI / 2, 0, near);
    s.cup.rotation.z = rub * time * 26;
    if (rub > 0.6 && !reduced)
      for (s.shed += dt * 20; s.shed > 1; s.shed--) {
        const p = new THREE.Vector3((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, 0.05).add(s.tool.position).applyMatrix4(s.all.matrixWorld);
        s.foam.emit(p, new THREE.Vector3((Math.random() - 0.5) * 1.4, Math.random() * 0.6, 0.5), 0.06 + Math.random() * 0.08, 0.7);
      }
    s.foam.step(dt);
    // three glints, each with its own bright note
    s.stars.forEach((g, i) => {
      const k = t - RUB - 0.12 - i * 0.16;
      if (on && k > 0 && s.rung === i) {
        s.rung++;
        blip(1320 * [1, 1.26, 1.5][i], { dur: 0.35, gain: 0.07 });
        hit("glass", { size: 0.8 - i * 0.1, gain: 0.16 });
        if (i === 0) s.hop.v += reduced ? 0 : 2.6;
      }
      // one glint stays while it rests
      const size = on ? track(k, [[0, i || t > RUB ? 0 : 1 - ease(0, 0.2, t)], [0.16, 1.25], [0.3, 1], [0.5, i ? 1 : 1], [0.8, i ? 0 : 1]]) : i ? 0 : 1;
      g.visible = size > 0.02;
      g.scale.setScalar(Math.max(0.01, size * (1 + Math.sin(time * 2 + i) * 0.08 * idle)));
      g.rotation.z = (1 - Math.min(1, size)) * 1.2 + Math.sin(time * 0.8) * 0.12 * idle;
    });
    const hop = s.hop.to(0, dt);
    s.body.position.set(rub * Math.cos(a) * 0.012, Math.max(0, hop) * 0.5, 0);
    s.body.scale.set(1 - hop * 0.08, 1 + hop * 0.14, 1 - hop * 0.08);
    s.all.rotation.y = -0.12 + Math.sin(time * 0.5) * 0.07 * idle + pointer.x * 0.16;
    return on || !s.hop.resting;
  },
  stop: (s) => s.motor.stop(),
});

export function Tooth(props: ToyProps) {
  return <Toy def={tooth} label="Tooth. Tap to polish it." {...props} />;
}
