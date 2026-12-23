"use client";

import * as THREE from "three";
import { box, pill, puck, ring, slab } from "./engine/geo";
import type { Kit } from "./engine/ink";
import { Spring } from "./engine/motion";
import { hit } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const [W, H] = [1.86, 2.1]; // a card
const HALF = H / 2 - 0.02;
const FLIP = 0.34; // seconds a card takes on the minute
const FAST = 0.085; // and in a riffle
const RIFFLE = 11; // cards that go by at a tap
const X = [-1.0, 1.0];
const SIDE = Math.PI / 2;

/** A printed number, shared by the halves that show it. */
function face() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = Math.round((512 * H) / W);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  let shown = "";
  const draw = () => {
    const [text, note] = shown.split("/");
    const x = c.getContext("2d")!;
    const family = getComputedStyle(document.body).fontFamily;
    x.clearRect(0, 0, c.width, c.height);
    x.fillStyle = "#fff4dc";
    x.textAlign = "center";
    x.font = `800 ${c.height * 0.8}px ${family}`;
    const k = Math.min(1, (c.width * 0.9) / x.measureText(text).width);
    const up = x.measureText("0").actualBoundingBoxAscent;
    x.save();
    x.translate(c.width / 2, c.height / 2 + up / 2);
    x.scale(k, 1);
    x.fillText(text, 0, 0);
    x.restore();
    x.font = `700 ${c.height * 0.075}px ${family}`;
    x.fillText(note, c.width * 0.12, c.height * 0.95);
    map.needsUpdate = true;
  };
  void document.fonts.ready.then(draw);
  return { map, show: (t: string) => void (t !== shown && ((shown = t), draw())) };
}
/** The top or bottom half of a card's face, hung from the fold. */
function halfPlane(map: THREE.Texture, up: boolean, flip = false) {
  const g = new THREE.PlaneGeometry(W - 0.04, HALF);
  g.translate(0, (up ? 1 : -1) * (HALF / 2 + 0.02), 0);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 0.49 + (up ? 0.51 : 0));
  if (flip) g.rotateX(Math.PI);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
}

function card(kit: Kit, parent: THREE.Group, x: number) {
  const ink = kit.ink("black", 0.4);
  const at = kit.joint(parent, [x, 0, 0.16]);
  for (const s of [1, -1]) {
    kit.add(at, box(W, HALF, 0.09, 0.045), ink, { at: [0, s * (HALF / 2 + 0.02), 0] });
    kit.add(at, box(0.09, 0.3, 0.2, 0.03), kit.ink("steel"), { at: [s * (W / 2 + 0.01), 0, 0.04] });
  }
  const [was, now] = [face(), face()];
  const top = halfPlane(now.map, true);
  const low = halfPlane(was.map, false);
  top.position.z = low.position.z = 0.052;
  at.add(top, low);
  const leaf = kit.joint(at, [0, 0, 0.09]);
  kit.add(leaf, box(W, HALF, 0.05, 0.022), ink, { at: [0, HALF / 2 + 0.02, 0] });
  const front = halfPlane(was.map, true);
  const back = halfPlane(now.map, false, true);
  front.position.z = 0.032;
  back.position.z = -0.032;
  leaf.add(front, back);
  return { was, now, leaf, top, low, showing: "", next: "", start: -10, long: FLIP, left: 0 };
}

