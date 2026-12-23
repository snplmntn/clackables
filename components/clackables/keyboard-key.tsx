"use client";

import * as THREE from "three";
import { box, plate, puck } from "./engine/geo";
import { Spring } from "./engine/motion";
import { createPrint, words } from "./engine/print";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const UP = 1.24;
const TRAVEL = 0.4;
const TOP = 0.56; // half the cap's height

// a rounded block drawn in towards the top, leaning back a little, with a dished top
function keycap(w: number, h: number) {
  const g = box(w, h, w, 0.2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = Math.max(0, p.getY(i) / h + 0.5);
    const k = 1 - 0.25 * Math.pow(t, 0.85);
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k - t * 0.14);
  }
  g.computeVertexNormals();
  return g;
}

export const keyboardKey = defineToy({
  view: { at: [0, 0.82, 0.05], from: [1.1, 3.3, 3.5], w: 4.05, h: 3.9 },
  drag: "press",
  build(kit) {
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const body = kit.joint(kit.root);
    // a corner of the keyboard: metal plate, and the switch the cap stands on
    kit.add(body, plate(3, 3, 0.18, 0.34), steel, { at: [0, 0.09, 0] });
    for (const x of [-1.27, 1.27]) for (const z of [-1.27, 1.27]) kit.add(body, puck(0.09, 0.05, 0.02), black, { at: [x, 0.2, z], line: false });
    kit.add(body, plate(1.7, 1.7, 0.16, 0.12), black, { at: [0, 0.26, 0] });
    kit.add(body, box(1.36, 0.34, 1.36, 0.1), black, { at: [0, 0.46, 0] });
    const cap = kit.joint(body, [0, UP, 0]);
    kit.add(cap, box(0.5, 0.5, 0.5, 0.05), kit.ink("cream"), { at: [0, -0.6, 0] });
    kit.add(cap, keycap(2.3, TOP * 2), kit.ink("main"));
    const print = createPrint(cap, { w: 1.3, h: 1.2, at: [0, TOP + 0.012, -0.16], rot: [-Math.PI / 2, 0, 0] });
    const own = new THREE.Color();
    kit.tint(own, "#e0151d");
    kit.ground(0);
    return { body, cap, print, own, until: -1, held: -1, down: false, push: new Spring(0, 1300, 44), rock: new Spring(0, 320, 13) };
  },
  step(s, { time, dt, idle, reduced, tap, touch, pointer, props, act }) {
    const text = props.text || "A";
    if (touch) {
      s.held = time;
      s.until = time + 0.07;
    }
    if (tap) {
      if (time - s.held > 0.3) s.until = time + 0.11; // a real key press has no finger to hold it down
      act(text);
    }
    const down = time < s.until;
    if (down !== s.down) {
      s.down = down;
      hit("clack", { size: down ? 1.12 : 0.86, gain: down ? 1.25 : 0.55 });
      if (down) hit("wood", { size: 1.5, gain: 0.3 });
      if (down && !reduced) s.rock.v += 1.6;
    }
    const light = 0.2126 * s.own.r + 0.7152 * s.own.g + 0.0722 * s.own.b > 0.33;
    s.print.show(text + light, words(text, { color: light ? "#131316" : "#fff4dc", weight: 700, lines: 2 }));
    s.cap.position.y = UP - s.push.to(down ? 1 : 0, dt) * TRAVEL;
    const r = s.rock.to(0, dt);
    s.body.position.y = -Math.abs(r) * 0.05;
    s.body.rotation.set(r * 0.08 + pointer.y * -0.05 * idle, Math.sin(time * 0.5) * 0.04 * idle + pointer.x * 0.12 * idle, 0);
    return down || !s.push.resting || !s.rock.resting;
  },
});

export function KeyboardKey(props: ToyProps) {
  return <Toy def={keyboardKey} label="Keyboard key. Tap to press." {...props} />;
}
