"use client";

import * as THREE from "three";
import { puck, ring, turned } from "./engine/geo";
import { Spring } from "./engine/motion";
import { createPrint, words } from "./engine/print";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const UP = 0.62;
const TRAVEL = 0.3;
const FLAT: [number, number, number] = [-Math.PI / 2, 0, 0];

export const bigButton = defineToy({
  view: { at: [0, 0.5, 0], from: [0.35, 2.7, 3.5], w: 4.2, h: 3.4 },
  drag: "press",
  build(kit) {
    const black = kit.ink("black");
    const body = kit.joint(kit.root);
    kit.add(body, turned([[0, 0], [1.78, 0], [1.8, 0.16], [1.5, 0.5], [1.36, 0.5], [1.36, 0.2], [0, 0.2]], 0.07), black);
    kit.add(body, ring(1.34, 1.52, 0.1, 0.04), kit.ink("steel"), { at: [0, 0.52, 0] });
    // the ring of light that shows round the cap while it is down
    const lit = kit.joint(body, [0, 0.575, 0]);
    kit.add(lit, ring(1.36, 1.47, 0.02, 0.005), kit.glow("#ffd866"), { line: false });

    const cap = kit.joint(body, [0, UP, 0]);
    kit.add(cap, turned([[0, -0.35], [1.28, -0.35], [1.28, 0.24], [1.12, 0.4], [0, 0.4]], 0.14), kit.ink("main"));
    kit.add(cap, ring(1.0, 1.045, 0.02, 0.005), black, { at: [0, 0.4, 0], line: false });
    for (let i = 0; i < 4; i++) {
      const a = (i + 0.5) * (Math.PI / 2);
      kit.add(body, puck(0.07, 0.05, 0.02), kit.ink("steel"), { at: [Math.cos(a) * 1.65, 0.33, Math.sin(a) * 1.65], rot: [Math.sin(a) * 0.85, 0, -Math.cos(a) * 0.85], line: false });
    }
    const print = createPrint(cap, { w: 1.7, h: 0.8, at: [0, 0.415, 0], rot: FLAT });
    const own = new THREE.Color();
    kit.tint(own, "#e0151d");
    kit.ground(0);
    return { body, cap, lit, print, own, until: -1, held: -1, down: false, push: new Spring(0, 900, 30), rock: new Spring(0, 260, 12) };
  },
  step(s, { time, dt, idle, reduced, tap, touch, pointer, props, act }) {
    if (touch) {
      s.held = time;
      s.until = time + 0.09;
    }
    if (tap) {
      if (time - s.held > 0.3) s.until = time + 0.13; // a key press has no finger to hold it down
      act();
    }
    const down = time < s.until;
    if (down !== s.down) {
      s.down = down;
      if (down) {
        hit("clunk", { size: 1.45 });
        hit("thud", { size: 0.9, gain: 0.55 });
        if (!reduced) s.rock.v -= 2;
      } else hit("clack", { size: 1.2, gain: 0.6 });
    }
    s.lit.visible = down;
    s.cap.position.y = UP - s.push.to(down ? 1 : 0, dt) * TRAVEL;
    const light = 0.2126 * s.own.r + 0.7152 * s.own.g + 0.0722 * s.own.b > 0.33;
    const text = props.text || "PUSH";
    s.print.show(text + light, words(text, { color: light ? "#131316" : "#fff4dc", weight: 900, lines: 2 }));
    const r = s.rock.to(0, dt);
    s.body.scale.set(1 - r * 0.12, 1 + r * 0.35, 1 - r * 0.12);
    s.body.rotation.set(pointer.y * -0.04 * idle, pointer.x * 0.08 * idle, 0);
    return down || !s.push.resting || !s.rock.resting;
  },
});

export function BigButton(props: ToyProps) {
  return <Toy def={bigButton} label="Big button. Tap to press." {...props} />;
}
