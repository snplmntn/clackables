"use client";

import * as THREE from "three";
import { box, puck, slab, starShape } from "./engine/geo";
import { ease, Spring, track } from "./engine/motion";
import { createPrint, type Draw } from "./engine/print";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const W = 3.3;
const H = 2.05;
const SHEET = 2.8;
const TALL = 1.4; // the half with the writing on it
const LOW = 1.5; // the half that starts in the envelope
const FOLD = 2.32; // height of the crease before it slides in
// when each part of the trip starts
const SLIDE = 0.45, FLAP = 0.8, SEAL = 1.15, GO = 1.4, BACK = 2.5, OPEN = 3.05, DONE = 3.9;

/** "Dear Santa, | I have been good. | Love, me": a greeting, the letter, a signature. */
const writing = (parts: string[]): Draw => (x, w, h) => {
  const family = getComputedStyle(document.body).fontFamily;
  x.fillStyle = "#131316";
  x.textBaseline = "middle";
  const gap = h / (parts.length + 0.5);
  parts.forEach((p, i) => {
    const most = i ? Math.min(gap * 0.52, h * 0.15) : Math.min(gap * 0.8, h * 0.23);
    x.font = `${i ? 500 : 800} ${most}px ${family}`;
    const fit = Math.min(1, (w * 0.86) / x.measureText(p).width);
    x.font = `${i ? 500 : 800} ${most * fit}px ${family}`;
    x.fillText(p, w * 0.07, gap * (i + 0.72));
    x.fillStyle = "#3d3d45";
  });
};

