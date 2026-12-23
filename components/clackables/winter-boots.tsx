"use client";

import * as THREE from "three";
import { ball, box, pill, puck, rod } from "./engine/geo";
import type { Kit } from "./engine/ink";
import type { Vec3 } from "./engine/motion";
import { clamp, ease, Spring } from "./engine/motion";
import { createDots } from "./engine/particles";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const STOMPS = [0.05, 0.42, 0.79, 1.16]; // left, right, left, right
const STEP = 0.36;
const SNOWS = 2.6; // fresh snow settles from here

const outline = (pts: [number, number][]) => new THREE.Shape(new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(...p))).getPoints(90));
/** An outline blown up into a soft solid. */
function puffed(shape: THREE.Shape, depth: number, round: number) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - round * 2, bevelEnabled: true, bevelThickness: round, bevelSize: round * 0.75, bevelOffset: -round * 0.75, bevelSegments: 7, curveSegments: 24 });
  g.translate(0, 0, round - depth / 2);
  return g;
}

function boot(kit: Kit, g: THREE.Group) {
  const [main, black, steel, cream] = [kit.ink("main"), kit.ink("black"), kit.ink("steel"), kit.ink("cream")];
  const body = outline([[-0.72, 0.24], [0, 0.22], [0.8, 0.22], [1.24, 0.32], [1.32, 0.6], [1.08, 0.88], [0.62, 1.02], [0.36, 1.3], [0.34, 1.9], [0.32, 2.3], [-0.2, 2.34], [-0.78, 2.3], [-0.78, 1.8], [-0.74, 1.2], [-0.84, 0.7], [-0.84, 0.36], [-0.72, 0.24]]);
  kit.add(g, puffed(body, 1.06, 0.34), main);
  // rubber foot and a lugged sole
  const foot = outline([[-0.74, 0.12], [0, 0.1], [0.84, 0.1], [1.32, 0.2], [1.42, 0.46], [1.2, 0.66], [0.7, 0.5], [0, 0.46], [-0.6, 0.5], [-0.88, 0.5], [-0.9, 0.24], [-0.74, 0.12]]);
  kit.add(g, puffed(foot, 1.16, 0.2), black);
  for (let i = 0; i < 7; i++) kit.add(g, box(0.2, 0.18, 1.02 - (i > 5 ? 0.2 : 0), 0.05), black, { at: [-0.68 + i * 0.31, 0.09, 0] });
  // fleece at the top, spilling over
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    kit.add(g, ball(0.2, 20), cream, { at: [-0.23 + Math.cos(a) * 0.5, 2.34 + (i % 2) * 0.05, Math.sin(a) * 0.42] });
  }
  kit.add(g, puck(0.48, 0.1, 0.03, 40), black, { at: [-0.23, 2.4, 0], scale: [1, 1, 0.8], line: false });
  // laces across the front, held by hooks
  for (let i = 0; i < 5; i++) {
    const [x, y] = [[0.86, 0.98], [0.56, 1.1], [0.4, 1.34], [0.36, 1.62], [0.35, 1.9]][i];
    kit.add(g, pill(0.05, 0.62), cream, { at: [x, y, 0], rot: [Math.PI / 2 + (i % 2 ? 0.14 : -0.14), 0, 0] });
    for (const s of [1, -1]) kit.add(g, ball(0.065, 16), steel, { at: [x - 0.03, y - 0.03, s * 0.31] });
  }
  kit.add(g, rod([[-0.76, 2.1, 0], [-1, 2.16, 0], [-1, 1.82, 0], [-0.78, 1.8, 0]], 0.05), black);
}

