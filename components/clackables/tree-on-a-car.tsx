"use client";

import * as THREE from "three";
import { ball, box, donut, puck, ring, rod, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { clamp, ease, Spring } from "./engine/motion";
import { createDots, createPuffs } from "./engine/particles";
import { tone, drone, hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const WHEEL = 0.4;
const AXLES = [0.98, -0.98];
const OFF = 1.15; // out of sight by now
const IN = 2.35; // parked again
const FAR = 5.6;
const X: Vec3 = [Math.PI / 2, 0, 0];

/** A side view blown up into a soft body, `tuck` narrower towards the roof. */
function shell(pts: [number, number][], wide: number, round: number, tuck: number, from: number) {
  const shape = new THREE.Shape(new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(...p))).getPoints(120));
  const g = new THREE.ExtrudeGeometry(shape, { depth: wide - round * 2, bevelEnabled: true, bevelThickness: round, bevelSize: round * 0.7, bevelOffset: -round * 0.7, bevelSegments: 7 });
  g.translate(0, 0, round - wide / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (1 - tuck * Math.max(0, p.getY(i) - from)));
  g.computeVertexNormals();
  return g;
}

export const treeOnACar = defineToy({
  view: { at: [0, 1.4, 0], from: [1.9, 1.15, 5], w: 5, h: 3.5 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const cream = kit.ink("cream");
    const green = kit.ink("#1f8a55");
    const car = kit.joint(kit.root);
    const body = kit.joint(car);
    // a small round hatchback: tub below, greenhouse above
    kit.add(body, shell([[-1.62, 0.42], [-1.72, 0.7], [-1.62, 1], [-1.2, 1.12], [0, 1.14], [0.9, 1.1], [1.5, 0.98], [1.74, 0.72], [1.68, 0.42], [0.9, 0.32], [-0.9, 0.32], [-1.62, 0.42]], 1.6, 0.24, 0.08, 0.7), main);
    kit.add(body, shell([[-1.36, 1], [-1.24, 1.42], [-0.94, 1.7], [-0.2, 1.76], [0.42, 1.68], [0.76, 1.36], [1, 1.02], [0, 0.94], [-1.36, 1]], 1.4, 0.2, 0.14, 1), main);
    // glass: two panes a side, and the screens
    for (const s of [1, -1]) {
      const z = s * 0.645;
      const lay = s * -0.13;
      kit.add(body, box(0.72, 0.4, 0.06, 0.03), black, { at: [0.28, 1.36, z], rot: [lay, 0, 0] });
      kit.add(body, box(0.68, 0.4, 0.06, 0.03), black, { at: [-0.56, 1.36, z], rot: [lay, 0, 0] });
      kit.add(body, box(0.2, 0.045, 0.06, 0.02), steel, { at: [-0.02, 1, s * 0.795] });
      // arches, lamps, bumpers and a mirror
      for (const x of AXLES) kit.add(body, donut(0.45, 0.055, Math.PI), black, { at: [x, WHEEL, s * 0.78], line: false });
      kit.add(body, puck(0.17, 0.12, 0.04), steel, { at: [1.6, 0.82, s * 0.5], rot: [0, 0, Math.PI / 2 - 0.15] });
      kit.add(body, puck(0.125, 0.14, 0.03), kit.glow("#fff0b0"), { at: [1.62, 0.82, s * 0.5], rot: [0, 0, Math.PI / 2 - 0.15], line: false });
      kit.add(body, box(0.1, 0.2, 0.14, 0.03), kit.glow("#ff7a3c"), { at: [-1.66, 0.82, s * 0.56] });
      kit.add(body, ball(0.1, 20), main, { at: [0.72, 1.16, s * 0.84], scale: [0.7, 0.9, 1] });
    }
    kit.add(body, box(0.06, 0.4, 1, 0.025), black, { at: [0.83, 1.36, 0], rot: [0, 0, 0.72] });
    kit.add(body, box(0.05, 0.34, 0.92, 0.02), black, { at: [-1.29, 1.36, 0], rot: [0, 0, -0.3] });
    for (const x of [1.72, -1.7]) kit.add(body, box(0.14, 0.14, 1.36, 0.06), steel, { at: [x, 0.46, 0] });
    kit.add(body, box(0.05, 0.1, 0.5, 0.02), black, { at: [1.72, 0.66, 0] });
    // the rack
    for (const x of [0.2, -0.75]) {
      kit.add(body, rod([[x, 1.86, -0.62], [x, 1.86, 0.62]], 0.045, false), steel);
      for (const s of [1, -1]) kit.add(body, rod([[x, 1.66, s * 0.5], [x, 1.86, s * 0.56]], 0.04, false), black);
    }
    const wheels = AXLES.map((x) => {
      const g = kit.joint(car, [x, WHEEL, 0]);
      for (const s of [1, -1]) {
        kit.add(g, puck(WHEEL, 0.28, 0.08, 40), black, { at: [0, 0, s * 0.68], rot: X });
        kit.add(g, puck(0.23, 0.3, 0.03), cream, { at: [0, 0, s * 0.69], rot: X });
        kit.add(g, puck(0.08, 0.33, 0.02), steel, { at: [0, 0, s * 0.69], rot: X });
        for (let i = 0; i < 4; i++) kit.add(g, box(0.05, 0.09, 0.02, 0.008), black, { at: [Math.cos(i * 1.571) * 0.155, Math.sin(i * 1.571) * 0.155, s * 0.848], rot: [0, 0, i * 1.571 - 1.571], line: false });
      }
      return g;
    });
    // the tree lies along the roof, its cut end over the bonnet, tied down twice
    const tree = kit.joint(body, [0.2, 2.26, 0]);
    const lie: Vec3 = [0, 0, Math.PI / 2];
    kit.add(tree, puck(0.11, 0.6, 0.02), kit.ink("brown"), { at: [1.02, 0, 0], rot: lie });
    kit.add(tree, puck(0.085, 0.02, 0.005), cream, { at: [1.325, 0, 0], rot: lie, line: false });
    for (const [x, r, l] of [[0.84, 0.56, 0.95], [0.3, 0.5, 0.95], [-0.24, 0.42, 0.9], [-0.74, 0.32, 0.85], [-1.18, 0.22, 0.75]]) {
      // ruffled skirts, open towards the trunk
      const g = turned([[0, 0.06], [r * 0.6, 0.04], [r, 0], [r * 0.96, 0.08], [r * 0.45, l * 0.55], [0.02, l], [0, l]], 0.03, 60);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const [px, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
        const far = Math.hypot(px, z) / r;
        const k = 1 + 0.1 * Math.cos(Math.atan2(z, px) * 10) * far * far;
        p.setXYZ(i, px * k, y - 0.05 * Math.cos(Math.atan2(z, px) * 10) * far * far, z * k);
      }
      g.computeVertexNormals();
      kit.add(tree, g, green, { at: [x, 0, 0], rot: lie });
    }
    for (const [x, r] of [[0.42, 0.51], [-0.62, 0.36]]) {
      kit.add(tree, ring(r - 0.02, r + 0.05, 0.07, 0.02, 48), cream, { at: [x, 0, 0], rot: lie });
    }
    kit.ground(0);
    return { car, body, wheels, tree, smoke: createPuffs(kit, "steel", 26), snow: createDots(kit, "#b9c8dc", 100, 0.42), engine: drone("engine"), at: -10, x: 0, v: 0, cue: 9, shed: 0, pitch: new Spring(0, 95, 8), hop: new Spring(0, 200, 9), lag: new Spring(0, 90, 6) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap && time - s.at > IN + 0.7) {
      s.at = time;
      s.cue = 0;
      act();
    }
    const t = time - s.at;
    const toot = (delay: number) => [370, 466].forEach((hz) => tone(hz, { dur: 0.13, gain: 0.05, type: "triangle", delay }));
    if (s.cue === 0) {
      s.cue++;
      hit("clunk", { size: 1.2, gain: 0.4 });
      toot(0.05);
      toot(0.24);
      s.hop.v += reduced ? 0 : 1.6;
    }
    // it pulls away to the right and comes home from the left
    let x = 0;
    if (!reduced && t > 0.35 && t < IN) x = t < OFF ? FAR * ((t - 0.35) / (OFF - 0.35)) ** 2.2 : -FAR * (1 - ease(-1, 1, (t - OFF) / (IN - OFF)) * 2 + 1) ** 2;
    const jumped = Math.abs(x - s.x) > 3;
    const v = jumped ? s.v : (x - s.x) / Math.max(dt, 1e-3);
    for (const w of s.wheels) w.rotation.z -= jumped ? 0 : (x - s.x) / WHEEL;
    const push = clamp((v - s.v) * 0.12, -1, 1);
    s.v = v;
    s.x = x;
    if (s.cue === 1 && t > IN - 0.12) {
      s.cue++;
      hit("rubber", { size: 1, gain: 0.35 });
      hit("thud", { size: 1.05, gain: 0.4, delay: 0.1 });
      s.pitch.v -= reduced ? 0 : 2.4;
      s.lag.v += reduced ? 0 : 3.4;
      if (!reduced) for (let i = 0; i < 22; i++) s.snow.emit(new THREE.Vector3(Math.random() * 2 - 1.2, 2.5, (Math.random() - 0.5) * 0.8), new THREE.Vector3(0.6 + Math.random() * 1.6, 0.6 + Math.random(), (Math.random() - 0.5) * 1.6), 0.5 + Math.random() * 0.3);
    }
    s.engine.set(t < IN && !reduced ? 0.14 + Math.min(0.4, Math.abs(v) * 0.05) : 0);
    s.car.position.x = x;
    if (!reduced && (t < 0.65 || (t > IN - 0.25 && t < IN + 0.3)))
      for (s.shed += dt * 16; s.shed > 1; s.shed--) s.smoke.emit(new THREE.Vector3(x - 1.85, 0.35, 0.4), new THREE.Vector3(-1.4, 0.5, 0), 0.12 + Math.random() * 0.08, 0.7);
    const p = s.pitch.to(push, dt);
    const hop = s.hop.to(0, dt);
    s.body.rotation.z = p * 0.045;
    s.body.position.y = hop * 0.05 + Math.sin(time * 44) * 0.006 * (t < IN && !reduced ? 1 : 0);
    // the tree slides against its ropes a moment after the car
    const l = s.lag.to(-push, dt);
    s.tree.position.set(0.2 + l * 0.07, 2.26 + Math.abs(hop) * 0.04, 0);
    s.tree.rotation.z = -0.03 + l * 0.02 + Math.sin(time * 1.3) * 0.008 * idle;
    s.car.rotation.y = Math.sin(time * 0.45) * 0.07 * idle * (t > IN ? 1 : 0) + pointer.x * 0.14;
    const loose = [s.smoke.step(dt), s.snow.step(dt, 5)].some(Boolean);
    return loose || t < IN + 0.9;
  },
  stop: (s) => s.engine.stop(),
});

export function TreeOnACar(props: ToyProps) {
  return <Toy def={treeOnACar} label="A tree on a car. Tap to drive it home." {...props} />;
}
