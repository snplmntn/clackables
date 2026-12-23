"use client";

import * as THREE from "three";
import { box, plate, slab } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { ease, seeded, Spring } from "./engine/motion";
import { createPrint, type Draw } from "./engine/print";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const W = 2.5;
const D = 2.2;
const H = 1.7;
const T = 0.07; // board thickness
const TAPE = 0.4;
const RIP = 0.38; // seconds the tape takes
const WIDE = 2.05; // how far a flap swings open; the front one drops out of the way

function walls() {
  const rect = <P extends THREE.Path>(s: P, x: number, y: number) => s.moveTo(-x, -y).lineTo(x, -y).lineTo(x, y).lineTo(-x, y).lineTo(-x, -y) as P;
  const s = rect(new THREE.Shape(), W / 2, D / 2);
  s.holes.push(rect(new THREE.Path(), W / 2 - T, D / 2 - T));
  return slab(s, H, 0.022).rotateX(-Math.PI / 2).translate(0, H / 2, 0);
}
/** A ball of scrunched paper: flat facets at odd angles. */
function crumple(seed: number) {
  const next = seeded(seed + 3);
  const bumps = new Map<string, number>();
  const g = new THREE.IcosahedronGeometry(0.38, 1);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const key = v.toArray().map((n) => n.toFixed(2)).join();
    if (!bumps.has(key)) bumps.set(key, 0.72 + next() * 0.42);
    v.multiplyScalar(bumps.get(key)!).toArray(p.array, i * 3);
  }
  g.computeVertexNormals();
  return g;
}
/** The shipping label: an address, bars, and this way up. */
const label: Draw = (x, w, h) => {
  x.fillStyle = "#fffaf0";
  x.beginPath();
  x.roundRect(0, 0, w, h, h * 0.05);
  x.fill();
  x.fillStyle = "#131316";
  [0.52, 0.4, 0.46].forEach((l, i) => x.fillRect(w * 0.09, h * (0.14 + i * 0.13), w * l, h * 0.065));
  for (let i = 0, a = 0.09; a < 0.88; i++) {
    const b = [0.02, 0.01, 0.03, 0.01, 0.016][i % 5];
    x.fillRect(w * a, h * 0.6, w * b, h * 0.27);
    a += b + [0.015, 0.022, 0.012][i % 3];
  }
  x.lineWidth = h * 0.055;
  x.strokeStyle = "#131316";
  x.lineJoin = x.lineCap = "round";
  for (const a of [0.73, 0.86]) {
    x.beginPath();
    x.moveTo(w * a, h * 0.44);
    x.lineTo(w * a, h * 0.16);
    x.moveTo(w * (a - 0.045), h * 0.25);
    x.lineTo(w * a, h * 0.16);
    x.lineTo(w * (a + 0.045), h * 0.25);
    x.stroke();
  }
};

