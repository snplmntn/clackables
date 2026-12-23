"use client";

import * as THREE from "three";
import { ball } from "./engine/geo";
import { ease, Spring } from "./engine/motion";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const R = 0.34; // thickness of the stick
const BEND = 0.78; // radius of the crook
const TALL = 2.55; // length of the straight part
const LONG = TALL + BEND * Math.PI * 1.08;
const TWIST = 2.3; // how tightly the stripes wind
const ALONG = 150;

/** The middle of the stick at `d` along it, and the way out from the crook's centre. */
function spine(d: number) {
  const a = Math.max(0, (d - TALL) / BEND);
  return { x: BEND * Math.cos(a), y: Math.min(d, TALL) + BEND * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) };
}
/** The skin of the stick, `count` strips of it, each `wide` radians round. */
function strips(count: number, wide: number, across: number) {
  const g = new THREE.BufferGeometry();
  const row = across + 1;
  const n = count * (ALONG + 1) * row;
  for (const name of ["position", "normal", "outN"]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const faces: number[] = [];
  for (let c = 0; c < count; c++)
    for (let i = 0; i < ALONG; i++)
      for (let j = 0; j < across; j++) {
        const p = (c * (ALONG + 1) + i) * row + j;
        faces.push(p, p + row, p + 1, p + 1, p + row, p + row + 1);
      }
  g.setIndex(faces);
  const wind = (phase: number, r: number) => {
    const { position, normal, outN } = g.attributes;
    let k = 0;
    for (let c = 0; c < count; c++)
      for (let i = 0; i <= ALONG; i++) {
        const d = (i / ALONG) * LONG;
        const { x, y, nx, ny } = spine(d);
        for (let j = 0; j <= across; j++, k++) {
          const a = phase + d * TWIST + (c / count) * Math.PI * 2 + (j / across) * wide;
          const [out, z] = [Math.cos(a), Math.sin(a)];
          position.setXYZ(k, x + nx * out * r, y + ny * out * r, z * r);
          normal.setXYZ(k, nx * out, ny * out, z);
          outN.setXYZ(k, nx * out, ny * out, z);
        }
      }
    position.needsUpdate = normal.needsUpdate = outN.needsUpdate = true;
  };
  wind(0, R);
  return { g, wind };
}

export const candyCane = defineToy({
  view: { at: [0, 0, 0], from: [0.9, 0.7, 6], w: 3.9, h: 4.55 },
  drag: "turn",
  build(kit) {
    const cane = kit.joint(kit.root, [0, 0, 0], [0, 0, 0.24]);
    const stick = kit.joint(cane, [-0.05, -1.72, 0]);
    const cream = kit.ink("#fffaf0");
    const end = spine(LONG);
    kit.add(stick, strips(1, Math.PI * 2, 40).g, cream);
    kit.add(stick, ball(R, 40), cream, { at: [BEND, 0, 0] });
    kit.add(stick, ball(R, 40), cream, { at: [end.x, end.y, 0] });
    const red = strips(2, 1.5, 10);
    const thin = strips(2, 0.28, 3);
    const one = new THREE.Matrix4();
    kit.many(stick, red.g, kit.ink("main"), 1, false).setMatrixAt(0, one);
    kit.many(stick, thin.g, kit.ink("main"), 1, false).setMatrixAt(0, one);
    kit.ground(-2.08);
    return { cane, red, thin, phase: 0, speed: 0, notch: 0, at: -10, hop: new Spring(0, 120, 9), tilt: new Spring(0, 90, 7) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const move = reduced ? 0 : 1;
    if (tap) {
      s.at = time;
      s.hop.v += 2.6 * move;
      s.tilt.v += 2.2 * move;
      if (reduced) s.phase += 1;
      hit("glass", { size: 1.5, gain: 0.35 });
      whoosh(400, 1500, 0.7, 0.12);
      act();
    }
    const t = time - s.at;
    s.speed = 15 * (1 - ease(0.25, 1.9, t)) * move;
    s.phase -= (s.speed + 0.25 * idle) * dt;
    const notch = Math.floor(-s.phase / Math.PI);
    if (notch !== s.notch) {
      s.notch = notch;
      if (s.speed > 1) hit("tick", { size: 1.5 - s.speed * 0.04, gain: 0.35 });
    }
    s.red.wind(s.phase, R + 0.014);
    s.thin.wind(s.phase + 2.18, R + 0.014);
    const y = s.hop.to(0, dt);
    s.cane.position.y = y * 0.9 + Math.sin(time * 1.4) * 0.04 * idle;
    s.cane.rotation.z = 0.24 + s.tilt.to(0, dt) * 0.9;
    s.cane.rotation.y = Math.sin(time * 0.5) * 0.16 * idle + pointer.x * 0.3;
    return t < 2 || !s.tilt.resting;
  },
});

export function CandyCane(props: ToyProps) {
  return <Toy def={candyCane} label="Candy cane. Tap to spin its stripes." {...props} />;
}
