"use client";

import { box, pill, plate, pod, puck, rod } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { clamp, Spring } from "./engine/motion";
import { createPrint, words } from "./engine/print";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const W = 2.1;
const H = 2.65;
const D = 0.5; // depth of each half
const MID = 0.32 + H / 2;
const OPEN = -2.35;
const FACE: Vec3 = [Math.PI / 2, 0, 0];
const SIDE: Vec3 = [0, 0, Math.PI / 2];

export const suitcase = defineToy({
  view: { at: [0, 1.9, 0], from: [1.7, 1, 5], w: 4.5, h: 4.25 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const cream = kit.ink("cream");
    const lining = kit.glow("#f6e8cc");
    const all = kit.joint(kit.root);
    const half = (g: typeof all, z: number, x: number) => {
      kit.add(g, box(W, H, D, 0.17), main, { at: [x, 0, z] });
      const out = Math.sign(z);
      for (let i = 0; i < 6; i++) kit.add(g, pill(0.055, H - 0.42), main, { at: [x + (i - 2.5) * 0.3, 0, z + out * (D / 2)] });
    };
    // the half that stands still, its lining and what is packed
    const back = kit.joint(all, [0, MID, 0]);
    half(back, -D / 2, 0);
    kit.add(back, box(W + 0.03, H + 0.03, 0.07, 0.03), steel, { at: [0, 0, -0.02] });
    kit.add(back, box(W - 0.2, H - 0.2, 0.03, 0.01), lining, { at: [0, 0, 0.01], line: false });
    for (const [x, z] of [[0.75, 0.24], [-0.75, 0.24], [0.75, -0.3], [-0.75, -0.3]]) {
      kit.add(all, box(0.2, 0.14, 0.22, 0.05), black, { at: [x, 0.3, z] });
      kit.add(all, puck(0.14, 0.13, 0.04), black, { at: [x, 0.14, z], rot: SIDE });
      kit.add(all, puck(0.06, 0.15, 0.02), steel, { at: [x, 0.14, z], rot: SIDE, line: false });
    }
    // telescopic handle
    const pull = kit.joint(all, [0, 0.32 + H, -0.28]);
    for (const x of [0.42, -0.42]) kit.add(pull, rod([[x, -0.5, 0], [x, 0.6, 0]], 0.05, false), steel);
    kit.add(pull, pill(0.11, 1.12), black, { at: [0, 0.62, 0], rot: SIDE });
    // packed: rolled and folded clothes, a hat, shoes
    const pack = (x: number, y: number, build: (g: typeof all) => void) => {
      const g = kit.joint(back, [x, y, 0.03]);
      build(g);
      return { g, out: new Spring(0, 190, 12) };
    };
    const items = [
      pack(-0.46, 0.72, (g) => ["steel", "cream", "blue"].forEach((c, i) => kit.add(g, box(0.86, 0.26, 0.34 - i * 0.03, 0.1), kit.ink(c as "blue"), { at: [0, 0.27 - i * 0.27, 0.15] }))),
      pack(0.5, 0.66, (g) => {
        kit.add(g, plate(0.84, 0.84, 0.08, 0.4), kit.ink("yellow"), { at: [0, 0, 0.05], rot: FACE });
        kit.add(g, pod(0.29, 0.27, 0.25, 0.8), kit.ink("yellow"), { at: [0, 0, 0.12] });
        kit.add(g, puck(0.3, 0.08, 0.02), black, { at: [0, 0, 0.13], rot: FACE });
      }),
      pack(0.5, -0.56, (g) => {
        kit.add(g, box(0.82, 0.62, 0.24, 0.08), black, { at: [0, 0, 0.12] });
        kit.add(g, box(0.26, 0.14, 0.2, 0.05), steel, { at: [-0.18, 0.34, 0.12] });
        kit.add(g, puck(0.23, 0.16, 0.04), steel, { at: [0, -0.02, 0.28], rot: FACE });
        kit.add(g, puck(0.15, 0.05, 0.02), black, { at: [0, -0.02, 0.36], rot: FACE, line: false });
      }),
      pack(-0.46, -0.55, (g) => [0, 1, 2].forEach((i) => kit.add(g, pill(0.15, 0.84), i % 2 ? cream : kit.ink("mint"), { at: [(i - 1) * 0.29, 0, 0.12] }))),
    ];
    // the half that swings, hinged down the left
    const door = kit.joint(all, [-W / 2, MID, 0.02]);
    half(door, D / 2, W / 2);
    kit.add(door, box(W - 0.2, H - 0.2, 0.03, 0.01), lining, { at: [W / 2, 0, -0.005], line: false });
    for (const r of [0.86, -0.86]) kit.add(door, box(0.09, 2.6, 0.02, 0.008), black, { at: [W / 2, 0, -0.03], rot: [0, 0, r * 0.72], line: false });
    const latches = [0.62, -0.62].map((y) => {
      kit.add(back, box(0.12, 0.34, 0.2, 0.04), black, { at: [W / 2 + 0.03, y, -0.1] });
      const g = kit.joint(back, [W / 2 + 0.09, y, -0.08]);
      kit.add(g, box(0.08, 0.24, 0.4, 0.035), steel, { at: [0.03, 0, 0.14] });
      return g;
    });
    // the tag on the handle
    const tag = kit.joint(pull, [0.42, 0.5, 0.1]);
    kit.add(tag, rod([[0, 0.1, -0.1], [0.02, -0.1, 0.35], [0.04, -0.42, 0.78], [0.05, -0.72, 0.8]], 0.022), black, { line: false });
    kit.add(tag, box(0.74, 0.46, 0.05, 0.05), cream, { at: [0.05, -0.92, 0.8] });
    const name = createPrint(tag, { w: 0.66, h: 0.36, at: [0.05, -0.92, 0.832], px: 256 });
    kit.ground(0);
    return { all, door, items, latches, tag, name, open: false, at: -10, shut: true, flip: new Spring(0, 300, 16), hinge: new Spring(0, 55, 9), jolt: new Spring(0, 220, 11), swing: new Spring(0, 60, 3) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const text = props.text?.trim() || "MNL";
    s.name.show(text, words(text, { pad: 0.05 }));
    const move = reduced ? 0 : 1;
    if (tap) {
      s.open = !s.open;
      s.at = time;
      act(s.open);
      if (s.open) {
        hit("latch", { gain: 0.8 });
        hit("latch", { gain: 0.6, delay: 0.13, size: 0.94 });
        whoosh(300, 900, 0.5, 0.08);
      }
      s.swing.v += 3 * move;
    }
    const t = time - s.at;
    s.latches.forEach((g, i) => (g.rotation.y = s.flip.x * (1 - i * 0.12) * 1.5));
    s.flip.to(s.open ? 1 : s.shut ? 0 : 1, dt);
    let a = s.hinge.to(s.open && t > 0.22 ? 1 : 0, dt);
    if (a < 0) {
      a = s.hinge.x = s.hinge.v = 0;
    }
    if (a > 0.1 && s.open) s.shut = false;
    if (!s.shut && !s.open && a < 0.02) {
      s.shut = true;
      hit("thud", { size: 0.9, gain: 0.6 });
      hit("latch", { gain: 0.7, delay: 0.1 });
      s.jolt.v -= 1.8 * move;
      s.swing.v -= 3 * move;
    }
    s.door.rotation.y = a * OPEN;
    s.all.position.x = clamp(a) * 0.72;
    s.items.forEach(({ g, out }, i) => {
      const k = out.to(s.open && t > 0.5 + i * 0.08 ? 1 : 0.01, dt);
      const room = clamp(a * 6 - 1); // nothing sticks out through the closing half
      g.scale.set(1, 1, Math.max(0.01, k * room));
      g.visible = room > 0;
    });
    const j = s.jolt.to(0, dt);
    const fit = 1 - clamp(a) * 0.17; // open, it is nearly twice as wide
    s.all.scale.set(fit * (1 - j * 0.03), fit * (1 + j * 0.05), fit);
    s.all.rotation.y = Math.sin(time * 0.5) * 0.08 * idle + pointer.x * 0.16 + clamp(a) * 0.25;
    s.tag.rotation.y = -clamp(a) * Math.PI; // out of the way, behind the open case
    s.tag.rotation.z = Math.sin(time * 1.4) * 0.05 * idle + s.swing.to(0, dt) * 0.12;
    return !s.hinge.resting || !s.jolt.resting || !s.swing.resting || t < 1.4;
  },
});

export function Suitcase(props: ToyProps) {
  return <Toy def={suitcase} label="Suitcase. Tap to snap it open." {...props} />;
}
