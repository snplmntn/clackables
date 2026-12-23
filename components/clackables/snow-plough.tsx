"use client";

import * as THREE from "three";
import { ball, box, puck, ring, rod, slab } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { ease, seeded, Spring, track } from "./engine/motion";
import { createDots } from "./engine/particles";
import { drone, hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const ROAD = 2.75; // half the road's length
const START = -0.95;
const END = 0.8;
const NOSE = 1.62; // from the truck's middle to its blade
const PUSH = 1.9;
const BACK = 3.7;
const WHEEL = 0.4;
const DECK = 0.2;
const X: Vec3 = [Math.PI / 2, 0, 0];

export const snowPlough = defineToy({
  view: { at: [-0.12, 1.1, 0], from: [2, 1.8, 5], w: 6.5, h: 3.68 },
  drag: "turn",
  main: "orange",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const cream = kit.ink("cream");
    const snow = kit.ink("#f3f7fc", 0);
    const all = kit.joint(kit.root);
    // a stretch of road with a dashed line and banked edges
    kit.add(all, box(ROAD * 2, 0.18, 2.7, 0.06), kit.ink("#5a5c66", 0), { at: [0, 0.1, 0] });
    for (let i = 0; i < 6; i++) kit.add(all, box(0.5, 0.02, 0.09, 0.008), cream, { at: [-2.25 + i * 0.9, 0.2, 0.98], line: false });
    const rand = seeded(3);
    for (const s of [1, -1]) for (let i = 0; i < 13; i++) kit.add(all, ball(0.2 + rand() * 0.09, 20), snow, { at: [-2.55 + i * 0.425, 0.2, s * 1.28], scale: [1.35, 0.75, 0.75] });
    // the snow still to be cleared is hung from the far end, so its near edge can retreat
    const cover = kit.joint(all, [ROAD - 0.04, DECK - 0.02, 0]);
    kit.add(cover, box(1, 0.26, 2.3, 0.09), snow, { at: [-0.5, 0.1, 0] });
    const heap = kit.joint(all, [0, DECK, 0]);
    for (let i = 0; i < 9; i++) kit.add(heap, ball(0.23 + (i % 3) * 0.05, 20), snow, { at: [(i % 2) * 0.13, 0.12 + (i % 3) * 0.06, (i - 4) * 0.25] });

    const truck = kit.joint(all, [START, DECK, 0]);
    const body = kit.joint(truck);
    kit.add(body, box(2.7, 0.2, 0.9, 0.06), black, { at: [-0.05, 0.5, 0] });
    // bonnet, cab and a tipper full of grit
    kit.add(body, box(0.8, 0.62, 1.16, 0.14), main, { at: [0.95, 0.86, 0] });
    kit.add(body, box(0.92, 1.24, 1.28, 0.14), main, { at: [0.2, 1.16, 0] });
    kit.add(body, box(0.05, 0.46, 1.02, 0.02), black, { at: [0.66, 1.42, 0] });
    for (const s of [1, -1]) {
      kit.add(body, box(0.56, 0.46, 0.05, 0.02), black, { at: [0.24, 1.42, s * 0.64] });
      kit.add(body, box(0.18, 0.035, 0.05, 0.012), steel, { at: [0.02, 1.02, s * 0.655] });
      kit.add(body, puck(0.11, 0.08, 0.025), kit.glow("#fff0b0"), { at: [1.36, 0.92, s * 0.4], rot: [0, 0, Math.PI / 2] });
      kit.add(body, rod([[0.6, 1.3, s * 0.66], [0.72, 1.32, s * 0.82]], 0.025, false), black);
      kit.add(body, box(0.07, 0.3, 0.16, 0.03), black, { at: [0.74, 1.32, s * 0.86] });
      for (const x of [0.92, -0.95]) kit.add(body, ring(0.4, 0.52, 0.24, 0.04, 40), black, { at: [x, 0.42, s * 0.52], rot: X });
    }
    for (let i = 0; i < 3; i++) kit.add(body, box(0.04, 0.05, 0.5, 0.015), black, { at: [1.36, 0.72 + i * 0.1, 0], line: false });
    const bed = new THREE.Shape([[-1.42, 0.62], [-0.36, 0.62], [-0.32, 1.5], [-1.62, 1.5]].map(([x, y]) => new THREE.Vector2(x, y)));
    kit.add(body, slab(bed, 1.3, 0.05), main);
    for (const x of [-0.62, -1, -1.36]) for (const s of [1, -1]) kit.add(body, box(0.07, 0.78, 0.07, 0.02), main, { at: [x, 1.06, s * 0.67] });
    kit.add(body, ball(0.55, 32), kit.ink("brown", 0), { at: [-0.96, 1.42, 0], scale: [1.05, 0.55, 0.95] });
    const beacon = [kit.glow("#ffd24a"), kit.ink("#d98a10")].map((f) => {
      const g = kit.joint(body, [0.2, 1.87, 0]);
      kit.add(g, puck(0.12, 0.18, 0.05), f);
      return g;
    });
    kit.add(body, box(0.4, 0.07, 0.4, 0.025), black, { at: [0.2, 1.78, 0] });
    const wheels = [0.92, -0.95].map((x) => {
      const g = kit.joint(truck, [x, WHEEL, 0]);
      for (const s of [1, -1]) {
        kit.add(g, puck(WHEEL, 0.3, 0.07, 40), black, { at: [0, 0, s * 0.56], rot: X });
        kit.add(g, puck(0.2, 0.32, 0.03), steel, { at: [0, 0, s * 0.57], rot: X });
        for (let i = 0; i < 5; i++) kit.add(g, ball(0.035, 10), black, { at: [Math.cos(i * 1.257) * 0.12, Math.sin(i * 1.257) * 0.12, s * 0.735], line: false });
      }
      return g;
    });
    // a curved blade on two arms
    const blade = kit.joint(truck, [NOSE - 0.12, 0.06, 0]);
    const curve = Array.from({ length: 11 }, (_, i) => {
      const a = -0.5 + (i / 10) * 1.75;
      return [0.42 - Math.cos(a) * 0.42, 0.24 + Math.sin(a) * 0.5];
    });
    const section = new THREE.Shape([...curve.map(([x, y]) => new THREE.Vector2(x, y)), ...curve.reverse().map(([x, y]) => new THREE.Vector2(x - 0.09, y + 0.01))]);
    kit.add(blade, slab(section, 2.1, 0.02), kit.ink("yellow"), { rot: [0, -0.16, 0] });
    kit.add(blade, box(0.07, 0.12, 2.12, 0.02), black, { at: [0.09, 0, 0], rot: [0, -0.16, 0] });
    for (const s of [1, -1]) kit.add(blade, rod([[-0.5, 0.42, s * 0.34], [-0.05, 0.26, s * 0.4]], 0.06, false), black);
    kit.ground(0);
    return { all, cover, heap, truck, body, wheels, blade, beacon, dots: createDots(kit, "#b9c8dc", 200, 0.44), engine: drone("engine"), at: -10, x: START, shed: 0, cue: 9, nod: new Spring(0, 130, 9) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap && time - s.at > BACK + 0.8) {
      s.at = time;
      s.cue = 0;
      s.nod.v += reduced ? 0 : 1;
      hit("clunk", { size: 1.4, gain: 0.45 });
      act();
    }
    const t = time - s.at;
    // forward behind the blade, a stop, then back while fresh snow settles
    const x = reduced ? (t > 0.2 && t < BACK ? END : START) : track(t, [[0.15, START], [PUSH, END], [PUSH + 0.35, END], [BACK, START]]);
    const v = Math.abs(x - s.x) / Math.max(dt, 1e-3);
    const pushing = t > 0.15 && t < PUSH;
    s.engine.set(t < BACK && !reduced ? 0.12 + Math.min(0.4, v * 0.22) : 0);
    if (s.cue === 0 && t > 0.2) {
      s.cue++;
      whoosh(400, 1500, 1.5, 0.16);
      hit("metal", { size: 1.6, gain: 0.16 });
    }
    if (s.cue === 1 && t > PUSH) {
      s.cue++;
      hit("thud", { size: 1, gain: 0.45 });
      s.nod.v -= reduced ? 0 : 2;
    }
    if (s.cue === 2 && t > BACK) {
      s.cue++;
      hit("latch", { size: 1.4, gain: 0.35 });
      s.nod.v += reduced ? 0 : 1.2;
    }
    for (const w of s.wheels) w.rotation.z -= (x - s.x) / WHEEL;
    s.x = x;
    s.truck.position.x = x;
    const edge = t < PUSH + 0.35 ? x + NOSE + 0.12 : START + NOSE + 0.12;
    const fresh = t < PUSH + 0.35 ? 1 : ease(PUSH + 0.7, BACK + 0.3, t);
    s.cover.scale.set(ROAD - 0.04 - edge, Math.max(0.01, fresh), 1);
    s.cover.visible = fresh > 0.02;
    // the heap rides on the blade and grows as it goes
    const load = t < BACK ? ease(0, 0.6, t) * ease(PUSH + 0.75, PUSH + 0.3, t) : 0;
    const size = 0.75 + load * 0.45;
    s.heap.position.x = t < PUSH + 0.75 ? Math.min(ROAD - 0.35, s.truck.position.x < x ? x : (t > PUSH ? END : x) + NOSE + 0.22) : START + NOSE + 0.22;
    s.heap.scale.setScalar(t < PUSH + 0.3 ? size : t < PUSH + 0.75 ? Math.max(0.01, load * 1.2) : 0.75 * Math.max(0.01, fresh));
    if (!reduced && pushing)
      for (s.shed += dt * 120 * Math.min(1, v); s.shed > 1; s.shed--)
        s.dots.emit(new THREE.Vector3(x + NOSE + 0.15, 0.45, 0.5 + Math.random() * 0.6), new THREE.Vector3(0.4 + Math.random() * 1.2, 1 + Math.random() * 1.8, 0.8 + Math.random() * 1.6), 0.4 + Math.random() * 0.35);
    if (!reduced && t > PUSH + 0.6 && t < BACK)
      for (s.shed += dt * 46; s.shed > 1; s.shed--) s.dots.emit(new THREE.Vector3(0.9 + Math.random() * 1.8, 2.4, (Math.random() - 0.5) * 2), new THREE.Vector3(0, -2, 0), 1);
    const flash = t < BACK && Math.floor(time * 4) % 2 === 0;
    s.beacon[0].visible = flash;
    s.beacon[1].visible = !flash;
    const nod = s.nod.to(0, dt);
    s.body.rotation.z = nod * 0.03;
    s.body.position.y = v > 0.05 && !reduced ? Math.sin(time * 38) * 0.008 : 0;
    s.blade.position.y = 0.06 + (reduced ? 0 : ease(PUSH + 0.1, PUSH + 0.35, t) * ease(BACK + 0.25, BACK, t) * 0.3) + nod * 0.02;
    s.all.rotation.y = Math.sin(time * 0.45) * 0.05 * idle + pointer.x * 0.14;
    return s.dots.step(dt, pushing ? 5 : 0) || t < BACK + 0.9;
  },
  stop: (s) => s.engine.stop(),
});

export function SnowPlough(props: ToyProps) {
  return <Toy def={snowPlough} label="Snow plough. Tap to clear the road." {...props} />;
}
