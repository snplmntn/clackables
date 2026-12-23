"use client";

import * as THREE from "three";
import { ball, puck, rod, turned } from "./engine/geo";
import { ease, Spring, type Vec3 } from "./engine/motion";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const W = 1.95; // half the width of a strand
const STRANDS = [[1.72, 0.75], [-0.02, 0.75]] as const; // height of its ends, and how far it sags
const EACH = 5;
const BEAT = 0.13;
const RUN = 24;
const PENT = [0.75, 0.67, 0.6, 0.5, 0.45]; // bell sizes that sound well in any order

const sag = (n: number, u: number): Vec3 => [(u * 2 - 1) * W, STRANDS[n][0] - STRANDS[n][1] * (1 - (u * 2 - 1) ** 2), 0];

export const fairyLights = defineToy({
  view: { at: [0.04, 0.05, 0], from: [0.5, 0.2, 6], w: 4.5, h: 4.3 },
  drag: "turn",
  build(kit) {
    const black = kit.ink("black");
    const line = kit.joint(kit.root);
    STRANDS.forEach((_, n) => {
      const pts = Array.from({ length: 25 }, (_, i) => sag(n, i / 24));
      // the wire is two strands twisted together
      for (const s of [0, Math.PI]) kit.add(line, rod(pts.flatMap((_, i) => (i < 24 ? [0, 0.5] : [0]).map((k): Vec3 => {
        const a = (i + k) * 1.9 + s;
        const q = sag(n, (i + k) / 24);
        return [q[0], q[1] + Math.cos(a) * 0.028, Math.sin(a) * 0.028];
      })), 0.03), black, { line: false });
      for (const u of [0, 1]) kit.add(line, puck(0.12, 0.1, 0.04), kit.ink("steel"), { at: sag(n, u), rot: [Math.PI / 2, 0, 0] });
    });
    kit.add(line, rod([sag(0, 1), [W + 0.16, 1.2, 0], [W + 0.02, 0.7, 0], [W + 0.1, 0.35, 0], sag(1, 1)], 0.035), black);
    const glass = turned([[0, -0.78], [0.05, -0.77], [0.17, -0.6], [0.235, -0.36], [0.2, -0.14], [0.12, -0.06], [0, -0.06]], 0.09, 30);
    const bulbs = STRANDS.flatMap((_, n) => Array.from({ length: EACH }, (_, i) => {
      const g = kit.joint(line, sag(n, (i + 0.5) / EACH));
      g.scale.setScalar(1.22);
      kit.add(g, turned([[0, -0.14], [0.135, -0.14], [0.15, 0.02], [0.1, 0.1], [0, 0.1]], 0.03), kit.ink("main"));
      const mat = new THREE.MeshBasicMaterial();
      const core = new THREE.MeshBasicMaterial();
      kit.add(g, glass.clone(), mat);
      // the hot heart of the bulb, standing just off its front
      kit.add(g, ball(0.1, 20), core, { at: [-0.03, -0.38, 0.17], scale: [0.75, 1.5, 0.6], line: false });
      return { g, mat, core, n, i, sway: new Spring(0, 80, 3.5) };
    }));
    const own = new THREE.Color();
    kit.tint(own, "#f0222b");
    return { line, bulbs, own, inks: ["#ffc21a", "#25b56e", "#3f8fe0"].map((c) => new THREE.Color(c)), said: "", custom: [] as THREE.Color[], white: new THREE.Color("#ffffff"), at: -1e3, beat: 0, show: -1 };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    // colours of the page's own: "gold | #2f6bff | white"
    if ((props.text ?? "") !== s.said) {
      s.said = props.text ?? "";
      s.custom = s.said.split("|").map((c) => c.trim()).filter((c) => CSS.supports("color", c)).map((c) => new THREE.Color(c));
    }
    if (tap) {
      s.at = time;
      s.beat = 0;
      s.show = (s.show + 1) % 3;
      if (!reduced) s.bulbs.forEach((b) => (b.sway.v += 2.2 - b.i * 0.3));
      hit("snap", { size: 0.9, gain: 0.4 });
      act();
    }
    const t = time - s.at;
    const live = t < RUN * BEAT;
    const b = Math.floor(t / BEAT);
    if (live) while (s.beat <= b) {
      if (s.beat % 2 === 0) hit("bell", { size: PENT[(s.beat * 3 + s.show * 2) % 5], gain: 0.16 });
      s.beat++;
    }
    const [gold, green, blue] = s.inks;
    s.bulbs.forEach(({ g, mat, core, n, i, sway }) => {
      const k = n * EACH + i;
      const ink = s.custom.length ? s.custom[k % s.custom.length] : [s.own, gold, green, s.own, blue, gold, s.own, green, gold, s.own][k];
      let lit = 0.9 + 0.1 * Math.sin(time * 2 + k * 2.3) * idle;
      if (live && !reduced) {
        if (s.show === 0) lit = [1, 0.45, 0.12, 0.08, 0.3][(b - i + n * 2 + 500) % 5]; // runs along the strands
        else if (s.show === 1) lit = (k + (b >> 1)) % 2 ? 1 : 0.1; // every other one
        else lit = 0.1 + 0.9 * Math.max(0, Math.sin(time * 9 + k * 4.1)); // a twinkle
        lit = Math.max(lit, ease(RUN * BEAT - 0.4, RUN * BEAT, t) * 0.9);
      }
      mat.color.copy(ink).multiplyScalar(lit);
      core.color.copy(ink).lerp(s.white, 0.72 * lit).multiplyScalar(0.3 + 0.7 * lit);
      g.rotation.z = sway.to(0, dt) * 0.35 + Math.sin(time * 1.2 + k) * 0.05 * idle;
      g.rotation.y = Math.sin(time * 0.7 + k) * 0.2 * idle;
    });
    s.line.rotation.y = pointer.x * 0.2 + Math.sin(time * 0.5) * 0.06 * idle;
    return live;
  },
});

export function FairyLights(props: ToyProps) {
  return <Toy def={fairyLights} label="Fairy lights. Tap to make them twinkle." {...props} />;
}
