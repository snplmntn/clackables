"use client";

import * as THREE from "three";
import { ball, box, donut, puck } from "./engine/geo";
import { clamp, Spring, type Vec3 } from "./engine/motion";
import { createDots } from "./engine/particles";
import { createPrint, type Draw } from "./engine/print";
import { hit, play } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const R = 1.2;
const WIDE = 0.98;
const CELLS = 6; // digits round one wheel; the ones at the back are repainted as it rolls
const Y = 1.5;
const X: Vec3 = [0, 0, Math.PI / 2];
const mod = (a: number, n: number) => ((a % n) + n) % n;

// digits stand along the strip, which wraps upright round the wheel
const strip = (digits: number[]): Draw => (x, w, h) => {
  x.font = `800 ${h * 1.12}px ${getComputedStyle(document.body).fontFamily}`;
  x.textAlign = "center";
  x.textBaseline = "alphabetic";
  x.lineJoin = "round";
  digits.forEach((d, i) => {
    x.save();
    x.translate(((i + 0.5) / CELLS) * w, h / 2);
    x.rotate(Math.PI / 2);
    x.lineWidth = h * 0.09;
    x.strokeStyle = "#131316";
    x.strokeText(String(d), 0, h * 0.4);
    x.fillStyle = "#fff4dc";
    x.fillText(String(d), 0, h * 0.4);
    x.restore();
  });
};
const digitsOf = (year: string) => [...year.slice(-4).padStart(4, "0")].map(Number);

export const yearNumbers = defineToy({
  view: { at: [0, 1.42, 0], from: [1.1, 0.75, 5], w: 5.35, h: 3.4 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const all = kit.joint(kit.root);
    kit.add(all, box(4.5, 0.26, 1.7, 0.12), black, { at: [0, 0.13, 0] });
    kit.add(all, box(4.1, 0.06, 1.3, 0.02), steel, { at: [0, 0.27, 0], line: false });
    for (const s of [1, -1]) {
      // a cheek at each end carries the axle
      kit.add(all, puck(0.62, 0.16, 0.05), black, { at: [s * 2.1, Y, 0], rot: X });
      kit.add(all, box(0.16, 1.4, 0.8, 0.06), black, { at: [s * 2.1, 0.8, 0] });
      kit.add(all, puck(0.3, 0.12, 0.04), steel, { at: [s * 2.2, Y, 0], rot: X });
      kit.add(all, ball(0.12), kit.ink("cream"), { at: [s * 2.26, Y, 0], scale: [0.6, 1, 1] });
    }
    const wheels = [0, 1, 2, 3].map((i) => {
      const joint = kit.joint(all, [(i - 1.5) * (WIDE + 0.03), Y, 0]);
      kit.add(joint, puck(R, WIDE, 0.07, 72), main, { rot: X });
      for (const s of [1, -1]) kit.add(joint, donut(R - 0.13, 0.05), black, { at: [s * (WIDE / 2 - 0.02), 0, 0], rot: [0, Math.PI / 2, 0], line: false });
      const print = createPrint(joint, { w: (R + 0.02) * Math.PI * 2, h: WIDE - 0.14, at: [0, 0, R + 0.02], rot: X, px: 2048, curve: R + 0.02 });
      return { joint, print, from: 0, to: 0, p: 0, notch: 0, landed: true };
    });
    kit.ground(0);
    return { all, wheels, dots: createDots(kit, "#ffc21a", 60, 0.42), at: -10, busy: false, rolled: false, year: "", now: String(new Date().getFullYear() - (new Date().getMonth() ? 0 : 1)), jolt: new Spring(0, 220, 12) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const next = props.text?.replace(/\D/g, "") || String(Number(s.now) + 1);
    const shown = s.rolled ? next : s.now;
    if (tap && !s.busy) {
      s.rolled = !s.rolled;
      s.busy = true;
      s.at = time;
      const goal = digitsOf(s.rolled ? next : s.now);
      s.wheels.forEach((w, i) => {
        w.from = mod(Math.round(w.p), 10);
        w.to = s.rolled ? w.from + mod(goal[i] - w.from, 10) + 10 : w.from - mod(w.from - goal[i], 10) - 10;
        w.landed = false;
      });
      s.year = s.rolled ? next : s.now;
      hit("latch", { size: 1.2, gain: 0.6 });
      act(s.year);
    } else if (!s.busy && s.year !== shown) {
      s.year = shown;
      digitsOf(shown).forEach((d, i) => void (s.wheels[i].p = d));
    }
    const t = time - s.at;
    s.wheels.forEach((w, i) => {
      if (!w.landed) {
        const u = reduced ? 1 : clamp((t - i * 0.08) / (1 + i * 0.32));
        w.p = w.from + (w.to - w.from) * (1 + 1.45 * (u - 1) ** 3 + 0.45 * (u - 1) ** 2);
        const notch = Math.round(w.p);
        if (notch !== w.notch && i % 2) hit("tick", { size: 1.4 - i * 0.1, gain: 0.35 });
        w.notch = notch;
        if (u >= 1) {
          w.landed = true;
          hit("clunk", { size: 1.35 - i * 0.08, gain: 0.55 });
          s.jolt.v += reduced ? 0 : 1.1;
        }
      }
      // the wheel's back cells take the digits that come round next
      const digits = Array.from({ length: CELLS }, (_, c) => mod(Math.round((w.p - c) / CELLS) * CELLS + c, 10));
      w.print.show(digits.join(), strip(digits));
      w.joint.rotation.x = ((w.p + 0.5) / CELLS - 0.5) * Math.PI * 2;
    });
    if (s.busy && s.wheels.every((w) => w.landed)) {
      s.busy = false;
      if (s.rolled) {
        hit("bell", { size: 1.1, gain: 0.45 });
        play("chime", { delay: 0.12, gain: 0.7 });
        if (!reduced)
          for (let i = 0; i < 40; i++) {
            const side = i % 2 ? 1 : -1;
            s.dots.emit(new THREE.Vector3(side * 2, 1.9, 0), new THREE.Vector3(side * (Math.random() * 1.2 - 0.9), 2 + Math.random() * 2.4, Math.random() * 2 - 0.6), 0.8 + Math.random() * 0.4);
          }
      }
    }
    const j = s.jolt.to(0, dt);
    s.all.position.y = -Math.abs(j) * 0.04;
    s.all.rotation.set(j * 0.03, Math.sin(time * 0.5) * 0.06 * idle + pointer.x * 0.16, 0);
    return s.dots.step(dt, 5) || s.busy || !s.jolt.resting;
  },
});

export function YearNumbers(props: ToyProps) {
  return <Toy def={yearNumbers} label="Year numbers. Tap to roll over to the new year." {...props} />;
}
