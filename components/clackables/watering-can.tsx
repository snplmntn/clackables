"use client";

import * as THREE from "three";
import { pod, puck, rod, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { clamp, ease, follow, Spring, track } from "./engine/motion";
import { createDots } from "./engine/particles";
import { drone, hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const REST: Vec3 = [1.14, 1.32, 0];
const POT = -1.42;
const SOIL = 0.86;
const POUR = 0.55; // seconds until the water runs
const STOP = 2.35;
const SPAN = 3.1;
const PETALS = 9;

export const wateringCan = defineToy({
  view: { at: [0.16, 1.9, 0], from: [0.6, 1.2, 5], w: 5.15, h: 4.4 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const green = kit.ink("#3f9a55");
    const all = kit.joint(kit.root);
    const can = kit.joint(all, REST);
    const at = kit.joint(can, [0, -0.86, 0]);
    // a tapered body with two rolled hoops, half covered at the top
    kit.add(at, turned([[0, 0], [0.82, 0], [0.82, 0.08], [0.78, 0.14], [0.68, 1.36], [0.72, 1.42], [0.62, 1.44], [0.6, 1.2], [0, 1.2]], 0.04, 64), main);
    for (const [y, r] of [[0.34, 0.775], [1.12, 0.71]]) kit.add(at, turned([[r - 0.05, y - 0.03], [r + 0.02, y - 0.03], [r + 0.02, y + 0.03], [r - 0.05, y + 0.03]], 0.02, 64), steel);
    kit.add(at, puck(0.61, 0.02, 0.005, 48), kit.ink("#7cc8f2"), { at: [0, 1.22, 0], line: false });
    // the spout climbs out of the foot to a wide rose
    const tip = new THREE.Vector3(-1.72, 1.5, 0);
    kit.add(at, rod([[-0.6, 0.3, 0], [-0.95, 0.52, 0], [-1.35, 1.02, 0], [tip.x, tip.y, 0]], 0.115), main);
    const rose = kit.joint(at, [tip.x, tip.y, 0], [0, 0, 0.82]);
    kit.add(rose, turned([[0, -0.1], [0.12, -0.1], [0.32, 0.18], [0.32, 0.25], [0, 0.29]], 0.03, 40), steel);
    for (let i = 0; i < 12; i++) kit.add(rose, puck(0.022, 0.02, 0.004, 10), black, { at: [Math.cos(i * 2.4) * 0.075 * Math.sqrt(i + 0.4), 0.278, Math.sin(i * 2.4) * 0.075 * Math.sqrt(i + 0.4)], line: false });
    kit.add(at, rod([[-0.62, 1.12, 0], [-1.3, 1.02, 0]], 0.04, false), steel);
    // one handle over the top, one behind
    kit.add(at, rod([[-0.5, 1.4, 0], [-0.42, 1.86, 0], [0.04, 2.08, 0], [0.46, 1.86, 0], [0.62, 1.36, 0]], 0.075), black);
    kit.add(at, rod([[0.68, 1.2, 0], [1.12, 1.2, 0], [1.26, 0.8, 0], [1.05, 0.4, 0], [0.74, 0.32, 0]], 0.075), black);

    // the pot
    kit.add(all, turned([[0, 0], [0.42, 0], [0.56, 0.62], [0.66, 0.64], [0.66, 0.9], [0.56, 0.9], [0.55, 0.82], [0, 0.82]], 0.035, 48), kit.ink("#c4653a", 0), { at: [POT, 0, 0] });
    const dry = kit.joint(all, [POT, SOIL - 0.03, 0]);
    kit.add(dry, turned([[0, 0], [0.55, 0], [0.3, 0.07], [0, 0.09]], 0.04, 32), kit.ink("brown", 0), { line: false });
    const wet = kit.joint(all, [POT, SOIL - 0.027, 0]);
    kit.add(wet, turned([[0, 0], [0.55, 0], [0.3, 0.07], [0, 0.09]], 0.04, 32), kit.ink("#5e3518", 0), { line: false });
    // the plant grows as one, its leaves and flower each in their turn
    const plant = kit.joint(all, [POT, SOIL, 0]);
    const stem = kit.joint(plant);
    kit.add(stem, rod([[0, 0, 0], [0.03, 0.4, 0], [-0.02, 0.8, 0], [0, 1, 0]], 0.04), green);
    const leaves = ([[0.26, 1], [0.44, -1], [0.62, 1]] as const).map(([h, s]) => {
      const g = kit.joint(plant);
      kit.add(g, pod(0.24, 0.045, 0.11, 0.9), green, { at: [s * 0.24, 0.05, 0], rot: [0.5, 0, s * 0.4] });
      return { g, h };
    });
    const head = kit.joint(plant);
    const bloom = kit.joint(head);
    for (let i = 0; i < PETALS; i++) {
      const a = (i / PETALS) * Math.PI * 2;
      kit.add(bloom, pod(0.1, 0.19, 0.045), kit.ink("yellow"), { at: [Math.sin(a) * 0.24, Math.cos(a) * 0.24, 0], rot: [0, 0, -a] });
    }
    kit.add(bloom, pod(0.15, 0.15, 0.09), kit.ink("brown", 0), { at: [0, 0, 0.03] });
    const bud = kit.joint(head);
    kit.add(bud, pod(0.1, 0.15, 0.1), green);
    kit.ground(0);
    return { all, can, rose, plant, stem, leaves, head, bloom, bud, wet, dry, drops: createDots(kit, "#4fb0ea", 320, 0.36), sound: drone("rumble"), from: new THREE.Vector3(), at: -10, going: false, cue: 9, shed: 0, grown: 0.42, damp: 0, grow: new Spring(0.42, 40, 6), sway: new Spring(0, 60, 4), tip: new Spring(0, 70, 9) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const m = reduced ? 0 : 1;
    if (tap && !s.going) {
      Object.assign(s, { going: true, at: time, cue: 0 });
      // a full-grown plant gives way to a new sprout
      if (s.grown > 0.9) {
        s.grown = 0.3;
        hit("pop", { size: 1.1, gain: 0.35 });
      }
      hit("metal", { size: 1.7, gain: 0.2 });
      act();
    }
    const t = s.going ? time - s.at : 0;
    const pouring = s.going && t > POUR && t < STOP;
    const lean = s.tip.to(s.going ? track(t, [[0, 0], [POUR, 0.52], [STOP, 0.6], [STOP + 0.35, 0]]) : 0, dt);
    s.can.rotation.z = lean + Math.sin(time * 1.2) * 0.02 * idle * (s.going ? 0 : 1);
    s.can.position.set(REST[0] + lean * 0.2 + Math.sin(time * 9) * 0.015 * (pouring ? m : 0), REST[1] + lean * 2 + Math.sin(time * 1.4) * 0.03 * idle, 0);
    s.sound.set(pouring ? 0.2 : 0);
    if (pouring) {
      s.rose.updateWorldMatrix(true, false);
      for (s.shed += dt * (reduced ? 50 : 170); s.shed > 1; s.shed--) {
        const [a, r] = [Math.random() * 6.28, Math.sqrt(Math.random()) * 0.24];
        s.from.set(Math.cos(a) * r, 0.3, Math.sin(a) * r).applyMatrix4(s.rose.matrixWorld);
        const high = s.from.y - SOIL;
        // each drop is thrown to land inside the pot
        const fall = Math.sqrt((2 * Math.max(0.2, high)) / 7);
        const goal = new THREE.Vector3(POT + Math.cos(a) * r * 1.7, 0, Math.sin(a) * r * 1.7).applyMatrix4(s.all.matrixWorld);
        s.drops.emit(s.from, new THREE.Vector3((goal.x - s.from.x) / fall, 0, (goal.z - s.from.z) / fall), fall);
      }
    }
    if (s.going) {
      if (s.cue < 3 && t > 1.05 + s.cue * 0.42) {
        s.grown = [0.6, 0.82, 1][s.cue];
        hit("pop", { size: 1.05 - s.cue * 0.14, gain: 0.35 });
        s.sway.v += (s.cue % 2 ? -1 : 1) * 1.8 * m;
        s.cue++;
      }
      if (t > SPAN) s.going = false;
      if (s.cue === 3 && t > STOP + 0.3) {
        s.cue++;
        hit("metal", { size: 1.9, gain: 0.15 });
      }
    }
    const g = Math.max(0.05, s.grow.to(s.grown, dt));
    const tall = 1.62 * g;
    s.stem.scale.set(0.7 + g * 0.4, tall, 0.7 + g * 0.4);
    s.leaves.forEach(({ g: leaf, h }) => {
      leaf.position.set(0, tall * h, 0);
      leaf.scale.setScalar(Math.max(0.01, 0.35 + 0.8 * ease(h * 0.4, h * 0.6 + 0.4, g)));
    });
    s.head.position.y = tall;
    const open = ease(0.78, 1, g);
    s.bloom.visible = open > 0.02;
    s.bloom.scale.setScalar(Math.max(0.01, open * (1 + Math.max(0, g - 1) * 2)));
    s.bud.visible = open < 0.6;
    s.bud.scale.setScalar(clamp(0.5 + g * 0.6 - open));
    s.damp = follow(s.damp, pouring ? 1 : 0, pouring ? 6 : 0.4, dt);
    s.wet.visible = s.damp > 0.4;
    s.dry.visible = !s.wet.visible;
    s.plant.rotation.z = s.sway.to(0, dt) * 0.12 + Math.sin(time * 1.1) * 0.035 * idle + (pouring ? Math.sin(time * 23) * 0.02 * m : 0);
    s.all.rotation.y = Math.sin(time * 0.45) * 0.05 * idle + pointer.x * 0.14;
    const loose = s.drops.step(dt, 7);
    return s.going || loose || !s.grow.resting || !s.sway.resting || !s.tip.resting;
  },
  stop: (s) => s.sound.stop(),
});

export function WateringCan(props: ToyProps) {
  return <Toy def={wateringCan} label="Watering can. Tap to water the sprout." {...props} />;
}
