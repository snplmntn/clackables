"use client";

import { ball, box, plate, puck, ring, rod, turned } from "./engine/geo";
import { Spring } from "./engine/motion";
import { createPrint, type Draw } from "./engine/print";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const FRONT: [number, number, number] = [Math.PI / 2, 0, 0];

// lamplight falling down the wall
const pool: Draw = (x, w, h) => {
  const g = x.createRadialGradient(w / 2, h * 0.12, 0, w / 2, h * 0.12, h * 0.85);
  g.addColorStop(0, "rgba(255,240,190,.85)");
  g.addColorStop(0.5, "rgba(255,232,160,.3)");
  g.addColorStop(1, "rgba(255,232,160,0)");
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(w * 0.34, 0);
  x.lineTo(w * 0.66, 0);
  x.lineTo(w, h);
  x.lineTo(0, h);
  x.fill();
};

export const lightSwitch = defineToy({
  view: { at: [0, 1.95, 0], from: [1.5, 0.75, 4.6], w: 3.9, h: 4.5 },
  drag: "turn",
  build(kit) {
    const steel = kit.ink("steel");
    const black = kit.ink("black");
    const body = kit.joint(kit.root, [0, 0, -0.1]);
    // one corner of a room, twice: lit in its own colour, and dark
    const lit = kit.joint(body);
    const dark = kit.joint(body);
    kit.add(lit, plate(3.1, 3.9, 0.24, 0.16), kit.ink("main"), { at: [0, 1.95, 0], rot: FRONT });
    kit.add(dark, plate(3.1, 3.9, 0.24, 0.16), kit.ink("#26283a"), { at: [0, 1.95, 0], rot: FRONT });
    kit.add(lit, box(3.14, 0.34, 0.34, 0.05), kit.ink("cream"), { at: [0, 0.18, 0.03] });
    kit.add(dark, box(3.14, 0.34, 0.34, 0.05), kit.ink("#6c6a78"), { at: [0, 0.18, 0.03] });
    kit.add(lit, plate(1.16, 1.56, 0.1, 0.16), kit.ink("cream"), { at: [0, 1.36, 0.17], rot: FRONT });
    kit.add(dark, plate(1.16, 1.56, 0.1, 0.16), kit.ink("#8c8993"), { at: [0, 1.36, 0.17], rot: FRONT });
    const light = createPrint(lit, { w: 2.7, h: 2.2, at: [0, 1.62, 0.128], px: 256 });
    light.show("pool", pool);

    // the wall lamp
    kit.add(body, puck(0.22, 0.1, 0.03), steel, { at: [0, 3.2, 0.16], rot: FRONT });
    kit.add(body, rod([[0, 3.2, 0.15], [0, 3.32, 0.45], [0, 3.22, 0.62]], 0.045), steel);
    kit.add(body, turned([[0, 0.24], [0.14, 0.24], [0.54, -0.16], [0.62, -0.16], [0.2, 0.34], [0, 0.36]], 0.03), black, { at: [0, 2.95, 0.62] });
    kit.add(lit, ball(0.24), kit.glow("#ffe9a0"), { at: [0, 2.83, 0.62] });
    kit.add(dark, ball(0.24), steel, { at: [0, 2.83, 0.62] });

    // the switch itself, with a pilot light to find it in the dark
    kit.add(body, ring(0.2, 0.3, 0.06, 0.02), steel, { at: [0, 1.36, 0.24], rot: FRONT });
    for (const y of [0.78, 1.94]) kit.add(body, puck(0.055, 0.04, 0.015), steel, { at: [0, y, 0.235], rot: FRONT, line: false });
    kit.add(dark, ball(0.05, 16), kit.glow("#ff8a3c"), { at: [0.38, 0.8, 0.22], line: false });
    const bat = kit.joint(body, [0, 1.36, 0.2]);
    kit.add(bat, turned([[0, 0], [0.13, 0], [0.19, 0.56], [0.12, 0.68], [0, 0.7]], 0.05), black, { rot: FRONT });
    kit.ground(0);
    return { body, lit, dark, bat, on: true, now: true, flip: new Spring(1, 520, 22), shake: new Spring(0, 300, 12) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const set = typeof props.value === "boolean" ? props.value : null;
    if (tap) {
      if (set === null) s.on = !s.on;
      hit("snap", { size: 1.25, gain: 1.2 });
      act(set === null ? s.on : !set);
    }
    if (set !== null) s.on = set;
    const x = s.flip.to(s.on ? 1 : -1, dt);
    if (x > 0 !== s.now) {
      // the light goes as the bat passes the middle
      s.now = x > 0;
      hit("clunk", { size: s.now ? 0.95 : 1.15, gain: 0.7 });
      if (!reduced) s.shake.v += s.now ? 1.2 : -1.2;
    }
    s.lit.visible = s.now;
    s.dark.visible = !s.now;
    s.bat.rotation.x = -x * 0.5;
    s.body.rotation.set(s.shake.to(0, dt) * 0.05, Math.sin(time * 0.5) * 0.04 * idle + pointer.x * 0.12 * idle, 0);
    return !s.flip.resting || !s.shake.resting;
  },
});

export function LightSwitch(props: ToyProps) {
  return <Toy def={lightSwitch} label="Light switch. Tap to turn the light on or off." {...props} />;
}
