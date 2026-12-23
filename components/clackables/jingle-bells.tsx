"use client";

import * as THREE from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ball, donut, pod, rod, slab, turned } from "./engine/geo";
import { ease, Spring } from "./engine/motion";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const R = 0.82;
const RUN = 1.5; // seconds of shaking
// one bell each way of the shake, brightest first
const RING = [0.5, 0.6, 0.45, 0.54, 0.5, 0.6, 0.45, 0.54, 0.4, 0.5];

function loop() {
  const s = new THREE.Shape().moveTo(0, -0.1).bezierCurveTo(0.35, -0.2, 0.75, -0.5, 1.05, -0.38).bezierCurveTo(1.3, -0.25, 1.28, 0.55, 1.0, 0.6).bezierCurveTo(0.7, 0.62, 0.35, 0.22, 0, 0.1).lineTo(0, -0.1);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.12, bevelOffset: -0.07, bevelSegments: 5, curveSegments: 16 });
  return toCreasedNormals(g.translate(0, 0, -0.06), 0.9);
}
const tail = () => slab(new THREE.Shape().moveTo(-0.14, 0).lineTo(0.14, 0).bezierCurveTo(0.22, -0.4, 0.22, -0.6, 0.3, -1.1).lineTo(0.04, -0.93).lineTo(-0.22, -1.14).bezierCurveTo(-0.18, -0.6, -0.18, -0.4, -0.14, 0), 0.12, 0.035);

