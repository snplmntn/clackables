"use client";

import { ball, box, puck, rod, turned } from "./engine/geo";
import { Spring, type Vec3 } from "./engine/motion";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const TALL = [1.42, 1.0, 0.86]; // the big box, the hat box and the little one
const SEAT = [0, TALL[0], TALL[0] + TALL[1]];
const PULL = 15; // gravity
const KICK = [2.3, 2.9, 3.7]; // how hard each jumps

export const presentStack = defineToy({
  view: { at: [0, 2.1, 0], from: [1.7, 1.35, 5.6], w: 4.1, h: 5.1 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const gold = kit.ink("yellow");
    const green = kit.ink("#1c8a4d");
    const stack = kit.joint(kit.root);
    const gifts = TALL.map((h, i) => ({ g: kit.joint(stack, [0, SEAT[i], 0], [0, [0.06, 0, -0.34][i], 0]), h, y: SEAT[i], v: 0, down: true, squash: new Spring(0, 240, 10), spin: new Spring(0, 60, 9) }));
    const [big, hat, small] = gifts.map((x) => x.g);

    const square = (g: typeof big, w: number, h: number, lid: number, paper: typeof main, ribbon: typeof main) => {
      kit.add(g, box(w, h - lid * 0.7, w, 0.06), paper, { at: [0, (h - lid * 0.7) / 2, 0] });
      kit.add(g, box(w + 0.12, lid, w + 0.12, 0.05), paper, { at: [0, h - lid / 2, 0] });
      for (const r of [0, Math.PI / 2]) {
        kit.add(g, box(w + 0.03, h - lid * 0.8, w * 0.17, 0.012), ribbon, { at: [0, (h - lid * 0.8) / 2, 0], rot: [0, r, 0], line: false });
        kit.add(g, box(w + 0.15, lid + 0.025, w * 0.17, 0.02), ribbon, { at: [0, h - lid / 2, 0], rot: [0, r, 0] });
      }
    };
    square(big, 1.95, TALL[0], 0.34, main, cream);
    // the hat box is round, with a deep lid and a band
    kit.add(hat, turned([[0, 0], [0.74, 0], [0.74, 0.72], [0, 0.72]], 0.05, 72), cream);
    for (let i = 0; i < 12; i++) kit.add(hat, box(0.13, 0.6, 0.02, 0.008), green, { at: [Math.sin((i / 12) * 6.283) * 0.742, 0.33, Math.cos((i / 12) * 6.283) * 0.742], rot: [0, (i / 12) * 6.283, 0], line: false });
    kit.add(hat, puck(0.82, 0.36, 0.05, 72), green, { at: [0, TALL[1] - 0.18, 0] });
    kit.add(hat, turned([[0.7, -0.07], [0.84, -0.07], [0.84, 0.07], [0.7, 0.07]], 0.02, 72), gold, { at: [0, TALL[1] - 0.18, 0] });
    square(small, 0.84, TALL[2], 0.24, gold, main);
    const bow = kit.joint(small, [0, TALL[2], 0]);
    const loop: Vec3[] = [[0, 0.02, 0], [0.2, 0.34, 0], [0.46, 0.4, 0], [0.5, 0.2, 0], [0.26, 0.05, 0], [0, 0.02, 0]];
    const loops = [0.2, 0.2 + Math.PI, 1.77, 1.77 + Math.PI].map((a) => {
      const g = kit.joint(bow, [0, 0, 0], [0, a, 0]);
      kit.add(g, rod(loop, 0.045), main, { scale: [1, 1, 2.4] });
      return g;
    });
    kit.add(bow, ball(0.12, 22), main, { at: [0, 0.1, 0] });
    kit.ground(0);
    return { stack, gifts, loops, at: -10, next: 3, flop: new Spring(0, 160, 7) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap) {
      s.at = time;
      s.next = 0;
      act();
    }
    // the little one jumps first; each one below then lifts whatever stands on it
    while (s.next < 3 && time - s.at > s.next * 0.62) {
      const i = 2 - s.next++;
      const { v } = s.gifts[i];
      s.gifts[i].v = reduced ? 0 : Math.max(v, KICK[i]);
      s.gifts[i].squash.v += reduced ? 1 : 3;
      s.gifts[i].spin.x -= reduced ? 0 : [0, Math.PI / 3, Math.PI * 2][i];
      hit("pop", { size: [1.7, 1.3, 1][i], gain: 0.45 });
      whoosh([300, 420, 600][i], [800, 1100, 1500][i], 0.25, 0.07);
    }
    const n = Math.max(1, Math.ceil(dt / 0.008));
    for (let k = 0; k < n; k++) {
      let floor = 0;
      s.gifts.forEach((g, i) => {
        g.v -= (PULL * dt) / n;
        g.y += (g.v * dt) / n;
        const under = i ? s.gifts[i - 1].v : 0;
        if (g.y <= floor) {
          const speed = under - g.v;
          g.y = floor;
          g.v = under;
          if (speed > 1.2) {
            g.squash.v -= speed * 0.75;
            hit("thud", { size: [1.05, 0.85, 0.65][i], gain: Math.min(0.55, speed * 0.1) });
            if (i === 2) {
              hit("bell", { size: 0.6, gain: 0.12 });
              s.flop.v -= speed;
            }
          }
        }
        floor = g.y + g.h;
      });
    }
    const flop = s.flop.to(0, dt);
    s.loops.forEach((g) => (g.rotation.z = flop * 0.16));
    s.gifts.forEach(({ g, y, squash, spin }, i) => {
      const q = squash.to(0, dt);
      g.position.y = y;
      g.scale.set(1 - q * 0.045, 1 + q * 0.055, 1 - q * 0.045);
      g.rotation.y = [0.06, 0, -0.34][i] + spin.to(0, dt) + Math.sin(time * 0.7 + i * 1.4) * 0.03 * idle;
    });
    s.stack.rotation.y = Math.sin(time * 0.45) * 0.08 * idle + pointer.x * 0.18;
    return time - s.at < 2.6;
  },
});

export function PresentStack(props: ToyProps) {
  return <Toy def={presentStack} label="Stack of presents. Tap to make them hop." {...props} />;
}
