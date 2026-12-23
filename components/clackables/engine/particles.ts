// Loose stuff: flat print dots, outlined cartoon puffs and flames.

import * as THREE from "three";
import { ball, turned } from "./geo";
import type { Kit, Paint } from "./ink";

/** `color` is fixed, or `{ main }` to follow the toy's colour with that as the default. */
export function createDots(kit: Kit, color: string | { main: string }, count = 200, size = 0.07) {
  const pos = new Float32Array(count * 3).fill(-999);
  const vel = new Float32Array(count * 3);
  const life = new Float32Array(count);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ size, map: kit.dotTex, transparent: true, alphaTest: 0.5 });
  if (typeof color === "string") mat.color.set(color);
  else kit.tint(mat.color, color.main);
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  kit.scene.add(points);
  let head = 0;
  let alive = 0;
  return {
    emit(p: THREE.Vector3, v: THREE.Vector3, seconds = 0.6) {
      p.toArray(pos, head * 3);
      v.toArray(vel, head * 3);
      life[head] = seconds;
      head = (head + 1) % count;
    },
    step(dt: number, gravity = 0) {
      alive = 0;
      for (let i = 0; i < count; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        if (life[i] <= 0) {
          pos[i * 3 + 1] = -999;
          continue;
        }
        alive++;
        vel[i * 3 + 1] -= gravity * dt;
        for (let k = 0; k < 3; k++) pos[i * 3 + k] += vel[i * 3 + k] * dt;
      }
      geo.attributes.position.needsUpdate = true;
      return alive > 0;
    },
  };
}

export function createPuffs(kit: Kit, paint: Paint, count = 44) {
  const mesh = kit.many(kit.scene, ball(1, 24), kit.ink(paint, 0), count);
  const puffs = Array.from({ length: count }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), age: 1, span: 1, size: 0 }));
  const m = new THREE.Matrix4();
  const hide = new THREE.Matrix4().makeTranslation(0, -999, 0);
  puffs.forEach((_, i) => mesh.setMatrixAt(i, hide));
  let head = 0;
  return {
    emit(p: THREE.Vector3, v: THREE.Vector3, size: number, span: number) {
      const q = puffs[head];
      q.p.copy(p);
      q.v.copy(v);
      q.age = 0;
      q.span = span;
      q.size = size;
      head = (head + 1) % count;
    },
    step(dt: number) {
      let alive = false;
      puffs.forEach((q, i) => {
        if (q.age >= q.span) return;
        q.age += dt;
        q.v.multiplyScalar(Math.exp(-2.6 * dt));
        q.v.y += 0.5 * dt;
        q.p.addScaledVector(q.v, dt);
        const t = q.age / q.span;
        // swells fast, holds, then shrinks away
        const s = q.size * Math.min(1, t * 7) * (0.75 + 0.35 * t) * Math.sqrt(Math.max(0, 1 - t ** 3));
        q.p.y = Math.max(q.p.y, s * 0.45);
        if (t >= 1 || s < 0.01) mesh.setMatrixAt(i, t >= 1 ? hide : m.makeScale(0.001, 0.001, 0.001).setPosition(q.p));
        else mesh.setMatrixAt(i, m.makeScale(s, s, s).setPosition(q.p));
        alive = true;
      });
      mesh.instanceMatrix.needsUpdate = true;
      return alive;
    },
  };
}

/** A cartoon flame pointing down from its joint: an outlined tongue with hotter ones inside.
 *  `burn` sets it for a frame: 0 is out. */
export function createFlame(kit: Kit, parent: THREE.Object3D, radius: number, length: number) {
  const joint = kit.joint(parent);
  const tongues = ([["#ff5a1f", 1, 1], ["#ffb11a", 0.68, 0.7], ["#fff6d0", 0.38, 0.42]] as const).map(([color, wide, long], i) => {
    const g = kit.joint(joint);
    const r = radius * wide;
    const l = length * long;
    const mat = new THREE.MeshBasicMaterial({ color, depthWrite: false });
    kit.add(g, turned([[0, -l], [r * 0.3, -l * 0.72], [r, -l * 0.26], [r * 0.72, 0], [0, 0.01]], radius * 0.33), mat, { line: i === 0 });
    g.renderOrder = i + 1; // hotter tongues print over cooler ones
    return g;
  });
  return {
    joint,
    burn(power: number, time: number, squash = 1) {
      joint.visible = power > 0.03;
      tongues.forEach((g, i) => {
        const lick = 1 + Math.sin(time * (47 + i * 13)) * 0.09 + Math.sin(time * (31 + i * 7) + 1) * 0.08;
        g.scale.set(0.75 + power * 0.35, Math.max(0.02, power * lick * squash), 0.75 + power * 0.35);
      });
    },
  };
}
