"use client";

import * as THREE from "three";
import { box, coil, pill, puck, rod, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { Spring } from "./engine/motion";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const HEART = 2.32; // centre of the glass
const RAYS = 9;

/** The glass: a round head running down into its neck. */
const glass = (k: number) => {
  const pts: [number, number][] = [[0.36, 1.12], [0.37, 1.24], [0.44, 1.42], [0.6, 1.64], [0.78, 1.88]];
  for (let i = 0; i <= 14; i++) {
    const a = -0.42 + (i / 14) * (Math.PI / 2 + 0.42);
    pts.push([Math.cos(a) * 0.95, HEART + 0.02 + Math.sin(a) * 0.95]);
  }
  return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0, r * k), HEART + (y - HEART) * k)), 56);
};

export const lightBulb = defineToy({
  view: { at: [0, 1.84, 0], from: [1, 0.8, 5], w: 4, h: 4.55 },
  drag: "turn",
  main: "yellow",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const all = kit.joint(kit.root);
    // the holder: a turned foot with a switch, and a collar for the screw
    kit.add(all, turned([[0, 0.02], [0.94, 0.02], [0.98, 0.2], [0.9, 0.34], [0.58, 0.44], [0.52, 0.74], [0.56, 0.86], [0.44, 0.9], [0, 0.9]], 0.07), main);
    kit.add(all, puck(0.86, 0.08, 0.02), black, { at: [0, 0.03, 0] });
    const bulb = kit.joint(all);
    for (let i = 0; i < 3; i++) kit.add(bulb, puck(0.4, 0.115, 0.05), steel, { at: [0, 0.92 + i * 0.1, 0] });
    kit.add(bulb, puck(0.37, 0.05, 0.02), black, { at: [0, 1.17, 0] });
    // the wire: two posts and a coil between them
    const post = (s: number): Vec3[] => [[s * 0.1, 1.15, 0], [s * 0.12, 1.6, 0], [s * 0.3, 2.1, 0], [s * 0.34, 2.32, 0]];
    for (const s of [1, -1]) kit.add(bulb, rod(post(s), 0.03), black, { line: false });
    kit.add(bulb, coil(0.085, 0.68, 6, 0.028), black, { at: [0.34, 2.32, 0], rot: [0, 0, Math.PI / 2], line: false });
    // lit: the inside of the glass turns to light, and the wire goes white
    const lit = kit.joint(bulb);
    kit.add(lit, glass(0.985), new THREE.MeshBasicMaterial({ color: "#ffd23a", side: THREE.BackSide }), { line: false });
    kit.add(lit, coil(0.085, 0.68, 6, 0.045), kit.glow("#fffdf0"), { at: [0.34, 2.32, 0], rot: [0, 0, Math.PI / 2] });
    kit.add(bulb, glass(1), kit.glass(), { line: false });
    const rays = Array.from({ length: RAYS }, (_, i) => {
      const g = kit.joint(bulb, [0, HEART, 0], [0, 0, (i / (RAYS - 1) - 0.5) * 3.9]);
      const ray = kit.joint(g);
      kit.add(ray, pill(0.062, i % 2 ? 0.26 : 0.38), kit.ink("yellow", 0));
      return ray;
    });
    const key = kit.joint(all, [0, 0.3, 0.86], [0.5, 0, 0]);
    kit.add(key, box(0.3, 0.13, 0.2, 0.05), black);
    kit.ground(0);
    return { all, bulb, lit, rays, key, on: true, at: -10, bloom: new Spring(1, 210, 11), press: new Spring(1, 300, 20), jolt: new Spring(0, 200, 10) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const set = typeof props.value === "boolean" ? props.value : null;
    const was = s.on;
    if (tap) {
      if (set === null) s.on = !s.on;
      act(set === null ? s.on : !set);
    }
    if (set !== null) s.on = set;
    if (s.on !== was) {
      s.at = time;
      hit("snap", { size: s.on ? 1 : 1.2 });
      if (s.on) hit("glass", { size: 1.3, gain: 0.12, delay: 0.16 });
      s.jolt.v += reduced ? 0 : s.on ? 2 : -1.2;
    }
    const t = time - s.at;
    // it catches on the second try
    s.lit.visible = s.on && (reduced || t > 0.16 || (t > 0.04 && t < 0.09));
    const bloom = Math.max(0, s.bloom.to(s.on && (t > 0.16 || reduced) ? 1 : 0, dt));
    s.rays.forEach((ray, i) => {
      ray.visible = bloom > 0.2;
      ray.position.y = 0.98 + bloom * 0.34 + Math.sin(time * 2.2 + i * 1.7) * 0.025 * idle;
      ray.scale.setScalar(Math.max(0.01, bloom));
    });
    s.key.rotation.z = s.press.to(s.on ? 1 : -1, dt) * 0.2;
    const j = s.jolt.to(0, dt);
    s.bulb.position.y = j * 0.05;
    s.bulb.rotation.z = j * 0.05;
    s.all.rotation.y = Math.sin(time * 0.5) * 0.08 * idle + pointer.x * 0.2;
    return t < 0.4 || !s.bloom.resting || !s.press.resting || !s.jolt.resting;
  },
});

export function LightBulb(props: ToyProps) {
  return <Toy def={lightBulb} label="Light bulb. Tap to switch on or off." {...props} />;
}
