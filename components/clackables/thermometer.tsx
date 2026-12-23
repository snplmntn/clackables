"use client";

import { ball, box, donut, pill, turned } from "./engine/geo";
import { clamp, Spring } from "./engine/motion";
import { createPrint, words } from "./engine/print";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const LOW = 1.12; // height of zero on the scale
const LONG = 2.05; // length of the scale
const STOPS = [0.35, 0.6, 0.85];

export const thermometer = defineToy({
  view: { at: [0, 2.12, 0], from: [1.1, 0.7, 5], w: 3, h: 4.6 },
  drag: "hold",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const black = kit.ink("black");
    const all = kit.joint(kit.root);
    const body = kit.joint(all, [0, 0.06, 0]);
    // the back plate, wide at the foot to hold the bulb
    kit.add(body, pill(0.82, 4.1), cream, { at: [0, 2.08, -0.1], scale: [1, 1, 0.24] });
    kit.add(body, pill(0.88, 4.22), black, { at: [0, 2.08, -0.17], scale: [1, 1, 0.2] });
    kit.add(body, ball(0.43), main, { at: [0, 0.72, 0.2] });
    kit.add(body, donut(0.45, 0.035), kit.ink("steel"), { at: [0, 0.72, 0.13], line: false });
    kit.add(body, turned([[0.15, 0], [0.15, LONG + 0.2], [0.12, LONG + 0.29], [0, LONG + 0.33]], 0.02, 28), kit.glass(), { at: [0, LOW - 0.1, 0.22], line: false });
    kit.add(body, box(0.36, LONG + 0.35, 0.05, 0.02), kit.ink("steel"), { at: [0, LOW + LONG / 2 + 0.05, 0.09], line: false });
    for (let i = 0; i <= 10; i++) {
      const long = i % 5 ? 0.15 : 0.27;
      for (const s of [1, -1]) kit.add(body, box(long, 0.045, 0.04, 0.012), black, { at: [s * (0.25 + long / 2), LOW + (i / 10) * LONG, 0.115 - (0.25 + long / 2) * 0.06], line: false });
    }
    const column = kit.joint(body, [0, 0.95, 0.22]);
    kit.add(column, turned([[0, 0], [0.105, 0], [0.105, 1], [0, 1]], 0, 24), main, { line: false });
    const top = kit.joint(body, [0, 1, 0.22]);
    kit.add(top, ball(0.105, 24), main, { line: false });
    const read = createPrint(body, { w: 0.92, h: 0.38, at: [0, 3.66, 0.115], px: 384 });
    kit.ground(0);
    return { all, body, column, top, read, v: 0.45, seen: 4, sent: 0.45, held: false, rise: new Spring(0.45, 46, 9), jolt: new Spring(0, 220, 10) };
  },
  step(s, { time, dt, idle, reduced, tap, touch, pointer, props, act }) {
    const given = typeof props.value === "number" ? clamp(props.value) : null;
    if (touch && s.held) {
      const v = Math.round(clamp((s.body.worldToLocal(touch.clone()).y - LOW) / LONG) * 50) / 50;
      if (v !== s.sent) act((s.sent = v));
      if (given === null) s.v = v;
    }
    s.held = touch !== null;
    if (tap) {
      if (given === null) s.v = STOPS.find((v) => v > s.v + 0.05) ?? STOPS[0];
      // shaken down first, so that it always has a climb to make
      s.rise.x = Math.min(s.rise.x, reduced ? 1 : 0.02);
      s.rise.v = 0;
      s.seen = Math.floor(s.rise.x * 10);
      hit("glass", { size: 1.3, gain: 0.25 });
      s.jolt.v += reduced ? 0 : 2.6;
      act((s.sent = given ?? s.v));
    }
    if (given !== null) s.v = given;
    const x = clamp(s.rise.to(s.v, dt), 0, 1.04);
    const at = Math.floor(x * 10 + 0.001);
    if (at !== s.seen) {
      s.seen = at;
      hit("tick", { size: 1.7 - at * 0.08, gain: 0.7 });
    }
    const y = LOW + x * LONG;
    s.column.scale.y = y - s.column.position.y;
    s.top.position.y = y;
    const text = props.text?.trim() || `${(34 + x * 6).toFixed(1)}°`;
    s.read.show(text, words(text, { pad: 0.04 }));
    const j = s.jolt.to(0, dt);
    s.body.position.y = 0.06 + Math.sin(time * 1.4) * 0.03 * idle + Math.max(0, j) * 0.2;
    s.body.rotation.z = -0.06 + j * 0.1 + Math.sin(time * 0.8) * 0.015 * idle;
    s.all.rotation.y = 0.12 + Math.sin(time * 0.5) * 0.1 * idle + pointer.x * 0.2;
    return !s.rise.resting || !s.jolt.resting;
  },
});

export function Thermometer(props: ToyProps) {
  return <Toy def={thermometer} label="Thermometer. Tap to take a reading, or drag to set it." {...props} />;
}
