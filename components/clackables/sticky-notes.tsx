"use client";

import * as THREE from "three";
import { box } from "./engine/geo";
import type { Kit } from "./engine/ink";
import { clamp, ease, Spring } from "./engine/motion";
import { createPrint, words } from "./engine/print";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const N = 2.3; // side of a note
const SEG = 22;
const PEEL = 0.5;
const FALL = 0.75;
const SAMPLE = "Hello there|Open to new work|Let's build it";
const LEAN = -0.3;
const PAD = new THREE.Vector3(0, 1.38, -0.2);
const FLOOR = new THREE.Vector3(0.12, 0.05, 1.55);
const onPad = new THREE.Quaternion().setFromEuler(new THREE.Euler(LEAN, 0, 0));

/** A sheet of paper that can bend: `curl(up, r)` rolls it from the foot to `up` of its height. */
function sheet(kit: Kit, parent: THREE.Object3D) {
  const g = kit.joint(parent);
  const geo = new THREE.BoxGeometry(N, N, 0.018, 1, SEG, 1);
  const paper = kit.many(g, geo, kit.ink("main", 0), 1);
  paper.setMatrixAt(0, new THREE.Matrix4());
  const print = createPrint(g, { w: N, h: N, px: 512 });
  print.mesh.geometry.dispose();
  print.mesh.geometry = new THREE.PlaneGeometry(N, N, 1, SEG).translate(0, 0, 0.02);
  const parts = [paper.geometry, print.mesh.geometry].map((x) => ({ x, rest: x.attributes.position.clone() }));
  let was = -1;
  return {
    g,
    print,
    curl(up: number, r: number) {
      if (up * 100 + r === was) return;
      was = up * 100 + r;
      const line = -N / 2 + up * N;
      for (const { x, rest } of parts) {
        const p = x.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const y = rest.getY(i);
          const z = rest.getZ(i);
          const past = Math.max(0, line - y);
          const t = past / r;
          p.setXYZ(i, rest.getX(i), past ? line - Math.sin(t) * (r - z) : y, past ? r - Math.cos(t) * (r - z) : z);
        }
        p.needsUpdate = true;
        x.computeVertexNormals();
      }
    },
  };
}

export const stickyNotes = defineToy({
  view: { at: [0, 0.88, 0.7], from: [0.95, 2.5, 5], w: 4, h: 4.5 },
  drag: "turn",
  main: "yellow",
  build(kit) {
    const own = new THREE.Color();
    kit.tint(own, "#ffc21a");
    const all = kit.joint(kit.root);
    const block = kit.joint(all, [PAD.x, PAD.y, PAD.z], [LEAN, 0, 0]);
    // the pad, its leaves parted by darker lines, propped in a low stand
    kit.add(block, box(N, N, 0.4, 0.02), kit.ink("main", 0), { at: [0, 0, -0.215] });
    for (let i = 0; i < 5; i++) kit.add(block, box(N + 0.012, N + 0.012, 0.012, 0.004), kit.ink("black"), { at: [0, 0, -0.08 - i * 0.068], line: false });
    kit.add(block, box(N - 0.5, 0.2, 0.86, 0.08), kit.ink("black"), { at: [0, -N / 2 - 0.09, -0.16] });
    kit.add(block, box(N - 0.5, 1.2, 0.1, 0.045), kit.ink("black"), { at: [0, -0.62, -0.5] });
    const under = createPrint(block, { w: N, h: N, at: [0, 0, -0.004], px: 512 });
    const top = sheet(kit, all);
    const read = sheet(kit, all);
    kit.ground(0);
    return { own, all, block, under, top, read, n: 0, at: -10, busy: false, off: false, flat: new THREE.Quaternion(), was: new THREE.Quaternion(), nudge: new Spring(0, 220, 12) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const list = (props.text?.trim() || SAMPLE).split(/\s*[|\n]\s*/).filter(Boolean);
    const color = s.own.getHSL({ h: 0, s: 0, l: 0 }).l < 0.5 ? "#ffffff" : "#131316";
    const say = (print: typeof s.under, i: number) => {
      const text = list[((i % list.length) + list.length) % list.length];
      print.show(text + color, words(text, { color, lines: 3, pad: 0.13 }));
    };
    say(s.top.print, s.n);
    say(s.under, s.n + 1);
    say(s.read.print, s.n - 1);
    if (tap && !s.busy) {
      Object.assign(s, { busy: true, off: false, at: time });
      whoosh(900, 2600, reduced ? 0.15 : PEEL, 0.12);
      act(list[s.n % list.length]);
    }
    const t = s.busy ? time - s.at : 0;
    const peel = reduced ? 1 : clamp(t / PEEL);
    const fall = reduced ? clamp(t / 0.2) : clamp((t - PEEL) / FALL);
    if (s.busy && !s.off && peel >= 1) {
      s.off = true;
      hit("paper", { gain: 0.8 });
      s.nudge.v -= reduced ? 0 : 1.6;
    }
    // each lands at its own angle over the one before
    const angle = (i: number) => [0.13, -0.16, 0.05][((i % 3) + 3) % 3];
    const lay = (q: THREE.Quaternion, i: number) => q.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, angle(i)));
    s.read.g.position.copy(FLOOR).setY(0.02);
    lay(s.read.g.quaternion, s.n - 1);
    s.read.curl(0.12, 2.4);
    const drop = ease(0, 1, fall);
    s.top.g.position.lerpVectors(PAD, FLOOR, drop);
    s.top.g.position.z += Math.sin(fall * Math.PI) * 0.55;
    s.top.g.position.y += Math.sin(fall * Math.PI) * 0.3 + 0.03 * fall;
    s.top.g.quaternion.slerpQuaternions(onPad, lay(s.flat, s.n), ease(0.1, 0.95, fall));
    if (fall > 0 && fall < 1) s.top.g.rotateY(Math.sin(fall * Math.PI * 2) * 0.22);
    // rolls up from the foot, then opens out flat as it comes down
    const roll = s.busy ? ease(0, 1, peel) * (1 - ease(0, 0.8, fall)) : 0;
    s.top.curl(0.12 + roll * 0.78, 2.4 - roll * 1.62);
    if (s.busy && fall >= 1) {
      s.busy = false;
      s.n++;
      hit("paper", { size: 1.5, gain: 0.45 });
    }
    s.block.rotation.x = LEAN + s.nudge.to(0, dt) * 0.03;
    s.all.rotation.y = Math.sin(time * 0.5) * 0.07 * idle + pointer.x * 0.16;
    return s.busy || !s.nudge.resting;
  },
});

export function StickyNotes(props: ToyProps) {
  return <Toy def={stickyNotes} label="Sticky notes. Tap to peel one off." {...props} />;
}
