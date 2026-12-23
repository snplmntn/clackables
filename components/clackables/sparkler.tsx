"use client";

import * as THREE from "three";
import { ball, donut, pill, rod, turned } from "./engine/geo";
import { clamp, ease, follow, seeded, Spring } from "./engine/motion";
import { createDots } from "./engine/particles";
import { hit, play, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const LONG = 2.15; // the coated part
const BURN = 3.6;
const RAYS = 26;
const LEAN = -0.62;

export const sparkler = defineToy({
  view: { at: [0.22, 2.1, 0], from: [0.3, 0.7, 5], w: 5, h: 5 },
  drag: "turn",
  main: "yellow",
  build(kit) {
    const stick = kit.joint(kit.root, [-1.05, 0.62, 0], [0, 0, LEAN]);
    kit.add(stick, rod([[0, 0, 0], [0, 3.05, 0]], 0.045, false), kit.ink("steel"));
    kit.add(stick, donut(0.17, 0.045), kit.ink("steel"), { at: [0, -0.18, 0] });
    kit.add(stick, turned([[0, 0.98], [0.075, 0.98], [0.11, 1.04], [0.11, 1.12], [0, 1.12]], 0.02), kit.ink("cream"));
    // what has burned is left as a thin black crust; the fresh coat over it shortens
    kit.add(stick, pill(0.075, LONG), kit.ink("black"), { at: [0, 1.05 + LONG / 2, 0], line: false });
    const coat = kit.joint(stick, [0, 1.08, 0]);
    kit.add(coat, turned([[0, 0], [0.13, 0], [0.145, 0.08], [0.135, 0.5], [0.15, 1.1], [0.14, 1.7], [0.13, LONG - 0.04], [0, LONG - 0.04]], 0.04, 28), kit.ink("main"));
    const tip = kit.joint(stick, [0, 1.05 + LONG, 0]);
    const core = kit.joint(tip);
    kit.add(core, ball(0.19), kit.glow("#fff6d8"));
    const paint = [kit.glow("#ffb81a"), kit.glow("#fff0b0")];
    const rand = seeded(5);
    const rays = paint.map((p) => kit.many(tip, turned([[0, 0.16], [0.035, 0.24], [0.022, 0.8], [0, 1]], 0.004, 8), p, RAYS));
    const dirs = Array.from({ length: RAYS * 2 }, (_, i) => {
      const y = 1 - ((i + 0.5) / RAYS / 2) * 2;
      return { d: new THREE.Vector3(Math.cos(i * 2.4) * Math.sqrt(1 - y * y), y, Math.sin(i * 2.4) * Math.sqrt(1 - y * y)), seed: rand() * 40 };
    });
    kit.ground(0);
    return { stick, coat, tip, core, rays, dirs, dots: createDots(kit, "#ffb81a", 220, 0.34), o: new THREE.Object3D(), up: new THREE.Vector3(0, 1, 0), at: -10, fire: 0.5, shed: 0, crackle: 0, grown: true, sway: new Spring(0, 60, 6), pop: new Spring(1, 180, 12) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap && s.grown) {
      s.at = time;
      s.grown = false;
      s.crackle = 0;
      whoosh(1200, 4200, 0.6, 0.12);
      hit("snap", { gain: 0.4 });
      s.sway.v += reduced ? 0 : 1.4;
      act();
    }
    const t = time - s.at;
    const burning = t < BURN;
    if (!burning && !s.grown && t > BURN + 0.45) {
      s.grown = true;
      s.pop.x = 0.05;
      s.pop.v = 0;
      hit("pop", { size: 0.8, gain: 0.5 });
      play("ping", { gain: 0.4, delay: 0.1, rate: 1.2 });
    }
    // it burns down almost to the grip, dies, and a fresh coat springs up
    const left = burning ? 1 - 0.9 * clamp((t - 0.25) / (BURN - 0.25)) : s.grown ? Math.max(0.03, s.pop.to(1, dt)) : 0.1;
    s.coat.scale.y = left;
    s.tip.position.y = 1.08 + (LONG - 0.02) * left;
    s.fire = follow(s.fire, burning ? 1 : s.grown ? 0.5 : 0, burning ? 9 : 6, dt);
    const power = s.fire * (burning ? ease(BURN + 0.2, BURN - 0.4, t) : 1);
    s.core.scale.setScalar(Math.max(0.01, power * (0.95 + Math.sin(time * 41) * 0.12)));
    const tick = reduced ? 0 : Math.floor(time * (burning ? 22 : 11));
    s.dirs.forEach(({ d, seed }, i) => {
      // every ray jumps to a new length on its own beat, like the real crackle
      const wild = Math.abs(Math.sin(seed + tick * 7.13 + i * 3.1));
      const size = power * (0.3 + 0.95 * wild * wild);
      s.o.quaternion.setFromUnitVectors(s.up, d);
      s.o.scale.set(Math.max(0.001, power), Math.max(0.001, size), Math.max(0.001, power));
      s.o.updateMatrix();
      s.rays[i % 2].setMatrixAt(i >> 1, s.o.matrix);
    });
    s.rays.forEach((r) => void (r.instanceMatrix.needsUpdate = true));
    if (!reduced && power > 0.2) {
      s.stick.updateWorldMatrix(true, true);
      const from = s.tip.getWorldPosition(new THREE.Vector3());
      for (s.shed += dt * (burning ? 95 : 16); s.shed > 1; s.shed--) {
        const d = s.dirs[Math.floor(Math.random() * s.dirs.length)].d;
        s.dots.emit(from.clone().addScaledVector(d, 0.5), d.clone().multiplyScalar(1.5 + Math.random() * 2.2 * s.fire), 0.3 + Math.random() * 0.35);
      }
    }
    if (burning && t > s.crackle) {
      s.crackle = t + 0.05 + Math.random() * 0.09;
      hit("tick", { size: 0.7 + Math.random() * 0.7, gain: 0.22 + Math.random() * 0.2 });
      if (Math.random() < 0.12) whoosh(3800, 2400, 0.35, 0.05);
    }
    s.stick.rotation.z = LEAN + s.sway.to(0, dt) * 0.12 + Math.sin(time * 1.1) * 0.035 * idle;
    s.stick.position.y = 0.62 + Math.sin(time * 1.3) * 0.04 * idle;
    s.stick.rotation.y = pointer.x * 0.25;
    return s.dots.step(dt, 3) || t < BURN + 1.4;
  },
});

export function Sparkler(props: ToyProps) {
  return <Toy def={sparkler} label="Sparkler. Tap to burn it down." {...props} />;
}
