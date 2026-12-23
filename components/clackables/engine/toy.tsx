"use client";

// The one runner behind every toy. A toy is data and two functions (ToyDef); this owns the
// renderer, the camera, the input, the frame loop, reduced motion, the theme and the clean-up.

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { createKit, watchMode, type Kit, type Paint } from "./ink";
import { clamp, follow, type Vec3 } from "./motion";
import { actAs, startSound, takeTurn } from "./sfx";

export type Pull = {
  off: THREE.Vector3; // how far the visitor has pulled it, in world units
  vel: THREE.Vector3;
  hold: number; // eases 0 to 1 while held
  thrown: number; // speed at the moment of release, on that frame only
};

export type Frame = {
  time: number;
  dt: number;
  reduced: boolean;
  /** 1 normally, 0 when the visitor asked for less motion: multiply idle movement by it. */
  idle: number;
  tap: boolean; // tapped since the last frame
  pointer: { x: number; y: number }; // from the toy's centre, about -1..1, y up; eases to 0 when idle
  /** Where the toy is being pressed, on the plane through `view.at` that faces the camera. */
  touch: THREE.Vector3 | null;
  /** What the page passed in, up to date on every frame. */
  props: Content;
  /** Tells the page something happened, through `onAct`. */
  act(value?: number | boolean | string): void;
  pull: Pull; // stays zero unless the toy's drag is "throw"
};

/** What a page can put into a toy. Each toy uses the ones that suit it. */
export type Content = {
  /** Words printed on it. */
  text?: string;
  /** A picture shown on it, as a URL. */
  image?: string;
  /** What it is set to: 0 to 1 for an amount, true or false for a switch. Leave it out and the toy keeps its own. */
  value?: number | boolean;
};

export type ToyDef<S> = {
  /** The box the camera frames, centred on `at` and seen from the direction `from`. */
  view: { at: Vec3; from: Vec3; w: number; h: number; fov?: number };
  /** What dragging does: carry and throw the toy, turn it round, or only move `touch`. */
  /** "press" follows a finger sideways and lets the page scroll; "hold" keeps the finger for itself, for things that move up and down. */
  drag: "throw" | "turn" | "press" | "hold";
  /** The paint behind kit.ink("main"); red unless said. */
  main?: Paint;
  build(kit: Kit): S;
  /** Moves the toy for this frame. Returns true while an action is still playing. */
  step(s: S, f: Frame): boolean;
  /** Stops anything outside the scene, such as a sound. */
  stop?(s: S): void;
};

/** Types a toy: its state is whatever `build` returns. */
export const defineToy = <S,>(def: ToyDef<S>) => def;

const FOV = 26;
const LINGER = 3000; // milliseconds a toy keeps its sound after it is scrolled away
const TAP_SLOP = 7; // pixels a press may drift and still be a tap

// Render resolution adapts to the device: when frames average slower than about 40 a second, every
// toy drops to a lower pixel ratio. It never steps back up, so a weak phone settles.
let quality = 1;
let paceSum = 0;
let paceFrames = 0;
function pace(elapsed: number) {
  if (elapsed <= 0 || elapsed > 0.1) return; // the first frame, a hitch, or the tab was away
  paceSum += elapsed;
  if (++paceFrames < 120) return;
  if (paceSum / paceFrames > 1 / 40) quality = Math.max(0.55, quality * 0.8);
  paceSum = paceFrames = 0;
}

type Live = { content: Content; onAct?: (value?: number | boolean | string) => void };
type Mounted = { stop(): void; setColor(color?: string): void; wake(): void };

