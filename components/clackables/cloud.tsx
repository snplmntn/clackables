"use client";

import * as THREE from "three";
import { ball, box, pod, slab } from "./engine/geo";
import { ease, Spring, track } from "./engine/motion";
import { createPrint, words } from "./engine/print";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const GAP = 0.2; // seconds between one file and the next
const IN = 0.42; // when a file is inside
const BACK = 1.5; // when the next lot arrives

const sheet = () => new THREE.Shape([[-0.42, -0.55], [0.42, -0.55], [0.42, 0.3], [0.17, 0.55], [-0.42, 0.55]].map(([x, y]) => new THREE.Vector2(x, y)));

export const cloud = defineToy({
  view: { at: [0, 1.72, 0], from: [-0.9, 0.6, 5], w: 4.75, h: 4.14 },
  drag: "turn",
  main: "blue",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const body = kit.joint(kit.root, [0, 2.2, 0]);
    // round heads on a flat-bottomed bank
    kit.add(body, pod(2, 0.46, 0.72, 0.62), main, { at: [0, -0.24, 0] });
    for (const [x, y, z, r] of [[-1.25, 0.08, 0.05, 0.66], [-0.38, 0.55, -0.05, 0.92], [0.72, 0.36, 0.02, 0.78], [1.4, -0.02, 0.05, 0.56]]) kit.add(body, ball(r, 48), main, { at: [x, y, z], scale: [1, 1, 0.86] });
    kit.add(body, box(3, 0.08, 0.5, 0.035), black, { at: [0, -0.69, 0.1], line: false }); // the mouth the files go up
    const files = [0, -1, 1].map((side) => {
      const g = kit.joint(kit.root);
      kit.add(g, slab(sheet(), 0.07, 0.015), kit.ink("cream"));
      kit.add(g, slab(new THREE.Shape([[0.17, 0.55], [0.17, 0.3], [0.42, 0.3]].map(([x, y]) => new THREE.Vector2(x, y))), 0.1, 0.01), kit.ink("steel"));
      const print = createPrint(g, { w: 0.7, h: 0.3, at: [0, -0.32, 0.045], px: 256 });
      for (const y of [0.05, -0.08]) kit.add(g, box(0.56, 0.045, 0.02, 0.009), black, { at: [0, y, 0.036], line: false });
      kit.add(g, box(0.3, 0.045, 0.02, 0.009), black, { at: [-0.13, 0.18, 0.036], line: false });
      return { g, side, print, fed: true, back: true };
    });
    kit.ground(0.02);
    return { body, files, at: -10, gulp: new Spring(0, 170, 9) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    if (tap && time - s.at > GAP) {
      s.at = time;
      s.files.forEach((f) => (f.fed = f.back = false));
      whoosh(500, 1500, 0.4, 0.12);
      act();
    }
    const t = time - s.at;
    const names = (props.text?.trim() || "PDF | CSV | PNG").split("|").map((a) => a.trim());
    s.files.forEach((f, i) => {
      const name = names[[1, 0, 2][i]] ?? "";
      f.print.show(name, words(name, { pad: 0.02 }));
      const u = t - i * GAP;
      if (!f.fed && u > IN) {
        f.fed = true;
        hit("pop", { size: 1.35 - i * 0.18, gain: 0.8 });
        s.gulp.v += reduced ? 0 : 1.7;
      }
      if (!f.back && t > BACK + i * 0.12) {
        f.back = true;
        hit("paper", { size: 1, gain: 0.25 });
      }
      // a dip, then up into the cloud; later the next one rises to take its place
      const up = reduced ? (u > 0 && t < BACK ? 1 : 0) : track(u, [[0, 0], [0.13, -0.12], [IN, 1]]);
      const come = ease(BACK + i * 0.12, BACK + 0.35 + i * 0.12, t);
      const gone = t >= BACK ? 1 - come : 0;
      const k = t >= BACK ? 0 : up;
      const spread = 1 - Math.max(0, k) * 0.45;
      f.g.visible = k < 0.98;
      f.g.position.set(f.side * 1.12 * spread + pointer.x * 0.05, 0.98 - Math.abs(f.side) * 0.05 + k * 1.2 - gone * 0.5 + Math.sin(time * 1.5 + i * 2) * 0.035 * idle, 0.12 + (i ? 0 : 0.1));
      f.g.rotation.set(0, Math.sin(time * 0.6 + i) * 0.12 * idle, f.side * -0.12 * spread);
      f.g.scale.setScalar(Math.max(0.01, 1 - gone));
    });
    const g = s.gulp.to(0, dt);
    s.body.scale.set(1 + g * 0.11, 1 - g * 0.09, 1 + g * 0.11);
    s.body.position.y = 2.2 + Math.sin(time * 1.1) * 0.05 * idle + g * 0.1;
    s.body.rotation.y = Math.sin(time * 0.45) * 0.08 * idle + pointer.x * 0.14;
    return t < BACK + 0.8 || !s.gulp.resting;
  },
});

export function Cloud(props: ToyProps) {
  return <Toy def={cloud} label="Cloud. Tap to send it your files." {...props} />;
}
