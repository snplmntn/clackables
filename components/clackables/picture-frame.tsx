"use client";

import * as THREE from "three";
import { box, plate, puck, rod, slab } from "./engine/geo";
import { ease, Spring, type Vec3 } from "./engine/motion";
import { cover, createPrint, picture, type Draw } from "./engine/print";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const Z: Vec3 = [Math.PI / 2, 0, 0];
const W = 3;
const H = 3.6;
const LEAN = -0.14;
const LANDS = 0.92; // when it is back on the desk

const oval = (x: number, y: number) => new THREE.Shape().absellipse(0, 0, x, y, 0, Math.PI * 2, false, 0);
/** A border `t` wide round an opening, `out` being half its outer size. */
const border = (w: number, h: number, t: number) => {
  const s = new THREE.Shape([new THREE.Vector2(-w, -h), new THREE.Vector2(w, -h), new THREE.Vector2(w, h), new THREE.Vector2(-w, h)]);
  s.holes.push(new THREE.Path([new THREE.Vector2(-w + t, -h + t), new THREE.Vector2(-w + t, h - t), new THREE.Vector2(w - t, h - t), new THREE.Vector2(w - t, -h + t)]));
  return s;
};
const fill = (x: CanvasRenderingContext2D, c: string, path: () => void) => {
  x.fillStyle = c;
  x.beginPath();
  path();
  x.fill();
};
const PHOTOS: Draw[] = [
  // a lighthouse at dusk
  (x, w, h) => {
    fill(x, "#ffc58a", () => x.rect(0, 0, w, h));
    fill(x, "#fff0d2", () => x.arc(w * 0.3, h * 0.36, w * 0.13, 0, 7));
    fill(x, "#2f6f8f", () => x.rect(0, h * 0.64, w, h * 0.4));
    fill(x, "#fff4dc", () => (x.moveTo(w * 0.57, h * 0.3), x.lineTo(w * 0.7, h * 0.3), x.lineTo(w * 0.75, h * 0.74), x.lineTo(w * 0.52, h * 0.74)));
    fill(x, "#d9432f", () => (x.moveTo(w * 0.555, h * 0.42), x.lineTo(w * 0.715, h * 0.42), x.lineTo(w * 0.728, h * 0.54), x.lineTo(w * 0.543, h * 0.54)));
    fill(x, "#2a2438", () => (x.rect(w * 0.55, h * 0.27, w * 0.17, h * 0.03), x.rect(w * 0.59, h * 0.2, w * 0.09, h * 0.08)));
    fill(x, "#3d4a3a", () => x.ellipse(w * 0.72, h * 0.86, w * 0.42, h * 0.16, 0, 0, 7));
  },
  // a tree on a hill
  (x, w, h) => {
    fill(x, "#a8dbe6", () => x.rect(0, 0, w, h));
    for (const [a, b, r] of [[0.26, 0.27, 0.08], [0.36, 0.25, 0.1], [0.47, 0.28, 0.07]]) fill(x, "#fff4dc", () => x.arc(w * a, h * b, w * r, 0, 7));
    fill(x, "#6fae6a", () => x.ellipse(w * 0.4, h * 1.04, w * 0.9, h * 0.36, 0, 0, 7));
    fill(x, "#6b4327", () => x.rect(w * 0.55, h * 0.5, w * 0.05, h * 0.24));
    for (const [a, b, r] of [[0.5, 0.46, 0.13], [0.66, 0.46, 0.13], [0.58, 0.37, 0.15]]) fill(x, "#2f7d5c", () => x.arc(w * a, h * b, w * r, 0, 7));
  },
  // tulips in a jar
  (x, w, h) => {
    fill(x, "#f3c9c0", () => x.rect(0, 0, w, h));
    fill(x, "#8a5a44", () => x.rect(0, h * 0.8, w, h * 0.2));
    x.strokeStyle = "#2f7d5c";
    x.lineWidth = w * 0.025;
    for (const [a, b, c] of [[0.3, 0.36, "#e0412f"], [0.5, 0.26, "#ffc21a"], [0.7, 0.37, "#ff7a4a"]] as const) {
      x.beginPath();
      x.moveTo(w * a, h * b);
      x.quadraticCurveTo(w * a, h * 0.52, w * 0.5, h * 0.68);
      x.stroke();
      fill(x, c, () => (x.moveTo(w * (a - 0.08), h * (b - 0.08)), x.lineTo(w * (a - 0.035), h * (b - 0.035)), x.lineTo(w * a, h * (b - 0.09)), x.lineTo(w * (a + 0.035), h * (b - 0.035)), x.lineTo(w * (a + 0.08), h * (b - 0.08)), x.quadraticCurveTo(w * (a + 0.1), h * (b + 0.06), w * a, h * (b + 0.06)), x.quadraticCurveTo(w * (a - 0.1), h * (b + 0.06), w * (a - 0.08), h * (b - 0.08))));
    }
    fill(x, "#4d86a8", () => x.roundRect(w * 0.35, h * 0.58, w * 0.3, h * 0.28, w * 0.05));
  },
];

