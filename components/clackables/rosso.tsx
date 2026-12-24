"use client";

import * as THREE from "three";
import { box, donut, hull, puck, rod, turned } from "./engine/geo";
import { clamp, Spring, track } from "./engine/motion";
import { createDots, createFlame } from "./engine/particles";
import { drone, play, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const REV = 1.5; // seconds a rev lasts

export const rosso = defineToy({
  view: { at: [-0.16, 0, 0], from: [-2.9, 2.1, 6.6], w: 6.9, h: 3.1 },
  drag: "throw",
  build(kit) {
    const car = kit.joint(kit.root);
    const red = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const cream = kit.ink("cream");

    // red wedge over a black skirt, with a cream racing stripe riding the spine
    kit.add(car, hull({ L: 2.4, W: 0.5, Ht: 0.36, Hb: 0.06, nose: 0.8, tail: 0.35, pinch: 0.25 }), red, { at: [0, 0.04, 0] });
    kit.add(car, hull({ L: 2.405, W: 0.09, Ht: 0.375, Hb: 0.05, nose: 0.8, tail: 0.35 }), cream, { at: [0.004, 0.04, 0], line: false });
    kit.add(car, hull({ L: 2.3, W: 0.56, Ht: 0.04, Hb: 0.2, nose: 0.3, tail: 0.3, pinch: 0.2 }), black, { at: [-0.05, 0, 0] });
    for (const s of [1, -1]) {
      // faired pods where the wheels would be, each with a lift ring underneath
      kit.add(car, hull({ L: 0.8, W: 0.3, Ht: 0.34, Hb: 0.08, nose: 0.45, tail: 0.55 }), red, { at: [1.35, 0.02, s * 0.55] });
      kit.add(car, hull({ L: 0.9, W: 0.32, Ht: 0.4, Hb: 0.08, nose: 0.45, tail: 0.55 }), red, { at: [-1.45, 0.04, s * 0.58] });
      kit.add(car, hull({ L: 0.75, W: 0.3, Ht: 0.02, Hb: 0.14, nose: 0.45, tail: 0.55 }), black, { at: [1.35, -0.08, s * 0.56] });
      kit.add(car, hull({ L: 0.85, W: 0.32, Ht: 0.02, Hb: 0.14, nose: 0.45, tail: 0.55 }), black, { at: [-1.45, -0.08, s * 0.59] });
      for (const x of [1.35, -1.45]) {
        kit.add(car, donut(0.2, 0.035), steel, { at: [x, -0.23, s * 0.57], rot: [Math.PI / 2, 0, 0] });
        kit.add(car, puck(0.15, 0.03), kit.glow("#ff8a3c"), { at: [x, -0.23, s * 0.57], line: false });
      }
      // side intake, gills on the rear haunch, mirror, front and rear wing plates
      kit.add(car, hull({ L: 0.42, W: 0.07, Ht: 0.1, Hb: 0.09, nose: 0.1, tail: 0.6 }), black, { at: [-0.32, 0.08, s * 0.4] });
      for (let i = 0; i < 3; i++) kit.add(car, box(0.05, 0.13, 0.03, 0.012), black, { at: [-1.12 - i * 0.12, 0.17, s * 0.885], rot: [s * -0.25, 0, -0.35], line: false });
      kit.add(car, rod([[0.5, 0.26, s * 0.36], [0.48, 0.36, s * 0.52]], 0.018, false), black, {});
      kit.add(car, hull({ L: 0.1, W: 0.08, Ht: 0.05, Hb: 0.05 }), red, { at: [0.47, 0.38, s * 0.56] });
      kit.add(car, box(0.46, 0.2, 0.04, 0.018), black, { at: [2.08, -0.07, s * 0.95] });
      kit.add(car, box(0.5, 0.46, 0.04, 0.018), black, { at: [-2.05, 0.47, s * 0.75] });
      kit.add(car, box(0.09, 0.42, 0.05, 0.02), black, { at: [-1.98, 0.36, s * 0.2], rot: [0, 0, 0.12] });
      // headlight slits and the twin exhausts
      kit.add(car, rod([[1.95, 0.13, s * 0.62], [2.08, 0.07, s * 0.55], [2.13, 0.03, s * 0.42]], 0.028), kit.glow("#fff6d8"));
      kit.add(car, turned([[0.05, -0.12], [0.1, -0.12], [0.085, 0.1], [0.05, 0.1]], 0.015), steel, { at: [-2.32, 0.12, s * 0.17], rot: [0, 0, Math.PI / 2] });
    }
    // engine cover fin, canopy, front wing, tail light
    kit.add(car, hull({ L: 0.8, W: 0.15, Ht: 0.44, Hb: 0.05, nose: 0.6, tail: 0.9 }), red, { at: [-0.75, 0.22, 0] });
    kit.add(car, hull({ L: 0.46, W: 0.21, Ht: 0.2, Hb: 0.12, nose: 0.55, tail: 0.1 }), black, { at: [0.16, 0.27, 0], rot: [0, 0, -0.06] });
    kit.add(car, box(0.44, 0.045, 1.9, 0.02), black, { at: [2.08, -0.15, 0], rot: [0, 0, -0.06] });
    kit.add(car, box(0.2, 0.035, 1.84, 0.015), red, { at: [1.98, -0.05, 0], rot: [0, 0, 0.12] });
    kit.add(car, box(0.26, 0.05, 1.47, 0.02), red, { at: [-1.96, 0.6, 0], rot: [0, 0, 0.1] });
    kit.add(car, box(0.05, 0.05, 0.34, 0.02), kit.glow("#ff3b30"), { at: [-2.26, 0.27, 0] });

    // the rear flap opens when it revs
    const flap = kit.joint(car, [-2.08, 0.66, 0]);
    kit.add(flap, box(0.24, 0.04, 1.44, 0.016), red, { at: [-0.12, 0, 0] });

    const flames = [1, -1].map((s) => {
      const f = createFlame(kit, car, 0.1, 0.72);
      f.joint.position.set(-2.44, 0.12, s * 0.17);
      f.joint.rotation.z = -Math.PI / 2;
      return f;
    });
    kit.ground(-0.95);
    return {
      car, flap, flames,
      dots: createDots(kit, { main: "#e8433a" }, 260, 0.13),
      engine: drone("engine"),
      squat: new Spring(0, 190, 13),
      rise: new Spring(0, 120, 11),
      revAt: -1e6,
      shed: 0,
      away: false,
    };
  },
  step(s, { time, dt, reduced, idle, tap, pointer, pull, act }) {
    if (tap) {
      s.revAt = time;
      act();
    }
    const t = time - s.revAt;
    const revving = t < REV;
    const power = revving ? track(t, [[0, 0], [0.14, 0.35], [0.24, 0.3], [0.4, 1], [0.75, 0.8], [REV, 0]]) : 0;
    const speed = pull.vel.length();

    if (pull.thrown > 2.5) {
      play("throw", { rate: clamp(0.8 + pull.thrown * 0.02, 0.8, 1.3) });
      s.away = true;
    }
    if (s.away && pull.hold < 0.5 && pull.off.length() < 0.12) {
      s.away = false;
      play("servo", { rate: 1.3, gain: 0.7 });
      whoosh(700, 220, 0.35, 0.16);
    }
    s.engine.set(Math.max(power, pull.hold > 0.05 ? clamp(0.12 + speed / 14) * pull.hold : 0));

    // it squats back on its haunches first, then leaps and settles
    const still = reduced ? 0 : 1;
    s.squat.to(revving ? track(t, [[0, 0], [0.16, 1], [0.26, 1], [0.38, -0.9], [0.8, -0.2], [1.1, 0]]) * still : 0, dt);
    s.rise.to(revving ? track(t, [[0, 0], [0.18, -0.14], [0.28, -0.14], [0.46, 0.55], [0.8, 0.12], [1.1, 0]]) * still : 0, dt);
    const loose = idle * (1 - pull.hold);
    s.car.position.set(-power * 0.06, Math.sin(time * 2.1) * 0.08 * loose + s.rise.x, 0).add(pull.off);
    s.car.position.x += revving && !reduced ? Math.sin(time * 90) * 0.012 * power : 0;
    s.car.rotation.set(
      Math.sin(time * 1.3) * 0.03 * loose + clamp(pull.vel.y * 0.03, -0.35, 0.35) + pointer.y * -0.06 * loose,
      -0.12 + Math.sin(time * 0.4) * 0.16 * idle + pointer.x * -0.18 * loose,
      0.05 + Math.sin(time * 1.7) * 0.03 * loose + s.squat.x * 0.13 - clamp(pull.vel.x * 0.03, -0.3, 0.3),
    );
    s.flap.rotation.z = -0.1 - clamp(Math.max(power, speed / 12)) * 0.75;
    const burn = clamp(Math.max(power, speed / 16 - 0.1));
    s.flames.forEach((f, i) => f.burn(burn, time + i * 0.3));

    // dots fall from the lift rings, faster when it works harder
    s.car.updateWorldMatrix(true, false);
    if (!reduced) {
      s.shed += dt * (34 + 120 * clamp(power + speed / 12));
      for (; s.shed > 1; s.shed--) {
        const x = Math.random() < 0.5 ? 1.35 : -1.45;
        const z = Math.random() < 0.5 ? 0.57 : -0.57;
        const p = new THREE.Vector3(x + (Math.random() - 0.5) * 0.3, -0.27, z + (Math.random() - 0.5) * 0.3).applyMatrix4(s.car.matrixWorld);
        const v = new THREE.Vector3((Math.random() - 0.5) * 0.4 - power, -1.3 - Math.random() * (0.6 + power * 2), (Math.random() - 0.5) * 0.4);
        s.dots.emit(p, v, 0.32 + Math.random() * 0.18);
      }
    }
    const loose2 = s.dots.step(dt);
    return revving || pull.off.length() > 0.01 || (reduced && loose2);
  },
  stop: (s) => s.engine.stop(),
});

export function Rosso(props: ToyProps) {
  return <Toy def={rosso} label="Rosso, a flying car. Tap to rev, drag to throw." {...props} />;
}
