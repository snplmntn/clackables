"use client";

import * as THREE from "three";
import { donut, puck, slab, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { Spring, track } from "./engine/motion";
import { createPrint, words } from "./engine/print";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const R = 0.92; // corner to middle of a head
const REST = R * Math.cos(Math.PI / 6); // it lies on a flat
const ALONG: Vec3 = [0, 0, Math.PI / 2];
const LAND = 1.62; // when it touches down

const hexagon = (r: number) => new THREE.Shape(Array.from({ length: 6 }, (_, i) => new THREE.Vector2(Math.cos((i / 6) * Math.PI * 2) * r, Math.sin((i / 6) * Math.PI * 2) * r)));

export const dumbbell = defineToy({
  view: { at: [0, 1.28, 0], from: [3.7, 1.4, 4.2], w: 3.9, h: 3.6 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const steel = kit.ink("steel");
    const black = kit.ink("black");
    const cream = kit.ink("cream");
    const all = kit.joint(kit.root);
    const bell = kit.joint(all, [0, REST, 0]);
    // a grip that swells in the middle, ringed with knurling
    kit.add(bell, turned([[0, -0.75], [0.16, -0.75], [0.17, -0.45], [0.215, 0], [0.17, 0.45], [0.16, 0.75], [0, 0.75]], 0.06, 36), steel, { rot: ALONG });
    for (let i = -4; i <= 4; i++) kit.add(bell, donut(0.212 - Math.abs(i) * 0.007, 0.012), black, { at: [i * 0.09, 0, 0], rot: [0, Math.PI / 2, 0], line: false });
    const labels = [1, -1].map((s) => {
      kit.add(bell, slab(hexagon(R), 0.86, 0.12), main, { at: [s * 1.08, 0, 0], rot: [0, Math.PI / 2, 0] });
      kit.add(bell, puck(0.4, 0.14, 0.04), black, { at: [s * 0.62, 0, 0], rot: ALONG });
      kit.add(bell, puck(0.56, 0.06, 0.02), cream, { at: [s * 1.525, 0, 0], rot: ALONG });
      kit.add(bell, donut(0.56, 0.028), black, { at: [s * 1.54, 0, 0], rot: [0, Math.PI / 2, 0], line: false });
      return createPrint(bell, { w: 0.96, h: 0.72, at: [s * 1.562, 0, 0], rot: [0, (s * Math.PI) / 2, 0], px: 256 });
    });
    kit.ground(0);
    return { all, bell, labels, at: -10, landed: true, top: true, squash: new Spring(0, 260, 13), tip: new Spring(0, 150, 9) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const text = props.text?.trim() || "10";
    s.labels.forEach((l) => l.show(text, words(text, { pad: 0.05 })));
    if (tap && s.landed) {
      Object.assign(s, { at: time, landed: false, top: false });
      hit("metal", { size: 1.9, gain: 0.16 });
      whoosh(220, 620, 0.6, 0.12);
    }
    const t = time - s.at;
    if (!s.top && t > 0.72) {
      s.top = true;
      whoosh(520, 200, 0.8, 0.08);
    }
    if (!s.landed && t > LAND) {
      s.landed = true;
      hit("clunk", { size: 1.7, gain: 0.8 });
      hit("metal", { size: 1.7, gain: 0.3 });
      s.squash.v -= reduced ? 0 : 2.6;
      s.tip.v += reduced ? 0 : 1.3;
      act();
    }
    // up hard, a tremble at the top, then down under control
    const up = s.landed ? 0 : track(t, [[0, 0], [0.62, 1.05], [0.75, 1], [1, 1], [LAND, 0]]) * (reduced ? 0.25 : 1);
    const strain = up > 0.95 && !reduced ? Math.sin(time * 52) * 0.012 : 0;
    const j = s.squash.to(0, dt);
    const tip = s.tip.to(0, dt);
    s.bell.position.set(0, REST + up * 1.05 + Math.max(0, j) * 0.12 + strain, up * 0.1);
    s.bell.rotation.set(up * -0.7, 0, tip * 0.05 + up * 0.07 + strain * 0.8);
    s.bell.scale.set(1, 1 + Math.min(0, j) * 0.03, 1);
    s.all.rotation.y = Math.sin(time * 0.5) * 0.06 * idle + pointer.x * 0.16;
    return !s.landed || !s.squash.resting || !s.tip.resting;
  },
});

export function Dumbbell(props: ToyProps) {
  return <Toy def={dumbbell} label="Dumbbell. Tap for one rep." {...props} />;
}
