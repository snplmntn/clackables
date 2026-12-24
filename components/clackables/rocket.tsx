"use client";

import * as THREE from "three";
import { donut, pod, puck, ring, slab, turned } from "./engine/geo";
import { clamp, ease, lerp, Spring, track } from "./engine/motion";
import { createDots, createFlame, createPuffs } from "./engine/particles";
import { blip, drone, play, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

// The flight, in seconds from the tap.
const ARM_OUT = 0.1; // the countdown starts
const IGNITE = 0.95;
const LIFT = 1.75;
const GONE = 3.1;
const BACK = 3.7;
const LAND = 6.0;
const DONE = 7.3;

const PAD = 0.26; // height of the pad's deck
const SKY = 6.2; // how far up it goes: out of the frame

// The hull's radius at each height, from one smooth curve, so every section meets the next.
const SHAPE = new THREE.SplineCurve([
  [0.3, 0.5], [0.41, 0.85], [0.49, 1.35], [0.5, 1.8], [0.45, 2.25], [0.33, 2.7], [0.17, 3.08], [0.015, 3.34],
].map(([r, y]) => new THREE.Vector2(r, y)));
const SAMPLES = SHAPE.getPoints(240);
const radius = (y: number) => {
  const i = SAMPLES.findIndex((p) => p.y >= y);
  if (i < 1) return SAMPLES[i < 0 ? SAMPLES.length - 1 : 0].x;
  const [a, b] = [SAMPLES[i - 1], SAMPLES[i]];
  return lerp(a.x, b.x, (y - a.y) / (b.y - a.y));
};
/** The hull between two heights, standing `lift` proud of the curve. */
const section = (y0: number, y1: number, lift = 0) => {
  const n = 22;
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const y = lerp(y0, y1, i / n);
    return new THREE.Vector2(Math.max(0.001, radius(y) + lift), y);
  });
  return new THREE.LatheGeometry([new THREE.Vector2(0.001, y0), ...pts, new THREE.Vector2(0.001, y1)], 64);
};

function finShape() {
  const f = new THREE.Shape();
  f.moveTo(0, 0.3);
  f.bezierCurveTo(0.2, 0.22, 0.3, 0.04, 0.34, -0.22);
  f.lineTo(0.52, -0.22);
  f.bezierCurveTo(0.52, 0.22, 0.3, 0.72, 0, 1.1);
  f.closePath();
  return f;
}

