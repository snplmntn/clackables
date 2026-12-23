"use client";

import * as THREE from "three";
import { box, rod, slab } from "./engine/geo";
import type { Kit } from "./engine/ink";
import { Spring } from "./engine/motion";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const SAMPLE = "Make things move | Come say hello | Open for work";
const BOARDS = [{ cols: 8, rows: 3 }, { cols: 12, rows: 4 }, { cols: 16, rows: 6 }]; // the longest message picks one
const [CW, CH] = [0.6, 1.04];
const [PX, PY] = [0.67, 1.13];
const HALF = CH / 2 - 0.015;
const FLIP = 0.075; // seconds one flap takes to fall
const NOISE = "AEKMRSTX2470";
const GRID = 10; // glyphs along one side of the sheet of letters
const m = new THREE.Matrix4();

function rounded(w: number, h: number, r: number, path: THREE.Path = new THREE.Shape()) {
  const [x, y] = [w / 2, h / 2];
  path.moveTo(-x + r, -y).lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  path.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  path.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  return path;
}

/** Every letter in use, drawn once onto one sheet; returns a letter's place on it. */
function letters() {
  const c = document.createElement("canvas");
  c.width = c.height = 1280;
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const slots = new Map<string, number>([[" ", 0]]);
  const draw = (ch: string, i: number) => {
    const x = c.getContext("2d")!;
    const s = 1280 / GRID;
    const [cx, cy] = [(i % GRID) * s, Math.floor(i / GRID) * s];
    x.clearRect(cx, cy, s, s);
    x.save();
    x.beginPath();
    x.rect(cx, cy, s, s);
    x.clip();
    x.translate(cx + s / 2, cy + s / 2);
    x.scale(CH / CW, 1);
    x.fillStyle = "#fff4dc";
    x.textAlign = "center";
    x.font = `700 ${s * 0.86}px ${getComputedStyle(document.body).fontFamily}`;
    const w = x.measureText(ch).width;
    const cap = x.measureText("H").actualBoundingBoxAscent;
    x.scale(Math.min(1, ((s * 0.86 * CW) / CH) / w), 1);
    x.fillText(ch, 0, cap / 2);
    x.restore();
    map.needsUpdate = true;
  };
  void document.fonts.ready.then(() => slots.forEach((i, ch) => draw(ch, i)));
  return {
    map,
    of(ch: string) {
      const had = slots.get(ch);
      if (had !== undefined) return had;
      if (slots.size >= GRID * GRID) return 0;
      slots.set(ch, slots.size);
      draw(ch, slots.size - 1);
      return slots.size - 1;
    },
  };
}

/** Breaks a message into rows, both ways centred. */
function lay(text: string, cols: number, rows: number) {
  const out: string[] = [];
  for (let word of text.toUpperCase().split(/\s+/).filter(Boolean)) {
    const last = out[out.length - 1];
    if (last !== undefined && last.length + 1 + word.length <= cols) out[out.length - 1] = `${last} ${word}`;
    else for (; word; word = word.slice(cols)) out.push(word.slice(0, cols));
  }
  const top = Math.max(0, Math.floor((rows - out.length) / 2));
  const cells = Array.from({ length: rows }, (_, r) => {
    const line = out[r - top] ?? "";
    return line.padStart(line.length + Math.floor((cols - line.length) / 2)).padEnd(cols);
  }).join("");
  return { cells, fits: out.length <= rows };
}

function board(kit: Kit, map: THREE.Texture, cols: number, rows: number) {
  const g = kit.joint(kit.root);
  const [w, h] = [cols * PX, rows * PY];
  g.scale.setScalar(5.95 / (w + 0.6));
  const black = kit.ink("black", 0);
  const shape = rounded(w + 0.62, h + 0.62, 0.3) as THREE.Shape;
  shape.holes.push(rounded(w + 0.08, h + 0.08, 0.08, new THREE.Path()));
  kit.add(g, slab(shape, 0.72, 0.07), kit.ink("main"), { at: [0, 0, 0.05] });
  kit.add(g, box(w + 0.3, h + 0.3, 0.2, 0.05), kit.ink("#1d1d22", 0), { at: [0, 0, -0.18], line: false });
  for (const s of [1, -1]) {
    // hung from the ceiling, like the ones in stations
    kit.add(g, rod([[s * w * 0.32, h / 2 + 0.2, 0], [s * w * 0.32, h / 2 + 0.85, 0]], 0.065, false), kit.ink("steel"));
    kit.add(g, box(0.42, 0.14, 0.42, 0.04), black, { at: [s * w * 0.32, h / 2 + 0.34, 0] });
  }
  const cells = Array.from({ length: cols * rows }, (_, i) => {
    const x = ((i % cols) - (cols - 1) / 2) * PX;
    const y = ((rows - 1) / 2 - Math.floor(i / cols)) * PY;
    for (const s of [1, -1]) kit.add(g, box(CW, HALF, 0.07, 0.03), black, { at: [x, y + s * (HALF / 2 + 0.012), 0], line: false });
    return { x, y, from: 0, to: 0, queue: [] as number[], start: -10 };
  });
  const flaps = kit.many(g, box(CW, HALF, 0.035, 0.012).translate(0, HALF / 2 + 0.012, 0), black, cells.length, false);
  // three printed halves to a cell: the one above, the one below and the one falling
  const geo = new THREE.BufferGeometry();
  const quads = cells.length * 3;
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(quads * 12), 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(quads * 8), 2));
  geo.setIndex(Array.from({ length: quads }, (_, q) => [0, 1, 2, 2, 1, 3].map((k) => q * 4 + k)).flat());
  const print = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  print.frustumCulled = false;
  g.add(print);
  return { g, cols, rows, cells, flaps, geo };
}
type Board = ReturnType<typeof board>;

