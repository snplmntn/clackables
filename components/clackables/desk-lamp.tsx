"use client";

import * as THREE from "three";
import { ball, coil, pill, puck, ring, rod, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { follow, Spring } from "./engine/motion";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const FACE: Vec3 = [Math.PI / 2, 0, 0];
const FOOT: Vec3 = [0.5, 0.42, 0];
const ELBOW: Vec3 = [1.18, 1.72, 0];
const NECK: Vec3 = [-0.42, 2.72, 0];
const TILT = -0.3; // the shade leans out over the desk
const PULL = 0.16; // seconds the cord takes to reach the switch

/** The cone of light, from the rim to the desk, fading as it falls. */
function beam(top: number, foot: number, h: number) {
  const g = new THREE.CylinderGeometry(top, foot, h, 48, 1, true).translate(0, -h / 2, 0);
  const p = g.attributes.position;
  const c = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) c.set([1, 1, 1, p.getY(i) > -h / 2 ? 1 : 0.12], i * 4);
  g.setAttribute("color", new THREE.BufferAttribute(c, 4));
  return g;
}

export const deskLamp = defineToy({
  view: { at: [-0.13, 1.6, 0], from: [0.9, 0.85, 5], w: 3.75, h: 3.75 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const lamp = kit.joint(kit.root);
    // a weighted foot, and two sprung arms
    kit.add(lamp, turned([[0, 0], [0.74, 0], [0.74, 0.13], [0.3, 0.24], [0.17, 0.34], [0, 0.34]], 0.07), main, { at: [FOOT[0], 0, 0] });
    kit.add(lamp, puck(0.17, 0.34, 0.04), black, { at: FOOT, rot: FACE });
    const arm = kit.joint(lamp);
    for (const z of [0.1, -0.1]) {
      kit.add(arm, rod([[FOOT[0], FOOT[1], z], [ELBOW[0], ELBOW[1], z]], 0.04, false), steel);
      kit.add(arm, rod([[ELBOW[0], ELBOW[1], z], [NECK[0], NECK[1], z]], 0.04, false), steel);
    }
    const lean = Math.atan2(FOOT[0] - ELBOW[0], ELBOW[1] - FOOT[1]);
    kit.add(arm, coil(0.055, 0.62, 13, 0.016), black, { at: [FOOT[0] + 0.16, FOOT[1] + 0.31, 0], rot: [0, 0, lean], line: false });
    kit.add(arm, puck(0.15, 0.32, 0.04), black, { at: ELBOW, rot: FACE });
    kit.add(arm, puck(0.07, 0.36, 0.02), steel, { at: ELBOW, rot: FACE });

    const head = kit.joint(lamp, NECK, [0, 0, TILT]);
    kit.add(head, puck(0.13, 0.32, 0.04), black, { rot: FACE });
    const cap = kit.joint(head, [0, -0.42, 0]);
    kit.add(cap, turned([[0, 0.1], [0.24, 0.1], [0.7, -0.52], [0.77, -0.52], [0.31, 0.18], [0.24, 0.4], [0.12, 0.46], [0, 0.46]], 0.05), main);
    kit.add(cap, turned([[0, 0.08], [0.22, 0.08], [0.685, -0.51]], 0.03), kit.ink("cream"), { line: false });
    kit.add(cap, ball(0.2), kit.ink("steel"), { at: [0, -0.3, 0], line: false });
    const lit = kit.joint(cap);
    kit.add(lit, ball(0.23), kit.glow("#fff3c4"), { at: [0, -0.32, 0] });
    kit.add(lit, turned([[0, 0.06], [0.21, 0.06], [0.675, -0.505]], 0.03), kit.glow("#ffdf7e"), { line: false });
    const light = new THREE.MeshBasicMaterial({ color: "#ffc93c", vertexColors: true, transparent: true, opacity: 0, depthWrite: false });
    const cone = new THREE.Mesh(beam(0.7, 0.86, 1.36), light);
    cone.position.y = -0.53;
    cap.add(cone);
    const pool = new THREE.MeshBasicMaterial({ color: "#ffc93c", transparent: true, opacity: 0, depthWrite: false });
    const spot = new THREE.Mesh(new THREE.CircleGeometry(0.84, 48), pool);
    spot.rotation.x = -Math.PI / 2;
    spot.position.set(-0.96, 0.012, 0);
    lamp.add(spot);

    // the cord hangs straight whatever the shade does
    const cord = kit.joint(cap, [0.42, -0.4, 0.42], [0, 0, -TILT]);
    kit.add(cord, rod([[0, 0.1, 0], [0, -0.62, 0]], 0.014, false), black, { line: false });
    kit.add(cord, pill(0.065, 0.2), main, { at: [0, -0.68, 0] });
    kit.add(cord, ring(0.02, 0.05, 0.05), steel, { at: [0, -0.56, 0], line: false });
    kit.ground(0);
    return { lamp, arm, head, lit, light, pool, cord, on: false, glow: 0, at: -10, pending: false, tug: new Spring(0, 420, 17), nod: new Spring(0, 110, 7), swing: new Spring(0, 60, 2.6) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const set = typeof props.value === "boolean" ? props.value : null;
    if (tap && !s.pending) {
      s.at = time;
      s.pending = true;
    }
    if (s.pending && time - s.at > PULL) {
      // the switch gives at the bottom of the pull
      s.pending = false;
      if (set === null) s.on = !s.on;
      hit("snap", { size: s.on ? 1.05 : 1.25 });
      act(set === null ? s.on : !set);
      s.nod.v += reduced ? 0 : 1.5;
      s.swing.v += reduced ? 0 : 2.2;
    }
    if (set !== null) s.on = set;
    s.glow = follow(s.glow, s.on ? 1 : 0, 26, dt);
    s.lit.visible = s.glow > 0.4;
    s.light.opacity = s.glow * 0.42;
    s.pool.opacity = s.glow * 0.5;
    s.cord.position.y = -0.4 - s.tug.to(s.pending ? 1 : 0, dt) * 0.16;
    const nod = s.nod.to(s.pending && !reduced ? -0.35 : 0, dt);
    s.head.rotation.z = TILT + nod * 0.16;
    s.cord.rotation.z = -s.head.rotation.z + s.swing.to(0, dt) * 0.3 + Math.sin(time * 1.5) * 0.03 * idle;
    s.lamp.rotation.y = Math.sin(time * 0.5) * 0.06 * idle + pointer.x * 0.16;
    return s.pending || !s.nod.resting || !s.swing.resting || Math.abs(s.glow - (s.on ? 1 : 0)) > 0.01;
  },
});

export function DeskLamp(props: ToyProps) {
  return <Toy def={deskLamp} label="Desk lamp. Tap to pull the cord." {...props} />;
}
