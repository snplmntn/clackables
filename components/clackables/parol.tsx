"use client";

import * as THREE from "three";
import { ball, donut, puck, ring, rod, turned } from "./engine/geo";
import { ease, Spring, type Vec3 } from "./engine/motion";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const TIP = 1.52; // the star's points reach the ring
const DIP = 0.64; // and its valleys this far
const DEEP = 0.4; // how far its middle stands out
const PANES = 30; // panels round the ring
const BEAT = 0.17;
const RUN = 24; // beats in a light show
// a little tune of its own, one bell every other beat
const TUNE = [1.5, 1.2, 1, 1.2, 0.89, 1, 0.75, 0.89, 1, 0.75, 0.67, 0.75];

const flat = (pts: Vec3[]) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pts.flat(), 3));
  g.computeVertexNormals();
  return g;
};
const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const HUB: Vec3 = [0, 0, DEEP];
const POINT: Vec3 = [0, TIP, 0.05];
const dip = (s: number): Vec3 => [s * Math.sin(Math.PI / 5) * DIP, Math.cos(Math.PI / 5) * DIP, 0.05];
/** One capiz pane, drawn in from its corners so the frame shows round it. */
function pane(corners: Vec3[], s: number) {
  const mid = corners.reduce((m, c) => mix(m, c, 1 / corners.length), [0, 0, 0] as Vec3).map((v, i) => corners.reduce((n, c) => n + c[i], 0) / corners.length || v) as unknown as Vec3;
  const p = corners.map((c) => mix(mid, c, 0.84)).map(([x, y, z]): Vec3 => [x, y, z + 0.03]);
  const tris = p.slice(2).flatMap((_, i) => (s < 0 ? [p[0], p[i + 1], p[i + 2]] : [p[0], p[i + 2], p[i + 1]]));
  return flat(tris);
}

