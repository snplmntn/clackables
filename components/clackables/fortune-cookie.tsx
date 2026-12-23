"use client";

import * as THREE from "three";
import { box, rod, turned } from "./engine/geo";
import { ease, Spring, type Vec3 } from "./engine/motion";
import { createDots } from "./engine/particles";
import { createPrint, words } from "./engine/print";
import { hit, play } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const Y = 0.98;
const LIP = 0.85; // how far round the front the folded edge sits

const bulge = (x: number) => Math.exp(-((x / 0.2) ** 2));
/** Narrows a round end to the point a folded wafer has. */
const point = (x: number) => (1 - Math.abs(x) ** 1.7) / Math.sqrt(Math.max(1e-4, 1 - x * x));
/** Bends a flat outline round the crease, so both ends come down together. */
function fold(x: number, h: number): [number, number] {
  const a = x * 1.5;
  const reach = 1.12 + h * 0.86 - bulge(x) * 0.34;
  return [Math.sin(a) * reach * 1.02, Math.cos(a) * reach - 0.8];
}
/** Half a folded wafer: two puffed wings, pinched at the crease between them.
 *  Both halves share one ragged edge, so they close without a gap. */
function wafer(side: number) {
  const g = new THREE.SphereGeometry(1, 72, 48);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = point(p.getX(i));
    const [y, z] = [p.getY(i) * k, p.getZ(i) * k];
    const rag = 0.05 * Math.sin(y * 5 + 1) + 0.03 * Math.sin(z * 4);
    const x = side > 0 ? Math.max(rag, p.getX(i)) : Math.min(rag, p.getX(i));
    const thin = 1 - 0.5 * Math.max(0, y) ** 2;
    p.setXYZ(i, ...fold(x, y * 0.8), z * 0.9 * thin * (1 - 0.6 * bulge(x)));
  }
  g.computeVertexNormals();
  return g;
}
/** The folded edge of the wafer, a lip curving down the front of each half. */
const lip = (side: number) => rod(Array.from({ length: 24 }, (_, i): Vec3 => {
  const x = side * (0.05 + (i / 23) * 0.93);
  const r = Math.sqrt(1 - x * x) * point(x);
  const y = r * Math.cos(LIP);
  return [...fold(x, y * 0.8), r * Math.sin(LIP) * 0.9 * (1 - 0.5 * y ** 2) * (1 - 0.6 * bulge(x))];
}), 0.055);

export const fortuneCookie = defineToy({
  view: { at: [0, 1.35, 0], from: [0.5, 1.35, 5], w: 4.1, h: 3.6 },
  drag: "turn",
  build(kit) {
    const all = kit.joint(kit.root);
    kit.add(all, turned([[0, 0], [0.9, 0], [0.95, 0.1], [1.5, 0.2], [1.86, 0.36], [1.8, 0.42], [1.4, 0.28], [0, 0.24]], 0.05, 72), kit.ink("main"));
    kit.add(all, turned([[1.2, 0.262], [1.27, 0.275], [1.27, 0.29], [1.2, 0.28]], 0, 72), kit.ink("yellow"), { line: false });
    const halves = [1, -1].map((side) => {
      const g = kit.joint(all, [0, Y, 0]);
      kit.add(g, wafer(side), kit.ink("#eba84c"));
      kit.add(g, lip(side), kit.ink("#c47d2c"));
      return { g, side };
    });
    const slip = kit.joint(all, [0, Y, 0]);
    kit.add(slip, box(3.1, 0.74, 0.035, 0.016), kit.ink("cream"));
    const print = createPrint(slip, { w: 3, h: 0.68, at: [0, 0, 0.03], px: 1024 });
    // the end of the slip that shows while it is whole
    const tab = kit.joint(all, [0.1, Y - 0.12, 0.52], [0.25, 0.1, -0.5]);
    kit.add(tab, box(0.26, 0.62, 0.03, 0.012), kit.ink("cream"));
    kit.ground(0);
    return { all, halves, slip, tab, print, crumbs: createDots(kit, "#c98532", 60, 0.4), open: false, at: -10, cracked: true, part: new Spring(0, 130, 11), rise: new Spring(0, 80, 10), shake: new Spring(0, 300, 9) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const text = props.text?.trim() || "Good news is on its way to you";
    s.print.show(text, words(text, { lines: text.length > 18 ? 2 : 1, weight: 700, color: "#c0141b", pad: 0.14 }));
    if (tap) {
      s.open = !s.open;
      s.at = time;
      s.cracked = false;
      s.shake.v += reduced ? 0 : 3;
      if (s.open) hit("tick", { size: 1.6, gain: 0.5 });
      else hit("paper", { gain: 0.35 });
      act(s.open);
    }
    const t = time - s.at;
    const split = s.open && t > (reduced ? 0 : 0.18);
    if (split && !s.cracked) {
      s.cracked = true;
      hit("snap", { size: 1.35, gain: 0.7 });
      hit("wood", { size: 0.7, gain: 0.4 });
      hit("paper", { gain: 0.35, delay: 0.22 });
      play("ping", { gain: 0.4, delay: 0.5 });
      if (!reduced) for (let i = 0; i < 26; i++) s.crumbs.emit(new THREE.Vector3(0, Y + Math.random() * 0.7 - 0.2, 0.3), new THREE.Vector3((Math.random() - 0.5) * 2.4, 0.6 + Math.random() * 2, Math.random() * 1.6), 0.35 + Math.random() * 0.25);
    }
    const p = s.part.to(split || (s.open && s.cracked) ? 1 : 0, dt);
    if (p < 0) {
      s.part.x = 0;
      s.part.v = 0;
    }
    if (!s.open && !s.cracked && p < 0.03) {
      s.cracked = true;
      hit("wood", { size: 0.9, gain: 0.45 });
    }
    const k = Math.max(0, p);
    const jolt = s.shake.to(0, dt);
    for (const { g, side } of s.halves) {
      g.position.set(side * k * 0.36, Y + k * 0.02, k * 0.1);
      g.rotation.z = -side * k * 0.42 + jolt * 0.04;
      g.rotation.y = side * k * 0.35;
    }
    // the slip slides up out of the break and opens flat to be read
    const up = Math.max(0, s.rise.to(s.open && t > (reduced ? 0 : 0.35) ? 1 : 0, dt));
    s.slip.visible = up > 0.03;
    s.slip.position.set(0, Y + up * 1.36 + Math.sin(time * 1.4) * 0.03 * idle, 0.1 + up * 0.3);
    s.slip.scale.set(ease(0, 0.9, up) * 0.9 + 0.1, ease(0, 0.4, up) * 0.6 + 0.4, 1);
    s.slip.rotation.z = (1 - Math.min(1, up)) * -0.6 + Math.sin(time * 1.1) * 0.015 * idle;
    s.tab.visible = k < 0.05;
    s.all.rotation.y = Math.sin(time * 0.5) * 0.1 * idle + pointer.x * 0.16;
    return s.crumbs.step(dt, 7) || t < 0.6 || !s.part.resting || !s.rise.resting;
  },
});

export function FortuneCookie(props: ToyProps) {
  return <Toy def={fortuneCookie} label="Fortune cookie. Tap to crack it open." {...props} />;
}
