"use client";

import * as THREE from "three";
import { plate, puck, slab, turned } from "./engine/geo";
import { ease, lerp, Spring } from "./engine/motion";
import { createPrint, type Draw } from "./engine/print";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const W = 3.3;
const H = 2.3;
const DRAW = 1.7; // seconds a drawing takes
const LIFT = 0.3; // seconds to reach the paper
const TAU = Math.PI * 2;

// what it draws, one after the other, as a point on the paper for 0..1
const LINES: ((t: number) => [number, number])[] = [
  (t) => [-1.02 + t * 2 - Math.sin(t * TAU * 4) * 0.24, 0.1 + Math.cos(t * TAU * 4) * 0.42],
  (t) => {
    const k = Math.min(t * 5, 4.9999);
    const p = (i: number) => [Math.sin((i * 2 * TAU) / 5) * 0.9, 0.08 - Math.cos((i * 2 * TAU) / 5) * 0.86];
    const [a, b] = [p(Math.floor(k)), p(Math.floor(k) + 1)];
    return [lerp(a[0], b[0], k % 1), lerp(a[1], b[1], k % 1)];
  },
  (t) => [Math.sin(t * TAU * 3) * t * 1.15, Math.cos(t * TAU * 3) * t * 0.85],
];

const stroke = (line: number, to: number, color: string): Draw => (x, w, h) => {
  x.strokeStyle = color;
  x.lineWidth = w * 0.03;
  x.lineCap = x.lineJoin = "round";
  x.beginPath();
  for (let i = 0; i <= 240 * to; i++) {
    const [a, b] = LINES[line](i / 240);
    x.lineTo((a / W + 0.5) * w, (b / H + 0.5) * h);
  }
  x.stroke();
};

function hexagon(r: number) {
  return new THREE.Shape(Array.from({ length: 6 }, (_, i) => new THREE.Vector2(Math.cos((i / 6) * TAU) * r, Math.sin((i / 6) * TAU) * r)));
}

export const pencil = defineToy({
  view: { at: [0.36, 0.74, 0], from: [0.35, 2.7, 4.2], w: 4.95, h: 4 },
  drag: "turn",
  main: "yellow",
  build(kit) {
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const pad = kit.joint(kit.root);
    kit.add(pad, plate(W + 0.12, H + 0.12, 0.09, 0.12), black, { at: [0, 0.05, 0] });
    kit.add(pad, plate(W, H, 0.07, 0.08), kit.ink("cream", 0), { at: [0, 0.13, 0] });
    const page = createPrint(pad, { w: W, h: H, at: [0, 0.175, 0], rot: [-Math.PI / 2, 0, 0], px: 768 });

    // built along Y with its point at the joint, so the joint is where it writes
    const tip = kit.joint(kit.root);
    const body = kit.joint(tip, [0, 0, 0], [-0.32, 0, -0.62]);
    kit.add(body, turned([[0, 0], [0.03, 0.01], [0.095, 0.22], [0, 0.22]], 0.015, 24), black);
    kit.add(body, turned([[0, 0.2], [0.088, 0.2], [0.235, 0.62], [0, 0.62]], 0.01, 40), kit.ink("#f0c890", 0));
    kit.add(body, slab(hexagon(0.285), 1.32, 0.035), kit.ink("main"), { at: [0, 1.23, 0], rot: [Math.PI / 2, 0, 0] });
    kit.add(body, puck(0.27, 0.3, 0.02, 40), steel, { at: [0, 2, 0] });
    for (const y of [1.94, 2.06]) kit.add(body, puck(0.285, 0.05, 0.02, 40), steel, { at: [0, y, 0] });
    kit.add(body, turned([[0, 2.14], [0.25, 2.14], [0.24, 2.42], [0, 2.44]], 0.09, 40), kit.ink("#ff9fae", 0));
    kit.ground(0);
    const ink = new THREE.Color();
    kit.tint(ink, "#e0151d");
    return { tip, body, page, ink, line: 0, at: -100, landed: true, strokes: 99, from: LINES[0](1), lean: new Spring(0, 90, 9) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap) {
      s.from = [s.tip.position.x, s.tip.position.z];
      s.line = (s.line + 1) % LINES.length;
      s.at = time;
      s.landed = false;
      s.strokes = 0;
      hit("paper", { gain: 0.35, size: 0.9 });
      act();
    }
    const t = time - s.at - LIFT;
    const p = Math.min(1, Math.max(0, t / DRAW));
    const [x, z] = LINES[s.line](p);
    const k = t < 0 ? ease(-LIFT, 0, t) : 1;
    const wasX = s.tip.position.x;
    if (!s.landed && t >= 0) {
      s.landed = true;
      hit("tick", { size: 1.5, gain: 0.6 });
    }
    // one soft scratch per stroke
    if (t >= 0 && p < 1 && p * 8 > s.strokes) {
      whoosh(s.strokes % 2 ? 2300 : 2900, s.strokes % 2 ? 3000 : 2100, 0.24, 0.07);
      s.strokes++;
    }
    if (p === 1 && s.strokes < 99) {
      s.strokes = 99;
      hit("wood", { size: 0.8, gain: 0.45 });
    }
    const color = `#${s.ink.getHexString()}`;
    s.page.show(`${s.line}|${t < 0 ? 0 : p}|${color}`, stroke(s.line, t < 0 ? 0 : p, color));
    const up = t < 0 ? Math.sin(k * Math.PI) * 0.35 + 0.1 * (1 - k) : ease(DRAW, DRAW + 0.3, t) * 0.1;
    s.tip.position.set(lerp(s.from[0], x, k), 0.18 + up + (p === 1 ? (1 + Math.sin(time * 1.6)) * 0.03 * idle : 0), lerp(s.from[1], z, k));
    // the top of the pencil trails behind the point
    const lean = s.lean.to(reduced ? 0 : Math.max(-1, Math.min(1, (s.tip.position.x - wasX) / Math.max(dt, 0.004) / 6)), dt);
    s.body.rotation.set(-0.32 - pointer.y * 0.06, 0, -0.62 + lean * 0.2 - pointer.x * 0.08 + Math.sin(time * 0.9) * 0.02 * idle);
    return t < DRAW + 0.4 || !s.lean.resting;
  },
});

export function Pencil(props: ToyProps) {
  return <Toy def={pencil} label="Pencil. Tap to draw a line." {...props} />;
}
