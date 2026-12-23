"use client";

import * as THREE from "three";
import { box, puck, rod, slab, starShape } from "./engine/geo";
import { clamp, Spring } from "./engine/motion";
import { createDots } from "./engine/particles";
import { createPrint, words, type Draw } from "./engine/print";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const W = 1.6;
const H = 1.12;
const FLIP = 0.24; // seconds a card takes to fall
const NAMES = ["DAYS", "HOURS", "MINUTES", "SECONDS"];

/** Midnight at the start of 1 January where the visitor is, or the page's own date: "2027-06-01 | Launch day". */
function target(text?: string) {
  const [date = "", title = ""] = (text ?? "").split("|").map((p) => p.trim());
  // a bare date means midnight here, not in Greenwich
  const own = date ? new Date(/^\d{4}-\d\d?-\d\d?$/.test(date) ? `${date}T00:00` : date) : null;
  if (own && !Number.isNaN(own.getTime())) return { at: own.getTime(), title: title || String(own.getFullYear()) };
  const now = new Date();
  // all through New Year's Day it stays at midnight
  const newDay = now.getMonth() === 0 && now.getDate() === 1;
  const year = now.getFullYear() + (newDay ? 0 : 1);
  return { at: new Date(year, 0, 1).getTime(), title: title || (own ? "" : date) || String(year) };
}
/** Half of a number: `top` shows its upper part, otherwise the lower. */
const half = (n: string, top: boolean): Draw => (x, w, h) => {
  const size = Math.min(h * 1.62, (w / Math.max(2, n.length)) * 1.45);
  x.font = `800 ${size}px ${getComputedStyle(document.body).fontFamily}`;
  x.fillStyle = "#fff4dc";
  x.textAlign = "center";
  x.textBaseline = "alphabetic";
  x.fillText(n, w / 2, (top ? h : 0) + size * 0.36);
};

