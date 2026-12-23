"use client";

import { box, plate } from "./engine/geo";
import { clamp, Spring } from "./engine/motion";
import { createPrint, words } from "./engine/print";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const MOST = 8;
const FLOOR = 0.42; // top of the stand
const TALL = 2.75; // the highest bar
const WIDE = 3.9;
const CAP = 0.2; // height of a bar's rounded top
const LOW = 0.24; // a bar with nothing in it
const GAP = 0.09; // seconds between one bar and the next

export const barChart = defineToy({
  view: { at: [0, 1.62, 0], from: [-1.35, 1.35, 5], w: 4.75, h: 3.85 },
  drag: "turn",
  build(kit) {
    const black = kit.ink("black");
    const all = kit.joint(kit.root);
    kit.add(all, box(WIDE + 0.3, FLOOR, 1.35, 0.12), black, { at: [0, FLOOR / 2, 0] });
    kit.add(all, plate(WIDE + 0.06, 1.05, 0.05, 0.08), kit.ink("steel"), { at: [0, FLOOR + 0.01, 0], line: false });
    // the last bar wears the colour; the ones before it lead up to it
    const bars = Array.from({ length: MOST }, (_, i) => {
      const ink = kit.ink(i === MOST - 1 ? "main" : "cream");
      const g = kit.joint(all, [0, FLOOR, 0]);
      const stem = kit.joint(g);
      kit.add(stem, box(0.62, 1, 0.7, 0.05), ink, { at: [0, 0.5, 0] });
      const cap = kit.joint(g);
      kit.add(cap, box(0.62, CAP * 2, 0.7, 0.09), ink, { at: [0, -CAP, 0] });
      const tag = createPrint(all, { w: 0.66, h: 0.33, at: [0, FLOOR / 2 - 0.01, 0.685], px: 256 });
      return { g, stem, cap, tag, up: new Spring(LOW, 95, 10), landed: true };
    });
    kit.ground(0);
    return { all, bars, at: -10, jolt: new Spring(0, 220, 13) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    if (tap) {
      s.at = time;
      hit("thud", { size: 0.9, gain: 0.5 });
      s.bars.forEach((b) => (b.landed = false));
      act();
    }
    const t = time - s.at;
    const set = typeof props.value === "number" ? clamp(props.value) : null;
    const given = (props.text ?? "").split("|").map((a) => a.trim()).filter(Boolean).slice(-MOST);
    const names = given.length ? given : ["3", "5", "4", "7", "9"];
    const nums = names.map((a) => Math.max(0, Number(a.replace(/[^\d.]/g, "")) || 0));
    const peak = Math.max(...nums, 1e-6);
    const heights = nums.map((n) => n / peak);
    if (set !== null) heights[heights.length - 1] = set;
    const n = heights.length;
    const pitch = WIDE / n;
    let busy = t < 0.3 + n * GAP;
    s.bars.forEach((b, slot) => {
      const i = slot - (MOST - n);
      b.g.visible = b.tag.mesh.visible = i >= 0;
      if (i < 0) return;
      // on a tap they all drop, then rise one after another
      const down = t < 0.22 + i * GAP && !reduced;
      const goal = down ? LOW : LOW + heights[i] * (TALL - LOW);
      const h = Math.max(LOW * 0.7, b.up.to(goal, dt));
      if (!b.landed && !down && h > goal * 0.97) {
        b.landed = true;
        hit("wood", { size: 1.45 - (i / n) * 0.8, gain: 0.7 });
        if (i === n - 1) {
          hit("bell", { size: 1.1, gain: 0.16 });
          s.jolt.v += reduced ? 0 : 1.4;
        }
      }
      busy ||= !b.up.resting;
      const x = (i - (n - 1) / 2) * pitch;
      const w = Math.min(1.25, (pitch * 0.68) / 0.62);
      b.g.position.x = b.tag.mesh.position.x = x;
      b.g.scale.x = w;
      b.stem.scale.y = Math.max(0.01, h - 0.1);
      b.cap.position.y = h;
      const last = i === n - 1;
      const name = set === null ? names[i] : last ? `${Math.round(set * 100)}%` : "";
      b.tag.show(name, words(name, { color: last ? "#ffffff" : "#d8cdb4", pad: 0.06 }));
    });
    const j = s.jolt.to(0, dt);
    s.all.scale.set(1 - j * 0.02, 1 + j * 0.04, 1);
    s.all.rotation.y = Math.sin(time * 0.5) * 0.07 * idle + pointer.x * 0.16;
    return busy || !s.jolt.resting;
  },
});

export function BarChart(props: ToyProps) {
  return <Toy def={barChart} label="Bar chart. Tap to make the bars rise again." {...props} />;
}
