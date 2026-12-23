"use client";

import * as THREE from "three";
import { box, slab, starShape, turned } from "./engine/geo";
import { ease, Spring } from "./engine/motion";
import { createDots } from "./engine/particles";
import { createPrint, words } from "./engine/print";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const R = 0.56;
const SNAP = 0.42; // seconds of pulling before it goes
const SHUT = 2.7; // when the halves come back together
const APART = 0.42;

/** Pleats that deepen from `from` to `to` along the tube. */
function pleated(g: THREE.BufferGeometry, from: number, to: number, deep: number) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 + deep * ease(from, to, p.getY(i)) * Math.cos(Math.atan2(p.getZ(i), p.getX(i)) * 12);
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}

export const christmasCracker = defineToy({
  view: { at: [0.1, 0.1, 0], from: [0.9, 1.1, 6], w: 5.6, h: 4.2 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const gold = kit.ink("yellow");
    const cream = kit.ink("cream");
    const all = kit.joint(kit.root, [0, 0, 0], [0, 0, 0.34]);
    const halves = [1, -1].map((s) => {
      const half = kit.joint(all);
      // built standing up, then laid along the cracker
      const g = kit.joint(half, [0, 0, 0], [0, 0, s * -Math.PI / 2]);
      kit.add(g, turned([[R - 0.05, 0], [R, 0], [R, 0.98], [0.36, 1.12], [0.19, 1.2], [0.19, 1.28]], 0.07, 96), main);
      kit.add(g, pleated(turned([[0.19, 1.24], [0.24, 1.3], [0.45, 1.52], [0.56, 2.18], [0.5, 2.18], [0.39, 1.54], [0.12, 1.36]], 0.05, 144), 1.2, 2.18, 0.07), main);
      kit.add(g, turned([[0, 0.02], [R - 0.05, 0.02], [R - 0.05, 0.04], [0, 0.04]], 0), kit.glow("#1b1b20"), { line: false });
      kit.add(g, turned([[R - 0.1, 0.62], [R + 0.03, 0.62], [R + 0.03, 0.84], [R - 0.1, 0.84]], 0.02, 72), gold);
      kit.add(g, turned([[R - 0.1, 0.02], [R + 0.025, 0.02], [R + 0.025, 0.46], [R - 0.1, 0.46]], 0.02, 72), cream);
      kit.add(g, turned([[0.1, 1.15], [0.26, 1.15], [0.28, 1.22], [0.26, 1.29], [0.1, 1.29]], 0.03, 40), gold);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        kit.add(g, slab(starShape(0.13, 0.5), 0.05, 0.012), main, { at: [Math.sin(a) * (R + 0.03), 0.24, Math.cos(a) * (R + 0.03)], rot: [0, a, 0], line: false });
      }
      return { s, half };
    });
    // the slip of paper inside
    const slip = kit.joint(kit.root, [0, 0, 0.1]);
    kit.add(slip, box(1.9, 0.62, 0.04, 0.015), cream);
    const print = createPrint(slip, { w: 1.8, h: 0.54, at: [0, 0, 0.03], px: 768 });
    kit.ground(-1.6);
    return { all, halves, slip, print, at: -10, stage: 3, apart: new Spring(0, 260, 13), rise: new Spring(0, 80, 9), kick: new Spring(0, 160, 8), bits: [createDots(kit, { main: "#e0151d" }, 40, 0.24), createDots(kit, "#ffc21a", 40, 0.24), createDots(kit, "#2fa862", 40, 0.24)] };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const move = reduced ? 0 : 1;
    const text = props.text?.trim() || "Merry Christmas!";
    s.print.show(text, words(text, { lines: text.length > 18 ? 2 : 1, weight: 700, pad: 0.16 }));
    if (tap && s.stage === 3) {
      s.at = time;
      s.stage = 0;
      hit("paper", { gain: 0.6, size: 1.2 });
      whoosh(300, 900, SNAP, 0.08);
    }
    const t = time - s.at;
    if (s.stage === 0 && t > SNAP) {
      s.stage = 1;
      hit("snap", { size: 1.4, gain: 1 });
      hit("pop", { size: 1.5, gain: 0.8 });
      [0.25, 0.36, 0.47].forEach((delay, i) => hit("bell", { size: [1, 0.8, 0.67][i], gain: 0.2, delay }));
      s.kick.v += 4 * move;
      act();
      if (!reduced)
        for (let i = 0; i < 90; i++) {
          const a = i * 2.4;
          const out = 0.6 + (i % 7) * 0.32;
          s.bits[i % 3].emit(new THREE.Vector3(0, 0.1, 0), new THREE.Vector3(Math.cos(a) * out, 1.6 + (i % 5) * 0.55, Math.sin(a) * out * 0.7), 0.8 + (i % 5) * 0.12);
        }
    }
    if (s.stage === 1 && t > SHUT) {
      s.stage = 2;
      hit("paper", { gain: 0.3 });
    }
    const open = s.stage === 1;
    const pull = s.stage === 0 ? 0.1 * ease(0, SNAP, t) : open ? 1 : 0;
    let x = s.apart.to(pull, dt);
    if (x < 0) {
      x = s.apart.x = 0;
      s.apart.v = 0;
    }
    if (s.stage === 2 && x < 0.02) {
      s.stage = 3;
      hit("rubber", { size: 0.8, gain: 0.5 });
      s.kick.v -= 2 * move;
    }
    const tense = s.stage === 0 ? Math.sin(time * 80) * 0.02 * ease(0.1, SNAP, t) * move : 0;
    s.halves.forEach(({ s: side, half }) => {
      half.position.x = side * x * APART * (reduced ? 0.7 : 1);
      half.rotation.set(tense * 2 * side, 0, side * x * -0.12 + tense);
    });
    const k = s.kick.to(0, dt);
    s.all.rotation.z = 0.34 + k * 0.05;
    s.all.position.y = k * 0.08 + Math.sin(time * 1.3) * 0.04 * idle;
    s.all.rotation.y = pointer.x * 0.2 + Math.sin(time * 0.5) * 0.08 * idle;
    // the slip pops up out of the gap to be read
    const r = s.rise.to(open && t < SHUT - 0.35 ? 1 : 0, dt);
    s.slip.visible = r > 0.03;
    s.slip.position.set(r * -0.5, r * 1.32, 0.1 + r * 0.55);
    s.slip.scale.setScalar(Math.max(0.01, 0.15 + r * 0.95));
    s.slip.rotation.z = (1 - r) * 0.9 - 0.04 + Math.sin(time * 2) * 0.02 * idle;
    const loose = s.bits.map((b) => b.step(dt, 5)).some(Boolean);
    return s.stage < 3 || loose || !s.kick.resting;
  },
});

export function ChristmasCracker(props: ToyProps) {
  return <Toy def={christmasCracker} label="Christmas cracker. Tap to pull it." {...props} />;
}
