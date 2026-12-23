"use client";

import { box, plate } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { clamp, ease, Spring } from "./engine/motion";
import { createPrint, words } from "./engine/print";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const MOST = 12;
const S = 1.18; // a block and the hair of space round it
const UP = 0.42; // seconds they tumble upwards
const FALL = 0.26;
const GAP = 0.1; // between landings
const WIDE = 3.75; // room the words may take
const TALL = 3.2;
const QUARTER = Math.PI / 2;

/** Lines of the word, bottom one first: it breaks at spaces, and long ones break where they must. */
function rowsOf(text: string) {
  const each = Math.max(4, Math.ceil(Math.sqrt(text.length)));
  const rows = text.split(/\s+/).flatMap((w) => (w.length > 6 ? (w.match(new RegExp(`.{1,${each}}`, "g")) ?? []) : [w]));
  return rows.reverse();
}

export const alphabetBlocks = defineToy({
  view: { at: [0, 1.32, 0], from: [1.7, 1.35, 5], w: 4.75, h: 3.95 },
  drag: "turn",
  build(kit) {
    const all = kit.joint(kit.root);
    const cream = kit.ink("cream");
    const paints = [kit.ink("main"), kit.ink("yellow"), kit.ink("blue")];
    // shapes are shared: twelve blocks have 144 panels between them
    const cube = box(1.14, 1.14, 1.14, 0.09);
    const frames = paints.map(() => plate(0.93, 0.93, 0.03, 0.12));
    const inset = plate(0.75, 0.75, 0.03, 0.08);
    const blocks = Array.from({ length: MOST }, (_, i) => {
      const g = kit.joint(all);
      const hue = (i * 2 + Math.floor(i / 3)) % 3;
      kit.add(g, cube, cream);
      // a painted panel let into each side, the letter on the three you can see
      const sides: Vec3[] = [[0, 0, 0], [0, QUARTER, 0], [0, QUARTER * 2, 0], [0, -QUARTER, 0], [-QUARTER, 0, 0], [QUARTER, 0, 0]];
      const prints = sides.map((rot, k) => {
        const f = kit.joint(g, [0, 0, 0], rot);
        kit.add(f, frames[hue], paints[hue], { at: [0, 0, 0.575], rot: [QUARTER, 0, 0] });
        kit.add(f, inset, cream, { at: [0, 0, 0.589], rot: [QUARTER, 0, 0], line: false });
        return k > 1 && k < 4 ? null : createPrint(f, { w: 0.7, h: 0.7, at: [0, 0, 0.609], px: 160 });
      });
      return { g, prints, home: [0, 0, 0], down: true, tilt: ((i * 7) % 11) / 11 - 0.5, bump: new Spring(0, 340, 13) };
    });
    kit.ground(0);
    return { all, blocks, shown: "", count: 0, at: -10, jolt: new Spring(0, 280, 13) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const text = [...(props.text?.trim() || "ABC 123").toUpperCase()].slice(0, MOST + 2).join("");
    if (text !== s.shown) {
      s.shown = text;
      const rows = rowsOf(text);
      const size = Math.min(1, WIDE / (Math.max(...rows.map((r) => [...r].length)) * S), TALL / (rows.length * S));
      s.all.scale.setScalar(size);
      let n = 0;
      rows.forEach((row, r) => [...row].forEach((c, k, all) => {
        const b = s.blocks[n];
        if (!b) return;
        n++;
        b.home = [(k - (all.length - 1) / 2) * S, 0.58 + r * 1.155, (r % 2 ? -0.03 : 0.03) + b.tilt * 0.06];
        b.prints.forEach((p) => p?.show(c, words(c, { pad: 0.02, weight: 900 })));
      }));
      s.count = n;
    }
    const move = reduced ? 0 : 1;
    const total = UP + s.count * GAP + FALL;
    if (tap && time - s.at > total) {
      s.at = time;
      s.blocks.forEach((b) => (b.down = false));
      whoosh(300, 900, 0.4, 0.1);
      [0, 0.05, 0.11].forEach((delay, i) => hit("wood", { size: 0.8 + i * 0.12, gain: 0.35, delay }));
    }
    const t = time - s.at;
    s.blocks.forEach((b, i) => {
      b.g.visible = i < s.count;
      if (!b.g.visible) return;
      const land = UP + i * GAP + FALL;
      if (!b.down && t >= land) {
        b.down = true;
        hit("wood", { size: 1.15 - i * 0.03, gain: 0.6 });
        hit("clack", { size: 1.2, gain: 0.3 });
        b.bump.v -= 2.2 * move;
        s.jolt.v -= 0.9 * move;
        if (i === s.count - 1) act(s.shown);
      }
      const [x, y, z] = b.home;
      const rise = ease(0, UP, t);
      const drop = clamp((t - land + FALL) / FALL);
      const air = b.down ? 0 : rise * (1 - drop * drop) * move;
      // it turns over whole times, so its letter comes back to the front
      const roll = b.down ? 0 : ease(0, land, t) * Math.PI * 2 * move;
      const flip = i % 2 ? 1 : -1;
      b.g.position.set(x * (1 + air * 0.09), y + air * (0.55 + y * 0.18), z + air * b.tilt * 1.6);
      b.g.rotation.set(roll * flip, b.tilt * 0.12 + b.tilt * air, i % 3 ? 0 : roll);
      b.g.scale.setScalar(1 + b.bump.to(0, dt) * 0.02 - air * 0.12);
    });
    s.all.position.y = Math.max(0, s.jolt.to(0, dt)) * 0.03;
    s.all.rotation.y = Math.sin(time * 0.5) * 0.07 * idle + pointer.x * 0.18;
    return t < total || !s.jolt.resting;
  },
});

export function AlphabetBlocks(props: ToyProps) {
  return <Toy def={alphabetBlocks} label="Alphabet blocks. Tap to tumble them and spell the word." {...props} />;
}
