"use client";

import * as THREE from "three";
import { ball, box, plate, puck, rod, slab, turned } from "./engine/geo";
import { ease, Spring, type Vec3 } from "./engine/motion";
import { createPuffs } from "./engine/particles";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const W = 2; // width of the gable end
const D = 1.9;
const EAVE = 1.3;
const PEAK = 2.55;
const SLOPE = Math.atan2(PEAK - EAVE, W / 2);
const LONG = Math.hypot(PEAK - EAVE, W / 2) + 0.42; // eave to ridge, with an overhang
const F = D / 2; // the front wall

export const gingerbreadHouse = defineToy({
  view: { at: [0.08, 1.4, 0], from: [2.6, 1.5, 5.6], w: 4.7, h: 4.5 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const bread = kit.ink("#b56f3a", 0);
    const icing = kit.ink("#fffdf8");
    const gold = kit.ink("yellow");
    const house = kit.joint(kit.root);
    kit.add(house, plate(3.35, 3.1, 0.16, 0.5), icing, { at: [0, 0.08, 0.1] });
    kit.add(house, slab(new THREE.Shape().moveTo(-W / 2, 0.1).lineTo(W / 2, 0.1).lineTo(W / 2, EAVE).lineTo(0, PEAK).lineTo(-W / 2, EAVE).lineTo(-W / 2, 0.1), D, 0.05), bread);
    // icing piped up the corners and along the foot of the walls
    for (const x of [1, -1]) for (const z of [1, -1]) for (let i = 0; i < 6; i++) kit.add(house, ball(0.085, 16), icing, { at: [x * W * 0.5, 0.26 + i * 0.17, z * F] });

    // roof: two thick slabs in the toy's colour with icing running off the edges
    const roof = kit.joint(house, [0, PEAK + 0.06, 0]);
    for (const s of [1, -1]) {
      const side = kit.joint(roof, [0, 0, 0], [0, s > 0 ? 0 : Math.PI, 0]);
      const lean = kit.joint(side, [0, 0, 0], [0, 0, -SLOPE]);
      kit.add(lean, box(LONG, 0.17, D + 0.5, 0.06), main, { at: [LONG / 2 - 0.04, 0.03, 0] });
      const drip = new THREE.Shape().moveTo(0, D / 2 + 0.25).lineTo(0.34, D / 2 + 0.25);
      for (let i = 0; i < 5; i++) {
        const z = D / 2 + 0.25 - ((D + 0.5) * i) / 5;
        const step = (D + 0.5) / 5;
        const far = 0.36 + [0.16, 0.05, 0.22, 0.08, 0.17][i];
        drip.bezierCurveTo(far + 0.2, z, far + 0.2, z - step, 0.34, z - step);
      }
      drip.lineTo(0, -D / 2 - 0.25);
      kit.add(lean, slab(drip, 0.07, 0.025).rotateX(Math.PI / 2), icing, { at: [0, 0.14, 0] });
      kit.add(lean, rod(Array.from({ length: 21 }, (_, i): Vec3 => [LONG - 0.05 + Math.abs(Math.sin((i / 20) * Math.PI * 5)) * 0.05, 0.06, (i / 20 - 0.5) * (D + 0.42)]), 0.085), icing);
      for (const z of [1, -1]) kit.add(lean, ball(0.085, 16), icing, { at: [LONG - 0.05, 0.06, z * (D / 2 + 0.21)] });
      [[0.78, -0.72], [0.78, 0], [0.78, 0.72], [1.2, -0.36], [1.2, 0.36]].forEach(([x, z], i) => kit.add(lean, ball(0.13, 22), [gold, kit.ink("mint"), icing][i % 3], { at: [x, 0.13, z], scale: [1, 0.8, 1] }));
    }
    kit.add(roof, rod([[0, 0.12, -D / 2 - 0.22], [0, 0.12, D / 2 + 0.22]], 0.12, false), icing);
    for (const z of [1, -1]) kit.add(roof, ball(0.12, 20), icing, { at: [0, 0.12, z * (D / 2 + 0.22)] });
    kit.add(house, box(0.42, 0.95, 0.42, 0.05), bread, { at: [-0.55, PEAK - 0.02, -0.4] });
    kit.add(house, box(0.54, 0.16, 0.54, 0.07), icing, { at: [-0.55, PEAK + 0.48, -0.4] });

    // front: door, a round window over it, and a window on the side wall
    const face = kit.joint(house, [0, 0, F]);
    const arch = (w: number, h: number) => new THREE.Shape().moveTo(-w, 0).lineTo(w, 0).lineTo(w, h - w).absarc(0, h - w, w, 0, Math.PI, false).lineTo(-w, 0);
    kit.add(face, slab(arch(0.36, 0.98), 0.09, 0.03), icing, { at: [0, 0.14, 0.03] });
    kit.add(face, slab(arch(0.28, 0.88), 0.09, 0.02), main, { at: [0, 0.14, 0.07] });
    kit.add(face, ball(0.05, 14), gold, { at: [0.16, 0.5, 0.13] });
    for (const s of [1, -1]) {
      const cane = Array.from({ length: 11 }, (_, i): Vec3 => i < 5 ? [0, i * 0.17, 0] : [s * -0.12 + s * 0.12 * Math.cos(((i - 4) / 6) * Math.PI), 0.68 + 0.12 * Math.sin(((i - 4) / 6) * Math.PI), 0]);
      kit.add(face, rod(cane, 0.065), icing, { at: [s * 0.62, 0.16, 0.2] });
      cane.slice(0, -1).forEach((a, i) => kit.add(face, rod([a, [(a[0] + cane[i + 1][0]) / 2, (a[1] + cane[i + 1][1]) / 2, 0]], 0.071, false), main, { at: [s * 0.62, 0.16, 0.2], line: false }));
    }
    const panes = [[face, 0, 1.62, 0], [kit.joint(house, [W / 2, 0, 0], [0, Math.PI / 2, 0]), 0.45, 0.72, 1], [kit.joint(house, [W / 2, 0, 0], [0, Math.PI / 2, 0]), -0.45, 0.72, 1], [kit.joint(house, [-W / 2, 0, 0], [0, -Math.PI / 2, 0]), 0, 0.72, 1]] as const;
    const windows = panes.map(([wall, x, y, square]) => {
      const g = kit.joint(wall, [x, y, 0.03]);
      const mat = new THREE.MeshBasicMaterial();
      const rot: Vec3 = [Math.PI / 2, 0, 0];
      kit.add(g, square ? box(0.6, 0.6, 0.08, 0.035) : puck(0.32, 0.08, 0.03), icing, square ? {} : { rot });
      kit.add(g, square ? box(0.44, 0.44, 0.06, 0.02) : puck(0.22, 0.06, 0.01), mat, { at: [0, 0, 0.025], rot: square ? undefined : rot, line: false });
      for (const r of [0, Math.PI / 2]) kit.add(g, box(square ? 0.46 : 0.44, 0.05, 0.03, 0.012), icing, { at: [0, 0, 0.06], rot: [0, 0, r], line: false });
      return { g, mat, pop: new Spring(1, 200, 9) };
    });
    kit.add(house, turned([[0, 0], [0.24, 0], [0.13, 0.32], [0, 0.36]], 0.06), kit.ink("mint"), { at: [-1.3, 0.14, 1.05] });
    kit.add(house, turned([[0, 0], [0.2, 0], [0.11, 0.27], [0, 0.3]], 0.06), gold, { at: [1.32, 0.14, 1.1] });
    kit.ground(0);
    return { house, roof, windows, at: -10, lit: 99, puff: 0, smoke: createPuffs(kit, "cream", 14), hop: new Spring(0, 190, 9), dark: new THREE.Color("#4a3226"), warm: new THREE.Color("#ffd75e") };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const move = reduced ? 0 : 1;
    if (tap) {
      s.at = time;
      s.lit = 0;
      hit("snap", { size: 1.3, gain: 0.5 });
      act();
    }
    // the windows go dark, then light one by one
    const t = reduced ? 9 : time - s.at;
    const from = (i: number) => 0.4 + i * 0.26;
    while (s.lit < s.windows.length && t > from(s.lit)) {
      hit("wood", { size: 0.8, gain: 0.3 });
      hit("bell", { size: [1.5, 1.2, 1, 0.75][s.lit], gain: 0.25 });
      s.windows[s.lit++].pop.v += 4 * move;
      if (s.lit === 4) s.hop.v += 2.4 * move;
    }
    s.windows.forEach(({ g, mat, pop }, i) => {
      const k = props.value === false ? 0 : t > 0.06 && t < from(i) ? 0 : ease(from(i), from(i) + 0.12, t < 0.06 ? 9 : t);
      mat.color.lerpColors(s.dark, s.warm, k * (0.95 + 0.05 * Math.sin(time * 5 + i * 2) * idle));
      g.scale.setScalar(pop.to(1, dt));
    });
    if (t > 1.3 && t < 2.6) for (s.puff += dt * 5; s.puff > 1; s.puff--) s.smoke.emit(new THREE.Vector3(-0.55, PEAK + 0.6, -0.4), new THREE.Vector3(0.1, 0.9, 0), 0.17, 1);
    const loose = s.smoke.step(dt);
    const h = s.hop.to(0, dt);
    s.roof.position.y = PEAK + 0.06 + Math.max(0, h) * 0.5;
    s.house.scale.set(1 - h * 0.02, 1 + h * 0.04, 1 - h * 0.02);
    s.house.rotation.y = Math.sin(time * 0.45) * 0.1 * idle + pointer.x * 0.2;
    return t < 2.7 || loose;
  },
});

export function GingerbreadHouse(props: ToyProps) {
  return <Toy def={gingerbreadHouse} label="Gingerbread house. Tap to light its windows." {...props} />;
}
