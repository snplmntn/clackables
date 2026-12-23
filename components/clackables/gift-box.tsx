"use client";

import * as THREE from "three";
import { box, plate, slab, starShape } from "./engine/geo";
import { ease, Spring } from "./engine/motion";
import { createDots } from "./engine/particles";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const W = 2.3;
const H = 1.5;
const LID = 0.44; // how deep the lid is
const SEAT = H - LID + 0.12; // height of the lid's lower edge when it is on
const WIDE = 0.44; // ribbon width
const HOLD = 1.35; // seconds the lid stays up

const square = <P extends THREE.Path>(s: P, a: number, r: number) =>
  s.moveTo(-a + r, -a).absarc(a - r, -a + r, r, -Math.PI / 2, 0, false).absarc(a - r, a - r, r, 0, Math.PI / 2, false).absarc(-a + r, a - r, r, Math.PI / 2, Math.PI, false).absarc(-a + r, -a + r, r, Math.PI, Math.PI * 1.5, false) as P;
/** Four walls, open above and below, standing on y = 0. */
function walls(w: number, h: number) {
  const s = square(new THREE.Shape(), w / 2, 0.08);
  s.holes.push(square(new THREE.Path(), w / 2 - 0.09, 0.05));
  return slab(s, h, 0.025).rotateX(-Math.PI / 2).translate(0, h / 2, 0);
}
/** One loop of a bow: a teardrop of ribbon lying out along +X. */
function loop(size: number, wide: number) {
  const path = new THREE.Path().moveTo(0, 0).bezierCurveTo(0.3, 0.62, 1.1, 1.0, 1.16, 0.4).bezierCurveTo(1.2, -0.08, 0.4, -0.02, 0, 0);
  const edge = path.getPoints(20).slice(0, -1).reverse(); // anticlockwise, so the hole faces inwards
  const s = new THREE.Shape(edge);
  s.holes.push(new THREE.Path(edge.map((p) => new THREE.Vector2(0.72 + (p.x - 0.72) * 0.84, 0.36 + (p.y - 0.36) * 0.72))));
  return slab(s, wide / size, 0.02).scale(size, size, size);
}

export const giftBox = defineToy({
  view: { at: [0, 1.42, 0], from: [1.9, 1.75, 5], w: 4.15, h: 4.15 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const gift = kit.joint(kit.root);
    kit.add(gift, walls(W, H), main);
    kit.add(gift, plate(W - 0.1, W - 0.1, 0.05, 0.04), kit.glow("#1b1b20"), { at: [0, H - 0.4, 0], line: false });
    for (let i = 0; i < 4; i++) kit.add(gift, box(WIDE, H - 0.02, 0.05, 0.02).translate(0, H / 2, W / 2 + 0.005), cream, { rot: [0, (i * Math.PI) / 2, 0] });

    const lid = kit.joint(gift, [0, SEAT, 0]);
    const over = W + 0.22;
    kit.add(lid, walls(over, LID), main);
    kit.add(lid, plate(over - 0.02, over - 0.02, 0.1, 0.08), main, { at: [0, LID - 0.03, 0] });
    for (let i = 0; i < 4; i++) kit.add(lid, box(WIDE, LID + 0.02, 0.05, 0.02).translate(0, LID / 2 + 0.01, over / 2 + 0.005), cream, { rot: [0, (i * Math.PI) / 2, 0] });
    for (const r of [0, Math.PI / 2]) kit.add(lid, box(over + 0.05, 0.05, WIDE, 0.02), cream, { at: [0, LID + 0.03 + r * 0.004, 0], rot: [0, r, 0] });
    // the bow: two big loops over two small ones, tied in the middle
    const bow = kit.joint(lid, [0, LID + 0.07, 0]);
    const loops = [0, Math.PI, 1.15, 1.15 + Math.PI].map((r, i) => {
      const g = kit.joint(bow, [0, i < 2 ? 0.05 : 0.02, 0], [0, r, 0]);
      kit.add(g, loop(i < 2 ? 0.98 : 0.74, 0.4), cream);
      return g;
    });
    kit.add(bow, box(0.34, 0.3, 0.44, 0.11), cream, { at: [0, 0.15, 0] });

    const star = kit.joint(gift, [0, 0.8, 0]);
    kit.add(star, slab(starShape(0.52, 0.52), 0.2, 0.05), kit.glow("#ffc21a"));
    kit.ground(0);
    return {
      gift, lid, bow, loops, star, at: -10, busy: false, landed: true,
      bits: [createDots(kit, { main: "#e0151d" }, 40, 0.24), createDots(kit, "#ffc21a", 40, 0.24)],
      up: new Spring(0, 150, 12), rise: new Spring(0, 120, 9), squash: new Spring(0, 240, 12), flop: new Spring(0, 170, 7),
    };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const move = reduced ? 0 : 1;
    if (tap && !s.busy) {
      Object.assign(s, { busy: true, landed: false, at: time });
      hit("pop", { size: 1.25 });
      hit("plastic", { size: 1.3, gain: 0.35 });
      whoosh(500, 1700, 0.4, 0.12);
      s.squash.v -= 3 * move;
      s.flop.v -= 5 * move;
      act();
      if (!reduced)
        for (let i = 0; i < 44; i++) {
          const a = i * 2.4;
          const out = 0.5 + (i % 5) * 0.22;
          s.bits[i % 2].emit(new THREE.Vector3(Math.cos(a) * 0.6, H, Math.sin(a) * 0.6), new THREE.Vector3(Math.cos(a) * out, 2.6 + (i % 7) * 0.35, Math.sin(a) * out), 0.75 + (i % 4) * 0.12);
        }
    }
    const t = time - s.at;
    const open = s.busy && t < HOLD;
    let up = s.up.to(open ? 1 : 0, dt);
    if (up <= 0) {
      up = s.up.x = 0;
      s.up.v = 0;
      if (s.busy && !open && !s.landed) {
        s.landed = true;
        s.busy = false;
        hit("thud", { size: 0.75, gain: 0.6 });
        hit("wood", { size: 1.2, gain: 0.35 });
        s.squash.v -= 2.4 * move;
        s.flop.v += 4 * move;
      }
    }
    s.lid.position.y = SEAT + up * (reduced ? 0.5 : 0.8);
    s.lid.rotation.set(up * -0.14, 0, up * 0.2 + Math.sin(time * 3) * 0.02 * up * idle);
    const flop = s.flop.to(0, dt);
    s.loops.forEach((g) => (g.rotation.z = flop * 0.22));
    const r = s.rise.to(open && t > 0.06 ? 1 : 0, dt);
    s.star.position.y = 0.72 + r * 0.98;
    s.star.rotation.y = ease(0, 1.1, t) * Math.PI * 2 * move;
    s.star.visible = r > 0.03;
    const q = s.squash.to(0, dt);
    s.gift.scale.set(1 - q * 0.04, 1 + q * 0.07, 1 - q * 0.04);
    s.gift.rotation.y = Math.sin(time * 0.5) * 0.08 * idle + pointer.x * 0.2;
    const loose = s.bits.map((b) => b.step(dt, 6)).some(Boolean);
    return s.busy || loose || !s.squash.resting || !s.flop.resting;
  },
});

export function GiftBox(props: ToyProps) {
  return <Toy def={giftBox} label="Gift box. Tap to pop the lid." {...props} />;
}
