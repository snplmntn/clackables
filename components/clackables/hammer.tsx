"use client";

import * as THREE from "three";
import { box, puck, rod, slab, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { clamp, ease, lerp, Spring } from "./engine/motion";
import { createDots } from "./engine/particles";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const SIDE: Vec3 = [0, 0, Math.PI / 2];
const NAIL = -1.0; // where the nail stands
const WOOD = 0.92; // top of the block
const PROUD = 0.74; // how far the nail stands out at first
const HAND = 1.75; // where the swing turns
const BLOWS = [0.5, 0.95, 1.4];
const LEFT = [1, 0.62, 0.28, 0]; // of the nail, after each blow
const UP = -0.22; // the hammer held ready

/** The claw end of the head, seen from the side: it curves down to a point. */
function claw() {
  const s = new THREE.Shape();
  s.moveTo(-0.17, 0.02);
  s.lineTo(0.17, 0.02);
  s.quadraticCurveTo(0.18, 0.46, 0.62, 0.78);
  s.quadraticCurveTo(0.08, 0.74, -0.17, 0.3);
  s.closePath();
  return s;
}

export const hammer = defineToy({
  view: { at: [0.12, 1.92, 0], from: [1.3, 1.3, 5], w: 4.6, h: 4.65 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const pine = kit.ink("#d9a566", 0);
    const grain = kit.ink("#a4663a", 0);
    const all = kit.joint(kit.root);
    // a length of timber, with its rings showing at the ends
    const wood = kit.joint(all);
    kit.add(wood, box(3.5, WOOD, 1.15, 0.05), pine, { at: [0.12, WOOD / 2, 0] });
    for (const [y, a, b] of [[0.2, -1.5, 0.6], [0.36, -0.7, 1.65], [0.54, -1.45, 0.1], [0.55, 0.5, 1.6], [0.72, -0.9, 1.3]]) kit.add(wood, rod([[a, y, 0.578], [(a + b) / 2, y + 0.035, 0.578], [b, y - 0.01, 0.578]], 0.011), grain, { line: false });
    for (const [z, a, b] of [[-0.34, -1.4, 0.9], [-0.1, -0.5, 1.6], [0.2, -0.2, 1.7], [0.4, -1.5, 0.7]]) kit.add(wood, rod([[a, WOOD + 0.002, z], [(a + b) / 2, WOOD + 0.002, z + 0.03], [b, WOOD + 0.002, z]], 0.01), grain, { line: false });
    for (const s of [1, -1]) for (const r of [0.12, 0.24, 0.36]) kit.add(wood, turned([[r, 0], [r + 0.022, 0], [r + 0.022, 0.012], [r, 0.012]], 0, 40), grain, { at: [0.12 + s * 1.75, 0.44, 0.08], rot: SIDE, line: false });
    // two nails already home
    for (const x of [-0.25, 0.5]) kit.add(wood, puck(0.13, 0.04, 0.015, 24), steel, { at: [x, WOOD + 0.02, 0] });

    const nail = kit.joint(all, [NAIL, WOOD, 0]);
    kit.add(nail, rod([[0, -0.1, 0], [0, PROUD, 0]], 0.05, false), steel);
    kit.add(nail, puck(0.15, 0.06, 0.02, 28), steel, { at: [0, PROUD, 0] });

    // the hammer lies along the swing: its hand on the right, its face over the nail
    const swing = kit.joint(all, [HAND, 0, 0]);
    const tool = kit.joint(swing);
    const reach = NAIL - HAND;
    kit.add(tool, turned([[0, 0], [0.13, 0], [0.155, 0.3], [0.115, 1.5], [0.125, 2.15], [0, 2.15]], 0.04), main, { at: [reach + 2.12, 0, 0], rot: SIDE, scale: [1.15, 1, 0.85] });
    kit.add(tool, turned([[0, 0], [0.2, 0], [0.205, 0.12], [0.165, 0.3], [0.18, 0.62], [0.16, 0.98], [0.13, 1.1], [0, 1.1]], 0.06), black, { at: [0.3, 0, 0], rot: SIDE, scale: [1.1, 1, 0.9] });
    for (let i = 0; i < 4; i++) kit.add(tool, turned([[0.12, 0], [0.19, 0], [0.19, 0.05], [0.12, 0.05]], 0.015, 28), main, { at: [-0.02 - i * 0.16, 0, 0], rot: SIDE, scale: [1.1, 1, 0.9], line: false });
    const head = kit.joint(tool, [reach, 0, 0]);
    kit.add(head, box(0.44, 0.5, 0.42, 0.09), steel);
    kit.add(head, turned([[0, -0.74], [0.21, -0.74], [0.235, -0.68], [0.235, -0.54], [0.15, -0.46], [0.15, -0.2], [0, -0.2]], 0.03), steel);
    for (const s of [1, -1]) kit.add(head, slab(claw(), 0.15, 0.03), steel, { at: [0, 0.2, s * 0.11], rot: [s * 0.08, 0, 0] });
    kit.ground(0);
    return { all, wood, nail, swing, dust: createDots(kit, "#d9a566", 80, 0.4), at: -10, going: false, blow: 3, left: 1, from: 1, ready: UP, hop: new Spring(0, 260, 11), ring: new Spring(0, 380, 9) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const m = reduced ? 0 : 1;
    if (tap && !s.going) {
      Object.assign(s, { going: true, at: time, blow: 0 });
      // the last nail is home, so a new one is set
      if (s.left < 0.5) hit("tick", { size: 1, gain: 0.6 });
    }
    const t = s.going ? time - s.at : 0;
    if (s.going && s.blow === 0) s.left = Math.max(s.left, ease(0, 0.2, t));
    let turn = UP;
    if (s.going) {
      const i = s.blow;
      const next = BLOWS[i];
      if (next !== undefined && t >= next) {
        s.left = LEFT[i + 1];
        s.blow++;
        const last = i === BLOWS.length - 1;
        hit("metal", { size: 1.35 - i * 0.12, gain: 0.5 });
        hit("wood", { size: 1.5 - i * 0.1, gain: last ? 0.9 : 0.6 });
        s.hop.v -= (last ? 4.4 : 3) * m;
        s.ring.v += 3 * m;
        if (m) for (let n = 0; n < 9 + i * 5; n++) {
          const a = Math.random() * Math.PI * 2;
          s.dust.emit(new THREE.Vector3(NAIL + Math.cos(a) * 0.12, WOOD + 0.05, Math.sin(a) * 0.12), new THREE.Vector3(Math.cos(a) * 1.3, 1 + Math.random() * 1.3, Math.sin(a) * 1.3), 0.3 + Math.random() * 0.3);
        }
        if (last) act();
      }
      // wound up between blows, and fast into each one
      const k = s.blow;
      if (k < BLOWS.length) {
        const start = k ? BLOWS[k - 1] : 0;
        const u = clamp((t - start) / (BLOWS[k] - start));
        const high = -0.4 - k * 0.05;
        turn = u < 0.62 ? lerp(k ? 0 : UP, high, ease(0, 0.6, u)) : high * (1 - ((u - 0.62) / 0.38) ** 2);
        if (u > 0.6 && s.ready < high + 0.05 && s.ready > -2) {
          whoosh(300, 900, 0.16, 0.12);
          s.ready = -9;
        } else if (u < 0.6) s.ready = turn;
      } else {
        const u = t - BLOWS[2];
        turn = UP * ease(0.22, 0.75, u);
        if (u > 0.8) s.going = false;
      }
    }
    if (reduced) turn = UP + (turn - UP) * 0.25;
    const face = WOOD + s.left * PROUD + 0.03 + 0.74;
    s.swing.position.y = face + (s.going ? 0 : Math.sin(time * 1.4) * 0.025 * idle);
    s.swing.rotation.z = turn + s.ring.to(0, dt) * 0.012 + Math.sin(time * 1.1) * 0.02 * idle * (s.going ? 0 : 1);
    s.nail.position.y = WOOD + 0.02 - (1 - s.left) * PROUD;
    s.nail.rotation.z = s.ring.x * 0.02 * s.left;
    const j = s.hop.to(0, dt);
    s.wood.scale.y = 1 + j * 0.03;
    s.all.rotation.y = Math.sin(time * 0.45) * 0.06 * idle + pointer.x * 0.16;
    const loose = s.dust.step(dt, 6);
    return s.going || loose || !s.hop.resting || !s.ring.resting;
  },
});

export function Hammer(props: ToyProps) {
  return <Toy def={hammer} label="Hammer. Tap to drive in the nail." {...props} />;
}
