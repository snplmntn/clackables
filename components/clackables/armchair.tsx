"use client";

import { box, pod, puck, rod, slab, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { clamp, Spring } from "./engine/motion";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";
import * as THREE from "three";

const SEAT = 1.36; // top of the cushion
const HOP = 11; // how hard the pillow is thrown
const FALL = 21;

/** The back seen from the front: broad shoulders that curve in to the arms. */
function back() {
  const s = new THREE.Shape();
  s.moveTo(-1.08, 0);
  s.bezierCurveTo(-1.2, 0.9, -1.42, 1.5, -1.12, 1.98);
  s.bezierCurveTo(-0.8, 2.3, 0.8, 2.3, 1.12, 1.98);
  s.bezierCurveTo(1.42, 1.5, 1.2, 0.9, 1.08, 0);
  s.closePath();
  return s;
}

export const armchair = defineToy({
  view: { at: [0, 1.52, 0], from: [2, 1.35, 5], w: 3.95, h: 3.7 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main", 0);
    const black = kit.ink("black");
    const cream = kit.ink("cream", 0);
    const wood = kit.ink("brown");
    const all = kit.joint(kit.root);
    for (const x of [1, -1]) for (const z of [1, -1]) kit.add(all, turned([[0, 0], [0.07, 0], [0.13, 0.44], [0, 0.44]], 0.02), wood, { at: [x * 1.04, 0, z * 0.78], rot: [z * -0.14, 0, x * 0.14] });
    const body = kit.joint(all, [0, 0.36, 0]);
    kit.add(body, box(2.3, 0.52, 2.0, 0.16), main, { at: [0, 0.28, 0] });
    // a padded back, buttoned and piped
    const rear = kit.joint(body, [0, 0.42, -0.72], [-0.16, 0, 0]);
    kit.add(rear, slab(back(), 0.5, 0.17), main);
    kit.add(rear, pod(0.92, 0.86, 0.2, 0.62), main, { at: [0, 1.22, 0.24] });
    for (const [x, y] of [[-0.42, 1.55], [0, 1.55], [0.42, 1.55], [-0.22, 1.18], [0.22, 1.18]]) kit.add(rear, pod(0.055, 0.055, 0.03), black, { at: [x, y, 0.435], line: false });
    // rolled arms with round fronts
    for (const s of [1, -1]) {
      kit.add(body, box(0.44, 0.92, 1.86, 0.14), main, { at: [s * 1.16, 0.5, 0.06] });
      kit.add(body, puck(0.31, 1.96, 0.1), main, { at: [s * 1.2, 0.98, 0.08], rot: [Math.PI / 2, 0, 0] });
      kit.add(body, puck(0.2, 0.05, 0.02), cream, { at: [s * 1.2, 0.98, 1.06], rot: [Math.PI / 2, 0, 0], line: false });
      kit.add(body, puck(0.05, 0.06, 0.02, 16), black, { at: [s * 1.2, 0.98, 1.09], rot: [Math.PI / 2, 0, 0], line: false });
    }
    const seat = kit.joint(body, [0, 0.54, 0.16]);
    kit.add(seat, pod(0.92, 0.25, 0.94, 0.42), main, { at: [0, 0.24, 0] });
    const hem = Array.from({ length: 49 }, (_, i): Vec3 => {
      const a = (i / 48) * Math.PI * 2;
      const pw = (v: number) => Math.sign(v) * Math.abs(v) ** 0.42;
      return [pw(Math.cos(a)) * 0.93, 0.24, pw(Math.sin(a)) * 0.95];
    });
    kit.add(seat, rod(hem, 0.022), black, { line: false });
    // the loose pillow
    const pillow = kit.joint(all);
    const g = pod(0.5, 0.5, 0.2, 0.38);
    const p = g.attributes.position;
    // corners pulled out to points
    for (let i = 0; i < p.count; i++) {
      const [px, py] = [p.getX(i), p.getY(i)];
      p.setXY(i, px * (0.86 + 0.56 * py * py), py * (0.86 + 0.56 * px * px));
    }
    g.computeVertexNormals();
    kit.add(pillow, g, kit.ink("yellow", 0));
    for (const x of [-0.17, 0, 0.17]) kit.add(pillow, box(0.06, 0.62, 0.02, 0.008), cream, { at: [x, 0, 0.2], line: false });
    kit.ground(0);
    return { all, body, rear, seat, pillow, y: 0, v: 0, turn: 0, away: false, sat: false, at: -10, bounces: 0, squash: new Spring(0, 170, 7), lean: new Spring(0, 130, 8), flop: new Spring(0, 200, 9) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const m = reduced ? 0 : 1;
    if (tap && !s.away) {
      // the seat is pressed down first, then throws the pillow
      Object.assign(s, { sat: true, away: true, at: time, bounces: 0 });
      hit("rubber", { size: 1.8, gain: 0.6 });
      hit("paper", { size: 2.2, gain: 0.25 });
      act();
    }
    const t = time - s.at;
    if (s.sat && t > 0.15) {
      s.sat = false;
      s.v = HOP * (m ? 0.62 : 0.12);
      s.squash.v += 13 * (m || 0.2);
      s.lean.v += 2.6 * m;
      whoosh(300, 800, 0.35, 0.14);
    }
    const sq = s.squash.to(s.sat ? -1 : 0, dt);
    if (s.away && !s.sat) {
      s.v -= FALL * dt;
      s.y += s.v * dt;
      s.turn += dt * (s.bounces ? 0 : 1);
      if (s.y < 0 && s.v < 0) {
        s.y = 0;
        s.flop.v -= Math.min(7, -s.v);
        s.squash.v += s.v * 0.75;
        hit("thud", { size: 0.95 + s.bounces * 0.1, gain: clamp(-s.v * 0.1, 0.1, 0.6) });
        s.v *= -0.36;
        s.bounces++;
        if (s.v < 0.9) {
          s.v = 0;
          s.away = false;
        }
      }
    }
    const air = (2 * HOP * 0.62) / FALL;
    const spin = s.bounces || !s.away || s.sat ? 1 : clamp((t - 0.15) / air);
    s.seat.scale.set(1 - sq * 0.03, 1 + sq * 0.3, 1 - sq * 0.03);
    s.body.scale.y = 1 + sq * 0.05;
    s.rear.rotation.x = -0.16 - s.lean.to(0, dt) * 0.04 - sq * 0.02;
    const f = s.flop.to(0, dt);
    s.pillow.position.set(0.26, SEAT + 0.42 + s.y + Math.min(0, sq) * 0.13 + f * 0.02, -0.12 + Math.min(s.y, 1) * 0.35);
    s.pillow.rotation.set(-0.28 + (m && s.away && !s.bounces && !s.sat ? spin * Math.PI * 2 : 0), -0.12, 0.13 + f * 0.03);
    s.pillow.scale.set(1 - f * 0.03, 1 + f * 0.05, 1);
    s.all.rotation.y = Math.sin(time * 0.45) * 0.07 * idle + pointer.x * 0.17;
    return s.away || !s.squash.resting || !s.flop.resting || !s.lean.resting;
  },
});

export function Armchair(props: ToyProps) {
  return <Toy def={armchair} label="Armchair. Tap to bounce on it." {...props} />;
}