export const newYearCountdown = defineToy({
  view: { at: [0, 2.22, 0], from: [0.9, 0.75, 6], w: 4.4, h: 4.75 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const black = kit.ink("black", 0);
    const gold = kit.ink("yellow");
    const clock = kit.joint(kit.root);
    kit.add(clock, box(3.85, 3.35, 0.85, 0.24), main, { at: [0, 1.87, 0] });
    for (const s of [1, -1]) kit.add(clock, puck(0.24, 0.24, 0.05), kit.ink("black"), { at: [s * 1.3, 0.12, 0] });
    for (const s of [1, -1]) kit.add(clock, rod([[s * 0.8, 3.45, 0], [s * 0.8, 3.75, 0]], 0.05, false), kit.ink("steel"));
    // the year stands on top
    const sign = kit.joint(clock, [0, 3.98, 0]);
    kit.add(sign, box(2.35, 0.7, 0.2, 0.09), cream);
    for (const s of [1, -1]) kit.add(sign, slab(starShape(0.32, 0.5), 0.2, 0.05), gold, { at: [s * 1.24, 0.02, 0.06], rot: [0, 0, s * 0.2] });
    const title = createPrint(sign, { w: 1.75, h: 0.56, at: [0, 0, 0.115], px: 512 });

    const units = NAMES.map((name, i) => {
      const g = kit.joint(clock, [(i % 2 ? 1 : -1) * 0.87, i < 2 ? 2.72 : 1.16, 0.43]);
      kit.add(g, box(W + 0.12, H + 0.12, 0.05, 0.02), kit.glow("#1b1b20"), { line: false });
      for (const s of [1, -1]) kit.add(g, box(W, H / 2 - 0.012, 0.05, 0.02), black, { at: [0, s * (H / 4 + 0.004), 0.04] });
      for (const s of [1, -1]) kit.add(g, puck(0.07, 0.07, 0.02), kit.ink("steel"), { at: [s * (W / 2 + 0.01), 0, 0.09], rot: [0, 0, Math.PI / 2] });
      const at = (s: number, z: number): [number, number, number] => [0, (s * H) / 4, z];
      const size = { w: W - 0.06, h: H / 2 - 0.02, px: 320 };
      const top = createPrint(g, { ...size, at: at(1, 0.071) });
      const low = createPrint(g, { ...size, at: at(-1, 0.071) });
      // the falling card: the old top on its face, the new bottom on its back
      const leaf = kit.joint(g, [0, 0, 0.082]);
      kit.add(leaf, box(W, H / 2 - 0.012, 0.018, 0.008), black, { at: [0, H / 4 + 0.004, 0] });
      const face = createPrint(leaf, { ...size, at: at(1, 0.012) });
      const back = createPrint(leaf, { ...size, at: at(1, -0.012), rot: [Math.PI, 0, 0] });
      createPrint(clock, { w: 1.3, h: 0.17, at: [(i % 2 ? 1 : -1) * 0.87, i < 2 ? 2.03 : 0.47, 0.436], px: 384 }).show(name, words(name, { color: "#fff4dc", weight: 700, pad: 0 }));
      return { top, low, leaf, face, back, now: "", next: "", t: 1, spin: 0 };
    });
    kit.ground(0);
    return { clock, sign, title, units, at: -10, done: null as boolean | null, jolt: new Spring(0, 200, 10), pop: new Spring(0, 160, 7), bits: [createDots(kit, { main: "#e0151d" }, 60, 0.22), createDots(kit, "#ffc21a", 60, 0.22), createDots(kit, "#3f8fe0", 60, 0.22)] };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const move = reduced ? 0 : 1;
    const goal = target(props.text);
    s.title.show(goal.title, words(goal.title, { weight: 800, pad: 0.06 }));
    const left = Math.max(0, Math.ceil((goal.at - Date.now()) / 1000));
    const parts = [Math.floor(left / 86400), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60].map((n) => String(n).padStart(2, "0"));
    const arrived = s.done === false && left === 0;
    s.done = left === 0;

    if (tap || arrived) {
      s.at = time;
      s.jolt.v -= 2 * move;
      s.pop.v += 4 * move;
      s.units.forEach((u, i) => (u.spin = 4 + i));
      hit("pop", { size: 1.4, gain: 0.7 });
      whoosh(500, 2200, 0.5, 0.1);
      [1, 0.8, 0.67, 0.5].forEach((size, i) => hit("bell", { size, gain: 0.24, delay: 0.12 + i * 0.14 }));
      act();
      if (!reduced)
        for (let i = 0; i < 150; i++) {
          const a = i * 2.4;
          const out = 0.5 + (i % 9) * 0.26;
          s.bits[i % 3].emit(new THREE.Vector3(Math.cos(a) * 0.9, 3.7, 0.3), new THREE.Vector3(Math.cos(a) * out, 2.2 + (i % 7) * 0.4, Math.sin(a) * out * 0.8 + 0.5), 1 + (i % 5) * 0.16);
        }
    }
    s.units.forEach((u, i) => {
      if (u.t >= 1) {
        // riffles through a few numbers after a tap, then lands on the right one
        const want = u.spin > 0 ? String((Number(parts[i]) + u.spin * 7) % 60).padStart(2, "0") : parts[i];
        if (u.spin > 0) u.spin--;
        if (!u.now || reduced) u.now = u.next = parts[i];
        else if (want !== u.now) {
          u.next = want;
          u.t = 0;
        }
      }
      if (u.t < 1) {
        const quick = u.spin > 0 ? 2.4 : 1;
        u.t = Math.min(1, u.t + (dt / FLIP) * quick);
        if (u.t >= 1) {
          u.now = u.next;
          // it only makes a sound when the visitor set it off
          if (time - s.at < 2.2) hit("tick", { size: 1.3, gain: 0.3 });
        }
      }
      u.top.show(u.next, half(u.next, true));
      u.low.show(u.now, half(u.now, false));
      u.leaf.visible = u.t < 1;
      if (u.t < 1) {
        u.face.show(u.now, half(u.now, true));
        u.back.show(u.next, half(u.next, false));
        u.leaf.rotation.x = clamp(u.t * u.t) * Math.PI;
      }
    });
    const j = s.jolt.to(0, dt);
    s.clock.scale.set(1 - j * 0.02, 1 + j * 0.035, 1 - j * 0.02);
    const p = s.pop.to(0, dt);
    s.sign.position.y = 3.98 + Math.max(-0.1, p * 0.12);
    s.sign.rotation.z = p * 0.05;
    s.clock.rotation.y = Math.sin(time * 0.45) * 0.07 * idle + pointer.x * 0.15;
    s.bits.forEach((b) => b.step(dt, 4.5));
    return true; // the seconds keep counting even with less motion
  },
});

export function NewYearCountdown(props: ToyProps) {
  return <Toy def={newYearCountdown} label="New year countdown. Tap to celebrate early." {...props} />;
}
