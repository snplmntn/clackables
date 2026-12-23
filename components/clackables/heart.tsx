"use client";

import * as THREE from "three";
import { donut, puck, rod } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { clamp, ease, lerp } from "./engine/motion";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const FAST = 5.2; // seconds a tap keeps it racing
const UP = new THREE.Vector3(0, 1, 0);

type Ball = readonly [x: number, y: number, z: number, r: number];
// the ventricles down to the apex, then the two atria
const MUSCLE: Ball[] = [[0, 0, 0, 0.72], [0.28, -0.45, 0.1, 0.58], [0.56, -0.92, 0.16, 0.33], [-0.32, -0.16, 0.24, 0.55], [-0.62, 0.42, 0.04, 0.4], [0.52, 0.46, 0, 0.33], [0, 0.4, -0.1, 0.5]];

/** Distance to the balls melted into one solid; below zero is inside. */
const melted = (p: THREE.Vector3, k = 0.11) => -k * Math.log(MUSCLE.reduce((a, [x, y, z, r]) => a + Math.exp((r - Math.hypot(p.x - x, p.y - y, p.z - z)) / k), 0));
/** Where the skin is, looking out from the middle. */
function skin(dir: THREE.Vector3, lift = 0) {
  const d = dir.clone().normalize();
  let t = 2.6;
  for (let i = 0; i < 34; i++) t -= melted(dir.copy(d).multiplyScalar(t)) - lift;
  return d.multiplyScalar(t);
}
function muscle() {
  const g = new THREE.SphereGeometry(1, 96, 72);
  const { position: p, normal: n } = g.attributes;
  const v = new THREE.Vector3();
  const e = 0.003;
  for (let i = 0; i < p.count; i++) {
    const at = skin(v.fromBufferAttribute(p, i));
    p.setXYZ(i, at.x, at.y, at.z);
    const f = melted(at);
    const slope = (x: number, y: number, z: number) => melted(v.set(at.x + x, at.y + y, at.z + z)) - f;
    const [nx, ny, nz] = [slope(e, 0, 0), slope(0, e, 0), slope(0, 0, e)];
    const l = Math.hypot(nx, ny, nz);
    n.setXYZ(i, nx / l, ny / l, nz / l);
  }
  return g;
}

export const heart = defineToy({
  view: { at: [0.02, 1.98, 0], from: [0.5, 0.55, 5], w: 3.5, h: 4.35 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const blue = kit.ink("blue");
    const cream = kit.ink("cream");
    const all = kit.joint(kit.root);
    kit.add(all, puck(0.72, 0.16, 0.05), kit.ink("black"), { at: [0, 0.08, 0] });
    kit.add(all, rod([[0, 0.1, 0], [0, 1.3, 0]], 0.055, false), kit.ink("steel"));
    const body = kit.joint(all, [0, 1.95, 0]);
    kit.add(body, muscle(), main);
    // vessels, each ending in a clean cut
    const vessel = (pts: Vec3[], r: number, ink: typeof main) => {
      kit.add(body, rod(pts, r), ink);
      const end = new THREE.Vector3(...pts[pts.length - 1]);
      const way = end.clone().sub(new THREE.Vector3(...pts[pts.length - 2])).normalize();
      const { x, y, z } = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, way));
      const cut = kit.joint(body, [end.x, end.y, end.z], [x, y, z]);
      kit.add(cut, donut(r * 0.86, r * 0.2), ink, { rot: [Math.PI / 2, 0, 0] });
      kit.add(cut, puck(r * 0.84, 0.03, 0.005), kit.glow("#1b1b20"), { line: false });
    };
    vessel([[-0.1, 0.5, 0], [-0.16, 0.95, 0.02], [-0.04, 1.33, -0.05], [0.28, 1.46, -0.16], [0.58, 1.3, -0.3], [0.7, 0.9, -0.42], [0.72, 0.45, -0.5]], 0.23, main);
    vessel([[-0.02, 1.4, -0.06], [-0.07, 1.66, -0.06], [-0.12, 1.84, -0.06]], 0.095, main);
    vessel([[0.24, 1.5, -0.14], [0.25, 1.76, -0.14], [0.26, 1.92, -0.14]], 0.085, main);
    vessel([[0.47, 1.42, -0.24], [0.53, 1.66, -0.24], [0.6, 1.8, -0.24]], 0.085, main);
    vessel([[0.1, 0.3, 0.42], [0.18, 0.72, 0.38], [0.38, 1, 0.2], [0.72, 1.1, 0.06], [1.02, 1.12, 0]], 0.19, blue);
    vessel([[-0.62, 0.5, 0], [-0.6, 1, -0.04], [-0.6, 1.5, -0.04]], 0.165, blue);
    vessel([[-0.5, -0.1, -0.2], [-0.56, -0.62, -0.24], [-0.56, -0.92, -0.24]], 0.15, blue);
    // coronary arteries lying on the surface
    const artery = (pts: Vec3[], r: number) => {
      const path = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))).getPoints(16);
      kit.add(body, rod(path.map((p): Vec3 => skin(p, 0.012).toArray()), r), cream, { line: false });
    };
    artery([[0.3, 0.42, 0.6], [0.26, 0.05, 0.75], [0.42, -0.4, 0.7], [0.62, -0.95, 0.42]], 0.036);
    artery([[0.28, 0.02, 0.75], [0.55, -0.1, 0.55], [0.75, -0.35, 0.35]], 0.026);
    artery([[0.38, -0.36, 0.7], [0.14, -0.5, 0.7], [0.08, -0.72, 0.6]], 0.024);
    artery([[-0.08, 0.3, 0.7], [-0.4, 0.12, 0.65], [-0.72, -0.05, 0.4]], 0.032);
    artery([[-0.36, 0.13, 0.65], [-0.34, -0.2, 0.7], [-0.2, -0.5, 0.7]], 0.024);
    kit.ground(0);
    return { all, body, at: -100, phase: 0, struck: 0 };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap) {
      if (time - s.at > FAST) s.phase = 0.999;
      s.at = time;
      act();
    }
    const t = time - s.at;
    const race = t < FAST ? 1 - ease(FAST - 2.2, FAST, t) : 0;
    s.phase += dt * lerp(0.95, 2.35, race);
    // two knocks to a beat: the atria, then the ventricles
    const beat = s.phase % 1;
    const n = Math.floor(s.phase) * 2 + (beat > 0.3 ? 1 : 0);
    if (n !== s.struck) {
      s.struck = n;
      if (t < FAST) hit("thud", { size: n % 2 ? 1.05 : 1.35, gain: (n % 2 ? 0.45 : 0.75) * (0.45 + race * 0.55) });
    }
    const knock = (from: number) => (beat < from ? 0 : ease(0, 0.09, beat - from) * Math.exp(-Math.max(0, beat - from - 0.07) * 9));
    const push = (knock(0) + knock(0.3) * 0.6) * (reduced ? 0.02 : 0.028 + race * 0.075) * (race > 0 ? 1 : idle);
    s.body.scale.set(1 + push, 1 + push * 0.7, 1 + push * 1.2);
    s.body.rotation.z = -push * 0.5;
    s.all.rotation.y = -0.1 + Math.sin(time * 0.45) * 0.16 * idle + clamp(pointer.x, -1, 1) * 0.25;
    return t < FAST;
  },
});

export function Heart(props: ToyProps) {
  return <Toy def={heart} label="Heart, an anatomical model. Tap to make it beat faster." {...props} />;
}