export const rocket = defineToy({
  view: { at: [0, 1.7, 0], from: [1.5, 1.35, 6.6], w: 3.85, h: 4.65 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const steel = kit.ink("steel");
    const black = kit.ink("black");
    const flat: [number, number, number] = [Math.PI / 2, 0, 0];

    // ---------- a low launch disc with a lit ring ----------
    const pad = kit.joint(kit.root);
    kit.add(pad, turned([[0, 0], [1.15, 0], [1.15, 0.1], [1, PAD - 0.02], [0, PAD - 0.02]], 0.06, 72), black);
    kit.add(pad, ring(0.86, 0.94, 0.04, 0.015, 72), steel, { at: [0, PAD - 0.01, 0] });
    const lamps = kit.joint(pad, [0, PAD, 0]);
    kit.add(lamps, donut(0.6, 0.025), kit.glow("#ff8a3c"), { rot: flat, line: false });

    // ---------- rocket ----------
    const ship = kit.joint(kit.root, [0, PAD, 0]);
    const body = kit.joint(ship);
    kit.add(body, section(0.5, 0.82, 0.006), black);
    kit.add(body, section(0.82, 3.34), main);
    kit.add(body, donut(radius(0.82) + 0.004, 0.018), steel, { at: [0, 0.82, 0], rot: flat });
    kit.add(body, section(2.62, 2.7, 0.006), cream, { line: false });
    kit.add(body, turned([[0.12, 0.16], [0.27, 0.13], [0.23, 0.25], [0.15, 0.45], [0.1, 0.45]], 0.02), steel);
    kit.add(body, puck(0.24, 0.1, 0.02), black, { at: [0, 0.47, 0] });

    // one dark canopy, the same teardrop as Rosso's
    const lean = Math.atan2(radius(2.25) - radius(1.85), 0.4);
    kit.add(body, pod(0.17, 0.36, 0.1), black, { at: [0, 2.05, radius(2.05) - 0.02], rot: [lean, 0, 0] });

    // three swept fins
    const feet = [1, 3, 5].map((k) => Math.PI / 2 + ((k - 1) * Math.PI) / 3).map((a) => {
      const fin = kit.joint(body, [0, 0, 0], [0, a, 0]);
      kit.add(fin, slab(finShape(), 0.09, 0.035), black, { at: [0.33, 0.4, 0] });
      const foot = kit.joint(ship, [0, 0, 0], [0, a, 0]);
      kit.add(foot, puck(0.075, 0.2, 0.04), steel, { at: [0.76, 0.1, 0] });
      return foot;
    });

    const flame = createFlame(kit, body, 0.24, 1.5);
    flame.joint.position.y = 0.2;
    kit.ground(0);

    return {
      pad, lamps, ship, body, flame, feet,
      smoke: createPuffs(kit, "steel", 64),
      sparks: createDots(kit, "#ff8a3c", 160, 0.07),
      rumble: drone("rumble"),
      squash: new Spring(0, 210, 11),
      from: -1e6,
      fired: 0,
      shed: 0,
    };
  },
  step(s, { time, dt, reduced, idle, tap, pointer, act }) {
    let t = time - s.from;
    if (tap && !(t < DONE)) {
      s.from = time;
      s.fired = 0;
      t = 0;
      act();
    } else if (tap) blip(330, { dur: 0.06, gain: 0.05 });
    const flying = t < DONE;
    const travel = reduced ? 0 : 1;

    // each sound once, as the flight passes its moment
    const cues: [number, () => void][] = [
      [ARM_OUT, () => blip(660, { dur: 0.1, gain: 0.08 })],
      [ARM_OUT + 0.3, () => blip(660, { dur: 0.1, gain: 0.08 })],
      [ARM_OUT + 0.6, () => blip(990, { dur: 0.22, gain: 0.08 })],
      [IGNITE, () => (play("impact", { rate: 0.7, gain: 0.6 }), whoosh(200, 900, 0.5, 0.35))],
      [LIFT, () => whoosh(300, 2200, 1.3, 0.4)],
      [LAND, () => (play("impact", { rate: 0.9, gain: 0.8 }), play("clunk", { delay: 0.05 }))],
      [DONE - 0.3, () => (play("clunk", { rate: 1.3, gain: 0.7 }), play("ping", { rate: 1.2, delay: 0.1 }))],
    ];
    while (flying && s.fired < cues.length && t >= cues[s.fired][0]) cues[s.fired++][1]();

    // ---------- thrust and height ----------
    const thrust = !flying ? 0
      : t < GONE ? track(t, [[IGNITE, 0], [IGNITE + 0.12, 0.75], [LIFT - 0.15, 0.6], [LIFT + 0.15, 1.15], [GONE - 0.5, 1.15], [GONE, 0.4]])
      : track(t, [[BACK, 0.4], [BACK + 0.6, 0.7], [LAND - 0.5, 1], [LAND - 0.02, 0.45], [LAND + 0.1, 0]]);
    const up = clamp((t - LIFT) / (GONE - LIFT));
    const down = clamp((t - BACK) / (LAND - BACK));
    const high = !flying ? 0 : t < GONE ? SKY * up ** 2.6 : t < BACK ? SKY : SKY * (1 - down) ** 2.4;
    const alt = high * travel;
    s.ship.position.y = PAD + alt;
    const near = 1 - clamp(alt / 2.2);
    s.rumble.set(thrust * (0.35 + 0.65 * (1 - clamp(alt / SKY))));

    // it crouches before the push, stretches as it leaves, and sinks onto its legs coming home
    const crouch = !flying ? 0
      : track(t, [[ARM_OUT + 0.4, 0], [IGNITE - 0.05, 0.5], [LIFT - 0.3, 1], [LIFT, 1.1], [LIFT + 0.18, -0.9], [GONE, -0.5], [LAND - 0.02, -0.3], [LAND + 0.05, 1.7], [LAND + 0.3, 0]]);
    const c = s.squash.to(crouch * travel, dt);
    const shake = thrust * (alt > 0.02 ? 0.35 : 1) * travel;
    s.body.position.set(Math.sin(time * 83) * 0.012 * shake, -c * 0.07 * near, Math.sin(time * 71) * 0.01 * shake);
    s.body.scale.set(1 + c * 0.035, 1 - c * 0.045, 1 + c * 0.035);
    s.feet.forEach((f) => (f.position.y = alt > 0.02 ? -0.03 * Math.min(1, alt * 6) : 0));
    const adrift = t > BACK && t < LAND ? (1 - down) : 0;
    s.ship.rotation.z = (Math.sin(t * 2.6) * 0.09 * adrift + Math.sin(t * 9) * 0.008 * up) * travel;
    s.ship.position.x = Math.sin(t * 1.9) * 0.22 * adrift * travel;
    s.ship.rotation.y = (t < GONE ? up * 0.8 : flying ? (1 - ease(0, 1, down)) * -0.9 : 0) * travel;
    if (!flying) s.body.rotation.z = Math.sin(time * 1.4) * 0.006 * idle;

    // ---------- flame ----------
    // on the pad it has nowhere to go
    s.flame.burn(thrust, time, alt < 0.05 ? 0.16 : clamp((alt + 0.2) / 1.5, 0.16, 1));

    // ---------- smoke rolls out along the deck, and trails the climb ----------
    if (thrust > 0.1 && !reduced && (alt < 1.6 || t < GONE)) {
      s.shed += dt * thrust * (alt < 1.6 ? 30 : 80);
      for (; s.shed > 1; s.shed--) {
        const a = Math.random() * Math.PI * 2;
        const low = alt < 1.6;
        const p = new THREE.Vector3(Math.cos(a) * 0.3 + s.ship.position.x, low ? PAD + 0.1 : PAD + alt - 1.1, Math.sin(a) * 0.3);
        const out = low ? 2.1 + Math.random() * 1.6 : 0.1;
        const v = new THREE.Vector3(Math.cos(a) * out, low ? 0.15 + Math.random() * 0.5 : -0.8, Math.sin(a) * out);
        s.smoke.emit(p, v, (low ? 0.15 : 0.11) + Math.random() * (low ? 0.1 : 0.06), low ? 0.8 + Math.random() * 0.7 : 0.4);
        if (Math.random() < 0.6) s.sparks.emit(p.clone(), v.clone().multiplyScalar(1.5).setY(0.6 + Math.random() * 1.6), 0.5);
      }
    }
    const smoking = s.smoke.step(dt);
    s.sparks.step(dt, 4);

    // ---------- the ring counts down, then breathes ----------
    s.lamps.visible = !flying || t > IGNITE || Math.sin(t * 20) > 0;
    s.lamps.scale.setScalar(1 + (flying ? thrust * 0.12 : Math.sin(time * 2) * 0.02 * idle));
    if (!flying) s.ship.rotation.y = pointer.x * 0.2;
    return flying || smoking;
  },
  stop: (s) => s.rumble.stop(),
});

export function Rocket(props: ToyProps) {
  return <Toy def={rocket} label="Rocket. Tap to launch." {...props} />;
}
