"use client";

import * as THREE from "three";
import { box, plate, puck, slab } from "./engine/geo";
import { Spring, track, type Vec3 } from "./engine/motion";
import { createPrint, type Draw } from "./engine/print";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const Z: Vec3 = [Math.PI / 2, 0, 0];
const W = 3.7;
const HINGE = { x: -W / 2 + 0.2, y: 1.22 };
const REST = 0.36; // how far the stick stands open
const SNAP = 0.44; // when it lands
const stripe = (lean: number) =>
  new THREE.Shape([new THREE.Vector2(-0.15 - lean, -0.18), new THREE.Vector2(0.15 - lean, -0.18), new THREE.Vector2(0.15 + lean, 0.18), new THREE.Vector2(-0.15 + lean, 0.18)]);

export const filmClapper = defineToy({
  view: { at: [0, 0.66, 0], from: [1.1, 0.6, 5.4], w: 4.9, h: 5 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const cream = kit.ink("cream");
    const board = kit.joint(kit.root);
    kit.add(board, box(W, 2.5, 0.26, 0.1), main, { at: [0, -0.45, 0] });
    kit.add(board, plate(W - 0.3, 2.02, 0.05, 0.08), black, { at: [0, -0.55, 0.125], rot: Z });
    const slate = createPrint(board, { w: W - 0.44, h: 1.88, at: [0, -0.55, 0.157], px: 1024 });
    // two striped sticks on one hinge
    const stick = (g: THREE.Group, x: number, y: number, lean: number) => {
      kit.add(g, box(W, 0.4, 0.26, 0.05), black, { at: [x, y, 0] });
      for (let i = 0; i < 5; i++) kit.add(g, slab(stripe(lean), 0.28, 0.012), cream, { at: [x - 1.42 + i * 0.71, y, 0.005], line: false });
    };
    stick(board, 0, 0.98, 0.1);
    const arm = kit.joint(board, [HINGE.x, HINGE.y, 0], [0, 0, REST]);
    stick(arm, -HINGE.x, 0.17, -0.1);
    kit.add(board, plate(0.5, 0.72, 0.05, 0.1), steel, { at: [HINGE.x + 0.02, HINGE.y - 0.18, 0.165], rot: Z });
    for (const y of [0, -0.36]) kit.add(board, puck(0.075, 0.05, 0.015), black, { at: [HINGE.x + 0.02, HINGE.y + y, 0.2], rot: Z, line: false });
    kit.ground(-1.76);
    return { board, arm, slate, take: 1, at: -10, landed: true, jolt: new Spring(0, 260, 11) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    if (tap && time - s.at > SNAP) {
      s.at = time;
      s.landed = false;
      s.take++;
      hit("tick", { size: 1.6, gain: 0.5 });
    }
    const t = time - s.at;
    if (!s.landed && t >= SNAP) {
      s.landed = true;
      hit("snap", { size: 1.3, gain: 1.2 });
      hit("wood", { size: 0.85, gain: 1.1 });
      if (!reduced) s.jolt.v -= 3.4;
      act(s.take);
    }
    // up, down hard, a small bounce, and slowly open again
    s.arm.rotation.z = track(t, [[0, REST], [0.3, reduced ? REST : 0.5], [SNAP, 0], [0.52, reduced ? 0 : 0.045], [0.6, 0], [1.5, 0], [2.1, REST]]);
    const [title = "", scene = "7"] = (props.text?.trim() || "Showreel | 7").split("|").map((p) => p.trim());
    const draw: Draw = (x, w, h) => {
      const family = getComputedStyle(document.body).fontFamily;
      x.strokeStyle = x.fillStyle = "#fff4dc";
      x.lineWidth = h * 0.012;
      x.strokeRect(w * 0.01, h * 0.015, w * 0.98, h * 0.97);
      for (const [a, b, c, d] of [[0.01, 0.5, 0.99, 0.5], [0.34, 0.5, 0.34, 0.985], [0.67, 0.5, 0.67, 0.985]]) {
        x.beginPath();
        x.moveTo(w * a, h * b);
        x.lineTo(w * c, h * d);
        x.stroke();
      }
      const put = (tiny: string, big: string, left: number, top: number, wide: number, size: number) => {
        x.textAlign = "left";
        x.font = `600 ${h * 0.075}px ${family}`;
        x.fillText(tiny, w * (left + 0.03), h * (top + 0.115));
        x.font = `800 ${h * size}px ${family}`;
        const k = Math.min(1, (w * (wide - 0.06)) / x.measureText(big).width);
        x.font = `800 ${h * size * k}px ${family}`;
        x.fillText(big, w * (left + 0.03), h * (top + 0.42));
      };
      put("TITLE", title, 0.01, 0.01, 0.98, 0.3);
      put("SCENE", scene, 0.01, 0.5, 0.33, 0.3);
      put("TAKE", String(s.take), 0.34, 0.5, 0.33, 0.3);
      put("ROLL", "A2", 0.67, 0.5, 0.32, 0.3);
    };
    s.slate.show(`${title}/${scene}/${s.take}`, draw);
    const j = s.jolt.to(0, dt);
    s.board.position.y = 0.06 + Math.sin(time * 1.5) * 0.04 * idle + j * 0.12;
    s.board.rotation.set(pointer.y * -0.06 * idle, Math.sin(time * 0.5) * 0.06 * idle + pointer.x * 0.16, j * -0.05);
    return t < 2.3 || !s.jolt.resting;
  },
});

export function FilmClapper(props: ToyProps) {
  return <Toy def={filmClapper} label="Film clapper. Tap to snap it shut." {...props} />;
}
