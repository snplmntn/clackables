// Geometry builders. Everything has a softened edge: a bevel is what makes a part read as made.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Vec3 } from "./motion";

/** Enough segments for a curve of this radius to look round, and no more. */
const around = (r: number, min = 12, max = 56) => Math.round(Math.min(max, Math.max(min, 10 + r * 60)) / 2) * 2;

/** A box with rounded edges. */
export const box = (w: number, h: number, d: number, r = 0.05) =>
  new RoundedBoxGeometry(w, h, d, r > 0.09 ? 4 : r > 0.02 ? 2 : 1, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));

export const ball = (r: number, detail = around(r)) => new THREE.SphereGeometry(r, detail, Math.round(detail / 2));

/** A capsule along Y; `h` is its full height. */
export const pill = (r: number, h: number) => new THREE.CapsuleGeometry(r, Math.max(0.001, h - r * 2), r > 0.05 ? 7 : 3, around(r, 8, 24));

/** A profile of [radius, y] points (bottom to top) spun around Y, its corners rounded by `bevel`. */
export function turned(profile: readonly (readonly [number, number])[], bevel = 0.03, segments = around(Math.max(...profile.map(([r]) => r)))) {
  const steps = bevel > 0.02 ? 4 : 2;
  const out: THREE.Vector2[] = [];
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  pts.forEach((p, i) => {
    const a = pts[i - 1];
    const b = pts[i + 1];
    if (!a || !b || bevel <= 0) return void out.push(p);
    const inn = a.clone().sub(p);
    const off = b.clone().sub(p);
    const cut = Math.min(bevel, inn.length() * 0.48, off.length() * 0.48);
    const from = p.clone().add(inn.setLength(cut));
    const to = p.clone().add(off.setLength(cut));
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      out.push(from.clone().multiplyScalar((1 - t) ** 2).addScaledVector(p, 2 * t * (1 - t)).addScaledVector(to, t * t));
    }
  });
  return new THREE.LatheGeometry(out, segments);
}

/** A solid disc, centred, axis Y. */
export const puck = (r: number, h: number, bevel = 0.03, segments = around(r)) =>
  turned([[0, -h / 2], [r, -h / 2], [r, h / 2], [0, h / 2]], bevel, segments);

/** A flat ring with a real thickness, centred, axis Y. */
export const ring = (inner: number, outer: number, h: number, bevel = 0.02, segments = around(outer)) => {
  const mid = (inner + outer) / 2;
  return turned([[mid, -h / 2], [outer, -h / 2], [outer, h / 2], [inner, h / 2], [inner, -h / 2], [mid, -h / 2]], bevel, segments);
};

/** A ribbed bellows along Y from 0 to `h`. */
export function bellows(r: number, h: number, ribs: number, depth = 0.05) {
  const pts: THREE.Vector2[] = [];
  const n = ribs * 8;
  for (let i = 0; i <= n; i++) pts.push(new THREE.Vector2(r - depth * (0.5 + 0.5 * Math.cos((i / n) * ribs * Math.PI * 2)), (i / n) * h));
  return new THREE.LatheGeometry(pts, around(r, 16, 28));
}

export const donut = (r: number, tube: number, arc = Math.PI * 2) => new THREE.TorusGeometry(r, tube, tube > 0.1 ? 28 : tube > 0.03 ? 12 : 6, around(r, 20), arc);

/** A round rod through points. */
export const rod = (pts: Vec3[], r: number, curved = true) => {
  const v = pts.map((p) => new THREE.Vector3(...p));
  const path = curved ? new THREE.CatmullRomCurve3(v) : new THREE.LineCurve3(v[0], v[v.length - 1]);
  return new THREE.TubeGeometry(path, curved ? Math.max(28, pts.length * 3) : 1, r, r > 0.04 ? 14 : 8);
};

/** A coil spring along Y from 0 to `h`. */
export function coil(r: number, h: number, turns: number, wire: number) {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= turns * 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * r, (i / (turns * 12)) * h, Math.sin(a) * r));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 14, wire, 6);
}

