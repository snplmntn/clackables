"use client";

import * as THREE from "three";
import { ball, box, rod, slab, starShape } from "./engine/geo";
import { Spring, type Vec3 } from "./engine/motion";
import { createDots } from "./engine/particles";
import { createPrint, words, type Draw } from "./engine/print";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const COLS = 4;
const ROWS = 6;
const CELL = 0.62;
const LOW = 0.62; // height of the bottom row's middle
const FACE = 0.35; // how far forward the front is
// the doors are out of order, as they should be
const DAYS = [7, 18, 3, 12, 22, 10, 15, 1, 5, 24, 20, 9, 14, 2, 11, 17, 19, 8, 23, 6, 4, 13, 16, 21];
const spot = (i: number): Vec3 => [((i % COLS) - (COLS - 1) / 2) * CELL, LOW + (ROWS - 1 - Math.floor(i / COLS)) * CELL, FACE];

/** Today's door in December, the last one the rest of the year. `text` names another day: "12". */
function today(text?: string) {
  const own = Number.parseInt(text ?? "", 10);
  if (own >= 1 && own <= 24) return own;
  const now = new Date();
  return now.getMonth() === 11 ? Math.min(24, now.getDate()) : 24;
}

export const adventCalendar = defineToy({
  view: { at: [0, 2.68, 0], from: [1.15, 0.7, 6], w: 4.4, h: 5.75 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream");
    const gold = kit.ink("yellow");
    const snow = kit.ink("#f7fafd", 0);
    const house = kit.joint(kit.root);
    const [w, eave, peak] = [1.42, 4.12, 5.0];
    kit.add(house, slab(new THREE.Shape().moveTo(-w, 0.1).lineTo(w, 0.1).lineTo(w, eave).lineTo(0, peak).lineTo(-w, eave).lineTo(-w, 0.1), FACE * 2, 0.05), main);
    kit.add(house, box(w * 2 + 0.24, 0.2, FACE * 2 + 0.24, 0.07), cream, { at: [0, 0.1, 0] });
    // snow on the gable, hanging over the edge in scallops
    const run = Math.hypot(w + 0.2, (peak - eave) * 1.14);
    for (const s of [1, -1]) {
      const side = kit.joint(house, [0, peak + 0.05, 0], [0, s > 0 ? 0 : Math.PI, 0]);
      const lean = kit.joint(side, [0, 0, 0], [0, 0, -Math.atan2(peak - eave, w)]);
      const drift = new THREE.Shape().moveTo(-0.04, 0.17).lineTo(run - 0.1, 0.13).quadraticCurveTo(run + 0.08, 0.1, run, -0.1);
      const n = 5;
      for (let i = 0; i < n; i++) {
        const [a, b] = [run - (run * i) / n, run - (run * (i + 1)) / n];
        drift.quadraticCurveTo((a + b) / 2, i % 2 ? -0.26 : -0.14, b, -0.03);
      }
      drift.lineTo(-0.04, 0.17);
      kit.add(lean, slab(drift, FACE * 2 + 0.26, 0.06), snow);
    }
    kit.add(house, rod([[0, peak + 0.13, -FACE - 0.1], [0, peak + 0.13, FACE + 0.1]], 0.13, false), snow);
    for (const z of [1, -1]) kit.add(house, ball(0.13, 20), snow, { at: [0, peak + 0.13, z * (FACE + 0.08)], scale: [1, 1, 0.5] });
    kit.add(house, slab(starShape(0.26, 0.5), 0.12, 0.04), gold, { at: [0, 4.36, FACE + 0.05] });

    // closed doors in two colours, numbered
    const slabs = [cream, kit.ink("#1c8a4d")].map((f) => kit.many(house, box(0.52, 0.52, 0.07, 0.035), f, DAYS.length / 2));
    const knobs = kit.many(house, ball(0.034, 12), gold, DAYS.length, false);
    const size = { w: COLS * CELL, h: ROWS * CELL };
    const numbers = createPrint(house, { ...size, at: [0, LOW + ((ROWS - 1) / 2) * CELL, FACE + 0.062], px: 900 });

    // today's: a gold door on a hinge, a lit recess and what is inside
    const cell = kit.joint(house);
    kit.add(cell, box(0.6, 0.6, 0.05, 0.02), gold, { at: [0, 0, 0.005] });
    kit.add(cell, box(0.5, 0.5, 0.02, 0.005), kit.glow("#1b1b20"), { at: [0, 0, 0.028], line: false });
    const door = kit.joint(cell, [-0.26, 0, 0.04]);
    kit.add(door, box(0.52, 0.52, 0.07, 0.03), gold, { at: [0.26, 0, 0.03] });
    kit.add(door, ball(0.045, 14), main, { at: [0.45, 0, 0.075] });
    const plate = createPrint(door, { w: 0.44, h: 0.44, at: [0.24, 0, 0.068], px: 160 });
    const gift = kit.joint(cell, [0, 0, 0.1]);
    kit.add(gift, box(0.5, 0.44, 0.4, 0.04), cream);
    for (const r of [0, Math.PI / 2]) kit.add(gift, box(r ? 0.42 : 0.52, 0.46, 0.1, 0.01), main, { rot: [0, r, 0], line: false });
    for (const s of [1, -1]) kit.add(gift, rod([[0, 0.22, 0], [s * 0.15, 0.42, 0], [s * 0.21, 0.3, 0], [0, 0.22, 0]], 0.04), main);
    kit.ground(0);
    return { house, slabs, knobs, numbers, cell, door, plate, gift, day: 0, open: false, shut: true, at: -10, hinge: new Spring(0, 90, 8), out: new Spring(0, 110, 8), jolt: new Spring(0, 190, 10), bits: createDots(kit, "#ffc21a", 40, 0.2), p: new THREE.Vector3(), v: new THREE.Vector3(), m: new THREE.Matrix4() };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const move = reduced ? 0 : 1;
    const day = today(props.text);
    if (day !== s.day) {
      s.day = day;
      const here = DAYS.indexOf(day);
      s.cell.position.set(...spot(here));
      const used = [0, 0];
      DAYS.forEach((_, i) => {
        const c = (i + Math.floor(i / COLS)) % 2;
        const [x, y, z] = spot(i);
        const k = i === here ? 0.001 : 1; // today's is a door of its own
        s.slabs[c].setMatrixAt(used[c]++, s.m.makeScale(k, k, k).setPosition(x, y, z + 0.02));
        s.knobs.setMatrixAt(i, s.m.makeScale(k, k, k).setPosition(x + 0.2, y, z + 0.06));
      });
      for (const mesh of [...s.slabs, s.knobs]) mesh.instanceMatrix.needsUpdate = true;
      const all: Draw = (x, w, h) => {
        x.font = `800 ${(h / ROWS) * 0.42}px ${getComputedStyle(document.body).fontFamily}`;
        x.textAlign = "center";
        x.textBaseline = "middle";
        DAYS.forEach((n, i) => {
          if (n === day) return;
          x.fillStyle = (i + Math.floor(i / COLS)) % 2 ? "#fff4dc" : "#131316";
          x.fillText(String(n), (((i % COLS) + 0.46) * w) / COLS, ((Math.floor(i / COLS) + 0.52) * h) / ROWS);
        });
      };
      s.numbers.show(String(day), all);
      s.plate.show(String(day), words(String(day), { weight: 800, pad: 0.16 }));
    }
    const set = typeof props.value === "boolean" ? props.value : null;
    const was = s.open;
    if (tap) {
      if (set === null) s.open = !s.open;
      act(set === null ? s.open : !set);
    }
    if (set !== null) s.open = set;
    if (s.open !== was) {
      s.at = time;
      hit("latch", { size: 0.9, gain: 0.35 });
      if (s.open) {
        whoosh(500, 1500, 0.3, 0.07);
        hit("pop", { size: 1, gain: 0.45, delay: 0.22 });
        [0.8, 0.67, 0.5].forEach((size, i) => hit("bell", { size, gain: 0.24, delay: 0.28 + i * 0.12 }));
        s.jolt.v += 1.6 * move;
        if (!reduced) for (let i = 0; i < 26; i++) s.bits.emit(s.p.copy(s.cell.position).setZ(FACE + 0.3), s.v.set(Math.cos(i * 2.4) * (0.6 + (i % 4) * 0.3), Math.sin(i * 2.4) * 0.9 + 0.9, 0.8), 0.6 + (i % 4) * 0.1);
      }
    }
    // the present goes in before the door shuts, and comes out after it opens
    const t = time - s.at;
    const out = Math.max(0, s.out.to(s.open && t > 0.18 ? 1 : 0, dt));
    s.gift.visible = out > 0.03;
    s.gift.scale.setScalar(Math.max(0.01, 0.35 + out * 0.95));
    s.gift.position.z = 0.02 + out * 0.42;
    s.gift.rotation.set(0.12 * out, Math.sin(time * 0.9) * 0.25 * idle * out + (1 - out) * 1.2, 0);
    let k = s.hinge.to(s.open || t < 0.2 ? 1 : 0, dt);
    if (k <= 0) {
      if (!s.shut && !s.open) {
        s.shut = true;
        hit("wood", { size: 0.7, gain: 0.45 });
        s.jolt.v -= 1.2 * move;
      }
      k = s.hinge.x = 0;
      s.hinge.v = 0;
    } else if (k > 0.2) s.shut = false;
    s.door.rotation.y = -k * 2.2;
    const j = s.jolt.to(0, dt);
    s.house.rotation.z = j * 0.02;
    s.house.rotation.y = Math.sin(time * 0.45) * 0.08 * idle + pointer.x * 0.18;
    const loose = s.bits.step(dt, 3.5);
    return t < 1.4 || loose || !s.hinge.resting;
  },
});

export function AdventCalendar(props: ToyProps) {
  return <Toy def={adventCalendar} label="Advent calendar. Tap to open today's door." {...props} />;
}
