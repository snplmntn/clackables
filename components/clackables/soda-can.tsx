"use client";

import * as THREE from "three";
import { ball, puck, ring, slab, turned } from "./engine/geo";
import { ease, seeded, Spring } from "./engine/motion";
import { createDots } from "./engine/particles";
import { createPrint, words } from "./engine/print";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const R = 1.02;
const TOP = 3.5;
const STAY = 2.1; // seconds it stands open
const m = new THREE.Matrix4();

/** A bright wave printed round the can, a hair proud of the metal. */
function wave(low: number, high: number, lift: number, off: number) {
  const n = 120;
  const p: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const bend = Math.sin(a + off) * 0.26;
    for (const y of [low + bend, high + bend]) p.push(Math.sin(a) * (R + lift), y, Math.cos(a) * (R + lift));
    if (i < n) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export const sodaCan = defineToy({
  view: { at: [0, 2.0, 0], from: [0.9, 2.2, 5], w: 3.7, h: 4.75 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const steel = kit.ink("steel");
    const cream = kit.ink("cream");
    const can = kit.joint(kit.root);
    kit.add(can, turned([[0, 0.06], [0.7, 0.06], [0.76, 0], [0.84, 0], [0.98, 0.2], [0.98, 0.26], [0, 0.26]], 0.03, 64), steel);
    kit.add(can, turned([[0.97, 0.22], [R, 0.32], [R, 2.98], [0.86, 3.3], [0.8, 3.32]], 0.09, 72), main);
    kit.add(can, wave(0.5, 0.82, 0.006, 0.6), cream, { line: false });
    kit.add(can, wave(0.92, 0.99, 0.006, 0.6), cream, { line: false });
    // rolled rim round a sunk lid
    kit.add(can, turned([[0.84, 3.26], [0.92, 3.42], [0.9, TOP], [0.8, TOP], [0.77, 3.38], [0.72, 3.32], [0, 3.32]], 0.03, 64), steel);
    const mouth = kit.joint(can, [0, 3.33, 0.38]);
    kit.add(mouth, puck(0.24, 0.03, 0.008), kit.ink("#17171b", 0), { scale: [1.15, 1, 0.95], line: false });
    const seal = kit.joint(can, [0, 3.34, 0.38]);
    kit.add(seal, ring(0.23, 0.26, 0.03, 0.008), kit.ink("black"), { scale: [1.15, 1, 0.95], line: false });
    // the tab: a loop riveted in the middle
    const tab = kit.joint(can, [0, 3.38, 0.02]);
    const loop = new THREE.Shape().absellipse(0, 0, 0.23, 0.36, 0, Math.PI * 2, false, 0) as THREE.Shape;
    loop.holes.push(new THREE.Path().absellipse(0, 0.1, 0.13, 0.17, 0, Math.PI * 2, true, 0) as THREE.Path);
    kit.add(tab, slab(loop, 0.07, 0.022), kit.ink("cream"), { at: [0, 0.04, -0.14], rot: [-Math.PI / 2, 0, 0] });
    kit.add(can, puck(0.075, 0.08, 0.025), steel, { at: [0, 3.43, 0.08] });
    const label = createPrint(can, { w: 1.86, h: 1.05, at: [0, 2.08, R + 0.012], px: 768, curve: R + 0.012 });
    // it has just come out of the fridge
    const rnd = seeded(21);
    const beads = kit.many(can, ball(0.045, 12), kit.ink("#ffffff"), 26);
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4 + rnd() * 0.5;
      const k = 0.5 + rnd() * 0.8;
      const y = 1.05 + rnd() * 1.85;
      const front = Math.cos(a) > 0.45 && y > 1.5 && y < 2.65; // clear of the words
      beads.setMatrixAt(i, m.compose(new THREE.Vector3(Math.sin(a) * R, front ? 1.18 + rnd() * 0.2 : y, Math.cos(a) * R), new THREE.Quaternion(), new THREE.Vector3(k, k * 1.25, k)));
    }
    const foam = kit.many(can, ball(1, 18), cream, 14);
    kit.ground(0);
    return { can, mouth, tab, label, foam, rnd, drops: createDots(kit, { main: "#ff8a5c" }, 220, 0.45), at: -10, open: false, cracked: false, shed: 0, lever: new Spring(0, 260, 13), jolt: new Spring(0, 200, 9) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const text = props.text?.trim() || "Fizz";
    s.label.show(text, words(text, { color: "#fff4dc", weight: 900, lines: 2, pad: 0.02 }));
    if (tap) {
      Object.assign(s, { at: time, open: true, cracked: false });
      hit("tick", { size: 1, gain: 0.5 });
      act();
    }
    const t = time - s.at;
    if (s.open && !s.cracked && t > 0.14) {
      s.cracked = true;
      hit("snap", { size: 0.85, gain: 0.9 });
      hit("metal", { size: 0.8, gain: 0.25, delay: 0.02 });
      whoosh(5200, 2600, 1.3, 0.16);
      s.jolt.v += reduced ? 0 : 2.6;
      s.shed = 0;
    }
    if (s.open && t > STAY) {
      s.open = false;
      hit("latch", { size: 0.8, gain: 0.35 });
    }
    const pull = s.lever.to(s.open ? (t < 0.5 ? 1 : 0.2) : 0, dt);
    s.tab.rotation.x = pull * 1.05;
    s.mouth.visible = s.open && s.cracked;
    const spray = s.cracked && s.open ? 1 - ease(0.15, 0.95, t) : 0;
    s.can.updateWorldMatrix(true, false);
    if (spray > 0 && !reduced) {
      s.shed += dt * 170 * spray;
      for (; s.shed > 1; s.shed--) {
        const p = new THREE.Vector3((s.rnd() - 0.5) * 0.3, 3.45, 0.38 + (s.rnd() - 0.5) * 0.2).applyMatrix4(s.can.matrixWorld);
        s.drops.emit(p, new THREE.Vector3((s.rnd() - 0.5) * 2.2, 1.6 + s.rnd() * 2.6 * spray, 0.5 + (s.rnd() - 0.3) * 1.6), 0.45 + s.rnd() * 0.5);
      }
    }
    // foam wells up over the mouth and sinks back
    const well = s.cracked ? ease(0.18, 0.6, t) * (1 - ease(1.2, STAY, t)) : 0;
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4;
      const d = Math.sqrt(i / 14) * 0.32;
      const k = Math.max(0.0005, well * (0.17 - d * 0.15) * (1 + Math.sin(time * 7 + i * 2) * 0.08));
      s.foam.setMatrixAt(i, m.makeScale(k, k, k).setPosition(Math.sin(a) * d * 1.1, well > 0.02 ? 3.36 + well * (0.16 - d * 0.2) : -999, 0.4 + Math.cos(a) * d));
    }
    s.foam.instanceMatrix.needsUpdate = true;
    const j = s.jolt.to(0, dt);
    s.can.scale.set(1 - j * 0.025, 1 + j * 0.03, 1 - j * 0.025);
    s.can.rotation.set(0, Math.sin(time * 0.5) * 0.1 * idle + pointer.x * 0.25, Math.sin(time * 38) * 0.012 * spray * idle);
    return s.drops.step(dt, 7) || s.open || !s.lever.resting || !s.jolt.resting;
  },
});

export function SodaCan(props: ToyProps) {
  return <Toy def={sodaCan} label="Soda can. Tap to crack it open." {...props} />;
}
