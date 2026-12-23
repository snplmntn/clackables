"use client";

import * as THREE from "three";
import { ball, box, puck, rod, slab, turned } from "./engine/geo";
import { clamp, follow, Spring, track } from "./engine/motion";
import { createDots, createFlame } from "./engine/particles";
import { drone, hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const W = 3.3;
const D = 0.9;
const TOP = 2.55; // where the mantel sits
const ROWS = 9;
const GAP = 0.82; // half the width of the opening
const ARCH = 1.0; // where its curve begins
const RUN = 5; // seconds it roars for

export const fireplace = defineToy({
  view: { at: [0, 1.76, 0], from: [1.3, 1.1, 6], w: 4.55, h: 4.2 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main", 0);
    const cream = kit.ink("cream");
    const black = kit.ink("black");
    const place = kit.joint(kit.root);
    // the mortar: a wall with an arched opening, and dark brick behind it
    const wall = new THREE.Shape().moveTo(-W / 2, 0.16).lineTo(-GAP, 0.16).lineTo(-GAP, ARCH).absarc(0, ARCH, GAP, Math.PI, 0, true).lineTo(GAP, 0.16).lineTo(W / 2, 0.16).lineTo(W / 2, TOP).lineTo(-W / 2, TOP).lineTo(-W / 2, 0.16);
    kit.add(place, slab(wall, D, 0.02), cream);
    kit.add(place, box(GAP * 2 + 0.2, 1.95, 0.06, 0.02), kit.glow("#1b1b20"), { at: [0, 1, -D / 2 + 0.06], line: false });
    // bricks, laid in a running bond on the front and the sides, stopping at the arch
    const bricks: [number, number, number, number, number][] = [];
    const tall = (TOP - 0.2) / ROWS;
    for (let r = 0; r < ROWS; r++) {
      const y = 0.18 + (r + 0.5) * tall;
      const reach = y < ARCH ? GAP + 0.24 : y < ARCH + GAP + 0.24 ? Math.sqrt((GAP + 0.24) ** 2 - (y - ARCH) ** 2) : 0;
      const unit = W / 6;
      for (let c = -1; c < 7; c++) {
        let [a, b] = [-W / 2 + (c + (r % 2 ? 0.5 : 0)) * unit, 0];
        b = a + unit;
        a = Math.max(a, -W / 2);
        b = Math.min(b, W / 2);
        for (const [p, q] of reach ? [[a, Math.min(b, -reach)], [Math.max(a, reach), b]] : [[a, b]]) if (q - p > 0.1) bricks.push([(p + q) / 2, y, D / 2, q - p - 0.05, 0]);
      }
      for (const s of [1, -1]) for (const k of [0, 1]) bricks.push([s * (W / 2), y, r % 2 ? (k ? 0.18 : -0.3) : k ? 0.3 : -0.18, (r % 2 === k ? 0.28 : 0.56) - 0.05, 1]);
    }
    const laid = kit.many(place, box(1, 1, 1, 0.06), main, bricks.length, false);
    const m = new THREE.Matrix4();
    bricks.forEach(([x, y, z, w, side], i) => laid.setMatrixAt(i, m.makeScale(side ? 0.1 : w, tall - 0.05, side ? w : 0.1).setPosition(x, y, z)));
    // the arch's own ring of bricks
    const wedges = 13;
    const ring = kit.many(place, box(0.2, 0.2, 0.14, 0.04), black, wedges);
    for (let i = 0; i < wedges; i++) {
      const a = (i / (wedges - 1)) * Math.PI;
      ring.setMatrixAt(i, m.makeRotationZ(a).setPosition(Math.cos(a) * (GAP + 0.1), ARCH + Math.sin(a) * (GAP + 0.1), D / 2 + 0.02));
    }
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) kit.add(place, box(0.2, 0.19, 0.14, 0.04), black, { at: [s * (GAP + 0.1), 0.28 + i * 0.2, D / 2 + 0.02] });
    kit.add(place, box(W + 0.5, 0.18, D + 0.75, 0.07), cream, { at: [0, 0.09, 0.2] });
    kit.add(place, box(W + 0.2, 0.14, D + 0.2, 0.05), cream, { at: [0, TOP + 0.02, 0.05] });
    kit.add(place, box(W + 0.55, 0.2, D + 0.42, 0.07), cream, { at: [0, TOP + 0.18, 0.08] });

    // on the mantel: two little trees and a candle
    const green = kit.ink("#1c8a4d", 0);
    for (const [x, k] of [[-1.25, 1], [1.25, 0.82]]) {
      kit.add(place, turned([[0, 0], [0.07, 0], [0.07, 0.12], [0.27, 0.12], [0.16, 0.34], [0.21, 0.34], [0.1, 0.56], [0.14, 0.56], [0, 0.86]], 0.03, 32), green, { at: [x, TOP + 0.28, 0.1], scale: k });
      kit.add(place, ball(0.055, 14), kit.ink("yellow"), { at: [x, TOP + 0.28 + 0.86 * k, 0.1] });
    }
    // logs on a grate
    for (const x of [-0.42, 0.42]) kit.add(place, rod([[x, 0.2, 0.3], [x, 0.32, 0.36], [x, 0.32, -0.3]], 0.035), black);
    const wood = kit.ink("brown", 0);
    for (const [y, z, a] of [[0.44, 0.2, 0.05], [0.44, -0.08, -0.06], [0.64, 0.06, 0.16]]) {
      kit.add(place, rod([[-0.55, 0, 0], [0.55, 0, 0]], 0.115, false), wood, { at: [0, y, z], rot: [0, a * 1.5, a] });
      for (const s of [1, -1]) kit.add(place, puck(0.115, 0.03, 0.01), kit.ink("#e9cfa4", 0), { at: [Math.cos(a) * s * 0.55, y + Math.sin(a) * s * 0.55, z - Math.sin(a * 1.5) * s * 0.55], rot: [0, 0, Math.PI / 2 + a] });
    }
    const flames = [[-0.36, 0.2, 0.85], [0.36, 0.2, 0.8], [0, 0.27, 1.25]].map(([x, r, l], i) => {
      const f = createFlame(kit, place, r, l);
      f.joint.position.set(x, 0.62, 0.12 + i * 0.05);
      f.joint.rotation.z = Math.PI;
      return f;
    });
    kit.ground(0);
    return { place, flames, sparks: createDots(kit, "#ffb11a", 60, 0.09), at: -1e3, heat: 0.45, next: 0, shed: 0, roar: drone("rumble"), thump: new Spring(0, 200, 10), p: new THREE.Vector3(), v: new THREE.Vector3() };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    if (tap) {
      s.at = time;
      s.next = 0;
      whoosh(300, 1100, 0.6, 0.16);
      hit("wood", { size: 1.3, gain: 0.5 });
      s.thump.v += reduced ? 0 : 2;
      if (!reduced) for (let i = 0; i < 18; i++) s.sparks.emit(s.p.set((i / 17 - 0.5) * 0.9, 0.75, 0.35), s.v.set((i / 17 - 0.5) * 1.1, 1.2 + (i % 4) * 0.35, 0.3), 0.5 + (i % 3) * 0.15);
      act();
    }
    // how high the fire is set: false or 0 puts it out
    const base = typeof props.value === "number" ? clamp(props.value) * 0.8 : props.value === false ? 0 : 0.45;
    const t = time - s.at;
    const live = t < RUN;
    const goal = live ? Math.max(base, track(t, [[0, 0.1], [0.12, 0.15], [0.45, 1.08], [0.9, 0.85], [3.6, 0.8], [RUN, 0.45]])) : base;
    s.heat = follow(s.heat, goal, 14, dt);
    s.roar.set(live ? clamp(s.heat - 0.4) * 0.35 * (1 - clamp(t - RUN + 1)) : 0);
    if (live && t > s.next && t > 0.3) {
      s.next = t + 0.07 + Math.random() * 0.28;
      hit(Math.random() < 0.6 ? "snap" : "tick", { size: 0.8 + Math.random() * 0.9, gain: 0.12 + Math.random() * 0.22 });
    }
    s.flames.forEach((f, i) => f.burn(s.heat * (0.94 + 0.08 * Math.sin(time * (5 + i) + i)), (time * (idle * 0.35 + (live ? 0.15 : 0)) + i * 0.7)));
    if (!reduced && s.heat > 0.3) for (s.shed += dt * (1.5 + (live ? 12 : 0)); s.shed > 1; s.shed--) s.sparks.emit(s.p.set((Math.random() - 0.5) * 0.8, 0.8, 0.3), s.v.set((Math.random() - 0.5) * 0.3, 0.7 + Math.random() * 0.5, 0.05), 0.5 + Math.random() * 0.3);
    s.sparks.step(dt);
    const k = s.thump.to(0, dt);
    s.place.scale.set(1 - k * 0.012, 1 + k * 0.02, 1);
    s.place.rotation.y = pointer.x * 0.15 + Math.sin(time * 0.4) * 0.05 * idle;
    return live;
  },
  stop: (s) => s.roar.stop(),
});

export function Fireplace(props: ToyProps) {
  return <Toy def={fireplace} label="Fireplace. Tap to stoke the fire." {...props} />;
}
