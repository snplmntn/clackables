"use client";

import { ball, donut, puck, rod, slab, turned } from "./engine/geo";
import { ease, Spring } from "./engine/motion";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";
import * as THREE from "three";

const SHOULDER = [0.8, 1.3, 0.22] as const;
const REST = -1.12; // the arm hangs out to the side; at 0 its hand is on the brim
const TIPPED = -0.42;
const LAND = 1.42; // seconds until the hat is back on

/** The loose end of the scarf: a strip with a fringe cut into it. */
function tail(w: number, h: number) {
  const s = new THREE.Shape().moveTo(-w / 2, 0).lineTo(w / 2, 0).lineTo(w / 2, -h);
  for (let i = 0; i < 4; i++) {
    const x = w / 2 - ((i + 0.5) * w) / 4;
    s.lineTo(x + 0.03, -h - 0.13).lineTo(x - 0.03, -h - 0.13).lineTo(w / 2 - ((i + 1) * w) / 4, -h);
  }
  return slab(s, 0.12, 0.03);
}

export const snowman = defineToy({
  view: { at: [0.05, 1.8, 0], from: [0.7, 0.9, 6], w: 4.2, h: 4.2 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const snow = kit.ink("#f4f8fc", 0);
    const coal = kit.ink("black");
    const wood = kit.ink("brown", 0);
    const man = kit.joint(kit.root);
    kit.add(man, ball(1.02, 56), snow, { at: [0, 0.86, 0], scale: [1, 0.88, 1] });
    for (const [y, z] of [[1.22, 0.93], [0.88, 1.02], [0.54, 0.95]]) kit.add(man, ball(0.085, 18), coal, { at: [0, y, z], scale: [1, 1, 0.6] });
    kit.add(man, rod([[-0.8, 1.25, 0.1], [-1.2, 1.5, 0.14], [-1.62, 1.62, 0.14]], 0.05), wood);
    kit.add(man, rod([[-1.3, 1.53, 0.14], [-1.5, 1.82, 0.14]], 0.035, false), wood);

    const head = kit.joint(man, [0, 1.62, 0]);
    kit.add(head, ball(0.66, 48), snow, { at: [0, 0.48, 0] });
    for (const s of [1, -1]) kit.add(head, ball(0.07, 18), coal, { at: [s * 0.22, 0.64, 0.615], scale: [1, 1, 0.6] });
    kit.add(head, turned([[0, 0], [0.105, 0], [0.02, 0.56], [0, 0.57]], 0.02, 20), kit.ink("orange"), { at: [0, 0.48, 0.62], rot: [Math.PI / 2 + 0.06, 0, 0] });
    // scarf
    kit.add(man, donut(0.5, 0.18), main, { at: [0, 1.64, 0], rot: [Math.PI / 2 - 0.08, 0, 0], scale: [1.08, 1.08, 0.9] });
    const ends = [0.36, 0.3].map((w, i) => {
      const g = kit.joint(man, [0.36 - i * 0.12, 1.56, 0.74 + i * 0.05], [-0.62, 0.25, i ? -0.2 : 0.18]);
      kit.add(g, tail(w, i ? 0.4 : 0.56), main);
      return g;
    });
    kit.add(man, ball(0.17, 24), main, { at: [0.32, 1.6, 0.62] });

    // the arm and the hat turn about the shoulder as one while it is tipped
    const arm = kit.joint(man, [...SHOULDER], [0, 0, REST]);
    kit.add(arm, rod([[0, -0.1, 0], [0.05, 0.5, 0.05], [-0.16, 1.16, 0.12]], 0.05), wood);
    kit.add(arm, rod([[0.0, 0.8, 0.09], [0.16, 1.1, 0.12]], 0.035, false), wood);
    const lift = kit.joint(man, [...SHOULDER]);
    const hat = kit.joint(lift, [-SHOULDER[0] + 0.03, 1.32, -SHOULDER[2]], [0.02, 0, -0.1]);
    kit.add(hat, puck(0.68, 0.09, 0.04), main);
    kit.add(hat, turned([[0, 0], [0.43, 0], [0.4, 0.4], [0.47, 0.76], [0, 0.76]], 0.05), main);
    kit.add(hat, turned([[0.3, 0.05], [0.445, 0.05], [0.43, 0.24], [0.3, 0.24]], 0.01, 48), coal, { line: false });
    kit.ground(0);
    return { man, head, arm, lift, hat, ends, at: -10, landed: true, bow: new Spring(0, 90, 10), squash: new Spring(0, 200, 10) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const move = reduced ? 0 : 1;
    if (tap && s.landed) {
      s.at = time;
      s.landed = false;
      hit("wood", { size: 1.3, gain: 0.3 });
      whoosh(350, 900, 0.35, 0.1);
      hit("pop", { size: 1.2, gain: 0.5, delay: 0.34 });
      act();
    }
    const t = time - s.at;
    const off = (ease(0.32, 0.62, t) - ease(1.05, LAND, t)) * (reduced ? 0.4 : 1);
    s.arm.rotation.z = REST * (1 - ease(0, 0.3, t) + ease(LAND + 0.04, LAND + 0.5, t)) + off * TIPPED + Math.sin(time * 1.2) * 0.03 * idle * (t > 2 ? 1 : 0);
    s.lift.rotation.z = off * TIPPED;
    if (!s.landed && t > LAND) {
      s.landed = true;
      hit("thud", { size: 0.7, gain: 0.45 });
      s.squash.v -= 1.8 * move;
    }
    const b = s.bow.to(t > 0.4 && t < 1.05 ? 1 : 0, dt) * move;
    s.head.rotation.set(b * 0.1, pointer.x * 0.25 * idle, 0);
    s.lift.rotation.x = b * 0.05;
    const q = s.squash.to(0, dt);
    s.man.scale.set(1 - q * 0.05, 1 + q * 0.08, 1 - q * 0.05);
    s.man.rotation.set(b * 0.06, Math.sin(time * 0.5) * 0.08 * idle + pointer.x * 0.12, Math.sin(time * 1.1) * 0.012 * idle);
    s.ends.forEach((g, i) => (g.rotation.x = -0.62 - b * 0.25 + Math.sin(time * 1.4 + i) * 0.03 * idle));
    return t < 2 || !s.squash.resting;
  },
});

export function Snowman(props: ToyProps) {
  return <Toy def={snowman} label="Snowman. Tap and it tips its hat." {...props} />;
}
