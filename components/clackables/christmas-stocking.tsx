"use client";

import * as THREE from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { box, rod, slab, starShape, turned } from "./engine/geo";
import { ease, Spring, type Vec3 } from "./engine/motion";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const BRIM = 1.62; // height of the cuff's opening
const SLOT = 0.34; // seconds between gifts
const FALL = 0.3;

const outline = new THREE.Shape()
  .moveTo(-0.62, 1.45).lineTo(-0.62, -0.35).bezierCurveTo(-0.66, -0.75, -0.72, -1.5, 0.1, -1.5).lineTo(1.0, -1.5)
  .bezierCurveTo(1.75, -1.5, 1.8, -0.62, 1.12, -0.5).bezierCurveTo(0.7, -0.42, 0.52, -0.2, 0.52, 0.2).lineTo(0.52, 1.45).lineTo(-0.62, 1.45)
  .getPoints(20);
/** A stuffed shape: an outline given depth and generously rounded edges. */
function cushion(pts: THREE.Vector2[], depth: number) {
  const r = 0.24;
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: depth - r * 2, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelOffset: -r, bevelSegments: 7, curveSegments: 1 });
  return toCreasedNormals(g.translate(0, 0, r - depth / 2), 0.9);
}
/** The part of a shape where `side` is above zero, cut clean through, so one body can wear two fabrics. */
function cut(g: THREE.BufferGeometry, side: (x: number, y: number) => number) {
  const { position, normal } = g.attributes;
  const [out, ns]: [number[], number[]] = [[], []];
  for (let i = 0; i < position.count; i += 3) {
    const tri = [0, 1, 2].map((k) => ({ p: new THREE.Vector3().fromBufferAttribute(position, i + k), n: new THREE.Vector3().fromBufferAttribute(normal, i + k) }));
    const kept = tri.flatMap((a, k) => {
      const b = tri[(k + 1) % 3];
      const [da, db] = [side(a.p.x, a.p.y), side(b.p.x, b.p.y)];
      const here = da > 0 ? [a] : [];
      return da > 0 === db > 0 ? here : [...here, { p: a.p.clone().lerp(b.p, da / (da - db)), n: a.n.clone().lerp(b.n, da / (da - db)) }];
    });
    for (let k = 2; k < kept.length; k++) for (const v of [kept[0], kept[k - 1], kept[k]]) {
      out.push(...v.p.toArray());
      ns.push(...v.n.toArray());
    }
  }
  const part = new THREE.BufferGeometry();
  part.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
  part.setAttribute("normal", new THREE.Float32BufferAttribute(ns, 3));
  return part;
}
const toe = (x: number, y: number) => x + y * 0.12 - 0.93;
const heel = (x: number, y: number) => -x - y - 1.38;