export const cardboardParcel = defineToy({
  view: { at: [-0.1, 1.25, 0], from: [1.3, 2.1, 5], w: 4.6, h: 4.1 },
  drag: "turn",
  main: "brown",
  build(kit) {
    const main = kit.ink("main", 0);
    const cream = kit.ink("cream");
    const red = kit.ink("red");
    const parcel = kit.joint(kit.root);
    kit.add(parcel, walls(), main);
    kit.add(parcel, plate(W - 0.1, D - 0.1, 0.05, 0.02), kit.glow("#1b1b20"), { at: [0, H - 0.62, 0], line: false });
    createPrint(parcel, { w: 1.02, h: 0.74, at: [-0.62, 0.56, D / 2 + 0.012], px: 512 }).show("label", label);
    // front and back flaps tuck under the two wide ones
    const flap = (at: Vec3, w: number, d: number, side: "x" | "z", s: number) => {
      const g = kit.joint(parcel, at);
      const off = d / 2;
      if (side === "x") kit.add(g, box(d, T * 0.8, w, 0.02), main, { at: [-s * off, 0, 0] });
      else kit.add(g, box(w, T * 0.8, d, 0.02), main, { at: [0, 0, -s * off] });
      return { g, side, s, k: new Spring(0, side === "x" ? 75 : 90, 7) };
    };
    const y = H + 0.035;
    const flaps = [
      ...[1, -1].map((s) => flap([(s * W) / 2, y + 0.07, 0], D, W / 2 - 0.008, "x", s)),
      ...[1, -1].map((s) => flap([0, y, (s * D) / 2], W - 0.16, 0.8, "z", s)),
    ];
    // tape along the seam, over the edge and down the front
    const tape = kit.joint(parcel, [0, y + 0.115, -D / 2]);
    kit.add(tape, box(TAPE, 0.025, D + 0.03, 0.008), cream, { at: [0, 0, D / 2] });
    const tail = kit.joint(parcel, [0, y + 0.115, D / 2 + 0.03]);
    kit.add(tail, box(TAPE, 0.62, 0.025, 0.008), cream, { at: [0, -0.3, 0] });

    // what is inside: a boxed present in crumpled paper
    const inside = kit.joint(parcel, [0, 0.4, 0]);
    kit.add(inside, box(0.95, 0.8, 0.85, 0.08), red, { rot: [0, 0.3, 0] });
    for (const r of [0, Math.PI / 2]) kit.add(inside, box(0.2, 0.83, r ? 0.98 : 0.88, 0.05), cream, { rot: [0, 0.3 + r, 0], line: false });
    const fill = kit.joint(parcel, [0, 0.6, 0]);
    [[-0.85, 0.5], [-0.3, 0.68], [0.35, 0.62], [0.9, 0.45], [0.9, -0.35], [0.2, -0.6], [-0.5, -0.6], [-0.95, -0.2]].forEach(([x, z], i) =>
      kit.add(fill, crumple(i), cream, { at: [x, (i % 3) * 0.05, z], rot: [i, i * 1.7, i * 0.6] }),
    );
    kit.ground(0);
    return { parcel, flaps, tape, tail, inside, fill, at: -10, open: false, ripped: 0, burst: true, rise: new Spring(0, 90, 9), bump: new Spring(0, 220, 11) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const move = reduced ? 0 : 1;
    if (tap) {
      s.open = !s.open;
      s.at = time;
      s.burst = false;
      s.ripped = 0;
      if (s.open) {
        whoosh(1800, 4200, RIP, 0.09);
        s.bump.v += 1.2 * move;
      }
      act(s.open);
    }
    const t = time - s.at;
    const rip = reduced ? 0.05 : RIP;
    if (s.open && s.ripped < 4 && t > (s.ripped * rip) / 4) {
      hit("paper", { size: 0.8 + s.ripped * 0.08, gain: 0.55 });
      s.ripped++;
    }
    // the tape goes from front to back, and comes back once the flaps are down
    const off = s.open ? ease(0, rip, t) : 1 - ease(0.62, 0.85, t);
    s.tail.visible = off < 0.3;
    s.tail.scale.y = Math.max(0.01, 1 - off / 0.3);
    const left = Math.max(0.01, 1 - Math.max(0, off - 0.25) / 0.75);
    s.tape.visible = left > 0.02;
    s.tape.scale.z = left;
    s.tape.rotation.x = -off * 0.25 * move;
    if (!s.burst && s.open && t > rip) {
      s.burst = true;
      hit("wood", { size: 1.5, gain: 0.5 });
      hit("pop", { size: 1.4, gain: 0.4 });
      s.bump.v += 2 * move;
    }
    const swing = s.open && t > rip;
    s.flaps.forEach(({ g, side, s: sgn, k }, i) => {
      const wide = side === "x";
      const up = swing && t > rip + (wide ? 0 : 0.12) + (i % 2) * 0.04;
      // closing, the narrow flaps go down first
      const hold = !s.open && wide && t < 0.2;
      let a = k.to(up || (hold && k.x > 0.5) ? 1 : 0, dt);
      if (a < 0) {
        a = k.x = 0;
        k.v = 0;
      }
      if (wide) g.rotation.z = -sgn * a * WIDE;
      else g.rotation.x = sgn * a * (sgn > 0 ? 3.75 : WIDE);
    });
    if (!s.open && !s.burst && s.flaps[0].k.x < 0.02) {
      s.burst = true;
      hit("thud", { size: 0.7, gain: 0.6 });
      hit("paper", { gain: 0.5, delay: 0.2 });
      s.bump.v -= 2 * move;
    }
    const r = s.rise.to(swing && t > rip + 0.1 ? 1 : 0, dt);
    s.inside.position.y = 0.42 + r * 1.2;
    s.fill.position.y = 0.62 + r * 0.72;
    s.inside.visible = s.fill.visible = r > 0.02;
    const b = s.bump.to(0, dt);
    s.parcel.scale.set(1 - b * 0.025, 1 + b * 0.05, 1 - b * 0.025);
    s.parcel.rotation.y = Math.sin(time * 0.5) * 0.08 * idle + pointer.x * 0.18;
    return t < 1 || s.flaps.some((f) => !f.k.resting) || !s.rise.resting || !s.bump.resting;
  },
});

export function CardboardParcel(props: ToyProps) {
  return <Toy def={cardboardParcel} label="Cardboard parcel. Tap to open or close." {...props} />;
}