/** Half a letter: `up` picks which half, `a` is how far its flap has fallen, `lift` how proud it is printed. */
function half(b: Board, q: number, x: number, y: number, z: number, glyph: number, up: boolean, a: number, lift: number) {
  const p = b.geo.attributes.position;
  const uv = b.geo.attributes.uv;
  const n = a < Math.PI / 2 ? 1 : -1;
  const [u, v] = [(glyph % GRID) / GRID, 1 - Math.floor(glyph / GRID) / GRID];
  for (let k = 0; k < 4; k++) {
    const d = k < 2 ? 0.012 : HALF;
    const side = k % 2;
    p.setXYZ(q * 4 + k, x + (side - 0.5) * CW, y + Math.cos(a) * d - Math.sin(a) * lift * n, z + Math.sin(a) * d + Math.cos(a) * lift * n);
    uv.setXY(q * 4 + k, u + side / GRID, v - (0.5 + ((up ? -1 : 1) * d) / CH) / GRID);
  }
}

function show(b: Board, time: number) {
  b.cells.forEach((c, i) => {
    const k = Math.min(1, Math.max(0, (time - c.start) / FLIP));
    const a = k * k * Math.PI;
    const falling = k < 1;
    m.makeRotationX(a).setPosition(c.x, c.y, 0.06);
    b.flaps.setMatrixAt(i, m);
    half(b, i * 3, c.x, c.y, 0, c.to, true, 0, 0.04);
    half(b, i * 3 + 1, c.x, c.y, 0, falling ? c.from : c.to, false, Math.PI, 0.04);
    half(b, i * 3 + 2, c.x, c.y, 0.06, a < Math.PI / 2 ? c.from : c.to, a < Math.PI / 2, a, 0.024);
  });
  b.flaps.instanceMatrix.needsUpdate = true;
  b.geo.attributes.position.needsUpdate = b.geo.attributes.uv.needsUpdate = true;
}

export const splitFlapBoard = defineToy({
  view: { at: [0, 0.2, 0], from: [1.05, 0.35, 5], w: 6.75, h: 5.1 },
  drag: "turn",
  build(kit) {
    const sheet = letters();
    const boards = BOARDS.map((b) => board(kit, sheet.map, b.cols, b.rows));
    kit.ground(-2.35);
    return { sheet, boards, on: null as Board | null, at: 0, shown: "", ticked: -1, sway: new Spring(0, 60, 5) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const text = props.text?.trim() || SAMPLE;
    const list = text.split("|").map((t) => t.trim()).filter(Boolean);
    const b = s.boards.find((x) => list.every((t) => lay(t, x.cols, x.rows).fits)) ?? s.boards[2];
    for (const x of s.boards) x.g.visible = x === b;
    if (tap) {
      s.at = (s.at + 1) % list.length;
      hit("latch", { size: 1.2, gain: 0.4 });
      act(list[s.at]);
      s.sway.v += reduced ? 0 : 0.5;
    }
    const { cells: goal } = lay(list[s.at % list.length] ?? "", b.cols, b.rows);
    const first = s.on !== b;
    if (first || tap || goal !== s.shown) {
      s.on = b;
      s.shown = goal;
      b.cells.forEach((c, i) => {
        const to = s.sheet.of(goal[i]);
        if (first) return void Object.assign(c, { from: to, to, queue: [] });
        const [col, row] = [i % b.cols, Math.floor(i / b.cols)];
        const n = reduced ? 0 : 5 + ((col * 7 + row * 5) % 6) + Math.floor(col / 2);
        c.queue = [...Array.from({ length: n }, (_, k) => s.sheet.of(NOISE[(i * 5 + k) % NOISE.length])), to];
      });
    }
    let fell = 0;
    let busy = false;
    for (const c of b.cells) {
      if (time - c.start >= FLIP && c.queue.length) {
        c.from = c.to;
        c.to = c.queue.shift()!;
        c.start = time;
        fell++;
      }
      busy ||= c.queue.length > 0 || time - c.start < FLIP;
    }
    if (fell && time - s.ticked > 0.045) {
      s.ticked = time;
      hit(fell > 4 ? "plastic" : "tick", { size: 0.75 + Math.random() * 0.2, gain: Math.min(0.4, 0.14 + fell * 0.02) });
    }
    show(b, time);
    b.g.rotation.set(s.sway.to(0, dt) * 0.12 + Math.sin(time * 0.8) * 0.01 * idle, Math.sin(time * 0.45) * 0.07 * idle + pointer.x * 0.18, 0);
    return busy || !s.sway.resting;
  },
});

export function SplitFlapBoard(props: ToyProps) {
  return <Toy def={splitFlapBoard} label="Split-flap board. Tap to flip to the next message." {...props} />;
}