export const christmasStocking = defineToy({
  view: { at: [0.4, 0.42, 0], from: [0.7, 0.9, 6], w: 4.1, h: 4.5 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main", 0.6);
    const cream = kit.ink("cream", 0);
    const gold = kit.ink("yellow");
    const sock = kit.joint(kit.root, [0, 1.9, 0]);
    const cloth = kit.joint(sock, [0, -1.9, 0]);
    const knit = cushion(outline, 0.8);
    kit.add(cloth, cut(cut(knit, (x, y) => -toe(x, y)), (x, y) => -heel(x, y)), main);
    kit.add(cloth, cut(knit, toe), cream);
    kit.add(cloth, cut(knit, heel), cream);
    // cuff: a soft open band, dark inside
    const cuff = turned([[0.62, 1.0], [0.8, 1.02], [0.86, 1.3], [0.8, BRIM], [0.62, BRIM], [0.6, 1.3], [0.62, 1.0]], 0.1, 72);
    const p = cuff.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const k = 1 + 0.018 * Math.sin(a * 13) * Math.sin(p.getY(i) * 14);
      p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k * 0.72);
    }
    cuff.computeVertexNormals();
    kit.add(cloth, cuff, kit.ink("#fbf8f2", 0), { at: [-0.05, 0, 0] });
    kit.add(cloth, turned([[0, 1.4], [0.62, 1.4], [0.62, 1.42], [0, 1.42]], 0), kit.glow("#1b1b20"), { at: [-0.05, 0, 0], scale: [1, 1, 0.72], line: false });
    kit.add(cloth, rod([[-0.74, 1.5, 0], [-0.86, 1.84, 0], [-0.76, 2.12, 0], [-0.62, 1.86, 0], [-0.66, 1.5, 0]], 0.05), main);

    // gifts: a candy cane, a box and a star
    const spots: [Vec3, number][] = [[[-0.28, 0, -0.1], 0.14], [[0.14, 0, -0.06], -0.12], [[-0.1, 0, 0.18], 0.1]];
    const gifts = spots.map(([at, tilt]) => ({ g: kit.joint(cloth, at, [0, 0, tilt]), tilt }));
    const [cane, gift, star] = gifts.map((g) => g.g);
    const hook = Array.from({ length: 17 }, (_, i): Vec3 => i < 6 ? [0, -0.6 + i * 0.2, 0] : [-0.17 + 0.17 * Math.cos(((i - 5) / 11) * 3.3), 0.4 + 0.17 * Math.sin(((i - 5) / 11) * 3.3), 0]);
    kit.add(cane, rod(hook, 0.085), kit.ink("#fffaf0"));
    for (const i of [2, 4, 5, 7, 9, 11, 13, 15]) {
      const [a, b] = [hook[i], hook[i + 1]];
      kit.add(cane, rod([a, [a[0] + (b[0] - a[0]) * 0.55, a[1] + (b[1] - a[1]) * 0.55, 0]], 0.092, false), main, { line: false });
    }
    kit.add(gift, box(0.62, 0.78, 0.4, 0.05), kit.ink("#1c8a4d"), { at: [0, 0.04, 0] });
    kit.add(gift, box(0.14, 0.8, 0.42, 0.02), gold, { at: [0, 0.04, 0], line: false });
    for (const s of [1, -1]) kit.add(gift, rod([[0, 0.44, 0], [s * 0.2, 0.62, 0], [s * 0.26, 0.5, 0], [0, 0.44, 0]], 0.04), gold);
    kit.add(star, slab(starShape(0.34, 0.52), 0.14, 0.04), gold, { at: [0, 0.22, 0] });
    kit.ground(-1.55);
    return { sock, cloth, gifts, at: -10, landed: 3, sway: new Spring(0, 60, 4), stretch: new Spring(0, 200, 9) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const move = reduced ? 0 : 1;
    if (tap) {
      s.at = time;
      s.landed = 0;
      hit("paper", { gain: 0.4 });
      s.stretch.v += 1.6 * move;
      act();
    }
    // the gifts sink into the toe, then a new lot drops in one by one
    const t = reduced ? 9 : time - s.at;
    s.gifts.forEach(({ g, tilt }, i) => {
      const from = 0.42 + i * SLOT;
      const k = Math.max(0, Math.min(1, (t - from) / FALL));
      const rest = [1.72, 1.68, 1.62][i];
      const land = t - from - FALL;
      const dip = land > 0 && land < 1 ? -0.22 * Math.sin(land * 13) * Math.exp(-land * 6) : 0;
      g.position.y = t < from ? rest - ease(0, 0.24, t) * 0.95 : rest + 1.5 * (1 - k * k) + dip;
      g.rotation.z = tilt + (1 - k) * (i % 2 ? 0.7 : -0.7) * (t < from ? 0 : 1);
      g.scale.setScalar(t < from ? 1 - ease(0.14, 0.24, t) * 0.7 : ease(0, 0.25, k));
      g.visible = t < 0.24 || t > from;
      if (s.landed === i && land > 0) {
        s.landed++;
        hit(i === 1 ? "wood" : "rubber", { size: 1.05 - i * 0.12, gain: 0.45 });
        if (i === 2) hit("bell", { size: 0.7, gain: 0.25 });
        s.stretch.v += 2.2 * move;
        s.sway.v += (i % 2 ? -1 : 1) * 0.9 * move;
      }
    });
    const q = s.stretch.to(0, dt);
    s.cloth.scale.set(1 + q * 0.05, 1 + q * 0.05, 1 + q * 0.16);
    s.sock.rotation.z = s.sway.to(0, dt) * 0.35 + Math.sin(time * 1.1) * 0.025 * idle;
    s.sock.rotation.y = Math.sin(time * 0.5) * 0.1 * idle + pointer.x * 0.25;
    return t < 2.2 || !s.sway.resting;
  },
});

export function ChristmasStocking(props: ToyProps) {
  return <Toy def={christmasStocking} label="Christmas stocking. Tap to fill it with gifts." {...props} />;
}
