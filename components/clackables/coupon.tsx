"use client";

import * as THREE from "three";
import { slab } from "./engine/geo";
import { ease, Spring } from "./engine/motion";
import { createPrint, words, type Draw } from "./engine/print";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const H = 2.2;
const LEFT = 2.85; // width of the offer, then of the stub
const STUB = 1.15;
const BITE = 0.17; // the notch at each end of the tear line
const TEETH = 11;
const RIP = 0.42;

/** Half of the ticket, its tear edge on x = 0. Both halves share the same zigzag, so they mesh. */
function half(w: number, side: 1 | -1) {
  const y = H / 2;
  const x = side * w;
  const s = new THREE.Shape();
  const teeth: [number, number][] = [];
  for (let i = 0; i <= TEETH * 2; i++) teeth.push([i % 2 ? 0.035 : -0.035, -y + BITE + ((H - BITE * 2) * i) / (TEETH * 2)]);
  // scalloped outer edge
  const n = 7;
  const step = (H - 0.24) / n;
  s.moveTo(teeth[0][0], teeth[0][1]);
  teeth.slice(1).forEach(([a, b]) => s.lineTo(a, b));
  const bend = (cx: number, cy: number, r: number, from: number, to: number) => {
    for (let i = 0; i <= 8; i++) {
      const a = from + ((to - from) * i) / 8;
      s.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
  };
  bend(0, y, BITE, -Math.PI / 2, side > 0 ? 0 : -Math.PI);
  s.lineTo(x, y);
  for (let i = 0; i < n; i++) {
    const cy = y - 0.12 - step * (i + 0.5);
    bend(x, cy, step * 0.34, Math.PI / 2, side > 0 ? Math.PI * 1.5 : -Math.PI / 2);
  }
  s.lineTo(x, -y);
  bend(0, -y, BITE, side > 0 ? 0 : Math.PI, Math.PI / 2);
  s.closePath();
  return slab(s, 0.09, 0.014);
}
/** The code, reading up the stub, between two rules. */
const code = (text: string, color: string): Draw => (x, w, h) => {
  x.save();
  x.translate(w / 2, h / 2);
  x.rotate(-Math.PI / 2);
  x.translate(-h / 2, -w / 2);
  words(text, { color, pad: 0.12 })(x, h, w);
  x.restore();
};

export const coupon = defineToy({
  view: { at: [0.1, 0, 0], from: [0.7, 0.75, 5], w: 4.75, h: 3.4 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const all = kit.joint(kit.root, [0, 0, 0], [0, 0, 0.1]);
    const edge = LEFT - (LEFT + STUB) / 2;
    const offer = kit.joint(all, [edge, 0, 0]);
    kit.add(offer, half(LEFT, -1), main);
    const frame = new THREE.Shape().moveTo(-LEFT + 0.32, -H / 2 + 0.24).lineTo(-0.24, -H / 2 + 0.24).lineTo(-0.24, H / 2 - 0.24).lineTo(-LEFT + 0.32, H / 2 - 0.24);
    kit.add(offer, slab(frame, 0.02, 0.006), cream, { at: [0, 0, 0.05], line: false });
    // the stub swings from the foot of the tear, the last place to give
    const stub = kit.joint(all, [edge, -H / 2 + BITE, 0]);
    const piece = kit.joint(stub, [0, H / 2 - BITE, 0]);
    kit.add(piece, half(STUB, 1), main);
    const big = createPrint(offer, { w: LEFT - 0.7, h: H - 0.62, at: [-LEFT / 2 - 0.04, 0, 0.064], px: 1024 });
    const small = createPrint(piece, { w: 0.62, h: H - 0.36, at: [STUB / 2 + 0.03, 0, 0.05], px: 320 });
    const own = new THREE.Color();
    kit.tint(own, "#e0151d");
    kit.ground(-1.75);
    return { all, stub, big, small, own, torn: false, at: -10, bits: 0, met: true, gap: new Spring(0, 90, 11), jolt: new Spring(0, 200, 9) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const [offer, extra = "SAVE20"] = (props.text?.trim() || "20% off | SAVE20").split("|").map((p) => p.trim()).filter(Boolean);
    const color = s.own.r * 0.21 + s.own.g * 0.72 + s.own.b * 0.07 < 0.4 ? "#fff4dc" : "#131316";
    s.big.show(offer, words(offer, { lines: offer.length > 5 ? 2 : 1, pad: 0.02 }));
    s.small.show(extra + color, code(extra, color));
    const move = reduced ? 0 : 1;
    if (tap) {
      s.torn = !s.torn;
      Object.assign(s, { at: time, bits: 0, met: false });
      act(s.torn);
    }
    const t = time - s.at;
    const rip = reduced ? 0.05 : RIP;
    // from the top down, a few teeth at a time
    if (s.torn && s.bits < 4 && t > (s.bits * rip) / 4) {
      hit("paper", { size: 1 - s.bits * 0.07, gain: 0.6 });
      s.bits++;
    }
    if (s.torn && !s.met && t > rip) {
      s.met = true;
      s.jolt.v += 2 * move;
    }
    const open = s.torn ? ease(0, rip, t) : 1 - ease(0, 0.25, t);
    let g = s.gap.to(s.torn && t > rip ? 1 : 0, dt);
    if (!s.torn && g < 0.01) {
      g = s.gap.x = 0;
      s.gap.v = 0;
      if (!s.met && t > 0.2) {
        s.met = true;
        hit("snap", { size: 1.1, gain: 0.5 });
        s.jolt.v -= 2 * move;
      }
    }
    const j = s.jolt.to(0, dt);
    s.stub.rotation.z = -open * 0.13 - g * 0.05 + j * 0.03 + Math.sin(time * 1.6) * 0.02 * g * idle;
    s.stub.rotation.y = open * 0.3 * move;
    s.stub.position.x = LEFT - (LEFT + STUB) / 2 + g * 0.24;
    s.stub.position.y = -H / 2 + BITE - g * 0.12 + Math.sin(time * 1.4 + 1) * 0.03 * g * idle;
    s.all.position.set(-g * 0.12, Math.sin(time * 1.4) * 0.04 * idle, 0);
    s.all.rotation.set(0, Math.sin(time * 0.5) * 0.12 * idle + pointer.x * 0.25, 0.1 - j * 0.02);
    return t < 0.6 || !s.gap.resting || !s.jolt.resting;
  },
});

export function Coupon(props: ToyProps) {
  return <Toy def={coupon} label="Coupon. Tap to tear off the code." {...props} />;
}
