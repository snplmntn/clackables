"use client";

import { plate } from "./engine/geo";
import type { Vec3 } from "./engine/motion";
import { clamp, ease, lerp, Spring } from "./engine/motion";
import { cover, createPrint, picture, words, type Draw } from "./engine/print";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const W = 2.3;
const H = 2.75;
const PIC = W - 0.32;
const COUNT = 4;
const UP: Vec3 = [Math.PI / 2, 0, 0];
const FLICK = 0.72;
// how each place in the pile lies: x, y, turn
const LIE = [[0, 0, -0.05], [0.07, 0.03, 0.09], [-0.08, 0.05, -0.17], [0.04, -0.02, 0.2]] as const;

const shape = (x: CanvasRenderingContext2D, c: string, path: () => void) => {
  x.fillStyle = c;
  x.beginPath();
  path();
  x.fill();
};
/** Four drawn projects, for a page that has not given it a picture. */
const SHOTS: Draw[] = [
  // a low sun over hills
  (x, w, h) => {
    shape(x, "#ffc21a", () => x.rect(0, 0, w, h));
    shape(x, "#fff4dc", () => x.arc(w * 0.62, h * 0.42, w * 0.2, 0, 7));
    shape(x, "#e0151d", () => (x.moveTo(0, h * 0.72), x.quadraticCurveTo(w * 0.3, h * 0.42, w * 0.7, h * 0.78), x.lineTo(w, h), x.lineTo(0, h)));
    shape(x, "#131316", () => (x.moveTo(w * 0.2, h), x.quadraticCurveTo(w * 0.7, h * 0.5, w, h * 0.7), x.lineTo(w, h)));
  },
  // a phone screen
  (x, w, h) => {
    shape(x, "#3f8fe0", () => x.rect(0, 0, w, h));
    shape(x, "#131316", () => x.roundRect(w * 0.29, h * 0.12, w * 0.42, h, w * 0.06));
    shape(x, "#fff4dc", () => x.roundRect(w * 0.32, h * 0.15, w * 0.36, h, w * 0.04));
    shape(x, "#ffc21a", () => x.roundRect(w * 0.36, h * 0.22, w * 0.28, h * 0.26, w * 0.03));
    [0.54, 0.64, 0.74, 0.84].forEach((b, i) => shape(x, i ? "#c9b994" : "#131316", () => x.roundRect(w * 0.36, h * b, w * (i % 2 ? 0.28 : 0.2), h * 0.05, w * 0.02)));
  },
  // stacked arcs
  (x, w, h) => {
    shape(x, "#fff4dc", () => x.rect(0, 0, w, h));
    ["#131316", "#e0151d", "#ffc21a", "#3f8fe0", "#fff4dc"].forEach((c, i) => shape(x, c, () => x.arc(w / 2, h * 0.9, w * (0.44 - i * 0.085), Math.PI, 0)));
  },
  // a bold letterform
  (x, w, h) => {
    shape(x, "#131316", () => x.rect(0, 0, w, h));
    shape(x, "#6fd6ae", () => x.arc(w * 0.5, h * 0.36, w * 0.2, 0, 7));
    shape(x, "#ff86a8", () => x.arc(w * 0.34, h * 0.64, w * 0.2, 0, 7));
    shape(x, "#ffc21a", () => x.arc(w * 0.66, h * 0.64, w * 0.2, 0, 7));
  },
];

