"use client";

import * as THREE from "three";
import { box, plate } from "./engine/geo";
import { ease, Spring } from "./engine/motion";
import { createPrint, type Draw } from "./engine/print";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const W = 3.5;
const H = 2.05;
const REST = 1.28; // height of the card's middle when it sits in the holder
const FLIP = 0.62;
const SAMPLE = "Ada Moreno | Product designer | hello@adamoreno.com | adamoreno.com";

const hsl = { h: 0, s: 0, l: 0 };

const initials = (name: string) => name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

/** Lines set left, each shrunk only if it would run off the card. */
const lines = (rows: { text: string; y: number; size: number; weight: number; color: string }[], left: number): Draw => (x, w, h) => {
  const family = getComputedStyle(document.body).fontFamily;
  x.textBaseline = "alphabetic";
  for (const r of rows) {
    x.font = `${r.weight} ${r.size * h}px ${family}`;
    const k = Math.min(1, (w * (0.95 - left)) / Math.max(1, x.measureText(r.text).width));
    x.font = `${r.weight} ${r.size * h * k}px ${family}`;
    x.fillStyle = r.color;
    x.fillText(r.text, left * w, r.y * h);
  }
};

export const businessCard = defineToy({
  view: { at: [0, 1.2, 0], from: [0.75, 0.75, 5], w: 4.3, h: 3.1 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const paper = kit.glow("#fff4dc"); // unshaded, so small type stays sharp
    const black = kit.ink("black");
    const UP: [number, number, number] = [Math.PI / 2, 0, 0];
    const stage = kit.joint(kit.root);
    // a low weighted holder with a slot
    kit.add(stage, box(2.3, 0.3, 0.36, 0.12), black, { at: [0, 0.16, 0.24] });
    kit.add(stage, box(2.3, 0.44, 0.36, 0.12), black, { at: [0, 0.23, -0.24] });
    kit.add(stage, box(2.2, 0.14, 0.4, 0.05), black, { at: [0, 0.08, 0], line: false });

    const card = kit.joint(stage, [0, REST, 0], [-0.06, 0, 0]);
    // cream stock over a coloured core, so the edge shows a stripe
    kit.add(card, plate(W, H, 0.06, 0.1), main, { rot: UP });
    for (const s of [1, -1]) kit.add(card, plate(W - 0.012, H - 0.012, 0.03, 0.1), paper, { at: [0, 0, s * 0.042], rot: UP });
    // the front carries a colour block with the initials, the back a band along the top
    kit.add(card, plate(1.02, H - 0.24, 0.02, 0.07), main, { at: [-W / 2 + 0.63, 0, 0.068], rot: UP, line: false });
    kit.add(card, plate(W - 0.24, 0.42, 0.02, 0.07), main, { at: [0, H / 2 - 0.33, -0.068], rot: UP, line: false });
    const mark = createPrint(card, { w: 0.92, h: 0.92, at: [-W / 2 + 0.63, 0, 0.082], px: 256 });
    const front = createPrint(card, { w: 2.15, h: H - 0.24, at: [0.52, 0, 0.072], px: 768 });
    const back = createPrint(card, { w: W - 0.24, h: H - 0.66, at: [0, -0.2, -0.072], rot: [0, Math.PI, 0], px: 1024 });
    const own = new THREE.Color();
    kit.tint(own, "#e0151d");
    kit.ground(0);
    return { own, stage, card, mark, front, back, turned: 0, at: -10, flying: false, dip: new Spring(0, 260, 13), sway: new Spring(0, 130, 6) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const text = props.text?.trim() || SAMPLE;
    const [name, role = "", ...rest] = text.split(/\s*[|\n]\s*/).filter(Boolean);
    const pale = s.own.getHSL(hsl).l < 0.62; // initials that read on the chosen colour
    s.mark.show(`${text}${pale}`, (x, w, h) => {
      x.fillStyle = pale ? "#fff4dc" : "#131316";
      x.textAlign = "center";
      x.textBaseline = "middle";
      x.font = `800 ${h * 0.56}px ${getComputedStyle(document.body).fontFamily}`;
      x.fillText(initials(name), w / 2, h * 0.53);
    });
    s.front.show(text, lines([
      { text: name, y: 0.5, size: 0.2, weight: 800, color: "#131316" },
      { text: role, y: 0.68, size: 0.12, weight: 600, color: "#5b4a30" },
    ], 0.04));
    const facts = rest.length ? rest : [name, role];
    const size = Math.min(0.2, 0.62 / facts.length);
    s.back.show(text, lines(facts.map((f, i) => ({ text: f, y: 0.52 + (i - (facts.length - 1) / 2) * size * 1.5 + size * 0.35, size, weight: i ? 600 : 800, color: i ? "#5b4a30" : "#131316" })), 0.05));

    if (tap && !s.flying) {
      s.flying = true;
      s.at = time;
      s.turned++;
      hit("paper", { gain: 0.5 });
      whoosh(500, 1500, 0.4, 0.12);
      act(s.turned % 2 === 1);
    }
    const t = (time - s.at) / (reduced ? 0.2 : FLIP);
    if (s.flying && t >= 1) {
      // drops back into the slot
      s.flying = false;
      hit("clack", { size: 1.2 });
      s.dip.v -= reduced ? 0 : 3;
      s.sway.v += reduced ? 0 : 1.6;
    }
    const k = s.flying ? t : 1;
    const hop = reduced ? 0 : Math.sin(Math.min(1, k) * Math.PI);
    s.card.rotation.y = Math.PI * (s.turned - 1 + (s.turned ? ease(0.08, 0.92, k) : 1));
    s.card.position.y = REST + hop * 0.42 + s.dip.to(0, dt) * 0.06;
    s.card.rotation.x = (s.turned % 2 ? 0.06 : -0.06) + s.sway.to(0, dt) * 0.1;
    s.stage.rotation.y = Math.sin(time * 0.5) * 0.09 * idle + pointer.x * 0.2;
    return s.flying || !s.dip.resting || !s.sway.resting;
  },
});

export function BusinessCard(props: ToyProps) {
  return <Toy def={businessCard} label="Business card. Tap to flip." {...props} />;
}
