"use client";

import * as THREE from "three";
import { donut, puck, rod, turned } from "./engine/geo";
import { clamp, ease, Spring } from "./engine/motion";
import { createDots } from "./engine/particles";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const RIM = 0.5;
const TALL = 0.86; // one glass, foot to rim
const TRAY = 0.42;
const DEEP = 0.3; // how deep the wine is
// three rounds of glasses: six, three and one, each standing on the rims below
const GLASSES = [3, 2, 1].flatMap((n, layer) =>
  Array.from({ length: n }, (_, row) => Array.from({ length: n - row }, (_, i) => ({ layer, x: (i - (n - row - 1) / 2) * RIM * 2.04, y: TRAY + layer * TALL, z: ((n - 1) / 3 - row) * RIM * 1.767 }))).flat(),
);
const TOP = TRAY + TALL * 3;
const POUR = 3.1;
const starts = [2.0, 1.15, 0.45]; // when each round begins to fill, bottom to top

export const champagneTower = defineToy({
  view: { at: [0.42, 1.75, 0], from: [0.5, 1.3, 5], w: 5.35, h: 5.35 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const gold = kit.ink("yellow");
    const all = kit.joint(kit.root);
    kit.add(all, turned([[0, 0], [0.95, 0], [0.9, 0.1], [0.5, 0.2], [0, 0.2]], 0.04, 56), black);
    kit.add(all, turned([[0, 0.18], [1.4, 0.18], [1.8, 0.32], [1.8, TRAY], [1.72, TRAY], [1.66, TRAY - 0.05], [0, TRAY - 0.05]], 0.03, 72), main);
    const glasses = kit.joint(all);
    const clear = kit.glass();
    for (const { x, y, z } of GLASSES) {
      kit.add(glasses, turned([[0.05, 0.44], [0.3, 0.52], [0.44, 0.66], [RIM - 0.01, TALL - 0.02]], 0.05, 36), clear, { at: [x, y, z], line: false });
      kit.add(glasses, turned([[0, 0], [0.27, 0], [0.25, 0.03], [0.05, 0.07], [0.035, 0.2], [0.04, 0.4], [0.09, 0.47], [0, 0.47]], 0.02, 28), steel, { at: [x, y, z] });
      kit.add(glasses, donut(RIM - 0.01, 0.014), steel, { at: [x, y + TALL - 0.02, z], rot: [Math.PI / 2, 0, 0] });
    }
    const wine = kit.many(all, turned([[0, 0], [0.12, 0.01], [0.3, 0.07], [0.41, 0.2], [0.44, DEEP], [0, DEEP]], 0.02, 36), kit.ink("#ffcb45"), GLASSES.length, false);
    // the bottle hangs by its mouth, so it tips about the lip
    const bottle = kit.joint(all, [0.36, TOP + 0.52, 0]);
    kit.add(bottle, turned([[0, -2.05], [0.34, -2.05], [0.4, -1.98], [0.4, -1.12], [0.3, -0.84], [0.15, -0.58], [0.13, -0.1], [0, -0.1]], 0.06, 48), main);
    kit.add(bottle, turned([[0.1, -0.66], [0.185, -0.66], [0.15, -0.1], [0.17, -0.09], [0.17, 0], [0.1, 0]], 0.02, 32), gold);
    kit.add(bottle, turned([[0.38, -1.86], [0.415, -1.86], [0.415, -1.28], [0.38, -1.28]], 0.01, 48), kit.ink("cream"), { line: false });
    kit.add(bottle, turned([[0.39, -1.64], [0.425, -1.64], [0.425, -1.5], [0.39, -1.5]], 0.01, 48), gold, { line: false });
    kit.add(bottle, puck(0.09, 0.02, 0.005), black, { line: false });
    const stream = kit.joint(all, [0.33, TOP + 0.5, 0]);
    kit.add(stream, rod([[0, 0, 0], [-0.14, -0.1, 0], [-0.24, -0.4, 0], [-0.26, -0.72, 0]], 0.05), kit.ink("#ffcb45"));
    kit.ground(0);
    return { all, glasses, wine, bottle, stream, dots: createDots(kit, "#f5b21c", 160, 0.32), at: -10, chimed: 9, shed: 0, tip: new Spring(1.35, 60, 9), clink: new Spring(0, 260, 9), m: new THREE.Matrix4() };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap && time - s.at > POUR + 0.6) {
      s.at = time;
      s.chimed = 0;
      whoosh(500, 1500, 0.4, 0.08);
      hit("pop", { size: 1.1, gain: 0.7, delay: reduced ? 0 : 0.25 });
      act();
    }
    const t = time - s.at;
    const pouring = t > 0.35 && t < POUR - 0.3;
    s.tip.to(pouring || t < 0.35 ? 1.86 : 1.35, dt);
    s.bottle.rotation.z = s.tip.x + Math.sin(time * 1.2) * 0.03 * idle;
    s.bottle.position.y = TOP + 0.52 + Math.sin(time * 1.2) * 0.03 * idle;
    s.stream.visible = pouring && t > 0.45;
    s.stream.scale.set(1 + Math.sin(time * 30) * 0.08, ease(0.4, 0.55, t), 1);
    // each round rings as it brims, then spills into the one under it
    const round = 3 - s.chimed;
    if (s.chimed < 3 && t > starts[round - 1] + 0.75) {
      s.chimed++;
      hit("glass", { size: 1 + s.chimed * 0.12, gain: 0.35 });
      s.clink.v += reduced ? 0 : 0.5;
    }
    GLASSES.forEach(({ layer, x, y, z }, i) => {
      const full = t > POUR ? 1 : Math.max(1 - ease(0, 0.3, t), ease(0, 0.8, t - starts[layer]));
      const k = Math.max(0.001, full);
      s.wine.setMatrixAt(i, (k < 0.03 ? s.m.makeScale(0, 0, 0) : s.m.makeScale(0.35 + 0.65 * k, k, 0.35 + 0.65 * k)).setPosition(x, y + 0.475, z));
    });
    s.wine.instanceMatrix.needsUpdate = true;
    if (!reduced && pouring && t > 0.6) {
      for (s.shed += dt * 60; s.shed > 1; s.shed--) {
        const layer = t > 2.1 && Math.random() < 0.55 ? 1 : 2;
        if (t < starts[layer] + 0.6) continue;
        const g = GLASSES.filter((o) => o.layer === layer)[Math.floor(Math.random() * (3 - layer))];
        const a = Math.random() * Math.PI * 2;
        s.dots.emit(new THREE.Vector3(g.x + Math.cos(a) * RIM, g.y + TALL, g.z + Math.sin(a) * RIM), new THREE.Vector3(Math.cos(a) * 0.35, 0.1, Math.sin(a) * 0.35), 0.42);
      }
    }
    const c = s.clink.to(0, dt);
    s.glasses.position.x = clamp(c, -1, 1) * 0.012;
    s.all.rotation.y = Math.sin(time * 0.45) * 0.08 * idle + pointer.x * 0.16;
    return s.dots.step(dt, 5) || t < POUR + 1;
  },
});

export function ChampagneTower(props: ToyProps) {
  return <Toy def={champagneTower} label="Champagne tower. Tap to pour from the top." {...props} />;
}
