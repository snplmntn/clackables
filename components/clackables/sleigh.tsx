"use client";

import * as THREE from "three";
import { ball, box, rod, slab } from "./engine/geo";
import { clamp, ease, Spring, type Vec3 } from "./engine/motion";
import { createPuffs } from "./engine/particles";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const OFF = 0.75; // seconds until it has left
const BACK = 1.85; // and until it is back
const FAR = 7;
const HALF = 0.62; // half its width

// the side of the sleigh: a rolled back, a low seat and a prow that curls over
const path = new THREE.Shape()
  .moveTo(-1.15, 0.62).bezierCurveTo(-1.7, 0.75, -1.75, 1.35, -1.98, 2.1).bezierCurveTo(-1.9, 2.32, -1.62, 2.3, -1.52, 2.1)
  .bezierCurveTo(-1.35, 1.6, -1.0, 1.42, -0.4, 1.36).bezierCurveTo(0.2, 1.3, 0.55, 1.32, 0.85, 1.7)
  .bezierCurveTo(1.05, 2.0, 1.5, 2.12, 1.72, 1.86).bezierCurveTo(1.9, 1.6, 1.68, 1.42, 1.5, 1.54)
  .bezierCurveTo(1.62, 1.1, 1.35, 0.62, 0.85, 0.62).lineTo(-1.15, 0.62);
const edge = path.getPoints(16);
const rim = edge.filter((p, i) => i >= 14 && i <= 98);

