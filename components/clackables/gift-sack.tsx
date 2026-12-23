"use client";

import * as THREE from "three";
import { ball, box, puck, rod, turned } from "./engine/geo";
import { clamp, ease, Spring, type Vec3 } from "./engine/motion";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const MOUTH = 2.42; // height of the opening
const BACK = 2.3; // when the presents start hopping home
const FLY = 0.46;

type Home = { in: Vec3; out: Vec3; turn: number; size: number };
const HOMES: Home[] = [
  { in: [-0.34, 2.42, 0.1], out: [-1.55, 0.31, 1.1], turn: 0.4, size: 0.62 },
  { in: [0.34, 2.46, -0.04], out: [1.62, 0.36, 0.75], turn: -0.3, size: 0.72 },
  { in: [0.02, 2.56, -0.26], out: [0.35, 0.27, 1.5], turn: 0.9, size: 0.54 },
];

export const giftSack = defineToy({
  view: { at: [0, 1.38, 0.2], from: [0.8, 1.5, 6], w: 4.6, h: 3.9 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main", 0.4);
    const gold = kit.ink("yellow");
    const fur = kit.ink("#fbf8f2", 0);
    const all = kit.joint(kit.root);
    const sack = kit.joint(all);
    // a full belly gathered in at the neck, its folds deepest where the cord bites
    const body = turned([[0, 0], [0.9, 0], [1.28, 0.42], [1.26, 1.05], [0.92, 1.62], [0.62, 1.92], [0.72, 2.12], [0.92, 2.34], [0.84, 2.36], [0.6, 2.1], [0, 2.1]], 0.2, 160);
    const p = body.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const a = Math.atan2(z, x);
      const fold = Math.cos(a * 11) * 0.075 * Math.exp(-(((y - 1.9) / 0.42) ** 2)) + Math.sin(a * 3 + y * 2) * 0.035 * ease(0.1, 0.7, y) * (1 - ease(1.2, 1.7, y));
      p.setXYZ(i, x * (1 + fold), y, z * (1 + fold) * 0.92);
    }
    body.computeVertexNormals();
    kit.add(sack, body, main);
    kit.add(sack, puck(0.7, 0.03, 0.01), kit.glow("#1b1b20"), { at: [0, 2.2, 0], line: false });
    const trim = new THREE.TorusGeometry(0.9, 0.17, 24, 96).rotateX(Math.PI / 2);
    const [q, n] = [trim.attributes.position, trim.attributes.normal];
    for (let i = 0; i < q.count; i++) {
      const k = 0.022 * (Math.sin(q.getX(i) * 11) * Math.sin(q.getZ(i) * 11 + 1) + Math.sin(q.getY(i) * 15));
      q.setXYZ(i, q.getX(i) + n.getX(i) * k, q.getY(i) + n.getY(i) * k, q.getZ(i) + n.getZ(i) * k);
    }
    trim.computeVertexNormals();
    kit.add(sack, trim, fur, { at: [0, MOUTH - 0.02, 0], scale: [1, 1, 0.92] });
    // the cord and its tassels
    kit.add(sack, new THREE.TorusGeometry(0.69, 0.07, 14, 60).rotateX(Math.PI / 2), gold, { at: [0, 1.89, 0], scale: [1, 1, 0.93] });
    for (const s of [1, -1]) {
      kit.add(sack, rod([[s * 0.02, 1.88, 0.68], [s * 0.2, 1.66, 0.9], [s * 0.26, 1.36, 1.1]], 0.05), gold);
      kit.add(sack, ball(0.1, 20), gold, { at: [s * 0.26, 1.34, 1.11] });
      kit.add(sack, turned([[0, -0.3], [0.13, -0.3], [0.08, 0], [0, 0]], 0.02, 24), gold, { at: [s * 0.27, 1.28, 1.14], rot: [-0.22, 0, 0] });
    }
    kit.add(sack, ball(0.11, 20), gold, { at: [0, 1.89, 0.67] });

    const wraps = [[kit.ink("#1c8a4d"), gold], [kit.ink("cream"), main], [gold, main]] as const;
    const gifts = HOMES.map((h, i) => {
      const g = kit.joint(all, h.in);
      const [paper, ribbon] = wraps[i];
      const a = h.size;
      kit.add(g, box(a, a, a, 0.05), paper);
      for (const r of [0, Math.PI / 2]) kit.add(g, box(a + 0.02, a + 0.02, a * 0.2, 0.012), ribbon, { rot: [0, r, 0], line: false });
      for (const s of [1, -1]) kit.add(g, rod([[0, a / 2, 0], [s * a * 0.32, a * 0.82, 0], [s * a * 0.42, a * 0.62, 0], [0, a / 2, 0]], a * 0.07), ribbon);
      return { g, h, state: 0, squash: new Spring(0, 260, 11) };
    });
    kit.ground(0);
    return { all, sack, gifts, at: -10, tip: new Spring(0, 90, 8), squash: new Spring(0, 200, 10) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const move = reduced ? 0 : 1;
    if (tap && s.gifts.every((g) => g.state === 0)) {
      s.at = time;
      s.gifts.forEach((g) => (g.state = 1));
      s.squash.v -= 3 * move;
      hit("paper", { size: 1.4, gain: 0.5 });
      whoosh(350, 1100, 0.4, 0.12);
      act();
    }
    const t = time - s.at;
    s.gifts.forEach((gift, i) => {
      const { g, h, squash } = gift;
      const out = clamp((t - 0.16 - i * 0.14) / FLY);
      const home = clamp((t - BACK - i * 0.2) / FLY);
      const k = t < 9 ? out - home : 0;
      if (gift.state === 1 && out >= 1) {
        gift.state = 2;
        hit("wood", { size: 1.1 - i * 0.12, gain: 0.5 });
        squash.v -= 3 * move;
      } else if (gift.state === 2 && t > BACK + i * 0.2) {
        gift.state = 3;
        hit("pop", { size: 1.1 - i * 0.12, gain: 0.35 });
      } else if (gift.state === 3 && home >= 1) {
        gift.state = 0;
        hit("rubber", { size: 1, gain: 0.4 });
        s.squash.v -= 1.3 * move;
      }
      const at = (n: 0 | 1 | 2) => h.in[n] + (h.out[n] - h.in[n]) * k;
      const arc = Math.sin(k * Math.PI) * (reduced ? 0 : 0.75);
      const q = squash.to(0, dt);
      g.position.set(at(0), at(1) + arc + q * 0.03, at(2) + Math.sin(k * Math.PI) * 0.35);
      const spin = k * Math.PI * 2 * move;
      g.rotation.set(spin + 0.12 * (1 - k), h.turn + k * 0.6, (1 - k) * [0.22, -0.2, 0.08][i]);
      g.scale.set(1 - q * 0.05, 1 + q * 0.09, 1 - q * 0.05);
    });
    const lean = s.tip.to(t < 0.75 ? 1 : 0, dt) * move;
    s.sack.rotation.x = Math.max(0, lean) * 0.2;
    const q = s.squash.to(0, dt);
    s.sack.scale.set(1 - q * 0.05, 1 + q * 0.06, 1 - q * 0.05);
    s.all.rotation.y = Math.sin(time * 0.5) * 0.07 * idle + pointer.x * 0.15;
    return t < 4 || !s.squash.resting;
  },
});

export function GiftSack(props: ToyProps) {
  return <Toy def={giftSack} label="Sack of presents. Tap to spill it." {...props} />;
}
