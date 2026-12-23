"use client";

import * as THREE from "three";
import { ball, rod, slab, starShape, turned } from "./engine/geo";
import { ease, Spring, type Vec3 } from "./engine/motion";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

// [height of the skirt, its radius, height of its point]
const TIERS = [[0.95, 1.5, 2.3], [1.65, 1.2, 2.88], [2.3, 0.9, 3.42], [2.9, 0.6, 3.92]] as const;
const TIPS = 9; // boughs round each tier
const GAP = 0.24; // seconds between one tier lighting and the next
const NOTES = [1.5, 1.2, 1, 0.75]; // bigger is lower

/** A point on a tier: `a` round it, `k` up it. The skirt ripples into boughs. */
function on([y0, r, y1]: (typeof TIERS)[number], a: number, k: number, lift = 0): Vec3 {
  const wave = Math.cos(a * TIPS) * (1 - k) ** 3;
  const out = r * (1 - k) ** 1.15 * (1 + wave * 0.07) + 0.03 + lift;
  return [Math.sin(a) * out, y0 + k * (y1 - y0) - wave * 0.09, Math.cos(a) * out];
}
function tier(t: (typeof TIERS)[number]) {
  const g = new THREE.LatheGeometry([new THREE.Vector2(0.01, 0), ...Array.from({ length: 17 }, () => new THREE.Vector2(1, 0))], 108);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const row = i % 18;
    const a = (Math.floor(i / 18) / 108) * Math.PI * 2;
    if (row === 0) p.setXYZ(i, 0, t[0] + 0.3, 0);
    else if (row === 1) p.setXYZ(i, ...on(t, a, 0, -0.07));
    else p.setXYZ(i, ...on(t, a, (row - 2) / 15));
  }
  g.computeVertexNormals();
  return g;
}

export const christmasTree = defineToy({
  view: { at: [0, 2.24, 0], from: [0.6, 0.95, 6], w: 3.7, h: 4.95 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const tree = kit.joint(kit.root);
    kit.add(tree, turned([[0, 0], [0.5, 0], [0.66, 0.56], [0.74, 0.56], [0.74, 0.74], [0, 0.74]], 0.04), main);
    kit.add(tree, turned([[0, 0.6], [0.19, 0.6], [0.17, 1.4], [0, 1.4]], 0.02), kit.ink("brown"));
    const layers = TIERS.map((t, n) => {
      const g = kit.joint(tree);
      kit.add(g, tier(t), kit.ink("#1c8a4d", 0));
      // a garland that dips between the boughs, and baubles under it
      kit.add(g, rod(Array.from({ length: 73 }, (_, i) => on(t, (i / 72) * Math.PI * 2, 0.36 + 0.06 * Math.cos((i / 72) * Math.PI * 10 + n), 0.035)), 0.05), main);
      for (let i = 0; i < 5; i++) kit.add(g, ball(0.115, 20), i % 2 ? kit.ink("cream") : main, { at: on(t, ((i + 0.3 + n * 0.4) / 5) * Math.PI * 2, 0.16, 0.06) });
      const bulbs = kit.many(g, ball(0.072, 14), new THREE.MeshBasicMaterial(), TIPS);
      const m = new THREE.Matrix4();
      for (let i = 0; i < TIPS; i++) bulbs.setMatrixAt(i, m.setPosition(...on(t, (i / TIPS) * Math.PI * 2, 0.02, 0.03)));
      return { g, bulbs, bend: new Spring(0, 130, 8) };
    });
    const star = kit.joint(tree, [0, 4.18, 0]);
    const [dull, lit] = [kit.ink("yellow"), kit.glow("#ffd23f")].map((f) => {
      const g = kit.joint(star);
      kit.add(g, slab(starShape(0.4, 0.5), 0.17, 0.05), f);
      return g;
    });
    kit.ground(0);
    return { tree, layers, star, dull, lit, at: -10, rung: 9, c: new THREE.Color(), spin: new Spring(0, 40, 7), pop: new Spring(1, 200, 9) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    if (tap) {
      s.at = time;
      s.rung = 0;
      s.spin.x -= reduced ? 0 : Math.PI * 2;
      hit("snap", { size: 1.2, gain: 0.5 });
      act();
    }
    // the lights go out, then come back on from the bottom up, the star last
    const t = reduced ? 9 : time - s.at;
    const on = (n: number) => props.value !== false && t > 0.22 + n * GAP;
    while (s.rung < 5 && on(s.rung)) {
      const n = s.rung++;
      if (n < 4) s.layers[n].bend.v += reduced ? 0 : 2.4;
      else {
        s.pop.v += reduced ? 0 : 5;
        whoosh(1200, 3200, 0.5, 0.06);
      }
      hit("bell", { size: n < 4 ? NOTES[n] : 0.6, gain: 0.32 });
    }
    s.layers.forEach(({ g, bulbs, bend }, n) => {
      const b = bend.to(0, dt);
      g.scale.set(1 + b * 0.09, 1 - b * 0.04, 1 + b * 0.09);
      for (let i = 0; i < TIPS; i++) {
        const glow = 0.86 + 0.14 * Math.sin(time * 2.4 + i * 2.1 + n) * idle;
        bulbs.setColorAt(i, on(n) ? s.c.set("#ffe27a").multiplyScalar(glow) : s.c.set("#4a4a3a"));
      }
      if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
    });
    s.lit.visible = on(4);
    s.dull.visible = !s.lit.visible;
    s.star.scale.setScalar(s.pop.to(1, dt));
    s.star.rotation.y = (reduced ? 0 : ease(1.1, 2.3, t) * Math.PI * 2) + Math.sin(time * 0.8) * 0.12 * idle;
    s.tree.rotation.y = s.spin.to(0, dt) * 0.08 + Math.sin(time * 0.4) * 0.12 * idle + pointer.x * 0.2;
    s.tree.rotation.z = Math.sin(time * 0.9) * 0.008 * idle;
    return t < 2.6 || !s.pop.resting;
  },
});

export function ChristmasTree(props: ToyProps) {
  return <Toy def={christmasTree} label="Christmas tree. Tap to light it up." {...props} />;
}
