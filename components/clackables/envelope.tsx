"use client";

import * as THREE from "three";
import { plate, puck, slab } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { clamp, ease, Spring } from "./engine/motion";
import { createPrint, type Draw } from "./engine/print";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const W = 3.3;
const H = 2.2;
const FLAP = 1.32; // how far the flap reaches down
const FLAT: Vec3 = [Math.PI / 2, 0, 0];

const poly = (pts: [number, number][]) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));

/** The invitation: the first line large, the rest beneath it. */
const card = (parts: string[]): Draw => (x, w, h) => {
  const family = getComputedStyle(document.body).fontFamily;
  const [title, ...rest] = parts;
  const fit = (text: string, size: number, weight: number, y: number) => {
    x.font = `${weight} ${size}px ${family}`;
    x.font = `${weight} ${size * Math.min(1, (w * 0.84) / x.measureText(text).width)}px ${family}`;
    x.fillText(text, w / 2, y);
  };
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillStyle = "#131316";
  fit(title, h * 0.26, 800, h * (rest.length ? 0.27 : 0.4));
  rest.slice(0, 2).forEach((line, i) => fit(line, h * 0.13, 600, h * (0.53 + i * 0.17)));
};

export const envelope = defineToy({
  view: { at: [0, 0, 0], from: [0.6, 0.45, 5], w: 4, h: 4 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const all = kit.joint(kit.root);
    const env = kit.joint(all);
    kit.add(env, plate(W, H, 0.06, 0.08), main, { at: [0, 0, -0.09], rot: FLAT });
    kit.add(env, plate(W - 0.2, H - 0.2, 0.02, 0.05), kit.ink("cream", 0), { at: [0, 0, -0.055], rot: FLAT, line: false });
    const note = kit.joint(env);
    kit.add(note, plate(W - 0.3, H - 0.26, 0.05, 0.06), kit.ink("cream"), { rot: FLAT });
    kit.add(note, plate(W - 0.52, H - 0.48, 0.012, 0.04), kit.ink("main", 0), { at: [0, 0, 0.022], rot: FLAT, line: false });
    kit.add(note, plate(W - 0.58, H - 0.54, 0.012, 0.03), kit.ink("cream", 0), { at: [0, 0, 0.03], rot: FLAT, line: false });
    const label = createPrint(note, { w: W - 0.64, h: H - 0.6, at: [0, 0, 0.044], px: 1024 });
    // the pocket: two side folds under one that comes up from the bottom
    const [x, y] = [W / 2, H / 2];
    for (const s of [1, -1]) kit.add(env, slab(poly(s > 0 ? [[x, -y + 0.04], [x, y - 0.04], [0.12, -0.12]] : [[-x, y - 0.04], [-x, -y + 0.04], [-0.12, -0.12]]), 0.05, 0.015), main, { at: [0, 0, 0.075] });
    kit.add(env, slab(poly([[-x + 0.04, -y], [x - 0.04, -y], [0.16, 0.06], [-0.16, 0.06]]), 0.05, 0.015), main, { at: [0, 0, 0.115] });
    const flap = kit.joint(env, [0, y - 0.02, 0.15]);
    kit.add(flap, slab(poly([[x - 0.03, 0], [-x + 0.03, 0], [-0.17, -FLAP + 0.06], [-0.06, -FLAP], [0.06, -FLAP], [0.17, -FLAP + 0.06]]), 0.05, 0.015), main);
    kit.add(flap, slab(poly([[x - 0.3, -0.07], [-x + 0.3, -0.07], [0, -FLAP + 0.18]]), 0.014, 0.004), kit.ink("cream", 0), { at: [0, 0, -0.03], line: false });
    // a pressed wax seal
    const seal = kit.joint(flap, [0, -FLAP + 0.2, 0.05]);
    kit.add(seal, puck(0.31, 0.11, 0.045, 11), kit.ink("yellow"), { rot: FLAT });
    kit.add(seal, puck(0.2, 0.05, 0.015), kit.ink("yellow"), { at: [0, 0, 0.05], rot: FLAT });
    return { all, env, note, label, flap, open: false, at: -10, moved: true, hinge: new Spring(0, 70, 10), slide: new Spring(0, 80, 10.5), low: new Spring(0, 60, 11), jolt: new Spring(0, 200, 9) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    // "You're invited | Saturday 14 June | 6 pm"
    const text = props.text?.trim() || "You're invited | Saturday, 7 pm | Bring a friend";
    s.label.show(text, card(text.split("|").map((t) => t.trim()).filter(Boolean)));
    if (tap) {
      Object.assign(s, { open: !s.open, at: time, moved: false });
      hit(s.open ? "snap" : "paper", { size: s.open ? 0.9 : 1.2, gain: 0.55 });
      s.jolt.v += reduced ? 0 : 1.2;
      act(s.open);
    }
    const t = time - s.at;
    // opening: the flap first, then the card; closing runs the other way
    if (!s.moved && t > (s.open ? 0.3 : 0.12)) {
      s.moved = true;
      hit("paper", { gain: 0.7 });
      whoosh(s.open ? 600 : 1300, s.open ? 1500 : 500, 0.3, 0.09);
    }
    const out = clamp(s.slide.to(s.open && t > 0.3 ? 1 : 0, dt), -0.02, 1.1);
    const was = s.hinge.x;
    let k = s.hinge.to(s.open ? 1 : out < 0.12 ? 0 : 1, dt);
    if (k < 0) {
      k = s.hinge.x = 0;
      if (was > 0 && s.hinge.v < -1) {
        hit("thud", { size: 0.8, gain: 0.5 });
        s.jolt.v -= reduced ? 0 : 1;
      }
      s.hinge.v = 0;
    }
    // the hinge line passes behind the card once the flap is up
    s.flap.rotation.x = -k * 3.32;
    s.flap.position.z = 0.15 - ease(0.3, 0.7, k) * 0.21;
    s.note.position.y = -0.02 + out * 1.02;
    s.note.rotation.z = Math.sin(time * 1.1) * 0.01 * idle * out;
    s.env.position.y = -s.low.to(s.open ? 0.5 : 0, dt);
    s.all.position.y = Math.sin(time * 1.2) * 0.05 * idle;
    s.all.rotation.set(-0.08 - pointer.y * 0.1, Math.sin(time * 0.6) * 0.12 * idle + pointer.x * 0.22, -0.05 + s.jolt.to(0, dt) * 0.08);
    return !s.moved || !s.hinge.resting || !s.slide.resting || !s.low.resting;
  },
});

export function Envelope(props: ToyProps) {
  return <Toy def={envelope} label="Envelope. Tap to open your invitation." {...props} />;
}
