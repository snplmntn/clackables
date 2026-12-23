"use client";

import * as THREE from "three";
import { ball, slab } from "./engine/geo";
import { clamp, ease, Spring } from "./engine/motion";
import { createPrint, type Draw } from "./engine/print";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const H = 1.9;
const LONG = 2.62; // the part you keep
const STUB = 1.08;
const NOTCH = 0.15;
const TEAR = 0.42;
const AGAIN = 1.75; // when a new stub slides in

/** A ticket panel from x = 0 to `w`: bites out of the corners on the torn side, scallops on the far one. */
function panel(w: number, inset = 0) {
  const s = new THREE.Shape();
  const y = H / 2 - inset;
  const n = NOTCH + inset * 0.6;
  s.moveTo(inset + n, -y).lineTo(w - inset, -y);
  if (inset) s.lineTo(w - inset, y);
  else {
    const teeth = 7;
    const r = H / teeth / 2;
    for (let i = 0; i < teeth; i++) {
      const c = -y + r * (2 * i + 1);
      s.lineTo(w, c - r * 0.62).absarc(w, c, r * 0.62, -Math.PI / 2, Math.PI / 2, true);
    }
    s.lineTo(w, y);
  }
  s.lineTo(inset + n, y).absarc(inset, y, n, 0, -Math.PI / 2, true);
  s.lineTo(inset, -y + n).absarc(inset, -y, n, Math.PI / 2, 0, true);
  return s;
}

const face = (title: string, small: string): Draw => (x, w, h) => {
  const family = getComputedStyle(document.body).fontFamily;
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillStyle = "#131316";
  const line = (text: string, size: number, weight: number, y: number) => {
    x.font = `${weight} ${size}px ${family}`;
    x.font = `${weight} ${size * Math.min(1, (w * 0.94) / x.measureText(text).width)}px ${family}`;
    x.fillText(text, w / 2, y);
  };
  const two = title.split(" ");
  const mid = Math.ceil(two.length / 2);
  if (two.length > 1) {
    line(two.slice(0, mid).join(" "), h * 0.36, 900, h * (small ? 0.22 : 0.31));
    line(two.slice(mid).join(" "), h * 0.36, 900, h * (small ? 0.56 : 0.69));
  } else line(title, h * 0.5, 900, h * (small ? 0.4 : 0.52));
  if (small) line(small, h * 0.17, 700, h * 0.87);
};

const number = (text: string): Draw => (x, w, h) => {
  x.translate(w / 2, h / 2);
  x.rotate(-Math.PI / 2);
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillStyle = "#131316";
  const family = getComputedStyle(document.body).fontFamily;
  x.font = `900 ${w * 0.62}px ${family}`;
  x.font = `900 ${w * 0.62 * Math.min(1, (h * 0.9) / x.measureText(text).width)}px ${family}`;
  x.fillText(text, 0, 0);
};

