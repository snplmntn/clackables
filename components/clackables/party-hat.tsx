"use client";

import * as THREE from "three";
import { ball, coil, pill, puck, rod, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { ease, Spring } from "./engine/motion";
import { createDots } from "./engine/particles";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const R = 1.2;
const H = 2.75;
const LIFE = 1.7;
const on = (y: number) => R * (1 - y / H);

export const partyHat = defineToy({
  view: { at: [0, 1.86, 0], from: [0.7, 1, 5], w: 3.5, h: 4.7 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const gold = kit.ink("yellow");
    const hat = kit.joint(kit.root);
    kit.add(hat, turned([[0, 0.02], [R - 0.06, 0.02], [R, 0.06], [0.03, H], [0, H]], 0.02, 64), main);
    // spots stand square to the cone, staggered row by row
    const slope = Math.atan2(R, H);
    for (const [row, y, size] of [[0, 0.62, 0.2], [1, 1.12, 0.17], [2, 1.6, 0.14], [3, 2.02, 0.1]]) {
      const n = row === 3 ? 4 : 7 - row;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + row * 0.55;
        const g = puck(size, 0.05, 0.02).rotateX(Math.PI / 2 - slope).translate(0, y, on(y) + 0.012).rotateY(a);
        kit.add(hat, g, i % 2 ? gold : cream);
      }
    }
    // a tinsel hem and a shredded foil tuft
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2;
      kit.add(hat, ball(0.125, 16), i % 2 ? cream : gold, { at: [Math.cos(a) * (R + 0.01), 0.12 + (i % 2) * 0.03, Math.sin(a) * (R + 0.01)] });
    }
    const tuft = kit.joint(hat, [0, H - 0.02, 0]);
    kit.add(tuft, ball(0.15), gold);
    for (let i = 0; i < 34; i++) {
      const y = 1 - ((i + 0.5) / 34) * 1.75;
      const q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(i * 2.4) * Math.sqrt(1 - y * y), y, Math.sin(i * 2.4) * Math.sqrt(1 - y * y))));
      kit.add(tuft, pill(0.042, 0.46).translate(0, 0.23, 0), i % 3 ? gold : cream, { rot: [q.x, q.y, q.z] });
    }
    const band: Vec3[] = Array.from({ length: 13 }, (_, i) => [Math.cos((i / 12) * Math.PI) * (R - 0.08), 0.1 - Math.sin((i / 12) * Math.PI) * 0.02, Math.sin((i / 12) * Math.PI) * 0.75 - 0.2]);
    kit.add(hat, rod(band, 0.02), kit.ink("black"), { line: false });

    const paints = [main, gold, cream, kit.ink("blue"), kit.ink("mint")];
    const streamers = Array.from({ length: 10 }, (_, i) => {
      const g = kit.joint(kit.root);
      kit.add(g, coil(0.12, 0.95, 4, 0.04).translate(0, -0.2, 0), paints[i % 5]);
      g.visible = false;
      const a = (i / 10) * Math.PI * 2 + 0.3;
      return { g, v: new THREE.Vector3(Math.cos(a) * (1 + (i % 3) * 0.45), 1.7 + (i % 4) * 0.5, Math.sin(a) * 0.8), spin: (i % 2 ? 1 : -1) * (1.4 + (i % 3) * 0.6) };
    });
    kit.ground(0);
    return { hat, tuft, streamers, dots: createDots(kit, "#ffc21a", 60, 0.42), at: -10, popped: true, landed: true, squash: new Spring(0, 230, 11), tilt: new Spring(0, 90, 7) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap && time - s.at > 1.1) {
      s.at = time;
      s.popped = s.landed = false;
      hit("rubber", { size: 0.8, gain: 0.5 });
      act();
    }
    const t = time - s.at;
    const air = Math.max(0, Math.min(1, (t - 0.16) / 0.62));
    if (!s.popped && t > 0.16) {
      s.popped = true;
      hit("pop", { size: 1.2, gain: 0.8 });
      hit("paper", { gain: 0.5, delay: 0.04 });
      whoosh(900, 2600, 0.45, 0.12);
      s.squash.v += reduced ? 0 : 5;
      s.tilt.v += reduced ? 0 : 1.6;
      if (!reduced) for (let i = 0; i < 36; i++) s.dots.emit(new THREE.Vector3(0, H + 0.2, 0), new THREE.Vector3((Math.random() - 0.5) * 3.4, 1 + Math.random() * 2.4, (Math.random() - 0.5) * 3), 0.7 + Math.random() * 0.6);
    }
    if (!s.landed && t > 0.78) {
      s.landed = true;
      hit("plastic", { size: 1.5, gain: 0.6 });
      s.squash.v -= reduced ? 0 : 3.4;
    }
    const q = s.squash.to(t < 0.16 && !reduced ? -0.9 : 0, dt);
    s.hat.scale.set(1 - q * 0.08, 1 + q * 0.16, 1 - q * 0.08);
    s.hat.position.y = reduced ? 0 : Math.sin(air * Math.PI) * 0.42;
    s.hat.rotation.z = s.tilt.to(0, dt) * 0.12 + Math.sin(time * 1.1) * 0.02 * idle;
    s.hat.rotation.y = Math.sin(time * 0.5) * 0.18 * idle + pointer.x * 0.25;
    s.tuft.scale.setScalar(1 + Math.max(0, q) * 0.35);
    // the streamers leave the tip, slow in the air and curl away to nothing
    const u = t - 0.16;
    for (const { g, v, spin } of s.streamers) {
      g.visible = u > 0 && u < LIFE;
      if (!g.visible) continue;
      const far = (1 - Math.exp(-1.9 * u)) / 1.9;
      if (reduced) g.position.set(v.x * 0.6, H + 0.2 + v.z * 0.3, v.z * 0.4);
      else g.position.set(v.x * far * 1.7, H + 0.05 + v.y * far - 1.6 * u * u, v.z * far * 1.4);
      g.rotation.set(spin * u * 0.8, u * 3 * spin, -v.x * 0.7 + spin * u * 0.7);
      const k = ease(0, 0.18, u) * ease(LIFE, LIFE - 0.5, u);
      g.scale.set(k, Math.max(0.01, k * ease(-0.1, 0.45, u)), k);
    }
    return s.dots.step(dt, 6) || t < LIFE + 0.3 || !s.tilt.resting;
  },
});

export function PartyHat(props: ToyProps) {
  return <Toy def={partyHat} label="Party hat. Tap to pop its streamers." {...props} />;
}
