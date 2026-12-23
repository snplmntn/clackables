"use client";

import * as THREE from "three";
import { ball, slab } from "./engine/geo";
import { Spring } from "./engine/motion";
import { createPrint, words } from "./engine/print";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const W = 3.5;
const H = 2.1;
const TAIL: [number, number] = [-1.15, -1.72]; // the tip it grows out of
const TYPING = 1.15; // seconds the three dots bounce
const SHUT = 0.22;

/** A rounded panel, with a tail curling to a point at its lower left. */
function bubble(w: number, h: number, r: number, tail: boolean) {
  const s = new THREE.Shape();
  const [x, y] = [w / 2, h / 2];
  s.moveTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  s.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  if (tail) s.lineTo(-1.02, -y).quadraticCurveTo(-0.98, -1.42, TAIL[0] - 0.08, TAIL[1] + 0.06).quadraticCurveTo(TAIL[0] - 0.08, TAIL[1] - 0.02, TAIL[0] + 0.06, TAIL[1]).quadraticCurveTo(-0.4, -1.5, -0.2, -y);
  return s;
}

export const speechBubble = defineToy({
  view: { at: [0, -0.22, 0], from: [0.75, 0.6, 5], w: 4.2, h: 3.4 },
  drag: "turn",
  build(kit) {
    const all = kit.joint(kit.root);
    // it scales from the tip of its tail
    const pop = kit.joint(all, [TAIL[0], TAIL[1], 0]);
    const at = [-TAIL[0], -TAIL[1], 0] as const;
    kit.add(pop, slab(bubble(W, H, 0.62, true), 0.62, 0.17), kit.ink("main"), { at });
    kit.add(pop, slab(bubble(W - 0.46, H - 0.46, 0.44, false), 0.06, 0.02), kit.ink("cream"), { at: [at[0], at[1], 0.315], line: false });
    const label = createPrint(pop, { w: W - 0.8, h: H - 0.74, at: [at[0], at[1], 0.36], px: 1024 });
    const dots = [-1, 0, 1].map((i) => {
      const g = kit.joint(pop, [at[0] + i * 0.66, at[1], 0.42]);
      kit.add(g, ball(0.21), kit.ink("black"));
      return g;
    });
    kit.ground(-1.95);
    return { all, pop, label, dots, turn: 0, at: -10, state: "said" as "said" | "shutting" | "typing", beat: 0, grow: new Spring(1, 210, 12), wag: new Spring(0, 130, 7) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    // one message, or several said in turn: "Hi there! | Need a hand?"
    const all = (props.text?.trim() || "Hi there! | Need a hand? | Nice click!").split("|").map((t) => t.trim()).filter(Boolean);
    const said = all[s.turn % Math.max(1, all.length)] ?? "";
    s.label.show(said, words(said, { lines: said.length > 26 ? 3 : said.length > 11 ? 2 : 1, pad: 0.04 }));
    if (tap && s.state === "said") {
      s.state = "shutting";
      s.at = time;
      whoosh(1200, 400, 0.18, 0.12);
    }
    const t = time - s.at;
    if (s.state === "shutting" && t > (reduced ? 0 : SHUT)) {
      Object.assign(s, { state: "typing", at: time, beat: 0, turn: s.turn + 1 });
      hit("pop", { size: 1.1, gain: 0.6 });
    } else if (s.state === "typing") {
      if (s.beat < 6 && t > 0.2 + s.beat * 0.15) {
        hit("tick", { size: 1 + (s.beat % 3) * 0.12, gain: 0.3 });
        s.beat++;
      }
      if (t > TYPING) {
        s.state = "said";
        hit("pop", { size: 1.5 });
        s.grow.v += reduced ? 0 : 3.4;
        s.wag.v += reduced ? 0 : 1.6;
        act(all[s.turn % all.length]);
      }
    }
    const typing = s.state === "typing";
    s.label.mesh.visible = !typing;
    s.dots.forEach((d, i) => {
      d.visible = typing;
      d.position.y = -TAIL[1] + (reduced ? 0 : Math.max(0, Math.sin(t * 13 - i * 1.15)) * 0.24);
    });
    const k = Math.max(0.03, s.grow.to(s.state === "shutting" ? 0.3 : typing ? 0.86 : 1, s.state === "shutting" ? dt * 1.6 : dt));
    s.pop.scale.setScalar(reduced ? 1 : Math.min(1.09, k));
    s.pop.rotation.z = s.wag.to(0, dt) * 0.12;
    s.all.position.y = Math.sin(time * 1.3) * 0.05 * idle;
    s.all.rotation.set(-pointer.y * 0.08, Math.sin(time * 0.6) * 0.1 * idle + pointer.x * 0.2, 0);
    return s.state !== "said" || !s.grow.resting || !s.wag.resting;
  },
});

export function SpeechBubble(props: ToyProps) {
  return <Toy def={speechBubble} label="Speech bubble. Tap for the next message." {...props} />;
}
