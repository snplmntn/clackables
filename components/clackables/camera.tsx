"use client";

import { box, donut, plate, puck, ring, rod } from "./engine/geo";
import { clamp, ease, Spring, type Vec3 } from "./engine/motion";
import { cover, createPrint, picture, words, type Draw } from "./engine/print";
import { hit, play } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const Z: Vec3 = [Math.PI / 2, 0, 0];
const F = 0.72; // front of the upper body
const LONG = 1.75; // length of a photo
const IN = -1.3; // the photo inside the camera
const OUT = 0.32;
const fill = (x: CanvasRenderingContext2D, c: string, path: () => void) => {
  x.fillStyle = c;
  x.beginPath();
  path();
  x.fill();
};
// what it photographs when the page gives it no picture
const SHOTS: Draw[] = [
  (x, w, h) => {
    fill(x, "#8fd0e8", () => x.rect(0, 0, w, h));
    fill(x, "#fff4dc", () => x.arc(w * 0.7, h * 0.28, w * 0.13, 0, 7));
    fill(x, "#2f6f8f", () => (x.moveTo(0, h * 0.75), x.lineTo(w * 0.34, h * 0.3), x.lineTo(w * 0.72, h * 0.8), x.lineTo(0, h)));
    fill(x, "#1d4358", () => (x.moveTo(w * 0.3, h * 0.85), x.lineTo(w * 0.74, h * 0.46), x.lineTo(w * 1.1, h * 0.85)));
    fill(x, "#ffc21a", () => x.rect(0, h * 0.8, w, h * 0.2));
  },
  (x, w, h) => {
    fill(x, "#ff9a5a", () => x.rect(0, 0, w, h));
    fill(x, "#ffe08a", () => x.arc(w * 0.5, h * 0.52, w * 0.24, 0, 7));
    fill(x, "#37306b", () => x.rect(0, h * 0.62, w, h * 0.38));
    [0.68, 0.76, 0.85].forEach((y, i) => fill(x, "#ffe08a", () => x.rect(w * (0.32 + i * 0.05), h * y, w * (0.36 - i * 0.1), h * 0.025)));
  },
  (x, w, h) => {
    fill(x, "#fff0d2", () => x.rect(0, 0, w, h));
    fill(x, "#e98aa4", () => x.arc(w * 0.38, h * 0.36, w * 0.19, 0, 7));
    fill(x, "#ffc21a", () => x.arc(w * 0.64, h * 0.3, w * 0.15, 0, 7));
    [[0.4, 0.52], [0.62, 0.45]].forEach(([a, b]) => fill(x, "#2f7d5c", () => x.rect(w * a, h * b, w * 0.03, h * 0.3)));
    fill(x, "#3f6fb0", () => x.roundRect(w * 0.32, h * 0.66, w * 0.4, h * 0.34, w * 0.04));
  },
];

