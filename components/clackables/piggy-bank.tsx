"use client";

import * as THREE from "three";
import { box, pod, puck, ring, rod, slab, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { clamp, ease, Spring } from "./engine/motion";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const TOP = 2.52; // the slot
const REST = TOP + 0.2; // the coin's middle, waiting half in
const FALL = 0.42; // seconds from the tap until it lands inside
const NEXT = 1.15; // when the next coin arrives
const TAIL: Vec3[] = Array.from({ length: 22 }, (_, i) => {
  const a = (i / 21) * Math.PI * 3.1;
  return [-i * 0.02, Math.sin(a) * 0.15 + i * 0.006, Math.cos(a) * 0.15 - 0.15];
});

function ear() {
  const s = new THREE.Shape();
  s.moveTo(-0.3, 0).quadraticCurveTo(-0.3, 0.42, 0.06, 0.62).quadraticCurveTo(0.36, 0.36, 0.3, 0).closePath();
  return slab(s, 0.15, 0.05);
}

export const piggyBank = defineToy({
  view: { at: [0.1, 1.5, 0], from: [2.7, 1.25, 5], w: 3.95, h: 3.8 },
  drag: "turn",
  main: "pink",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const gold = kit.ink("yellow");
    const pig = kit.joint(kit.root);
    const body = kit.joint(pig, [0, 0.35, 0]);
    kit.add(body, pod(1.42, 1.12, 1.1, 0.92), main, { at: [0, 1.05, 0] });
    // snout, ears, tail
    kit.add(body, turned([[0, 0], [0.5, 0], [0.42, 0.34], [0.4, 0.52], [0, 0.52]], 0.09), main, { at: [1.18, 1, 0], rot: [0, 0, -Math.PI / 2], scale: [0.92, 1, 1.12] });
    for (const s of [1, -1]) {
      kit.add(body, puck(0.075, 0.04, 0.015), black, { at: [1.7, 1.02, s * 0.17], rot: [0, 0, Math.PI / 2], scale: [1.35, 1, 1], line: false });
      kit.add(body, ear(), main, { at: [0.82, 1.68, s * 0.62], rot: [s * 0.42, Math.PI / 2 - s * 0.35, 0] });
      for (const x of [0.72, -0.72]) {
        kit.add(pig, turned([[0, 0], [0.31, 0], [0.38, 0.4], [0.46, 0.85], [0, 0.85]], 0.07), main, { at: [x, 0, s * 0.55] });
        kit.add(pig, turned([[0, -0.01], [0.32, -0.01], [0.355, 0.17], [0, 0.17]], 0.05), black, { at: [x, 0, s * 0.55] });
      }
    }
    kit.add(body, rod(TAIL, 0.062), main, { at: [-1.36, 1.25, 0.05] });
    // the slot, with a raised lip
    kit.add(body, box(1.16, 0.1, 0.26, 0.045), main, { at: [0, TOP - 0.37, 0] });
    kit.add(body, box(0.98, 0.04, 0.11, 0.018), kit.glow("#17171b"), { at: [0, TOP - 0.32, 0], line: false });

    const coin = kit.joint(kit.root);
    const FLAT: Vec3 = [Math.PI / 2, 0, 0];
    kit.add(coin, puck(0.46, 0.1, 0.025, 48), gold, { rot: FLAT });
    for (const s of [1, -1]) {
      kit.add(coin, ring(0.34, 0.4, 0.03, 0.01, 40), gold, { at: [0, 0, s * 0.052], rot: FLAT, line: false });
      kit.add(coin, box(0.09, 0.34, 0.03, 0.012), black, { at: [0, 0, s * 0.052], line: false });
    }
    kit.ground(0);
    return { pig, body, coin, at: -10, fed: 0, state: "wait" as "wait" | "drop" | "in", squash: new Spring(0, 260, 10), rock: new Spring(0, 110, 6), seat: new Spring(0, 300, 14) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const move = reduced ? 0 : 1;
    if (tap && s.state === "wait") {
      Object.assign(s, { state: "drop", at: time });
      hit("tick", { size: 0.9, gain: 0.5 });
    }
    const t = time - s.at;
    if (s.state === "drop" && t > FALL) {
      // it lands on the others inside
      s.state = "in";
      act(++s.fed);
      hit("coin", { size: 1.25, gain: 0.5 });
      hit("coin", { size: 1.45, gain: 0.18, delay: 0.17 });
      hit("rubber", { size: 0.9, gain: 0.5 });
      s.squash.v -= 3.4 * move;
      s.rock.v += 1.9 * move;
    }
    if (s.state === "in" && t > NEXT) {
      s.state = "wait";
      hit("metal", { size: 0.8, gain: 0.14 });
      s.seat.v -= 2 * move;
    }
    const q = s.squash.to(0, dt);
    const seat = s.seat.to(0, dt);
    let y = REST + seat * 0.05;
    if (s.state === "drop") y += move * (Math.sin(clamp(t / 0.2) * Math.PI) * 0.12 - 1.35 * ease(0.16, FALL, t) ** 1.4);
    s.coin.visible = !(s.state === "in" && t < NEXT - 0.32) && !(reduced && s.state !== "wait");
    if (s.state === "in") y += (1 - clamp((t - NEXT + 0.32) / 0.32) ** 2) * 0.95;
    s.coin.position.set(0, y + q * 0.06, 0);
    s.coin.scale.setScalar(s.state === "in" ? ease(NEXT - 0.34, NEXT - 0.1, t) || 0.001 : 1);
    s.coin.rotation.y = s.state === "in" ? (1 - clamp((t - NEXT + 0.32) / 0.32)) * 4 : 0;
    s.body.scale.set(1 - q * 0.04, 1 + q * 0.07, 1 - q * 0.04);
    s.pig.rotation.z = s.rock.to(0, dt) * 0.09;
    s.pig.rotation.y = Math.sin(time * 0.5) * 0.09 * idle + pointer.x * 0.18;
    s.coin.rotation.z = s.pig.rotation.z;
    s.coin.rotation.y += s.pig.rotation.y;
    return s.state !== "wait" || !s.squash.resting || !s.rock.resting || !s.seat.resting;
  },
});

export function PiggyBank(props: ToyProps) {
  return <Toy def={piggyBank} label="Piggy bank. Tap to drop in a coin." {...props} />;
}
