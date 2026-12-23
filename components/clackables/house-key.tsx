"use client";

import * as THREE from "three";
import { box, donut, plate, puck, ring, slab, turned } from "./engine/geo";
import { ease, Spring, track } from "./engine/motion";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const TOP = 1.36; // top of the lock
const REST = 0.98; // how far the key stands out of it
const DOWN = 0.32; // seconds to push it in
const TURN = 0.76; // when it has turned
const DONE = 1.35;

/** The blade: straight down one side, cut into teeth on the other. */
function blade() {
  const s = new THREE.Shape().moveTo(-0.24, 0).lineTo(-0.24, -1.62).lineTo(-0.04, -1.84).lineTo(0.14, -1.7);
  for (const [x, y] of [[0.27, -1.54], [0.08, -1.34], [0.27, -1.16], [0.03, -0.94], [0.27, -0.74], [0.27, -0.6], [0.13, -0.48], [0.27, -0.34], [0.27, 0]]) s.lineTo(x, y);
  s.closePath();
  return slab(s, 0.15, 0.03);
}
/** The bow: a soft three-lobed head with a hole for the ring. */
function bow() {
  const pts = Array.from({ length: 72 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2 + Math.PI / 2;
    const r = 0.8 + 0.07 * Math.cos(3 * (a - Math.PI / 2));
    return new THREE.Vector2(Math.cos(a) * r * 1.08, 0.8 + Math.sin(a) * r);
  });
  const s = new THREE.Shape(pts);
  s.holes = [new THREE.Path().absarc(0, 1.16, 0.2, 0, Math.PI * 2, true)];
  return slab(s, 0.28, 0.08);
}
/** The fob on the ring: a little house. */
function fob() {
  const s = new THREE.Shape().moveTo(-0.27, -0.62).lineTo(0.27, -0.62).lineTo(0.27, -0.3).lineTo(0.38, -0.3).lineTo(0, 0.06).lineTo(-0.38, -0.3).lineTo(-0.27, -0.3);
  s.closePath();
  return slab(s, 0.13, 0.035);
}

