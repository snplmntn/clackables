"use client";

import * as THREE from "three";
import { box, plate, rod, slab } from "./engine/geo";
import { clamp, ease, Spring } from "./engine/motion";
import { cover, createPrint, picture, type Draw } from "./engine/print";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const PW = 2.02; // a page
const PD = 2.75;
const STRIPS = 9; // a turning page bends at the joins between these
const TURN = 0.72;
const LIE = 0.09; // how high the turning page lies over the block

/** Height of the open pages, swelling up from the gutter and easing down to the edge. */
const swell = (x: number) => 0.13 + 0.27 * Math.sin(Math.min(1, x / 0.62) * Math.PI * 0.5) - 0.13 * ease(0.3, PW, x);

function block() {
  const s = new THREE.Shape();
  s.moveTo(0, 0.05).lineTo(0, swell(0));
  for (let i = 1; i <= 20; i++) s.lineTo((i / 20) * PW, swell((i / 20) * PW));
  s.lineTo(PW + 0.03, 0.05).closePath();
  return slab(s, PD, 0.015);
}
/** The top of one side's pages, for its print to lie on. */
function sheet(side: number) {
  const g = new THREE.PlaneGeometry(PW - 0.06, PD - 0.08, 24, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = side * (PW / 2) + p.getX(i);
    p.setXYZ(i, x, swell(Math.abs(x)) + 0.022, -p.getY(i));
  }
  return g;
}

const SPREADS = ["Chapter one", "The long way home", "A light in the hills"];
const INK = "#2b2620";
/** Lines of print, with a heading or a picture over them. */
const page = (title: string, img: HTMLImageElement | null, art: number, no: number): Draw => (x, w, h) => {
  const family = getComputedStyle(document.body).fontFamily;
  x.fillStyle = INK;
  x.textAlign = "left"; // the canvas remembers the last page's
  let y = h * 0.13;
  if (title) {
    const words = title.split(/\s+/);
    const size = h * 0.105;
    x.font = `800 ${size}px ${family}`;
    let row = "";
    const rows: string[] = [];
    for (const v of words) {
      if (row && x.measureText(`${row} ${v}`).width > w * 0.78) {
        rows.push(row);
        row = v;
      } else row = row ? `${row} ${v}` : v;
    }
    rows.push(row);
    rows.slice(0, 4).forEach((r) => {
      const k = Math.min(1, (w * 0.78) / x.measureText(r).width);
      x.font = `800 ${size * k}px ${family}`;
      x.fillText(r, w * 0.11, y + size * 0.6);
      y += size * 1.1;
    });
    y += h * 0.06;
  } else {
    const box = [w * 0.11, h * 0.09, w * 0.78, h * 0.42] as const;
    x.save();
    x.beginPath();
    x.roundRect(...box, w * 0.03);
    x.clip();
    x.translate(box[0], box[1]);
    if (img) cover(img)(x, box[2], box[3]);
    else {
      // hills under a low sun
      const [a, b] = [box[2], box[3]];
      x.fillStyle = "#ffc21a";
      x.fillRect(0, 0, a, b);
      x.fillStyle = "#fff4dc";
      x.beginPath();
      x.arc(a * (0.3 + art * 0.2), b * 0.42, b * 0.2, 0, 7);
      x.fill();
      [["#3f8fe0", 0.62, 0.9], ["#0c4a3c", 0.8, 2.3]].forEach(([c, top, q]) => {
        x.fillStyle = c as string;
        x.beginPath();
        x.moveTo(0, b);
        for (let i = 0; i <= 30; i++) x.lineTo((i / 30) * a, b * ((top as number) + Math.sin((i / 30) * 5 + (q as number) + art) * 0.12));
        x.lineTo(a, b);
        x.fill();
      });
    }
    x.restore();
    y = h * 0.6;
  }
  x.fillStyle = "#8b7d68";
  for (let i = 0; y < h * 0.86; i++, y += h * 0.058) x.fillRect(w * 0.11, y, w * 0.78 * [1, 0.94, 0.98, 0.62][(i + no) % 4], h * 0.018);
  x.font = `600 ${h * 0.04}px ${family}`;
  x.textAlign = "center";
  x.fillText(String(no), w / 2, h * 0.95);
};

