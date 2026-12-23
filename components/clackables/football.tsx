"use client";

import * as THREE from "three";
import { ball } from "./engine/geo";
import { clamp, lerp, Spring } from "./engine/motion";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const R = 1.42;
const AWAY = 1.15; // seconds until it is back over its spot
const HOPS = [0.62, 0.34, 0.18]; // height of each bounce after that
const G = 11;

/** One stitched panel: a polygon puffed out onto the ball, its edge tucked in. */
function panel(corners: THREE.Vector3[]) {
  const mid = corners.reduce((a, c) => a.add(c), new THREE.Vector3()).normalize();
  const rim: THREE.Vector3[] = [];
  corners.forEach((c, i) => {
    for (let k = 0; k < 6; k++) rim.push(c.clone().lerp(corners[(i + 1) % corners.length], k / 6).normalize());
  });
  // rings from the middle to the seam: how far out, how high, how much the edge rolls over
  const rings = [[0, 1, 0], [0.35, 1, 0], [0.65, 1, 0], [0.86, 1, 0], [0.93, 0.994, 0.5], [0.968, 0.972, 1.5]];
  const pos: number[] = [];
  const nor: number[] = [];
  for (const [out, high, roll] of rings)
    for (const r of rim) {
      const p = mid.clone().lerp(r, out).normalize();
      const n = p.clone().addScaledVector(r.clone().sub(mid).normalize(), roll).normalize();
      pos.push(...p.multiplyScalar(R * high).toArray());
      nor.push(...n.toArray());
    }
  const index: number[] = [];
  const n = rim.length;
  for (let a = 0; a < rings.length - 1; a++)
    for (let i = 0; i < n; i++) {
      const [p, q] = [a * n + i, a * n + ((i + 1) % n)];
      index.push(p, p + n, q, q, p + n, q + n);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(index);
  return g;
}

/** The twelve pentagons and twenty hexagons of a cut-off icosahedron. */
function panels() {
  const p = new THREE.IcosahedronGeometry(1, 0).attributes.position;
  const v = Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i));
  const tips: THREE.Vector3[] = [];
  for (const q of v) if (!tips.some((t) => t.distanceTo(q) < 0.01)) tips.push(q);
  const five = tips.map((t) => {
    const side = new THREE.Vector3(0.3, 0.5, 0.8).cross(t).normalize();
    const up = t.clone().cross(side);
    const angle = (q: THREE.Vector3) => Math.atan2(q.dot(up), q.dot(side));
    return tips.filter((q) => q !== t && q.distanceTo(t) < 1.2).sort((a, b) => angle(a) - angle(b)).map((q) => t.clone().lerp(q, 1 / 3));
  });
  const six = Array.from({ length: v.length / 3 }, (_, i) => [0, 1, 2].flatMap((k) => {
    const [a, b] = [v[i * 3 + k], v[i * 3 + ((k + 1) % 3)]];
    return [a.clone().lerp(b, 1 / 3), a.clone().lerp(b, 2 / 3)];
  }));
  return { five, six };
}

export const football = defineToy({
  view: { at: [0, 1.62, 0], from: [0.5, 0.95, 5], w: 3.75, h: 3.6 },
  drag: "throw",
  build(kit) {
    const all = kit.joint(kit.root, [0, R, 0]);
    const spin = kit.joint(all, [0, 0, 0], [0.42, 0.3, 0.1]);
    kit.add(spin, ball(R * 0.982), kit.ink("black"), { line: false });
    const { five, six } = panels();
    for (const f of five) kit.add(spin, panel(f), kit.ink("main"));
    for (const h of six) kit.add(spin, panel(h), kit.ink("cream"));
    kit.ground(0);
    return { all, spin, at: -100, bounce: 9, squash: new Spring(0, 260, 13), turn: 0 };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, pull, act }) {
    const spans = HOPS.map((h) => 2 * Math.sqrt((2 * h) / G));
    const last = AWAY + spans.reduce((a, b) => a + b, 0);
    if (tap && time - s.at > last) {
      Object.assign(s, { at: time, bounce: 0 });
      hit("thud", { size: 1.05 });
      hit("rubber", { size: 0.85, gain: 0.7 });
      whoosh(700, 260, 0.6, 0.16);
      s.squash.v -= reduced ? 0 : 6;
      act();
    }
    const t = time - s.at;
    let y = 0;
    let far = 0;
    if (t < AWAY) {
      const k = t / AWAY;
      far = Math.sin(k * Math.PI);
      y = 4 * k * (1 - k) * 1.5;
    } else {
      let from = AWAY;
      HOPS.forEach((h, i) => {
        const k = (t - from) / spans[i];
        if (k >= 0 && k < 1) y = 4 * h * k * (1 - k);
        from += spans[i];
      });
    }
    // a knock at each landing, softer every time
    const lands = [AWAY, ...spans.map((_, i) => AWAY + spans.slice(0, i + 1).reduce((a, b) => a + b, 0))];
    if (s.bounce < lands.length && t >= lands[s.bounce]) {
      hit("rubber", { size: 1.15, gain: 0.75 / (1 + s.bounce) });
      hit("thud", { size: 0.9, gain: 0.4 / (1 + s.bounce) });
      s.squash.v -= reduced ? 0 : 3.4 / (1 + s.bounce);
      s.bounce++;
    }
    const on = t < last;
    if (pull.thrown > 2.5) whoosh(500, 240, 0.35, 0.14);
    const move = reduced ? 0.12 : 1;
    s.all.position.set(far * 1.7 * move, R + y * move, far * -8.5 * move).add(pull.off);
    s.all.position.y = Math.max(R * 0.97, s.all.position.y);
    s.turn += dt * ((on ? lerp(13, 1.5, clamp(t / last)) : 0.16 * idle) * (reduced && on ? 0 : 1));
    const roll = pull.off.x / R;
    s.spin.rotation.set(0.42 - s.turn, 0.3 + pointer.x * 0.2, 0.1 - roll);
    const j = s.squash.to(0, dt);
    s.all.scale.set(1 - j * 0.05, 1 + j * 0.09, 1 - j * 0.05);
    return on || !s.squash.resting || pull.off.length() > 0.01;
  },
});

export function Football(props: ToyProps) {
  return <Toy def={football} label="Football. Tap to kick it, drag to throw." {...props} />;
}
