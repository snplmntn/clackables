"use client";

import * as THREE from "three";
import { ball, box, slab, starShape } from "./engine/geo";
import { ease, Spring } from "./engine/motion";
import { cover, createPrint, picture, type Draw } from "./engine/print";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const W = 2.35;
const H = 3.2;
const OPEN = -2.12; // how far the cover swings

// the picture inside the cover until the page gives it one: a tree in the snow at night
const night: Draw = (x, w, h) => {
  x.fillStyle = "#16324f";
  x.fillRect(0, 0, w, h);
  x.fillStyle = "#fff4dc";
  for (let i = 0; i < 46; i++) {
    x.beginPath();
    x.arc(((i * 0.618) % 1) * w, ((i * 0.377) % 1) * h * 0.86, (0.006 + (i % 3) * 0.003) * w, 0, 7);
    x.fill();
  }
  x.beginPath();
  x.arc(w * 0.76, h * 0.17, w * 0.1, 0, 7);
  x.fill();
  x.beginPath();
  x.ellipse(w * 0.35, h * 1.02, w * 0.9, h * 0.24, 0, 0, 7);
  x.fill();
  x.fillStyle = "#7a4526";
  x.fillRect(w * 0.46, h * 0.76, w * 0.08, h * 0.09);
  x.fillStyle = "#2f9e5c";
  [[0.24, 0.3, 0.17], [0.38, 0.24, 0.24], [0.55, 0.24, 0.31]].forEach(([top, tall, half]) => {
    x.beginPath();
    x.moveTo(w * 0.5, h * top);
    x.lineTo(w * (0.5 + half), h * (top + tall));
    x.lineTo(w * (0.5 - half), h * (top + tall));
    x.fill();
  });
};
/** A greeting, then any smaller lines: "Merry Christmas | from all of us". */
const letter = (parts: string[]): Draw => (x, w, h) => {
  const family = getComputedStyle(document.body).fontFamily;
  x.fillStyle = "#131316";
  x.textAlign = "center";
  x.textBaseline = "middle";
  const lay = (text: string, weight: number, most: number, rows: number) => {
    // the largest size at which it fits in `rows` lines
    for (let size = most; ; size *= 0.94) {
      x.font = `${weight} ${size}px ${family}`;
      const lines: string[] = [];
      for (const word of text.split(/\s+/)) {
        const last = lines[lines.length - 1];
        if (last !== undefined && x.measureText(`${last} ${word}`).width < w * 0.84) lines[lines.length - 1] = `${last} ${word}`;
        else lines.push(word);
      }
      if (size < 12 || (lines.length <= rows && lines.every((l) => x.measureText(l).width < w * 0.84))) return { size, lines, font: x.font };
    }
  };
  const blocks = parts.map((p, i) => lay(p, i ? 500 : 800, i ? w * 0.095 : w * 0.17, i ? 4 : 3));
  const gap = w * 0.09;
  let y = h / 2 - (blocks.reduce((n, b) => n + b.lines.length * b.size * 1.14, 0) + gap * (blocks.length - 1)) / 2;
  for (const b of blocks) {
    x.font = b.font;
    for (const l of b.lines) {
      x.fillText(l, w / 2, y + b.size * 0.57);
      y += b.size * 1.14;
    }
    y += gap;
  }
};

