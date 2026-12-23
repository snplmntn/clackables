"use client";

import * as THREE from "three";
import { box, pill, puck, ring, slab } from "./engine/geo";
import type { Kit } from "./engine/ink";
import type { Vec3 } from "./engine/motion";
import { ease, Spring } from "./engine/motion";
import { createDots } from "./engine/particles";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const ICE = 0.26;
const LOOP = 1.9; // seconds round the circle
const TURN = 0.78; // its radius
const MARKS = 64;
const SIDE = 0.44; // each skate's distance from the middle

const outline = (pts: [number, number][]) => new THREE.Shape(new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(...p))).getPoints(90));
/** An outline blown up into a soft solid. */
function puffed(shape: THREE.Shape, depth: number, round: number) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - round * 2, bevelEnabled: true, bevelThickness: round, bevelSize: round * 0.75, bevelOffset: -round * 0.75, bevelSegments: 7, curveSegments: 24 });
  g.translate(0, 0, round - depth / 2);
  return g;
}

function skate(kit: Kit, parent: THREE.Group) {
  const [main, black, steel, cream] = [kit.ink("main"), kit.ink("black"), kit.ink("steel"), kit.ink("cream")];
  const boot = outline([[-0.5, 0.5], [0, 0.5], [0.55, 0.5], [0.92, 0.55], [1, 0.76], [0.78, 0.98], [0.42, 1.12], [0.24, 1.36], [0.25, 1.95], [0.22, 2.26], [-0.16, 2.3], [-0.56, 2.26], [-0.56, 1.9], [-0.5, 1.4], [-0.6, 0.95], [-0.62, 0.62], [-0.5, 0.5]]);
  kit.add(parent, puffed(boot, 0.68, 0.24), main);
  // cuff, tongue and laces
  kit.add(parent, puck(0.45, 0.26, 0.12, 40), cream, { at: [-0.16, 2.28, 0], scale: [1.02, 1, 0.9] });
  kit.add(parent, puck(0.3, 0.03, 0.01, 40), black, { at: [-0.16, 2.42, 0], scale: [1.02, 1, 0.9], line: false });
  for (let i = 0; i < 6; i++) {
    const at: Vec3 = [[0.62, 1.05], [0.42, 1.15], [0.3, 1.32], [0.255, 1.52], [0.26, 1.72], [0.27, 1.92]].map(([x, y]): Vec3 => [x, y, 0])[i];
    kit.add(parent, pill(0.035, 0.42), cream, { at, rot: [Math.PI / 2 + (i % 2 ? 0.16 : -0.16), 0, 0] });
  }
  // sole, heel, the blade's two posts and the blade with its picks
  kit.add(parent, box(1.52, 0.1, 0.5, 0.045), black, { at: [0.17, 0.5, 0] });
  kit.add(parent, box(0.46, 0.14, 0.46, 0.05), black, { at: [-0.34, 0.42, 0] });
  for (const x of [-0.34, 0.6]) kit.add(parent, box(0.26, 0.26, 0.12, 0.04), steel, { at: [x, 0.3, 0] });
  const blade = new THREE.Shape();
  blade.moveTo(-0.78, 0.2).lineTo(1.02, 0.22).quadraticCurveTo(1.2, 0.2, 1.14, 0.05).quadraticCurveTo(1.05, 0, 0.9, 0).lineTo(-0.66, 0).quadraticCurveTo(-0.86, 0.04, -0.78, 0.2);
  kit.add(parent, slab(blade, 0.09, 0.02), steel);
}

