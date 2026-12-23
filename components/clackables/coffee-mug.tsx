"use client";

import * as THREE from "three";
import { ball, puck, rod, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { clamp, follow, Spring, track } from "./engine/motion";
import { blip, hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const SIP = 1.45; // from lifting off to set down
const SIPS = 3; // to an empty mug
const WISPS = [[-0.34, 0.1, 0], [0.06, -0.14, 2.1], [0.38, 0.12, 4]] as const;
const BEADS = 34;
const m = new THREE.Matrix4();

export const coffeeMug = defineToy({
  view: { at: [0.18, 1.42, 0], from: [1.1, 2.1, 5], w: 3.9, h: 3.75 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const all = kit.joint(kit.root);
    kit.add(all, turned([[0, 0], [0.75, 0], [1.42, 0.17], [1.42, 0.23], [0.86, 0.15], [0, 0.13]], 0.05, 64), cream);
    const mug = kit.joint(all, [0, 0.16, 0]);
    // a thick wall, a rolled lip, an ear
    kit.add(mug, turned([[0, 0.2], [0.76, 0.2], [0.86, 0.42], [0.86, 1.72], [0.93, 1.78], [1, 1.72], [1, 0.3], [0.82, 0.06], [0.7, 0], [0, 0]].map(([r, y]) => [r, y] as const).reverse(), 0.09, 64), main);
    kit.add(mug, turned([[0.84, 0.3], [0.862, 0.5], [0.852, 1.68]].map(([r, y]) => [r, y] as const).reverse(), 0, 64), cream, { line: false });
    const ear: Vec3[] = [[0.93, 1.42, 0], [1.3, 1.5, 0], [1.6, 1.24, 0], [1.56, 0.8, 0], [1.28, 0.5, 0], [0.92, 0.44, 0]];
    kit.add(mug, rod(ear, 0.125), main, { scale: [1, 1, 1.25] });
    const coffee = kit.joint(mug, [0, 1.5, 0]);
    kit.add(coffee, puck(0.845, 0.04, 0.01, 64), kit.ink("brown"), { line: false });
    kit.add(coffee, turned([[0.75, 0.024], [0.84, 0.024]].map(([r, y]) => [r, y] as const).reverse(), 0, 64), kit.ink("#c98a52"), { line: false });
    const steam = WISPS.map(() => kit.many(all, ball(1, 14), cream, BEADS));
    kit.ground(0);
    return { all, mug, coffee, steam, left: SIPS, level: 1, warm: 1, at: -10, sipping: false, gulped: false, bump: new Spring(0, 260, 13) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap && !s.sipping) {
      s.sipping = true;
      s.gulped = false;
      s.at = time;
      if (s.left) hit("wood", { size: 0.7, gain: 0.35 });
    }
    const t = s.sipping ? time - s.at : SIP;
    if (s.sipping && !s.gulped && t > 0.5) {
      s.gulped = true;
      if (s.left) {
        // a sip, or a refill once it is empty
        s.left--;
        whoosh(500, 1700, 0.38, 0.2);
        hit("pop", { size: 1.5, gain: 0.35, delay: 0.42 });
      } else {
        s.left = SIPS;
        for (let i = 0; i < 6; i++) blip(230 + i * 45, { to: 330 + i * 60, dur: 0.09, gain: 0.09, delay: i * 0.075 });
      }
      act(s.left / SIPS);
    }
    if (s.sipping && t >= SIP) {
      s.sipping = false;
      hit("wood", { size: 0.85, gain: 0.8 });
      hit("glass", { size: 1.5, gain: 0.25 });
      s.bump.v -= reduced ? 0 : 2.4;
    }
    const pouring = s.sipping && (s.gulped ? s.left === SIPS : s.left === 0);
    const tip = s.sipping && !pouring ? track(t, [[0, 0], [0.45, 1], [0.95, 1], [1.4, 0]]) : 0;
    const lift = s.sipping ? track(t, pouring ? [[0, 0], [0.4, 0.25], [1, 0.25], [SIP, 0]] : [[0, 0], [0.4, 1], [1, 1], [SIP, 0]]) : 0;
    const go = reduced ? 0 : 1;
    s.level = follow(s.level, s.left / SIPS, 5, dt);
    s.mug.position.y = 0.16 + lift * 0.42 * go + Math.max(0, s.bump.to(0, dt)) * 0.05;
    s.mug.rotation.set(tip * 0.5 * go, 0, 0);
    s.coffee.position.y = 0.48 + s.level * 1.02;
    s.coffee.rotation.x = -tip * 0.1 * go;
    s.coffee.visible = s.level > 0.04;
    // each wisp is a string of beads close enough to read as one ribbon, thinning at both ends
    s.warm = follow(s.warm, s.sipping || s.left === 0 ? 0 : 1, s.sipping ? 30 : 5, dt);
    const shown = s.warm > 0.25; // moved away, not hidden: the outline is a second mesh on the same matrices
    s.steam.forEach((mesh, i) => {
      const [x, z, off] = WISPS[i];
      const high = 0.3 + 0.65 * s.warm + Math.sin(time * 0.7 + off) * 0.14 * idle;
      for (let k = 0; k < BEADS; k++) {
        const u = k / (BEADS - 1);
        const wave = Math.sin(u * 6.2 - time * 1.7 * (idle || 0) + off) * 0.13 * (0.35 + u);
        const r = Math.max(0.0005, Math.sin(Math.PI * clamp(u * 0.94 + 0.03)) ** 0.7 * 0.082 * s.warm);
        m.makeScale(r, r, r).setPosition(x + wave, shown ? 1.86 + u * high : -999, z + wave * 0.4);
        mesh.setMatrixAt(k, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    });
    s.all.rotation.y = -0.15 + Math.sin(time * 0.5) * 0.08 * idle + pointer.x * 0.18;
    return s.sipping || !s.bump.resting || Math.abs(s.level - s.left / SIPS) > 0.01;
  },
});

export function CoffeeMug(props: ToyProps) {
  return <Toy def={coffeeMug} label="Coffee mug. Tap to sip." {...props} />;
}
