"use client";

import * as THREE from "three";
import { box, donut, pod, puck, rod, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { clamp, ease, lerp, Spring } from "./engine/motion";
import { createPuffs } from "./engine/particles";
import { createPrint, words } from "./engine/print";
import { drone, hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const WHEEL = 0.41;
const AXLES = [1.22, -1.24];
const FLAT: Vec3 = [Math.PI / 2, 0, 0];
const REV = 0.55; // seconds it revs before it goes
const HOME = 2.75; // seconds until it is back
const WIDE = 3.7; // the lap: how far out, and how far back
const DEEP = 2.5;

type Rib = readonly [x: number, w: number, lo: number, hi: number, tuck: number];
/** A body drawn through ribs from nose to tail: half width, sill, top, and how far it leans in above. */
function loft(ribs: readonly Rib[], round = 0.14, square = 0.5) {
  const a = new THREE.CatmullRomCurve3(ribs.map((r) => new THREE.Vector3(r[0], r[1], r[2])), false, "catmullrom", 0.5);
  const b = new THREE.CatmullRomCurve3(ribs.map((r) => new THREE.Vector3(r[3], r[4], 0)), false, "catmullrom", 0.5);
  const pw = (v: number) => Math.sign(v) * Math.abs(v) ** square;
  const [N, M] = [72, 56];
  const ends = [ribs[0][0], ribs[ribs.length - 1][0]];
  const pos: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= N; j++) {
    const u = 0.5 - 0.5 * Math.cos((j / N) * Math.PI);
    const p = a.getPoint(u);
    const q = b.getPoint(u);
    const d = clamp(Math.min(Math.abs(p.x - ends[0]), Math.abs(p.x - ends[1])) / round);
    const k = Math.sqrt(1 - (1 - d) ** 2);
    for (let i = 0; i < M; i++) {
      const t = -(i / M) * Math.PI * 2;
      const s = pw(Math.sin(t)) * lerp(0.35, 1, k);
      const y = (p.z + q.x) / 2 + (s * (q.x - p.z)) / 2;
      pos.push(p.x, y, pw(Math.cos(t)) * p.y * lerp(0.72, 1, k) * (1 - q.y * Math.max(0, s)));
      if (j < N) index.push(j * M + i, j * M + ((i + 1) % M), (j + 1) * M + i, j * M + ((i + 1) % M), (j + 1) * M + ((i + 1) % M), (j + 1) * M + i);
    }
  }
  for (const j of [0, N]) {
    const o = pos.length / 3;
    let y = 0;
    for (let i = 0; i < M; i++) y += pos[(j * M + i) * 3 + 1] / M;
    pos.push(pos[j * M * 3], y, 0);
    for (let i = 0; i < M; i++) index.push(o, j * M + (j ? i : (i + 1) % M), j * M + (j ? (i + 1) % M : i));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  // ribs run tail-wards, so the faces are turned to look outwards
  if (ends[1] < ends[0]) for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]];
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export const sportsCar = defineToy({
  view: { at: [0.06, 0.6, 0], from: [2.5, 1.75, 4.6], w: 4.85, h: 3.1 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const car = kit.joint(kit.root);
    const body = kit.joint(car);
    // a low wedge: haunches over the back wheels, a cut-off tail
    kit.add(body, loft([[2.12, 0.66, 0.24, 0.46, 0], [1.8, 0.84, 0.2, 0.62, 0.06], [1.22, 0.93, 0.2, 0.79, 0.12], [0.55, 0.87, 0.2, 0.77, 0.08], [-0.25, 0.88, 0.2, 0.8, 0.08], [-1.2, 0.98, 0.22, 0.95, 0.14], [-1.8, 0.93, 0.28, 0.95, 0.1], [-2.08, 0.86, 0.36, 0.9, 0.05]], 0.16), main);
    kit.add(body, loft([[2.2, 0.72, 0.13, 0.24, 0], [1.2, 0.86, 0.13, 0.26, 0], [-1.2, 0.86, 0.13, 0.28, 0], [-2.0, 0.8, 0.16, 0.36, 0]], 0.08), black);
    // glasshouse, then a roof skin laid over it
    kit.add(body, loft([[1.02, 0.6, 0.66, 0.74, 0.1], [0.55, 0.7, 0.66, 1.02, 0.18], [0.05, 0.72, 0.66, 1.26, 0.24], [-0.45, 0.71, 0.66, 1.29, 0.26], [-1.0, 0.66, 0.66, 1.16, 0.26], [-1.62, 0.56, 0.7, 0.94, 0.2]], 0.1), black);
    kit.add(body, loft([[0.14, 0.52, 1.16, 1.28, 0], [-0.25, 0.55, 1.18, 1.33, 0], [-0.75, 0.53, 1.12, 1.28, 0], [-1.3, 0.48, 0.96, 1.11, 0], [-1.82, 0.44, 0.82, 0.96, 0]], 0.1), main);
    for (const s of [1, -1]) {
      kit.add(body, rod([[0.98, 0.76, s * 0.64], [0.5, 1.04, s * 0.6], [0.05, 1.24, s * 0.53]], 0.035), main);
      kit.add(body, rod([[-0.42, 0.82, s * 0.71], [-0.62, 1.24, s * 0.53]], 0.06, false), main);
      // intake, door line, mirror, lamps
      kit.add(body, pod(0.32, 0.13, 0.05, 0.7), black, { at: [-0.5, 0.56, s * 0.9], rot: [0, s * 0.12, 0.2] });
      kit.add(body, rod([[0.62, 0.74, s * 0.855], [0.56, 0.5, s * 0.885], [0.5, 0.3, s * 0.87]], 0.01), black, { line: false });
      kit.add(body, rod([[0.62, 0.84, s * 0.66], [0.6, 0.92, s * 0.86]], 0.025, false), black, { line: false });
      kit.add(body, pod(0.09, 0.07, 0.12, 0.7), main, { at: [0.6, 0.95, s * 0.92] });
      kit.add(body, pod(0.24, 0.06, 0.12, 0.8), kit.glow("#fff3c4"), { at: [1.84, 0.6, s * 0.56], rot: [0, s * 0.35, -0.5] });
      kit.add(body, box(0.07, 0.09, 0.56, 0.03), kit.glow("#ff5a3c"), { at: [-2.09, 0.74, s * 0.46] });
      kit.add(body, turned([[0.05, -0.1], [0.09, -0.1], [0.09, 0.1], [0.05, 0.1]], 0.015), steel, { at: [-2.1, 0.34, s * 0.24], rot: [0, 0, Math.PI / 2] });
      kit.add(body, box(0.12, 0.26, 0.06, 0.02), black, { at: [-1.86, 1.02, s * 0.6], rot: [0, 0, 0.2] });
      for (const x of AXLES) kit.add(body, puck(0.5, 0.05, 0.02), black, { at: [x, WHEEL + 0.02, s * (x > 0 ? 0.905 : 0.955)], rot: FLAT, line: false });
    }
    kit.add(body, box(0.36, 0.05, 1.72, 0.022), main, { at: [-1.92, 1.17, 0], rot: [0, 0, 0.12] });
    kit.add(body, box(0.05, 0.1, 0.72, 0.02), black, { at: [2.09, 0.33, 0] });
    // the number on both doors
    const names = [1, -1].map((s) => {
      kit.add(body, puck(0.2, 0.05, 0.015), kit.ink("cream", 0), { at: [0.16, 0.54, s * 0.875], rot: FLAT, line: false });
      return createPrint(body, { w: 0.34, h: 0.3, at: [0.16, 0.54, s * 0.906], rot: [0, s > 0 ? 0 : Math.PI, 0], px: 128 });
    });
    const wheels = AXLES.map((x) => {
      const steer = kit.joint(car, [x, WHEEL, 0]);
      return [1, -1].map((s) => {
        const turn = kit.joint(steer, [0, 0, s * (x > 0 ? 0.83 : 0.88)]);
        const g = kit.joint(turn);
        kit.add(g, puck(WHEEL, 0.3, 0.07, 44), black, { rot: FLAT });
        kit.add(g, donut(0.28, 0.03), steel, { at: [0, 0, s * 0.15] });
        for (let i = 0; i < 5; i++) kit.add(g, box(0.07, 0.28, 0.05, 0.02), steel, { at: [Math.sin(i * 1.257) * 0.14, Math.cos(i * 1.257) * 0.14, s * 0.15], rot: [0, 0, -i * 1.257], line: false });
        kit.add(g, puck(0.07, 0.08, 0.02), steel, { at: [0, 0, s * 0.15], rot: FLAT });
        return { turn, g, front: x > 0 };
      });
    }).flat();
    kit.ground(0);
    return { car, body, wheels, names, smoke: createPuffs(kit, "cream", 40), engine: drone("engine"), at: -10, gone: false, slid: true, run: 0, v: 0, shed: 0, pitch: new Spring(0, 130, 9), roll: new Spring(0, 90, 8) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const text = props.text?.trim() || "7";
    s.names.forEach((n) => n.show(text, words(text, { pad: 0.02, weight: 900 })));
    if (tap && !s.gone) {
      Object.assign(s, { gone: true, slid: false, at: time });
      hit("clunk", { size: 1.3, gain: 0.4 });
      act();
    }
    const t = s.gone ? time - s.at : 0;
    const k = s.gone ? clamp((t - REV) / (HOME - REV)) : 0;
    const eased = lerp(k * k * (3 - 2 * k), k, 0.25);
    const a = eased * Math.PI * 2 * (reduced ? 0 : 1);
    const v = dt > 0 ? (a - s.run) / dt : 0;
    s.run = a;
    const revs = s.gone && t < REV ? Math.sin((t / REV) * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5 : 0;
    if (s.gone && !s.slid && t > HOME - 0.42) {
      s.slid = true;
      whoosh(1500, 700, 0.4, 0.1);
    }
    if (s.gone && k >= 1) {
      s.gone = false;
      s.run = 0;
      hit("rubber", { size: 1.2, gain: 0.5 });
      s.pitch.v -= reduced ? 0 : 3;
    }
    s.engine.set(s.gone ? Math.max(revs * 0.7, clamp(0.35 + v * 0.13) * (1 - ease(0.88, 1, k))) : 0);
    // out to the right, round the back and home from the left, nose along the line
    const ang = s.gone ? a : 0;
    s.car.position.set(Math.sin(ang) * WIDE, 0, -DEEP * (1 - Math.cos(ang)));
    const nose = Math.atan2(DEEP * Math.sin(ang), WIDE * Math.cos(ang));
    s.car.rotation.y = nose + (s.gone ? Math.sin(ang) * Math.sin(ang) * 0.16 : 0) + (Math.sin(time * 0.5) * 0.06 * idle + pointer.x * 0.12) * (s.gone ? 0 : 1);
    for (const { turn, g, front } of s.wheels) {
      g.rotation.z -= (v * 3.2 * dt) / WHEEL + (revs > 0 && !front && !reduced ? dt * 30 * revs : 0);
      if (front) turn.rotation.y = s.gone ? -Math.sin(ang) * Math.sin(ang) * 0.2 + ease(0, 0.1, k) * (1 - ease(0.8, 1, k)) * 0.16 : 0;
    }
    const m = reduced ? 0 : 1;
    s.body.rotation.z = s.pitch.to(m * (revs * 0.7 + (s.gone && k > 0 && k < 0.25 ? 1 : 0) - (k > 0.85 ? 0.9 : 0)), dt) * 0.045;
    s.body.rotation.x = s.roll.to(m * clamp(v * 0.25), dt) * 0.07;
    s.body.position.y = Math.sin(time * 70) * 0.007 * m * (s.gone ? 1 : 0) + Math.sin(time * 1.8) * 0.004 * idle;
    if (s.gone && m && (t < REV + 0.35 || k > 0.86)) {
      for (s.shed += dt * 38; s.shed > 1; s.shed--) {
        const p = new THREE.Vector3(-1.5, 0.12, (Math.random() < 0.5 ? 1 : -1) * 0.85).applyMatrix4(s.car.matrix);
        s.smoke.emit(p, new THREE.Vector3(-1.6 - Math.random(), 0.4 + Math.random() * 0.4, (Math.random() - 0.5) * 0.6), 0.13 + Math.random() * 0.13, 0.65);
      }
    }
    const loose = s.smoke.step(dt);
    return s.gone || loose || !s.pitch.resting || !s.roll.resting;
  },
  stop: (s) => s.engine.stop(),
});

export function SportsCar(props: ToyProps) {
  return <Toy def={sportsCar} label="Sports car. Tap to rev it and send it round a lap." {...props} />;
}
