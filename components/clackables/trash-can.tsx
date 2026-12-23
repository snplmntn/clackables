"use client";

import * as THREE from "three";
import { donut, puck, ring, rod, turned } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { ease, seeded, Spring } from "./engine/motion";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const H = 2.3;
const LOW = 0.86; // radius at the foot
const TOP = 1.1; // and at the rim
const REST = new THREE.Vector3(1.32, 0.3, 0.6); // where the paper waits
const FLY = 0.62;
const DROP = 0.24;
const AGAIN = 1.5; // when the next one rolls in

/** A sheet screwed up into a ball: flat facets, no two alike. */
function crumple(r: number) {
  const g = new THREE.IcosahedronGeometry(r, 2);
  const p = g.attributes.position;
  const rnd = seeded(5);
  const push = new Map<string, number>();
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((n) => n.toFixed(3)).join();
    const k = push.get(key) ?? 0.78 + rnd() * 0.36;
    push.set(key, k);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}

export const trashCan = defineToy({
  view: { at: [0.15, 1.58, 0], from: [1.1, 1.75, 5], w: 3.9, h: 4.3 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const steel = kit.ink("steel");
    const all = kit.joint(kit.root);
    const can = kit.joint(all);
    // hollow, so you can see the paper land
    kit.add(can, turned([[0, 0.05], [LOW, 0.05], [TOP, H], [TOP - 0.07, H], [LOW - 0.06, 0.2], [0, 0.2]], 0.03, 64), main);
    kit.add(can, puck(LOW + 0.03, 0.14, 0.05), black, { at: [0, 0.07, 0] });
    kit.add(can, donut(TOP, 0.055), steel, { at: [0, H, 0], rot: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const at = (r: number, y: number): Vec3 => [Math.sin(a) * r, y, Math.cos(a) * r];
      kit.add(can, rod([at(LOW + 0.035, 0.34), at(TOP - 0.02, H - 0.24)], 0.045, false), main);
    }
    for (const s of [1, -1]) kit.add(can, rod([[s * 1.03, 1.86, 0.22], [s * 1.25, 1.8, 0.2], [s * 1.27, 1.62, 0], [s * 1.25, 1.8, -0.2], [s * 1.03, 1.86, -0.22]], 0.05), steel);
    const lid = kit.joint(can, [0, H + 0.05, -TOP]);
    kit.add(lid, ring(TOP - 0.08, TOP + 0.09, 0.12, 0.04, 64), main, { at: [0, 0.04, TOP] });
    kit.add(lid, turned([[0, 0.04], [TOP + 0.02, 0.04], [TOP + 0.02, 0.1], [0.7, 0.27], [0, 0.34]], 0.05, 64), main, { at: [0, 0, TOP] });
    kit.add(lid, rod([[-0.3, 0.26, 0], [-0.26, 0.5, 0], [0, 0.56, 0], [0.26, 0.5, 0], [0.3, 0.26, 0]], 0.06), steel, { at: [0, 0, TOP] });
    const paper = kit.joint(all);
    kit.add(paper, crumple(0.34), kit.ink("cream", 0));
    kit.ground(0);
    return { all, can, lid, paper, at: -10, busy: false, stage: 9, hinge: new Spring(0, 120, 11), rock: new Spring(0, 210, 9), shut: true, spot: REST.clone() };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    if (tap && !s.busy) {
      Object.assign(s, { busy: true, at: time, stage: 0 });
      hit("metal", { size: 1.5, gain: 0.3 });
      whoosh(500, 1300, 0.45, 0.14);
      s.shut = false;
    }
    const t = (time - s.at) * (reduced ? 4 : 1);
    if (s.busy && s.stage === 0 && t > FLY + DROP) {
      s.stage = 1;
      hit("paper", { size: 1.4, gain: 0.8 });
      hit("thud", { size: 0.9, gain: 0.5 });
      if (!reduced) s.rock.v = 1.8;
      act();
    }
    if (s.busy && t > AGAIN + 0.6) s.busy = false;
    const open = s.busy && t < FLY + DROP + 0.12;
    let a = s.hinge.to(open ? 2.15 : 0, dt);
    if (a < 0) {
      a = s.hinge.x = 0;
      if (!s.shut) {
        s.shut = true;
        hit("clunk", { size: 1.5 });
        hit("metal", { size: 1.9, gain: 0.35 });
        if (!reduced) s.rock.v -= 2.2;
      }
      s.hinge.v = Math.abs(s.hinge.v) > 1.5 ? -s.hinge.v * 0.25 : 0; // the lid chatters once
    }
    s.lid.rotation.x = -a;

    // over the rim in an arc, down inside, then a fresh one rolls up
    const p = s.spot.copy(REST);
    let spin = 0;
    s.paper.visible = true;
    if (s.busy && !reduced) {
      if (t < FLY) {
        const k = t / FLY;
        p.set(REST.x * (1 - k), REST.y + (H + 0.45 - REST.y) * k + Math.sin(k * Math.PI) * 1.05, REST.z * (1 - k));
        spin = k * 7;
      } else if (t < FLY + DROP) p.set(0, H + 0.45 - ((t - FLY) / DROP) ** 2 * (H - 0.1), 0);
      else if (t < AGAIN) s.paper.visible = false;
      else {
        const k = ease(AGAIN, AGAIN + 0.6, t);
        p.x += (1 - k) * 2.6;
        spin = (1 - k) * -8;
      }
    }
    s.paper.position.copy(p);
    s.paper.rotation.set(0.4, 0.3, spin + 0.2);
    const r = s.rock.to(0, dt);
    s.can.rotation.z = r * 0.06;
    s.can.scale.set(1 + r * 0.02, 1 - r * 0.03, 1 + r * 0.02);
    s.all.rotation.y = Math.sin(time * 0.5) * 0.06 * idle + pointer.x * 0.16;
    return s.busy || !s.shut || !s.rock.resting;
  },
});

export function TrashCan(props: ToyProps) {
  return <Toy def={trashCan} label="Trash can. Tap to throw the paper away." {...props} />;
}
