"use client";

import * as THREE from "three";
import { ball, box, puck, rod, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { ease, Spring } from "./engine/motion";
import { createDots } from "./engine/particles";
import { createPrint, words } from "./engine/print";
import { blip, hit, play } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const R = 1.02;
const TOP = 3.55;
const LOW = 2.08;
const DROP = 2; // seconds the ball takes to come down

/** The ball's triangles, a third of them at a time, and the struts between them. */
function facets(r: number, pick: (i: number) => boolean) {
  const src = new THREE.IcosahedronGeometry(r, 1).attributes.position;
  const out: number[] = [];
  for (let f = 0; f < src.count / 3; f++) if (pick(f)) for (let k = 0; k < 9; k++) out.push(src.array[f * 9 + k]);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
  g.computeVertexNormals();
  return g;
}
function struts(r: number) {
  const p = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(r, 1), 1).attributes.position;
  return Array.from({ length: p.count / 2 }, (_, i): [Vec3, Vec3] => [[p.getX(i * 2), p.getY(i * 2), p.getZ(i * 2)], [p.getX(i * 2 + 1), p.getY(i * 2 + 1), p.getZ(i * 2 + 1)]]);
}

export const midnightBall = defineToy({
  view: { at: [0, 2.42, 0], from: [0.8, 0.7, 5], w: 3.6, h: 5.85 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const cream = kit.ink("cream");
    const all = kit.joint(kit.root);
    // a stepped rooftop with a lit sign, and the pole
    kit.add(all, box(3, 0.2, 2, 0.07), black, { at: [0, 0.1, 0] });
    kit.add(all, box(2.7, 0.66, 1.7, 0.1), main, { at: [0, 0.52, 0] });
    kit.add(all, box(2.3, 0.5, 0.08, 0.03), black, { at: [0, 0.52, 0.86] });
    kit.add(all, turned([[0, 0], [0.62, 0], [0.55, 0.12], [0.2, 0.18], [0.16, 0.26], [0, 0.26]], 0.03), black, { at: [0, 0.84, 0] });
    kit.add(all, rod([[0, 0.9, 0], [0, 4.86, 0]], 0.07, false), steel);
    kit.add(all, ball(0.13), kit.ink("yellow"), { at: [0, 4.92, 0] });
    const sign = createPrint(all, { w: 2.2, h: 0.42, at: [0, 0.52, 0.915], px: 768 });
    const orb = kit.joint(all, [0, TOP, 0]);
    kit.add(orb, facets(R, () => true), main);
    for (const [a, b] of struts(R + 0.005)) kit.add(orb, rod([a, b], 0.02, false), cream, { line: false });
    for (const s of [1, -1]) kit.add(orb, puck(0.2, 0.16, 0.04), black, { at: [0, s * (R - 0.02), 0] });
    const lit = [0, 1, 2].map((k) => {
      const g = kit.joint(orb);
      kit.add(g, facets(R + 0.012, (i) => (i * 7) % 3 === k), kit.glow(["#ffc21a", "#fff6d8", "#ffe28a"][k]), { line: false });
      return g;
    });
    kit.ground(0);
    return { all, orb, lit, sign, dots: createDots(kit, "#ffc21a", 80, 0.5), at: -10, dropping: false, down: false, notch: 0, y: new Spring(TOP, 70, 11), bump: new Spring(0, 220, 11) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const now = new Date();
    // all January still belongs to the year that just began
    const text = props.text?.trim() || String(now.getFullYear() + (now.getMonth() ? 1 : 0));
    const left = (new Date(now.getFullYear() + 1, 0, 1).getTime() - now.getTime()) / 1000;
    const eve = !s.down && !s.dropping && left <= DROP; // on New Year's Eve it comes down by itself, to land at midnight
    const on = s.down && !s.dropping;
    s.sign.show(text + on, words(text, { color: on ? "#ffd24a" : "#fff4dc", weight: 800, pad: 0.12 }));
    if ((tap && !s.dropping) || eve) {
      s.down = !s.down;
      s.at = time;
      s.notch = 0;
      if (s.down) {
        s.dropping = true;
        hit("latch", { size: 1.2, gain: 0.5 });
      } else {
        blip(300, { to: 620, dur: 0.4, gain: 0.06 });
        hit("latch", { delay: 0.5, gain: 0.5 });
      }
      act(s.down);
    }
    const t = time - s.at;
    if (s.dropping) {
      const u = reduced ? 1 : Math.min(1, t / DROP);
      // it comes down in counted steps, the last ones the longest
      const n = Math.floor(u * 8);
      const k = (n + ease(0.35, 1, u * 8 - n)) / 8;
      s.y.x = TOP + (LOW - TOP) * Math.min(1, k);
      s.y.v = 0;
      if (n !== s.notch) {
        s.notch = n;
        if (n < 8) hit("tick", { size: 1.5, gain: 0.6 });
      }
      if (u >= 1) {
        s.dropping = false;
        s.at = time;
        hit("thud", { size: 0.9, gain: 0.7 });
        hit("bell", { size: 1.2, gain: 0.5, delay: 0.02 });
        play("chime", { delay: 0.15, gain: 0.8 });
        s.bump.v -= reduced ? 0 : 3;
        if (!reduced)
          for (let i = 0; i < 60; i++) {
            const a = i * 2.4;
            const y = 1 - ((i + 0.5) / 60) * 2;
            const r = Math.sqrt(1 - y * y);
            const d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
            s.dots.emit(d.clone().multiplyScalar(R + 0.1).add(new THREE.Vector3(0, LOW, 0)), d.multiplyScalar(1.6 + (i % 4) * 0.4), 0.6 + (i % 5) * 0.12);
          }
      }
    } else s.y.to(s.down ? LOW : TOP, dt);
    const b = s.bump.to(0, dt);
    s.orb.position.y = s.y.x + b * 0.06;
    s.orb.rotation.y = time * 0.25 * idle + (s.dropping ? 0 : b * 0.2);
    // panels light in turn: a few on the way down, all of them at midnight
    const beat = Math.floor(time * (on ? 5 : 1.2) * idle);
    s.lit.forEach((g, i) => void (g.visible = on ? idle === 0 || t < 0.5 || (beat + i) % 3 !== 0 : (beat + i) % 3 === 0));
    s.all.rotation.y = Math.sin(time * 0.45) * 0.07 * idle + pointer.x * 0.16;
    return s.dots.step(dt, 1.5) || s.dropping || !s.y.resting || !s.bump.resting || t < 1;
  },
});

export function MidnightBall(props: ToyProps) {
  return <Toy def={midnightBall} label="Midnight ball. Tap to drop it." {...props} />;
}
