"use client";

import * as THREE from "three";
import { ball, donut, ring, turned } from "./engine/geo";
import { follow, Spring } from "./engine/motion";
import { tone, hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const LONG = 2.15;
const WIDE = 0.4; // half the paper's width
const PLY = 0.055; // half its thickness, puffed with air
const N = 144;
const REST = 0.36;
const BLOW = 1.05; // seconds of breath

/** A flat paper tube as loose tiles, so its stripes stay crisp; `roll` lays it out again. */
function paper(slots: number[]) {
  const g = new THREE.BufferGeometry();
  const count = N * 24;
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  const out = new Float32Array(count * 3);
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("outN", new THREE.BufferAttribute(out, 3));
  const xs = new Float32Array(N + 1);
  const ys = new Float32Array(N + 1);
  const as = new Float32Array(N + 1);
  const end = new THREE.Vector3();
  const roll = (open: number, puff: number) => {
    const step = LONG / N;
    for (let i = 0, a = 0, x = 0, y = 0; i <= N; i++) {
      xs[i] = x;
      ys[i] = y;
      as[i] = a;
      const s = i * step;
      // past the open part it winds into a spiral that tightens towards its tip
      const bend = Math.min(1, Math.max(0, (s - LONG * open) / 0.25));
      a += (bend * step) / Math.sqrt(0.02 + (0.125 * (LONG - s)) / Math.PI);
      x += Math.cos(a) * step;
      y += Math.sin(a) * step;
    }
    let v = 0;
    const put = (i: number, top: number, side: number, ny: number, nz: number) => {
      const [s, c] = [Math.sin(as[i]), Math.cos(as[i])];
      const ply = top * (PLY + puff * 0.05 * (i / N < open ? 1 : 0));
      pos.set([xs[i] - s * ply, ys[i] + c * ply, side * WIDE], v * 3);
      nor.set([-s * ny, c * ny, nz], v * 3);
      out.set([-s * top * 0.7, c * top * 0.7, side * 0.7], v * 3);
      v++;
    };
    const quad = (i: number, a: number[], b: number[], ny: number, nz: number) => {
      for (const [j, [t, z]] of [[0, a], [1, a], [1, b], [0, a], [1, b], [0, b]] as [number, number[]][]) put(i + j, t, z, ny, nz);
    };
    for (let i = 0; i < N; i++) {
      quad(i, [1, 1], [1, -1], 1, 0);
      quad(i, [-1, -1], [-1, 1], -1, 0);
      quad(i, [-1, 1], [1, 1], 0, 1);
      quad(i, [1, -1], [-1, -1], 0, -1);
    }
    for (const k of ["position", "normal", "outN"]) g.attributes[k].needsUpdate = true;
    return end.set(xs[N], ys[N], 0);
  };
  roll(REST, 0);
  const paint = () => g.setAttribute("slot", new THREE.BufferAttribute(new Float32Array(count).map((_, i) => slots[Math.floor(Math.floor(i / 24) / 9) % 2]), 1));
  return { g, roll, paint };
}

export const partyHorn = defineToy({
  view: { at: [0.24, 1.42, 0], from: [1.3, 0.8, 5], w: 3.95, h: 3.3 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const gold = kit.ink("yellow");
    const horn = kit.joint(kit.root, [-0.05, 1.12, 0]);
    const lie = [0, 0, -Math.PI / 2] as const; // its length runs along +X, the mouthpiece at the back
    kit.add(horn, turned([[0, -1.55], [0.19, -1.55], [0.22, -1.45], [0.16, -1.28], [0.17, -0.95], [0, -0.95]], 0.03, 32), kit.ink("black"), { rot: lie });
    kit.add(horn, turned([[0, -1.02], [0.24, -1.02], [0.28, -0.7], [0.42, -0.2], [0.56, 0], [0.5, 0.05], [0, 0.05]], 0.05, 44), main, { rot: lie });
    kit.add(horn, ring(0.14, 0.31, 0.14, 0.03, 36), gold, { at: [-0.98, 0, 0], rot: lie });
    kit.add(horn, donut(0.52, 0.065), gold, { at: [0.01, 0, 0], rot: [0, Math.PI / 2, 0] });
    for (const [x, r] of [[-0.72, 0.287], [-0.44, 0.35]]) kit.add(horn, ring(r - 0.05, r + 0.022, 0.08, 0.015, 36), cream, { at: [x, 0, 0], rot: lie, line: false });
    const tube = paper([main, cream].map((f) => (f as { slot: number }).slot));
    const strip = kit.joint(horn, [0.03, 0, 0]);
    const mesh = kit.many(strip, tube.g, main, 1);
    mesh.setMatrixAt(0, new THREE.Matrix4());
    tube.paint();
    const tip = kit.joint(strip);
    kit.add(tip, ball(0.1, 20), gold, { scale: [0.8, 0.8, 4.1] });
    kit.ground(0);
    return { horn, tube, tip, at: -10, blowing: false, puff: 0, open: new Spring(REST, 110, 9), kick: new Spring(0, 160, 10) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap && !s.blowing) {
      s.at = time;
      s.blowing = true;
      // a reedy toot: two close notes that sag as the breath runs out
      for (const [hz, gain] of [[311, 0.05], [317, 0.045], [622, 0.018]]) {
        tone(hz * 0.9, { to: hz, dur: 0.2, gain, type: "sawtooth" });
        tone(hz, { to: hz * 0.94, dur: BLOW - 0.1, gain, type: "sawtooth", delay: 0.12 });
      }
      whoosh(700, 2200, 0.4, 0.1);
      hit("paper", { gain: 0.35, delay: 0.1 });
      s.kick.v -= reduced ? 0 : 2.6;
      act();
    }
    const t = time - s.at;
    if (s.blowing && t > BLOW) {
      s.blowing = false;
      hit("paper", { gain: 0.4, size: 0.8 });
      whoosh(2000, 700, 0.3, 0.07);
      s.kick.v += reduced ? 0 : 1.4;
    }
    const open = Math.min(1, Math.max(0.05, s.open.to(s.blowing ? 1 : REST + Math.sin(time * 1.3) * 0.02 * idle, dt)));
    s.puff = follow(s.puff, s.blowing ? 1 : 0, 14, dt);
    s.tip.position.copy(s.tube.roll(open, s.puff));
    const shiver = s.blowing && !reduced ? Math.sin(time * 70) * 0.008 : 0;
    s.horn.position.set(-0.05 + s.kick.to(0, dt) * 0.12, 1.12 + Math.sin(time * 1.2) * 0.04 * idle, 0);
    s.horn.rotation.set(0, Math.sin(time * 0.5) * 0.08 * idle + pointer.x * 0.18, 0.3 + shiver + s.puff * 0.05);
    return s.blowing || !s.open.resting || !s.kick.resting;
  },
});

export function PartyHorn(props: ToyProps) {
  return <Toy def={partyHorn} label="Party horn. Tap to blow it." {...props} />;
}
