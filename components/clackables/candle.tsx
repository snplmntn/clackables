"use client";

import * as THREE from "three";
import { donut, pod, puck, rod, turned } from "./engine/geo";
import { clamp, follow, Spring } from "./engine/motion";
import { createDots, createFlame, createPuffs } from "./engine/particles";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const TOP = 2.42; // the wax
const WICK = 2.72;
const BLOWN = 0.32; // seconds the breath takes to win

export const candle = defineToy({
  view: { at: [0.08, 1.7, 0], from: [1.1, 1.35, 5], w: 4, h: 4.4 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const brass = kit.ink("yellow");
    const all = kit.joint(kit.root);
    // a chamber stick: a dished plate, a cup and a ring to carry it by
    kit.add(all, turned([[0, 0], [0.95, 0], [1.36, 0.2], [1.42, 0.32], [1.34, 0.34], [0.94, 0.13], [0, 0.13]], 0.05, 72), brass);
    kit.add(all, turned([[0, 0.1], [0.62, 0.1], [0.5, 0.22], [0.5, 0.42], [0.62, 0.5], [0.62, 0.58], [0.46, 0.6], [0, 0.6]], 0.05, 56), brass);
    kit.add(all, donut(0.3, 0.065), brass, { at: [1.58, 0.42, 0] });
    kit.add(all, pod(0.17, 0.05, 0.12), brass, { at: [1.52, 0.74, 0], rot: [0, 0, 0.12] });
    // the candle, with a hollow at the top and runs of wax down its side
    kit.add(all, turned([[0, 0.5], [0.45, 0.5], [0.44, TOP - 0.04], [0.38, TOP + 0.02], [0.28, TOP - 0.06], [0, TOP - 0.09]], 0.05, 56), main);
    for (const [a, long, r] of [[0.35, 0.8, 0.085], [-0.5, 0.42, 0.07], [0.95, 0.32, 0.06], [2.3, 0.7, 0.08], [-1.7, 0.95, 0.08], [3.6, 0.4, 0.07]]) {
      const [x, z] = [Math.sin(a) * 0.43, Math.cos(a) * 0.43];
      kit.add(all, rod([[x * 0.86, TOP + 0.0, z * 0.86], [x, TOP - 0.1, z], [x * 1.02, TOP - long * 0.6, z * 1.02], [x * 1.02, TOP - long, z * 1.02]], r), main);
      kit.add(all, pod(r * 1.3, r * 1.75, r * 1.3), main, { at: [x * 1.04, TOP - long, z * 1.04] });
    }
    const hot = kit.joint(all);
    kit.add(hot, puck(0.27, 0.02, 0.005, 40), kit.glow("#ffe9a6"), { at: [0, TOP - 0.055, 0], line: false });
    kit.add(all, rod([[0, TOP - 0.1, 0], [0.01, TOP + 0.14, 0], [0.04, WICK, 0]], 0.028), kit.ink("black"));
    const ember = kit.joint(all, [0.04, WICK, 0]);
    kit.add(ember, pod(0.045, 0.05, 0.045), kit.glow("#ff6a1f"));

    const flame = createFlame(kit, all, 0.2, 0.86);
    flame.joint.position.set(0.03, WICK - 0.12, 0);
    // a soft ring of light behind the flame, and one on the plate
    const halo = new THREE.MeshBasicMaterial({ color: "#ffcf4d", transparent: true, opacity: 0, depthWrite: false });
    const discs = [0.4, 0.62].map((r) => {
      const d = new THREE.Mesh(new THREE.CircleGeometry(r, 56), halo);
      d.position.set(0.03, WICK + 0.26, -0.5);
      d.renderOrder = -1;
      all.add(d);
      return d;
    });
    kit.ground(0);
    return { all, hot, ember, flame, halo, discs, smoke: createPuffs(kit, "steel", 26), sparks: createDots(kit, "#ffb52e", 30, 0.35), on: true, at: -10, burn: 1, glow: 1, shed: 0, out: true, bend: new Spring(0, 120, 7), flare: new Spring(0, 90, 7), nod: new Spring(0, 170, 9) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const set = typeof props.value === "boolean" ? props.value : null;
    const m = reduced ? 0 : 1;
    const was = s.on;
    if (tap) {
      if (set === null) s.on = !s.on;
      act(set === null ? s.on : !set);
    }
    if (set !== null) s.on = set;
    if (s.on !== was) {
      s.at = time;
      s.out = false;
      if (s.on) {
        // it catches with a spit and a flare
        hit("paper", { size: 0.8, gain: 0.5 });
        whoosh(300, 1200, 0.35, 0.2);
        s.flare.v += 9;
        if (m) for (let i = 0; i < 14; i++) s.sparks.emit(new THREE.Vector3(0.04, WICK, 0), new THREE.Vector3((Math.random() - 0.5) * 2, 0.8 + Math.random() * 1.6, (Math.random() - 0.5) * 2), 0.3 + Math.random() * 0.25);
      } else whoosh(900, 350, 0.45, 0.3);
    }
    const t = time - s.at;
    const blowing = !s.on && t < BLOWN;
    if (!s.on && !s.out && t >= BLOWN) {
      s.out = true;
      hit("pop", { size: 1.2, gain: 0.25 });
      s.nod.v += 1.4 * m;
    }
    const goal = s.on ? 1 : blowing ? 0.72 : 0;
    s.burn = follow(s.burn, goal, s.on ? 12 : blowing ? 14 : 30, dt);
    const flare = Math.max(0, s.flare.to(0, dt));
    const draught = Math.sin(time * 1.3) * Math.sin(time * 0.7) * 0.1 * idle;
    const lean = s.bend.to(blowing ? 1.15 * m : 0, dt);
    // the flame is drawn hanging down, so it is turned over
    s.flame.joint.rotation.z = Math.PI - lean * 0.95 - draught - pointer.x * 0.12;
    s.flame.burn(s.burn * (1 + flare * 0.5), reduced ? 0 : time * 0.42, 1 - lean * 0.15);
    s.glow = follow(s.glow, s.on ? 1 : blowing ? 0.5 : 0, 12, dt);
    s.halo.opacity = s.glow * 0.2;
    s.discs.forEach((d, i) => d.scale.setScalar(clamp(0.6 + s.glow * 0.4 + flare * 0.2 + Math.sin(time * 5 + i) * 0.015 * idle, 0.1, 1.4)));
    s.hot.visible = s.glow > 0.3;
    s.ember.visible = !s.on && t > BLOWN * 0.8 && t < 2.2;
    // a thread of smoke afterwards
    if (!s.on && m && t > BLOWN && t < 1.7)
      for (s.shed += dt * 13; s.shed > 1; s.shed--) s.smoke.emit(new THREE.Vector3(0.04, WICK + 0.08, 0), new THREE.Vector3(0.25 * Math.sin(t * 5), 1.1, 0), 0.07 + t * 0.04, 1.1);
    const loose = [s.smoke.step(dt), s.sparks.step(dt, 4)].some(Boolean);
    const j = s.nod.to(0, dt);
    s.all.scale.set(1 - j * 0.02, 1 + j * 0.03, 1 - j * 0.02);
    s.all.rotation.y = Math.sin(time * 0.45) * 0.08 * idle + pointer.x * 0.16;
    return loose || t < 2.3 || !s.flare.resting || !s.bend.resting;
  },
});

export function Candle(props: ToyProps) {
  return <Toy def={candle} label="Candle. Tap to blow it out or light it." {...props} />;
}