export const sleigh = defineToy({
  view: { at: [0.08, 1.12, 0], from: [1.5, 1.25, 6], w: 5, h: 3.4 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const gold = kit.ink("yellow");
    const black = kit.ink("black");
    const sled = kit.joint(kit.root);
    for (const s of [1, -1]) {
      kit.add(sled, slab(path, 0.14, 0.04), main, { at: [0, 0, s * HALF] });
      kit.add(sled, rod(rim.filter((_, i) => i % 3 === 0).map((p): Vec3 => [p.x, p.y, s * (HALF + 0.02)]), 0.055), gold);
      // runners, curled at the front, on turned posts
      kit.add(sled, rod([[-1.95, 0.12, s * HALF], [-1.2, 0.08, s * HALF], [0.2, 0.08, s * HALF], [1.35, 0.1, s * HALF], [1.98, 0.38, s * HALF], [2.1, 0.8, s * HALF], [1.86, 1.02, s * HALF], [1.68, 0.86, s * HALF], [1.8, 0.72, s * HALF]], 0.075), black);
      for (const x of [-1.05, 0, 0.95]) kit.add(sled, rod([[x, 0.1, s * HALF], [x, 0.7, s * HALF]], 0.06, false), gold);
      // a scroll on the side
      kit.add(sled, rod([[-1.2, 1.1, s * (HALF + 0.09)], [-0.6, 0.86, s * (HALF + 0.09)], [0.1, 0.9, s * (HALF + 0.09)], [0.75, 1.1, s * (HALF + 0.09)], [1.12, 1.34, s * (HALF + 0.09)], [1.26, 1.14, s * (HALF + 0.09)], [1.06, 1.06, s * (HALF + 0.09)]], 0.035), gold, { line: false });
    }
    // floor, dash and back between the two sides
    const between = (pts: Vec3[], thick: number) => {
      const top = pts.map(([x, y]) => new THREE.Vector2(x, y));
      const under = [...pts].reverse().map(([x, y, a]) => new THREE.Vector2(x + Math.cos(a) * thick, y + Math.sin(a) * thick));
      return slab(new THREE.Shape([...top, ...under]), HALF * 2 - 0.1, 0.01);
    };
    kit.add(sled, between([[-1.2, 0.7, 1.57], [0.95, 0.7, 1.57]], 0.12), black);
    kit.add(sled, between([[0.9, 0.7, 2.6], [1.32, 0.95, 2.8], [1.44, 1.35, 3.1], [1.42, 1.62, 3.4]], 0.1), main);
    kit.add(sled, between([[-1.15, 0.72, 0.8], [-1.52, 1.1, 0.4], [-1.68, 1.6, 0.3], [-1.8, 2.12, 0.2]], 0.13), main);
    kit.add(sled, box(0.95, 0.34, HALF * 2 - 0.16, 0.12), kit.ink("cream"), { at: [-0.86, 1.02, 0] });

    // what it carries
    const load = kit.joint(sled, [0, 0.82, 0]);
    kit.add(load, box(0.72, 0.8, 0.72, 0.05), kit.ink("#1c8a4d"), { at: [0.32, 0.4, -0.06] });
    for (const r of [0, Math.PI / 2]) kit.add(load, box(0.74, 0.82, 0.15, 0.02), gold, { at: [0.32, 0.4, -0.06], rot: [0, r, 0], line: false });
    for (const s of [1, -1]) kit.add(load, rod([[0.32, 0.8, -0.06], [0.32 + s * 0.22, 1.02, 0.02], [0.32 + s * 0.3, 0.86, 0.02], [0.32, 0.8, -0.06]], 0.05), gold);
    kit.add(load, box(0.6, 0.56, 0.6, 0.05), kit.ink("cream"), { at: [-0.78, 0.62, 0], rot: [0, 0.35, 0] });
    kit.add(load, box(0.62, 0.58, 0.13, 0.02), main, { at: [-0.78, 0.62, 0], rot: [0, 0.35, 0], line: false });
    kit.add(load, box(0.13, 0.58, 0.62, 0.02), main, { at: [-0.78, 0.62, 0], rot: [0, 0.35, 0], line: false });
    kit.add(load, ball(0.11, 20), main, { at: [-0.78, 0.94, 0] });
    kit.ground(0);
    return { sled, load, at: -10, gone: true, back: true, bells: 99, puff: 0, snow: createPuffs(kit, "cream", 36), lean: new Spring(0, 110, 8), hop: new Spring(0, 170, 9), p: new THREE.Vector3(), v: new THREE.Vector3() };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap && s.back) {
      Object.assign(s, { at: time, gone: false, back: reduced, bells: 0 });
      whoosh(250, 1300, OFF, 0.2);
      hit("wood", { size: 1.4, gain: 0.35 });
      act();
    }
    const t = reduced ? 9 : time - s.at;
    // sleigh bells all the way round
    while (s.bells < 11 && time - s.at > s.bells * 0.17) hit("bell", { size: s.bells++ % 2 ? 0.42 : 0.47, gain: 0.13 });
    let x = 0;
    if (t < OFF) x = -0.28 * ease(0, 0.2, t) + (FAR + 0.28) * clamp((t - 0.16) / (OFF - 0.16)) ** 2.2;
    else if (t < BACK) x = -FAR * (1 - clamp((t - OFF - 0.1) / (BACK - OFF - 0.1))) ** 2.6;
    if (!s.gone && t > OFF) {
      s.gone = true;
      whoosh(1300, 260, 1, 0.2);
    }
    if (!s.back && t > BACK - 0.12) {
      s.back = true;
      hit("thud", { size: 0.9, gain: 0.4 });
      s.lean.v -= 2.4;
      s.hop.v += 2.2;
    }
    s.sled.position.x = x;
    const moving = t < BACK - 0.1;
    if (moving) for (s.puff += dt * 26; s.puff > 1; s.puff--) {
      const side = Math.random() < 0.5 ? HALF : -HALF;
      s.snow.emit(s.p.set(x - 1.9, 0.06, side), s.v.set(-1.2 - Math.random(), 0.5 + Math.random() * 0.9, (Math.random() - 0.5) * 1.2), 0.1 + Math.random() * 0.12, 0.6);
    }
    const loose = s.snow.step(dt);
    s.lean.to(t < OFF ? 0.8 : t < BACK - 0.35 ? 0.3 : 0, dt);
    s.sled.rotation.z = s.lean.x * 0.09 + Math.sin(time * 1.2) * 0.008 * idle;
    s.load.position.y = 0.82 + Math.max(0, s.hop.to(0, dt)) * 0.7;
    s.sled.rotation.y = pointer.x * 0.15 + Math.sin(time * 0.5) * 0.07 * idle * (moving ? 0 : 1);
    return t < 2.6 || loose;
  },
});

export function Sleigh(props: ToyProps) {
  return <Toy def={sleigh} label="Sleigh. Tap to send it for a ride." {...props} />;
}
