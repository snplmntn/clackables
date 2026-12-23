"use client";

import * as THREE from "three";
import { ball, box, slab } from "./engine/geo";
import { ease, Spring } from "./engine/motion";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const REACH = 1.86; // length of an arm
const SPIN = 1.15;
type Twig = [at: number, long: number, lean: number]; // how far out, how long, how far it leans off the arm
/** Each pattern: three pairs of twigs to an arm, the plate in the middle and the gems at the tips. */
const PATTERNS: { twigs: [Twig, Twig, Twig]; plate: number; gem: number; ring: number }[] = [
  { twigs: [[0.72, 0.5, 1.05], [1.12, 0.62, 1.05], [1.5, 0.36, 1.05]], plate: 0.42, gem: 0.14, ring: 0 },
  { twigs: [[0.95, 0.93, 1.047], [1.34, 0.42, 0.8], [1.62, 0.2, 0.8]], plate: 0.6, gem: 0.2, ring: 1 },
  { twigs: [[0.5, 0.42, 0.7], [0.86, 0.6, 0.7], [1.22, 0.76, 0.7]], plate: 0.3, gem: 0.1, ring: 0 },
  { twigs: [[0.62, 0.62, 1.4], [1.05, 0.34, 1.4], [1.46, 0.5, 1.0]], plate: 0.5, gem: 0.17, ring: 1 },
];
const hexagon = (r: number, hole = 0) => {
  const pts = (k: number) => Array.from({ length: 6 }, (_, i) => new THREE.Vector2(Math.cos((i * Math.PI) / 3) * k, Math.sin((i * Math.PI) / 3) * k));
  const s = new THREE.Shape(pts(r));
  if (hole) s.holes.push(new THREE.Path(pts(hole).reverse()));
  return s;
};

export const snowflake = defineToy({
  view: { at: [0, 0, 0], from: [0.9, 0.35, 6], w: 4.6, h: 4.6 },
  drag: "turn",
  main: "blue",
  build(kit) {
    const main = kit.ink("main");
    const ice = kit.ink("#f4f9ff");
    const flake = kit.joint(kit.root);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + Math.PI / 6;
      kit.add(flake, box(REACH, 0.17, 0.2, 0.05).translate(REACH / 2, 0, 0), main, { rot: [0, 0, a] });
    }
    // twigs and gems are copies whose places are worked out every frame, so one pattern grows into the next
    const twigs = kit.many(flake, box(1, 1, 1, 0.12).translate(0.5, 0, 0), main, 36);
    const gem = new THREE.OctahedronGeometry(1, 0);
    const gems = kit.many(flake, gem, ice, 6);
    const beads = kit.many(flake, ball(1, 18), ice, 12);
    const plate = kit.joint(flake, [0, 0, 0], [0, 0, Math.PI / 6]);
    kit.add(plate, slab(hexagon(1), 0.3, 0.05), main);
    kit.add(plate, slab(hexagon(0.62), 0.4, 0.05), ice);
    const ring = kit.joint(flake, [0, 0, 0], [0, 0, Math.PI / 6]);
    kit.add(ring, slab(hexagon(1.02, 0.88), 0.15, 0.03), ice);
    kit.ground(-2.35);
    return { flake, twigs, gems, beads, plate, ring, at: -10, from: 0, to: 0, rung: 9, grow: new Spring(1, 110, 9), turned: 0, pop: new Spring(0, 160, 9), m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), z: new THREE.Vector3(0, 0, 1), size: new THREE.Vector3() };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const move = reduced ? 0 : 1;
    if (tap) {
      s.at = time;
      s.rung = 0;
      s.from = s.to;
      s.to = (s.to + 1) % PATTERNS.length;
      s.grow.x = reduced ? 1 : 0;
      s.grow.v = 0;
      s.pop.v += 1.6 * move;
      whoosh(700, 2600, 0.6, 0.09);
      act(s.to);
    }
    const t = time - s.at;
    while (s.rung < 4 && t > 0.05 + s.rung * 0.16) hit("glass", { size: [1.5, 1.2, 1, 0.75][s.rung++], gain: 0.24 });
    const g = s.grow.to(t > 0.22 || reduced ? 1 : 0, dt);
    const [a, b] = [PATTERNS[s.from], PATTERNS[s.to]];
    const mix = (x: number, y: number) => x + (y - x) * g;
    const { m, q, p, z, size } = s;
    let n = 0;
    let d = 0;
    for (let arm = 0; arm < 6; arm++) {
      const w = (arm * Math.PI) / 3 + Math.PI / 6;
      const [cx, cy] = [Math.cos(w), Math.sin(w)];
      for (let k = 0; k < 3; k++) {
        const [at, long, lean] = [0, 1, 2].map((v) => mix(a.twigs[k][v], b.twigs[k][v]));
        for (const side of [1, -1]) {
          q.setFromAxisAngle(z, w + side * lean);
          s.twigs.setMatrixAt(n++, m.compose(p.set(cx * at, cy * at, 0), q, size.set(Math.max(0.05, long), 0.14 - k * 0.012, 0.155 - k * 0.012)));
          if (k === 1) s.beads.setMatrixAt(d++, m.compose(p.set(cx * at + Math.cos(w + side * lean) * long, cy * at + Math.sin(w + side * lean) * long, 0), q, size.setScalar(0.105)));
        }
      }
      const gem = Math.max(0.02, mix(a.gem, b.gem));
      q.setFromAxisAngle(z, w);
      s.gems.setMatrixAt(arm, m.compose(p.set(cx * REACH, cy * REACH, 0), q, size.set(gem * 1.35, gem, gem)));
    }
    for (const mesh of [s.twigs, s.gems, s.beads]) mesh.instanceMatrix.needsUpdate = true;
    const plate = Math.max(0.1, mix(a.plate, b.plate));
    s.plate.scale.set(plate, plate, 1);
    const ring = mix(a.ring, b.ring);
    s.ring.visible = ring > 0.03;
    s.ring.scale.setScalar(Math.max(0.01, ring));
    const pop = s.pop.to(0, dt);
    s.flake.scale.setScalar(Math.min(1.06, 1 + pop * 0.6) - 0.16 * ease(0, 0.2, t) * (1 - ease(0.25, 0.7, t)) * move);
    s.turned = t < SPIN ? (1 - (1 - t / SPIN) ** 3) * Math.PI * move : 0; // half a turn looks the same as none
    s.flake.rotation.z = s.turned + Math.sin(time * 0.35) * 0.12 * idle;
    s.flake.rotation.y = Math.sin(time * 0.6) * 0.28 * idle + pointer.x * 0.35 + (t < SPIN ? Math.sin((t / SPIN) * Math.PI) * 0.7 * move : 0);
    s.flake.position.y = Math.sin(time * 1.2) * 0.05 * idle;
    return t < 1.8 || !s.grow.resting;
  },
});

export function Snowflake(props: ToyProps) {
  return <Toy def={snowflake} label="Snowflake. Tap to spin it into a new pattern." {...props} />;
}
