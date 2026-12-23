"use client";

import * as THREE from "three";
import { ball, donut } from "./engine/geo";
import { Spring } from "./engine/motion";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const RINGS = 40;
const SIDES = 40;
const REST = [1.42, 1.12] as const; // where the bobble hangs

/** Fur: a smooth shape given soft tufts. */
function fur(g: THREE.BufferGeometry, deep: number, fine: number) {
  const [p, n] = [g.attributes.position, g.attributes.normal];
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = deep * (Math.sin(x * fine) * Math.sin(y * fine + 1) + Math.sin(z * fine + 2) * Math.sin((x + y) * fine * 0.7));
    p.setXYZ(i, x + n.getX(i) * k, y + n.getY(i) * k, z + n.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}
/** The felt: a tapering sleeve bent along a curve that ends at the bobble. */
function felt() {
  const g = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "outN"]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array((RINGS + 1) * (SIDES + 1) * 3), 3));
  const faces: number[] = [];
  for (let i = 0; i < RINGS; i++)
    for (let j = 0; j < SIDES; j++) {
      const p = i * (SIDES + 1) + j;
      faces.push(p, p + 1, p + SIDES + 1, p + 1, p + SIDES + 2, p + SIDES + 1);
    }
  g.setIndex(faces);
  const curve = new THREE.CubicBezierCurve(new THREE.Vector2(0, 0.3), new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2());
  const [at, way] = [new THREE.Vector2(), new THREE.Vector2()];
  const bend = (x: number, y: number) => {
    curve.v1.set(-0.12 - x * 0.05, 2.1 + (y - REST[1]) * 0.15);
    curve.v2.set(x * 0.72, y + 1.62);
    curve.v3.set(x, y);
    const { position, normal, outN } = g.attributes;
    let k = 0;
    for (let i = 0; i <= RINGS; i++) {
      const t = i / RINGS;
      curve.getPoint(t, at);
      curve.getTangent(t, way);
      const r = 1.02 * (1 - t) ** 0.95 + 0.13 * t + 0.05 * Math.sin(t * 15) * t * (1 - t) * 2;
      for (let j = 0; j <= SIDES; j++, k++) {
        const a = (j / SIDES) * Math.PI * 2;
        const [nx, ny, nz] = [-way.y * Math.cos(a), way.x * Math.cos(a), Math.sin(a)];
        position.setXYZ(k, at.x + nx * r, at.y + ny * r, nz * r);
        normal.setXYZ(k, nx + way.x * 0.35, ny + way.y * 0.35, nz);
        outN.setXYZ(k, nx, ny, nz);
      }
    }
    position.needsUpdate = normal.needsUpdate = outN.needsUpdate = true;
  };
  bend(...REST);
  return { g, bend };
}

export const santaHat = defineToy({
  view: { at: [0.18, 1.34, 0], from: [0.5, 0.95, 6], w: 3.75, h: 3.5 },
  drag: "turn",
  build(kit) {
    const white = kit.ink("#fbf8f2", 0);
    const hat = kit.joint(kit.root);
    const cone = felt();
    kit.many(hat, cone.g, kit.ink("main", 0), 1).setMatrixAt(0, new THREE.Matrix4());
    kit.add(hat, fur(donut(0.98, 0.31).rotateX(Math.PI / 2), 0.022, 9), white, { at: [0, 0.33, 0] });
    const bobble = kit.joint(hat, [...REST, 0]);
    kit.add(bobble, fur(ball(0.37, 56), 0.022, 11), white);
    kit.ground(0);
    return { hat, cone, bobble, at: -10, up: true, x: new Spring(REST[0], 70, 5), y: new Spring(REST[1], 95, 4.2), squash: new Spring(0, 180, 10) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap) {
      s.at = time;
      s.up = true;
      if (reduced) s.y.x += 0.1;
      else {
        s.y.v = 9.5;
        s.x.v = -4;
        s.squash.v -= 2.5;
      }
      hit("rubber", { size: 0.8, gain: 0.45 });
      whoosh(500, 1500, 0.35, 0.12);
      act();
    }
    const y = s.y.to(REST[1] + Math.sin(time * 1.5) * 0.03 * idle, dt);
    const x = s.x.to(REST[0] + pointer.x * 0.1 * idle, dt);
    // each time the bobble drops back past its place it lands with a jingle
    if (s.up && s.y.v < 0 && y < REST[1]) {
      s.up = false;
      const k = Math.min(1, -s.y.v / 9);
      if (time - s.at < 3 && k > 0.12) {
        hit("bell", { size: 0.62, gain: 0.3 * k });
        hit("rubber", { size: 0.7, gain: 0.4 * k });
        s.squash.v -= 2 * k;
      }
    } else if (s.y.v > 0) s.up = true;
    s.cone.bend(x, y);
    s.bobble.position.set(x, y - 0.12, 0);
    s.bobble.rotation.z = -s.x.v * 0.08;
    const q = s.squash.to(0, dt);
    s.hat.scale.set(1 - q * 0.05, 1 + q * 0.09, 1 - q * 0.05);
    s.hat.rotation.y = Math.sin(time * 0.5) * 0.12 * idle + pointer.x * 0.15;
    return time - s.at < 2.5;
  },
});

export function SantaHat(props: ToyProps) {
  return <Toy def={santaHat} label="Santa hat. Tap to bounce its bobble." {...props} />;
}