export const flipClock = defineToy({
  view: { at: [0, 1.62, 0], from: [1.3, 0.7, 5], w: 5.55, h: 4.2 },
  drag: "turn",
  build(kit) {
    const main = kit.ink("main");
    const black = kit.ink("black");
    const clock = kit.joint(kit.root, [0, 1.72, 0]);
    // a deep, soft case with a window cut through its front
    const [w, h, r] = [2.36, 1.42, 0.5];
    const shape = new THREE.Shape();
    shape.moveTo(-w + r, -h).lineTo(w - r, -h).absarc(w - r, -h + r, r, -SIDE, 0, false);
    shape.lineTo(w, h - r).absarc(w - r, h - r, r, 0, SIDE, false);
    shape.lineTo(-w + r, h).absarc(-w + r, h - r, r, SIDE, Math.PI, false);
    shape.lineTo(-w, -h + r).absarc(-w + r, -h + r, r, Math.PI, SIDE * 3, false);
    const hole = new THREE.Path();
    const [a, b, q] = [2.06, 1.14, 0.16];
    hole.moveTo(-a + q, -b).lineTo(a - q, -b).absarc(a - q, -b + q, q, -SIDE, 0, false);
    hole.lineTo(a, b - q).absarc(a - q, b - q, q, 0, SIDE, false);
    hole.lineTo(-a + q, b).absarc(-a + q, b - q, q, SIDE, Math.PI, false);
    hole.lineTo(-a, -b + q).absarc(-a + q, -b + q, q, Math.PI, SIDE * 3, false);
    shape.holes.push(hole);
    kit.add(clock, slab(shape, 1.5, 0.1), main, { at: [0, 0, -0.32] });
    kit.add(clock, box(4.3, 2.44, 0.2, 0.05), kit.ink("#1a1a1f", 0), { at: [0, 0, -0.3], line: false });
    for (const x of [1, -1]) for (const z of [0.12, -0.78]) kit.add(clock, pill(0.13, 0.46), black, { at: [x * 1.72, -1.48, z], rot: [0, 0, x * 0.16] });
    const cards = X.map((x) => card(kit, clock, x));
    // the setting wheel on the side goes round once a minute
    const wheel = kit.joint(clock, [2.44, 0, -0.32], [0, 0, -SIDE]);
    kit.add(wheel, puck(0.42, 0.2, 0.05), black);
    kit.add(wheel, ring(0.2, 0.32, 0.03, 0.01), kit.ink("steel"), { at: [0, 0.11, 0], line: false });
    for (let i = 0; i < 12; i++) kit.add(wheel, pill(0.035, 0.18), black, { at: [Math.cos((i / 6) * Math.PI) * 0.42, 0, Math.sin((i / 6) * Math.PI) * 0.42], line: false });
    kit.ground(0);
    return { clock, cards, wheel, jolt: new Spring(0, 240, 12), whirl: new Spring(0, 30, 7) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, act }) {
    const now = new Date();
    const hour = now.getHours();
    const goal = [`${hour % 12 || 12}/${hour < 12 ? "AM" : "PM"}`, `${String(now.getMinutes()).padStart(2, "0")}/`];
    if (tap) {
      hit("latch", { size: 0.9, gain: 0.4 });
      s.cards.forEach((c, i) => void (c.left = reduced ? 1 : RIFFLE + i * 4));
      s.whirl.x -= reduced ? 0 : 1;
      act(now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }));
    }
    let busy = false;
    s.cards.forEach((c, i) => {
      if (!c.showing) {
        c.showing = c.next = goal[i];
        c.was.show(goal[i]);
        c.now.show(goal[i]);
      }
      let k = (time - c.start) / c.long;
      if (k >= 1 && c.showing !== c.next) {
        // the leaf lands: what it uncovered is the face now
        c.showing = c.next;
        c.was.show(c.next);
        if (c.left || c.long === FLIP) hit(c.left ? "plastic" : "clunk", { size: c.left ? 0.8 + (c.left % 3) * 0.07 : 1.1, gain: c.left ? 0.2 : 0.55 });
        if (!c.left) s.jolt.v -= reduced ? 0 : 1;
      }
      if (k >= 1 && (c.left > 0 || c.showing !== goal[i])) {
        c.left = Math.max(0, c.left - 1);
        // count down to the real time; the last card falls slower
        const [n, note] = goal[i].split("/");
        const roll = i ? String((Number(n) + 60 - c.left) % 60).padStart(2, "0") : String(((Number(n) + 35 - c.left) % 12) + 1);
        c.next = c.left ? `${roll}/${note}` : goal[i];
        if (c.next === c.showing) c.showing = "-/";
        c.now.show(c.next);
        c.long = c.left > 1 ? FAST : c.left ? FAST * 2 : FLIP;
        c.start = time;
        k = 0;
      }
      const u = Math.min(1, Math.max(0, k));
      c.leaf.rotation.x = u * u * Math.PI;
      busy ||= u < 1 || c.left > 0;
    });
    const j = s.jolt.to(0, dt);
    s.clock.position.y = 1.72 + j * 0.04;
    s.wheel.rotation.x = -((now.getSeconds() + now.getMilliseconds() / 1000) / 60) * Math.PI * 2 + s.whirl.to(0, dt) * 9;
    s.clock.rotation.y = Math.sin(time * 0.4) * 0.06 * idle + pointer.x * 0.18;
    return busy || !s.jolt.resting || !s.whirl.resting;
  },
});

export function FlipClock(props: ToyProps) {
  return <Toy def={flipClock} label="Flip clock showing the time. Tap to riffle the cards." {...props} />;
}