function mount<S>(def: ToyDef<S>, stage: HTMLElement, live: () => Live, color?: string): Mounted {
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  let reduced = media.matches;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    stage.dataset.unsupported = "";
    return { stop() {}, setColor() {}, wake() {} };
  }
  renderer.setClearColor(0, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  stage.append(canvas);

  const { view } = def;
  const fov = view.fov ?? FOV; // a narrow one keeps a wide toy from leaning at its ends
  const cam = new THREE.PerspectiveCamera(fov, 1, 0.1, 200);
  const made = createKit(cam, Math.hypot(view.w, view.h) / 2, def.main ?? "red", color);
  const s = def.build(made.kit);
  made.weld();
  // show everything once off to the side of the first frame, so nothing compiles mid-action
  const hidden: THREE.Object3D[] = [];
  const warm = () => {
    made.kit.scene.traverse((o) => void (o.visible || (hidden.push(o), (o.visible = true))));
    renderer.render(made.kit.scene, cam);
    hidden.forEach((o) => (o.visible = false));
  };

  const at = new THREE.Vector3(...view.at);
  const from = new THREE.Vector3(...view.from).normalize();
  let applied = quality;
  let width = 0;
  let height = 0;
  let roaming = false;
  const resize = () => {
    width = stage.clientWidth;
    height = stage.clientHeight;
    if (!width || !height) return;
    applied = quality;
    const dpr = Math.max(0.75, Math.min(2, devicePixelRatio || 1) * quality);
    renderer.setPixelRatio(dpr);
    // a toy being thrown about is drawn over the whole [data-roam] panel it sits in, not cut off at its own box
    const panel = roaming ? stage.closest("[data-roam]") : null;
    const box = stage.getBoundingClientRect();
    const r = panel?.getBoundingClientRect() ?? box;
    const [left, top, w, h] = panel ? [r.left - box.left, r.top - box.top, r.width, r.height] : [0, 0, width, height];
    stage.style.overflow = panel ? "visible" : "hidden";
    canvas.style.cssText = `position:absolute;left:${left}px;top:${top}px;width:${w}px;height:${h}px;pointer-events:none`;
    renderer.setSize(w, h, false);
    cam.aspect = width / height;
    if (panel) cam.setViewOffset(width, height, left, top, w, h);
    else cam.clearViewOffset();
    const half = Math.tan((fov * Math.PI) / 360);
    cam.position.copy(at).addScaledVector(from, Math.max(view.h / 2 / half, view.w / 2 / (half * cam.aspect)));
    cam.lookAt(at);
    cam.updateProjectionMatrix();
    made.setSize(height, dpr);
    wake();
  };

  // ---------- input ----------
  const pull: Pull = { off: new THREE.Vector3(), vel: new THREE.Vector3(), hold: 0, thrown: 0 };
  let taps = 0;
  let turn = 0;
  let turnVel = 0;
  let press: { id: number; x: number; y: number; moved: number; start: THREE.Vector3; from: THREE.Vector3; at: number } | null = null;
  let swallow = false; // the click that ends a drag is not a tap
  const look = { x: 0, y: 0, seen: -Infinity };
  const eyes = { x: 0, y: 0 };
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const plane = new THREE.Plane();
  const v = new THREE.Vector3();
  const touch = new THREE.Vector3();
  let touched = false; // stays set until a frame has seen it, so a quick tap is never missed
  const lastOff = new THREE.Vector3();

  const onPlane = (x: number, y: number, to: THREE.Vector3) => {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(ndc.set(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), cam);
    return ray.ray.intersectPlane(plane, to) !== null;
  };
  // is the press on the toy itself, rather than the space around it?
  const onToy = (x: number, y: number) => {
    const r = canvas.getBoundingClientRect();
    v.copy(at).add(pull.off).project(cam);
    const rad = Math.max(36, ((height * cam.zoom) / view.h) * (def.drag === "hold" ? Math.max(view.w, view.h) * 0.46 : Math.min(view.w, view.h) * 0.42));
    return Math.hypot(x - (r.left + ((v.x + 1) / 2) * r.width), y - (r.top + ((1 - v.y) / 2) * r.height)) < rad;
  };
  const presses = def.drag === "press" || def.drag === "hold";
  let spoke = false; // this press has already cut off the sounds before it
  const speak = () => {
    if (!spoke) takeTurn(canvas);
    spoke = true;
  };
  let caught = false; // a finger took hold of the toy, which cancels its click
  const touchAt = (e: PointerEvent) => {
    plane.setFromNormalAndCoplanarPoint(from, at);
    touched = onPlane(e.clientX, e.clientY, touch);
  };
  const down = (e: PointerEvent) => {
    swallow = caught = spoke = false;
    if (e.button !== 0) return;
    if (def.drag === "throw") {
      if (!onToy(e.clientX, e.clientY)) return;
      plane.setFromNormalAndCoplanarPoint(from, v.copy(at).add(pull.off));
    }
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, start: pull.off.clone(), from: new THREE.Vector3(), at: e.timeStamp };
    if (def.drag === "throw") onPlane(e.clientX, e.clientY, press.from);
    if (presses) {
      speak();
      touchAt(e);
    }
    turnVel = 0;
    lastOff.copy(pull.off);
    wake();
  };
  const move = (e: PointerEvent) => {
    const r = stage.getBoundingClientRect();
    if (e.pointerType === "mouse" || press) {
      look.x = clamp((e.clientX - r.left - r.width / 2) / (innerWidth * 0.5), -1, 1);
      look.y = clamp(-(e.clientY - r.top - r.height * 0.4) / (innerHeight * 0.5), -1, 1);
      look.seen = performance.now();
    }
    if (!press || e.pointerId !== press.id) return;
    const dx = e.clientX - press.x;
    press.moved += Math.abs(dx) + Math.abs(e.clientY - press.y);
    press.x = e.clientX;
    press.y = e.clientY;
    press.at = e.timeStamp;
    if (def.drag === "throw") {
      if (onPlane(e.clientX, e.clientY, v)) pull.off.copy(press.start).add(v).sub(press.from);
    } else if (presses) {
      touchAt(e);
    } else {
      const d = (dx / width) * 5;
      turn += d;
      turnVel = lerpVel(turnVel, d);
    }
    if (press.moved > TAP_SLOP && !presses) {
      speak();
      stage.style.cursor = "grabbing";
    }
    wake();
  };
  const lerpVel = (was: number, d: number) => was * 0.6 + d * 60 * 0.4;
  const up = (e: PointerEvent) => {
    if (!press || e.pointerId !== press.id) return;
    const { moved, at: lastMove } = press;
    press = null;
    stage.style.cursor = "";
    swallow = moved > TAP_SLOP;
    if (e.timeStamp - lastMove > 90) {
      pull.vel.set(0, 0, 0); // held still before letting go: no throw
      turnVel = 0;
    }
    if (def.drag === "throw") {
      pull.thrown = moved > TAP_SLOP ? pull.vel.length() : 0;
      if (reduced) pull.off.set(0, 0, 0);
    }
    if (caught && !swallow && e.type === "pointerup") {
      speak();
      taps++;
    }
    wake();
  };
  // a finger that lands on a toy you throw or hold moves it; anywhere else it scrolls the page
  const touchStart = (e: TouchEvent) => {
    const t = e.touches[0];
    if ((def.drag !== "throw" && def.drag !== "hold") || e.touches.length !== 1 || !onToy(t.clientX, t.clientY)) return;
    e.preventDefault();
    caught = true;
  };
  const click = () => {
    if (!swallow) {
      speak();
      taps++;
    }
    swallow = spoke = false; // a key press clicks with no press before it
    wake();
  };
  stage.style.touchAction = def.drag === "throw" || def.drag === "hold" ? "" : "pan-y";
  stage.addEventListener("pointerdown", down);
  stage.addEventListener("touchstart", touchStart, { passive: false });
  stage.addEventListener("click", click);
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);

  const stepInput = (dt: number) => {
    const gone = performance.now() - look.seen > 4000;
    eyes.x = follow(eyes.x, gone ? 0 : look.x, 7, dt);
    eyes.y = follow(eyes.y, gone ? 0 : look.y, 7, dt);
    const held = press !== null && def.drag === "throw";
    pull.hold = follow(pull.hold, held ? 1 : 0, 7, dt);
    if (held) {
      v.subVectors(pull.off, lastOff).divideScalar(Math.max(dt, 1e-3));
      pull.vel.lerp(v, 1 - Math.exp(-dt / 0.08));
      lastOff.copy(pull.off);
    } else {
      const n = Math.ceil(dt / 0.016) || 1;
      for (let i = 0; i < n; i++) {
        pull.vel.addScaledVector(pull.off, (-30 * dt) / n).multiplyScalar(1 - (8.5 * dt) / n);
        pull.off.addScaledVector(pull.vel, dt / n);
      }
    }
    if (def.drag === "turn" && !press) {
      // coasts, then drifts back to face the front the short way round
      turn += turnVel * dt;
      turnVel *= Math.exp(-2.4 * dt);
      const home = Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
      if (Math.abs(turnVel) < 0.25) turn = follow(turn, home, 1.1, dt);
    }
    made.kit.root.rotation.y = turn;
  };

  // ---------- frames ----------
  let raf = 0;
  let last = 0;
  let time = 0;
  let visible = false;
  let awakeUntil = 0;
  const tick = (now: number) => {
    raf = 0;
    const elapsed = last ? (now - last) / 1000 : 0;
    last = now;
    pace(elapsed);
    const dt = Math.min(0.05, elapsed);
    time += dt;
    stepInput(dt);
    const away = def.drag === "throw" && (press !== null || pull.off.length() > view.h * 0.01 || pull.vel.length() > view.h * 0.05);
    if (applied !== quality || away !== roaming) {
      roaming = away;
      resize();
    }
    const busy = actAs(canvas, () => def.step(s, { time, dt, reduced, idle: reduced ? 0 : 1, tap: taps > 0, pointer: eyes, touch: touched ? touch : null, props: live().content, act: (value) => live().onAct?.(value), pull }));
    taps = 0;
    touched = touched && press !== null;
    pull.thrown = 0;
    renderer.render(made.kit.scene, cam);
    // reduced motion: the clock runs only while something the visitor started is still playing
    if (busy || press) awakeUntil = now + 1200;
    if (visible && (!reduced || now < awakeUntil)) raf ||= requestAnimationFrame(tick); // a resize may have asked already
    else last = 0;
  };
  function wake() {
    awakeUntil = performance.now() + 1200;
    if (visible && !raf) {
      last = 0;
      raf = requestAnimationFrame(tick);
    }
  }
  let hush = 0;
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    clearTimeout(hush);
    if (visible) wake();
    else {
      hush = window.setTimeout(() => def.stop?.(s), LINGER);
      cancelAnimationFrame(raf);
      raf = 0;
    }
  });
  const ro = new ResizeObserver(resize);
  const onMotion = () => {
    reduced = media.matches;
    wake();
  };
  resize();
  warm();
  ro.observe(stage);
  io.observe(stage);
  media.addEventListener("change", onMotion);
  const unwatch = watchMode((m) => {
    made.setMode(m);
    wake();
  });
  // replace the warm-up picture, where every hidden part shows, with a real first frame
  cancelAnimationFrame(raf);
  tick(performance.now());
  const endSound = startSound();

  const stop = () => {
    visible = false;
    clearTimeout(hush);
    cancelAnimationFrame(raf);
    io.disconnect();
    ro.disconnect();
    media.removeEventListener("change", onMotion);
    unwatch();
    endSound();
    stage.removeEventListener("pointerdown", down);
    stage.removeEventListener("touchstart", touchStart);
    stage.removeEventListener("click", click);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
    def.stop?.(s);
    made.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  };
  return {
    stop,
    wake,
    setColor(next) {
      made.setColor(next);
      // toys off screen are not drawing, so repaint once
      if (!raf) renderer.render(made.kit.scene, cam);
    },
  };
}

