"use client";

import * as THREE from "three";
import { ball, puck, rod, turned } from "./engine/geo";
import { clamp, ease, Spring, type Vec3 } from "./engine/motion";
import { createPuffs } from "./engine/particles";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const TOP = 1.98; // height of the cocoa
const MELT = 1.5; // seconds until the marshmallows are gone
const SLOT = 0.2; // between one plop and the next
const SPOTS: Vec3[] = [[-0.36, 0.3, 0.3], [0.1, 0.46, -0.4], [0.46, 0.05, 0.2], [-0.14, -0.12, 0.6], [-0.56, -0.2, -0.2], [0.2, -0.5, 0.1]]; // x, z, tilt

export const hotCocoa = defineToy({
  view: { at: [0.16, 1.34, 0], from: [0.9, 2.7, 5], w: 4, h: 3.75 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const foam = kit.ink("#fffaf0", 0);
    const cup = kit.joint(kit.root);
    kit.add(cup, turned([[0, 0.1], [1.25, 0.1], [1.62, 0.26], [1.62, 0.33], [1.2, 0.2], [0, 0.2]], 0.04, 72), cream);
    kit.add(cup, puck(0.9, 0.12, 0.03), cream, { at: [0, 0.06, 0] });
    // a round-bellied mug with a thick lip
    const belly: [number, number][] = [[0, 0.2], [0.72, 0.2], [1.06, 0.55], [1.12, 1.2], [1.02, 1.75], [1.08, 2.12], [0.95, 2.14], [0.9, 1.8], [0, 1.8]];
    kit.add(cup, turned(belly, 0.12, 80), main);
    kit.add(cup, rod([[1.0, 1.66, 0], [1.42, 1.72, 0], [1.68, 1.35, 0], [1.5, 0.92, 0], [1.02, 0.78, 0]], 0.145), main);
    // a snowflake in relief on the front
    const flake = (a: number, y: number): Vec3 => [Math.sin(a) * 1.115, y, Math.cos(a) * 1.115];
    for (let i = 0; i < 6; i++) {
      const w = (i * Math.PI) / 3 + Math.PI / 6;
      const at = (r: number, off = 0) => flake((Math.cos(w + off) * r) / 1.12, 1.08 + Math.sin(w + off) * r);
      kit.add(cup, rod([at(0), at(0.2), at(0.44)], 0.032), cream, { line: false });
      for (const s of [1, -1]) kit.add(cup, rod([at(0.24), at(0.33, s * 0.25), at(0.39, s * 0.4)], 0.028), cream, { line: false });
    }
    kit.add(cup, puck(0.955, 0.06, 0.01), kit.ink("#7a4526", 0), { at: [0, TOP - 0.03, 0], line: false });
    // the foam they leave behind
    const pool = SPOTS.map(([x, z], i) => {
      const g = kit.joint(cup, [x * 0.92, TOP + 0.004 + i * 0.002, z * 0.92]);
      kit.add(g, puck(0.36, 0.03, 0.014, 40), foam, { line: false });
      return g;
    });
    const mallows = SPOTS.map(([x, z, tilt], i) => {
      const g = kit.joint(cup, [x, TOP, z], [tilt * 0.6, i * 1.1, tilt]);
      kit.add(g, turned([[0, -0.17], [0.215, -0.17], [0.23, 0], [0.215, 0.17], [0, 0.17]], 0.075, 36), foam);
      return g;
    });
    // a candy cane to stir with
    const stir = kit.joint(cup, [-0.42, 1.95, -0.42], [-0.2, 0.5, 0.42]);
    const hook = Array.from({ length: 21 }, (_, i): Vec3 => (i < 9 ? [0, -0.5 + i * 0.15, 0] : [-0.24 + 0.24 * Math.cos(((i - 8) / 12) * 3.4), 0.7 + 0.24 * Math.sin(((i - 8) / 12) * 3.4), 0]));
    kit.add(stir, rod(hook, 0.1), foam);
    kit.add(stir, ball(0.1, 20), foam, { at: hook[20] });
    for (let i = 3; i < 20; i += 2) kit.add(stir, rod([hook[i], [0, 1, 2].map((k) => hook[i][k] + (hook[i + 1][k] - hook[i][k]) * 0.8) as unknown as Vec3], 0.108, false), main, { line: false });
    kit.ground(0);
    return { cup, pool, mallows, stir, at: -10, landed: 9, puff: 0, steam: createPuffs(kit, "cream", 18), slosh: new Spring(0, 90, 5), p: new THREE.Vector3(), v: new THREE.Vector3() };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const move = reduced ? 0 : 1;
    if (tap && s.landed >= SPOTS.length) {
      s.at = time;
      s.landed = 0;
      s.slosh.v += 1.6 * move;
      hit("glass", { size: 2.1, gain: 0.3 });
      whoosh(900, 300, 1.2, 0.07);
      act();
    }
    const t = time - s.at;
    s.mallows.forEach((g, i) => {
      const soft = ease(i * 0.07, MELT - 0.45 + i * 0.07, t);
      const from = MELT + 0.35 + i * SLOT;
      const fall = clamp((t - from) / 0.24);
      const land = t - from - 0.24;
      const fresh = t > from;
      if (s.landed === i && land > 0) {
        s.landed++;
        hit("pop", { size: 1.25 - i * 0.07, gain: 0.45 });
        s.slosh.v += (i % 2 ? -0.7 : 0.7) * move;
      }
      const bob = Math.sin(time * 1.5 + i * 1.7) * 0.018 * idle;
      const dip = fresh && land > 0 && land < 1.2 ? -0.13 * Math.sin(land * 12) * Math.exp(-land * 5) * move : 0;
      if (t < 9 && !fresh) {
        // goes soft: it spreads out and sinks into the cocoa
        g.position.y = TOP + 0.07 - soft * 0.12;
        g.scale.set(1 + soft * 0.5, Math.max(0.05, 1 - soft * 0.92), 1 + soft * 0.5);
        g.visible = soft < 0.98;
      } else {
        g.position.y = TOP + 0.07 + bob + dip + (1 - fall * fall) * (reduced ? 0 : 1.1);
        g.scale.setScalar(ease(0, 0.3, fall));
        g.visible = true;
      }
      const spread = ease(0.2 + i * 0.07, MELT, t) * (1 - ease(MELT + 0.5, MELT + 1.9, t));
      s.pool[i].visible = spread > 0.02;
      s.pool[i].scale.set(0.2 + spread * 0.8, 1, 0.2 + spread * 0.8);
    });
    for (s.puff += dt * (t < MELT ? 5 : 0.9 * idle); s.puff > 1; s.puff--) s.steam.emit(s.p.set((Math.random() - 0.5) * 0.7, TOP + 0.35, (Math.random() - 0.5) * 0.5), s.v.set(0.1, 0.75, 0), 0.07 + Math.random() * 0.05, 0.9);
    const loose = s.steam.step(dt);
    const k = s.slosh.to(0, dt);
    s.cup.rotation.z = k * 0.035;
    s.cup.rotation.y = Math.sin(time * 0.45) * 0.1 * idle + pointer.x * 0.2;
    s.stir.rotation.y = 0.5 + ease(0, MELT, t) * Math.PI * 2 * move * (t < 4 ? 1 : 0);
    return t < 4 || (loose && !reduced);
  },
});

export function HotCocoa(props: ToyProps) {
  return <Toy def={hotCocoa} label="Hot cocoa. Tap to melt the marshmallows." {...props} />;
}
