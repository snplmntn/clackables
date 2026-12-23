"use client";

import * as THREE from "three";
import { ball, box, donut, pod, puck, rod, slab, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { clamp, ease, Spring } from "./engine/motion";
import { createPrint, type Draw } from "./engine/print";
import { hit, play, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const W = 2.5;
const LONG = 3.05;
const TOP = 3.75;
const SHUT = 0.16;
const ROLL = 0.45; // seconds to roll up
const OPEN = 0.75; // when it drops again
const ACROSS: Vec3 = [0, 0, Math.PI / 2];

const list = (title: string, names: string[], ticks: number): Draw => (x, w, h) => {
  const face = getComputedStyle(document.body).fontFamily;
  const fit = (text: string, size: number, wide: number, weight: number) => {
    x.font = `${weight} ${size}px ${face}`;
    x.font = `${weight} ${size * Math.min(1, wide / Math.max(1, x.measureText(text).width))}px ${face}`;
  };
  x.textBaseline = "middle";
  x.textAlign = "center";
  x.fillStyle = "#131316";
  fit(title, h * 0.13, w * 0.8, 800);
  x.fillText(title, w / 2, h * 0.14);
  x.fillStyle = "#c9b994";
  x.fillRect(w * 0.12, h * 0.235, w * 0.76, h * 0.008);
  const rows = Math.max(4, names.length);
  const step = (h * 0.645) / rows;
  x.textAlign = "left";
  names.forEach((name, i) => {
    const y = h * 0.27 + step * (i + 0.5);
    const box = Math.min(step * 0.56, h * 0.09);
    x.lineWidth = h * 0.011;
    x.strokeStyle = "#131316";
    x.strokeRect(w * 0.13, y - box / 2, box, box);
    x.fillStyle = "#131316";
    fit(name, Math.min(step * 0.66, h * 0.115), w * 0.56, 700);
    x.fillText(name, w * 0.13 + box * 1.75, y + box * 0.06);
    if (i >= ticks) return;
    x.strokeStyle = "#12834a";
    x.lineWidth = h * 0.021;
    x.lineCap = x.lineJoin = "round";
    x.beginPath();
    x.moveTo(w * 0.13 + box * 0.18, y);
    x.lineTo(w * 0.13 + box * 0.45, y + box * 0.3);
    x.lineTo(w * 0.13 + box * 1.12, y - box * 0.55);
    x.stroke();
  });
};

export const niceList = defineToy({
  view: { at: [0, 2.12, 0], from: [1, 0.6, 5], w: 4, h: 5 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const gold = kit.ink("yellow");
    const cream = kit.ink("cream");
    const all = kit.joint(kit.root, [0, 0, 0]);
    const roller = (parent: THREE.Group, r: number) => {
      kit.add(parent, puck(r, W + 0.24, 0.05, 40), main, { rot: ACROSS });
      for (const s of [1, -1]) {
        kit.add(parent, puck(r + 0.07, 0.1, 0.035, 40), gold, { at: [s * (W / 2 + 0.12), 0, 0], rot: ACROSS });
        kit.add(parent, turned([[0, 0], [0.09, 0], [0.08, 0.1], [0.15, 0.22], [0.1, 0.34], [0, 0.37]], 0.04, 28), gold, { at: [s * (W / 2 + 0.16), 0, 0], rot: [0, 0, s * -Math.PI / 2] });
      }
    };
    const head = kit.joint(all, [0, TOP, 0]);
    roller(head, 0.23);
    // a bow over the middle of the top roller
    for (const s of [1, -1]) {
      kit.add(head, pod(0.36, 0.2, 0.12, 0.85), gold, { at: [s * 0.36, 0.3, 0.12], rot: [0, 0, s * 0.35] });
      kit.add(head, rod([[0, 0.24, 0.2], [s * 0.2, 0.02, 0.3], [s * 0.34, -0.2, 0.3]], 0.05), gold, { scale: [1, 1, 1] });
    }
    kit.add(head, ball(0.14, 28), gold, { at: [0, 0.27, 0.18] });
    // the sheet hangs from here: its backing stretches down while the print uncovers
    const sheet = kit.joint(all, [0, TOP, 0.1]);
    kit.add(sheet, box(W, 1, 0.05, 0.02), cream, { at: [0, -0.5, 0] });
    for (const s of [1, -1]) kit.add(sheet, box(0.1, 1, 0.02, 0.006), main, { at: [s * (W / 2 - 0.12), -0.5, 0.03], line: false });
    const print = createPrint(all, { w: W - 0.4, h: LONG, at: [0, TOP - LONG / 2, 0.145], px: 768 });
    const foot = kit.joint(all);
    roller(foot, 0.2);
    const coil = kit.joint(foot);
    kit.add(coil, puck(0.2, W - 0.02, 0.02, 40), cream, { rot: ACROSS });
    for (const s of [1, -1]) kit.add(coil, donut(0.13, 0.012), kit.ink("black"), { at: [s * (W / 2 - 0.005), 0, 0], rot: [0, Math.PI / 2, 0], line: false });
    // a wax seal hangs off the lower roller
    const seal = kit.joint(foot, [0, -0.12, 0.16]);
    kit.add(seal, box(0.13, 0.4, 0.03, 0.01), gold, { at: [0, -0.15, 0] });
    const star = new THREE.Shape(Array.from({ length: 24 }, (_, i) => new THREE.Vector2(Math.cos((i / 24) * 6.2832), Math.sin((i / 24) * 6.2832)).multiplyScalar(i % 2 ? 0.25 : 0.29)));
    kit.add(seal, slab(star, 0.1, 0.04), main, { at: [0, -0.4, 0.02] });
    kit.ground(-0.16);
    const flat = print.mesh.geometry.attributes;
    return { all, sheet, print, flat, foot, coil, seal, at: -10, down: true, rolled: true, ticks: 99, open: new Spring(1, 70, 9), swing: new Spring(0, 60, 4) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    // "Ada | Ben | Cleo"
    const said = (props.text ?? "").split("|").map((n) => n.trim()).filter(Boolean).slice(0, 8);
    const names = said.length ? said : ["Ada", "Ben", "Cleo", "Dev", "Emi"];
    if (tap && s.down) {
      s.at = time;
      s.down = s.rolled = false;
      hit("paper", { gain: 0.5 });
      whoosh(700, 1800, ROLL, 0.1);
      act();
    }
    const t = time - s.at;
    if (!s.rolled) {
      s.open.x = SHUT + (1 - SHUT) * (reduced ? 0 : ease(ROLL, 0, t));
      s.open.v = 0;
      if (t > ROLL) {
        s.rolled = true;
        hit("wood", { size: 0.8, gain: 0.45 });
      }
    } else if (t < OPEN) s.open.x = SHUT;
    else {
      if (!s.down) {
        s.down = true;
        s.ticks = 0;
        hit("paper", { gain: 0.6, size: 1.2 });
        hit("wood", { size: 1.2, gain: 0.5, delay: 0.24 });
        whoosh(1500, 500, 0.35, 0.1);
        s.swing.v += reduced ? 0 : 2;
      }
      s.open.to(1, dt);
    }
    // once it hangs still, the names are ticked off
    if (s.down && s.ticks < names.length && t > OPEN + 0.75 + s.ticks * 0.2) {
      s.ticks++;
      hit("tick", { size: 1.2 - s.ticks * 0.05, gain: 0.45 });
      if (s.ticks === names.length) play("ping", { gain: 0.6, delay: 0.08 });
    }
    const shown = Math.min(s.ticks, names.length);
    s.print.show(names.join("|") + shown, list("Nice list", names, shown));
    const k = clamp(s.open.x, 0.05, 1.12);
    const drop = LONG * k;
    s.sheet.scale.y = drop;
    // the print shows only as much of its top as has come off the roll
    const part = Math.min(1, k);
    for (const i of [2, 3]) {
      s.flat.position.setY(i, LONG / 2 - LONG * part);
      s.flat.uv.setY(i, 1 - part);
    }
    s.flat.position.needsUpdate = s.flat.uv.needsUpdate = true;
    s.foot.position.set(0, TOP - drop, 0.04);
    s.foot.rotation.x = 0;
    const thick = 1.16 + (1 - part) * 0.75;
    s.coil.scale.set(1, thick, thick);
    const w = s.swing.to(0, dt);
    s.seal.rotation.z = Math.sin(time * 1.3) * 0.07 * idle + w * 0.3;
    s.all.position.y = Math.sin(time * 1.2) * 0.03 * idle;
    s.all.rotation.set(w * 0.03, Math.sin(time * 0.5) * 0.09 * idle + pointer.x * 0.18, Math.sin(time * 0.8) * 0.012 * idle);
    return !s.down || s.ticks < names.length || !s.open.resting || !s.swing.resting;
  },
});

export function NiceList(props: ToyProps) {
  return <Toy def={niceList} label="Nice list. Tap to unroll it." {...props} />;
}