export const houseKey = defineToy({
  view: { at: [0, 2.1, 0], from: [1.1, 1.35, 5], w: 3.9, h: 4.75 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const lock = kit.joint(kit.root);
    kit.add(lock, box(1.9, TOP - 0.06, 1.25, 0.2), black, { at: [0, (TOP - 0.06) / 2, 0] });
    kit.add(lock, plate(1.5, 0.95, 0.06, 0.2), steel, { at: [0, TOP - 0.04, 0] });
    for (const x of [0.62, -0.62]) kit.add(lock, puck(0.07, 0.03, 0.01), black, { at: [x, TOP, 0], line: false });
    // the plug the key turns, with its slot
    const plug = kit.joint(lock, [0, TOP, 0]);
    kit.add(plug, turned([[0, -0.05], [0.38, -0.05], [0.38, 0.05], [0.32, 0.1], [0, 0.1]], 0.03), steel);
    kit.add(plug, box(0.5, 0.03, 0.17, 0.01), kit.glow("#131316"), { at: [0.015, 0.095, 0], line: false });
    // the bolt, through a plate on the end
    kit.add(lock, box(0.07, 0.8, 0.8, 0.03), steel, { at: [0.96, 0.62, 0] });
    const bolt = kit.joint(lock, [0.95, 0.62, 0]);
    kit.add(bolt, box(0.62, 0.42, 0.42, 0.07), steel, { at: [0.12, 0, 0] });
    // a small lamp in the front: closed or open
    kit.add(lock, ring(0.15, 0.24, 0.08, 0.025), steel, { at: [0, 0.62, 0.63], rot: [Math.PI / 2, 0, 0] });
    const lamps = ["#e0151d", "#2fbf7f"].map((c) => {
      const g = kit.joint(lock, [0, 0.62, 0.635]);
      kit.add(g, puck(0.155, 0.05, 0.015), kit.glow(c), { rot: [Math.PI / 2, 0, 0], line: false });
      return g;
    });
    const key = kit.joint(kit.root);
    kit.add(key, blade(), steel, { scale: [1, 0.8, 1] });
    for (const z of [1, -1]) kit.add(key, box(0.05, 1.1, 0.02, 0.008), black, { at: [-0.1, -0.7, z * 0.075], line: false });
    kit.add(key, turned([[0, 0], [0.32, 0], [0.36, 0.12], [0.24, 0.24], [0, 0.24]], 0.05), main, { at: [0, -0.08, 0], scale: [1, 1, 0.6] });
    kit.add(key, bow(), main, { at: [0, 0.06, 0] });
    for (const z of [1, -1]) kit.add(key, ring(0.42, 0.5, 0.04, 0.015), kit.ink("cream"), { at: [0, 0.72, z * 0.14], rot: [Math.PI / 2, 0, 0], line: false });
    const charm = kit.joint(key, [0.03, 1.22, 0]);
    kit.add(charm, donut(0.33, 0.035), steel, { at: [0.24, 0.2, 0], rot: [0, 0.7, 0] });
    const drop = kit.joint(charm, [0.52, 0.06, 0.2]);
    kit.add(drop, fob(), kit.ink("cream"));
    kit.add(drop, box(0.14, 0.22, 0.15, 0.02), black, { at: [0, -0.5, 0], line: false });
    kit.ground(0);
    return { lock, plug, bolt, lamps, key, drop, on: false, was: false, at: -10, from: 0, step: 3, slide: new Spring(1, 420, 20), jolt: new Spring(0, 240, 11), sway: new Spring(0, 90, 7) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const move = reduced ? 0 : 1;
    const set = typeof props.value === "boolean" ? props.value : null;
    if (tap && (set !== null || s.step >= 2)) {
      if (set === null) s.on = !s.on;
      act(set === null ? s.on : !set);
    }
    if (set !== null) s.on = set;
    if (s.on !== s.was) {
      Object.assign(s, { was: s.on, at: time, step: 0 });
      for (let i = 0; i < 4; i++) hit("tick", { delay: i * 0.055, gain: 0.5 });
    }
    const t = time - s.at;
    if (s.step === 0 && t > DOWN) {
      s.step = 1;
      hit("clack", { size: 1.2, gain: 0.8 });
      s.jolt.v -= 1.6 * move;
    }
    if (s.step === 1 && t > TURN) {
      s.step = 2;
      hit("latch", { size: 1.35 });
      hit("clunk", { size: 1.4, gain: 0.6, delay: 0.03 });
      s.jolt.v -= 2 * move;
      s.sway.v += 2.4 * move;
    }
    const open = s.step >= 2 ? s.on : !s.on;
    s.lamps[0].visible = !open;
    s.lamps[1].visible = open;
    s.bolt.position.x = 0.95 - (1 - s.slide.to(open ? 0 : 1, dt)) * 0.36;
    const lift = track(t, [[0, 1], [DOWN, 0], [TURN + 0.2, 0], [DONE, 1]]) * REST;
    const swing = ease(DOWN, TURN, t);
    const turn = Math.PI * 2 * swing * (s.on ? 1 : -1); // right round, so it comes back out facing you
    s.key.position.y = TOP + 0.16 + lift + Math.sin(time * 1.5) * 0.03 * idle * ease(0.8, 1, lift / REST);
    s.key.rotation.set(0, turn, s.sway.to(0, dt) * 0.05);
    s.drop.rotation.z = s.sway.x * 0.3 + Math.sin(time * 1.6) * 0.07 * idle;
    s.plug.rotation.y = turn;
    const j = s.jolt.to(0, dt);
    s.lock.scale.set(1 - j * 0.03, 1 + j * 0.06, 1 - j * 0.03);
    s.lock.parent!.rotation.y += Math.sin(time * 0.5) * 0.1 * idle + pointer.x * 0.2;
    return t < DONE || !s.jolt.resting || !s.slide.resting;
  },
});

export function HouseKey(props: ToyProps) {
  return <Toy def={houseKey} label="House key. Tap to turn it in the lock." {...props} />;
}
