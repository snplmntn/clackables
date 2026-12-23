"use client";

import * as THREE from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ball, donut, pod, rod, slab } from "./engine/geo";
import { ease, seeded, Spring, type Vec3 } from "./engine/motion";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const R = 1.36;
const LEAVES = 150;
const BERRIES = 6; // clusters of three
const NOTES = [1, 0.89, 0.75, 0.67, 0.6, 0.5];

/** Half a bow: a plump loop of ribbon lying out along +X. */
function loop() {
  const s = new THREE.Shape().moveTo(0, -0.09).bezierCurveTo(0.35, -0.2, 0.7, -0.52, 0.98, -0.44).bezierCurveTo(1.22, -0.36, 1.22, 0.42, 0.98, 0.5).bezierCurveTo(0.7, 0.58, 0.35, 0.2, 0, 0.09).lineTo(0, -0.09);
  const r = 0.12;
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelOffset: -r * 0.6, bevelSegments: 5, curveSegments: 16 });
  return toCreasedNormals(g.translate(0, 0, -0.06), 0.9);
}
const tail = () => slab(new THREE.Shape().moveTo(-0.13, 0).lineTo(0.13, 0).bezierCurveTo(0.2, -0.4, 0.2, -0.6, 0.27, -1.02).lineTo(0.03, -0.86).lineTo(-0.2, -1.06).bezierCurveTo(-0.16, -0.6, -0.16, -0.4, -0.13, 0), 0.12, 0.035);

export const wreath = defineToy({
  view: { at: [0, -0.22, 0], from: [0.6, 0.7, 6], w: 4.5, h: 4.75 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const ringed = kit.joint(kit.root);
    kit.add(ringed, donut(R, 0.24), kit.ink("#14683a", 0), { line: false });
    // leaves laid like shingles, all sweeping the same way round
    const rnd = seeded(7);
    const [m, turn, up, spot, size] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0), new THREE.Vector3(), new THREE.Vector3()];
    const greens = ["#1c8a4d", "#2fa862"] as const;
    const beds = greens.map((c) => kit.many(ringed, pod(0.13, 0.34, 0.07, 0.95).translate(0, 0.2, 0), kit.ink(c, 0.5), LEAVES / 2));
    for (let i = 0; i < LEAVES; i++) {
      const a = (i / LEAVES) * Math.PI * 2;
      const round = i * 2.4; // which side of the ring it grows from
      const [out, z] = [Math.cos(round), Math.sin(round)];
      const along = new THREE.Vector3(-Math.sin(a), Math.cos(a), 0);
      const from = new THREE.Vector3(Math.cos(a) * out, Math.sin(a) * out, z);
      spot.set(Math.cos(a) * R, Math.sin(a) * R, 0).addScaledVector(from, 0.2);
      turn.setFromUnitVectors(up, along.multiplyScalar(0.85).addScaledVector(from, 0.75).normalize());
      beds[i % 2].setMatrixAt(i >> 1, m.compose(spot, turn, size.setScalar(0.9 + rnd() * 0.3)));
    }
    const clusters = Array.from({ length: BERRIES }, (_, i) => {
      const a = -Math.PI / 2 + 1.2 + (i / (BERRIES - 1)) * (Math.PI * 2 - 2.4);
      const g = kit.joint(ringed, [Math.cos(a) * R, Math.sin(a) * R, 0.5]);
      const at = [0, 1, 2].map((k): Vec3 => [Math.cos(k * 2.09 + i) * 0.13, Math.sin(k * 2.09 + i) * 0.13, k * 0.02]);
      at.forEach((p) => kit.add(g, ball(0.15, 24), main, { at: p }));
      // the same berries alight
      const lit = kit.joint(g);
      const mat = new THREE.MeshBasicMaterial();
      kit.tint(mat.color, "#ff3b40");
      at.forEach((p) => kit.add(lit, ball(0.166, 24), mat, { at: p }));
      at.forEach((p) => kit.add(lit, ball(0.05, 12), kit.glow("#ffffff"), { at: [p[0] - 0.03, p[1] + 0.04, p[2] + 0.14], line: false }));
      return { g, lit, pop: new Spring(1, 200, 8) };
    });
    const bow = kit.joint(ringed, [0, -R + 0.06, 0.52]);
    const wings = [1, -1].map((s) => {
      const g = kit.joint(bow, [0, 0, 0], [0, 0, s * 0.12]);
      const flip = kit.joint(g, [0, 0, 0], [0, s > 0 ? 0 : Math.PI, 0]);
      kit.add(flip, loop(), main);
      for (const y of [-0.05, 0.06]) for (const z of [0.19, -0.19]) kit.add(flip, rod([[0.16, y, z * 0.95], [0.4, y * 2.6, z], [0.6, y * 3.6, z * 0.97]], 0.018), kit.ink("black"), { line: false });
      return { g, s };
    });
    const tails = [1, -1].map((s) => {
      const g = kit.joint(bow, [s * 0.06, -0.05, -0.04], [0, 0, s * 0.42]);
      kit.add(g, tail(), main);
      return { g, s };
    });
    kit.add(bow, pod(0.2, 0.22, 0.2, 0.75), main, { at: [0, 0, 0.06] });
    kit.ground(-2.32);
    return { ringed, clusters, bow, wings, tails, at: -10, lit: 99, shake: new Spring(0, 260, 6), sway: new Spring(0, 45, 3) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const move = reduced ? 0 : 1;
    if (tap) {
      s.at = time;
      s.lit = 0;
      s.shake.v += 9 * move;
      s.sway.v += 0.9 * move;
      hit("paper", { gain: 0.5 });
      act();
    }
    const t = time - s.at;
    // the berries light one after another round the ring, then cool together
    while (s.lit < BERRIES && t > 0.15 + s.lit * 0.12) {
      hit("bell", { size: NOTES[s.lit], gain: 0.28 });
      s.clusters[s.lit++].pop.v += 4 * move;
    }
    s.clusters.forEach(({ g, lit, pop }, i) => {
      g.scale.setScalar(pop.to(1, dt));
      const glow = ease(0.15 + i * 0.12, 0.22 + i * 0.12, t) * (1 - ease(2.6, 3.1, t));
      lit.visible = glow > 0.05;
      lit.scale.setScalar(0.88 + 0.12 * glow);
    });
    const k = s.shake.to(0, dt);
    s.wings.forEach(({ g, s: side }) => (g.rotation.z = side * (0.12 + k * 0.32 + Math.sin(time * 1.3) * 0.02 * idle)));
    s.tails.forEach(({ g, s: side }) => (g.rotation.z = side * (0.42 - k * 0.3) + Math.sin(time * 1.1 + side) * 0.03 * idle));
    s.bow.scale.setScalar(1 + Math.abs(k) * 0.12);
    s.ringed.rotation.z = s.sway.to(0, dt) * 0.4;
    s.ringed.rotation.y = Math.sin(time * 0.5) * 0.12 * idle + pointer.x * 0.25;
    return t < 3.2 || !s.shake.resting;
  },
});

export function Wreath(props: ToyProps) {
  return <Toy def={wreath} label="Christmas wreath. Tap to shake its bow and light the berries." {...props} />;
}
