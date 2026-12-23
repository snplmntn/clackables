"use client";

import * as THREE from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ball, donut, pod, rod, slab, starShape } from "./engine/geo";
import { ease, Spring, type Vec3 } from "./engine/motion";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const TOP = 1.95; // where it hangs from
const SPARKS: Vec3[] = [[-1.45, 0.35, 0.4], [1.4, -0.2, 0.4], [-1.0, -1.25, 0.6], [1.25, -1.35, 0.4], [0.15, -0.75, 0.95], [1.5, 0.95, 0.3]];

function loop() {
  const s = new THREE.Shape().moveTo(0, -0.1).bezierCurveTo(0.35, -0.2, 0.75, -0.5, 1.05, -0.38).bezierCurveTo(1.3, -0.25, 1.28, 0.5, 1.0, 0.56).bezierCurveTo(0.7, 0.6, 0.35, 0.22, 0, 0.1).lineTo(0, -0.1);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.12, bevelOffset: -0.07, bevelSegments: 5, curveSegments: 16 });
  return toCreasedNormals(g.translate(0, 0, -0.06), 0.9);
}
const tail = () => slab(new THREE.Shape().moveTo(-0.14, 0).lineTo(0.14, 0).bezierCurveTo(0.22, -0.4, 0.22, -0.6, 0.3, -1.0).lineTo(0.04, -0.84).lineTo(-0.22, -1.04).bezierCurveTo(-0.18, -0.6, -0.18, -0.4, -0.14, 0), 0.12, 0.035);

export const mistletoe = defineToy({
  view: { at: [0, 0.03, 0], from: [0.6, 0.35, 6], w: 4.2, h: 4.35 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const hang = kit.joint(kit.root, [0, TOP, 0]);
    kit.add(hang, rod([[0, 0, 0], [0, -0.95, 0]], 0.045, false), main);
    kit.add(hang, donut(0.1, 0.04), main, { at: [0, 0.04, 0] });
    // three sprigs: forked stems, leaves in pairs, and berries where they join
    const green = kit.ink("#4f9b4a", 0.6);
    const pale = kit.ink("#7cb95a", 0.6);
    const stem = kit.ink("#6d7f3a", 0);
    const pearl = kit.ink("#fffdf4");
    const sprigs = [[-0.5, 0.05, 1], [0.5, 0.05, 1], [0, 0.3, 1.12]].map(([lean, z, size], n) => {
      const g = kit.joint(hang, [0, -1.02, z * 0.5], [0, 0, lean]);
      g.scale.setScalar(size);
      kit.add(g, rod([[0, 0, 0], [0.03, -0.6, 0.04], [0, -1.32, 0.06]], 0.05), stem);
      const pairs = [[-0.62, 0.92, 0.78], [-1.32, 0.5, 0.95]];
      for (const [y, spread, long] of pairs) for (const s of [1, -1]) {
        kit.add(g, pod(0.19 * (0.7 + long * 0.35), 0.52 * long, 0.075, 0.95).translate(0, -0.52 * long, 0), (n + (s > 0 ? 1 : 0)) % 2 ? green : pale, { at: [0, y, 0.05], rot: [-0.22, s * 0.5, s * spread] });
      }
      for (const [x, y, z2] of [[-0.12, -0.58, 0.16], [0.13, -0.66, 0.17], [-0.13, -1.28, 0.18], [0.12, -1.24, 0.19], [0.01, -1.42, 0.24]]) kit.add(g, ball(0.125, 24), pearl, { at: [x, y, z2] });
      return { g, lean, sway: new Spring(0, 90, 5) };
    });
    const bow = kit.joint(hang, [0, -0.98, 0.34]);
    const wings = [1, -1].map((s) => {
      const g = kit.joint(bow);
      const flip = kit.joint(g, [0, 0, 0], [0, s > 0 ? 0 : Math.PI, 0]);
      kit.add(flip, loop(), main, { scale: 1.05 });
      for (const y of [-0.05, 0.07]) for (const z of [0.195, -0.195]) kit.add(flip, rod([[0.17, y, z * 0.95], [0.42, y * 2.6, z], [0.64, y * 3.6, z * 0.97]], 0.019), kit.ink("black"), { line: false });
      return { g, s };
    });
    const tails = [1, -1].map((s) => {
      const g = kit.joint(bow, [s * 0.06, -0.05, -0.02], [0, 0, s * 0.62]);
      kit.add(g, tail(), main);
      return { g, s };
    });
    kit.add(bow, pod(0.21, 0.23, 0.2, 0.75), main, { at: [0, 0, 0.07] });
    const sparks = SPARKS.map((p, i) => {
      const g = kit.joint(kit.root, p);
      kit.add(g, slab(starShape(0.27 + (i % 3) * 0.06, 0.24, 4), 0.05, 0.015), kit.glow(i % 2 ? "#ffd23f" : "#fff1b0"));
      return g;
    });
    kit.ground(-2.1);
    return { hang, sprigs, bow, wings, tails, sparks, at: -10, lit: 99, swing: new Spring(0, 30, 2), shake: new Spring(0, 210, 7) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const move = reduced ? 0 : 1;
    if (tap) {
      s.at = time;
      s.lit = 0;
      s.swing.v += 1.5 * move;
      s.shake.v += 5 * move;
      hit("paper", { size: 0.9, gain: 0.35 });
      whoosh(400, 900, 0.45, 0.07);
      act();
    }
    const t = time - s.at;
    while (s.lit < SPARKS.length && t > 0.15 + s.lit * 0.16) hit("bell", { size: [0.75, 0.6, 0.67, 0.5, 0.56, 0.45][s.lit++], gain: 0.2 });
    s.sparks.forEach((g, i) => {
      const from = 0.15 + i * 0.16;
      const k = ease(from, from + 0.16, t) * (1 - ease(from + 0.6, from + 1, t));
      g.visible = k > 0.02;
      g.scale.setScalar(Math.max(0.01, k));
      g.rotation.z = (t - from) * 0.9 * move;
    });
    const a = s.swing.to(0, dt);
    s.hang.rotation.z = a * 0.85 + Math.sin(time * 0.95) * 0.03 * idle;
    s.hang.rotation.y = Math.sin(time * 0.5) * 0.2 * idle + pointer.x * 0.3 + a * 0.4;
    s.sprigs.forEach(({ g, lean, sway }, i) => (g.rotation.z = lean + sway.to(-s.swing.v * 0.12, dt) + Math.sin(time * 1.2 + i) * 0.02 * idle));
    const k = s.shake.to(0, dt);
    s.wings.forEach(({ g, s: side }) => (g.rotation.z = side * (0.04 + k * 0.4)));
    s.tails.forEach(({ g, s: side }) => (g.rotation.z = side * (0.62 + k * 0.3) - a * 0.3));
    return t < 2.6 || Math.abs(s.swing.v) > 0.03;
  },
});

export function Mistletoe(props: ToyProps) {
  return <Toy def={mistletoe} label="Mistletoe. Tap to swing it." {...props} />;
}