export const iceSkates = defineToy({
  view: { at: [0, 1.32, 0], from: [1.5, 1.5, 5], w: 4.25, h: 3.9 },
  drag: "turn",
  build(kit) {
    const all = kit.joint(kit.root);
    kit.add(all, puck(1.98, 0.24, 0.08, 72), kit.ink("#cfe6f7"), { at: [0, 0.13, 0] });
    kit.add(all, ring(1.86, 2.04, 0.2, 0.08, 72), kit.ink("#f3f7fc", 0), { at: [0, 0.18, 0] });
    const pair = kit.joint(all, [0, ICE, 0]);
    const skates = [1, -1].map((s) => {
      const g = kit.joint(pair, [s * -0.12, 0, s * SIDE]);
      skate(kit, g);
      return g;
    });
    const marks = kit.many(all, box(1, 0.012, 0.05, 0.005), kit.ink("#4c84b8", 0), MARKS * 2, false);
    kit.ground(0);
    return { all, pair, skates, marks, o: new THREE.Object3D(), dots: createDots(kit, "#a9c6e0", 120, 0.36), at: -10, shed: 0, stopped: true, lean: new Spring(0, 80, 8), nod: new Spring(0, 130, 9) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap && time - s.at > LOOP + 0.7) {
      s.at = time;
      s.stopped = false;
      hit("latch", { gain: 0.3, size: 0.8 });
      whoosh(1400, 3600, 0.8, 0.12);
      act();
    }
    const t = time - s.at;
    const going = t < LOOP;
    const u = going ? ease(-0.1, LOOP, t) : 1;
    const a = u * Math.PI * 2;
    if (!s.stopped && !going) {
      s.stopped = true;
      whoosh(3800, 1500, 0.3, 0.12);
      hit("tick", { size: 1.4, gain: 0.4 });
      s.nod.v += reduced ? 0 : 2;
    }
    if (!reduced && going) {
      s.pair.position.set(Math.sin(a) * TURN, ICE, Math.cos(a) * TURN - TURN);
      s.pair.rotation.y = a;
    } else {
      s.pair.position.set(0, ICE, 0);
      s.pair.rotation.y = 0;
    }
    const lean = s.lean.to(going && !reduced && t < LOOP - 0.3 ? 1 : 0, dt);
    const nod = s.nod.to(0, dt);
    s.skates.forEach((g, i) => {
      // they stride in turn while they lean into the bend
      const side = i ? -1 : 1;
      g.position.x = side * -0.12 + (reduced || !going ? 0 : Math.sin(t * 6.5) * side * 0.2 * lean);
      g.rotation.set(lean * -0.2, 0, nod * -0.06 + (i ? 0.02 : 0) * Math.sin(time * 1.2) * idle);
    });
    // the two cut lines follow the blades round, then the ice heals
    const heal = 1 - ease(LOOP + 0.5, LOOP + 1.4, t);
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < MARKS; i++) {
        const at = (i / MARKS) * Math.PI * 2;
        const r = TURN + (k ? -SIDE : SIDE);
        const show = heal > 0 && t < LOOP + 1.5 && at < a ? 1 : 0;
        s.o.position.set(Math.sin(at) * r, ICE + 0.004, Math.cos(at) * r - TURN);
        s.o.rotation.y = at;
        s.o.scale.set(show * ((Math.PI * 2 * r) / MARKS) * 1.08 + 1e-4, show + 1e-4, show * heal + 1e-4);
        s.o.updateMatrix();
        s.marks.setMatrixAt(k * MARKS + i, s.o.matrix);
      }
    s.marks.instanceMatrix.needsUpdate = true;
    if (!reduced && going && t > 0.2)
      for (s.shed += dt * 60; s.shed > 1; s.shed--) {
        const r = TURN + SIDE;
        s.dots.emit(new THREE.Vector3(Math.sin(a - 0.4) * r, ICE + 0.05, Math.cos(a - 0.4) * r - TURN), new THREE.Vector3(Math.sin(a) + (Math.random() - 0.5), 0.8 + Math.random() * 1.2, Math.cos(a) + (Math.random() - 0.5)), 0.3 + Math.random() * 0.2);
      }
    s.all.rotation.y = Math.sin(time * 0.45) * 0.08 * idle + pointer.x * 0.16;
    return s.dots.step(dt, 5) || t < LOOP + 1.6;
  },
});

export function IceSkates(props: ToyProps) {
  return <Toy def={iceSkates} label="Ice skates. Tap to carve a line." {...props} />;
}
