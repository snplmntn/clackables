"use client";

import * as THREE from "three";
import { puck, slab } from "./engine/geo";
import { ease, lerp, Spring, track } from "./engine/motion";
import { cover, createPrint, picture, words, type Draw } from "./engine/print";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const W = 4;
const H = 2.9;
const PAGE = { w: W - 0.24, h: H - 0.68 };
const LOAD = 0.9; // seconds the page takes to come in
const CLICK = 0.3; // when the cursor lands

/** An upright panel with round corners, facing +Z. */
function panel(w: number, h: number, d: number, r: number, bevel: number) {
  const [x, y] = [w / 2 - r, h / 2 - r];
  const q = Math.PI / 2;
  return slab(new THREE.Shape().absarc(x, -y, r, -q, 0, false).absarc(x, y, r, 0, q, false).absarc(-x, y, r, q, q * 2, false).absarc(-x, -y, r, q * 2, q * 3, false) as THREE.Shape, d, bevel);
}
const arrow = () => new THREE.Shape([[0, 0], [0, -1], [0.23, -0.79], [0.39, -1.16], [0.57, -1.08], [0.42, -0.72], [0.72, -0.71]].map(([x, y]) => new THREE.Vector2(x, y)));

// what it shows until the page gives it a screenshot: a small shop front
const site: Draw = (x, w, h) => {
  const bar = (c: string, a: number, b: number, l: number, t: number, r = 0.012) => {
    x.fillStyle = c;
    x.beginPath();
    x.roundRect(a * w, b * h, l * w, t * h, r * w);
    x.fill();
  };
  bar("#fff4dc", 0, 0, 1, 1, 0);
  bar("#131316", 0.06, 0.08, 0.12, 0.05);
  [0.62, 0.71, 0.8].forEach((a) => bar("#cdbd98", a, 0.085, 0.06, 0.035));
  bar("#131316", 0.89, 0.07, 0.06, 0.065, 0.02);
  bar("#131316", 0.06, 0.25, 0.4, 0.09);
  bar("#131316", 0.06, 0.37, 0.3, 0.09);
  bar("#cdbd98", 0.06, 0.52, 0.34, 0.035);
  bar("#cdbd98", 0.06, 0.58, 0.28, 0.035);
  bar("#131316", 0.06, 0.7, 0.17, 0.11, 0.03);
  bar("#ffc21a", 0.54, 0.24, 0.41, 0.57, 0.03);
  x.fillStyle = "#131316";
  x.beginPath();
  x.arc(0.745 * w, 0.525 * h, 0.17 * h, 0, 7);
  x.fill();
  x.fillStyle = "#fff4dc";
  x.beginPath();
  x.arc(0.745 * w, 0.525 * h, 0.07 * h, 0, 7);
  x.fill();
  [0.06, 0.37, 0.68].forEach((a) => bar("#e9dab5", a, 0.9, 0.27, 0.2, 0.02));
};

/** The page part way through loading: a bar runs along the top while it slides up. */
const loading = (page: Draw, p: number): Draw => (x, w, h) => {
  x.beginPath();
  x.roundRect(0, 0, w, h, w * 0.022);
  x.clip();
  x.fillStyle = "#fff4dc";
  x.fillRect(0, 0, w, h);
  x.save();
  x.translate(0, h * (1 - ease(0.45, 1, p)));
  page(x, w, h);
  x.restore();
  if (p < 1) {
    x.fillStyle = "#131316";
    x.fillRect(0, 0, w * ease(0, 0.8, p), h * 0.025);
  }
};

export const browserWindow = defineToy({
  view: { at: [0.06, 1.72, 0], from: [-1.5, 0.75, 5], w: 4.6, h: 3.6 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const cream = kit.ink("cream");
    const win = kit.joint(kit.root, [0, 1.75, 0]);
    kit.add(win, panel(W, H, 0.34, 0.24, 0.05), main);
    kit.add(win, panel(PAGE.w + 0.06, PAGE.h + 0.06, 0.06, 0.12, 0.012), black, { at: [0, -0.22, 0.16], line: false });
    [cream, kit.ink("steel"), black].forEach((ink, i) => kit.add(win, puck(0.085, 0.07, 0.02), ink, { at: [-W / 2 + 0.29 + i * 0.26, H / 2 - 0.28, 0.185], rot: [Math.PI / 2, 0, 0] }));
    kit.add(win, panel(2.7, 0.29, 0.06, 0.14, 0.02), cream, { at: [0.42, H / 2 - 0.28, 0.18] });
    const address = createPrint(win, { w: 2.2, h: 0.23, at: [0.42, H / 2 - 0.28, 0.222] });
    const page = createPrint(win, { w: PAGE.w, h: PAGE.h, at: [0, -0.22, 0.2], px: 1024 });
    const cursor = kit.joint(win, [1.15, -0.45, 0.62]);
    kit.add(cursor, slab(arrow(), 0.16, 0.03), black, { rot: [0, 0, 0.06], scale: 0.86 });
    kit.ground(0.12);
    return { win, address, page, cursor, at: -10, clicked: true, landed: true, tip: new Spring(0, 130, 10) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    if (tap) {
      s.at = time;
      s.clicked = s.landed = false;
      act();
    }
    const t = time - s.at;
    if (!s.clicked && t > CLICK) {
      s.clicked = true;
      hit("press", { size: 0.9 });
      s.tip.v += reduced ? 0 : 2.6;
    }
    const p = t < CLICK ? 1 : Math.min(1, (t - CLICK) / LOAD);
    if (!s.landed && p >= 1 && t > CLICK) {
      s.landed = true;
      hit("pop", { size: 1.15, gain: 0.5 });
      s.tip.v -= reduced ? 0 : 1;
    }
    const img = picture(props.image);
    const step = Math.round((reduced ? 1 : p) * 60) / 60;
    s.page.show(`${img ? props.image : "site"}/${step}`, loading(img ? cover(img) : site, step));
    const url = props.text?.trim() || "yoursite.com";
    s.address.show(url, words(url, { weight: 600, pad: 0.04 }));
    // the cursor goes to the button, presses, and drifts home
    const go = reduced ? 0 : track(t, [[0, 0], [CLICK - 0.06, 1], [CLICK + 0.2, 1], [CLICK + LOAD, 0]]);
    const dip = track(t, [[CLICK - 0.08, 0], [CLICK, 1], [CLICK + 0.16, 0]]);
    s.cursor.position.set(lerp(1.15, -1.32, go), lerp(-0.45, -0.72, go) + Math.sin(go * Math.PI) * 0.2, 0.62 - go * 0.14 - dip * 0.14 + Math.sin(time * 1.4) * 0.04 * idle);
    s.cursor.rotation.x = dip * -0.2;
    const tip = s.tip.to(0, dt);
    s.win.position.set(0, 1.75 + Math.sin(time * 1.2) * 0.04 * idle, -tip * 0.5);
    s.win.rotation.set(-0.04 - tip * 0.35 - pointer.y * 0.05, Math.sin(time * 0.5) * 0.05 * idle + pointer.x * 0.14 - tip * 0.4, 0);
    return t < CLICK + LOAD + 0.1 || !s.tip.resting;
  },
});

export function BrowserWindow(props: ToyProps) {
  return <Toy def={browserWindow} label="Browser window. Tap to load the page." {...props} />;
}
