"use client";

import * as THREE from "three";
import { ball, turned } from "./engine/geo";
import { clamp, follow, lerp, Spring } from "./engine/motion";
import { createPrint, words } from "./engine/print";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const TALL = 2.7;
const wall = (y: number) => lerp(0.78, 1.12, y / TALL); // the paper cup widens as it rises
const SEAT = TALL + 0.02; // where the lid sits
const HELD = 1.5; // seconds the lid stays off
const WISPS = [[-0.36, 0.05, 0], [0.04, -0.16, 2.1], [0.4, 0.08, 4]] as const;
const BEADS = 36;
const m = new THREE.Matrix4();
const WIDE = 1.62; // the printed name

/** Bends a print round a cup that widens as it rises. */
function wrap(mesh: THREE.Mesh, middle: number, lift: number) {
  const { position: p, uv } = mesh.geometry.attributes;
  for (let i = 0; i < p.count; i++) {
    const a = ((uv.getX(i) - 0.5) * WIDE) / wall(middle);
    const r = wall(middle + p.getY(i)) + lift;
    p.setXYZ(i, Math.sin(a) * r, p.getY(i), Math.cos(a) * r);
  }
}

export const coffeeCup = defineToy({
  view: { at: [0.1, 2.05, 0], from: [1.1, 1.75, 5], w: 3.9, h: 4.85 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const black = kit.ink("black");
    const kraft = kit.ink("#d2a06a");
    const cup = kit.joint(kit.root);
    kit.add(cup, turned([[0.7, 0], [0.78, 0], [wall(TALL), TALL], [wall(TALL) + 0.07, TALL + 0.02], [wall(TALL) + 0.05, TALL + 0.1], [wall(TALL) - 0.05, TALL + 0.04], [wall(TALL) - 0.09, 1.9], [0, 1.9]], 0.03, 64), main);
    // a card sleeve, a shade wider than the cup, with the name on it
    const sleeve = (y: number, d: number) => [wall(y) + d, y] as const;
    kit.add(cup, turned([sleeve(0.74, 0), sleeve(0.74, 0.07), sleeve(1.94, 0.07), sleeve(1.94, 0)], 0.02, 64), kraft);
    const label = createPrint(cup, { w: WIDE, h: 0.62, at: [0, 1.36, 0], px: 640, curve: 1 });
    wrap(label.mesh, 1.36, 0.085);
    const coffee = kit.joint(cup, [0, 2.34, 0]);
    kit.add(coffee, turned([[0, 0], [wall(2.34) - 0.05, 0], [wall(2.34) - 0.05, 0.03], [0, 0.03]], 0.01, 64), kit.ink("brown"), { line: false });
    kit.add(coffee, turned([[0.84, 0.036], [0.98, 0.036]].map(([r, y]) => [r, y] as const).reverse(), 0, 64), kit.ink("#d39a5f"), { line: false });

    // a moulded lid: skirt, raised deck, a sip hole at the front
    const lid = kit.joint(cup, [0, SEAT, 0]);
    kit.add(lid, turned([[1.05, -0.12], [1.24, -0.12], [1.26, 0.04], [1.17, 0.12], [1.1, 0.34], [1.02, 0.36], [0.96, 0.26], [0, 0.24]], 0.035, 64), cream);
    kit.add(lid, turned([[0, 0.02], [1.02, 0.02], [1.05, -0.1]], 0, 48), black, { line: false });
    kit.add(lid, ball(0.12, 24), black, { at: [0, 0.255, 0.74], scale: [1.5, 0.12, 0.6], line: false });
    const steam = WISPS.map(() => kit.many(cup, ball(1, 14), cream, BEADS));
    kit.ground(0);
    return { cup, lid, label, steam, at: -10, off: false, warm: 0, up: new Spring(0, 95, 10), tip: new Spring(0, 70, 8), squash: new Spring(0, 260, 12) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const text = props.text?.trim() || "Coffee";
    s.label.show(text, words(text, { pad: 0.02, lines: 2, weight: 900 }));
    if (tap) {
      if (!s.off) {
        hit("pop", { size: 1.15, gain: 0.8 });
        hit("plastic", { size: 1.2, gain: 0.3, delay: 0.02 });
        whoosh(2600, 900, 0.9, 0.09);
        s.squash.v -= reduced ? 0 : 2.4;
        act();
      }
      s.off = true;
      s.at = time;
    }
    if (s.off && time - s.at > HELD) s.off = false;
    let up = s.up.to(s.off ? 1 : 0, dt);
    if (up < 0) {
      // pressed home
      if (s.up.v < -0.4) {
        hit("snap", { size: 1.2, gain: 0.6 });
        s.squash.v -= reduced ? 0 : 1.5;
      }
      up = s.up.x = s.up.v = 0;
    }
    const tip = s.tip.to(s.off ? 1 : 0, dt);
    s.lid.position.set(up * 0.55, SEAT + up * 0.5, up * -0.1);
    s.lid.rotation.z = -clamp(tip, 0, 1.4) * clamp(up * 3) * 0.5;
    s.lid.rotation.x = -clamp(up) * 0.16;
    const q = s.squash.to(0, dt);
    s.cup.scale.set(1 - q * 0.02, 1 + q * 0.035, 1 - q * 0.02);
    s.cup.rotation.y = Math.sin(time * 0.5) * 0.08 * idle + pointer.x * 0.2;
    // steam curls up past the lid while it is off
    s.warm = follow(s.warm, s.off && up > 0.35 ? 1 : 0, s.off ? 5 : 9, dt);
    s.steam.forEach((mesh, i) => {
      const [x, z, off] = WISPS[i];
      const high = 1.25 * s.warm + Math.sin(time * 0.9 + off) * 0.1;
      for (let k = 0; k < BEADS; k++) {
        const u = k / (BEADS - 1);
        const wave = Math.sin(u * 6.4 - time * 2.4 * idle + off) * 0.15 * (0.3 + u);
        const r = Math.max(0.0005, Math.sin(Math.PI * clamp(u * 0.94 + 0.03)) ** 0.7 * 0.09 * s.warm);
        m.makeScale(r, r, r).setPosition(x - 0.25 * s.warm + wave, s.warm > 0.06 ? TALL - 0.2 + u * high : -999, z + 0.25 + wave * 0.4);
        mesh.setMatrixAt(k, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    });
    return s.off || up > 0.001 || s.warm > 0.02 || !s.squash.resting;
  },
});

export function CoffeeCup(props: ToyProps) {
  return <Toy def={coffeeCup} label="Coffee cup. Tap to pop the lid." {...props} />;
}
