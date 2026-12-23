"use client";

import * as THREE from "three";
import { ball, pod, rod, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { clamp, ease, lerp, Spring } from "./engine/motion";
import { createDots } from "./engine/particles";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const TAU = Math.PI * 2;
const TALL = 1.5; // half the height of the egg
const MID = 2.02;
const CRACK = 0.42; // seconds of cracking before it opens

/** The shell: 0 faces front, `t` runs from 0 at the foot to pi at the tip. */
function shell(a: number, t: number, lift = 0): THREE.Vector3 {
  const r = 1.16 * Math.sin(t) * (1 + 0.15 * Math.cos(t)) + lift * Math.sin(t);
  return new THREE.Vector3(Math.sin(a) * r, -Math.cos(t) * (TALL + lift), Math.cos(a) * r);
}
const saw = (x: number) => Math.abs((((x % 1) + 1) % 1) * 2 - 1) * 2 - 1;
/** The break: a crooked zigzag round the middle. */
const cut = (a: number) => 1.72 + saw((a / TAU) * 11) * (0.09 + 0.025 * Math.sin(a * 3 + 1));
const HINGE = shell(Math.PI, 1.72);

function skin(nu: number, nv: number, at: (u: number, v: number) => THREE.Vector3) {
  const pos: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      pos.push(...at(i / nu, j / nv).toArray());
      const o = j * (nu + 1) + i;
      if (i < nu && j < nv) index.push(o, o + 1, o + nu + 1, o + 1, o + nu + 2, o + nu + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
const round = (u: number) => Math.PI + u * TAU;

export const easterEgg = defineToy({
  view: { at: [0, 1.95, -0.1], from: [0.9, 1.15, 5], w: 3.6, h: 4.45 },
  drag: "turn",
  main: "pink",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const yellow = kit.ink("yellow");
    const inner = kit.ink("cream", 0);
    const all = kit.joint(kit.root);
    kit.add(all, turned([[0, 0], [0.74, 0], [0.7, 0.12], [0.24, 0.26], [0.22, 0.44], [0.62, 0.62], [0.96, 1.02], [0.98, 1.16], [0.9, 1.16], [0, 0.7]], 0.06), kit.ink("black"));
    kit.add(all, turned([[0.955, 1.06], [1.0, 1.06], [1.0, 1.13], [0.955, 1.13]], 0.02, 56), kit.ink("steel"), { line: false });
    const egg = kit.joint(all, [0, MID, 0]);
    const lid = kit.joint(egg, [HINGE.x, HINGE.y, HINGE.z]);
    const down = (p: THREE.Vector3) => p.sub(HINGE);
    const same = (p: THREE.Vector3) => p;

    for (const [part, base, put] of [[egg, 0, same], [lid, 1, down]] as const) {
      const [lo, hi] = base ? [cut, () => Math.PI] : [() => 0, cut];
      kit.add(part, skin(176, 26, (u, v) => put(shell(round(u), lerp(lo(round(u)), hi(round(u)), v)))), main);
      kit.add(part, skin(176, 14, (u, v) => put(shell(-round(u), lerp(lo(-round(u)), hi(-round(u)), v), -0.06))), inner, { line: false });
      const edge: Vec3[] = Array.from({ length: 177 }, (_, i) => put(shell(round(i / 176), cut(round(i / 176)), -0.03)).toArray() as unknown as Vec3);
      const lip = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge.map((p) => new THREE.Vector3(...p))), 352, 0.032, 6);
      kit.add(part, lip, inner, { line: false });
      // painted bands: a wave, a straight line and a row of dots, mirrored above and below the break
      const band = (from: number, to: number, wave: number, ink: typeof main) =>
        kit.add(part, skin(144, 4, (u, v) => put(shell(round(u), lerp(from, to, v) + wave * Math.sin(round(u) * 10), 0.012))), ink, { line: false });
      if (base) {
        band(2.42, 2.58, 0.05, cream);
        band(2.14, 2.2, 0, yellow);
        band(2.8, Math.PI, 0, yellow);
      } else {
        band(1.02, 1.16, 0.05, cream);
        band(1.42, 1.48, 0, yellow);
      }
      const t = base ? 1.99 : 1.31;
      for (let i = 0; i < 18; i++) {
        const p = put(shell((i / 18) * TAU, t));
        kit.add(part, ball(0.06, 12), base ? cream : yellow, { at: [p.x, p.y, p.z], line: false });
      }
    }

    // spring flowers folded up inside
    const flowers = ([[-0.34, 0.1, 0.3, "#ff6b1f"], [0.36, 0.05, -0.32, "#ffc21a"], [0, 0.3, 0.03, "#fff4dc"]] as const).map(([x, z, tilt, color], i) => {
      const g = kit.joint(egg, [x * 0.5, -0.5, z]);
      const h = [1.35, 1.25, 1.0][i];
      const green = kit.ink("#3f9a55");
      kit.add(g, rod([[0, -0.4, 0], [0, h, 0]], 0.045, false), green);
      const ink = kit.ink(color);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        const out = k % 2 ? 0.1 : 0.14;
        kit.add(g, pod(0.15, 0.3, 0.09), ink, { at: [Math.sin(a) * out, h + 0.2, Math.cos(a) * out], rot: [Math.cos(a) * 0.14, a, -Math.sin(a) * 0.14] });
      }
      for (const e of [1, -1]) kit.add(g, pod(0.09, 0.42, 0.03), green, { at: [e * 0.16, h - 0.5, 0.02], rot: [0, 0, e * -0.35] });
      return { g, tilt, up: new Spring(0, 95, 9) };
    });
    kit.ground(0);
    return { all, egg, lid, flowers, bits: createDots(kit, { main: "#ff86a8" }, 60, 0.45), open: false, at: -10, cracks: 3, burst: true, hinge: new Spring(0, 70, 9), wobble: new Spring(0, 190, 8) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const move = reduced ? 0 : 1;
    const wait = reduced ? 0.05 : CRACK;
    if (tap) {
      s.open = !s.open;
      s.at = time;
      s.cracks = 0;
      s.burst = false;
      act(s.open);
    }
    const t = time - s.at;
    while (s.open && s.cracks < 3 && t > s.cracks * 0.14) {
      hit("snap", { size: 1.3 - s.cracks * 0.15, gain: 0.3 + s.cracks * 0.1 });
      s.wobble.v += [2.4, -3.2, 3.6][s.cracks++] * move;
    }
    if (s.open && !s.burst && t > wait) {
      s.burst = true;
      hit("pop", { size: 1.2, gain: 0.7 });
      hit("plastic", { size: 1.5, gain: 0.4, delay: 0.03 });
      if (move) for (let i = 0; i < 30; i++) {
        const a = Math.random() * TAU;
        const p = shell(a, 1.72);
        s.bits.emit(p.clone().setY(p.y + MID), new THREE.Vector3(p.x * 1.4, 1.2 + Math.random() * 1.8, p.z * 1.4), 0.45 + Math.random() * 0.3);
      }
    }
    // the flowers duck first when it closes
    const goal = s.open ? (t > wait ? 1 : 0.05) : t > 0.22 ? 0 : 1;
    let k = s.hinge.to(s.at < 0 ? 0 : goal, dt);
    if (k < 0) {
      k = s.hinge.x = 0;
      s.hinge.v = 0;
      if (!s.open && !s.burst) {
        s.burst = true;
        hit("clunk", { size: 1.1, gain: 0.6 });
        s.wobble.v += 1.8 * move;
      }
    }
    s.lid.rotation.x = -k * 2.5;
    s.flowers.forEach(({ g, tilt, up }, i) => {
      const f = up.to(s.open && t > wait + i * 0.07 ? 1 : 0, dt);
      g.position.y = -0.62 + f * 0.62;
      g.rotation.z = tilt * clamp(f, 0, 1.3) + Math.sin(time * 1.5 + i * 2) * 0.05 * idle * clamp(f);
      g.scale.setScalar(ease(-0.5, 0.9, f));
      g.visible = f > 0.03;
    });
    const w = s.wobble.to(0, dt);
    s.egg.rotation.z = w * 0.11;
    s.all.rotation.y = Math.sin(time * 0.5) * 0.09 * idle + pointer.x * 0.2;
    const loose = s.bits.step(dt, 7);
    return loose || t < 1 || !s.hinge.resting || !s.wobble.resting;
  },
});

export function EasterEgg(props: ToyProps) {
  return <Toy def={easterEgg} label="Easter egg. Tap to crack it open." {...props} />;
}
