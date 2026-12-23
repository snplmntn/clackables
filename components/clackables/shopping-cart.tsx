"use client";

import { box, donut, pill, puck, rod, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { ease, lerp, Spring } from "./engine/motion";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const LOW = 1.42; // the basket's floor
const TOP = 2.55; // and its rim
const G = 14;
const WHEEL = 0.2;
const GONE = 6;
// where each thing comes to rest: x, height, z, tilt
const SPOTS: [number, number, number, number][] = [[-0.52, 0.4, 0.05, 0.05], [0.42, 0.42, 0.18, -0.12], [-0.02, 0.62, -0.28, 0.16], [-0.62, 1.05, -0.05, -0.1], [0.3, 1.02, -0.02, 0.22]];

// the basket narrows towards the floor and the front: `u` runs back to front, `v` floor to rim
const at = (u: number, v: number, s: number): Vec3 => [lerp(lerp(-1.0, -1.32, v), lerp(0.98, 1.42, v), u), lerp(LOW, TOP + (u - 0.5) * -0.22, v), s * lerp(lerp(0.56, 0.72, v), lerp(0.4, 0.52, v), u)];

export const shoppingCart = defineToy({
  view: { at: [-0.12, 1.62, 0], from: [1.7, 1.5, 5], w: 4.4, h: 4.1 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const cream = kit.ink("cream");
    const yellow = kit.ink("yellow");
    const cart = kit.joint(kit.root);
    const basket = kit.joint(cart);
    const wire = (a: Vec3, b: Vec3, r = 0.024) => kit.add(basket, rod([a, b], r, false), main);
    for (const v of [0, 0.36, 0.7, 1]) {
      const r = v === 1 ? 0.055 : v ? 0.026 : 0.04;
      for (const s of [1, -1]) wire(at(0, v, s), at(1, v, s), r);
      for (const u of [0, 1]) wire(at(u, v, 1), at(u, v, -1), r);
      if (v === 1 || v === 0) for (const s of [1, -1]) for (const u of [0, 1]) kit.add(basket, pill(r, r * 2.02), main, { at: at(u, v, s) });
    }
    for (let i = 0; i <= 8; i++) for (const s of [1, -1]) wire(at(i / 8, 0, s), at(i / 8, 1, s));
    for (let i = 1; i < 4; i++) for (const u of [0, 1]) wire(at(u, 0, -1 + i / 2), at(u, 1, -1 + i / 2));
    for (let i = 1; i < 8; i++) wire(at(i / 8, 0, 1), at(i / 8, 0, -1));
    // chassis: down from the handle, along to the front wheels
    for (const s of [1, -1]) {
      kit.add(cart, rod([[-1.86, 2.86, s * 0.62], [-1.42, 2.5, s * 0.66], [-1.18, 1.5, s * 0.6], [-1.12, 0.62, s * 0.6], [-0.9, 0.5, s * 0.6], [0.2, 0.52, s * 0.52], [1.12, 0.54, s * 0.44]], 0.05), steel);
      kit.add(cart, rod([[-1.05, 0.6, s * 0.6], [-0.4, LOW - 0.02, s * 0.53]], 0.035, false), steel);
    }
    for (const x of [-0.85, 0.95]) kit.add(cart, rod([[x, 0.52, 0.56], [x, 0.52, -0.56]], 0.035, false), steel);
    kit.add(cart, pill(0.1, 1.5), black, { at: [-1.86, 2.86, 0], rot: [Math.PI / 2, 0, 0] });
    const wheels = ([[-1.02, 0.6], [-1.02, -0.6], [1.08, 0.44], [1.08, -0.44]] as const).map(([x, z]) => {
      kit.add(cart, box(0.12, 0.3, 0.2, 0.04), steel, { at: [x + 0.02, 0.4, z] });
      const g = kit.joint(cart, [x - 0.04, WHEEL, z]);
      kit.add(g, donut(0.13, 0.075), black);
      kit.add(g, puck(0.1, 0.14, 0.02), steel, { rot: [Math.PI / 2, 0, 0], line: false });
      return g;
    });

    // the shopping: a box, a carton of milk, a tin, a bottle, a loaf-sized packet
    const things = SPOTS.map((spot, i) => {
      const g = kit.joint(basket, [spot[0], LOW + spot[1], spot[2]], [0, 0, spot[3]]);
      if (i === 0) {
        kit.add(g, box(0.62, 0.78, 0.5, 0.05), yellow);
        kit.add(g, box(0.64, 0.24, 0.52, 0.03), black, { at: [0, 0.1, 0], line: false });
      } else if (i === 1) {
        kit.add(g, box(0.46, 0.66, 0.46, 0.04), cream);
        kit.add(g, turned([[0, 0], [0.33, 0], [0.12, 0.24], [0, 0.24]], 0.02, 4).rotateY(Math.PI / 4), cream, { at: [0, 0.33, 0], scale: [1, 1, 0.98] });
        kit.add(g, box(0.47, 0.22, 0.47, 0.03), kit.ink("blue"), { at: [0, -0.05, 0], line: false });
      } else if (i === 2) {
        kit.add(g, puck(0.28, 0.7, 0.04), steel);
        kit.add(g, puck(0.287, 0.46, 0.01), kit.ink("orange"), { line: false });
      } else if (i === 3) {
        kit.add(g, turned([[0, -0.5], [0.2, -0.5], [0.2, 0.1], [0.08, 0.34], [0.08, 0.5], [0, 0.5]], 0.05), kit.ink("mint"));
        kit.add(g, puck(0.11, 0.12, 0.025), cream, { at: [0, 0.52, 0] });
      } else {
        kit.add(g, box(0.5, 0.62, 0.36, 0.1), kit.ink("brown"));
        kit.add(g, box(0.52, 0.2, 0.38, 0.05), cream, { line: false });
      }
      return { g, spot, at: -10, in: i < 2 };
    });
    kit.ground(0);
    return { cart, wheels, things, count: 2, leaving: false, back: true, at: -10, x: 0, roll: new Spring(0, 46, 5.5), dip: new Spring(0, 240, 12) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const move = reduced ? 0 : 1;
    if (tap && !s.leaving) {
      if (s.count < s.things.length) {
        Object.assign(s.things[s.count], { at: time, in: false });
        s.count++;
        hit("pop", { size: 0.9, gain: 0.3 });
      } else {
        // full: off to the till, and back empty
        Object.assign(s, { leaving: true, back: false, at: time });
        whoosh(300, 900, 0.7, 0.14);
        [0, 0.12, 0.24, 0.36].forEach((delay) => hit("metal", { size: 0.8, gain: 0.12, delay }));
        s.count = 0;
        act(0);
      }
    }
    let busy = s.leaving;
    s.things.forEach(({ g, spot }, i) => {
      const it = s.things[i];
      const t = time - it.at - 0.08 * move;
      const from = 1.75 - spot[1] + 0.35;
      const y = Math.max(0, from - (G / 2) * Math.max(0, t) ** 2);
      const here = i < s.count || (s.leaving && !s.back);
      g.visible = here;
      if (!here) return;
      g.position.y = LOW + spot[1] + (it.in ? 0 : y);
      g.rotation.z = spot[3] + (it.in ? 0 : y * 0.35 * move);
      g.scale.setScalar(it.in ? 1 : Math.max(0.01, ease(-0.09, 0.05, t)));
      if (it.in) return;
      busy = true;
      if (y > 0) return;
      it.in = true;
      hit("metal", { size: 1.5, gain: 0.2 });
      hit(i % 2 ? "plastic" : "thud", { size: 0.9, gain: 0.45 });
      s.dip.v -= 2.6 * move;
      s.roll.v += 3.4 * move;
      act(s.count);
    });
    let x = s.roll.to(0, dt) * 0.5;
    if (s.leaving) {
      const t = time - s.at;
      const goes = 0.9;
      if (t > goes && !s.back) s.back = true;
      x = t < goes ? GONE * (t / goes) ** 2.2 : -GONE * Math.max(0, 1 - (t - goes) / 1.1) ** 2.4;
      x *= reduced ? 0 : 1;
      if (t > goes + 1.1) {
        s.leaving = false;
        s.roll.v = 1.2 * move;
        hit("rubber", { gain: 0.35 });
      }
    }
    const step = Math.abs(x - s.x) > GONE ? 0 : x - s.x;
    s.x = x;
    s.cart.position.x = x;
    s.wheels.forEach((w) => (w.rotation.z -= step / WHEEL));
    const d = s.dip.to(0, dt);
    s.cart.scale.y = 1 + d * 0.025;
    s.cart.rotation.z = s.leaving ? Math.max(-0.03, Math.min(0.03, -step)) : d * 0.008;
    s.cart.rotation.y = Math.sin(time * 0.5) * 0.08 * idle + pointer.x * 0.16;
    return busy || !s.roll.resting || !s.dip.resting;
  },
});

export function ShoppingCart(props: ToyProps) {
  return <Toy def={shoppingCart} label="Shopping cart. Tap to add something." {...props} />;
}
