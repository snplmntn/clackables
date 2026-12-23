"use client";

import * as THREE from "three";
import { ball, box, donut, pill, puck, rod, slab, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { Spring } from "./engine/motion";
import { blip, hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const W = 3.3;
const SHELF = 1.12;
const HEAD = 2.42;
const FRONT = 0.72;
const DOOR = W / 2 - 0.05;
const AJAR = 1.8; // how far a shutter swings out

function heart(r: number) {
  const s = new THREE.Shape();
  s.moveTo(0, -r).bezierCurveTo(-r * 1.5, -r * 0.05, -r * 0.8, r * 1.05, 0, r * 0.45).bezierCurveTo(r * 0.8, r * 1.05, r * 1.5, -r * 0.05, 0, -r);
  return s;
}

export const marketStall = defineToy({
  view: { at: [-0.14, 1.62, 0], from: [1.2, 1.1, 5], w: 6.36, h: 3.9 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const black = kit.ink("black");
    const wood = kit.ink("brown");
    const gold = kit.ink("yellow");
    const all = kit.joint(kit.root);
    kit.add(all, box(W + 0.4, 0.14, 2, 0.05), black, { at: [0, 0.07, 0] });
    // planked counter, back and sides
    for (let i = 0; i < 4; i++) kit.add(all, box(W, 0.235, 0.1, 0.03), main, { at: [0, 0.28 + i * 0.235, FRONT] });
    kit.add(all, box(W + 0.24, 0.1, 0.62, 0.04), wood, { at: [0, SHELF, FRONT - 0.08] });
    kit.add(all, box(W, 2.4, 0.1, 0.03), cream, { at: [0, 1.35, -FRONT] });
    for (const s of [1, -1]) {
      kit.add(all, box(0.1, 2.4, 1.4, 0.03), main, { at: [s * (W / 2 - 0.05), 1.35, 0] });
      for (const z of [1, -1]) kit.add(all, box(0.16, 2.5, 0.16, 0.04), wood, { at: [s * (W / 2), 1.36, z * FRONT] });
    }
    kit.add(all, box(W + 0.16, 0.16, 0.16, 0.04), wood, { at: [0, HEAD + 0.06, FRONT] });
    // the awning: nine stripes, each ending in a scallop
    const roof = kit.joint(all, [0, 3.06, -0.86], [0.27, 0, 0]);
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 0.445;
      const paint = i % 2 ? cream : main;
      kit.add(roof, box(0.45, 0.09, 2.3, 0.035), paint, { at: [x, 0, 1.15] });
      kit.add(roof, puck(0.222, 0.08, 0.025, 28), paint, { at: [x, -0.07, 2.28], rot: [Math.PI / 2 - 0.27, 0, 0], scale: [1, 1, 1.25] });
    }
    kit.add(roof, box(4.05, 0.13, 0.2, 0.05), kit.ink("#f3f7fc", 0), { at: [0, 0.06, 0.06] });

    // the wares: baubles in a crate, candy canes in a jar, mugs, and gingerbread on a line
    const goods = kit.joint(all, [0, SHELF + 0.05, FRONT - 0.1]);
    const crate: Vec3 = [-1.02, 0.12, 0];
    kit.add(goods, box(0.84, 0.24, 0.46, 0.03), wood, { at: crate });
    for (let i = 0; i < 8; i++) kit.add(goods, ball(0.13, 22), [main, gold, kit.ink("mint"), cream][i % 4], { at: [crate[0] - 0.3 + (i % 4) * 0.2, 0.31 + (i > 3 ? 0.08 : 0), i > 3 ? -0.08 : 0.1] });
    kit.add(goods, turned([[0, 0], [0.22, 0], [0.24, 0.05], [0.24, 0.34], [0.2, 0.4], [0.2, 0.42], [0, 0.42]], 0.03, 32), kit.ink("steel"), { at: [0.02, 0, 0] });
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + 0.4;
      const [x, z] = [0.02 + Math.cos(a) * 0.1, Math.sin(a) * 0.09];
      const lean = Math.cos(a) * 0.12;
      kit.add(goods, rod([[x, 0.35, z], [x + lean * 0.5, 0.6, z], [x + lean, 0.76, z], [x + lean + 0.07, 0.84, z], [x + lean + 0.16, 0.78, z]], 0.035), i % 2 ? cream : main);
    }
    for (const [x, y] of [[0.78, 0], [1.14, 0], [0.96, 0.25]]) {
      kit.add(goods, turned([[0, 0], [0.13, 0], [0.14, 0.03], [0.14, 0.23], [0.115, 0.24], [0.11, 0.18], [0, 0.18]], 0.015, 28), y ? gold : main, { at: [x, y, 0] });
      kit.add(goods, donut(0.07, 0.022), y ? gold : main, { at: [x + 0.17, y + 0.12, 0] });
    }
    const hung = [-1.05, -0.35, 0.35, 1.05].map((x, i) => {
      const g = kit.joint(all, [x, HEAD - 0.02, 0.3]);
      kit.add(g, pill(0.014, 0.22), black, { at: [0, -0.1, 0] });
      kit.add(g, slab(heart(0.2), 0.09, 0.03), wood, { at: [0, -0.36, 0] });
      kit.add(g, slab(heart(0.12), 0.03, 0.01), i % 2 ? cream : main, { at: [0, -0.355, 0.05], line: false });
      return g;
    });
    // bulbs under the awning, with a dull and a lit version of each
    const lamps = Array.from({ length: 9 }, (_, i) => {
      const at: Vec3 = [(i - 4) * 0.445 + 0.0, 2.24 - Math.cos(((i % 2) - 0.5) * Math.PI) * 0.03, 1.38];
      const [off, on] = [kit.joint(all, at), kit.joint(all, at)];
      kit.add(off, ball(0.075, 16), kit.ink("steel"));
      kit.add(on, ball(0.085, 16), kit.glow(i % 2 ? "#ffd24a" : "#fff0b0"));
      return { off, on };
    });
    // a shutter each side, planked and braced
    const doors = [1, -1].map((s) => {
      const g = kit.joint(all, [s * DOOR, 0, FRONT + 0.1]);
      for (let i = 0; i < 4; i++) kit.add(g, box(0.39, HEAD - SHELF - 0.12, 0.08, 0.025), main, { at: [-s * (0.215 + i * 0.395), (HEAD + SHELF) / 2 + 0.02, 0] });
      for (const y of [SHELF + 0.26, HEAD - 0.24]) for (const z of [1, -1]) kit.add(g, box(1.45, 0.12, 0.04, 0.015), cream, { at: [-s * 0.8, y, z * 0.055] });
      kit.add(g, ball(0.055, 16), black, { at: [-s * 1.45, (HEAD + SHELF) / 2, 0.09] });
      return { g, s };
    });
    kit.ground(0);
    return { all, hung, lamps, doors, open: true, at: -10, shut: false, swing: new Spring(1, 62, 9), jolt: new Spring(0, 230, 12), ring: 9 };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap) {
      s.open = !s.open;
      s.at = time;
      s.ring = 0;
      if (s.open) hit("latch", { size: 1.1, gain: 0.5 });
      whoosh(s.open ? 350 : 700, s.open ? 800 : 350, 0.4, 0.08);
      act(s.open);
    }
    const t = time - s.at;
    let k = s.swing.to(s.open ? 1 : 0, dt);
    if (k < 0) k = s.swing.x = s.swing.v = 0;
    if (!s.open && !s.shut && k < 0.02) {
      s.shut = true;
      hit("wood", { size: 1.25, gain: 0.7 });
      hit("clunk", { size: 1.3, gain: 0.3 });
      s.jolt.v += reduced ? 0 : 1.8;
    }
    if (s.open && s.shut && k > 0.9) {
      s.shut = false;
      hit("wood", { size: 1.05, gain: 0.55 });
      s.jolt.v -= reduced ? 0 : 1.4;
    }
    if (s.open && s.ring < 3 && t > 0.6 + s.ring * 0.13) blip([784, 988, 1175][s.ring++], { dur: 0.4, gain: 0.05 });
    for (const { g, s: side } of s.doors) g.rotation.y = side * k * AJAR;
    const j = s.jolt.to(0, dt);
    s.hung.forEach((g, i) => void (g.rotation.z = Math.sin(time * 1.4 + i) * 0.05 * idle + j * 0.25));
    s.lamps.forEach(({ off, on }, i) => {
      const lit = k > 0.35 + i * 0.05;
      on.visible = lit;
      off.visible = !lit;
    });
    s.all.position.y = -Math.abs(j) * 0.02;
    s.all.rotation.y = Math.sin(time * 0.45) * 0.08 * idle + pointer.x * 0.16;
    return t < 1.2 || !s.swing.resting || !s.jolt.resting;
  },
});

export function MarketStall(props: ToyProps) {
  return <Toy def={marketStall} label="Christmas market stall. Tap to open or close its shutters." {...props} />;
}