export const openBook = defineToy({
  view: { at: [0, 0.78, 0.1], from: [0.75, 2.9, 4.6], w: 5.26, h: 3.7 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const cream = kit.ink("cream", 0);
    const paper = kit.glow("#fff4dc");
    const book = kit.joint(kit.root, [0, 0.62, 0], [0.36, 0, 0]);
    // boards, a rounded spine, page blocks with the edges of their leaves
    for (const s of [1, -1]) {
      kit.add(book, plate(PW + 0.16, PD + 0.24, 0.09, 0.09), main, { at: [s * (PW / 2 + 0.12), 0, 0] });
      kit.add(book, block(), cream, { rot: [0, s > 0 ? 0 : Math.PI, 0] });
      for (let i = 0; i < 3; i++) kit.add(book, box(PW - 0.08, 0.008, 0.01, 0.003), kit.ink("brown"), { at: [s * (PW / 2 + 0.03), 0.09 + i * 0.045, PD / 2 + 0.004], line: false });
    }
    kit.add(book, rod([[0, -0.02, -PD / 2 - 0.1], [0, -0.02, PD / 2 + 0.1]], 0.085, false), main);
    kit.add(book, rod([[0.02, 0.2, -PD / 2 + 0.1], [0.06, 0.2, PD / 2], [0.12, 0.02, PD / 2 + 0.16], [0.16, -0.12, PD / 2 + 0.42]], 0.035), kit.ink("yellow"));
    const prints = [-1, 1].map((s) => {
      const p = createPrint(book, { w: PW - 0.06, h: PD - 0.08, px: 640 });
      p.mesh.geometry.dispose();
      p.mesh.geometry = sheet(s);
      return p;
    });
    // the page that turns: a chain of strips, ruled on both sides
    const strips: THREE.Group[] = [];
    const w = (PW - 0.05) / STRIPS;
    for (let i = 0; i < STRIPS; i++) {
      const g = kit.joint(i ? strips[i - 1] : book, i ? [w, 0, 0] : [0, 0.2, 0]);
      kit.add(g, box(w + 0.012, 0.014, PD - 0.06, 0.004), paper, { at: [w / 2, 0, 0], line: i === STRIPS - 1 });
      if (i && i < STRIPS - 1) for (let r = 0; r < 11; r++) for (const up of [1, -1]) kit.add(g, box(w + 0.004, 0.004, 0.04, 0.001), kit.glow("#8b7d68"), { at: [w / 2, up * 0.0095, -1.05 + r * 0.2], line: false });
      strips.push(g);
    }
    kit.ground(0);
    return { book, prints, strips, no: 0, at: -10, turning: false, jolt: new Spring(0, 200, 11) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const own = (props.text ?? "").split("|").map((v) => v.trim()).filter(Boolean);
    const titles = own.length ? own : SPREADS;
    const img = picture(props.image);
    const dur = reduced ? 0.12 : TURN;
    if (tap && !s.turning) {
      Object.assign(s, { turning: true, at: time, no: s.no + 1 });
      hit("paper", { size: 1.2, gain: 0.5 });
      whoosh(500, 1300, 0.45, 0.08);
    }
    const t = clamp((time - s.at) / dur);
    if (s.turning && t >= 1) {
      s.turning = false;
      hit("paper", { size: 1.5, gain: 0.35 });
      hit("rubber", { size: 0.7, gain: 0.2 });
      s.jolt.v -= reduced ? 0 : 1.4;
      act((s.no % titles.length) + 1);
    }
    const show = (i: number, side: number) => {
      const k = i % titles.length;
      s.prints[side].show(`${side}${k}${titles[k]}${img ? props.image : ""}`, side ? page("", img, k, k * 2 + 2) : page(titles[k], null, k, k * 2 + 1));
    };
    // the next right-hand page is already there while the old left one is still covered
    show(s.turning ? s.no - 1 : s.no, 0);
    show(s.no, 1);
    const k = ease(0, 1, t);
    const curl = Math.sin(k * Math.PI);
    s.strips.forEach((g, i) => {
      g.visible = s.turning && !reduced;
      // lifted by its outer edge first, so the paper bows behind it
      if (i) g.rotation.z = Math.sin(k * Math.PI * 2) * 0.13;
      else {
        g.position.y = 0.2 + LIE * 0.6 + curl * 0.12;
        g.rotation.z = 0.1 + k * (Math.PI - 0.2) - Math.sin(k * Math.PI * 2) * 0.35;
      }
    });
    const j = s.jolt.to(0, dt);
    s.book.position.y = 0.62 + Math.sin(time * 1.4) * 0.03 * idle + j * 0.03;
    s.book.rotation.set(0.36 + pointer.y * -0.05, Math.sin(time * 0.5) * 0.06 * idle + pointer.x * 0.14, Math.sin(time * 1.1) * 0.012 * idle);
    return s.turning || !s.jolt.resting;
  },
});

export function OpenBook(props: ToyProps) {
  return <Toy def={openBook} label="Open book. Tap to turn the page." {...props} />;
}
