"use client";

import * as THREE from "three";
import { box, plate } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { ease, Spring } from "./engine/motion";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const CELL = 1.16;
const SIZE = 1.1;
// the four places, in the order the blocks travel round them
const SPOTS = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const;
const FACES: Vec3[] = [[0, 0, 0], [Math.PI, 0, 0], [Math.PI / 2, 0, 0], [-Math.PI / 2, 0, 0], [0, 0, Math.PI / 2], [0, 0, -Math.PI / 2]];
const ROLL = 0.5;
const REST = 0.16; // pause between two rolls
const HURRY = 9; // rolls a tap sets off, one after the other
const axis = new THREE.Vector3();
const turn = new THREE.Quaternion();
const arm = new THREE.Vector3();

export const loaderBlocks = defineToy({
  view: { at: [-0.12, 0.55, 0], from: [2.6, 3.3, 5], w: 3.7, h: 3.5 },
  drag: "turn",
  build(kit) {
    const all = kit.joint(kit.root);
    const blocks = (["main", "cream", "black"] as const).map((paint, i) => {
      const g = kit.joint(all);
      kit.add(g, box(SIZE, SIZE, SIZE, 0.16), kit.ink(paint));
      // a raised panel on every face, so a tumble can be read
      for (const rot of FACES) {
        const face = new THREE.Vector3(0, SIZE / 2, 0).applyEuler(new THREE.Euler(...rot));
        kit.add(g, plate(0.7, 0.7, 0.06, 0.12), kit.ink(paint === "cream" ? "main" : paint), { at: face.toArray(), rot, line: false });
      }
      return { g, spot: i, base: new THREE.Quaternion(), squash: new Spring(0, 320, 14) };
    });
    kit.ground(0);
    return { all, blocks, gap: 3, at: -1, left: 0, rolling: false };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    if (tap) {
      s.left = HURRY;
      hit("plastic", { size: 1.2, gain: 0.6 });
      act();
    }
    const wanted = s.left > 0 || (props.value !== false && !reduced);
    const quick = s.left > 0;
    const span = quick ? ROLL * 0.42 : ROLL;
    if (!s.rolling && wanted && time - s.at > (quick ? 0.02 : REST)) {
      s.rolling = true;
      s.at = time;
    }
    const from = (s.gap + 3) % 4;
    const mover = s.blocks.find((b) => b.spot === from)!;
    const k = s.rolling ? (time - s.at) / span : 0;
    if (k >= 1) {
      // lands flat in the gap, and leaves a new one behind it
      const [a, b] = [SPOTS[from], SPOTS[s.gap]];
      axis.set(b[1] - a[1], 0, a[0] - b[0]);
      mover.base.premultiply(turn.setFromAxisAngle(axis, Math.PI / 2));
      mover.spot = s.gap;
      s.gap = from;
      s.rolling = false;
      s.at = time;
      mover.squash.v = reduced ? 0 : 2.6;
      if (s.left > 0) {
        hit("wood", { size: 1.5 - (HURRY - s.left) * 0.08, gain: 0.55 });
        s.left--;
      }
    }
    for (const b of s.blocks) {
      const [x, z] = SPOTS[b.spot];
      b.g.position.set(x * CELL, CELL / 2, z * CELL);
      b.g.quaternion.copy(b.base);
      if (b === mover && s.rolling && k < 1) {
        // tips over its bottom edge, slowly at first, then falls
        const [nx, nz] = [SPOTS[s.gap][0] - x, SPOTS[s.gap][1] - z];
        const a = (ease(0, 1, k) * 0.5 + k * k * 0.5) * (Math.PI / 2);
        turn.setFromAxisAngle(axis.set(nz, 0, -nx), a);
        arm.set((-nx * CELL) / 2, CELL / 2, (-nz * CELL) / 2).applyQuaternion(turn);
        b.g.position.set(x * CELL + (nx * CELL) / 2 + arm.x, arm.y, z * CELL + (nz * CELL) / 2 + arm.z);
        b.g.quaternion.premultiply(turn);
      }
      b.g.scale.setScalar(1 - Math.max(0, b.squash.to(0, dt)) * 0.35);
    }
    s.all.rotation.y = Math.sin(time * 0.4) * 0.06 * idle + pointer.x * 0.16;
    return s.left > 0 || s.rolling;
  },
});

export function LoaderBlocks(props: ToyProps) {
  return <Toy def={loaderBlocks} label="Loader blocks. They tumble while you wait. Tap to hurry them." {...props} />;
}
