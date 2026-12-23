"use client";

import * as THREE from "three";
import { ball, box, donut, plate, puck, ring, turned } from "./engine/geo";
import { clamp, ease, follow, seeded, Spring } from "./engine/motion";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const R = 1.18;
const FLOOR = 0.62; // inside of the glass
const FILL = 1.62; // depth of the liquid
const TOP = 3.55;
const FIZZ = 2.4; // seconds it bubbles hard
const BUBBLES = 46;
const SHADES = ["#e0151d", "#ffc21a", "#3f8fe0", "#6fd6ae"]; // after the toy's own colour, each tap brings the next

export const beaker = defineToy({
  view: { at: [0, 1.83, 0], from: [0.7, 1.15, 5], w: 3.7, h: 4.7 },
  drag: "turn",
  main: "mint",
  build(kit) {
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const all = kit.joint(kit.root);
    // a hotplate to stand on, its dial on the front
    kit.add(all, plate(2.9, 2.5, 0.42, 0.4), black, { at: [0, 0.25, 0] });
    kit.add(all, puck(1.2, 0.07, 0.025, 64), steel, { at: [0, 0.49, 0] });
    kit.add(all, puck(0.15, 0.1, 0.03, 28), steel, { at: [0.85, 0.25, 1.28], rot: [Math.PI / 2, 0, 0] });
    kit.add(all, puck(0.06, 0.05, 0.015, 20), kit.glow("#ff8a3c"), { at: [-0.95, 0.25, 1.27], rot: [Math.PI / 2, 0, 0], line: false });
    const pot = kit.joint(all);
    // two liquids in one glass: the new colour rises through the old one
    const body = () => turned([[0, 0], [R - 0.2, 0], [R - 0.08, 0.12], [R - 0.08, 1], [0, 1]], 0.05, 64);
    const paints = [kit.ink("main", 0.6), ...SHADES.map((c) => kit.ink(c as `#${string}`, 0.6))];
    const fills = paints.map((p) => {
      const g = kit.joint(pot, [0, FLOOR, 0]);
      kit.add(g, body(), p, { line: false });
      const cap = kit.joint(pot);
      kit.add(cap, puck(R - 0.09, 0.03, 0.01, 64), p);
      return { g, cap };
    });
    const froth = kit.many(pot, ball(1, 16), kit.ink("cream", 0.6), BUBBLES);
    // the glass: a wall, a heavy foot, a rolled lip with a spout, and its marks
    const wall = new THREE.Mesh(turned([[0, FLOOR - 0.07], [R - 0.14, FLOOR - 0.07], [R, FLOOR + 0.08], [R, TOP - 0.1], [R + 0.08, TOP]], 0.1, 72), kit.glass());
    wall.renderOrder = 5;
    pot.add(wall);
    const lip = donut(R + 0.07, 0.045);
    const p = lip.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = Math.max(0, -p.getX(i) / (R + 0.07)) ** 14;
      p.setXYZ(i, p.getX(i) - k * 0.2, p.getY(i), p.getZ(i) + k * 0.07);
    }
    kit.add(pot, lip, steel, { at: [0, TOP, 0], rot: [-Math.PI / 2, 0, 0] });
    kit.add(pot, ring(R - 0.14, R - 0.02, 0.04, 0.01, 64), steel, { at: [0, FLOOR - 0.05, 0] });
    for (let i = 0; i < 6; i++) {
      const a = 0.42;
      const w = i % 2 ? 0.42 : 0.26;
      const at = a - (0.42 - w) / 2 / R;
      kit.add(pot, box(w, 0.045, 0.02, 0.008), kit.glow("#fff4dc"), { at: [Math.sin(at) * (R + 0.02), FLOOR + 0.5 + i * 0.36, Math.cos(at) * (R + 0.02)], rot: [0, at, 0], line: false });
    }
    const own = new THREE.Color();
    kit.tint(own, "#6fd6ae");
    kit.ground(0.04);
    const rnd = seeded(5);
    const bits = Array.from({ length: BUBBLES }, () => ({ a: rnd() * 6.28, r: Math.sqrt(rnd()) * 0.86, y: rnd(), size: 0.035 + rnd() * 0.075, pace: 0.6 + rnd() * 0.8 }));
    return { all, pot, own, fills, froth, bits, now: 0, was: 0, mix: 1, heat: 0.12, at: -10, pops: 0, slosh: new Spring(0, 70, 3), jolt: new Spring(0, 260, 13) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap && s.mix >= 1) {
      // a shade too close to the toy's own colour would look like nothing happened
      let now = (s.now + 1) % s.fills.length;
      if (now && near(s.own, SHADES[now - 1])) now = (now + 1) % s.fills.length;
      Object.assign(s, { was: s.now, now, mix: 0, at: time, pops: 0 });
      hit("glass", { size: 1.05, gain: 0.3 });
      whoosh(260, 900, 1.1, 0.07);
      s.jolt.v += reduced ? 0 : 1.6;
      s.slosh.v += reduced ? 0 : 1.6;
      act(s.now);
    }
    const t = time - s.at;
    const boil = t < FIZZ;
    s.mix = clamp(s.mix + dt / (reduced ? 0.3 : 1.5));
    s.heat = follow(s.heat, boil ? 1 : 0.12, boil ? 7 : 1.6, dt);
    if (boil && t > 0.12 + s.pops * 0.11) {
      s.pops++;
      hit("pop", { size: 0.6 + Math.random() * 0.45, gain: 0.2 * (1 - (t / FIZZ) * 0.6) });
    }
    const m = ease(0, 1, s.mix);
    const lift = s.heat * 0.1 * (reduced ? 0 : 1);
    const depth = FILL + lift;
    const tilt = s.slosh.to(0, dt) * 0.12;
    s.fills.forEach(({ g, cap }, i) => {
      const fresh = i === s.now;
      const old = i === s.was && m < 1;
      g.visible = fresh || old;
      cap.visible = fresh ? m >= 1 : old;
      // the old colour stays a hair inside, over the new one
      g.scale.set(fresh ? 1 : 0.998, Math.max(0.01, fresh ? depth * m : depth), fresh ? 1 : 0.998);
      if (fresh && m < 1) g.scale.x = g.scale.z = 1.004;
      cap.position.y = FLOOR + depth;
      cap.rotation.z = tilt;
    });
    // bubbles run up the inside of the glass and gather on top
    const span = depth + 0.1;
    s.bits.forEach((b, i) => {
      b.y += dt * b.pace * (0.12 + s.heat * 1.1) * (idle || (boil ? 0.5 : 0));
      if (b.y > 1) b.y -= 1;
      const on = i < BUBBLES * (0.25 + s.heat * 0.75);
      const near = ease(0.88, 1, b.y);
      const r = b.r < 0.45 ? b.r : R - 0.07;
      const k = on ? b.size * (0.5 + b.y * 0.7) * (1 + near * 0.8) * (b.y > 0.985 ? 0.4 : 1) : 0.0001;
      const out = near > 0 ? b.r * 1.05 : r;
      P.set(Math.cos(b.a) * out, FLOOR + 0.06 + b.y * span, Math.sin(b.a) * out);
      s.froth.setMatrixAt(i, M.makeScale(k, k, k).setPosition(P));
    });
    s.froth.instanceMatrix.needsUpdate = true;
    const shake = boil && !reduced ? s.heat * (1 - t / FIZZ) : 0;
    s.pot.position.set(Math.sin(time * 47) * 0.012 * shake, Math.max(0, s.jolt.to(0, dt)) * 0.05 + Math.abs(Math.sin(time * 31)) * 0.012 * shake, 0);
    s.pot.rotation.z = Math.sin(time * 39) * 0.006 * shake;
    s.all.rotation.y = Math.sin(time * 0.5) * 0.08 * idle + pointer.x * 0.2;
    return boil || s.mix < 1 || !s.jolt.resting || !s.slosh.resting;
  },
});
const near = (a: THREE.Color, hex: string) => {
  const b = new THREE.Color(hex);
  return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b) < 0.25;
};
const P = new THREE.Vector3();
const M = new THREE.Matrix4();

export function Beaker(props: ToyProps) {
  return <Toy def={beaker} label="Beaker. Tap to make it bubble and change colour." {...props} />;
}