/** A flat outline given a depth and a bevel, centred on Z. */
export function slab(shape: THREE.Shape, depth: number, bevel = 0.02) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, depth - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 2,
    curveSegments: 14,
  });
  g.translate(0, 0, -(depth - bevel * 2) / 2);
  return toCreasedNormals(g, 0.6);
}

/** A flat plate lying on the ground plane, its corners rounded by `r`. */
export function plate(w: number, d: number, h: number, r: number) {
  const s = new THREE.Shape();
  const [x, y] = [w / 2, d / 2];
  s.moveTo(-x + r, -y).lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  s.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  return slab(s, h, Math.min(0.015, h / 3)).rotateX(-Math.PI / 2);
}

export function starShape(r: number, inner = 0.5, points = 5) {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const d = i % 2 ? r * inner : r;
    pts.push(new THREE.Vector2(Math.cos(a) * d, Math.sin(a) * d));
  }
  return new THREE.Shape(pts);
}

/** A box wrapped onto a body of revolution: `w` and `h` along the surface, centred at (angle, y).
 *  Angle 0 faces +Z and grows towards +X. `lift` is how far it stands proud of `radius(y)`. */
export function wrapped(radius: (y: number) => number, y: number, angle: number, w: number, h: number, lift = 0.03, sink = 0.04) {
  const g = new THREE.BoxGeometry(w, h, 1, 8, 4, 1);
  const p = g.attributes.position;
  const mid = radius(y);
  for (let i = 0; i < p.count; i++) {
    const py = y + p.getY(i);
    const a = angle + p.getX(i) / mid;
    const r = radius(py) + (p.getZ(i) > 0 ? lift : -sink);
    p.setXYZ(i, Math.sin(a) * r, py, Math.cos(a) * r);
  }
  g.computeVertexNormals();
  return g;
}

/** A smooth solid with half sizes `x`, `y`, `z`: 1 is an egg, lower squares it off like a pebble.
 *  `front` keeps only a panel of its skin facing +Z: half its width and half its height, in radians. */
export function pod(x: number, y: number, z: number, square = 1, front?: readonly [number, number]) {
  const [w, h] = front ?? [Math.PI, Math.PI / 2];
  const g = new THREE.SphereGeometry(1, 64, 40, front ? Math.PI / 2 - w : 0, w * 2, Math.PI / 2 - h, h * 2);
  const p = g.attributes.position;
  const pw = (a: number) => Math.sign(a) * Math.pow(Math.abs(a), square);
  for (let i = 0; i < p.count; i++) p.setXYZ(i, pw(p.getX(i)) * x, pw(p.getY(i)) * y, pw(p.getZ(i)) * z);
  g.computeVertexNormals();
  return g;
}

/** A rounded wedge: a superellipsoid along X whose nose dips and tail lifts, with an optional waist. */
export function hull(o: { L: number; W: number; Ht: number; Hb: number; nose?: number; tail?: number; pinch?: number }) {
  const { L, W, Ht, Hb, nose = 0.5, tail = 0.2, pinch = 0 } = o;
  const g = new THREE.SphereGeometry(1, 60, 30);
  const p = g.attributes.position;
  const pw = (a: number, e: number) => Math.sign(a) * Math.pow(Math.abs(a), e);
  for (let i = 0; i < p.count; i++) {
    const x = pw(p.getX(i), 0.45);
    const y = pw(p.getY(i), 0.75);
    const z = pw(p.getZ(i), 0.6);
    const f = Math.max(0, x);
    const b = Math.max(0, -x);
    const h = y > 0 ? Ht * (1 - nose * f * f - tail * b * b) : Hb * (1 - 0.3 * f * f);
    const w = W * (1 - 0.28 * f * f * f) * (1 - pinch * Math.exp(-(x * x) / 0.12));
    p.setXYZ(i, x * L, y * h, z * w);
  }
  g.computeVertexNormals();
  return g;
}
