"use client";

import * as THREE from "three";
import { box, puck, ring, slab } from "./engine/geo";
import { ease, Spring } from "./engine/motion";
import { createPrint, words } from "./engine/print";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const W = 2.1;
const H = 2.95;
const FLAP = 0.86;

/** An old coin: round, with a square hole. */
function cash() {
  const s = new THREE.Shape().absarc(0, 0, 0.42, 0, Math.PI * 2, false);
  s.holes.push(new THREE.Path([[-0.12, -0.12], [-0.12, 0.12], [0.12, 0.12], [0.12, -0.12]].map(([x, y]) => new THREE.Vector2(x, y))));
  return slab(s, 0.12, 0.03);
}
function flapShape(w: number, h: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0).lineTo(w / 2, 0).lineTo(w / 2, h * 0.28).quadraticCurveTo(w / 2, h * 0.42, w * 0.38, h * 0.52);
  s.lineTo(w * 0.12, h * 0.94).quadraticCurveTo(0, h * 1.06, -w * 0.12, h * 0.94).lineTo(-w * 0.38, h * 0.52).quadraticCurveTo(-w / 2, h * 0.42, -w / 2, h * 0.28);
  return s;
}

export const luckyEnvelope = defineToy({
  view: { at: [0, 2.2, 0], from: [1, 0.55, 5], w: 3.9, h: 4.9 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const gold = kit.ink("yellow");
    const all = kit.joint(kit.root, [0, 0.16, 0], [-0.05, 0, 0]);
    // back and front walls with room for the coins between them
    kit.add(all, box(W, H, 0.06, 0.028), main, { at: [0, H / 2, -0.17] });
    kit.add(all, box(W, H - 0.06, 0.06, 0.028), main, { at: [0, H / 2 - 0.03, 0.17] });
    for (const s of [1, -1]) kit.add(all, box(0.06, H - 0.05, 0.36, 0.028), main, { at: [s * (W / 2 - 0.03), H / 2, 0] });
    kit.add(all, box(W, 0.07, 0.38, 0.03), main, { at: [0, 0.035, 0] });
    // a gold border and seal on the front
    for (const s of [1, -1]) {
      kit.add(all, box(0.035, H - 0.36, 0.03, 0.01), gold, { at: [s * (W / 2 - 0.16), H / 2 - 0.02, 0.2], line: false });
      kit.add(all, box(W - 0.3, 0.035, 0.03, 0.01), gold, { at: [0, H / 2 - 0.02 + s * (H / 2 - 0.18), 0.2], line: false });
    }
    kit.add(all, ring(0.66, 0.74, 0.05, 0.015, 60), gold, { at: [0, 1.12, 0.21], rot: [Math.PI / 2, 0, 0] });
    const print = createPrint(all, { w: 1.2, h: 0.9, at: [0, 1.12, 0.235], px: 512 });
    const flap = kit.joint(all, [0, H, 0.2]);
    kit.add(flap, slab(flapShape(W, FLAP), 0.055, 0.02), main);
    kit.add(flap, slab(flapShape(W - 0.24, FLAP - 0.12), 0.02, 0.006), gold, { at: [0, 0, -0.03], line: false });
    kit.add(flap, slab(flapShape(W - 0.32, FLAP - 0.17), 0.03, 0.006), main, { at: [0, 0, -0.035], line: false });
    kit.add(flap, puck(0.17, 0.08, 0.03), gold, { at: [0, FLAP * 0.76, -0.05], rot: [Math.PI / 2, 0, 0] });
    const coins = [[-0.62, 0.66, 0.05], [0.62, 0.62, 0.02], [0, 0.98, -0.02], [-0.3, 0.3, 0.09], [0.34, 0.26, 0.07]].map(([x, y, z], i) => {
      const g = kit.joint(all);
      kit.add(g, cash(), gold);
      kit.add(g, ring(0.3, 0.34, 0.14, 0.01, 36), kit.ink("cream"), { rot: [Math.PI / 2, 0, 0], line: false });
      return { g, x, y, z, up: new Spring(0, 95, 9 + i * 0.4), rang: false };
    });
    kit.ground(0);
    return { all, flap, print, coins, open: false, at: -10, shut: true, hinge: new Spring(0, 90, 10), hop: new Spring(0, 200, 11) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const text = props.text?.trim() || "Good luck";
    s.print.show(text, words(text, { lines: 3, color: "#ffc21a", weight: 800, pad: 0.1 }));
    if (tap) {
      s.open = !s.open;
      s.at = time;
      s.shut = false;
      s.hop.v += reduced ? 0 : 2;
      hit("paper", { gain: 0.6 });
      whoosh(700, 1700, 0.25, 0.08);
      act(s.open);
    }
    const t = time - s.at;
    // closing waits for the coins to drop back in
    const swung = s.hinge.to(s.open || t < (s.shut ? 0 : 0.42) ? 1 : 0, dt);
    if (swung < 0) s.hinge.x = s.hinge.v = 0;
    const a = s.hinge.x;
    if (!s.open && !s.shut && t > 0.42 && a < 0.04) {
      s.shut = true;
      hit("paper", { gain: 0.4, size: 1.2 });
      hit("thud", { size: 0.6, gain: 0.3 });
    }
    s.flap.rotation.x = -Math.PI + 0.03 + a * (Math.PI - 0.35);
    s.flap.position.z = 0.2 - ease(0.1, 0.9, a) * 0.34;
    s.coins.forEach((c, i) => {
      const out = s.open && t > (reduced ? 0 : 0.22 + i * 0.09);
      const k = Math.max(0, c.up.to(out ? 1 : 0, dt));
      if (out && !c.rang) {
        c.rang = true;
        hit("coin", { size: 1.15 - i * 0.06, gain: 0.32, delay: 0.08 });
      }
      if (!out && c.rang && k < 0.3) {
        c.rang = false;
        if (i % 2 === 0) hit("coin", { size: 1.3, gain: 0.2 });
      }
      c.g.position.set(c.x * ease(0.2, 1, k), 2.2 + k * (0.72 + c.y) + Math.sin(time * 1.7 + i * 1.3) * 0.03 * idle * k, c.z * k);
      c.g.rotation.y = reduced ? 0 : (1 - ease(0.6, 1, k)) * Math.PI * 2 + Math.sin(time * 1.1 + i) * 0.3 * idle * k;
      c.g.scale.setScalar(0.5 + 0.5 * ease(0, 0.6, k));
      c.g.visible = k > 0.02;
    });
    const h = s.hop.to(0, dt);
    s.all.position.y = 0.16 + (1 - a) * 0.4 + h * 0.08 + Math.sin(time * 1.3) * 0.03 * idle;
    s.all.rotation.set(-0.05, Math.sin(time * 0.5) * 0.1 * idle + pointer.x * 0.2, Math.sin(time * 0.8) * 0.015 * idle + h * 0.03);
    return t < 1.2 || !s.hinge.resting || s.coins.some((c) => !c.up.resting);
  },
});

export function LuckyEnvelope(props: ToyProps) {
  return <Toy def={luckyEnvelope} label="Lucky envelope. Tap to open it." {...props} />;
}
