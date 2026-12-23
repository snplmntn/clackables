"use client";

import * as THREE from "three";
import { box, puck } from "./engine/geo";
import { clamp } from "./engine/motion";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const H = 0.78; // half a side
const SOFT = 0.2; // how far the corners are rounded off
const ROLL = 1.25; // seconds in the air and bouncing
const HALF = Math.PI / 2;
const UP = new THREE.Vector3(0, 1, 0);
// how the cube is turned to bring each number to the top; opposite sides add up to seven
const TOP: Record<number, [number, number, number]> = { 1: [0, 0, 0], 2: [-HALF, 0, 0], 3: [0, 0, HALF], 4: [0, 0, -HALF], 5: [HALF, 0, 0], 6: [Math.PI, 0, 0] };
const SPOTS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, 1], [-1, 1], [1, -1]],
  5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]],
  6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]],
};
const HOME = [new THREE.Vector3(-0.98, 0, 0.32), new THREE.Vector3(0.98, 0, -0.3)];
const m = new THREE.Matrix4();
const q = new THREE.Quaternion();
const axis = new THREE.Vector3();
const facing = (n: number, yaw: number) => new THREE.Quaternion().setFromAxisAngle(UP, yaw).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...TOP[n])));
/** How high the middle of a die is when it rests on its lowest corner. */
function clear(turn: THREE.Quaternion) {
  const e = m.makeRotationFromQuaternion(turn).elements;
  return (H - SOFT) * (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9])) + SOFT;
}
const roll = () => 1 + Math.floor(Math.random() * 6);
/** Height above the table: a toss, then smaller and smaller bounces. */
const BOUNCES = [[0, 0.52, 1.15], [0.52, 0.8, 0.42], [0.8, 0.94, 0.1]];

export const dice = defineToy({
  view: { at: [0, 1.1, 0], from: [0.7, 3.2, 4.4], w: 4.6, h: 3.8 },
  drag: "throw",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const pair = [6, 5].map((n, i) => {
      const g = kit.joint(kit.root);
      kit.add(g, box(H * 2, H * 2, H * 2, SOFT), main);
      for (const [face, turn] of Object.entries(TOP)) {
        // the inverse of the turn that brings a face up is where that face sits
        const side = new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)).invert();
        const e = new THREE.Euler().setFromQuaternion(side);
        for (const [x, z] of SPOTS[Number(face)]) {
          const at = new THREE.Vector3(x * 0.36, H - 0.002, z * 0.36).applyQuaternion(side);
          kit.add(g, puck(face === "1" ? 0.2 : 0.135, 0.05, 0.018, 28), cream, { at: [at.x, at.y, at.z], rot: [e.x, e.y, e.z] });
        }
      }
      const rest = facing(n, i ? 0.42 : -0.28);
      return { g, n, rest, from: rest.clone(), axis: new THREE.Vector3(0, 0, 1), spin: 0, late: i * 0.1, landed: 9 };
    });
    kit.ground(0);
    return { pair, at: -10, rolling: false };
  },
  step(s, { time, idle, reduced, tap, pointer, pull, act }) {
    if ((tap || pull.thrown > 0.5) && !s.rolling) {
      Object.assign(s, { rolling: true, at: time });
      s.pair.forEach((d, i) => {
        d.n = roll();
        d.from.copy(d.g.quaternion);
        d.rest = facing(d.n, (Math.random() - 0.5) * 1.1);
        d.axis.set(Math.random() - 0.5, (Math.random() - 0.5) * 0.7, i ? -1 : 1).normalize();
        d.spin = (reduced ? 0 : 1) * (9 + Math.random() * 3);
        d.landed = 0;
      });
      hit("wood", { gain: 0.3, size: 0.8 });
      hit("wood", { gain: 0.25, size: 0.7, delay: 0.07 });
    }
    const t = time - s.at;
    s.pair.forEach((d, i) => {
      const k = clamp((t - d.late) / (reduced ? 0.3 : ROLL));
      // it tumbles towards the number it is going to land on
      const left = s.rolling ? (1 - k) ** 1.7 : 0;
      q.copy(d.from).slerp(d.rest, s.rolling ? clamp(k * 3) : 1);
      d.g.quaternion.setFromAxisAngle(d.axis, d.spin * left).multiply(q);
      let up = 0;
      for (const [a, b, high] of BOUNCES) if (k > a && k < b) up = high * 4 * ((k - a) / (b - a)) * (1 - (k - a) / (b - a));
      const hits = BOUNCES.filter(([, b]) => k >= b).length;
      if (hits > d.landed) {
        d.landed = hits;
        hit("wood", { gain: [0.8, 0.45, 0.25][hits - 1], size: 0.9 + i * 0.08 });
      }
      const swing = s.rolling ? Math.sin(clamp(k * 1.25) * Math.PI) : 0;
      if (reduced) up = 0;
      const float = Math.max(0, Math.sin(time * 1.4 + i * 1.9)) * 0.03 * idle * (s.rolling ? 0 : 1);
      d.g.position.set(HOME[i].x * (1 - swing * 0.12) + pull.off.x, clear(d.g.quaternion) + up + float + Math.max(0, pull.off.y), HOME[i].z - swing * 0.5 + pull.off.z);
      d.g.scale.setScalar(1 - Math.min(0.24, up * 0.24)); // stays inside the picture at the top of the toss
      if (pull.hold > 0.01 && !s.rolling) d.g.quaternion.premultiply(q.setFromAxisAngle(axis.set(pull.vel.y * 0.3, 0, -pull.vel.x).normalize(), pull.hold * Math.min(0.35, pull.vel.length() * 0.05)));
    });
    if (s.rolling && t > (reduced ? 0.45 : ROLL + 0.14)) {
      s.rolling = false;
      act(s.pair[0].n + s.pair[1].n);
    }
    s.pair[0].g.parent!.rotation.y = pointer.x * 0.08;
    return s.rolling;
  },
});

export function Dice(props: ToyProps) {
  return <Toy def={dice} label="Dice. Tap to roll them." {...props} />;
}
