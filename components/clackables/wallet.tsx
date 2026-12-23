"use client";

import * as THREE from "three";
import { box, plate, puck, rod } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { clamp, ease, Spring } from "./engine/motion";
import { createPrint, words } from "./engine/print";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const W = 2.75;
const H = 2;
const UP: Vec3 = [Math.PI / 2, 0, 0];

/** A run of stitches just inside the edge of a panel. */
const stitches = () => {
  const out: { at: Vec3; tall: boolean }[] = [];
  const [w, h] = [W / 2 - 0.12, H / 2 - 0.12];
  for (let i = 0; i < 19; i++) for (const s of [1, -1]) out.push({ at: [(i / 18 - 0.5) * 2 * (w - 0.08), s * h, 0], tall: false });
  for (let i = 0; i < 13; i++) for (const s of [1, -1]) out.push({ at: [s * w, (i / 12 - 0.5) * 2 * (h - 0.1), 0], tall: true });
  return out;
};

export const wallet = defineToy({
  view: { at: [0, 1.6, 0], from: [0.7, 1.1, 5], w: 4.35, h: 3.7 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main", 0.4);
    const black = kit.ink("black", 0.3);
    const cream = kit.ink("cream");
    const all = kit.joint(kit.root);
    const book = kit.joint(all, [0, H / 2, 0]);
    // the half that stays, its lining, and the spine
    kit.add(book, plate(W, H, 0.13, 0.17), main, { at: [0, 0, -0.12], rot: UP });
    kit.add(book, plate(W - 0.16, H - 0.14, 0.03, 0.12), black, { at: [0, 0, -0.045], rot: UP });
    kit.add(book, rod([[-W / 2, -H / 2 + 0.1, 0.03], [-W / 2, H / 2 - 0.1, 0.03]], 0.15, false), main);
    for (const s of [1, -1]) kit.add(book, puck(0.15, 0.03, 0.01), main, { at: [-W / 2, s * (H / 2 - 0.1), 0.03], line: false });
    // notes behind the cards
    const cash = kit.joint(book);
    kit.add(cash, box(2.3, 1.2, 0.02, 0.008), kit.ink("mint"), { at: [0.05, 0.52, -0.02], rot: [0, 0, 0.02] });
    kit.add(cash, box(2.3, 1.2, 0.02, 0.008), kit.ink("mint"), { at: [0.02, 0.45, 0.005], rot: [0, 0, -0.015] });
    // three pockets, each with its card
    const cards = (["cream", "yellow", "steel"] as const).map((paint, i) => {
      const z = 0.035 + i * 0.052;
      const top = 0.42 - i * 0.36;
      const g = kit.joint(book, [0.08, 0, z]);
      kit.add(g, plate(2.16, top + 1.28, 0.024, 0.1), kit.ink(paint), { at: [0, top / 2 - 0.3, 0], rot: UP });
      kit.add(g, box(2.16, 0.1, 0.01, 0.004), black, { at: [0, top + 0.13, 0.012], line: false });
      const h = top + H / 2 - 0.08;
      kit.add(book, plate(W - 0.24, h, 0.022, 0.09), main, { at: [0.05, top - h / 2, z + 0.026], rot: UP });
      return { g, up: new Spring(0, 170, 11) };
    });
    // the half that swings, a coin pocket on its lining
    const cover = kit.joint(book, [-W / 2, 0, 0.08]);
    kit.add(cover, plate(W, H, 0.13, 0.17), main, { at: [W / 2, 0, 0.19], rot: UP });
    kit.add(cover, plate(W - 0.16, H - 0.14, 0.03, 0.12), black, { at: [W / 2, 0, 0.115], rot: UP });
    kit.add(cover, plate(1.9, 1.05, 0.05, 0.12), main, { at: [W / 2 + 0.1, -0.32, 0.09], rot: UP });
    kit.add(cover, puck(0.09, 0.03, 0.01), kit.ink("steel"), { at: [W / 2 + 0.1, 0.06, 0.055], rot: UP });
    for (const { at, tall } of stitches()) kit.add(cover, box(tall ? 0.022 : 0.085, tall ? 0.085 : 0.022, 0.014, 0.005), cream, { at: [at[0] + W / 2, at[1], 0.262], line: false });
    const mark = createPrint(cover, { w: 1.3, h: 0.34, at: [W - 0.95, -0.6, 0.268], px: 384 });
    const name = createPrint(cards[0].g, { w: 1, h: 0.17, at: [-0.5, 0.21, 0.02], px: 384 });
    const own = new THREE.Color();
    kit.tint(own, "#e0151d");
    kit.ground(-0.02);
    return { all, book, cover, cards, cash, mark, name, own, open: false, at: -10, shut: true, hinge: new Spring(0, 70, 10.5), jolt: new Spring(0, 230, 12) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const text = props.text?.trim() || "Ada M.";
    const pale = s.own.r * 0.21 + s.own.g * 0.72 + s.own.b * 0.07 < 0.4;
    s.mark.show(text + pale, words(text, { color: pale ? "#fff4dc" : "#131316", pad: 0.04 }));
    s.name.show(text, words(text, { pad: 0 }));
    if (tap) {
      s.open = !s.open;
      s.at = time;
      act(s.open);
      hit(s.open ? "paper" : "rubber", { size: 1.3, gain: s.open ? 0.4 : 0.25 });
      if (s.open) s.cards.forEach((_, i) => hit("plastic", { size: 0.95 - i * 0.08, gain: 0.35, delay: 0.3 + i * 0.09 }));
    }
    const t = time - s.at;
    let k = s.hinge.to(s.open ? 1 : 0, dt);
    if (k < 0) {
      k = s.hinge.x = 0;
      if (!s.shut) {
        hit("thud", { size: 0.75, gain: 0.55 });
        s.jolt.v -= reduced ? 0 : 2;
      }
      s.hinge.v = 0;
    }
    s.shut = k < 0.01;
    s.cover.rotation.y = -k * 2;
    s.cards.forEach(({ g, up }, i) => void (g.position.y = clamp(up.to(s.open && t > 0.28 + i * 0.09 ? 1 : 0, dt), 0, 1.3) * 0.3));
    s.cash.position.y = ease(0.3, 1, k) * 0.12;
    // drawn in as it spreads, so both halves stay in view
    const j = s.jolt.to(0, dt);
    s.all.scale.setScalar(1.34 - k * 0.47 + j * 0.03);
    s.book.position.x = 0.02 + k * 0.86;
    s.all.position.y = Math.sin(time * 1.5) * 0.03 * idle + 0.05 + k * 0.42;
    s.all.rotation.set(-0.1, 0.06 + Math.sin(time * 0.5) * 0.08 * idle + pointer.x * 0.18, 0);
    return !s.hinge.resting || !s.jolt.resting || t < 1;
  },
});

export function Wallet(props: ToyProps) {
  return <Toy def={wallet} label="Wallet. Tap to open or close." {...props} />;
}