export const christmasCard = defineToy({
  view: { at: [0, 1.62, 0], from: [0.35, 0.9, 6], w: 4.6, h: 4.2 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const gold = kit.ink("yellow");
    const card = kit.joint(kit.root);
    const back = kit.joint(card, [0, 0, 0]);
    kit.add(back, box(W, H, 0.07, 0.025), main, { at: [W / 2, H / 2, -0.035] });
    kit.add(back, box(W - 0.16, H - 0.16, 0.03, 0.01), cream, { at: [W / 2, H / 2, 0.01], line: false });
    const words = createPrint(back, { w: W - 0.24, h: H - 0.24, at: [W / 2, H / 2, 0.034], px: 768 });

    const front = kit.joint(card, [0, 0, 0.07]);
    kit.add(front, box(W, H, 0.07, 0.025), main, { at: [W / 2, H / 2, 0.035] });
    const inside = createPrint(front, { w: W - 0.24, h: H - 0.24, at: [W / 2, H / 2, -0.012], rot: [0, Math.PI, 0], px: 640 });
    // the cover: a tree of cream tiers with a star and baubles, in a thin frame
    const face = kit.joint(front, [W / 2, H / 2, 0.07]);
    const frame = (w: number, h: number) => new THREE.Shape().moveTo(-w, -h).lineTo(w, -h).lineTo(w, h).lineTo(-w, h).lineTo(-w, -h);
    const border = frame(W / 2 - 0.12, H / 2 - 0.12);
    border.holes.push(new THREE.Path(frame(W / 2 - 0.17, H / 2 - 0.17).getPoints().reverse()));
    kit.add(face, slab(border, 0.03, 0.008), gold, { at: [0, 0, 0.005], line: false });
    [[0.98, 0.82, -0.88], [0.78, 0.74, -0.36], [0.56, 0.66, 0.12]].forEach(([w, h, y], i) => {
      const tier = new THREE.Shape().moveTo(-w * 0.82, 0.02).quadraticCurveTo(0, -0.14, w * 0.82, 0.02).quadraticCurveTo(w * 0.3, h * 0.4, 0, h).quadraticCurveTo(-w * 0.3, h * 0.4, -w * 0.82, 0.02);
      kit.add(face, slab(tier, 0.08, 0.025), cream, { at: [0, y, 0.04 + i * 0.035] });
    });
    kit.add(face, box(0.2, 0.26, 0.06, 0.02), gold, { at: [0, -1.05, 0.03] });
    kit.add(face, slab(starShape(0.27, 0.5), 0.1, 0.03), gold, { at: [0, 0.93, 0.09] });
    for (const [x, y, z] of [[-0.42, -0.76, 0.1], [0.05, -0.82, 0.1], [0.46, -0.75, 0.1], [-0.24, -0.26, 0.135], [0.26, -0.25, 0.135], [0.02, 0.2, 0.17]]) kit.add(face, ball(0.075, 16), main, { at: [x, y, z] });
    kit.ground(0);
    return { card, front, words, inside, open: false, landed: true, at: -10, hinge: new Spring(0, 55, 12), hop: new Spring(0, 170, 10) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const parts = (props.text ?? "").split("|").map((p) => p.trim()).filter(Boolean);
    const said = parts.length ? parts : ["Merry Christmas", "and a happy new year"];
    s.words.show(said.join("|"), letter(said));
    const img = picture(props.image);
    s.inside.show(img ? props.image! : "night", img ? cover(img) : night);
    const set = typeof props.value === "boolean" ? props.value : null;
    const was = s.open;
    if (tap) {
      if (set === null) s.open = !s.open;
      act(set === null ? s.open : !set);
    }
    if (set !== null) s.open = set;
    if (s.open !== was) {
      s.at = time;
      s.landed = false;
      hit("paper", { size: 1.25, gain: 0.6 });
      if (s.open) {
        whoosh(400, 1200, 0.4, 0.08);
        [1, 0.8, 0.67, 0.5].forEach((size, i) => hit("bell", { size, gain: 0.22, delay: 0.25 + i * 0.13 }));
      }
    }
    if (reduced) s.hinge.x = s.open ? 1 : 0;
    let k = s.hinge.to(s.open ? 1 : 0, dt);
    if (k < 0) {
      k = s.hinge.x = 0;
      s.hinge.v = 0;
    }
    if (!s.landed && !s.open && k < 0.02) {
      s.landed = true;
      hit("plastic", { size: 1.4, gain: 0.35 });
      s.hop.v -= reduced ? 0 : 1.2;
    }
    s.front.rotation.y = -0.1 + OPEN * k - Math.sin(time * 1.2) * 0.03 * idle * (1 - Math.min(1, k));
    // the fold moves over to the middle as the cover swings out
    const mid = ease(0, 1, k);
    s.card.position.x = -W / 2 + mid * (W / 2 - 0.32);
    s.card.position.y = Math.max(0, s.hop.to(0, dt)) * 0.3;
    s.card.position.z = mid * -0.7;
    s.card.rotation.y = 0.12 * (1 - mid) - 0.12 * mid + pointer.x * 0.15 + Math.sin(time * 0.5) * 0.04 * idle;
    return time - s.at < 1.4 || !s.hinge.resting;
  },
});

export function ChristmasCard(props: ToyProps) {
  return <Toy def={christmasCard} label="Christmas card. Tap to open it." {...props} />;
}