export const camera = defineToy({
  view: { at: [0, 1.18, 0.5], from: [1.5, 2, 5], w: 4.8, h: 4.8 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const cream = kit.ink("cream");
    const body = kit.joint(kit.root);
    // a wide foot that holds the film, and the camera set back on top of it
    kit.add(body, box(3.5, 0.95, 2.3, 0.2), cream, { at: [0, 0.5, 0.05] });
    kit.add(body, box(3.3, 1.75, 1.5, 0.24), main, { at: [0, 1.72, 0] });
    kit.add(body, box(3.34, 0.1, 1.54, 0.04), black, { at: [0, 0.99, 0] });
    kit.add(body, box(2.1, 0.13, 0.08, 0.03), black, { at: [0, 0.5, 1.2], line: false });
    kit.add(body, puck(0.76, 0.3, 0.08), black, { at: [-0.1, 1.72, F + 0.1], rot: Z });
    kit.add(body, ring(0.5, 0.66, 0.2, 0.05), steel, { at: [-0.1, 1.72, F + 0.26], rot: Z });
    kit.add(body, puck(0.52, 0.08, 0.02), black, { at: [-0.1, 1.72, F + 0.24], rot: Z, line: false });
    kit.add(body, donut(0.36, 0.035), kit.ink("#5d7f9e"), { at: [-0.1, 1.72, F + 0.285], line: false });
    kit.add(body, puck(0.22, 0.05, 0.02), kit.ink("#28486b"), { at: [-0.1, 1.72, F + 0.285], rot: Z, line: false });
    kit.add(body, puck(0.055, 0.02, 0.005), kit.glow("#ffffff"), { at: [-0.22, 1.86, F + 0.32], rot: Z, line: false });
    // flash and viewfinder
    kit.add(body, plate(0.72, 0.44, 0.1, 0.09), black, { at: [1.1, 2.2, F + 0.04], rot: Z });
    kit.add(body, plate(0.58, 0.3, 0.05, 0.05), steel, { at: [1.1, 2.2, F + 0.085], rot: Z, line: false });
    const flash = kit.joint(body, [1.1, 2.2, F + 0.1]);
    kit.add(flash, plate(0.62, 0.34, 0.05, 0.05), kit.glow("#fffbe6"), { rot: Z, line: false });
    kit.add(body, plate(0.4, 0.4, 0.1, 0.09), black, { at: [-1.25, 2.24, F + 0.04], rot: Z });
    kit.add(body, plate(0.24, 0.24, 0.05, 0.05), kit.ink("#5d7f9e"), { at: [-1.25, 2.24, F + 0.09], rot: Z, line: false });
    const button = kit.joint(body, [-1.2, 1.35, F + 0.06]);
    kit.add(button, puck(0.17, 0.16, 0.05), cream, { rot: Z });
    for (const s of [1, -1]) kit.add(body, rod([[s * 1.62, 2.1, 0], [s * 1.78, 2.1, 0]], 0.09, false), steel);

    const slot = kit.joint(body, [0, 0.5, 1.2], [0.16, 0, 0]);
    const photo = kit.joint(slot, [0, 0, OUT]);
    kit.add(photo, plate(1.6, LONG, 0.04, 0.04), kit.ink("#fffaf0", 0), { at: [0, 0, LONG / 2 - 0.4] });
    const print = createPrint(photo, { w: 1.36, h: 1.2, at: [0, 0.026, LONG / 2 - 0.5], rot: [-Math.PI / 2, 0, 0], px: 384 });
    const note = createPrint(photo, { w: 1.3, h: 0.2, at: [0, 0.026, LONG - 0.6], rot: [-Math.PI / 2, 0, 0], px: 320 });
    kit.ground(0);
    return { body, flash, button, photo, print, note, shot: 0, at: -10, fresh: true, push: new Spring(0, 600, 26), kick: new Spring(0, 220, 12) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const t = time - s.at;
    if (tap && t > 1.4) {
      s.at = time;
      s.fresh = false;
      s.push.v += 26;
      if (!reduced) s.kick.v -= 2.2;
      hit("snap", { size: 1.1 });
      hit("clack", { size: 0.8, gain: 0.6, delay: 0.07 });
      play("servo", { delay: 0.32, gain: 0.8 });
      act();
    }
    const now = time - s.at;
    // the last photo is taken away, then the next one winds out
    if (!s.fresh && now > 0.3) {
      s.fresh = true;
      s.shot = (s.shot + 1) % SHOTS.length;
    }
    s.photo.visible = now > 0.32 || now < 0.26;
    if (now < 0.3) {
      const k = ease(0, 0.24, now);
      s.photo.position.set(0, -k * 0.2, OUT + (reduced ? 0 : k * 0.5));
      s.photo.scale.setScalar(1 - k * 0.98);
    } else {
      const wind = clamp((now - 0.38) / 0.95);
      s.photo.scale.setScalar(1);
      s.photo.position.set(0, 0, IN + (OUT - IN) * (wind + Math.sin(wind * Math.PI * 12) * 0.008));
    }
    s.photo.rotation.x = 0;
    s.flash.visible = now < 0.13;
    const img = picture(props.image);
    const shown = now < 0.3 ? 1 : Math.round(ease(1.1, 2.9, now) * 20) / 20;
    const draw = img ? cover(img) : SHOTS[s.shot];
    // it develops in front of you
    s.print.show(`${img ? props.image : s.shot}/${shown}`, (x, w, h) => {
      draw(x, w, h);
      x.globalAlpha = 1 - shown;
      x.fillStyle = "#4b4438";
      x.fillRect(0, 0, w, h);
      x.globalAlpha = 1;
    });
    const text = props.text?.trim() || "Say cheese";
    s.note.show(text, words(text, { weight: 600, pad: 0 }));
    s.button.position.z = F + 0.06 - Math.max(0, s.push.to(0, dt)) * 0.07;
    const k = s.kick.to(0, dt);
    s.body.rotation.set(k * 0.03, Math.sin(time * 0.5) * 0.04 * idle + pointer.x * 0.12, 0);
    s.body.scale.y = 1 + k * 0.03;
    return now < 3 || !s.kick.resting;
  },
});

export function Camera(props: ToyProps) {
  return <Toy def={camera} label="Instant camera. Tap to take a photo." {...props} />;
}
