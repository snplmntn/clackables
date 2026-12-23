"use client";

import * as THREE from "three";
import { ball, coil, puck, rod, slab, starShape, turned } from "./engine/geo";
import { ease, Spring } from "./engine/motion";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const TIP = 1.55;
const DIP = 0.66;
const MID = 2.5; // height of the star's middle
const SPIN = 1.7;

/** A star with a ridge down every point: ten facets at the front and ten behind. */
function facets(tip: number, dip: number, deep: number) {
  const pts: number[] = [];
  const at = (i: number) => {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 ? dip : tip;
    return [Math.cos(a) * r, Math.sin(a) * r, 0];
  };
  for (let i = 0; i < 10; i++) {
    pts.push(0, 0, deep, ...at(i), ...at(i + 1));
    pts.push(0, 0, -deep, ...at(i + 1), ...at(i));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  g.computeVertexNormals();
  return g;
}

export const starTopper = defineToy({
  view: { at: [0, 2.1, 0], from: [0.9, 0.7, 6], w: 4, h: 4.75 },
  drag: "turn",
  main: "yellow",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const steel = kit.ink("steel");
    const stand = kit.joint(kit.root);
    // the cone that slips over the top of the tree, and its spring
    kit.add(stand, turned([[0.44, 0], [0.5, 0], [0.5, 0.1], [0.22, 0.74], [0.24, 0.84], [0, 0.84]], 0.035), main);
    kit.add(stand, turned([[0.3, -0.005], [0.53, -0.005], [0.53, 0.13], [0.3, 0.13]], 0.03), cream);
    const spring = kit.joint(stand, [0, 0.82, 0]);
    kit.add(spring, coil(0.15, 0.36, 4, 0.035), steel);
    const head = kit.joint(stand, [0, MID, 0]);
    kit.add(head, rod([[0, -1.34, 0], [0, -0.4, 0]], 0.06, false), steel);
    const star = kit.joint(head);
    kit.add(star, facets(TIP, DIP, 0.46), main);
    // fine rays between the points, each with a bead
    for (let i = 0; i < 5; i++) {
      const a = Math.PI / 2 + ((i + 0.5) / 5) * Math.PI * 2;
      const [x, y] = [Math.cos(a), Math.sin(a)];
      if (i === 2) continue; // the stem is here
      kit.add(star, rod([[x * 0.55, y * 0.55, 0], [x * 1.16, y * 1.16, 0]], 0.03, false), steel);
      kit.add(star, ball(0.11, 22), cream, { at: [x * 1.2, y * 1.2, 0] });
      for (const s of [1, -1]) {
        const b = a + s * 0.24;
        kit.add(star, rod([[Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0], [Math.cos(b) * 0.98, Math.sin(b) * 0.98, 0]], 0.024, false), steel);
        kit.add(star, ball(0.06, 16), cream, { at: [Math.cos(b) * 1.0, Math.sin(b) * 1.0, 0] });
      }
    }
    for (const z of [1, -1]) kit.add(star, puck(0.17, 0.12, 0.04), cream, { at: [0, 0, z * 0.42], rot: [Math.PI / 2, 0, 0] });
    // light bursts out from behind it
    const rays = kit.joint(head, [0, 0, -0.52]);
    const beam = new THREE.Shape().moveTo(-0.05, 1.2).lineTo(0.05, 1.2).lineTo(0.09, 1.82).lineTo(-0.09, 1.82).lineTo(-0.05, 1.2);
    for (let i = 0; i < 16; i++) kit.add(rays, slab(beam, 0.03, 0.01), kit.glow("#ffe27a"), { rot: [0, 0, (i / 16) * Math.PI * 2], scale: i % 2 ? 1 : [1, 0.9, 1] });
    const glints = [[-0.62, 0.3, 0.55], [0.4, 0.72, 0.5], [0.3, -0.52, 0.55]].map(([x, y, z]) => {
      const g = kit.joint(head, [x, y, z]);
      kit.add(g, slab(starShape(0.36, 0.2, 4), 0.03, 0.01), kit.glow("#ffffff"));
      return g;
    });
    kit.ground(0);
    return { stand, spring, head, star, rays, glints, at: -10, chimed: 9, turned: 0, bob: new Spring(0, 130, 6), pop: new Spring(0, 170, 13) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const move = reduced ? 0 : 1;
    if (tap) {
      s.at = time;
      s.chimed = 0;
      s.turned = s.star.rotation.y % (Math.PI * 2);
      s.bob.v += 2.4 * move;
      hit("latch", { size: 0.9, gain: 0.3 });
      whoosh(400, 1600, SPIN * 0.6, 0.11);
      act();
    }
    const t = time - s.at;
    while (s.chimed < 5 && t > 0.1 + s.chimed * 0.26) hit("bell", { size: [1, 0.8, 0.67, 0.6, 0.5][s.chimed++], gain: 0.26 });
    // spins up fast, coasts to a stop, facing front
    const rest = Math.sin(time * 0.55) * 0.28 * idle + pointer.x * 0.3;
    const k = 1 - Math.min(1, t / SPIN);
    s.star.rotation.y = t < SPIN && !reduced ? s.turned * k ** 3 + (1 - k ** 3) * (Math.PI * 4) + rest * (1 - k) : rest;
    const shine = s.pop.to(t > 0.9 && t < 2.1 ? 1 : 0, dt);
    s.rays.visible = shine > 0.02;
    s.rays.scale.setScalar(Math.max(0.01, 0.55 + shine * 0.45));
    s.rays.rotation.z = t * 0.25;
    s.glints.forEach((g, i) => {
      const f = ease(1 + i * 0.2, 1.15 + i * 0.2, t) * (1 - ease(1.3 + i * 0.2, 1.6 + i * 0.2, t));
      g.visible = f > 0.02;
      g.scale.setScalar(Math.max(0.01, f));
      g.rotation.z = t;
    });
    const b = s.bob.to(0, dt);
    s.head.position.y = MID + b * 0.09;
    s.spring.scale.y = 1 + b * 0.25;
    s.stand.rotation.z = Math.sin(time * 0.9) * 0.012 * idle;
    return t < 2.7 || !s.bob.resting;
  },
});

export function StarTopper(props: ToyProps) {
  return <Toy def={starTopper} label="Star topper. Tap to spin it and make it shine." {...props} />;
}
