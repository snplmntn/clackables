"use client";

import { ball, box, plate, pod, puck, ring, rod, turned } from "./engine/geo";
import { ease, follow, Spring, type Vec3 } from "./engine/motion";
import { createPrint, words } from "./engine/print";
import { blip, hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const A = 0.94; // half sizes of the head
const B = 1.22;
const C = 0.78;
const SQ = 0.72;
const HEAD = 2.62;
const Z: Vec3 = [Math.PI / 2, 0, 0];

/** The front of the head at (x, y), `grow` bigger than the shell. */
const skin = (x: number, y: number, grow: number) => {
  const p = 2 / SQ;
  const left = 1 - Math.abs(x / (A + grow)) ** p - Math.abs(y / (B + grow)) ** p;
  return (C + grow) * Math.max(0, left) ** (SQ / 2);
};
const slat = (x: number, from: number, to: number): Vec3[] =>
  Array.from({ length: 15 }, (_, i): Vec3 => {
    const y = from + ((to - from) * i) / 14;
    return [x, y, skin(x, y, 0.045)];
  });

export const microphone = defineToy({
  view: { at: [0, 1.88, 0.1], from: [1.7, 0.75, 6], w: 4.1, h: 4.85 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const base = kit.joint(kit.root);
    kit.add(base, turned([[0, 0], [1.16, 0], [1.16, 0.12], [0.5, 0.26], [0.16, 0.34], [0, 0.34]], 0.06), black);
    kit.add(base, puck(0.095, 1.1, 0.02), steel, { at: [0, 0.8, 0] });
    kit.add(base, ring(0.09, 0.17, 0.2, 0.04), black, { at: [0, 1.05, 0] });
    // the sign on the desk in front of it
    kit.add(base, box(1.72, 0.62, 0.3, 0.1), steel, { at: [0, 0.42, 0.98] });
    const sign = kit.joint(base, [0, 0.42, 1.135]);
    kit.add(sign, plate(1.52, 0.44, 0.03, 0.08), black, { rot: Z, line: false });
    const lit = kit.joint(sign, [0, 0, 0.012]);
    kit.add(lit, plate(1.5, 0.42, 0.03, 0.08), kit.glow("#ff3a2e"), { rot: Z, line: false });
    const print = createPrint(sign, { w: 1.3, h: 0.32, at: [0, 0, 0.034], px: 384 });

    const head = kit.joint(kit.root, [0, HEAD, 0]);
    kit.add(head, pod(A, B, C, SQ), main);
    kit.add(head, pod(A + 0.015, B + 0.015, C + 0.015, SQ, [1.02, 0.98]), black, { line: false });
    const glow = kit.joint(head);
    kit.add(glow, pod(A + 0.022, B + 0.022, C + 0.022, SQ, [0.98, 0.94]), kit.glow("#ffa24a"), { line: false });
    // chrome slats over the grille, with a band across the middle
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.205;
      const top = 1.02 - Math.abs(i) ** 2 * 0.016;
      kit.add(head, rod(slat(x, -top, top), 0.05), i === 0 ? main : steel);
    }
    const belt = Array.from({ length: 21 }, (_, i): Vec3 => {
      const x = -0.88 + i * 0.088;
      return [x, 0, skin(x, 0, 0.05)];
    });
    kit.add(head, rod(belt, 0.1), main);
    kit.add(head, ball(0.2, 24), steel, { at: [0, -B - 0.02, 0], scale: [1, 0.9, 1] });
    kit.add(head, puck(0.1, 0.1, 0.03), black, { at: [A - 0.02, -0.5, 0], rot: [0, 0, Math.PI / 2] });
    kit.ground(0);
    return { base, head, glow, lit, print, on: true, at: -10, count: 3, level: 0, tilt: new Spring(0, 130, 9) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const set = typeof props.value === "boolean" ? props.value : null;
    const turnOn = () => Object.assign(s, { at: time, count: 0 });
    if (set !== null && set !== s.on) {
      s.on = set;
      if (set) turnOn();
    }
    if (tap) {
      hit("snap", { size: s.on ? 1.2 : 1 });
      if (set === null) {
        s.on = !s.on;
        if (s.on) turnOn();
        else blip(523, { to: 330, dur: 0.18, gain: 0.05 });
      }
      act(set === null ? s.on : !set);
      s.tilt.v += (s.on ? 2.4 : -1.8) * (reduced ? 0 : 1);
    }
    // it counts in on two blinks, then stays lit
    const t = time - s.at;
    const beat = t < 0.8 ? t / 0.4 : 2;
    while (s.on && s.count < 3 && t >= s.count * 0.4) {
      blip(s.count < 2 ? 659 : 988, { dur: s.count < 2 ? 0.09 : 0.32, gain: 0.07 });
      s.count++;
    }
    const lit = s.on && (beat >= 2 || beat % 1 < 0.5);
    s.lit.visible = lit;
    s.glow.visible = lit;
    const text = props.text?.trim() || "ON AIR";
    s.print.show(text + lit, words(text, { color: lit ? "#ffffff" : "#8d8d98", pad: 0.02 }));
    s.level = follow(s.level, s.on ? ease(0.8, 1.2, t) : 0, 6, dt);
    const nod = s.tilt.to(0, dt);
    s.head.rotation.set(-0.06 + nod * 0.12 + pointer.y * -0.08 * idle, Math.sin(time * 0.6) * 0.07 * idle + pointer.x * 0.22, nod * 0.03);
    s.head.scale.setScalar(1 + Math.max(0, Math.sin(time * 7) * Math.sin(time * 2.3)) * 0.012 * s.level * idle);
    return (s.on && t < 1.6) || Math.abs(nod) > 0.002 || !s.tilt.resting;
  },
});

export function Microphone(props: ToyProps) {
  return <Toy def={microphone} label="Microphone. Tap to go on or off air." {...props} />;
}
