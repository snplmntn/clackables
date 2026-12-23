"use client";

import * as THREE from "three";
import { box, donut, plate, puck } from "./engine/geo";
import { ease, Spring } from "./engine/motion";
import { createPrint, type Draw } from "./engine/print";
import { blip, hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const W = 3.4;
const H = 2.14;
const TOUCH = 0.34; // seconds until the card is over the reader
const PAID = 0.95; // and until it lifts away again

/** Everything printed on the front, in one ink that reads on the card's colour. */
const front = (name: string, until: string, ink: string): Draw => (x, w, h) => {
  // a broad curve across the plastic, a shade away from its colour
  x.fillStyle = "rgba(0,0,0,.13)";
  x.beginPath();
  x.arc(w * 0.98, h * 1.12, h * 0.98, 0, 7);
  x.fill();
  x.beginPath();
  x.arc(w * 0.98, h * 1.12, h * 0.62, 0, 7);
  x.fill();
  x.fillStyle = x.strokeStyle = ink;
  x.lineCap = "round";
  x.lineWidth = h * 0.026;
  for (let i = 0; i < 4; i++) {
    x.beginPath();
    x.arc(w * 0.83, h * 0.2, h * (0.035 + i * 0.05), -0.75, 0.75);
    x.stroke();
  }
  const family = getComputedStyle(document.body).fontFamily;
  const line = (t: string, size: number, a: number, b: number, room: number, side: CanvasTextAlign = "left") => {
    x.textAlign = side;
    x.font = `700 ${size * h}px ${family}`;
    x.font = `700 ${size * h * Math.min(1, (room * w) / Math.max(1, x.measureText(t).width))}px ${family}`;
    x.fillText(t, a * w, b * h);
  };
  for (let g = 0; g < 3; g++) for (let d = 0; d < 4; d++) {
    x.beginPath();
    x.arc(w * (0.085 + g * 0.2 + d * 0.036), h * 0.655, h * 0.021, 0, 7);
    x.fill();
  }
  line("2048", 0.13, 0.67, 0.7, 0.26);
  line(name, 0.115, 0.07, 0.9, 0.62);
  line(until, 0.1, 0.93, 0.9, 0.2, "right");
};

export const creditCard = defineToy({
  view: { at: [0, 1.62, 0.1], from: [0.9, 1.35, 5], w: 4.25, h: 3.98 },
  drag: "turn",
  build(kit) {
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const stage = kit.joint(kit.root);
    // the reader: a low pad with four lamps along its front
    kit.add(stage, plate(2.9, 2, 0.34, 0.42), black, { at: [0, 0.17, 0.2] });
    kit.add(stage, plate(2.3, 1.1, 0.03, 0.24), steel, { at: [0, 0.35, 0] });
    for (let i = 0; i < 3; i++) kit.add(stage, donut(0.13 + i * 0.13, 0.026, 1.5), black, { at: [0, 0.38, 0.22], rot: [-Math.PI / 2, 0, Math.PI / 2 - 0.75], line: false });
    const lamps = [0, 1, 2, 3].map((i) => {
      const at = [(i - 1.5) * 0.36, 0.35, 0.94] as const;
      kit.add(stage, puck(0.075, 0.04, 0.01), kit.glow("#17171b"), { at, line: false });
      const on = kit.joint(stage, at);
      kit.add(on, puck(0.085, 0.06, 0.02), kit.glow("#4fe08a"), { line: false });
      return on;
    });

    const card = kit.joint(stage);
    kit.add(card, plate(W, H, 0.075, 0.16), kit.ink("main", 0.3), { rot: [Math.PI / 2, 0, 0] });
    kit.add(card, plate(W - 0.01, 0.42, 0.012, 0.01), black, { at: [0, 0.55, -0.042], rot: [Math.PI / 2, 0, 0], line: false });
    const face = createPrint(card, { w: W - 0.06, h: H - 0.06, at: [0, 0, 0.046], px: 1024 });
    // the chip, in six contacts
    kit.add(card, plate(0.56, 0.44, 0.03, 0.08), kit.ink("yellow"), { at: [-1.14, 0.34, 0.052], rot: [Math.PI / 2, 0, 0] });
    for (const y of [0.075, -0.075]) kit.add(card, box(0.54, 0.016, 0.012, 0.004), black, { at: [-1.14, 0.34 + y, 0.07], line: false });
    kit.add(card, box(0.2, 0.24, 0.014, 0.004), kit.ink("yellow"), { at: [-1.14, 0.34, 0.073] });
    const own = new THREE.Color();
    kit.tint(own, "#e0151d");
    kit.ground(0);
    return { stage, card, lamps, face, own, at: -10, paid: true, down: new Spring(0, 130, 15), nod: new Spring(0, 160, 8) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const [name = "", until = "12/29"] = (props.text?.trim() || "Ada Moreno").split("|").map((v) => v.trim());
    const pale = s.own.r * 0.21 + s.own.g * 0.72 + s.own.b * 0.07 < 0.4;
    s.face.show(name + until + pale, front(name, until, pale ? "#fff4dc" : "#131316"));
    if (tap && time - s.at > PAID) {
      Object.assign(s, { at: time, paid: false });
      whoosh(500, 1100, 0.3, 0.1);
    }
    const t = time - s.at;
    if (!s.paid && t > TOUCH) {
      s.paid = true;
      hit("plastic", { size: 1.1, gain: 0.5 });
      [0, 1].forEach((i) => blip(i ? 1319 : 988, { dur: i ? 0.22 : 0.1, gain: 0.07, delay: 0.2 + i * 0.11 }));
      s.nod.v += reduced ? 0 : 1.6;
      act();
    }
    const k = s.down.to(t < PAID ? 1 : 0, dt);
    s.lamps.forEach((l, i) => void (l.visible = t > TOUCH + i * 0.07 && t < 2));
    const loose = idle * (1 - ease(0, 1, k));
    s.card.position.set(0, 2.08 - k * 1.3 + Math.sin(time * 1.5) * 0.05 * loose, 0.1 - k * 0.3);
    s.card.rotation.set(-0.16 - k * 1.02 + s.nod.to(0, dt) * 0.06, (-0.2 + Math.sin(time * 0.6) * 0.14 * idle + pointer.x * 0.3) * (1 - k), 0.13 * (1 - k));
    s.stage.rotation.y = Math.sin(time * 0.4) * 0.05 * idle;
    return t < 2.1 || !s.down.resting || !s.nod.resting;
  },
});

export function CreditCard(props: ToyProps) {
  return <Toy def={creditCard} label="Credit card. Tap to pay." {...props} />;
}
