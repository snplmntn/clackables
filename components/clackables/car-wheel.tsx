"use client";

import * as THREE from "three";
import { box, donut, puck, ring, rod, slab, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { clamp, ease, Spring } from "./engine/motion";
import { createDots } from "./engine/particles";
import { drone, hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const FLAT: Vec3 = [Math.PI / 2, 0, 0];
const R = 1.6;
const MID = 1.78;
const BRAKE = 1.65; // seconds until the pads bite
const HALT = 2.3;
const TOP = 19; // radians a second at full tilt
const SPOKES = 5;

/** One twin spoke of the rim, drawn from the hub outwards. */
function spoke() {
  const s = new THREE.Shape();
  s.moveTo(-0.17, 0.1);
  s.lineTo(-0.27, 1.06);
  s.lineTo(-0.13, 1.09);
  s.quadraticCurveTo(-0.04, 0.62, 0, 0.5);
  s.quadraticCurveTo(0.04, 0.62, 0.13, 1.09);
  s.lineTo(0.27, 1.06);
  s.lineTo(0.17, 0.1);
  s.closePath();
  return slab(s, 0.16, 0.035);
}

export const carWheel = defineToy({
  view: { at: [0, 1.72, 0], from: [2.3, 0.9, 5], w: 4, h: 4.05 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const all = kit.joint(kit.root);
    // the stand holds the axle from behind
    const back = kit.joint(all, [0, 0, -0.85]);
    kit.add(back, box(1.9, 0.13, 0.7, 0.05), black, { at: [0, 0.065, 0] });
    for (const s of [1, -1]) kit.add(back, rod([[s * 0.72, 0.1, 0], [s * 0.1, MID, 0]], 0.08, false), black);
    kit.add(back, puck(0.24, 0.3, 0.05), steel, { at: [0, MID, 0], rot: FLAT });
    kit.add(back, rod([[0, MID, 0], [0, MID, 0.7]], 0.12, false), steel);

    const wheel = kit.joint(all, [0, MID, 0]);
    // the tyre: shoulders, a flat tread cut by grooves, and a rim line on the wall
    kit.add(wheel, turned([[1.16, -0.4], [1.42, -0.46], [R - 0.02, -0.36], [R, 0], [R - 0.02, 0.36], [1.42, 0.46], [1.16, 0.4], [1.12, 0.3], [1.12, -0.3], [1.16, -0.4]], 0.09, 88), black, { rot: FLAT });
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * Math.PI * 2;
      for (const s of [1, -1]) kit.add(wheel, box(0.13, 0.07, 0.25, 0.025), black, { at: [Math.sin(a + s * 0.03) * R, Math.cos(a + s * 0.03) * R, s * 0.2], rot: [0, 0, -a], line: i % 2 === 0 });
    }
    kit.add(wheel, donut(1.36, 0.022), steel, { at: [0, 0, 0.455], line: false });
    kit.add(wheel, ring(1.0, 1.17, 0.72, 0.035, 72), main, { rot: FLAT });
    kit.add(wheel, ring(1.07, 1.2, 0.08, 0.025, 72), steel, { at: [0, 0, 0.38], rot: FLAT });
    for (let i = 0; i < SPOKES; i++) kit.add(wheel, spoke(), main, { at: [0, 0, 0.25], rot: [0, 0, (i / SPOKES) * Math.PI * 2] });
    kit.add(wheel, puck(0.33, 0.24, 0.05), main, { at: [0, 0, 0.25], rot: FLAT });
    kit.add(wheel, puck(0.13, 0.1, 0.03), steel, { at: [0, 0, 0.39], rot: FLAT });
    for (let i = 0; i < 5; i++) kit.add(wheel, puck(0.045, 0.06, 0.012, 6), steel, { at: [Math.sin((i + 0.5) * 1.257) * 0.23, Math.cos((i + 0.5) * 1.257) * 0.23, 0.385], rot: FLAT, line: false });
    kit.add(wheel, rod([[0.75, 0.75, 0.36], [0.79, 0.79, 0.45]], 0.025, false), black, { line: false });
    // the disc behind the spokes, drilled all round
    kit.add(wheel, puck(0.86, 0.08, 0.02, 64), steel, { at: [0, 0, -0.04], rot: FLAT });
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2;
      const r = [0.58, 0.68, 0.78][i % 3];
      kit.add(wheel, puck(0.026, 0.01, 0.003, 10), black, { at: [Math.sin(a) * r, Math.cos(a) * r, 0.004], rot: FLAT, line: false });
    }
    const hot = new THREE.MeshBasicMaterial({ color: "#ff6a1f", transparent: true, opacity: 0, depthWrite: false });
    const heat = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.86, 64), hot);
    heat.position.set(0, MID, 0.012);
    all.add(heat);
    // the caliper stays put while everything else turns
    const caliper = kit.joint(all, [0, MID, 0]);
    const clip = new THREE.Shape();
    clip.absarc(0, 0, 0.96, 0.52, 1.5, false);
    clip.absarc(0, 0, 0.55, 1.5, 0.52, true);
    clip.closePath();
    const jaw = [1, -1].map((s) => {
      const g = kit.joint(caliper, [0, 0, -0.03 + s * 0.09]);
      kit.add(g, slab(clip, 0.1, 0.03), kit.ink("yellow"));
      if (s > 0) for (const a of [0.8, 1.22]) kit.add(g, puck(0.055, 0.03, 0.01, 16), black, { at: [Math.cos(a) * 0.76, Math.sin(a) * 0.76, 0.055], rot: FLAT, line: false });
      return { g, s };
    });
    kit.ground(0);
    return { all, wheel, jaw, hot, sparks: createDots(kit, "#ff9a2e", 90, 0.38), hum: drone("rumble"), at: -10, going: false, bit: true, speed: 0, dive: new Spring(0, 120, 8), grip: new Spring(0, 300, 18), heat: 0, shed: 0 };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const m = reduced ? 0 : 1;
    if (tap && !s.going) {
      Object.assign(s, { going: true, bit: false, at: time });
      hit("latch", { gain: 0.5 });
      whoosh(200, 1100, 1.3, 0.16);
      s.dive.v += 1.6 * m;
      act();
    }
    const t = time - s.at;
    if (s.going && !s.bit && t > BRAKE) {
      s.bit = true;
      hit("clunk", { size: 1.3, gain: 0.6 });
      whoosh(2300, 1300, 0.6, 0.12);
    }
    const braking = s.going && s.bit;
    if (s.going) s.speed = t < BRAKE ? TOP * ease(0, 1.1, t) : TOP * (1 - clamp((t - BRAKE) / (HALT - BRAKE))) ** 1.2;
    if (s.going && t > HALT) {
      s.going = false;
      s.speed = 0;
      hit("rubber", { size: 1.5, gain: 0.6 });
      s.dive.v -= 5 * m;
    }
    s.hum.set(s.going ? (s.speed / TOP) * 0.3 : 0);
    s.wheel.rotation.z -= s.speed * dt * (reduced ? 0.12 : 1);
    const g = s.grip.to(braking ? 1 : 0, dt);
    for (const { g: j, s: side } of s.jaw) j.position.z = -0.03 + side * (0.09 - g * 0.025);
    s.heat = braking ? Math.min(1, s.heat + dt * 2.6) : s.heat * Math.exp(-1.3 * dt);
    s.hot.opacity = s.heat * 0.72;
    if (braking && m) {
      for (s.shed += dt * 110 * (s.speed / TOP); s.shed > 1; s.shed--) {
        const a = 0.55 + Math.random() * 0.3;
        s.sparks.emit(new THREE.Vector3(Math.cos(a) * 0.8, MID + Math.sin(a) * 0.8, 0.5), new THREE.Vector3(1.6 + Math.random() * 1.6, -1.4 - Math.random() * 1.4, 0.6 + Math.random()), 0.3 + Math.random() * 0.35);
      }
    }
    const loose = s.sparks.step(dt, 5);
    s.all.rotation.z = -s.dive.to(braking ? 0.7 * m : 0, dt) * 0.05;
    s.all.position.y = Math.abs(Math.sin(time * 47)) * 0.012 * (s.speed / TOP) * m;
    s.all.rotation.y = Math.sin(time * 0.45) * 0.09 * idle + pointer.x * 0.2;
    return s.going || loose || s.heat > 0.02 || !s.dive.resting;
  },
  stop: (s) => s.hum.stop(),
});

export function CarWheel(props: ToyProps) {
  return <Toy def={carWheel} label="Car wheel. Tap to spin it, then watch it brake." {...props} />;
}
