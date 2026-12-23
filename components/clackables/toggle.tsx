"use client";

import * as THREE from "three";
import { plate, slab, turned } from "./engine/geo";
import { Spring } from "./engine/motion";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const FLAT: [number, number, number] = [-Math.PI / 2, 0, 0];
const REACH = 0.8; // how far the knob sits from the middle

/** A pill outline, `r` round at the ends. */
const outline = (r: number, to: THREE.Path) => {
  to.absarc(REACH, 0, r, -Math.PI / 2, Math.PI / 2, false);
  to.absarc(-REACH, 0, r, Math.PI / 2, Math.PI * 1.5, false);
  to.closePath();
  return to;
};
const rim = () => {
  const s = outline(1.02, new THREE.Shape()) as THREE.Shape;
  s.holes.push(outline(0.84, new THREE.Path()));
  return slab(s, 0.42, 0.07);
};

export const toggle = defineToy({
  view: { at: [0, 0.25, 0], from: [0.5, 3.6, 2.7], w: 4.3, h: 2.75 },
  drag: "turn",
  build(kit) {
    const body = kit.joint(kit.root);
    // a pill with a sunken floor: dark when off, and the toy's own colour rises to fill it when on
    kit.add(body, rim(), kit.ink("main"), { at: [0, 0.28, 0], rot: FLAT });
    kit.add(body, plate(3.4, 1.8, 0.16, 0.9), kit.ink("black"), { at: [0, 0.1, 0], line: false });
    const lit = kit.joint(body);
    kit.add(lit, plate(3.32, 1.72, 0.06, 0.86), kit.ink("main"), { at: [0, 0.1, 0], line: false });
    const knob = kit.joint(body, [REACH, 0.2, 0]);
    kit.add(knob, turned([[0, 0], [0.72, 0], [0.74, 0.3], [0.62, 0.42], [0, 0.46]], 0.08), kit.ink("cream"));
    kit.ground(0);
    return { body, lit, knob, on: true, slide: new Spring(1, 260, 19), rock: new Spring(0, 200, 11) };
  },
  step(s, { dt, reduced, tap, props, act }) {
    const set = typeof props.value === "boolean" ? props.value : null;
    if (tap) {
      // a page that controls it answers through `value`; otherwise it flips itself
      if (set === null) s.on = !s.on;
      hit("snap", { size: s.on ? 1 : 1.15 });
      act(set === null ? s.on : !set);
      s.rock.v += (s.on ? 1 : -1) * (reduced ? 0 : 2.4);
    }
    if (set !== null) s.on = set;
    const x = s.slide.to(s.on ? 1 : 0, dt);
    s.knob.position.x = Math.min(1.04, Math.max(-0.04, x)) * REACH * 2 - REACH;
    s.lit.position.y = Math.min(1, Math.max(0, x)) * 0.1;
    s.body.rotation.z = -s.rock.to(0, dt) * 0.1;
    return !s.slide.resting || !s.rock.resting;
  },
});

export function Toggle(props: ToyProps) {
  return <Toy def={toggle} label="Toggle. Tap to switch." {...props} />;
}
