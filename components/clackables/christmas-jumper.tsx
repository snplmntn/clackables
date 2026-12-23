"use client";

import * as THREE from "three";
import { ball, box, pill, slab, starShape } from "./engine/geo";
import { Spring } from "./engine/motion";
import { blip, hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const FRONT = 0.37; // where the chest lies
const TUNE = [523, 659, 784, 659, 880, 1047]; // a jingle of our own, one note a row

/** An outline blown up into a soft solid. */
function puffed(pts: [number, number][], depth: number, round: number) {
  const shape = new THREE.Shape(pts.map((p) => new THREE.Vector2(...p)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - round * 2, bevelEnabled: true, bevelThickness: round, bevelSize: round * 0.6, bevelOffset: -round * 0.6, bevelSegments: 7 });
  g.translate(0, 0, round - depth / 2);
  return g;
}
const mirror = (pts: [number, number][]) => [...pts, ...[...pts].reverse().map(([x, y]): [number, number] => [-x, y])];
// a tree in bulbs: [column, row], row 0 at the top
const TREE = [[0, 1], [-0.7, 2], [0.7, 2], [-1.2, 3], [0, 3], [1.2, 3], [-1.8, 4], [-0.6, 4], [0.6, 4], [1.8, 4]];

export const christmasJumper = defineToy({
  view: { at: [0, 1.74, 0], from: [0.8, 0.5, 5], w: 4.6, h: 3.9 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const black = kit.ink("black");
    const green = kit.ink("#1f8a55");
    const top = kit.joint(kit.root, [0, 0.12, 0]);
    // body, then a sleeve hanging from each shoulder
    kit.add(top, puffed(mirror([[1.06, 0.3], [1.1, 1.4], [1.12, 2.5], [0.98, 2.86], [0.42, 3.05]]), 0.74, 0.26), main);
    const arms = [1, -1].map((s) => {
      const arm = kit.joint(top, [s * 0.92, 2.62, 0], [0, 0, s * 0.42]);
      kit.add(arm, pill(0.36, 2.1), main, { at: [s * 0.06, -0.82, 0], scale: [1, 1, 0.88] });
      kit.add(arm, pill(0.33, 0.62), cream, { at: [s * 0.06, -1.82, 0], scale: [1, 1, 0.9] });
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        kit.add(arm, pill(0.05, 0.46), cream, { at: [s * 0.06 + Math.cos(a) * 0.32, -1.82, Math.sin(a) * 0.29], line: false });
      }
      for (const y of [-0.86, -1.04]) for (let i = 0; i < 3; i++) kit.add(arm, box(0.1, 0.1, 0.04, 0.015), cream, { at: [s * 0.06 + (i - 1) * 0.19 + (y < -1 ? 0.09 : 0), y, 0.315 - Math.abs(i - 1) * 0.03], rot: [0, 0, Math.PI / 4], line: false });
      return arm;
    });
    // ribbed hem and a rolled neck
    kit.add(top, box(2.06, 0.42, 0.72, 0.18), cream, { at: [0, 0.32, 0] });
    for (let i = 0; i < 17; i++) for (const s of [1, -1]) kit.add(top, pill(0.045, 0.34), cream, { at: [(i - 8) * 0.112, 0.32, s * 0.345], line: false });
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      kit.add(top, pill(0.07, 0.36), cream, { at: [Math.cos(a) * 0.46, 3.02 - Math.sin(a) * 0.07, Math.sin(a) * 0.3] });
    }
    kit.add(top, ball(0.43), black, { at: [0, 3.05, 0], scale: [1, 0.16, 0.66], line: false });
    // knitted bands above and below a green tree
    const stitch = (x: number, y: number, size = 0.1) => kit.add(top, box(size, size, 0.04, 0.012), cream, { at: [x, y, FRONT], rot: [0, 0, Math.PI / 4], line: false });
    for (const y of [0.78, 2.72]) for (let i = 0; i < 9; i++) stitch((i - 4) * (y > 2 ? 0.17 : 0.215), y);
    for (let i = 0; i < 9; i++) for (const k of [0, 1]) stitch((i - 4) * 0.215 + 0.1, 0.91 + k * 0.0, 0.055);
    for (const s of [1, -1]) for (const y of [1.45, 1.95]) for (let i = 0; i < 3; i++) kit.add(top, box(0.045, 0.27, 0.04, 0.012), cream, { at: [s * 0.77, y, FRONT], rot: [0, 0, (i / 3) * Math.PI], line: false });
    const tier = (w: number, y: number, h: number) => kit.add(top, slab(new THREE.Shape([[-w, 0], [w, 0], [0, h]].map(([x, z]) => new THREE.Vector2(x, z))), 0.07, 0.02), green, { at: [0, y, FRONT + 0.01] });
    tier(0.62, 1.16, 0.72);
    tier(0.5, 1.5, 0.66);
    tier(0.36, 1.86, 0.56);
    kit.add(top, box(0.16, 0.2, 0.06, 0.02), kit.ink("brown"), { at: [0, 1.07, FRONT] });
    const lamp = (at: [number, number], r: number, dull: "steel" | "yellow", lit: string, star = false) => {
      const shape = () => (star ? slab(starShape(r, 0.5), 0.08, 0.025) : ball(r, 18));
      const off = kit.joint(top, [...at, FRONT + 0.08]);
      kit.add(off, shape(), kit.ink(dull));
      const on = kit.joint(top, [...at, FRONT + 0.08]);
      kit.add(on, shape(), kit.glow(lit));
      return { off, on, pop: new Spring(1, 240, 9), lit: false };
    };
    const lamps = [lamp([0, 2.4], 0.2, "yellow", "#fff0a8", true), ...TREE.map(([c, r], i) => lamp([c * 0.23, 2.36 - r * 0.24], 0.075, "steel", ["#ffd83d", "#ff7ab0", "#8fe4ff", "#fff6d8"][i % 4]))];
    kit.ground(0);
    return { top, arms, lamps, rows: [0, ...TREE.map(([, r]) => r)], on: false, at: -10, row: 9, flap: new Spring(0, 70, 5) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap) {
      s.on = !s.on;
      s.at = time;
      s.row = 0;
      s.flap.v += reduced ? 0 : 1.8;
      hit("snap", { gain: 0.45 });
      if (!s.on) blip(520, { to: 220, dur: 0.2, gain: 0.05 });
      act(s.on);
    }
    const t = time - s.at;
    // it lights from the hem up to the star, a note for each row, then twinkles
    const climb = s.on ? Math.min(5, Math.floor(t / 0.16)) : 5;
    while (s.on && s.row <= climb && s.row < 6) {
      blip(TUNE[s.row], { dur: 0.45, gain: 0.075 });
      if (s.row === 5) hit("bell", { size: 0.85, gain: 0.3 });
      s.row++;
    }
    const beat = Math.floor(time * 2.4);
    s.lamps.forEach((l, i) => {
      const lit = s.on && s.row > 4 - s.rows[i] + (i ? 0 : 1);
      if (lit && !l.lit) l.pop.v += reduced ? 0 : 7;
      l.lit = lit;
      const wink = lit && i && t > 1.6 && idle && (beat + i * 2) % 5 === 0;
      l.on.visible = lit && !wink;
      l.off.visible = !l.on.visible;
      l.on.scale.setScalar(Math.max(0.2, l.pop.to(lit ? 1.25 : 1, dt)));
    });
    const f = s.flap.to(0, dt);
    s.arms.forEach((a, i) => void (a.rotation.z = (i ? -1 : 1) * (0.42 + f * 0.22 + Math.sin(time * 1.3) * 0.025 * idle)));
    s.top.position.y = 0.12 + Math.sin(time * 1.3) * 0.03 * idle + f * 0.08;
    s.top.rotation.y = Math.sin(time * 0.5) * 0.1 * idle + pointer.x * 0.2;
    return t < 1.8 || !s.flap.resting;
  },
});

export function ChristmasJumper(props: ToyProps) {
  return <Toy def={christmasJumper} label="Christmas jumper. Tap to light up its pattern." {...props} />;
}
