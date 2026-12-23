"use client";

import * as THREE from "three";
import { ball, box, pod, rod, slab, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { Spring } from "./engine/motion";
import { createDots } from "./engine/particles";
import { createPrint, words } from "./engine/print";
import { hit, play, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const POLE = 0.2;
const TALL = 4.15;
const LONG = 2.5;
const HIGH = 0.62;
const PLACES = ["North Pole", "Toy workshop", "Home", "Warm cocoa"];

/** An arrow-ended plank that points along +X. */
function plank() {
  const [a, b, h] = [-0.72, LONG - 0.72, HIGH / 2];
  const s = new THREE.Shape([[a, -h], [b - 0.36, -h], [b, 0], [b - 0.36, h], [a, h], [a + 0.13, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
  return slab(s, 0.15, 0.035);
}

export const northPoleSign = defineToy({
  view: { at: [0, 2.34, 0], from: [0.7, 0.75, 5], w: 4.7, h: 5.5 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const snow = kit.ink("#f3f7fc", 0);
    const all = kit.joint(kit.root);
    // a drift, and a candy-striped pole
    kit.add(all, pod(1.35, 0.42, 1, 0.9), snow, { at: [0, 0.14, 0] });
    kit.add(all, ball(0.34, 28), snow, { at: [0.95, 0.12, 0.55], scale: [1.3, 0.7, 1] });
    kit.add(all, ball(0.26, 28), snow, { at: [-1, 0.1, 0.5], scale: [1.3, 0.7, 1] });
    kit.add(all, turned([[0, 0.2], [POLE, 0.2], [POLE, TALL], [0, TALL]], 0.05, 40), cream);
    const turns = 7;
    const stripe = Array.from({ length: turns * 14 + 1 }, (_, i): Vec3 => {
      const a = (i / 14) * Math.PI * 2;
      return [Math.cos(a) * (POLE - 0.045), 0.42 + (i / (turns * 14)) * (TALL - 0.56), Math.sin(a) * (POLE - 0.045)];
    });
    kit.add(all, rod(stripe, 0.088), main, { line: false });
    kit.add(all, ball(0.36, 36), kit.ink("yellow"), { at: [0, TALL + 0.18, 0] });
    kit.add(all, pod(0.33, 0.2, 0.33, 1), snow, { at: [0, TALL + 0.42, 0] });
    const planks = PLACES.map((_, i) => {
      const g = kit.joint(all);
      const way = i % 2 ? -1 : 1;
      const board = kit.joint(g, [0, 0, POLE + 0.1], [0, 0, i % 2 ? 0.05 : -0.04]);
      kit.add(board, plank(), main, { rot: [0, way < 0 ? Math.PI : 0, 0] });
      // screws, and snow lying along the top
      kit.add(board, box(1.7, 0.12, 0.2, 0.055), snow, { at: [way * 0.3, HIGH / 2 + 0.035, 0] });
      kit.add(board, pod(0.42, 0.11, 0.13, 1), snow, { at: [way * 0.72, HIGH / 2 + 0.06, 0] });
      const face = createPrint(board, { w: LONG - 0.72, h: HIGH - 0.16, at: [way * 0.42, 0, 0.085], px: 768 });
      const back = createPrint(board, { w: LONG - 0.72, h: HIGH - 0.16, at: [way * 0.42, 0, -0.085], rot: [0, Math.PI, 0], px: 768 });
      return { g, face, back, way, laps: 0, settled: true, notch: 0, yaw: new Spring(0, 26, 4.4), dip: new Spring(0, 160, 9) };
    });
    kit.ground(0);
    return { all, planks, dots: createDots(kit, "#b9c8dc", 90, 0.42), at: -10, next: 9 };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    // "First place | Second place"
    const said = (props.text ?? "").split("|").map((t) => t.trim()).filter(Boolean).slice(0, 4);
    const places = said.length ? said : PLACES.slice(0, 3);
    if (tap) {
      s.at = time;
      s.next = 0;
      whoosh(500, 1300, 0.5, 0.12);
      act();
    }
    const t = time - s.at;
    if (s.next < places.length && t > s.next * 0.11) {
      const p = s.planks[s.next++];
      p.laps += reduced ? 0 : p.way;
      p.settled = false;
      hit("wood", { size: 1.15 - s.next * 0.08, gain: 0.45 });
      if (!reduced) for (let i = 0; i < 12; i++) s.dots.emit(new THREE.Vector3((Math.random() - 0.5) * 2.2, p.g.position.y + 0.35, 0.3), new THREE.Vector3((Math.random() - 0.5) * 2, 0.6 + Math.random(), Math.random() * 1.6), 0.5 + Math.random() * 0.3);
    }
    const gap = places.length > 3 ? 0.84 : 0.98;
    s.planks.forEach((p, i) => {
      p.g.visible = i < places.length;
      if (!p.g.visible) return;
      const label = places[i];
      for (const f of [p.face, p.back]) f.show(label, words(label, { color: "#fff4dc", weight: 800, pad: 0.16 }));
      // each swings once round the pole, runs past its mark and comes back to point again
      const goal = p.laps * Math.PI * 2;
      const a = p.yaw.to(goal, dt);
      const notch = Math.floor(a / (Math.PI / 2));
      if (notch !== p.notch && !p.settled) hit("tick", { size: 1.5 - i * 0.15, gain: 0.3 });
      p.notch = notch;
      if (!p.settled && Math.abs(goal - a) < 0.05 && Math.abs(p.yaw.v) < 0.7) {
        p.settled = true;
        p.dip.v += reduced ? 0 : 1.2;
        hit("wood", { size: 0.95 + i * 0.08, gain: 0.35 });
        if (i === places.length - 1) play("chime", { gain: 0.45, rate: 1.1 });
      }
      p.g.position.y = TALL - 0.62 - i * gap;
      p.g.rotation.set(0, a + p.way * -0.1 + Math.sin(time * 0.7 + i * 1.4) * 0.035 * idle, p.dip.to(0, dt) * 0.05);
    });
    s.all.rotation.y = Math.sin(time * 0.45) * 0.07 * idle + pointer.x * 0.16;
    return s.dots.step(dt, 4) || t < 1 || s.planks.some((p) => !p.yaw.resting || !p.dip.resting);
  },
});

export function NorthPoleSign(props: ToyProps) {
  return <Toy def={northPoleSign} label="North Pole sign. Tap to spin its arrows." {...props} />;
}