export const winterBoots = defineToy({
  view: { at: [0, 1.2, 0], from: [4.6, 2, 4.2], w: 4.05, h: 3.7 },
  drag: "turn",
  build(kit) {
    const snow = kit.ink("#f3f7fc", 0);
    const all = kit.joint(kit.root);
    const feet = [1, -1].map((s) => {
      const g = kit.joint(all, [s * 0.14 - 0.12, 0.02, s * 0.72]);
      boot(kit, g);
      const caps = ([[1, 0.86, 0, 0.36], [0.66, 1.02, 0.22, 0.2], [1.16, 0.72, -0.3, 0.2]] as [number, number, number, number][]).map(([x, y, z, r], i) => {
        const c = kit.joint(g, [x, y, z] as Vec3);
        kit.add(c, ball(r, 32), snow, { scale: [1.15, 0.62, 1.1] });
        return { c, i, at: new THREE.Vector3(x, y, z) };
      });
      return { g, s, caps, hits: 0, squash: new Spring(0, 260, 12) };
    });
    kit.ground(0);
    return { all, feet, dots: createDots(kit, "#b9c8dc", 160, 0.46), at: -10, next: 4, shake: new Spring(0, 220, 11) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap && time - s.at > SNOWS + 0.5) {
      s.at = time;
      s.next = 0;
      act();
    }
    const t = time - s.at;
    while (s.next < 4 && t > STOMPS[s.next] + STEP * 0.8) {
      const f = s.feet[s.next % 2];
      hit("thud", { size: 1.15 - s.next * 0.05, gain: 0.75 });
      hit("rubber", { size: 1.1, gain: 0.35 });
      f.squash.v -= reduced ? 0 : 3.2;
      s.shake.v += reduced ? 0 : 1.2;
      if (!reduced)
        for (let i = 0; i < 26; i++)
          s.dots.emit(new THREE.Vector3(0.4 + Math.random() * 0.9, i % 2 ? 0.85 : 0.15, f.s * 0.72 + (Math.random() - 0.5) * 1.1), new THREE.Vector3((Math.random() - 0.2) * 2.4, 0.7 + Math.random() * 1.7, (Math.random() - 0.5) * 2.4), 0.35 + Math.random() * 0.3);
      s.next++;
    }
    s.feet.forEach((f, i) => {
      let lift = 0;
      for (const k of [i, i + 2]) {
        const u = clamp((t - STOMPS[k]) / (STEP * 0.8));
        if (u < 1) lift += Math.sin(u ** 0.7 * Math.PI) * (k > 1 ? 0.5 : 0.42);
      }
      if (reduced) lift = 0;
      const q = f.squash.to(0, dt);
      f.g.position.y = 0.02 + lift;
      f.g.rotation.z = lift * 0.28;
      f.g.scale.set(1 - q * 0.05, 1 + q * 0.09, 1 - q * 0.05);
      // one stomp shakes loose the small clumps, the second the big one
      f.caps.forEach(({ c, i: n, at }) => {
        const fell = STOMPS[i + (n ? 0 : 2)] + STEP * 0.8;
        const d = t - fell;
        const fresh = ease(SNOWS + n * 0.08, SNOWS + 0.45 + n * 0.08, t);
        const falling = d > 0 && t < SNOWS;
        const k = falling ? 1 - ease(0, reduced ? 0.05 : 0.45, d) : t < SNOWS ? 1 : fresh;
        c.scale.setScalar(Math.max(0.001, k));
        c.position.set(at.x + (falling && !reduced ? d * 1.3 : 0), Math.max(0.1, at.y - (falling && !reduced ? 3.4 * d * d : 0)), at.z + (falling && !reduced ? d * (n - 1) * 0.8 : 0));
      });
    });
    s.all.rotation.y = Math.sin(time * 0.5) * 0.07 * idle + pointer.x * 0.16;
    s.all.position.y = -Math.abs(s.shake.to(0, dt)) * 0.015;
    return s.dots.step(dt, 6) || t < SNOWS + 0.7;
  },
});

export function WinterBoots(props: ToyProps) {
  return <Toy def={winterBoots} label="Winter boots. Tap to stomp off the snow." {...props} />;
}