export const letterToSanta = defineToy({
  view: { at: [0, 1.84, 0], from: [0.7, 0.75, 6], w: 4.3, h: 4.5 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const paper = kit.ink("#fffaf0");
    const post = kit.joint(kit.root, [0, H / 2, 0]);
    const env = kit.joint(post, [0, -H / 2, 0]);
    kit.add(env, box(W, H, 0.05, 0.02), main, { at: [0, H / 2, -0.06] });
    kit.add(env, box(W - 0.08, H - 0.06, 0.01, 0.004), cream, { at: [0, H / 2, -0.03], line: false });
    // the pocket: two sides and a bottom that meet in the middle
    const flapOf = (pts: [number, number][]) => {
      const s = new THREE.Shape().moveTo(...pts[0]);
      pts.slice(1).forEach((p) => s.lineTo(...p));
      return s.closePath();
    };
    for (const s of [1, -1]) kit.add(env, slab(flapOf(s > 0 ? [[W / 2, 0.02], [W / 2, H - 0.02], [0.02, H * 0.42]] : [[-W / 2, H - 0.02], [-W / 2, 0.02], [-0.02, H * 0.42]]), 0.04, 0.012), main, { at: [0, 0, 0.11] });
    kit.add(env, slab(flapOf([[-W / 2, 0], [W / 2, 0], [0.12, H * 0.54], [-0.12, H * 0.54]]), 0.045, 0.014), main, { at: [0, 0, 0.145] });
    const flap = kit.joint(env, [0, H - 0.02, -0.06]);
    kit.add(flap, slab(flapOf([[-W / 2, 0], [W / 2, 0], [0.14, 1.24], [-0.14, 1.24]]), 0.045, 0.014), main);
    kit.add(flap, slab(flapOf([[-W / 2 + 0.16, 0.05], [W / 2 - 0.16, 0.05], [0.12, 1.16], [-0.12, 1.16]]), 0.012, 0.004), cream, { at: [0, 0, 0.026], line: false });
    const seal = kit.joint(env, [0, H - 1.12, 0.235]);
    kit.add(seal, puck(0.27, 0.09, 0.035), kit.ink("yellow"), { rot: [Math.PI / 2, 0, 0] });
    kit.add(seal, slab(starShape(0.16, 0.5), 0.05, 0.015), cream, { at: [0, 0, 0.055] });

    const sheet = kit.joint(env, [0, FOLD, 0.015]);
    kit.add(sheet, box(SHEET, LOW, 0.025, 0.01), paper, { at: [0, -LOW / 2, 0] });
    const top = kit.joint(sheet, [0, 0, 0.004]);
    kit.add(top, box(SHEET, TALL, 0.025, 0.01), paper, { at: [0, TALL / 2, 0] });
    const print = createPrint(top, { w: SHEET - 0.1, h: TALL - 0.08, at: [0, TALL / 2 + 0.02, 0.018], px: 768 });
    kit.ground(-0.12);
    return { post, env, flap, seal, sheet, top, print, at: -10, cue: 9, jolt: new Spring(0, 200, 10) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const parts = (props.text ?? "").split("|").map((p) => p.trim()).filter(Boolean);
    const said = parts.length ? parts : ["Dear Santa,", "I have been very good.", "Love, me"];
    s.print.show(said.join("|"), writing(said));
    if (tap && time - s.at > DONE) {
      s.at = time;
      s.cue = 0;
      act();
    }
    const t = time - s.at;
    const cues: [number, () => void][] = [
      [0.02, () => hit("paper", { gain: 0.6 })],
      [SLIDE, () => hit("paper", { size: 1.4, gain: 0.45 })],
      [FLAP + 0.3, () => hit("paper", { size: 1.2, gain: 0.5 })],
      [SEAL + 0.1, () => { hit("rubber", { size: 1.1, gain: 0.7 }); s.jolt.v -= reduced ? 0 : 2; }],
      [GO, () => { whoosh(350, 1900, 0.75, 0.2); [0.6, 0.5, 0.45].forEach((size, i) => hit("bell", { size, gain: 0.2, delay: 0.1 + i * 0.12 })); }],
      [BACK, () => whoosh(1500, 350, 0.55, 0.15)],
      [OPEN, () => { hit("pop", { gain: 0.45 }); s.jolt.v += reduced ? 0 : 1.6; }],
      [OPEN + 0.35, () => hit("paper", { gain: 0.5 })],
    ];
    while (s.cue < cues.length && t > cues[s.cue][0]) cues[s.cue++][1]();

    const fold = ease(0, 0.42, t) * (1 - ease(OPEN + 0.4, OPEN + 0.78, t));
    s.top.rotation.x = fold * (Math.PI - 0.01);
    // it lifts as it folds, so the half that swings over clears the pocket
    const held = FOLD + fold * 1.05;
    s.sheet.position.y = held - (held - 1.74) * ease(SLIDE, SLIDE + 0.3, t) * (1 - ease(OPEN + 0.12, OPEN + 0.42, t));
    const shut = ease(FLAP, FLAP + 0.32, t) * (1 - ease(OPEN, OPEN + 0.2, t));
    s.flap.rotation.x = shut * (Math.PI - 0.02);
    s.flap.position.z = -0.06 + shut * 0.265;
    const wax = ease(SEAL, SEAL + 0.1, t) * (1 - ease(OPEN - 0.05, OPEN + 0.05, t));
    s.seal.visible = wax > 0.02;
    s.seal.scale.setScalar(Math.max(0.01, 2.2 * wax - 1.2 * wax * wax));

    // away over the right shoulder, and home again from the left
    const away = t > GO && t < BACK;
    const k = reduced || t > BACK ? 0 : track(t, [[GO, 0], [GO + 0.18, -0.12]]) + (t > GO + 0.18 && away ? ((t - GO - 0.18) / 0.55) ** 2 : 0);
    const home = reduced || t < BACK ? 0 : 1 - ease(BACK - 0.2, BACK + 0.55, t);
    const j = s.jolt.to(0, dt);
    s.post.visible = !(reduced && away);
    s.post.position.set(k * 5 - home * 6, H / 2 + k * 2.8 + home * 1.6 + Math.sin(time * 1.3) * 0.03 * idle, away ? -Math.max(0, k) * 1.5 : 0);
    s.post.rotation.set(j * 0.06, pointer.x * 0.2 + Math.sin(time * 0.5) * 0.06 * idle - Math.min(1, Math.max(0, k)) * 0.5, -k * 0.35 - home * 0.5);
    s.post.scale.setScalar((1 - Math.min(0.45, Math.max(0, k) * 0.4)) * (1 + j * 0.03));
    return t < DONE + 0.2;
  },
});

export function LetterToSanta(props: ToyProps) {
  return <Toy def={letterToSanta} label="Letter to Santa. Tap to fold it and send it off." {...props} />;
}
