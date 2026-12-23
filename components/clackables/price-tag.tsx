"use client";

import * as THREE from "three";
import { puck, ring, rod, slab } from "./engine/geo";
import { Spring } from "./engine/motion";
import { createPrint, words, type Draw } from "./engine/print";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const W = 1.95;
const TOP = -0.62; // the tag's top edge, below the peg
const LONG = 2.75;
const HOLE = TOP - 0.4;

/** An outline with every corner rounded. */
function soft(pts: readonly (readonly [number, number])[], r: number) {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => {
    const p = new THREE.Vector2(x, y);
    const [a, b] = [pts.at(i - 1)!, pts[(i + 1) % pts.length]].map(([u, v]) => new THREE.Vector2(u, v).sub(p).setLength(r).add(p));
    if (i) s.lineTo(a.x, a.y);
    else s.moveTo(a.x, a.y);
    s.quadraticCurveTo(x, y, b.x, b.y);
});
  s.closePath();
  return s;
}
function outline(inset: number) {
  const [w, t, b] = [W / 2 - inset, TOP - inset, TOP - LONG + inset];
  const s = soft([[-w, b], [w, b], [w, t - 0.55], [w - 0.52, t], [-w + 0.52, t], [-w, t - 0.55]], 0.13);
  s.holes.push(new THREE.Path().absarc(0, HOLE, 0.13, 0, Math.PI * 2, true) as THREE.Path);
  return s;
}
/** The words, over bars like a shop label's. */
const label = (text: string, color: string): Draw => (x, w, h) => {
  x.save();
  x.beginPath();
  x.rect(0, 0, w, h * 0.62);
  x.clip();
  words(text, { color, lines: text.length > 7 ? 2 : 1, pad: 0.03 })(x, w, h * 0.62);
  x.restore();
  x.fillStyle = color;
  let at = 0.1;
  for (const [bar, gap] of [[3, 2], [1, 2], [2, 1], [1, 3], [4, 2], [1, 1], [2, 3], [1, 2], [3, 1], [1, 2], [2, 2], [4, 1], [1, 2], [2, 0]]) {
    x.fillRect(at * w, h * 0.73, bar * 0.0143 * w, h * 0.2);
    at += (bar + gap) * 0.0143;
  }
};

export const priceTag = defineToy({
  view: { at: [0, -1.67, 0], from: [0.8, 0.3, 5], w: 3.3, h: 4.1 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    kit.add(kit.root, puck(0.17, 0.5, 0.05), steel, { rot: [Math.PI / 2, 0, 0] });
    const line = kit.joint(kit.root);
    const tag = kit.joint(line);
    kit.add(tag, slab(outline(0), 0.13, 0.035), main);
    for (const z of [1, -1]) kit.add(tag, ring(0.13, 0.24, 0.05, 0.02), steel, { at: [0, HOLE, z * 0.075], rot: [Math.PI / 2, 0, 0] });
    // a cord over the peg and through the eyelet
    kit.add(tag, rod([[0, HOLE + 0.02, 0.13], [0.05, HOLE + 0.2, 0.15], [0.16, -0.35, 0.05], [0.18, -0.02, 0.02], [0, 0.19, 0], [-0.18, -0.02, -0.02], [-0.16, -0.35, -0.05], [-0.05, HOLE + 0.2, -0.15], [0, HOLE + 0.02, -0.13], [0, HOLE - 0.03, 0], [0, HOLE + 0.02, 0.13]], 0.035), black);
    const sides = [0, Math.PI].map((r) => createPrint(tag, { w: 1.6, h: 1.55, at: [0, TOP - 1.76, r ? -0.078 : 0.078], rot: [0, r, 0], px: 640 }));
    const own = new THREE.Color();
    kit.tint(own, "#e0151d");
    kit.ground(TOP - LONG - 0.12);
    return { line, tag, sides, own, half: 0, turned: true, spin: new Spring(0, 42, 5.2), swing: new Spring(0.12, 26, 1.5), tip: new Spring(0, 60, 4) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const parts = (props.text?.trim() || "$24 | Last one").split("|").map((p) => p.trim()).filter(Boolean);
    const color = s.own.r * 0.21 + s.own.g * 0.72 + s.own.b * 0.07 < 0.4 ? "#fff4dc" : "#131316";
    s.sides.forEach((p, i) => {
      const text = parts[i] ?? parts[0] ?? "";
      p.show(text + color, label(text, color));
    });
    const move = reduced ? 0 : 1;
    if (tap) {
      s.half++;
      s.turned = false;
      s.swing.v += 2.1 * move;
      s.tip.v += 1.4 * move;
      hit("paper", { size: 0.9, gain: 0.6 });
      whoosh(450, 1200, 0.35, 0.1);
      act(s.half % 2 === 1);
    }
    if (reduced) s.spin.x = s.half;
    const k = s.spin.to(s.half, dt);
    if (!s.turned && s.half - k < 0.05) {
      s.turned = true;
      hit("tick", { size: 1.3, gain: 0.5 });
    }
    s.tag.rotation.y = k * Math.PI + Math.sin(time * 0.7) * 0.1 * idle + pointer.x * 0.25;
    s.line.rotation.z = s.swing.to(0, dt) + Math.sin(time * 1.1) * 0.045 * idle;
    s.line.rotation.x = s.tip.to(0, dt) * 0.4;
    return !s.turned || Math.abs(s.swing.x) > 0.01 || !s.swing.resting || !s.spin.resting;
  },
});

export function PriceTag(props: ToyProps) {
  return <Toy def={priceTag} label="Price tag. Tap to flip." {...props} />;
}
