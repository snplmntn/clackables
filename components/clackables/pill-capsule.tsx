"use client";

import * as THREE from "three";
import { ball, donut, turned } from "./engine/geo";
import { ease, lerp, seeded, Spring } from "./engine/motion";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const R = 0.72;
const BEAD = 0.115;
const LEAN = -0.72; // how far the capsule tips over
const BACK = 2.35; // when the beads start home
const DONE = 3.25;
const MID = new THREE.Vector3(0, 1.75, 0);

/** A half shell, open at zero, closed by a dome above. */
function half(r: number, long: number) {
  const dome = Array.from({ length: 14 }, (_, i): [number, number] => {
    const a = (i / 13) * Math.PI * 0.5;
    return [Math.cos(a) * r, long - r + Math.sin(a) * r];
  });
  return turned([[r - 0.07, 0.03], [r - 0.05, 0], [r, 0], ...dome], 0.012, 56);
}
/** Beads packed into the clear half, in the capsule's own space. */
function packed() {
  const rand = seeded(5);
  const out: THREE.Vector3[] = [];
  for (let tries = 0; tries < 9000 && out.length < 84; tries++) {
    const p = new THREE.Vector3(rand() * 2 - 1, 0, rand() * 2 - 1).multiplyScalar(R - BEAD - 0.06);
    p.y = 0.1 - rand() * 1.45;
    const low = Math.max(0, -p.y - 0.78);
    if (Math.hypot(p.x, p.z, low) > R - BEAD - 0.06 || out.some((q) => q.distanceTo(p) < BEAD * 1.75)) continue;
    out.push(p);
  }
  return out;
}

export const pillCapsule = defineToy({
  view: { at: [0, 1.6, 0], from: [0.4, 1.1, 5], w: 4.1, h: 3.75 },
  drag: "turn",
  build(kit) {
    const all = kit.joint(kit.root);
    const top = kit.joint(all);
    kit.add(top, half(R + 0.035, 1.55), kit.ink("main"));
    kit.add(top, turned([[0, 0.1], [R - 0.02, 0.1], [R - 0.02, 0.14], [0, 0.14]], 0), kit.glow("#1b1b20"), { line: false });
    kit.add(top, turned([[R + 0.03, 0.3], [R + 0.06, 0.32], [R + 0.06, 0.38], [R + 0.03, 0.4]], 0.01, 56), kit.ink("main"), { line: false });
    const low = kit.joint(all);
    kit.add(low, half(R, 1.55), kit.glass(), { rot: [Math.PI, 0, 0], line: false });
    kit.add(low, donut(R - 0.02, 0.016), kit.ink("steel"), { rot: [Math.PI / 2, 0, 0], line: false });
    const home = packed();
    const inks = [kit.ink("main"), kit.ink("yellow"), kit.ink("cream")];
    const sets = inks.map((ink, c) => kit.many(all, ball(BEAD, 16), ink, home.filter((_, i) => i % 3 === c).length));
    kit.ground(0);
    const beads = home.map((h, i) => ({ h, set: sets[i % 3], n: Math.floor(i / 3), p: new THREE.Vector3(), v: new THREE.Vector3(), from: new THREE.Vector3(), out: false, go: 0 }));
    return { all, top, low, sets, beads, at: -10, state: "shut" as "shut" | "open" | "home", taps: 0, gap: new Spring(0, 130, 11), tilt: new Spring(LEAN, 70, 9) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap && s.state === "shut") {
      Object.assign(s, { state: "open", at: time, taps: 0 });
      s.beads.forEach((b, i) => Object.assign(b, { out: false, go: 0.1 + (1 - (b.h.y + 1.4) / 1.5) * 0.75 + (i % 5) * 0.03 }));
      hit("pop", { size: 0.95, gain: 0.7 });
      act();
    }
    const t = time - s.at;
    if (s.state === "open" && t > BACK) {
      s.state = "home";
      s.beads.forEach((b) => b.from.copy(b.p));
      whoosh(400, 1500, 0.6, 0.14);
    }
    if (s.state === "home" && t > DONE) {
      s.state = "shut";
      hit("snap", { size: 1.1, gain: 0.8 });
      s.gap.v -= reduced ? 0 : 1;
    }
    const open = s.state !== "shut" && t < DONE - 0.18;
    const gap = Math.max(-0.02, s.gap.to(open ? 1 : 0, dt));
    // the clear half tips up so that everything runs out
    const lean = s.tilt.to(open && t < BACK ? LEAN - 1.25 : LEAN, dt) + Math.sin(time * 1.1) * 0.03 * idle;
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), lean);
    const mid = MID.clone();
    mid.y += Math.sin(time * 1.5) * 0.05 * idle + gap * 0.32;
    const axis = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    s.top.position.copy(mid).addScaledVector(axis, gap * 0.42);
    s.low.position.copy(mid).addScaledVector(axis, gap * -0.42);
    s.top.quaternion.copy(q);
    s.low.quaternion.copy(q);
    const m = new THREE.Matrix4();
    const seat = new THREE.Vector3();
    s.beads.forEach((b, i) => {
      seat.copy(b.h).applyQuaternion(q).add(s.low.position);
      if (s.state === "open" && !b.out && t > b.go) {
        b.out = true;
        // it leaves by the mouth of the half, not through the wall
        b.p.copy(b.h).multiply(new THREE.Vector3(0.75, 0, 0.75)).applyQuaternion(q).add(s.low.position);
        const a = i * 2.4;
        b.v.copy(axis).multiplyScalar(0.9).add(new THREE.Vector3(Math.cos(a) * (0.15 + (i % 7) * 0.1), 0.2, Math.sin(a) * (0.15 + (i % 7) * 0.1)));
      }
      if (!b.out) b.p.copy(seat);
      else if (s.state === "open") {
        b.v.y -= 11 * dt;
        b.p.addScaledVector(b.v, dt);
        const r = Math.hypot(b.p.x, b.p.z);
        if (r > 1.55) b.v.multiplyScalar(Math.exp(-9 * dt));
        if (b.p.y < BEAD) {
          b.p.y = BEAD;
          if (b.v.y < -1.6 && s.taps < 26) {
            s.taps++;
            hit(s.taps % 3 ? "plastic" : "tick", { size: 0.55 + (i % 4) * 0.07, gain: 0.2 });
          }
          b.v.set(b.v.x * 0.7, b.v.y < -0.8 ? -b.v.y * 0.38 : 0, b.v.z * 0.7);
        }
      } else {
        const k = ease(0, 0.62, t - BACK - (i % 12) * 0.012);
        b.p.lerpVectors(b.from, seat, k);
        b.p.y += Math.sin(k * Math.PI) * lerp(0.2, 0.7, (i % 7) / 7);
        if (s.state === "shut") b.out = false;
      }
      b.set.setMatrixAt(b.n, m.makeTranslation(b.p.x, b.p.y, b.p.z));
    });
    s.sets.forEach((x) => (x.instanceMatrix.needsUpdate = true));
    s.all.rotation.y = Math.sin(time * 0.5) * 0.08 * idle + pointer.x * 0.15;
    return s.state !== "shut" || !s.gap.resting;
  },
});

export function PillCapsule(props: ToyProps) {
  return <Toy def={pillCapsule} label="Pill capsule. Tap to open it and spill its beads." {...props} />;
}
