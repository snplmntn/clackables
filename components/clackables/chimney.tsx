"use client";

import * as THREE from "three";
import { ball, box, rod, slab } from "./engine/geo";
import { clamp, ease, Spring, type Vec3 } from "./engine/motion";
import { createPuffs } from "./engine/particles";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const A = 0.82; // half the width of the stack
const TOP = 2.5;
const ROWS = 9;
const SEAT = 2.98; // where a present lodges in the mouth
const DROP = 1.25; // when the next one falls

export const chimney = defineToy({
  view: { at: [0, 1.66, 0], from: [2.1, 1.7, 5.4], w: 4.6, h: 4.85 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main", 0);
    const cream = kit.ink("cream", 0);
    const snow = kit.ink("#f7fafd", 0);
    const stack = kit.joint(kit.root);
    // the ridge of a roof under snow
    const roof = new THREE.Shape().moveTo(-1.5, 0.02).lineTo(1.5, 0.02).bezierCurveTo(1.72, 0.04, 1.66, 0.3, 1.42, 0.36).quadraticCurveTo(0.8, 0.5, 0, 0.95).quadraticCurveTo(-0.8, 0.5, -1.42, 0.36).bezierCurveTo(-1.66, 0.3, -1.72, 0.04, -1.5, 0.02);
    kit.add(stack, slab(roof, 2.5, 0.09), snow);
    // mortar, then bricks round all four sides in a running bond
    kit.add(stack, box(A * 2, TOP, A * 2, 0.03), cream, { at: [0, TOP / 2, 0] });
    const tall = (TOP - 0.15) / ROWS;
    const half = A + 0.03;
    const bricks: [number, number, number, number, number][] = [];
    for (let r = 0; r < ROWS; r++) for (let f = 0; f < 4; f++) {
      const y = 0.15 + (r + 0.5) * tall;
      const cuts = (r + f) % 2 ? [-half, -half / 3, half / 3, half] : [-half, -half * 0.67, 0, half * 0.67, half];
      for (let i = 1; i < cuts.length; i++) bricks.push([(cuts[i - 1] + cuts[i]) / 2, y, half - 0.03, cuts[i] - cuts[i - 1] - 0.05, f]);
    }
    const laid = kit.many(stack, box(1, 1, 1, 0.07), main, bricks.length, false);
    const [m, turn] = [new THREE.Matrix4(), new THREE.Matrix4()];
    bricks.forEach(([x, y, z, w, f], i) => laid.setMatrixAt(i, turn.makeRotationY((f * Math.PI) / 2).multiply(m.makeScale(w, tall - 0.05, 0.12).setPosition(x, y, z))));
    // a stone collar, open in the middle, with snow lying on it
    const square = (a: number, r: number, P: typeof THREE.Path = THREE.Shape) => new P().absarc(a - r, a - r, r, 0, Math.PI / 2, false).absarc(-a + r, a - r, r, Math.PI / 2, Math.PI, false).absarc(-a + r, -a + r, r, Math.PI, Math.PI * 1.5, false).absarc(a - r, -a + r, r, Math.PI * 1.5, Math.PI * 2, false).lineTo(a, a - r);
    const collar = (out: number, inn: number, h: number, b: number) => {
      const s = square(out, 0.12) as THREE.Shape;
      s.holes.push(square(inn, 0.06, THREE.Path));
      return slab(s, h, b).rotateX(-Math.PI / 2);
    };
    kit.add(stack, collar(A + 0.22, 0.55, 0.24, 0.05), main, { at: [0, TOP + 0.1, 0] });
    kit.add(stack, collar(A + 0.25, 0.56, 0.2, 0.09), snow, { at: [0, TOP + 0.29, 0] });
    for (let i = 0; i < 20; i++) {
      const u = ((i % 5) + 0.5) / 5 - 0.5;
      const q = Math.floor(i / 5) * (Math.PI / 2);
      const [x, z] = [u * 2 * (A + 0.18), A + 0.2];
      kit.add(stack, ball(1, 18), snow, { at: [Math.cos(q) * x + Math.sin(q) * z, TOP + 0.22, -Math.sin(q) * x + Math.cos(q) * z], scale: [0.17, [0.2, 0.12, 0.24, 0.14, 0.18][i % 5], 0.1] });
    }
    kit.add(stack, box(1.14, 0.02, 1.14, 0.005), kit.glow("#1b1b20"), { at: [0, TOP + 0.06, 0], line: false });

    const gift = kit.joint(stack, [0, SEAT, 0]);
    const gold = kit.ink("yellow");
    const wrap = kit.ink("#1c8a4d");
    kit.add(gift, box(0.92, 0.86, 0.92, 0.06), wrap);
    for (const r of [0, Math.PI / 2]) kit.add(gift, box(0.94, 0.88, 0.2, 0.02), gold, { rot: [0, r, 0], line: false });
    const loops: Vec3[] = [[0, 0.42, 0], [0.24, 0.72, 0], [0.4, 0.62, 0], [0.32, 0.46, 0], [0, 0.42, 0]];
    for (const a of [0.4, 0.4 + Math.PI, 1.7, 1.7 + Math.PI]) kit.add(gift, rod(loops, 0.055), gold, { rot: [0, a, 0] });
    kit.add(gift, ball(0.11, 20), gold, { at: [0, 0.48, 0] });
    kit.ground(0);
    return { stack, gift, at: -10, stage: 2, squash: new Spring(0, 220, 9), wob: new Spring(0, 130, 6), flakes: createPuffs(kit, "cream", 26), p: new THREE.Vector3(), v: new THREE.Vector3() };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const move = reduced ? 0 : 1;
    const burst = (n: number, up: number) => {
      if (!reduced) for (let i = 0; i < n; i++) s.flakes.emit(s.p.set(Math.cos(i * 2.4) * 0.8, TOP + 0.45, Math.sin(i * 2.4) * 0.8), s.v.set(Math.cos(i * 2.4) * 1.3, up + (i % 3) * 0.4, Math.sin(i * 2.4) * 1.3), 0.09 + (i % 4) * 0.025, 0.7);
    };
    if (tap && s.stage === 2) {
      s.at = time;
      s.stage = 0;
      s.wob.v += 3 * move;
      hit("wood", { size: 1.2, gain: 0.35 });
      whoosh(700, 200, 0.55, 0.14);
      hit("thud", { size: 1.4, gain: 0.6, delay: 0.62 });
      act();
    }
    const t = time - s.at;
    if (s.stage === 0 && t > 0.62) {
      s.stage = 1;
      s.squash.v += 2 * move;
      burst(10, 1.5);
      whoosh(1500, 500, 0.45, 0.08);
    }
    if (s.stage === 1 && t > DROP + 0.4) {
      s.stage = 2;
      hit("thud", { size: 0.8, gain: 0.55 });
      hit("wood", { size: 1.1, gain: 0.35 });
      hit("bell", { size: 0.67, gain: 0.2, delay: 0.05 });
      s.squash.v -= 3 * move;
      s.wob.v -= 2.4 * move;
      burst(12, 0.8);
    }
    // one goes down the hatch, and the next falls from above
    const gone = t > 0.6 && t < DROP;
    const sink = ease(0.08, 0.6, t);
    const fall = clamp((t - DROP) / 0.4);
    s.gift.visible = !gone;
    s.gift.position.y = t < DROP ? SEAT - sink * 1.35 : SEAT + (1 - fall * fall) * (reduced ? 0 : 2.6);
    const squeeze = t < DROP ? 1 - ease(0.05, 0.3, t) * 0.14 : 1;
    s.gift.scale.set(squeeze, 1, squeeze);
    const w = s.wob.to(0, dt);
    s.gift.rotation.set(0.05 + w * 0.05, 0.2 + (1 - fall) * (t > DROP ? 1.4 : 0) * move, 0.09 + w * 0.09 + Math.sin(time * 1.2) * 0.012 * idle);
    const q = s.squash.to(0, dt);
    s.stack.scale.set(1 - q * 0.03, 1 + q * 0.045, 1 - q * 0.03);
    s.stack.rotation.y = Math.sin(time * 0.45) * 0.07 * idle + pointer.x * 0.15;
    const loose = s.flakes.step(dt);
    return t < 2.4 || loose;
  },
});

export function Chimney(props: ToyProps) {
  return <Toy def={chimney} label="Chimney. Tap to drop a present in." {...props} />;
}
