"use client";

import * as THREE from "three";
import { ball, box, rod, slab } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { clamp, ease, Spring } from "./engine/motion";
import { createDots } from "./engine/particles";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const DROP = 0.3; // the hill falls this much for every unit across
const TILT = -Math.atan(DROP);
const lie = (x: number) => 0.84 - DROP * x;
const GONE = 0.95;
const LAND = 1.55;

export const sled = defineToy({
  view: { at: [0.05, 1.2, 0], from: [1.6, 1.6, 5], w: 5.28, h: 3.8 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const cream = kit.ink("cream");
    const snow = kit.ink("#f3f7fc", 0);
    const all = kit.joint(kit.root);
    // a slice of hillside, soft along the top
    const hill = new THREE.Shape();
    hill.moveTo(-2.1, 0).lineTo(-2.1, lie(-2.1) - 0.25).quadraticCurveTo(-2.05, lie(-2.1) - 0.02, -1.8, lie(-1.8));
    hill.lineTo(1.7, lie(1.7)).quadraticCurveTo(2.08, lie(2.05), 2.1, 0.1).lineTo(2.1, 0.02).lineTo(-2.1, 0);
    kit.add(all, slab(hill, 2.4, 0.09), snow);
    for (const [x, z, r] of [[-1.8, 1, 0.16], [1.75, -0.95, 0.2]]) kit.add(all, ball(r, 24), snow, { at: [x, lie(x) + 0.03, z], scale: [1.3, 0.7, 1] });

    const ride = kit.joint(all, [0, lie(0), 0], [0, 0, TILT]);
    const body = kit.joint(ride);
    ride.scale.setScalar(1.36);
    for (let i = 0; i < 5; i++) kit.add(body, box(i === 2 ? 2.25 : 2.1, 0.1, 0.21, 0.04), i % 2 ? cream : main, { at: [i === 2 ? 0 : -0.06, 0.5, (i - 2) * 0.235] });
    for (const x of [-0.72, 0.62]) {
      kit.add(body, box(0.18, 0.1, 1.16, 0.04), main, { at: [x, 0.4, 0] });
      for (const s of [1, -1]) kit.add(body, rod([[x, 0.4, s * 0.42], [x, 0.06, s * 0.5]], 0.05, false), black);
    }
    for (const s of [1, -1]) {
      // the runner curls up in front and meets the deck
      const run: Vec3[] = [[-1.22, 0.06, s * 0.5], [-0.6, 0.05, s * 0.5], [0.8, 0.05, s * 0.5], [1.22, 0.12, s * 0.5], [1.46, 0.36, s * 0.48], [1.4, 0.62, s * 0.45], [1.16, 0.66, s * 0.44]];
      kit.add(body, rod(run, 0.06), steel);
    }
    kit.add(body, rod([[1.2, 0.66, -0.46], [1.2, 0.66, 0.46]], 0.06, false), main);
    kit.add(body, rod([[1.2, 0.66, 0.4], [0.75, 0.86, 0.36], [0.1, 0.74, 0.12], [0.1, 0.74, -0.12], [0.75, 0.86, -0.36], [1.2, 0.66, -0.4]], 0.035), black);
    kit.ground(0);
    return { all, ride, body, dots: createDots(kit, "#b9c8dc", 160, 0.42), at: -10, away: false, shed: 0, bump: new Spring(0, 190, 10), pitch: new Spring(0, 90, 8) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap && time - s.at > LAND + 0.4) {
      s.at = time;
      s.away = true;
      hit("wood", { size: 1.1, gain: 0.4 });
      whoosh(500, 2600, 0.9, 0.2);
      act();
    }
    const t = time - s.at;
    // it leans back, runs off the foot of the hill, then drops in again at the top
    let x = 0;
    let air = 0;
    if (!reduced && t < GONE) x = t < 0.22 ? -0.28 * ease(0, 0.22, t) : -0.28 + 11 * (t - 0.22) ** 2;
    else if (!reduced && s.away) {
      const u = clamp((t - GONE) / (LAND - GONE));
      x = -4.6 * (1 - u);
      air = 1.5 * (1 - u) ** 0.8 * 0.9 + Math.sin(u * Math.PI) * 0.35;
    }
    if (s.away && t > (reduced ? 0.1 : LAND)) {
      s.away = false;
      hit("thud", { size: 1.1, gain: 0.7 });
      hit("wood", { size: 1.3, gain: 0.4, delay: 0.03 });
      s.bump.v -= reduced ? 0 : 3;
      s.pitch.v += reduced ? 0 : 2.2;
      if (!reduced) for (let i = 0; i < 34; i++) s.dots.emit(new THREE.Vector3((Math.random() - 0.5) * 2, lie(0) + 0.1, (i % 2 ? 1 : -1) * 0.6), new THREE.Vector3((Math.random() - 0.3) * 2.4, 1 + Math.random() * 2, (i % 2 ? 1 : -1) * Math.random() * 1.8), 0.4 + Math.random() * 0.3);
    }
    const running = !reduced && t > 0.24 && t < 0.7;
    if (running)
      for (s.shed += dt * 130; s.shed > 1; s.shed--) {
        const side = Math.random() < 0.5 ? 0.5 : -0.5;
        s.dots.emit(new THREE.Vector3(Math.min(2, x - 0.9), lie(Math.min(2, x - 0.9)) + 0.1, side), new THREE.Vector3(-0.6 - Math.random(), 0.9 + Math.random() * 1.6, side * 2 * Math.random()), 0.35 + Math.random() * 0.3);
      }
    s.ride.position.set(x, lie(x) + 0.03 + air, 0);
    const b = s.bump.to(0, dt);
    s.body.position.y = Math.max(-0.03, b * 0.06);
    s.body.rotation.z = s.pitch.to(0, dt) * 0.1 + (air > 0 ? 0.2 * Math.min(1, air) : 0);
    s.all.rotation.y = Math.sin(time * 0.45) * 0.08 * idle + pointer.x * 0.16;
    return s.dots.step(dt, 5) || t < LAND + 0.8;
  },
});

export function Sled(props: ToyProps) {
  return <Toy def={sled} label="Sled on a snowy hill. Tap to race down." {...props} />;
}