export const pictureFrame = defineToy({
  view: { at: [0, 1.88, -0.1], from: [1.5, 0.9, 5.6], w: 4.3, h: 4.5 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const cream = kit.ink("cream");
    const stand = kit.joint(kit.root, [0, 0.03, 0]);
    const frame = kit.joint(stand, [0, 0, 0], [LEAN, 0, 0]);
    const mid = H / 2;
    // a stepped moulding round a mount with an oval opening
    kit.add(frame, slab(border(W / 2, H / 2, 0.36), 0.3, 0.07), main, { at: [0, mid, 0] });
    kit.add(frame, slab(border(W / 2 - 0.13, H / 2 - 0.13, 0.16), 0.1, 0.04), main, { at: [0, mid, 0.17] });
    kit.add(frame, slab(border(W / 2 - 0.33, H / 2 - 0.33, 0.07), 0.2, 0.02), steel, { at: [0, mid, 0.02], line: false });
    kit.add(frame, plate(W - 0.6, H - 0.6, 0.08, 0.02), cream, { at: [0, mid, 0], rot: Z });
    kit.add(frame, slab(oval(0.98, 1.27), 0.03, 0.01), black, { at: [0, mid, 0.045], line: false });
    const print = createPrint(frame, { w: 1.88, h: 2.46, at: [0, mid, 0.068], px: 512 });
    // the back board, its clips and the strut it stands on
    kit.add(frame, plate(W - 0.3, H - 0.3, 0.08, 0.05), black, { at: [0, mid, -0.14], rot: Z });
    for (const s of [1, -1]) for (const y of [mid - 1, mid + 1]) kit.add(frame, box(0.3, 0.09, 0.05, 0.02), steel, { at: [s * 1.1, y, -0.2] });
    kit.add(frame, puck(0.12, 0.06, 0.02), steel, { at: [0, 2.6, -0.2], rot: Z });
    kit.add(stand, rod([[0, 2.55, -0.62], [0, 0.03, -1.35]], 0.075, false), black, { scale: [2.2, 1, 1] });
    kit.ground(0);
    return { stand, print, now: 0, at: -10, flip: false, landed: true, thud: new Spring(0, 260, 12) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    if (tap && s.landed) {
      Object.assign(s, { at: time, flip: true, landed: false });
      whoosh(420, 1300, 0.7, 0.16);
      hit("tick", { size: 1.4, gain: 0.4 });
    }
    const t = time - s.at;
    const k = ease(0.08, LANDS - 0.06, t);
    // the photo changes while its back is to you; several pictures are separated by |
    const mine = (props.image ?? "").split("|").map((u) => u.trim()).filter(Boolean);
    const all = Math.max(mine.length, mine.length ? 1 : PHOTOS.length);
    if (s.flip && k > 0.45) {
      s.flip = false;
      s.now++;
      act(s.now % all);
    }
    if (!s.landed && t > LANDS) {
      s.landed = true;
      hit("wood", { size: 1.2, gain: 0.8 });
      hit("thud", { size: 0.8, gain: 0.4 });
      if (!reduced) s.thud.v -= 1.8;
    }
    const src = mine[s.now % all];
    const img = picture(src);
    const draw = img ? cover(img) : PHOTOS[s.now % PHOTOS.length];
    s.print.show(img ? src : `own${s.now % PHOTOS.length}`, (x, w, h) => {
      x.save();
      x.beginPath();
      x.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, 7);
      x.clip();
      draw(x, w, h);
      x.restore();
    });
    const j = s.thud.to(0, dt);
    s.stand.position.y = 0.03 + (reduced || s.landed ? 0 : Math.sin(Math.min(1, t / LANDS) * Math.PI) * 0.22);
    s.stand.rotation.set(j * 0.05, (reduced || s.landed ? 0 : k * Math.PI * 2) + Math.sin(time * 0.5) * 0.05 * idle + pointer.x * 0.14, 0);
    s.stand.scale.y = 1 + j * 0.03;
    return !s.landed || !s.thud.resting;
  },
});

export function PictureFrame(props: ToyProps) {
  return <Toy def={pictureFrame} label="Picture frame. Tap to swap the photo." {...props} />;
}