export function useToy<S>(def: ToyDef<S>, { color, onAct, text, image, value }: Omit<ToyProps, "className" | "style" | "size"> = {}) {
  const now = useRef<Live>({ content: {} });
  const ref = useRef<HTMLButtonElement>(null);
  const toy = useRef<Mounted | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    const made = (toy.current = mount(def, ref.current, () => now.current));
    return () => {
      toy.current = null;
      made.stop();
    };
  }, [def]);
  useEffect(() => toy.current?.setColor(color), [def, color]);
  useEffect(() => {
    now.current = { content: { text, image, value }, onAct };
    toy.current?.wake();
  }, [def, text, image, value, onAct]);
  return ref;
}

export type ToyProps = Content & {
  className?: string;
  style?: React.CSSProperties;
  /** Pixels, or any CSS length such as "50vw", for a square. Without it, it fills the box it is in, whatever its shape. */
  size?: number | string;
  /** Main colour as a hex string, such as "#2f6bff". */
  color?: string;
  /** Called when the visitor sets it off, with its new value if it has one. */
  onAct?: (value?: number | boolean | string) => void;
};

/** The element a toy lives in. In a box with no height of its own, the aspect ratio makes it a square rather than nothing. */
export function Toy<S>({ def, label, className, style, size, ...rest }: ToyProps & { def: ToyDef<S>; label: string }) {
  const ref = useToy(def, rest);
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      className={className}
      style={{ position: "relative", display: "block", width: size ?? "100%", height: size ?? "100%", maxWidth: "100%", aspectRatio: "1", padding: 0, border: 0, background: "none", overflow: "hidden", userSelect: "none", WebkitUserSelect: "none", WebkitTapHighlightColor: "transparent", cursor: "pointer", ...style }}
    />
  );
}
