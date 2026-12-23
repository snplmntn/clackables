"use client";

import * as THREE from "three";
import { box, puck, ring, slab, starShape } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { clamp, ease, Spring } from "./engine/motion";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const R = 1.5;
const THICK = 0.3;
const AIR = 0.95; // seconds in the air
const FACE: Vec3 = [Math.PI / 2, 0, 0];

/** The figure on the back: a 1 with a flag and a foot. */
function one() {
  const s = new THREE.Shape();
  ([[-0.36, -0.68], [0.4, -0.68], [0.4, -0.44], [0.17, -0.44], [0.17, 0.68], [-0.08, 0.68], [-0.42, 0.42], [-0.42, 0.14], [-0.11, 0.33], [-0.11, -0.44], [-0.36, -0.44]] as const).forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return slab(s, 0.16, 0.035);
}

export const coin = defineToy({
  view: { at: [0, 1.95, 0], from: [1.15, 0.7, 5], w: 3.9, h: 4.15 },
  drag: "turn",
  main: "yellow",
  build(kit) {
    const main = kit.ink("main");
    const spot = kit.joint(kit.root);
    const disc = kit.joint(spot);
    kit.add(disc, puck(R, THICK, 0.05, 80), main, { rot: FACE });
    // a milled edge
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      kit.add(disc, box(0.05, 0.06, THICK - 0.09, 0.015), main, { at: [Math.cos(a) * R, Math.sin(a) * R, 0], rot: [0, 0, a], line: false });
    }
    for (const s of [1, -1]) {
      kit.add(disc, ring(R - 0.2, R - 0.03, 0.09, 0.03, 80), main, { at: [0, 0, s * (THICK / 2 + 0.02)], rot: FACE });
      // a ring of beads inside the rim
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        kit.add(disc, puck(0.04, 0.05, 0.018, 12), main, { at: [Math.cos(a) * 1.16, Math.sin(a) * 1.16, s * (THICK / 2 + 0.015)], rot: FACE });
      }
    }
    kit.add(disc, slab(starShape(0.9, 0.5), 0.18, 0.05), kit.ink("cream"), { at: [0, -0.04, THICK / 2 + 0.05] });
    kit.add(disc, one(), kit.ink("cream"), { at: [0, 0, -THICK / 2 - 0.04], rot: [Math.PI, 0, 0] }); // upright once it has gone end over end
    kit.ground(0);
    return { spot, disc, half: 0, from: 0, at: -10, flying: false, bounce: new Spring(0, 170, 9), wobble: new Spring(0, 95, 4) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const move = reduced ? 0 : 1;
    if (tap && !s.flying) {
      Object.assign(s, { flying: true, at: time, from: s.half });
      // three turns, and a half more when it changes sides
      s.half += Math.random() < 0.5 ? 6 : 5;
      hit("bell", { size: 0.62, gain: 0.35 });
      whoosh(700, 2200, 0.5, 0.08);
    }
    const t = clamp((time - s.at) / (reduced ? 0.25 : AIR));
    if (s.flying && t >= 1) {
      s.flying = false;
      hit("coin", { gain: 0.6 });
      hit("coin", { gain: 0.2, delay: 0.16, size: 0.95 });
      s.bounce.v -= 3.2 * move;
      s.wobble.v += 3.6 * move;
      act(s.half % 2 ? "tails" : "heads");
    }
    const air = s.flying ? 4 * t * (1 - t) * move : 0;
    const turn = s.flying ? s.from + (s.half - s.from) * (0.12 * ease(0, 1, t) + 0.88 * t) : s.half;
    const small = 1 - air * 0.22; // drawn in as it rises, so the whole toss stays in view
    s.disc.scale.setScalar(small);
    s.spot.position.y = 1.78 + air * 0.62 + s.bounce.to(0, dt) * 0.1 + Math.sin(time * 1.5) * 0.05 * idle;
    s.disc.rotation.x = (reduced ? s.half : turn) * Math.PI;
    const w = s.wobble.to(0, dt);
    s.spot.rotation.set(0, w * 0.3 + Math.sin(time * 0.6) * 0.3 * idle + pointer.x * 0.35, w * 0.05);
    return s.flying || !s.bounce.resting || !s.wobble.resting;
  },
});

export function Coin(props: ToyProps) {
  return <Toy def={coin} label="Coin. Tap to flip." {...props} />;
}
