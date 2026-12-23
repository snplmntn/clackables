"use client";

import * as THREE from "three";
import { plate, slab } from "./engine/geo";
import { clamp, Spring } from "./engine/motion";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const FLAT: [number, number, number] = [-Math.PI / 2, 0, 0];
const REST = 0.56;
const FALL = 0.15; // seconds from the tap to the stamp

const frame = () => {
  const path = (s: THREE.Path, h: number, r: number) => {
    s.moveTo(-h + r, -h).lineTo(h - r, -h).absarc(h - r, -h + r, r, -Math.PI / 2, 0, false);
    s.lineTo(h, h - r).absarc(h - r, h - r, r, 0, Math.PI / 2, false);
    s.lineTo(-h + r, h).absarc(-h + r, h - r, r, Math.PI / 2, Math.PI, false);
    s.lineTo(-h, -h + r).absarc(-h + r, -h + r, r, Math.PI, Math.PI * 1.5, false);
    return s;
  };
  const s = path(new THREE.Shape(), 1.5, 0.52) as THREE.Shape;
  s.holes.push(path(new THREE.Path(), 1.14, 0.26));
  return s;
};

// a broad tick; its long arm runs out over the corner
const tick = (k: number) =>
  new THREE.Shape([[-1.02, 0.06], [-0.6, 0.46], [-0.22, 0.06], [0.98, 1.3], [1.4, 0.88], [-0.22, -0.8]].map(([x, y]) => new THREE.Vector2((x - 0.02) * k, (y - 0.06) * k)));

export const checkbox = defineToy({
  view: { at: [0, 0.5, -0.1], from: [0.9, 3, 3], w: 4.2, h: 3.9 },
  drag: "turn",
  build(kit) {
    const body = kit.joint(kit.root);
    kit.add(body, plate(2.9, 2.9, 0.16, 0.5), kit.ink("black"), { at: [0, 0.08, 0] });
    kit.add(body, slab(frame(), 0.42, 0.07), kit.ink("main"), { at: [0, 0.35, 0], rot: FLAT });
    kit.add(body, plate(2.4, 2.4, 0.2, 0.3), kit.ink("cream"), { at: [0, 0.22, 0] });
    // where it will land, pressed faintly into the tile
    kit.add(body, slab(tick(0.72), 0.03, 0.01), kit.ink("steel"), { at: [-0.12, 0.33, 0.02], rot: FLAT, line: false });
    const mark = kit.joint(body, [0, REST, 0]);
    kit.add(mark, slab(tick(1), 0.42, 0.09), kit.ink("main"), { at: [-0.02, 0, 0.1], rot: FLAT });
    kit.ground(0);
    return { body, mark, on: false, was: false, t: 1e9, landed: true, squash: new Spring(0, 330, 12), kick: new Spring(0, 220, 11) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const set = typeof props.value === "boolean" ? props.value : null;
    if (tap) {
      if (set === null) s.on = !s.on;
      act(set === null ? s.on : !set);
    }
    if (set !== null) s.on = set;
    if (s.on !== s.was) {
      s.was = s.on;
      s.t = 0;
      s.landed = !s.on;
      if (!s.on) {
        hit("pop", { size: 1.1, gain: 0.9 });
        hit("clack", { size: 0.85, gain: 0.6 });
        if (!reduced) s.squash.v += 2;
      } else hit("tick", { size: 1.2, gain: 0.7 });
    }
    s.t += dt;
    if (!s.landed && s.t >= FALL) {
      s.landed = true;
      hit("thud", { size: 0.75, gain: 1.1 });
      hit("clunk", { size: 1.2, gain: 1.1 });
      if (!reduced) {
        s.squash.v -= 4.5;
        s.kick.v += 2.2;
      }
    }
    if (s.on) {
      const k = clamp(s.t / FALL);
      const up = reduced ? 0 : 1 - k * k;
      s.mark.visible = true;
      s.mark.scale.setScalar(0.55 + 0.45 * Math.min(1, k * 1.6));
      s.mark.position.y = REST + up * 1.25;
      s.mark.rotation.set(up * 0.5, up * -0.5, 0);
    } else {
      // flicked back up, it tumbles and is gone
      const k = clamp(s.t / 0.3);
      s.mark.visible = k < 1;
      s.mark.scale.setScalar(Math.max(0.01, 1 - k * k));
      s.mark.position.y = REST + (reduced ? 0 : Math.sin(k * 1.9) * 1.1);
      s.mark.rotation.set(reduced ? 0 : -k * 1.4, reduced ? 0 : k * 1.2, 0);
    }
    const q = s.squash.to(0, dt);
    s.body.scale.set(1 - q * 0.12, Math.max(0.6, 1 + q * 0.4), 1 - q * 0.12);
    s.body.rotation.set(s.kick.to(0, dt) * 0.03, Math.sin(time * 0.5) * 0.04 * idle + pointer.x * 0.12 * idle, s.kick.x * -0.05);
    return s.t < 0.4 || !s.squash.resting || !s.kick.resting;
  },
});

export function Checkbox(props: ToyProps) {
  return <Toy def={checkbox} label="Checkbox. Tap to tick or clear it." {...props} />;
}
