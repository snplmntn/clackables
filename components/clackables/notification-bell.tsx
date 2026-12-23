"use client";

import { ball, donut, puck, turned } from "./engine/geo";
import { Spring } from "./engine/motion";
import { createPrint, words } from "./engine/print";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const TOP = 3.3; // the pin it hangs from

export const notificationBell = defineToy({
  view: { at: [0.05, 1.8, 0], from: [0.6, 0.55, 5], w: 3.9, h: 4.05 },
  drag: "turn",
  main: "yellow",
  build(kit) {
    const main = kit.ink("main");
    const all = kit.joint(kit.root);
    const swing = kit.joint(all, [0, TOP, 0]);
    kit.add(swing, donut(0.24, 0.085), main);
    // shoulder, waist and flared lip, hollow underneath
    kit.add(swing, turned([[0, -1.9], [0.9, -2.0], [1.2, -2.5], [1.4, -2.5], [1.4, -2.34], [1.16, -2.1], [0.98, -1.75], [0.9, -1.1], [0.72, -0.62], [0.34, -0.34], [0, -0.3]], 0.12, 64), main);
    kit.add(swing, donut(0.985, 0.04), main, { at: [0, -1.66, 0], rot: [Math.PI / 2, 0, 0] });
    kit.add(swing, donut(1.385, 0.045), kit.ink("cream"), { at: [0, -2.36, 0], rot: [Math.PI / 2, 0, 0], line: false });
    const clapper = kit.joint(swing, [0, -1.5, 0]);
    kit.add(clapper, ball(0.36), kit.ink("black"), { at: [0, -1.12, 0] });
    // the badge rides on the bell's shoulder, always facing out
    const badge = kit.joint(all, [0.92, 2.62, 0.95]);
    kit.add(badge, puck(0.47, 0.18, 0.06), kit.ink("cream"), { rot: [Math.PI / 2, 0, 0] });
    kit.add(badge, puck(0.39, 0.06, 0.02), kit.ink("red", 0), { at: [0, 0, 0.09], rot: [Math.PI / 2, 0, 0], line: false });
    const label = createPrint(badge, { w: 0.6, h: 0.5, at: [0, 0, 0.13], px: 256 });
    kit.ground(0);
    return { all, swing, clapper, badge, label, count: 3, side: 0, sway: new Spring(0, 62, 1.9), lag: new Spring(0, 40, 2.4), pop: new Spring(1, 220, 9) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    if (tap) {
      s.count = s.count >= 99 ? 1 : s.count + 1;
      // a second tap pushes it the way it is already going
      s.sway.v += (s.sway.v < 0 ? -1 : 1) * (reduced ? 0 : 2.9);
      s.pop.v += reduced ? 0 : 7;
      hit("bell", { size: 1.25, gain: 0.6 });
      hit("pop", { size: 0.9, gain: 0.3 });
      act(s.count);
    }
    const text = props.text?.trim() || String(s.count);
    s.label.show(text, words(text, { color: "#ffffff", pad: 0.04 }));
    const a = Math.max(-0.45, Math.min(0.45, s.sway.to(0, dt)));
    s.swing.rotation.z = a + Math.sin(time * 1.2) * 0.03 * idle;
    // the clapper trails the bell and strikes at each end of the swing
    const lag = Math.max(-0.42, Math.min(0.42, s.lag.to(-a * 1.7, dt)));
    s.clapper.rotation.z = lag;
    const side = Math.abs(lag) > 0.16 ? Math.sign(lag) : 0;
    if (side && side !== s.side) {
      if (s.side && !reduced) hit("bell", { size: 1.25 + (side > 0 ? 0.03 : 0), gain: Math.min(0.5, Math.abs(lag) * 1.1) });
      s.side = side;
    }
    s.badge.scale.setScalar(Math.max(0.2, s.pop.to(1, dt)));
    s.badge.position.set(0.92 + Math.sin(a) * 0.55, 2.62 + Math.sin(a) * 0.45, 0.95);
    s.badge.rotation.z = a * 0.4;
    s.all.rotation.y = Math.sin(time * 0.5) * 0.08 * idle + pointer.x * 0.18;
    return !s.sway.resting || !s.pop.resting || !s.lag.resting;
  },
});

export function NotificationBell(props: ToyProps) {
  return <Toy def={notificationBell} label="Notification bell. Tap to ring it." {...props} />;
}
