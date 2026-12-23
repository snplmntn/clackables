"use client";

import { ball, box, plate, puck, turned } from "./engine/geo";
import { Spring, type Vec3 } from "./engine/motion";
import { createPrint, words } from "./engine/print";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const W = 3.5;
const H = 1.5;
const UP = 1.14; // height of the pins it swings on
const ACROSS: Vec3 = [0, 0, Math.PI / 2];

export const namePlate = defineToy({
  view: { at: [0, 0.96, 0], from: [1.15, 0.95, 4.6], w: 4.65, h: 2.6 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const stand = kit.joint(kit.root);
    kit.add(stand, box(4.25, 0.2, 1.05, 0.09), black, { at: [0, 0.1, 0] });
    kit.add(stand, box(3.7, 0.05, 0.62, 0.02), steel, { at: [0, 0.21, 0], line: false });
    for (const s of [1, -1]) {
      kit.add(stand, turned([[0, 0], [0.2, 0], [0.19, 0.06], [0.085, 0.14], [0.075, UP - 0.28], [0, UP - 0.28]], 0.03, 32), steel, { at: [s * 1.95, 0.19, 0] });
      kit.add(stand, ball(0.15, 32), steel, { at: [s * 1.95, UP, 0] });
      kit.add(stand, puck(0.06, 0.24, 0.02), steel, { at: [s * 1.8, UP, 0], rot: ACROSS });
    }
    // two faces: the second is printed upside down, so it reads right once the plate has swung over
    const swing = kit.joint(kit.root, [0, UP, 0]);
    kit.add(swing, plate(W, H, 0.2, 0.2), main, { rot: [Math.PI / 2, 0, 0] });
    const faces = [1, -1].map((s) => {
      kit.add(swing, plate(W - 0.24, H - 0.24, 0.04, 0.11), black, { at: [0, 0, s * 0.1], rot: [Math.PI / 2, 0, 0] });
      return createPrint(swing, { w: W - 0.44, h: H - 0.4, at: [0, 0, s * 0.128], rot: [s > 0 ? 0 : Math.PI, 0, 0], px: 1024 });
    });
    kit.ground(0);
    return { stand, swing, faces, half: 0, over: true, turn: new Spring(0, 70, 8.5), jolt: new Spring(0, 240, 13) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    // "Name | Role"
    const [name, role] = (props.text ?? "").split("|").map((t) => t.trim());
    const said = [name || "Alex Rivera", role || (name ? "Say hello" : "Designer")];
    said.forEach((t, i) => s.faces[i].show(t, words(t, { color: i ? "#ffd98a" : "#fff4dc", weight: 700, pad: 0.1 })));
    if (tap) {
      s.half++;
      s.over = false;
      hit("latch", { gain: 0.5, size: 1.1 });
      whoosh(350, 900, 0.32, 0.13);
      act(said[s.half % 2]);
    }
    const goal = s.half * Math.PI;
    if (reduced) {
      s.turn.x = goal;
      s.turn.v = 0;
    }
    const a = s.turn.to(goal, dt);
    if (!s.over && a > goal - 0.04) {
      s.over = true;
      hit("clunk", { size: 1.15, gain: 0.8 });
      s.jolt.v += reduced ? 0 : 1.5;
    }
    const jolt = s.jolt.to(0, dt);
    s.swing.rotation.x = a - 0.06 + Math.sin(time * 1.1) * 0.025 * idle;
    kick(s.stand, jolt);
    s.swing.position.y = UP - jolt * 0.04;
    s.swing.rotation.y = s.stand.rotation.y = pointer.x * 0.12 + Math.sin(time * 0.5) * 0.03 * idle;
    return !s.turn.resting || !s.jolt.resting;
  },
});

const kick = (o: { rotation: { x: number } }, by: number) => void (o.rotation.x = by * 0.03);

export function NamePlate(props: ToyProps) {
  return <Toy def={namePlate} label="Name plate. Tap to flip it over." {...props} />;
}
