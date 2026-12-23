"use client";

import * as THREE from "three";
import { ball, donut, puck, turned } from "./engine/geo";
import { clamp, ease, lerp, seeded, Spring } from "./engine/motion";
import { createPrint, words } from "./engine/print";
import { blip, hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const R = 0.78;
const FOOT = 0.98; // where the glass starts
const TALL = 2.9;
const INNER = R - 0.09;
const FLAT: [number, number, number] = [Math.PI / 2, 0, 0];
const FILL = 1.7;
const STOPS = [0.65, 1, 0.3]; // where it goes when no page sets it
const BUBBLES = 9;

export const progressTube = defineToy({
  view: { at: [0, 2.12, 0], from: [0.7, 1.15, 5], w: 3.6, h: 5.25 },
  drag: "turn",
  build(kit) {
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const all = kit.joint(kit.root);
    kit.add(all, turned([[0, 0], [1.3, 0], [1.3, 0.18], [1.12, 0.32], [1.05, 0.84], [0, 0.84]], 0.08, 64), black);
    kit.add(all, turned([[0, 0.82], [0.95, 0.82], [0.95, 0.98], [0, 0.98]], 0.04, 64), steel);
    const label = createPrint(all, { w: 1.45, h: 0.5, at: [0, 0.57, 1.115], px: 512, curve: 1.115 });
    // the liquid is one unit tall and stretched to its level
    const liquid = kit.joint(all, [0, FOOT, 0]);
    kit.add(liquid, new THREE.CylinderGeometry(INNER, INNER, 1, 56, 1, true).translate(0, 0.5, 0), kit.ink("main"), { line: false });
    const top = kit.joint(all);
    kit.add(top, puck(INNER, 0.07, 0.025, 56), kit.ink("main"));
    const bubbles = kit.many(all, ball(1, 14), kit.ink("cream"), BUBBLES, false);
    const pane = new THREE.Mesh(new THREE.CylinderGeometry(R, R, TALL, 64, 1, true).translate(0, FOOT + TALL / 2, 0), kit.glass());
    pane.renderOrder = 5;
    all.add(pane);
    // a tick for every tenth, longer at the half
    for (let i = 1; i < 10; i++) kit.add(all, donut(R + 0.012, 0.017, i === 5 ? 0.8 : 0.45), black, { at: [0, FOOT + (TALL * i) / 10, 0], rot: [Math.PI / 2, 0, 0.42], line: false });
    const cap = kit.joint(all, [0, FOOT + TALL, 0]);
    kit.add(cap, turned([[0, -0.04], [0.95, -0.04], [0.95, 0.14], [0.74, 0.3], [0, 0.3]], 0.06, 64), steel);
    kit.add(cap, turned([[0, 0.28], [0.34, 0.28], [0.34, 0.46], [0, 0.46]], 0.06), kit.ink("main"));
    kit.add(cap, donut(0.86, 0.02), black, { rot: FLAT, at: [0, 0.18, 0], line: false });
    kit.ground(0);
    const rnd = seeded(4);
    return { all, label, liquid, top, bubbles, cap, spots: Array.from({ length: BUBBLES }, () => [rnd() * 6.28, 0.35 + rnd() * 0.25, rnd(), 0.05 + rnd() * 0.05]), stop: 0, level: STOPS[0], from: STOPS[0], at: -10, filling: false, notes: 0, slosh: new Spring(0, 70, 3.4), lid: new Spring(0, 260, 12), was: STOPS[0] };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const set = typeof props.value === "number" ? clamp(props.value) : null;
    if (tap && !s.filling) {
      if (set === null) s.stop = (s.stop + 1) % STOPS.length;
      Object.assign(s, { filling: true, at: time, from: s.level, notes: 0 });
      whoosh(900, 300, 0.35, 0.12);
      act(set ?? STOPS[s.stop]);
    }
    const goal = set ?? STOPS[s.stop];
    const t = time - s.at;
    if (s.filling) {
      // drains, then fills again to the real figure
      s.level = reduced ? goal : t < 0.4 ? s.from * (1 - ease(0, 0.38, t)) : goal * ease(0.4, FILL, t);
      if (t > 0.4 && s.notes < goal * 10 - 0.5 && s.level * 10 >= s.notes + 0.5) {
        blip(260 + s.notes * 52, { to: 330 + s.notes * 60, dur: 0.09, gain: 0.07 });
        s.notes++;
      }
      if (t > (reduced ? 0.1 : FILL)) {
        s.filling = false;
        hit(goal === 1 ? "bell" : "glass", { size: 1.1, gain: 0.45 });
        if (!reduced) s.lid.v = goal === 1 ? 5 : 1.6;
      }
    } else s.level += (goal - s.level) * (1 - Math.exp(-dt * 6));
    const moved = clamp((s.level - s.was) / Math.max(dt, 1e-3), -3, 3);
    s.was = s.level;
    if (!reduced) s.slosh.v += moved * dt * 2.4 * Math.sin(time * 7);
    const h = Math.max(0.012, s.level * TALL * 0.985);
    const tilt = s.slosh.to(0, dt) * 0.5 + Math.sin(time * 1.5) * 0.02 * idle;
    s.liquid.scale.y = h;
    s.top.position.y = FOOT + h - 0.02;
    s.top.rotation.set(tilt * 0.6, 0, tilt);
    const pct = `${Math.round(s.level * 100)}%`;
    s.label.show(pct, words(pct, { color: "#fff4dc", pad: 0.04 }));
    const m = new THREE.Matrix4();
    s.spots.forEach(([a, r, phase, size], i) => {
      // they ride up the front of the liquid and burst at the surface
      const k = (phase + time * (0.12 + size) * idle) % 1;
      const y = lerp(0.1, h - 0.1, k);
      const big = h < 0.4 ? 0.0001 : size * ease(0, 0.1, k) * (1 - ease(0.93, 1, k));
      m.makeScale(big, big, big).setPosition(Math.sin(a * 0.25 - 0.8) * INNER * r * 1.7, FOOT + y, INNER * 0.99);
      const x = m.elements[12];
      m.elements[14] = Math.sqrt(Math.max(0, INNER * INNER - x * x));
      s.bubbles.setMatrixAt(i, m);
    });
    s.bubbles.instanceMatrix.needsUpdate = true;
    s.cap.position.y = FOOT + TALL + Math.max(0, s.lid.to(0, dt)) * 0.7;
    s.all.rotation.y = Math.sin(time * 0.5) * 0.08 * idle + pointer.x * 0.2;
    return s.filling || !s.slosh.resting || !s.lid.resting;
  },
});

export function ProgressTube(props: ToyProps) {
  return <Toy def={progressTube} label="Progress tube. Tap to fill it again." {...props} />;
}
