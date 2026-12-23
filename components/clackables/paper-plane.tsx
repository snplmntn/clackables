"use client";

import * as THREE from "three";
import { slab } from "./engine/geo";
import { ease, Spring } from "./engine/motion";
import { createDots } from "./engine/particles";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const AWAY = 0.85; // seconds to leave the frame
const BACK = 1.75; // and to glide in from the other side
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const OUT = new THREE.CatmullRomCurve3([v3(0, 0, 0), v3(-0.35, -0.12, 0), v3(1, 0.25, 0), v3(5.5, 2.6, -3)]);
const IN = new THREE.CatmullRomCurve3([v3(-5.5, 1.4, -4), v3(-2.8, -0.5, -1), v3(-0.9, 0.35, 0), v3(0, 0, 0)]);

const sheet = (pts: [number, number][], thick = 0.035) => slab(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), thick, 0.012);

export const paperPlane = defineToy({
  view: { at: [-0.12, -0.05, 0], from: [0.3, 1.6, 5], w: 4.3, h: 3.4 },
  drag: "throw",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const plane = kit.joint(kit.root);
    const body = kit.joint(plane);
    // a dart: two wings hinged on a deep fold, nose towards +X
    const wings = [1, -1].map((s) => {
      const w = kit.joint(body, [0, 0, s * 0.045]);
      kit.add(w, sheet([[1.75, 0], [-1.45, 0], [-1.7, 1.28]].map(([x, y]) => [x, y * s] as [number, number])), main, { rot: [Math.PI / 2, 0, 0] });
      // the second fold, a paler layer along the spine
      kit.add(w, sheet([[1.42, 0.03], [-1.42, 0.05], [-1.5, 0.5]].map(([x, y]) => [x, y * s] as [number, number]), 0.03), cream, { rot: [Math.PI / 2, 0, 0], at: [0, 0.032, 0] });
      kit.add(body, sheet([[1.75, 0], [-1.45, 0], [-1.3, -0.62]]), s > 0 ? main : cream, { at: [0, 0, s * 0.035], rot: [s * -0.06, 0, 0] });
      return { w, s };
    });
    kit.ground(-1.35);
    return { plane, body, wings, trail: createDots(kit, "#9aa3ad", 60, 0.42), at: -10, flying: false, landed: true, puff: 0, flap: new Spring(0, 130, 7), bob: new Spring(0, 60, 7), pos: v3(0, 0, 0), dir: v3(1, 0, 0) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, pull, act }) {
    if ((tap || pull.thrown > 3) && !s.flying) {
      Object.assign(s, { flying: true, landed: false, at: time });
      hit("paper", { gain: 0.6 });
      whoosh(400, 2200, 0.8, 0.2);
      act();
    }
    const t = time - s.at;
    const end = reduced ? 0.2 : AWAY + BACK;
    if (s.flying && !s.landed && t > AWAY + 0.25 && !reduced) {
      s.landed = true;
      whoosh(1500, 500, 1.1, 0.13);
    }
    if (s.flying && t >= end) {
      s.flying = false;
      hit("paper", { size: 1.4, gain: 0.45 });
      s.flap.v = reduced ? 0 : 3;
      s.bob.v = reduced ? 0 : 1.2;
    }
    const moving = s.flying && !reduced;
    let bank = 0;
    s.pos.set(0, 0, 0);
    s.dir.set(1, 0, 0);
    if (moving) {
      const leaving = t < AWAY;
      const k = leaving ? (t / AWAY) ** 1.7 : 1 - (1 - (t - AWAY) / BACK) ** 2.2;
      const path = leaving ? OUT : IN;
      path.getPoint(k, s.pos);
      path.getTangent(k, s.dir);
      if (leaving && k < 0.3) s.dir.set(1, k * 0.4, 0).normalize(); // it is drawn back before it goes
      bank = leaving ? ease(0.25, 0.8, t) * -0.9 : (1 - ease(0.3, 1, k)) * 0.8;
      s.puff -= dt;
      if (s.puff < 0 && k > 0.12 && k < 0.92) {
        s.puff = 0.03;
        s.trail.emit(s.pos.clone().addScaledVector(s.dir, -1.4), v3(0, 0, 0), 0.5);
      }
    }
    const yaw = Math.atan2(-s.dir.z, s.dir.x);
    const pitch = Math.asin(THREE.MathUtils.clamp(s.dir.y, -1, 1));
    const settle = moving ? (t < AWAY ? 1 - ease(0, 0.35, t) : ease(0.55, 1, (t - AWAY) / BACK)) : 1;
    s.plane.position.copy(s.pos).add(pull.off);
    s.plane.position.y += (Math.sin(time * 1.3) * 0.07 * idle + s.bob.to(0, dt) * 0.4) * settle;
    // at rest it points up and a little away, its top turned to you
    s.plane.rotation.set(0, yaw + settle * (0.42 + pointer.x * 0.2 * idle), pitch + settle * (0.3 + Math.sin(time * 0.9) * 0.04 * idle + pointer.y * 0.1 * idle), "YZX");
    s.body.rotation.x = 0.42 * settle + bank + THREE.MathUtils.clamp(pull.vel.y * 0.05, -0.5, 0.5);
    const flex = s.flap.to(0, dt) * 0.35 + Math.sin(time * 2.1) * 0.02 * idle;
    for (const { w, s: side } of s.wings) w.rotation.x = -side * (0.16 + flex);
    return s.trail.step(dt) || s.flying || !s.flap.resting;
  },
});

export function PaperPlane(props: ToyProps) {
  return <Toy def={paperPlane} label="Paper plane. Tap or throw it to send it off." {...props} />;
}
