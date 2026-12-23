"use client";

import { box, plate, turned } from "./engine/geo";
import { ease, Spring, track } from "./engine/motion";
import { createPrint, type Draw } from "./engine/print";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const DOWN = 0.42; // when the rubber meets the paper
const UP = 0.62;
const END = 1.25;
const TOP = 0.14; // the paper's surface
const HOME = { x: 0.82, y: 1.02, z: -0.72 }; // it hovers beside its mark

const mark = (text: string, color: string): Draw => (x, w, h) => {
  const family = getComputedStyle(document.body).fontFamily;
  x.strokeStyle = x.fillStyle = color;
  x.lineCap = x.lineJoin = "round";
  x.lineWidth = w * 0.045;
  x.beginPath();
  x.roundRect(w * 0.04, h * 0.04, w * 0.92, h * 0.92, w * 0.13);
  x.stroke();
  x.lineWidth = w * 0.105;
  x.beginPath();
  x.moveTo(w * 0.29, h * 0.37);
  x.lineTo(w * 0.44, h * 0.52);
  x.lineTo(w * 0.72, h * 0.21);
  x.stroke();
  let size = h * 0.23;
  x.font = `800 ${size}px ${family}`;
  size *= Math.min(1, (w * 0.76) / x.measureText(text).width);
  x.font = `800 ${size}px ${family}`;
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillText(text, w / 2, h * 0.77);
};

export const successStamp = defineToy({
  view: { at: [0.14, 1.1, 0.1], from: [0.9, 2.8, 4.8], w: 4.3, h: 4.3 },
  drag: "turn",
  main: "mint",
  build(kit) {
    const all = kit.joint(kit.root);
    const pad = kit.joint(all);
    kit.add(pad, plate(2.7, 2.2, 0.1, 0.12), kit.ink("cream"), { at: [-0.25, 0.05, 0.4] });
    const print = createPrint(pad, { w: 1.72, h: 1.3, at: [-0.3, TOP - 0.025, 0.42], rot: [-Math.PI / 2, 0, 0.08], px: 768 });
    const stamp = kit.joint(all);
    // rubber, block, brass collar, and a turned handle that fits a palm
    kit.add(stamp, box(1.82, 0.1, 1.4, 0.03), kit.ink("black"), { at: [0, 0.05, 0] });
    kit.add(stamp, box(1.94, 0.36, 1.52, 0.1), kit.ink("main"), { at: [0, 0.27, 0] });
    kit.add(stamp, turned([[0, 0.44], [0.42, 0.44], [0.42, 0.56], [0, 0.56]], 0.04), kit.ink("steel"));
    kit.add(stamp, turned([[0, 0.55], [0.3, 0.55], [0.19, 0.8], [0.2, 1.02], [0.44, 1.26], [0.5, 1.56], [0.32, 1.84], [0, 1.9]], 0.12, 48), kit.ink("main"));
    kit.ground(0);
    return { all, pad, print, stamp, at: -10, busy: false, hitYet: true, jolt: new Spring(0, 260, 13), squash: new Spring(0, 300, 14) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const text = props.text?.trim() || "Done";
    s.print.show(text, mark(text, "#12924f"));
    if (tap && !s.busy) {
      Object.assign(s, { busy: true, hitYet: false, at: time });
      whoosh(300, 900, 0.3, 0.1);
    }
    const t = (time - s.at) / (reduced ? 0.4 : 1);
    if (s.busy && !s.hitYet && t >= DOWN) {
      s.hitYet = true;
      hit("thud", { size: 1.15 });
      hit("clunk", { size: 1.3, gain: 0.5 });
      hit("bell", { size: 0.9, gain: 0.22, delay: 0.3 });
      if (!reduced) s.jolt.v = s.squash.v = 3;
      act();
    }
    if (s.busy && t >= END) s.busy = false;
    // the old mark is gone while the stamp is on its way
    s.print.mesh.visible = s.hitYet;
    const go = s.busy ? track(t, [[0, 0], [0.24, 1], [UP, 1], [END, 0]]) : 0;
    const drop = s.busy ? track(t, [[0.24, 0], [DOWN, 1], [UP - 0.08, 1], [UP + 0.2, 0]]) : 0;
    const lift = s.busy ? ease(0, 0.24, t) * 0.3 : 0;
    const p = s.stamp.position;
    p.set(HOME.x + (-0.3 - HOME.x) * go, 0, HOME.z + (0.42 - HOME.z) * go);
    p.y = (HOME.y + lift * (1 - ease(UP, END, t)) + Math.sin(time * 1.4) * 0.05 * idle) * (1 - drop * drop) + (TOP - 0.03) * drop * drop;
    s.stamp.rotation.set(0.12 * (1 - go), 0.08 * go, -0.34 * (1 - go));
    const q = Math.max(0, s.squash.to(0, dt));
    s.stamp.scale.set(1 + q * 0.12, 1 - q * 0.35, 1 + q * 0.12);
    s.pad.position.y = Math.max(0, -s.jolt.to(0, dt)) * 0.35;
    s.all.rotation.y = Math.sin(time * 0.5) * 0.05 * idle + pointer.x * 0.12;
    return s.busy || !s.jolt.resting;
  },
});

export function SuccessStamp(props: ToyProps) {
  return <Toy def={successStamp} label="Success stamp. Tap to stamp a tick." {...props} />;
}