export const ticket = defineToy({
  view: { at: [0, 0, 0], from: [0.35, 0.7, 5], w: 4.35, h: 3.2 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const all = kit.joint(kit.root);
    const seam = (LONG - STUB) / 2; // keeps the whole ticket centred
    const keep = kit.joint(all, [seam, 0, 0]);
    kit.add(keep, slab(panel(LONG), 0.12, 0.03).rotateY(Math.PI), main);
    kit.add(keep, slab(panel(LONG, 0.17), 0.03, 0.01).rotateY(Math.PI), cream, { at: [0, 0, 0.065], line: false });
    const title = createPrint(keep, { w: LONG - 0.62, h: H - 0.56, at: [-LONG / 2, 0, 0.09], px: 768 });
    const stub = kit.joint(all, [seam, 0, 0]);
    kit.add(stub, slab(panel(STUB), 0.12, 0.03), main);
    kit.add(stub, slab(panel(STUB, 0.17), 0.03, 0.01), cream, { at: [0, 0, 0.065], line: false });
    const seat = createPrint(stub, { w: 0.5, h: H - 0.6, at: [STUB / 2, 0, 0.09], px: 256 });
    // the perforation, printed along the seam
    for (let i = 0; i < 9; i++) kit.add(keep, ball(0.032, 12), kit.ink("black"), { at: [-0.03, (i - 4) * 0.165, 0.062], scale: [1, 1, 0.3], line: false });
    kit.ground(-1.35);
    return { all, keep, stub, seam, title, seat, at: -10, busy: false, ripped: false, joined: true, fall: new THREE.Vector3(), vel: new THREE.Vector3(), kick: new Spring(0, 140, 8) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    // "Admit one | Row 7, seat 12 | No. 0042": title, small print, stub
    const [name = "Admit one", small = "", no = "No. 0042"] = (props.text?.trim() || "Admit one | Friday, 8 pm | No. 0042").split("|").map((t) => t.trim());
    s.title.show(`${name}|${small}`, face(name, small));
    s.seat.show(no, number(no));
    if (tap && !s.busy) {
      Object.assign(s, { busy: true, ripped: false, joined: false, at: time });
      hit("paper", { size: 1.1, gain: 0.8 });
    }
    const t = (time - s.at) * (reduced ? 2.5 : 1);
    if (s.busy && !s.ripped && t > TEAR) {
      s.ripped = true;
      hit("paper", { size: 0.8 });
      hit("snap", { size: 0.8, gain: 0.35 });
      s.fall.set(0, 0, 0);
      s.vel.set(1.5, 1.7, 1);
      if (!reduced) s.kick.v = 1.9;
      act();
    }
    if (s.busy && !s.joined && t > AGAIN) {
      s.joined = true;
      whoosh(1300, 600, 0.35, 0.1);
    }
    if (s.busy && t > AGAIN + 0.5) {
      s.busy = false;
      hit("clack", { size: 0.9, gain: 0.45 });
      if (!reduced) s.kick.v = -0.9;
    }
    const pivot = s.stub;
    const y = H / 2;
    if (!s.busy) {
      pivot.position.set(s.seam, 0, 0);
      pivot.rotation.set(0, 0, 0);
    } else if (!s.ripped) {
      // hinges on the last hole at the foot as it tears from the top
      const a = -ease(0, TEAR, t) * 0.34;
      pivot.rotation.set(0, ease(0, TEAR, t) * 0.4 * (reduced ? 0 : 1), a);
      pivot.position.set(s.seam - Math.sin(a) * y * -1, -y + Math.cos(a) * y, 0);
    } else if (t < AGAIN) {
      const f = t - TEAR;
      if (!reduced) {
        s.vel.y -= 6.5 * dt;
        s.fall.addScaledVector(s.vel, dt);
      }
      pivot.position.set(s.seam + 0.32 + s.fall.x, s.fall.y, s.fall.z);
      pivot.rotation.set(f * 1.4, 0.4 + f * 2.2, -0.34 - f * 2.6);
    } else {
      const k = 1 - (1 - clamp((t - AGAIN) / 0.5)) ** 3;
      pivot.position.set(s.seam + (1 - k) * 3.4, 0, 0);
      pivot.rotation.set(0, 0, 0);
    }
    s.stub.visible = !(reduced && s.ripped && t < AGAIN);
    const k = s.kick.to(0, dt);
    s.all.position.y = Math.sin(time * 1.2) * 0.05 * idle;
    s.all.rotation.set(-0.1 - pointer.y * 0.1 + k * 0.1, Math.sin(time * 0.6) * 0.12 * idle + pointer.x * 0.2 - k * 0.12, 0.13 + k * 0.1);
    return s.busy || !s.kick.resting;
  },
});

export function Ticket(props: ToyProps) {
  return <Toy def={ticket} label="Ticket. Tap to tear off the stub." {...props} />;
}