export const jingleBells = defineToy({
  view: { at: [0, 0.12, 0], from: [0.5, 0.5, 6], w: 4.75, h: 4.83 },
  drag: "turn",
  main: "yellow",
  build(kit) {
    const main = kit.ink("main");
    const gold = kit.ink("yellow");
    const dark = kit.glow("#1b1b20");
    const hang = kit.joint(kit.root, [0, 1.1, 0]);
    const bells = [1, -1].map((s) => {
      const arm = kit.joint(hang, [s * 0.1, -0.02, s * 0.03], [0, 0, s * 0.62]);
      kit.add(arm, rod([[0, 0, 0], [s * 0.03, -0.4, 0], [0, -0.86, 0]], 0.055), main);
      // turned a little towards us, so the slots underneath can be seen
      const bell = kit.joint(arm, [0, -0.98, 0], [-0.95, s * 0.2, 0]);
      kit.add(bell, donut(0.13, 0.045), gold, { at: [0, 0.04, 0] });
      kit.add(bell, turned([[0, -0.12], [0.26, -0.16], [0.2, -0.04], [0, -0.02]], 0.03, 30), gold);
      kit.add(bell, ball(R, 60), gold, { at: [0, -R - 0.08, 0] });
      const body = kit.joint(bell, [0, -R - 0.08, 0]);
      kit.add(body, turned([[R - 0.06, -0.07], [R + 0.055, -0.07], [R + 0.055, 0.07], [R - 0.06, 0.07]], 0.03, 72), gold);
      for (const y of [0.34, 0.44]) kit.add(body, donut(Math.sqrt(R * R - y * y) + 0.004, 0.018), kit.ink("cream"), { at: [0, y, 0], rot: [Math.PI / 2, 0, 0], line: false });
      // the cross-shaped sound slots, a round hole at the end of each
      for (let i = 0; i < 4; i++) {
        const turn = (i * Math.PI) / 2;
        const at = (a: number) => [Math.sin(turn) * Math.sin(a) * (R + 0.003), -Math.cos(a) * (R + 0.003), Math.cos(turn) * Math.sin(a) * (R + 0.003)] as const;
        kit.add(body, rod(Array.from({ length: 9 }, (_, k) => at((k / 8) * 0.95)), 0.042), dark, { line: false });
        kit.add(body, ball(0.115, 20), dark, { at: at(0.98), line: false });
      }
      return { s, arm, bell, swing: new Spring(0, 85, 3.4) };
    });
    // holly behind the bow
    const leaf = new THREE.Shape().moveTo(0, 0);
    const edge = [[0.2, 0.12], [0.3, 0.32], [0.52, 0.17], [0.66, 0.31], [0.84, 0.13], [1.12, 0]];
    for (const [x, y] of edge) leaf.quadraticCurveTo(x - 0.08, y * 0.45, x, y);
    for (const [x, y] of [...edge].reverse().slice(1)) leaf.quadraticCurveTo(x + 0.1, -y * 0.45, x, -y);
    leaf.quadraticCurveTo(0.1, -0.06, 0, 0);
    for (const s of [1, -1]) {
      const g = kit.joint(hang, [s * 0.1, 0.1, -0.12], [0, 0, s > 0 ? 1.08 : Math.PI - 1.08]);
      g.scale.setScalar(1.22);
      kit.add(g, slab(leaf, 0.09, 0.03), kit.ink("#1c8a4d"));
      kit.add(g, rod([[0.1, 0, 0.05], [0.9, 0, 0.05]], 0.02, false), kit.ink("#2fa862"), { line: false });
    }
    const bow = kit.joint(hang, [0, 0, 0.18]);
    const wings = [1, -1].map((s) => {
      const g = kit.joint(bow);
      const flip = kit.joint(g, [0, 0, 0], [0, s > 0 ? 0 : Math.PI, 0]);
      kit.add(flip, loop(), main);
      for (const y of [-0.05, 0.07]) for (const z of [0.185, -0.185]) kit.add(flip, rod([[0.17, y, z * 0.95], [0.42, y * 2.6, z], [0.64, y * 3.6, z * 0.97]], 0.019), kit.ink("black"), { line: false });
      return { g, s };
    });
    const tails = [1, -1].map((s) => {
      const g = kit.joint(bow, [s * 0.05, -0.05, 0.02], [0, 0, s * 0.2]);
      kit.add(g, tail(), main, { scale: 0.9 });
      return { g, s };
    });
    kit.add(bow, pod(0.21, 0.23, 0.21, 0.75), main, { at: [0, 0, 0.07] });
    kit.ground(-2.05);
    return { hang, bells, wings, tails, at: -10, rung: 99, shake: new Spring(0, 200, 5) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const move = reduced ? 0 : 1;
    if (tap) {
      s.at = time;
      s.rung = 0;
      s.shake.v += 5 * move;
      act();
    }
    const t = time - s.at;
    const force = t < RUN ? (1 - ease(RUN * 0.6, RUN, t)) * move : 0;
    while (s.rung < RING.length && t > s.rung * 0.14) {
      hit("bell", { size: RING[s.rung], gain: 0.34 - s.rung * 0.018 });
      hit("coin", { size: 0.8, gain: 0.07 });
      s.rung++;
    }
    const beat = Math.sin((t / 0.28) * Math.PI * 2);
    s.hang.rotation.z = beat * 0.1 * force + Math.sin(time * 0.9) * 0.015 * idle;
    s.hang.position.y = 1.1 + Math.abs(beat) * 0.07 * force;
    s.bells.forEach(({ s: side, arm, bell, swing }) => {
      const a = swing.to(beat * 0.5 * force, dt);
      // they knock together in the middle and never pass through each other
      arm.rotation.z = side * Math.max(0.56, 0.62 + side * a * 0.55) + Math.sin(time * 1.1 + side) * 0.02 * idle;
      bell.rotation.x = -0.95 + Math.abs(a) * 0.35;
      bell.rotation.y = side * 0.2 + a * 0.5;
    });
    const k = s.shake.to(0, dt);
    s.wings.forEach(({ g, s: side }) => (g.rotation.z = side * (0.02 + k * 0.4)));
    s.tails.forEach(({ g, s: side }) => (g.rotation.z = side * (0.2 + Math.abs(k) * 0.5) - s.hang.rotation.z));
    s.hang.rotation.y = Math.sin(time * 0.5) * 0.12 * idle + pointer.x * 0.25;
    return t < RUN + 1.2 || !s.shake.resting;
  },
});

export function JingleBells(props: ToyProps) {
  return <Toy def={jingleBells} label="Jingle bells. Tap to shake them." {...props} />;
}
