"use client";

import * as THREE from "three";
import { box, plate } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { seeded, Spring } from "./engine/motion";
import { createDots } from "./engine/particles";
import { hit, play } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

type Move = { axis: number; layer: number; dir: number };
const MESS = 6; // turns it is away from solved
const PITCH = 1.03;
const AXES = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
// right, left, top, bottom, front, back
const SIDES: { at: Vec3; rot: Vec3; ink: "main" | "cream" | "yellow" | "blue" | "mint" | "orange" }[] = [
  { at: [1, 0, 0], rot: [0, 0, -Math.PI / 2], ink: "blue" },
  { at: [-1, 0, 0], rot: [0, 0, Math.PI / 2], ink: "mint" },
  { at: [0, 1, 0], rot: [0, 0, 0], ink: "cream" },
  { at: [0, -1, 0], rot: [Math.PI, 0, 0], ink: "orange" },
  { at: [0, 0, 1], rot: [Math.PI / 2, 0, 0], ink: "main" },
  { at: [0, 0, -1], rot: [-Math.PI / 2, 0, 0], ink: "yellow" },
];
const q = new THREE.Quaternion();

export const puzzleCube = defineToy({
  view: { at: [0, 0, 0], from: [2.9, 2.5, 4.4], w: 5.7, h: 5.7 },
  drag: "turn",
  build(kit) {
    const cube = kit.joint(kit.root);
    const black = kit.ink("black");
    const bits = Array.from({ length: 27 }, (_, i) => new THREE.Vector3((i % 3) - 1, (Math.floor(i / 3) % 3) - 1, Math.floor(i / 9) - 1))
      .filter((p) => p.lengthSq() > 0)
      .map((pos) => {
        const g = kit.joint(cube);
        kit.add(g, box(1, 1, 1, 0.11), black);
        for (const side of SIDES) {
          if (new THREE.Vector3(...side.at).dot(pos) < 1) continue;
          kit.add(g, plate(0.8, 0.8, 0.07, 0.16), kit.ink(side.ink), { at: side.at.map((v) => v * 0.52) as unknown as Vec3, rot: side.rot, line: false });
        }
        return { g, pos, turn: new THREE.Quaternion() };
      });
    kit.ground(-2.5);
    const rnd = seeded(11);
    const s = {
      cube, bits, rnd,
      dots: createDots(kit, "#ffc21a", 90, 0.4),
      done: [] as Move[], // turns since solved, newest last
      queue: [] as Move[],
      now: null as Move | null,
      fast: false,
      angle: new Spring(0, 210, 17),
      kick: new Spring(0, 120, 9),
      hop: new Spring(0, 110, 9),
    };
    for (let i = 0; i < MESS; i++) {
      const move = mix(s);
      s.done.push(move);
      settle(s, move);
    }
    return s;
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap && !(s.fast && s.queue.length)) {
      if (s.now) land(s);
      if (s.done.length) {
        // one turn closer to solved
        const last = s.done.pop()!;
        s.fast = false;
        s.queue = [{ ...last, dir: -last.dir }];
      } else {
        s.fast = true;
        s.queue = [];
        for (let i = 0; i < MESS; i++) {
          const move = mix(s);
          s.done.push(move);
          s.queue.push(move);
        }
      }
    }
    if (!s.now && s.queue.length) {
      s.now = s.queue.shift()!;
      s.angle.x = s.angle.v = 0;
      hit("plastic", { size: 1.25, gain: 0.45 });
      s.kick.v += s.now.dir * (reduced ? 0 : 1.7);
    }
    if (s.now) {
      const a = reduced ? 1 : s.angle.to(1, dt * (s.fast ? 1.9 : 1));
      q.setFromAxisAngle(AXES[s.now.axis], a * s.now.dir * (Math.PI / 2));
      for (const b of s.bits) if (Math.round(b.pos.getComponent(s.now.axis)) === s.now.layer) put(b, q);
      const there = Math.abs(a - 1) < (s.fast ? 0.06 : 0.004) && Math.abs(s.angle.v) < (s.fast ? 9 : 0.05);
      if (a > 0.985 && s.angle.v > 0 && a - s.angle.v * dt < 0.985) hit("clack", { size: 1.35, gain: 0.8 });
      if (there || reduced) {
        const solved = !s.fast && !s.done.length;
        land(s);
        if (solved) {
          act("solved");
          play("chime", { gain: 0.8 });
          s.hop.v += reduced ? 0 : 5;
          if (!reduced)
            for (let i = 0; i < 60; i++) {
              const v = new THREE.Vector3(s.rnd() - 0.5, s.rnd() - 0.35, s.rnd() - 0.5).normalize();
              s.dots.emit(v.clone().multiplyScalar(1.9), v.multiplyScalar(1.6 + s.rnd() * 1.6), 0.5 + s.rnd() * 0.5);
            }
        } else act();
      }
    }
    const k = s.kick.to(0, dt);
    const hop = s.hop.to(0, dt);
    s.cube.position.y = Math.sin(time * 1.4) * 0.05 * idle + hop * 0.35;
    s.cube.rotation.set(pointer.y * -0.12 + k * 0.1, Math.sin(time * 0.4) * 0.12 * idle + pointer.x * 0.25 + k * 0.22 + hop * 0.5, 0);
    return s.dots.step(dt, 2) || s.now !== null || s.queue.length > 0 || !s.kick.resting || !s.hop.resting;
  },
});

type State = { bits: { g: THREE.Group; pos: THREE.Vector3; turn: THREE.Quaternion }[]; now: Move | null; rnd: () => number; done: Move[] };

function put(b: State["bits"][number], by: THREE.Quaternion) {
  b.g.position.copy(b.pos).applyQuaternion(by).multiplyScalar(PITCH);
  b.g.quaternion.copy(by).multiply(b.turn);
}
/** Makes a turn permanent, square to the grid again. */
function settle(s: State, { axis, layer, dir }: Move) {
  const by = new THREE.Quaternion().setFromAxisAngle(AXES[axis], (dir * Math.PI) / 2);
  for (const b of s.bits) {
    if (Math.round(b.pos.getComponent(axis)) === layer) {
      b.pos.applyQuaternion(by).round();
      b.turn.premultiply(by).normalize();
    }
    put(b, new THREE.Quaternion());
  }
}
function land(s: State) {
  if (s.now) settle(s, s.now);
  s.now = null;
}
/** Picks a turn on a different axis from the one before. */
function mix(s: State): Move {
  const axis = ((s.done[s.done.length - 1]?.axis ?? 1) + 1 + Math.floor(s.rnd() * 2)) % 3;
  return { axis, layer: s.rnd() < 0.6 ? 1 : -1, dir: s.rnd() < 0.5 ? 1 : -1 };
}

export function PuzzleCube(props: ToyProps) {
  return <Toy def={puzzleCube} label="Puzzle cube. Tap to twist it closer to solved." {...props} />;
}
