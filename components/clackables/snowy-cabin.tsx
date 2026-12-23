"use client";

import * as THREE from "three";
import { ball, box, pill, pod, puck, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { ease, Spring } from "./engine/motion";
import { createPuffs } from "./engine/particles";
import { blip, hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const W = 2.5;
const D = 1.9;
const LOG = 0.13;
const ROWS = 7;
const WALL = 0.3 + ROWS * LOG * 1.86; // top of the walls
const PITCH = 0.7; // slope of the roof
const RIDGE = WALL + (D / 2 + 0.05) * Math.tan(PITCH);

export const snowyCabin = defineToy({
  view: { at: [0.05, 1.82, 0], from: [2.4, 1.7, 5], w: 5.2, h: 5.2 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const cream = kit.ink("cream");
    const snow = kit.ink("#f3f7fc", 0);
    const all = kit.joint(kit.root);
    kit.add(all, puck(2.12, 0.26, 0.12, 72), snow, { at: [0, 0.13, 0], scale: [1, 1, 0.92] });
    for (const [x, z, r] of [[1.35, 1.2, 0.3], [1.72, 0.85, 0.2], [-1.55, 1.05, 0.22]]) kit.add(all, ball(r, 24), snow, { at: [x, 0.24, z], scale: [1.4, 0.6, 1] });
    // log walls whose ends cross at the corners
    kit.add(all, box(W - 0.1, WALL - 0.25, D - 0.1, 0.03), black, { at: [0, WALL / 2 + 0.12, 0], line: false });
    for (let i = 0; i < ROWS; i++) {
      const y = 0.38 + i * LOG * 1.86;
      for (const s of [1, -1]) {
        kit.add(all, pill(LOG, W + 0.42), main, { at: [0, y, (s * D) / 2], rot: [0, 0, Math.PI / 2] });
        if (i < ROWS - 1) kit.add(all, pill(LOG, D + 0.42), main, { at: [(s * W) / 2, y + LOG * 0.93, 0], rot: [Math.PI / 2, 0, 0] });
      }
    }
    // the gables close the ends under the roof
    const rows = 3;
    for (let i = 0; i < rows; i++) for (const s of [1, -1]) kit.add(all, pill(LOG, Math.max(0.4, D * (1 - (i + 0.35) / rows))), main, { at: [(s * W) / 2, WALL + 0.03 + i * LOG * 1.86, 0], rot: [Math.PI / 2, 0, 0] });
    // a dark roof under a thick quilt of snow
    const slope = (D / 2 + 0.32) / Math.cos(PITCH);
    for (const s of [1, -1]) {
      const g = kit.joint(all, [0, RIDGE + 0.06, 0], [s * PITCH, 0, 0]);
      kit.add(g, box(W + 0.66, 0.1, slope, 0.04), black, { at: [0, 0, (s * slope) / 2] });
      kit.add(g, box(W + 0.74, 0.24, slope - 0.04, 0.115), snow, { at: [0, 0.14, (s * slope) / 2 - s * 0.03] });
      for (let i = 0; i < 6; i++) kit.add(g, turned([[0, -0.26 - (i % 3) * 0.09], [0.05, 0], [0, 0.02]], 0, 12).rotateX(-s * PITCH), kit.ink("#cfe6f7"), { at: [(i - 2.5) * 0.52, -0.02, s * (slope - 0.05)] });
    }
    kit.add(all, box(0.46, 1.1, 0.46, 0.06), black, { at: [-0.72, RIDGE + 0.12, -0.28] });
    kit.add(all, box(0.58, 0.16, 0.58, 0.07), snow, { at: [-0.72, RIDGE + 0.7, -0.28] });
    kit.add(all, puck(0.15, 0.06, 0.01), black, { at: [-0.72, RIDGE + 0.77, -0.28], line: false });
    // door with a wreath
    kit.add(all, box(0.66, 1.18, 0.12, 0.04), cream, { at: [-0.55, 0.86, D / 2 + 0.1] });
    kit.add(all, box(0.52, 1.08, 0.1, 0.03), black, { at: [-0.55, 0.83, D / 2 + 0.14] });
    for (let i = 0; i < 12; i++) kit.add(all, ball(0.062, 14), i % 4 ? kit.ink("#1f8a55") : kit.ink("yellow"), { at: [-0.55 + Math.cos(i * 0.5236) * 0.14, 0.95 + Math.sin(i * 0.5236) * 0.14, D / 2 + 0.22] });
    kit.add(all, box(0.8, 0.1, 0.34, 0.04), cream, { at: [-0.55, 0.28, D / 2 + 0.28] });
    // windows: two in front would crowd the door, so one there and one in each end
    const panes = ([[[0.6, 1.0, D / 2 + 0.12], 0], [[W / 2 + 0.12, 1.0, 0], Math.PI / 2], [[-W / 2 - 0.12, 0.9, 0], -Math.PI / 2]] as [Vec3, number][]).map(([at, turn], i) => {
      const g = kit.joint(all, at, [0, turn, 0]);
      kit.add(g, box(0.78, 0.68, 0.1, 0.03), cream);
      kit.add(g, box(0.9, 0.09, 0.2, 0.035), snow, { at: [0, -0.36, 0.05] });
      kit.add(g, box(0.62, 0.52, 0.03, 0.01), kit.ink("#33405c"), { at: [0, 0, 0.05], line: false });
      const lit = kit.joint(g);
      kit.add(lit, box(0.62, 0.52, 0.03, 0.01), kit.glow("#ffc93f"), { at: [0, 0, 0.056], line: false });
      kit.add(lit, box(0.4, 0.3, 0.03, 0.01), kit.glow("#fff0b0"), { at: [0, 0, 0.062], line: false });
      kit.add(g, box(0.05, 0.54, 0.04, 0.01), cream, { at: [0, 0, 0.08], line: false });
      kit.add(g, box(0.64, 0.05, 0.04, 0.01), cream, { at: [0, 0, 0.08], line: false });
      return { lit, on: false, i };
    });
    // two firs beside it
    for (const [x, z, k] of [[1.72, -0.5, 1], [-1.72, -0.3, 0.8]]) {
      kit.add(all, puck(0.09 * k, 0.4, 0.02), kit.ink("brown"), { at: [x, 0.4, z] });
      for (let i = 0; i < 3; i++) {
        const [r, y] = [(0.5 - i * 0.11) * k, 0.5 + i * 0.42 * k];
        kit.add(all, turned([[0, 0], [r, 0], [r * 0.96, 0.06], [0.02, 0.75 * k], [0, 0.75 * k]], 0.03, 28), kit.ink("#1f8a55"), { at: [x, y, z] });
        kit.add(all, pod(r * 0.42, 0.14 * k, r * 0.42, 1), snow, { at: [x, y + 0.6 * k, z] });
      }
    }
    kit.ground(0);
    return { all, panes, smoke: createPuffs(kit, "cream", 30), on: false, at: -10, shed: 0, notes: 9, jolt: new Spring(0, 200, 12) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const set = typeof props.value === "boolean" ? props.value : null;
    if (tap) {
      if (set === null) s.on = !s.on;
      act(set === null ? s.on : !set);
      s.at = time;
      s.notes = 0;
      s.jolt.v += reduced ? 0 : 1.2;
      hit("snap", { size: 1.1, gain: 0.45 });
      if (s.on) whoosh(300, 900, 0.6, 0.09);
    }
    if (set !== null) s.on = set;
    const t = time - s.at;
    // the windows come on one after another
    s.panes.forEach((p) => {
      p.on = s.on ? t > 0.1 + p.i * 0.18 || p.on : t < p.i * 0.08 && p.on;
      p.lit.visible = p.on;
    });
    if (s.on && s.notes < 3 && t > 0.12 + s.notes * 0.18) blip([523, 659, 988][s.notes++], { dur: 0.5, gain: 0.05 });
    if (s.on && !reduced)
      for (s.shed += dt * (t < 1.2 ? 9 : 3.2); s.shed > 1; s.shed--)
        s.smoke.emit(new THREE.Vector3(-0.72, RIDGE + 0.86, -0.28).applyAxisAngle(new THREE.Vector3(0, 1, 0), s.all.rotation.y), new THREE.Vector3(0.9 + Math.random() * 0.6, 0.9, 0), 0.14 + Math.random() * 0.1, 1.3);
    const smoking = s.smoke.step(dt);
    const j = s.jolt.to(0, dt);
    s.all.scale.set(1 - j * 0.01, 1 + j * 0.02, 1 - j * 0.01);
    s.all.rotation.y = Math.sin(time * 0.45) * 0.08 * idle + pointer.x * 0.16;
    return ease(0, 1.4, t) < 1 || (reduced && smoking);
  },
});

export function SnowyCabin(props: ToyProps) {
  return <Toy def={snowyCabin} label="Snowy cabin. Tap to light it up." {...props} />;
}
