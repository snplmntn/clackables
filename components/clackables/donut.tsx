"use client";

import * as THREE from "three";
import { pill } from "./engine/geo";
import { clamp, ease, seeded, Spring } from "./engine/motion";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const R = 1.3;
const TUBE = 0.74;
const SPRINKLES = 84;
const m = new THREE.Matrix4();
const q = new THREE.Quaternion();
const q2 = new THREE.Quaternion();
const p = new THREE.Vector3();
const Y = new THREE.Vector3(0, 1, 0);
const ONE = new THREE.Vector3(1, 1, 1);

/** The ring, lying flat. `u` goes round it, `v` round the tube from the outer edge up over the top. */
function skin(u: number, v: number, r: number, to = new THREE.Vector3()) {
  const flat = Math.sin(v) > 0 ? 0.92 : 0.8;
  const d = R + Math.cos(v) * r;
  return to.set(Math.sin(u) * d, Math.sin(v) * r * flat, Math.cos(u) * d);
}
function sheet(us: number, vs: number, at: (a: number, b: number, to: THREE.Vector3) => void) {
  const pos: number[] = [];
  const idx: number[] = [];
  const v = new THREE.Vector3();
  for (let i = 0; i <= us; i++)
    for (let k = 0; k <= vs; k++) {
      at(i / us, k / vs, v);
      pos.push(v.x, v.y, v.z);
    }
  for (let i = 0; i < us; i++)
    for (let k = 0; k < vs; k++) {
      const a = i * (vs + 1) + k;
      idx.push(a, a + vs + 1, a + 1, a + 1, a + vs + 1, a + vs + 2);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** How far down the icing has run at `u`, on the outside and on the inside. */
const drip = (u: number) => 0.34 + 0.16 * Math.sin(u * 5 + 0.6) + 0.12 * Math.sin(u * 9 + 2) + 0.05 * Math.sin(u * 14);

export const donut = defineToy({
  view: { at: [0, 0, 0], from: [0.35, 0.25, 5], w: 4.95, h: 4.95 },
  drag: "turn",
  main: "pink",
  build(kit) {
    const lean = kit.joint(kit.root);
    const ring = kit.joint(lean);
    kit.add(ring, sheet(110, 44, (a, b, to) => void skin(a * Math.PI * 2, b * Math.PI * 2, TUBE, to)), kit.ink("#e2a052"));
    // the pale line where the dough floated in the fryer
    kit.add(ring, sheet(110, 6, (a, b, to) => void skin(a * Math.PI * 2, -0.32 + (b - 0.5) * 0.2, TUBE + 0.006, to)), kit.ink("#f5cd8e"), { line: false });
    // icing: thick on top, rolled under at a wandering edge
    const ice = sheet(150, 40, (a, b, to) => {
      const u = a * Math.PI * 2;
      const from = 1.02 - drip(u);
      const v = from + (Math.PI - from + drip(u * 2 + 1) * 0.6 - 0.1) * b;
      const edge = Math.min(b, 1 - b) * 40;
      skin(u, v, TUBE + 0.085 * Math.sqrt(clamp(edge / 4)) - 0.012, to);
    });
    kit.add(ring, ice, kit.ink("main"));
    const rnd = seeded(14);
    const inks = ["#fff4dc", "#ffc21a", "#3f8fe0", "#6fd6ae"] as const;
    const sets = inks.map((c) => kit.many(ring, pill(0.042, 0.23), kit.ink(c), SPRINKLES / 4));
    const bits = Array.from({ length: SPRINKLES }, (_, i) => {
      const u = ((i * 0.618034) % 1) * Math.PI * 2;
      const v = 0.98 + ((i * 0.7548) % 1) * 1.75;
      const at = skin(u, v, TUBE + 0.1);
      const out = at.clone().sub(new THREE.Vector3(Math.sin(u) * R, 0, Math.cos(u) * R)).normalize();
      // laid flat on the icing, pointing any way
      const turn = new THREE.Quaternion().setFromUnitVectors(Y, out).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, rnd() * 6.3, 0, "YXZ")));
      return { at, out, turn, axis: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), wait: rnd() * 0.22, high: 0.55 + rnd() * 0.75, down: true };
    });
    kit.ground(-2.35);
    return { lean, ring, sets, bits, at: -10, laps: 0, ticked: 0, spin: new Spring(0, 34, 7.4), squash: new Spring(0, 200, 9) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap) {
      s.at = time;
      s.laps++;
      s.squash.v -= reduced ? 0 : 3;
      hit("rubber", { size: 0.95, gain: 0.6 });
      whoosh(320, 1300, 0.6, 0.14);
      for (const b of s.bits) b.down = false;
      act();
    }
    const t = time - s.at;
    let flying = false;
    let landed = 0;
    s.bits.forEach((b, i) => {
      // up off the icing, over once, and back to where it was
      const k = clamp((t - 0.05 - b.wait) / 0.85);
      const h = reduced ? 0 : 4 * k * (1 - k) * b.high;
      if (k >= 1 && !b.down) {
        b.down = true;
        landed++;
      }
      flying ||= k < 1;
      p.copy(b.at).addScaledVector(b.out, h);
      q.copy(b.turn).premultiply(q2.setFromAxisAngle(b.axis, reduced ? 0 : ease(0, 1, k) * Math.PI * 4));
      s.sets[i % 4].setMatrixAt(Math.floor(i / 4), m.compose(p, q, ONE));
    });
    for (const set of s.sets) set.instanceMatrix.needsUpdate = true;
    if (landed && time - s.ticked > 0.03) {
      s.ticked = time;
      hit("tick", { size: 0.8 + Math.random() * 0.5, gain: 0.3 });
    }
    const j = s.squash.to(0, dt);
    // it stands facing you and turns like a wheel
    s.lean.rotation.set(Math.PI / 2 - 0.42 + pointer.y * -0.12, 0, 0);
    s.lean.position.y = Math.sin(time * 1.4) * 0.06 * idle;
    s.ring.rotation.y = s.spin.to(s.laps * (reduced ? 0 : Math.PI * 2), dt) + time * 0.12 * idle;
    s.ring.scale.set(1 - j * 0.035, 1 + j * 0.09, 1 - j * 0.035);
    s.lean.rotation.z = Math.sin(time * 0.6) * 0.1 * idle - pointer.x * 0.25;
    return flying || !s.spin.resting || !s.squash.resting;
  },
});

export function Donut(props: ToyProps) {
  return <Toy def={donut} label="Donut. Tap to spin it and make the sprinkles jump." {...props} />;
}