export const polaroidStack = defineToy({
  view: { at: [0, 0, 0], from: [0.5, 0.45, 5], w: 3.75, h: 3.65 },
  drag: "turn",
  build(kit) {
    const pile = kit.joint(kit.root, [0, 0, 0], [-0.12, 0, 0]);
    const cards = Array.from({ length: COUNT }, (_, i) => {
      const g = kit.joint(pile);
      // a coloured card with a paler face, so the edge parts one print from the next
      kit.add(g, plate(W, H, 0.05, 0.08), kit.ink("main"), { rot: UP });
      kit.add(g, plate(W - 0.09, H - 0.09, 0.02, 0.05), kit.glow("#fff4dc"), { at: [0, 0, 0.022], rot: UP, line: false });
      kit.add(g, plate(PIC + 0.03, PIC + 0.03, 0.015, 0.03), kit.ink("black"), { at: [0, (H - PIC) / 2 - 0.16, 0.035], rot: UP, line: false });
      // a strip of coloured tape along the foot
      kit.add(g, plate(0.5, 0.1, 0.015, 0.03), kit.ink("main"), { at: [-PIC / 2 + 0.25, -H / 2 + 0.29, 0.036], rot: UP, line: false });
      const shot = createPrint(g, { w: PIC, h: PIC, at: [0, (H - PIC) / 2 - 0.16, 0.052], px: 512 });
      const note = createPrint(g, { w: 1.3, h: 0.3, at: [0.28, -H / 2 + 0.29, 0.04], px: 384 });
      return { g, shot, note, i };
    });
    return { pile, cards, top: 0, at: -10, moving: false, tucked: false, settle: new Spring(0, 220, 13) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const img = picture(props.image);
    // one title or several, split by commas
    const titles = (props.text ?? "").split("|").map((t) => t.trim()).filter(Boolean);
    for (const { shot, note, i } of s.cards) {
      const mine = img && i === 0;
      shot.show(mine ? props.image! : `shot${i}`, mine ? cover(img) : SHOTS[i]);
      const title = titles.length ? titles[i % titles.length] : `Project ${i + 1}`;
      note.show(title, words(title, { pad: 0.02, weight: 700 }));
    }
    if (tap && !s.moving) {
      s.moving = true;
      s.tucked = false;
      s.at = time;
      hit("paper", { gain: 0.7 });
      whoosh(700, 1700, 0.28, 0.1);
      act((s.top + 1) % COUNT);
    }
    const t = (time - s.at) / (reduced ? 0.15 : FLICK);
    if (s.moving && t >= 1) {
      s.moving = false;
      s.top = (s.top + 1) % COUNT;
      hit("paper", { size: 1.4, gain: 0.5 });
      hit("plastic", { size: 1.5, gain: 0.35 });
      s.settle.v -= reduced ? 0 : 2.4;
    }
    const k = s.moving ? clamp(t) : 0;
    const press = s.settle.to(0, dt);
    for (const { g, i } of s.cards) {
      const place = (i - s.top + COUNT) % COUNT;
      const next = (place + COUNT - 1) % COUNT;
      const [a, b] = [LIE[place], LIE[next]];
      const e = place ? ease(0.35, 0.95, k) : ease(0, 1, k);
      g.position.set(lerp(a[0], b[0], e), lerp(a[1], b[1], e), 0.2 - lerp(place, next, e) * 0.1 + press * 0.02 * (COUNT - place));
      g.rotation.set(0, 0, lerp(a[2], b[2], e));
      if (place === 0 && s.moving && !reduced) {
        // the top one sweeps out to the side, round the edge, and in at the back
        const out = Math.sin(k * Math.PI);
        g.position.x = lerp(a[0], b[0], k) + out * 2.3;
        g.position.y += out * 0.22;
        g.position.z = lerp(0.2, -0.1, ease(0.3, 0.7, k)) + (k < 0.5 ? out * 0.35 : -out * 0.35);
        g.rotation.set(0, Math.sin(k * Math.PI * 2) * 0.4, lerp(a[2], b[2], k) - out * 0.45);
        g.scale.setScalar(1 - out * 0.12);
      } else g.scale.setScalar(1);
    }
    s.pile.position.set(0, Math.sin(time * 1.1) * 0.03 * idle, 0);
    // the pile makes room, so the print never leaves the frame
    const room = s.moving && !reduced ? Math.sin(k * Math.PI) : 0;
    s.pile.position.x = -room * 0.8;
    s.pile.scale.setScalar(1 - room * 0.27);
    s.pile.rotation.y = Math.sin(time * 0.6) * 0.1 * idle + pointer.x * 0.22;
    s.pile.rotation.x = -0.12 - pointer.y * 0.1;
    return s.moving || !s.settle.resting;
  },
});

export function PolaroidStack(props: ToyProps) {
  return <Toy def={polaroidStack} label="Polaroid stack. Tap to flick to the next one." {...props} />;
}
