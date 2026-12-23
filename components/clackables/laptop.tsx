"use client";

import { box, plate, rod } from "./engine/geo";
import { Spring } from "./engine/motion";
import { cover, createPrint, picture, type Draw } from "./engine/print";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const W = 3.5;
const D = 2.3;
const SHUT = Math.PI / 2 - 0.02; // the lid folded flat onto the keys
const OPEN = -0.3;

// what the screen shows until the page gives it a picture: a small website
const site: Draw = (x, w, h) => {
  const bar = (c: string, a: number, b: number, l: number, t: number, r = 0.02) => {
    x.fillStyle = c;
    x.beginPath();
    x.roundRect(a * w, b * h, l * w, t * h, r * w);
    x.fill();
  };
  bar("#fff4dc", 0, 0, 1, 1, 0);
  bar("#131316", 0.07, 0.09, 0.14, 0.05);
  [0.64, 0.74, 0.84].forEach((a) => bar("#c9b994", a, 0.09, 0.08, 0.05));
  bar("#131316", 0.07, 0.28, 0.46, 0.11);
  bar("#131316", 0.07, 0.43, 0.34, 0.11);
  bar("#c9b994", 0.07, 0.61, 0.4, 0.045);
  bar("#131316", 0.07, 0.74, 0.2, 0.12, 0.03);
  bar("#c9b994", 0.62, 0.28, 0.31, 0.58, 0.04);
};

export const laptop = defineToy({
  view: { at: [0, 1.12, -0.2], from: [1.5, 1.5, 4.6], w: 4.47, h: 3.7 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const base = kit.joint(kit.root, [0, 0.13, 0]);
    kit.add(base, plate(W, D, 0.17, 0.2), main);
    kit.add(base, plate(W - 0.44, 1.12, 0.03, 0.08), black, { at: [0, 0.09, -0.36], line: false });
    for (let r = 0; r < 4; r++) for (let c = 0; c < 11; c++) kit.add(base, box(0.225, 0.06, 0.21, 0.03), steel, { at: [(c - 5) * 0.265, 0.125, -0.75 + r * 0.255], line: false });
    kit.add(base, plate(1.05, 0.6, 0.02, 0.08), steel, { at: [0, 0.09, 0.66] });
    kit.add(base, rod([[-1.2, 0.07, -D / 2], [1.2, 0.07, -D / 2]], 0.08, false), black);

    const lid = kit.joint(base, [0, 0.12, -D / 2], [SHUT, 0, 0]);
    kit.add(lid, plate(W, D, 0.12, 0.2), main, { at: [0, D / 2, 0], rot: [Math.PI / 2, 0, 0] });
    kit.add(lid, plate(W - 0.14, D - 0.14, 0.03, 0.14), black, { at: [0, D / 2, 0.06], rot: [Math.PI / 2, 0, 0], line: false });
    const screen = createPrint(lid, { w: W - 0.36, h: D - 0.36, at: [0, D / 2 + 0.01, 0.085], px: 1024 });
    kit.ground(0);
    return { base, lid, screen, open: true, hinge: new Spring(SHUT, 60, 11), bump: new Spring(0, 240, 14), shut: true };
  },
  step(s, { dt, time, idle, reduced, tap, pointer, props, act }) {
    if (tap) {
      s.open = !s.open;
      act(s.open);
      if (s.open) hit("latch", { gain: 0.7 });
    }
    const img = picture(props.image);
    s.screen.show(img ? props.image! : "site", img ? cover(img) : site);
    const goal = s.open ? OPEN : SHUT;
    let a = s.hinge.to(goal, dt);
    if (a > SHUT) {
      // the lid meets the keys
      a = s.hinge.x = SHUT;
      if (!s.shut) {
        hit("clunk", { size: 1.2 });
        s.bump.v -= reduced ? 0 : 1.6;
      }
      s.hinge.v = 0;
    }
    s.shut = a > SHUT - 0.05;
    s.lid.rotation.x = a;
    s.base.position.y = 0.13 + s.bump.to(0, dt) * 0.12;
    s.base.rotation.y = Math.sin(time * 0.5) * 0.05 * idle + pointer.x * 0.14;
    return !s.hinge.resting || !s.bump.resting;
  },
});

export function Laptop(props: ToyProps) {
  return <Toy def={laptop} label="Laptop. Tap to open or close." {...props} />;
}
