"use client";

import * as THREE from "three";
import { box, plate, puck, rod, slab } from "./engine/geo";
import { clamp, follow, Spring } from "./engine/motion";
import { createPrint, type Draw } from "./engine/print";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const H = 3.35;
const LEAN = 0.158; // the front face slopes back this much
const LAST = 8; // seconds it runs for
const SWING = 0.42;
const bpm = (v: number) => 48 + v * 132;
const high = (v: number) => 2.3 - v * 1.35; // the weight sits higher for a slower beat

/** A four-sided case, narrower towards the top. */
const taper = (w: number, h: number, d: number, top: number, r: number) => {
  const g = box(w, h, d, r);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 - (1 - top) * (p.getY(i) / h + 0.5);
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
};
const trapezoid = (low: number, top: number, h: number) =>
  new THREE.Shape([new THREE.Vector2(-low / 2, 0), new THREE.Vector2(low / 2, 0), new THREE.Vector2(top / 2, h), new THREE.Vector2(-top / 2, h)]);

const marks: Draw = (x, w, h) => {
  x.fillStyle = "#2c2c33";
  for (let i = 0; i <= 14; i++) {
    const wide = i % 2 ? 0.2 : 0.34;
    const y = h * (0.04 + (i / 14) * 0.92);
    x.fillRect(w * 0.06, y - h * 0.006, w * wide, h * 0.012);
    x.fillRect(w * (0.94 - wide), y - h * 0.006, w * wide, h * 0.012);
  }
};

export const metronome = defineToy({
  view: { at: [0, 1.88, 0], from: [1.9, 1.15, 5.4], w: 4, h: 4.6 },
  drag: "hold",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const cream = kit.ink("cream");
    const body = kit.joint(kit.root);
    kit.add(body, box(2.62, 0.3, 2.22, 0.1), black, { at: [0, 0.27, 0] });
    for (const x of [-1, 1]) for (const z of [-0.8, 0.8]) kit.add(body, puck(0.17, 0.16, 0.05), steel, { at: [x, 0.08, z] });
    kit.add(body, taper(2.3, H, 1.9, 0.44, 0.13), main, { at: [0, 0.4 + H / 2, 0] });
    kit.add(body, box(0.86, 0.13, 0.72, 0.05), black, { at: [0, 0.4 + H + 0.02, 0] });
    // wind-up key
    kit.add(body, rod([[0.95, 1.05, 0], [1.42, 1.05, 0]], 0.05, false), steel);
    kit.add(body, plate(0.3, 0.52, 0.09, 0.14), steel, { at: [1.5, 1.05, 0], rot: [0, 0, Math.PI / 2] });

    const face = kit.joint(body, [0, 0.42, 0.952], [-LEAN, 0, 0]);
    kit.add(face, slab(trapezoid(1.46, 0.78, 2.65), 0.05, 0.015), black, { at: [0, 0.42, 0.01] });
    kit.add(face, slab(trapezoid(0.62, 0.5, 2.1), 0.03, 0.01), cream, { at: [0, 0.82, 0.03], line: false });
    createPrint(face, { w: 0.5, h: 1.9, at: [0, 1.85, 0.05], px: 160 }).show("marks", marks);
    const arm = kit.joint(face, [0, 0.62, 0.13]);
    kit.add(arm, rod([[0, 0, 0], [0, 2.72, 0]], 0.032, false), steel);
    const weight = kit.joint(arm, [0, high(0.4), 0]);
    kit.add(weight, slab(trapezoid(0.3, 0.52, 0.4), 0.17, 0.04), steel, { at: [0, -0.2, 0] });
    kit.add(weight, box(0.3, 0.06, 0.03, 0.012), main, { at: [0, 0, 0.09], line: false });
    kit.add(face, puck(0.15, 0.12, 0.04), cream, { at: [0, 0.62, 0.17], rot: [Math.PI / 2, 0, 0] });
    kit.ground(0);
    return { body, arm, weight, v: 0.4, on: false, since: 0, beat: 0, count: 0, amp: 0, grab: null as { y: number; v: number } | null, moved: false, slide: new Spring(0.4, 260, 22), rock: new Spring(0, 260, 13) };
  },
  step(s, { time, dt, reduced, idle, tap, touch, pointer, props, act }) {
    const move = reduced ? 0 : 1;
    const given = typeof props.value === "number" ? clamp(props.value) : null;
    if (given !== null) s.v = given;
    // slide the weight up or down for the tempo
    if (touch) {
      s.grab ??= { y: touch.y, v: s.v };
      if (Math.abs(touch.y - s.grab.y) > 0.12) s.moved = true;
      const v = clamp(Math.round((s.grab.v - (touch.y - s.grab.y) / 1.35) * 20) / 20);
      if (s.moved && v !== s.v) {
        if (given === null) s.v = v;
        hit("tick", { size: 1.2 - v * 0.3 });
        s.since = time;
        act(v);
      }
    } else {
      s.grab = null;
      s.moved = false;
    }
    if (tap) {
      s.on = !s.on;
      act(s.v);
      s.since = time;
      hit("latch", { size: 0.9, gain: 0.5 });
      if (s.on) Object.assign(s, { beat: 0.5, count: 0 }); // it leaves from upright
      else s.rock.v += 1.2 * move;
    }
    const phase = s.beat % 2;
    // it only stops as the arm passes upright
    if (s.on && time - s.since > LAST && Math.abs((phase % 1) - 0.5) < 0.08) s.on = false;
    if (s.on) {
      s.beat += (dt * bpm(s.v)) / 60;
      if (Math.floor(s.beat) > s.count) {
        s.count = Math.floor(s.beat);
        const first = s.count % 4 === 1;
        hit("wood", { size: s.count % 2 ? 0.78 : 0.92, gain: 0.95 });
        if (first) hit("bell", { size: 0.75, gain: 0.1 });
        s.rock.v += (s.count % 2 ? -1 : 1) * 0.5 * move;
      }
    }
    s.amp = follow(s.amp, s.on ? 1 : 0, s.on ? 9 : 4, dt);
    if (!s.on && s.amp > 0.01) s.beat += (dt * bpm(s.v)) / 60;
    s.arm.rotation.z = Math.cos(s.beat * Math.PI) * SWING * s.amp * (reduced ? 0.4 : 1) + Math.sin(time * 1.2) * 0.012 * idle * (1 - s.amp);
    s.weight.position.y = high(s.slide.to(s.v, dt));
    s.body.rotation.set(0, Math.sin(time * 0.5) * 0.05 * idle + pointer.x * 0.12, s.rock.to(0, dt) * 0.02);
    return s.on || s.amp > 0.01 || !s.slide.resting || !s.rock.resting;
  },
  stop(s) {
    s.on = false;
  },
});

export function Metronome(props: ToyProps) {
  return <Toy def={metronome} label="Metronome. Tap to start or stop, drag the weight for the tempo." {...props} />;
}
