"use client";

import * as THREE from "three";
import { box, plate, puck, rod, slab, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { ease, Spring } from "./engine/motion";
import { cover, createPrint, picture, words } from "./engine/print";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const W = 2.35;
const D = 1.1;
const H = 2.55;
const DROP = 3.3; // height an item appears at
const G = 13;
const FALL = Math.sqrt((2 * (DROP - H + 0.7)) / G); // seconds from there to inside

const oblong = <P extends THREE.Path>(s: P, x: number, y: number, r: number) =>
  s.moveTo(-x + r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false).absarc(x - r, y - r, r, 0, Math.PI / 2, false).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false) as P;
/** Paper walls, open above, standing on y = 0. */
function walls(w: number, d: number, h: number, thick: number) {
  const s = oblong(new THREE.Shape(), w / 2, d / 2, 0.05);
  s.holes.push(oblong(new THREE.Path(), w / 2 - thick, d / 2 - thick, 0.03));
  return slab(s, h, 0.015).rotateX(-Math.PI / 2).translate(0, h / 2, 0);
}

export const shoppingBag = defineToy({
  view: { at: [0, 1.68, 0], from: [1.7, 1.35, 5], w: 3.8, h: 4.3 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const cream = kit.ink("cream");
    const yellow = kit.ink("yellow");
    const bag = kit.joint(kit.root);
    kit.add(bag, walls(W, D, H, 0.05), main);
    // the rim is folded over, and the sides are creased to fold flat
    kit.add(bag, walls(W + 0.04, D + 0.04, 0.34, 0.09), main, { at: [0, H - 0.33, 0] });
    for (const s of [1, -1]) {
      kit.add(bag, rod([[s * (W / 2 + 0.004), 0.55, 0], [s * (W / 2 + 0.004), H - 0.36, 0]], 0.012, false), kit.glow("#1b1b20"), { line: false });
      for (const z of [1, -1]) kit.add(bag, rod([[s * (W / 2 + 0.004), 0.55, 0], [s * (W / 2 + 0.004), 0.03, (z * D) / 2]], 0.012, false), kit.glow("#1b1b20"), { line: false });
    }
    kit.add(bag, plate(W - 0.08, D - 0.08, 0.06, 0.03), kit.glow("#1b1b20"), { at: [0, H - 0.62, 0], line: false });
    const handles = [1, -1].map((z) => {
      const g = kit.joint(bag, [0, H - 0.12, z * (D / 2 - 0.09)]);
      const pts: Vec3[] = [[-0.56, -0.12, 0], [-0.55, 0.3, 0], [-0.4, 0.72, 0], [0, 0.88, 0], [0.4, 0.72, 0], [0.55, 0.3, 0], [0.56, -0.12, 0]];
      kit.add(g, rod(pts, 0.052), black);
      return g;
    });
    const face = createPrint(bag, { w: 1.7, h: 1.5, at: [0, 1.12, D / 2 + 0.016], px: 768 });

    // what gets added: a boxed thing, a bottle, a tin
    const stock = [0, 1, 2, 0, 1, 2].map((kind) => {
      const g = kit.joint(kit.root, [0, -9, 0]);
      if (kind === 0) {
        kit.add(g, box(0.72, 0.62, 0.6, 0.06), yellow);
        kit.add(g, box(0.18, 0.64, 0.62, 0.05), cream, { line: false });
      } else if (kind === 1) {
        kit.add(g, turned([[0, -0.42], [0.24, -0.42], [0.24, 0.1], [0.1, 0.28], [0.1, 0.4], [0, 0.4]], 0.05), cream);
        kit.add(g, puck(0.13, 0.16, 0.03), black, { at: [0, 0.44, 0] });
      } else {
        kit.add(g, puck(0.33, 0.52, 0.04), kit.ink("steel"));
        kit.add(g, puck(0.338, 0.3, 0.01), black, { line: false });
      }
      g.visible = false;
      return { g, at: -10, in: true };
    });
    // how many it holds
    const badge = kit.joint(bag, [W / 2 - 0.1, H - 0.02, D / 2 + 0.12]);
    kit.add(badge, puck(0.36, 0.1, 0.04), black, { rot: [Math.PI / 2, 0, 0] });
    const number = createPrint(badge, { w: 0.5, h: 0.5, at: [0, 0, 0.062], px: 128 });
    const own = new THREE.Color();
    kit.tint(own, "#e0151d");
    kit.ground(0);
    return { bag, handles, face, stock, badge, number, own, next: 0, count: 0, squash: new Spring(0, 230, 11), swing: new Spring(0, 90, 5), pop: new Spring(0, 260, 13) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const text = props.text?.trim() || "Shop";
    const img = picture(props.image);
    const pale = s.own.r * 0.21 + s.own.g * 0.72 + s.own.b * 0.07 < 0.4; // words that read on the chosen colour
    s.face.show(img ? props.image! : `${text}${pale}`, img ? cover(img) : words(text, { color: pale ? "#fff4dc" : "#131316", lines: text.length > 9 ? 3 : 1 }));
    if (tap) {
      const item = s.stock[s.next];
      s.next = (s.next + 1) % s.stock.length;
      Object.assign(item, { at: time, in: false });
      hit("pop", { size: 0.9, gain: 0.35 });
    }
    let falling = false;
    s.stock.forEach((it, i) => {
      if (it.in) return;
      const t = time - it.at - (reduced ? 0 : 0.1);
      falling = true;
      it.g.visible = true;
      it.g.scale.setScalar(Math.max(0.01, ease(-0.1, 0.06, t)));
      it.g.position.set((i % 3) * 0.24 - 0.24, DROP - (G / 2) * Math.max(0, t) ** 2, 0);
      it.g.rotation.set(t * 1.2, 0.4, 0.25 - t * 1.6);
      if (t < FALL) return;
      it.in = true;
      it.g.visible = false;
      s.count++;
      act(s.count);
      hit("paper", { size: 1.25, gain: 0.7 });
      hit("thud", { size: 0.8, gain: 0.5 });
      const move = reduced ? 0 : 1;
      s.squash.v -= 3.6 * move;
      s.swing.v += 4 * move;
      s.pop.v += 5 * move;
    });
    s.number.show(String(s.count), words(s.count > 99 ? "99+" : String(s.count), { color: "#fff4dc", pad: 0.16 }));
    const big = Math.max(0, s.pop.to(s.count ? 1 : 0, dt));
    s.badge.visible = big > 0.03;
    s.badge.scale.setScalar(Math.max(0.01, big));
    const q = s.squash.to(0, dt);
    s.bag.scale.set(1 - q * 0.05, 1 + q * 0.07, 1 - q * 0.09);
    const w = s.swing.to(0, dt);
    s.handles.forEach((h, i) => (h.rotation.x = (i ? -1 : 1) * (0.1 + w * 0.14) + Math.sin(time * 1.3 + i) * 0.02 * idle));
    s.bag.rotation.y = Math.sin(time * 0.5) * 0.09 * idle + pointer.x * 0.2;
    return falling || !s.squash.resting || !s.swing.resting || !s.pop.resting;
  },
});

export function ShoppingBag(props: ToyProps) {
  return <Toy def={shoppingBag} label="Shopping bag. Tap to add something." {...props} />;
}
