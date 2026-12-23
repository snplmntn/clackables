"use client";

import { box, turned } from "./engine/geo";
import { lerp } from "./engine/motion";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const FOOT = 1.12; // half the width of the base
const TALL = 3.1;
const LAST = 3; // seconds until it stands still
const side = (y: number) => lerp(0.86, 0.17, (y - 0.24) / (TALL - 0.24));

export const trafficCone = defineToy({
  view: { at: [0, 1.52, 0], from: [1.2, 1.5, 5], w: 3.9, h: 3.85 },
  drag: "turn",
  main: "orange",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const cream = kit.ink("cream");
    const turn = kit.joint(kit.root);
    const cone = kit.joint(turn);
    const at = kit.joint(cone, [0, 0, 0], [0, 0.35, 0]);
    // a heavy rubber foot with a step, then the cone and its two sleeves
    kit.add(at, box(FOOT * 2, 0.2, FOOT * 2, 0.09), black, { at: [0, 0.12, 0] });
    for (const x of [1, -1]) for (const z of [1, -1]) kit.add(at, box(0.42, 0.06, 0.42, 0.025), black, { at: [x * 0.84, 0.03, z * 0.84] });
    kit.add(at, turned([[0, 0.2], [1.0, 0.2], [0.98, 0.3], [side(0.4) + 0.02, 0.42], [side(TALL - 0.08), TALL - 0.08], [0.15, TALL], [0.1, TALL], [0.1, TALL - 0.3], [0, TALL - 0.3]], 0.05, 64), main);
    kit.add(at, turned([[0.1, TALL - 0.02], [0, TALL - 0.28]], 0, 32), kit.glow("#1b1b20"), { line: false });
    for (const [a, b] of [[0.98, 1.56], [1.98, 2.4]]) {
      kit.add(at, turned([[side(a) - 0.02, a], [side(a) + 0.025, a + 0.01], [side(b) + 0.025, b - 0.01], [side(b) - 0.02, b]], 0.01, 64), cream);
    }
    kit.ground(0);
    return { turn, cone, at: -10, going: false, dir: 0.6, knocks: 0, size: 1, side: 1 };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap) {
      s.side = -s.side;
      Object.assign(s, { going: true, at: time, knocks: 0, dir: s.side * 1.35 });
      hit("rubber", { size: 1, gain: 0.6 });
      whoosh(250, 520, 0.3, 0.12);
      act();
    }
    const t = s.going ? time - s.at : LAST;
    // it rocks from edge to edge: each fall shorter and quicker than the last, the edge creeping round
    let lean = 0;
    if (s.going) {
      let start = 0;
      let high = reduced ? 0.12 : 0.72;
      let long = 0.95;
      let n = 0;
      while (t > start + long && n < 9) {
        start += long;
        high *= 0.5;
        long *= 0.74;
        n++;
      }
      const u = (t - start) / long;
      lean = n < 9 ? high * 4 * u * (1 - u) : 0;
      if (n > s.knocks) {
        s.knocks = n;
        const loud = 0.62 ** n * 1.5;
        hit("rubber", { size: 1.35, gain: Math.min(0.9, loud) });
        hit("thud", { size: 1.1, gain: Math.min(0.7, loud * 0.7) });
        s.dir += Math.PI + 0.35;
      }
      s.dir += lean * dt * 0.9 * s.side;
      if (n >= 9) s.going = false;
    }
    // tip about the edge that is on the floor, so the foot never sinks
    const [x, z] = [Math.sin(s.dir), Math.cos(s.dir)];
    const r = FOOT / Math.max(Math.abs(Math.sin(s.dir - 0.35)), Math.abs(Math.cos(s.dir - 0.35)));
    s.cone.quaternion.set(z * Math.sin(lean / 2), 0, -x * Math.sin(lean / 2), Math.cos(lean / 2));
    const back = r * (1 - Math.cos(lean));
    // the body slides back under the tip, which keeps it in the middle
    s.cone.position.set(x * (back - lean * 0.9), r * Math.sin(lean), z * (back - lean * 0.9));
    s.turn.rotation.y = Math.sin(time * 0.5) * 0.1 * idle + pointer.x * 0.2;
    s.turn.rotation.z = Math.sin(time * 1.1) * 0.006 * idle * (s.going ? 0 : 1);
    return s.going;
  },
});

export function TrafficCone(props: ToyProps) {
  return <Toy def={trafficCone} label="Traffic cone. Tap to knock it." {...props} />;
}
