"use client";

import { ball, donut, pod, puck, rod } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { follow, Spring } from "./engine/motion";
import { LOOP_STEPS, play, startLoop, type Loop } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const STEP = 60 / 84 / 4; // a sixteenth at 84 bpm
const MID = 1.6; // height the band curves around
const R = 1.42;
const X: Vec3 = [0, 0, Math.PI / 2];

// the band, over the top from one side to the other, stopping `end` radians short of level
const arc = (r: number, end: number) =>
  Array.from({ length: 25 }, (_, i): Vec3 => {
    const a = end + ((Math.PI - end * 2) * i) / 24;
    return [Math.cos(a) * r, Math.sin(a) * r, 0];
  });

export const headphones = defineToy({
  view: { at: [0, 1.7, 0], from: [2.7, 0.9, 6.2], w: 4.7, h: 4 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const cream = kit.ink("cream");
    const float = kit.joint(kit.root, [0, MID, 0]);
    const band = kit.joint(float);
    kit.add(band, rod(arc(R, 0.3), 0.1), main, { scale: [1, 1, 2.3] });
    kit.add(band, rod(arc(R + 0.082, 0.34), 0.03), cream, { line: false });
    kit.add(band, rod(arc(R - 0.12, 0.85), 0.085), black, { scale: [1, 1, 2.6] });
    const sides = [1, -1].map((s) => {
      kit.add(band, ball(0.1, 28), main, { at: [s * Math.cos(0.3) * R, Math.sin(0.3) * R, 0], scale: [1, 1, 2.3] });
      const half = kit.joint(float);
      // slider and pivot
      kit.add(half, rod([[s * 1.37, 0.44, 0], [s * 1.49, -0.14, 0]], 0.06, false), steel);
      kit.add(half, puck(0.11, 0.16, 0.04), steel, { at: [s * 1.49, -0.18, 0], rot: X });

      const cup = kit.joint(half, [s * 1.44, -0.55, 0]);
      kit.add(cup, pod(0.3, 0.68, 0.57, 0.8), main, { at: [s * 0.08, 0, 0] });
      kit.add(cup, donut(0.4, 0.19), black, { at: [s * -0.22, 0, 0], rot: [0, Math.PI / 2, 0], scale: [0.85, 1.12, 1] });
      kit.add(cup, puck(0.33, 0.07, 0.03), black, { at: [s * -0.2, 0, 0], rot: X, line: false });
      kit.add(cup, donut(0.31, 0.022), cream, { at: [s * 0.365, 0, 0], rot: [0, Math.PI / 2, 0], line: false });
      kit.add(cup, puck(0.2, 0.08, 0.035), steel, { at: [s * 0.37, 0, 0], rot: X });
      return { s, half, cup };
    });
    kit.ground(-0.1);
    return { float, band, sides, loop: null as Loop | null, on: false, since: 0, beat: 0, flex: new Spring(0, 150, 8), lift: new Spring(0, 90, 10) };
  },
  step(s, { time, dt, reduced, idle, tap, pointer, act }) {
    const move = reduced ? 0 : 1;
    // the beat ends after a few bars; without sound, the same length by the clock
    if (s.on && (s.loop ? !s.loop.playing() : (time - s.since) / STEP > LOOP_STEPS)) {
      s.on = false;
      s.loop = null;
      act(false);
    }
    if (tap) {
      s.on = !s.on;
      act(s.on);
      play("switch", { rate: 1.2 });
      s.flex.v += 2.2 * move;
      if (s.on) {
        s.since = time;
        s.loop = startLoop(STEP, (band, step, at) => {
          const i = step % 16;
          if (i === 0 || i === 7 || i === 10) band.kick(at);
          if (i === 4 || i === 12) band.snare(at);
          if (i % 2 === 0) band.hat(at);
          if (i === 0) band.keys(at, step % 32 < 16 ? [261.6, 329.6, 392, 493.9] : [220, 261.6, 329.6, 392], STEP * 12);
          if (i === 0 || i === 10) band.bass(at, step % 32 < 16 ? 65.4 : 55, STEP * 4);
        });
      } else {
        s.loop?.stop();
        s.loop = null;
      }
    }
    const pos = s.on ? (s.loop ? s.loop.position() : (time - s.since) / STEP) : -1;
    const hit = pos < 0 ? 0 : Math.exp(-(pos % 8) / 1.6);
    s.beat = follow(s.beat, hit * move, 30, dt);
    const flex = s.flex.to(0, dt);
    // the band springs open and the cups swing with its ends
    s.band.scale.x = 1 + flex * 0.07;
    for (const { s: side, half, cup } of s.sides) {
      half.position.x = side * flex * 0.1;
      half.rotation.z = side * flex * 0.12;
      cup.scale.setScalar(1 + s.beat * 0.045);
    }
    s.float.position.y = MID + Math.sin(time * 1.6) * 0.06 * idle + s.lift.to(s.on ? 0.14 : 0, dt) * move + s.beat * 0.03;
    s.float.rotation.set(pointer.y * -0.08 * idle, Math.sin(time * 0.45) * 0.22 * idle + pointer.x * 0.2, (s.on ? Math.sin((pos / 16) * Math.PI) * 0.07 : 0) * move);
    return s.on || Math.abs(flex) > 0.002;
  },
  stop(s) {
    s.loop?.stop();
    s.loop = null;
    s.on = false;
  },
});

export function Headphones(props: ToyProps) {
  return <Toy def={headphones} label="Headphones. Tap to play or stop." {...props} />;
}
