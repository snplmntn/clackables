"use client";

import { ball, donut, rod, slab, starShape, turned } from "./engine/geo";
import { ease, Spring, type Vec3 } from "./engine/motion";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const R = 1.32;
const HOOK = 2.36; // height of the hook over the middle of the ball

/** A band of the ball's own skin, standing slightly proud, between two latitudes. */
const band = (from: number, to: number, lift: number) =>
  turned([[0.2, Math.sin(from) * R], ...Array.from({ length: 13 }, (_, i) => {
    const a = from + ((to - from) * i) / 12;
    return [Math.cos(a) * (R + lift), Math.sin(a) * (R + lift)] as const;
  }), [0.2, Math.sin(to) * R]], 0, 72);
const skin = (a: number, lat: number, lift = 0.03): Vec3 => [Math.sin(a) * Math.cos(lat) * (R + lift), Math.sin(lat) * (R + lift), Math.cos(a) * Math.cos(lat) * (R + lift)];

export const bauble = defineToy({
  view: { at: [0, 0.47, 0], from: [0.5, 0.7, 6], w: 3.6, h: 4.3 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const gold = kit.ink("yellow");
    const hang = kit.joint(kit.root, [0, HOOK, 0]);
    const orb = kit.joint(hang, [0, -HOOK, 0]);
    kit.add(orb, ball(R, 72), main);
    // a cream sash with a zigzag and studs, and a fine line either side of it
    kit.add(orb, band(-0.3, 0.3, 0.025), cream);
    kit.add(orb, rod(Array.from({ length: 193 }, (_, i) => skin((i / 192) * Math.PI * 2, (Math.abs(((i / 16) % 1) * 2 - 1) - 0.5) * 0.36, 0.04)), 0.036), main, { line: false });
    for (let i = 0; i < 12; i++) for (const up of [1, -1]) kit.add(orb, ball(0.05, 14), gold, { at: skin(((i + (up > 0 ? 0.5 : 0)) / 12) * Math.PI * 2, up * 0.14, 0.035), line: false });
    for (const y of [-0.46, 0.46]) kit.add(orb, donut(Math.cos(y) * (R + 0.01), 0.026), gold, { at: [0, Math.sin(y) * (R + 0.01), 0], rot: [Math.PI / 2, 0, 0], line: false });
    // cap, eye and hook
    kit.add(orb, turned([[0, 1.2], [0.34, 1.2], [0.32, 1.5], [0.12, 1.56], [0, 1.56]], 0.04), gold);
    for (let i = 0; i < 14; i++) kit.add(orb, ball(0.045, 12), gold, { at: [Math.sin((i / 14) * 6.283) * 0.335, 1.24, Math.cos((i / 14) * 6.283) * 0.335], line: false });
    kit.add(orb, donut(0.14, 0.035), gold, { at: [0, 1.68, 0] });
    kit.add(hang, rod([[0.02, -0.58, 0], [0.13, -0.47, 0], [0.02, -0.3, 0], [-0.1, -0.12, 0], [0.02, 0.03, 0], [0.15, -0.09, 0]], 0.026), kit.ink("steel"));
    // the glint that flares on the gloss
    const glint = kit.joint(hang, [-0.62, -HOOK + 0.8, 1.12]);
    kit.add(glint, slab(starShape(0.52, 0.2, 4), 0.03, 0.01), kit.glow("#ffffff"));
    kit.ground(-1.56);
    return { hang, orb, glint, at: -10, swing: new Spring(0, 26, 1.7), spin: new Spring(0, 12, 3.2) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap) {
      s.at = time;
      s.swing.v += reduced ? 0 : 1.5;
      s.spin.x -= reduced ? 0 : Math.PI * 2;
      hit("glass", { size: 1.7, gain: 0.5 });
      hit("bell", { size: 0.85, gain: 0.22, delay: 0.08 });
      whoosh(500, 1300, 0.5, 0.08);
      act();
    }
    const t = time - s.at;
    const a = s.swing.to(0, dt);
    s.hang.rotation.z = a + Math.sin(time * 1.1) * 0.03 * idle;
    s.orb.rotation.y = s.spin.to(0, dt) + Math.sin(time * 0.4) * 0.25 * idle + pointer.x * 0.35;
    const flare = Math.max(ease(0.1, 0.3, t) * (1 - ease(0.45, 0.8, t)), 0.8 * ease(1, 1.2, t) * (1 - ease(1.3, 1.65, t)));
    s.glint.visible = flare > 0.02;
    s.glint.scale.setScalar(Math.max(0.01, flare));
    s.glint.rotation.z = t * 0.9;
    return t < 2 || Math.abs(s.swing.v) > 0.02;
  },
});

export function Bauble(props: ToyProps) {
  return <Toy def={bauble} label="Christmas bauble. Tap to swing it." {...props} />;
}