export const parol = defineToy({
  view: { at: [0, -0.43, 0], from: [0.7, 0.25, 6], w: 4.3, h: 5.95 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const gold = kit.ink("yellow");
    const hang = kit.joint(kit.root, [0, 2.25, 0]);
    const star = kit.joint(hang, [0, -2.25, 0]);
    // the frame: a star that stands out to a point at the front and the back, inside its ring
    for (let i = 0; i < 5; i++)
      for (const back of [0, Math.PI])
        for (const s of [1, -1]) kit.add(star, flat(s < 0 ? [HUB, POINT, dip(s)] : [HUB, dip(s), POINT]), cream, { rot: [0, back, (i * Math.PI * 2) / 5] });
    kit.add(star, ring(TIP - 0.05, TIP + 0.31, 0.24, 0.05, 80), main, { rot: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 10; i++) kit.add(star, ball(0.09, 18), gold, { at: [Math.sin((i * Math.PI) / 5) * 1.87, Math.cos((i * Math.PI) / 5) * 1.87, 0] });
    kit.add(star, rod([[0, 1.85, 0], [0, 2.22, 0]], 0.025, false), kit.ink("black"));
    kit.add(star, donut(0.1, 0.028), gold, { at: [0, 2.24, 0] });
    for (const z of [1, -1]) kit.add(star, puck(0.14, 0.08, 0.03), gold, { at: [0, 0, z * DEEP], rot: [Math.PI / 2, 0, 0] });

    // every pane has its own light: `part` 0 is by the hub, 1 out in the points, 2 round the ring
    const glow = () => new THREE.MeshBasicMaterial();
    const m = new THREE.Matrix4();
    const turnBy = (n: number, a: number, back: number) => m.makeRotationFromEuler(new THREE.Euler(0, back, (n * a * Math.PI) / 180));
    const panes = [1, -1].flatMap((s) => {
      const [a, b] = [mix(HUB, POINT, 0.42), mix(HUB, dip(s), 0.62)];
      return [[HUB, a, b], [a, POINT, dip(s), b]].map((c, part) => ({ part, n: 5, mesh: kit.many(star, pane(c, s), glow(), 10, false) }));
    });
    const arc = new THREE.Shape();
    const half = (Math.PI / PANES) * 0.8;
    arc.absarc(0, 0, TIP + 0.25, Math.PI / 2 - half, Math.PI / 2 + half, false).absarc(0, 0, TIP + 0.02, Math.PI / 2 + half, Math.PI / 2 - half, true);
    panes.push({ part: 2, n: PANES, mesh: kit.many(star, new THREE.ShapeGeometry(arc, 6).translate(0, 0, 0.13), glow(), PANES * 2, false) });
    for (const { mesh, n } of panes) for (let i = 0; i < n * 2; i++) mesh.setMatrixAt(i, turnBy(i % n, 360 / n, i < n ? 0 : Math.PI));

    // two tails of paper fringe from the lower points
    const tails = [1, -1].map((s) => {
      const g = kit.joint(star, [s * Math.sin(Math.PI / 5) * 1.86, -Math.cos(Math.PI / 5) * 1.86, 0]);
      kit.add(g, rod([[0, 0, 0], [0, -0.2, 0]], 0.03, false), kit.ink("black"));
      kit.add(g, ball(0.16, 28), gold, { at: [0, -0.25, 0] });
      const fringe = kit.joint(g, [0, -0.34, 0]);
      kit.add(fringe, turned([[0, -0.14], [0.2, -0.14], [0.11, 0.05], [0, 0.05]], 0.03), main);
      for (let i = 0; i < 12; i++) {
        const [x, z] = [Math.sin((i / 12) * Math.PI * 2), Math.cos((i / 12) * Math.PI * 2)];
        kit.add(fringe, rod([[x * 0.12, -0.1, z * 0.12], [x * 0.2, -0.5, z * 0.2], [x * 0.32, -1.12 - (i % 2) * 0.1, z * 0.32]], 0.05), i % 2 ? cream : main);
      }
      return { g, fringe, s, sway: new Spring(0, 60, 4) };
    });
    const own = new THREE.Color();
    kit.tint(own, "#f0222b");
    kit.ground(-3.12);
    return { hang, star, panes, tails, own, inks: ["#ffc21a", "#2fbf7a", "#3f8fe0", "#fff1c9"].map((c) => new THREE.Color(c)), c: new THREE.Color(), at: -1e3, show: -1, beat: 0, swing: new Spring(0, 40, 3.5) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap) {
      s.at = time;
      s.beat = 0;
      s.show = (s.show + 1) % 3;
      s.swing.v += reduced ? 0 : 0.8;
      whoosh(700, 2200, 0.4, 0.06);
      act();
    }
    const t = time - s.at;
    const live = t < RUN * BEAT;
    if (live) while (s.beat <= t / BEAT) {
      if (s.beat % 2 === 0) hit("bell", { size: TUNE[s.beat / 2], gain: 0.28 });
      else hit("tick", { gain: 0.2 });
      s.beat++;
    }
    const b = Math.floor(t / BEAT);
    const [gold, green, blue, pale] = s.inks;
    const show = s.show;
    for (const { part, n, mesh } of s.panes) {
      for (let i = 0; i < n * 2; i++) {
        const k = i % n;
        // at rest: gold heart, points in its own colour, a ring of three
        let ink = part === 0 ? gold : part === 1 ? s.own : [s.own, gold, green][k % 3];
        let lit = 0.9 + 0.1 * Math.sin(time * 1.8 + k * 1.3 + part) * idle;
        if (live && !reduced) {
          const place = part === 2 ? k / (n / 5) : k; // which fifth of the lantern it is in
          if (show === 0) {
            lit = [1, 0.4, 0.16, 0.08, 0.35][Math.floor(place - b * (part === 2 ? -1 : 1) + 500) % 5];
            ink = part === 2 ? [blue, gold, green, s.own][(b >> 2) % 4] : ink;
          } else if (show === 1) {
            lit = [1, 0.3, 0.1, 0.1][(b - part + 4) % 4];
            ink = [gold, s.own, blue, green][((b - part + 4) >> 2) % 4];
          } else {
            lit = (k + part + (b >> 1)) % 2 ? 1 : 0.14;
            ink = [s.own, gold, green, blue, pale][(k + (b >> 1)) % 5];
          }
          lit = Math.max(lit, ease(RUN * BEAT - 0.5, RUN * BEAT, t) * 0.9);
        }
        mesh.setColorAt(i, s.c.copy(ink).multiplyScalar(lit));
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    const a = s.swing.to(0, dt);
    s.hang.rotation.z = a * 0.7 + Math.sin(time * 0.9) * 0.02 * idle;
    s.star.rotation.y = Math.sin(time * 0.45) * 0.2 * idle + pointer.x * 0.3 + a * 0.8;
    s.tails.forEach(({ g, fringe, s: side, sway }) => {
      const w = sway.to(-s.hang.rotation.z * 2.2, dt);
      g.rotation.z = w + Math.sin(time * 1.3 + side) * 0.05 * idle;
      fringe.scale.x = fringe.scale.z = 1 + Math.abs(w) * 0.5;
    });
    return live || !s.swing.resting;
  },
});

export function Parol(props: ToyProps) {
  return <Toy def={parol} label="Parol, a Filipino star lantern. Tap for a light show." {...props} />;
}
