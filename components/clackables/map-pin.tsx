"use client";

import { box, puck, ring, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { Spring } from "./engine/motion";
import { createPrint, type Draw } from "./engine/print";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const FACE: Vec3 = [Math.PI / 2, 0, 0];
const PANEL = 0.98; // width of one fold of the map
const DEEP = 2.3;
const FOLD = 0.17; // how steeply the map is creased
const TIP = 0.2; // where the point lands
const LEAP = 5.4; // speed it leaves the map at
const FALL = 15;

// one street map drawn across all four folds
const street = (i: number): Draw => (x, w, h) => {
  x.translate(-i * w, 0);
  const all = w * 4;
  x.fillStyle = "#fff4dc";
  x.fillRect(0, 0, all, h);
  x.fillStyle = "#6fd6ae";
  x.beginPath();
  x.roundRect(all * 0.05, h * 0.09, all * 0.24, h * 0.3, h * 0.05);
  x.roundRect(all * 0.62, h * 0.66, all * 0.2, h * 0.24, h * 0.05);
  x.fill();
  const line = (color: string, wide: number, ...p: number[]) => {
    x.strokeStyle = color;
    x.lineWidth = wide * h;
    x.lineCap = x.lineJoin = "round";
    x.beginPath();
    for (let k = 0; k < p.length; k += 2) x.lineTo(p[k] * all, p[k + 1] * h);
    x.stroke();
  };
  line("#3f8fe0", 0.12, -0.1, 0.72, 0.2, 0.66, 0.38, 0.84, 0.55, 1.1);
  for (const p of [[-0.1, 0.5, 1.1, 0.42], [0.34, -0.1, 0.36, 1.1], [0.58, -0.1, 0.55, 1.1], [0.86, -0.1, 0.9, 1.1], [0.35, 0.2, 1.1, 0.16], [0.56, 0.6, 1.1, 0.58]]) line("#c9b994", 0.05, ...p);
  x.fillStyle = "#e3d3ae";
  for (const [a, b] of [[0.4, 0.27], [0.47, 0.27], [0.63, 0.25], [0.72, 0.25], [0.4, 0.05], [0.65, 0.04], [0.76, 0.04]]) x.fillRect(a * all, b * h, all * 0.05, h * 0.09);
};

export const mapPin = defineToy({
  view: { at: [0, 1.62, 0], from: [1.1, 1.9, 5], w: 4.65, h: 4.2 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const map = kit.joint(kit.root);
    const folds = [0, 1, 2, 3].map((i) => {
      const slope = i % 2 ? -1 : 1;
      const g = kit.joint(map, [(i - 1.5) * PANEL * Math.cos(FOLD), 0.13, 0], [0, 0, slope * FOLD]);
      kit.add(g, box(PANEL + 0.008, 0.04, DEEP, 0.012), cream);
      createPrint(g, { w: PANEL, h: DEEP - 0.05, at: [0, 0.028, 0], rot: [-Math.PI / 2, 0, 0], px: 320 }).show("map", street(i));
      return { g, slope };
    });
    const mark = kit.joint(kit.root, [0, TIP + 0.03, 0.2]);
    kit.add(mark, ring(0.2, 0.3, 0.03, 0.01), main, { line: false });
    const pin = kit.joint(kit.root);
    const body = kit.joint(pin);
    // a drop standing on its point, a little flat from front to back
    const drop: [number, number][] = [[0, 0], [0.05, 0.04]];
    for (let i = 0; i <= 22; i++) {
      const a = -0.52 + (i / 22) * (Math.PI / 2 + 0.52);
      drop.push([Math.cos(a) * 0.95, 1.95 + Math.sin(a) * 0.95]);
    }
    kit.add(body, turned(drop, 0, 64), main, { scale: [1, 1, 0.66] });
    for (const s of [1, -1]) {
      kit.add(body, ring(0.37, 0.52, 0.2, 0.05), kit.ink("steel"), { at: [0, 1.97, s * 0.57], rot: FACE });
      kit.add(body, puck(0.38, 0.1, 0.03), cream, { at: [0, 1.97, s * 0.58], rot: FACE, line: false });
    }
    kit.ground(0);
    return { pin, body, map, mark, folds, y: 0, v: 0, air: false, bounces: 0, squash: new Spring(0, 260, 12), dip: new Spring(0, 200, 9), ring: new Spring(1, 120, 12), lean: new Spring(0, 70, 6) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap && !s.air) {
      Object.assign(s, { air: true, v: reduced ? 1.4 : LEAP, bounces: 0 });
      s.squash.v += reduced ? 0 : 3;
      whoosh(400, 1500, 0.35, 0.1);
      hit("pop", { size: 1.4, gain: 0.35 });
    }
    if (s.air) {
      s.v -= FALL * dt;
      s.y += s.v * dt;
      if (s.y <= 0) {
        const speed = -s.v;
        s.y = 0;
        s.bounces++;
        hit("thud", { size: 0.75, gain: Math.min(0.8, speed * 0.13) });
        if (s.bounces === 1) {
          hit("paper", { gain: 0.3 });
          s.ring.x = 0.3;
          act();
        }
        s.squash.v -= reduced ? 0 : speed * 1.1;
        s.dip.v += reduced ? 0 : speed * 0.5;
        s.lean.v += reduced ? 0 : speed * 0.22 * (s.bounces % 2 ? 1 : -1);
        s.v = speed * 0.36;
        if (s.v < 0.7) Object.assign(s, { air: false, v: 0 });
      }
    }
    // it jumps out of the top of the picture and comes back smaller, so it is never cut off
    const k = s.squash.to(0, dt);
    s.pin.position.set(0, TIP + s.y * 0.62 + Math.max(0, Math.sin(time * 1.3)) * 0.03 * idle, 0.2);
    const far = 1 - Math.min(0.3, s.y * 0.28);
    s.body.scale.set((1 - k * 0.16) * far, (1 + k * 0.2) * far, (1 - k * 0.16) * far);
    s.body.rotation.set(0, Math.sin(time * 0.6) * 0.3 * idle + pointer.x * 0.35, s.lean.to(0, dt) * 0.14);
    const dip = s.dip.to(0, dt);
    s.folds.forEach(({ g, slope }) => (g.rotation.z = slope * (FOLD - dip * 0.12)));
    s.mark.scale.setScalar(Math.max(0.2, s.ring.to(1, dt)));
    return s.air || !s.squash.resting || !s.dip.resting || !s.lean.resting;
  },
});

export function MapPin(props: ToyProps) {
  return <Toy def={mapPin} label="Map pin. Tap to drop it." {...props} />;
}
