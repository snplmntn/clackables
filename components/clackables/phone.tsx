"use client";

import * as THREE from "three";
import { donut, pill, puck, slab } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { ease, Spring } from "./engine/motion";
import { cover, createPrint, picture, words, type Draw } from "./engine/print";
import { blip, hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const W = 1.86;
const H = 3.74;
const T = 0.28;
const SCREEN = { w: W - 0.22, h: H - 0.22 };
const NOTE = 2.6; // seconds a message stays up
const FACE: Vec3 = [Math.PI / 2, 0, 0];

/** An upright panel with round corners, facing +Z. */
function panel(w: number, h: number, d: number, r: number, bevel: number) {
  const [x, y] = [w / 2 - r, h / 2 - r];
  const q = Math.PI / 2;
  return slab(new THREE.Shape().absarc(x, -y, r, -q, 0, false).absarc(x, y, r, 0, q, false).absarc(-x, y, r, q, q * 2, false).absarc(-x, -y, r, q * 2, q * 3, false) as THREE.Shape, d, bevel);
}

// what it shows until the page gives it a picture: a savings app
const app: Draw = (x, w, h) => {
  const u = w / 100;
  const family = getComputedStyle(document.body).fontFamily;
  const bar = (c: string, a: number, b: number, l: number, t: number, r = 2) => {
    x.fillStyle = c;
    x.beginPath();
    x.roundRect(a * u, b * u, l * u, t * u, r * u);
    x.fill();
  };
  const say = (s: string, a: number, b: number, size: number, c = "#131316", weight = 800) => {
    x.font = `${weight} ${size * u}px ${family}`;
    x.fillStyle = c;
    x.fillText(s, a * u, b * u);
  };
  x.fillStyle = "#fff4dc";
  x.fillRect(0, 0, w, h);
  say("Savings", 9, 35, 8, "#8a7850", 600);
  say("$4,820", 9, 53, 20);
  bar("#131316", 7, 63, 86, 58, 8);
  // the month, climbing
  const line = [104, 97, 100, 88, 91, 77, 80, 72];
  x.strokeStyle = "#ffc21a";
  x.lineWidth = 3 * u;
  x.lineJoin = x.lineCap = "round";
  x.beginPath();
  line.forEach((y, i) => x.lineTo((15 + i * 9.8) * u, y * u));
  x.stroke();
  x.fillStyle = "#fff4dc";
  x.beginPath();
  x.arc((15 + 7 * 9.8) * u, 72 * u, 3.6 * u, 0, 7);
  x.fill();
  ["M", "T", "W", "T", "F"].forEach((d, i) => say(d, 14 + i * 16.6, 115, 5, "#a09a8c", 600));
  [["Rent", "$900", "#ffc21a"], ["Travel", "$320", "#6fd6ae"], ["Coffee", "$48", "#ff86a8"]].forEach(([a, b, c], i) => {
    const y = 131 + i * 19;
    bar(c, 8, y, 13, 13, 4);
    say(a, 26, y + 9.3, 7.4);
    x.textAlign = "right";
    say(b, 91, y + 9.3, 7.4);
    x.textAlign = "left";
  });
  bar("#131316", 7, 192, 86, 15, 7.5);
  x.textAlign = "center";
  say("Add money", 50, 202, 7, "#fff4dc");
};
const onGlass = (page: Draw): Draw => (x, w, h) => {
  x.save();
  x.beginPath();
  x.roundRect(0, 0, w, h, w * 0.13);
  x.clip();
  page(x, w, h);
  x.restore();
};

export const phone = defineToy({
  view: { at: [0, 2.02, 0], from: [-1.7, 0.9, 5], w: 3, h: 4.35 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const body = kit.joint(kit.root, [0, 2.08, 0]);
    kit.add(body, panel(W, H, T, 0.33, 0.07), main);
    kit.add(body, panel(W - 0.13, H - 0.13, 0.04, 0.27, 0.012), black, { at: [0, 0, T / 2], line: false });
    for (const [side, y, l] of [[1, 0.75, 0.5], [-1, 1, 0.34], [-1, 0.55, 0.34]]) kit.add(body, pill(0.055, l), main, { at: [(side * W) / 2, y, 0] });
    // the back: two lenses and a lamp on a raised plate
    kit.add(body, panel(0.72, 1.22, 0.1, 0.24, 0.03), black, { at: [0.45, 1.12, -T / 2 - 0.02] });
    for (const y of [1.4, 0.88]) {
      kit.add(body, puck(0.22, 0.12, 0.03), steel, { at: [0.45, y, -T / 2 - 0.09], rot: FACE });
      kit.add(body, puck(0.15, 0.03, 0.01), black, { at: [0.45, y, -T / 2 - 0.15], rot: FACE, line: false });
    }
    const screen = createPrint(body, { ...SCREEN, at: [0, 0, T / 2 + 0.032], px: 768 });
    kit.add(body, puck(0.062, 0.012, 0.004), black, { at: [0, H / 2 - 0.27, T / 2 + 0.045], rot: FACE, line: false });
    // the message that comes off the glass
    const note = kit.joint(body, [0, 0.98, T / 2]);
    kit.add(note, panel(2.1, 0.66, 0.12, 0.17, 0.03), kit.glow("#fff4dc"));
    kit.add(note, panel(0.34, 0.34, 0.05, 0.1, 0.015), main, { at: [-0.78, 0, 0.07] });
    kit.add(note, donut(0.075, 0.022), kit.ink("cream"), { at: [-0.78, 0, 0.1], line: false });
    const lines = [0.12, -0.13].map((y, i) => createPrint(note, { w: 1.42, h: i ? 0.2 : 0.24, at: [0.24, y, 0.078], px: 512 }));
    kit.ground(0);
    return { body, screen, note, lines, turns: 0, at: -10, told: true, spin: new Spring(0, 46, 10), pop: new Spring(0, 190, 14), tip: new Spring(0, 150, 9) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    if (tap) {
      s.at = time;
      s.told = false;
      if (!reduced) {
        s.turns++;
        whoosh(420, 1300, 0.45, 0.14);
      }
      hit("tick", { size: 1.3, gain: 0.5 });
      act();
    }
    const t = time - s.at;
    const goal = s.turns * Math.PI * 2;
    const spin = s.spin.to(goal, dt);
    if (!s.told && goal - spin < 0.35) {
      s.told = true;
      s.at = time;
      hit("pop", { size: 1.1, gain: 0.7 });
      blip(880, { gain: 0.07, dur: 0.16, delay: 0.04 });
      blip(1318, { gain: 0.06, dur: 0.24, delay: 0.14 });
      s.tip.v += reduced ? 0 : 2.4;
    }
    const img = picture(props.image);
    s.screen.show(img ? props.image! : "app", onGlass(img ? cover(img) : app));
    const [first, second = ""] = (props.text?.trim() || "Goal reached | You saved $5,000").split("|").map((a) => a.trim());
    const left = (text: string, color: string, weight: number): Draw => (x, w, h) => {
      const k = Math.min(1, w / Math.max(1, text.length * h * 0.62));
      x.save();
      x.beginPath();
      x.rect(0, 0, w, h);
      words(text, { color, weight, pad: 0.02 })(x, w * k, h);
      x.restore();
    };
    s.lines[0].show(first, left(first, "#131316", 800));
    s.lines[1].show(second, left(second, "#4a3f26", 600));
    s.lines[0].mesh.position.y = second ? 0.12 : 0;
    const up = s.pop.to(s.told && t < NOTE ? 1 : 0, dt);
    s.note.visible = up > 0.03;
    s.note.scale.setScalar(Math.max(0.01, up));
    s.note.position.set(0, 0.98 + (1 - up) * 0.5, T / 2 + 0.02 + up * 0.32);
    const tip = s.tip.to(0, dt);
    const lift = ease(0, 1, Math.sin(Math.min(Math.PI, Math.max(0, (1 - (goal - spin) / (Math.PI * 2)) * Math.PI))));
    s.body.position.y = 2.08 + Math.sin(time * 1.3) * 0.035 * idle + lift * 0.06;
    s.body.rotation.set(-0.05 - tip * 0.16 - pointer.y * 0.08, spin + Math.sin(time * 0.5) * 0.09 * idle + pointer.x * 0.22, -0.07 + tip * 0.1);
    return !s.told || t < NOTE + 0.5 || !s.tip.resting;
  },
});

export function Phone(props: ToyProps) {
  return <Toy def={phone} label="Phone. Tap to spin it and get a message." {...props} />;
}
