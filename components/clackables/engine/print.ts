// Words and pictures on a toy: a flat canvas laid on a part, redrawn only when what it shows changes.

import * as THREE from "three";
import type { Vec3 } from "./motion";

export type Draw = (x: CanvasRenderingContext2D, w: number, h: number) => void;

/** A printed panel facing +Z of its joint. `show(key, draw)` redraws when `key` changes. */
export function createPrint(parent: THREE.Object3D, o: { w: number; h: number; at?: Vec3; rot?: Vec3; px?: number; curve?: number }) {
  const canvas = document.createElement("canvas");
  const px = o.px ?? 512;
  canvas.width = px;
  canvas.height = Math.max(1, Math.round((px * o.h) / o.w));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const geo = new THREE.PlaneGeometry(o.w, o.h, o.curve ? 24 : 1, 1);
  if (o.curve) {
    // wrapped round an upright cylinder of this radius
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i) / o.curve;
      p.setXYZ(i, Math.sin(a) * o.curve, p.getY(i), Math.cos(a) * o.curve - o.curve);
    }
  }
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  if (o.at) mesh.position.set(...o.at);
  if (o.rot) mesh.rotation.set(...o.rot);
  parent.add(mesh);
  let shown: string | null = null;
  let last: Draw | null = null;
  const paint = () => {
    const x = canvas.getContext("2d");
    if (!x || !last) return;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, canvas.width, canvas.height);
    last(x, canvas.width, canvas.height);
    map.needsUpdate = true;
  };
  void document.fonts.ready.then(paint);
  return {
    mesh,
    show(key: string, draw: Draw) {
      if (key === shown) return;
      shown = key;
      last = draw;
      paint();
    },
  };
}

/** Draws words centred, as large as fit, in the page's own typeface. */
export function words(text: string, o: { color?: string; back?: string; weight?: number; pad?: number; lines?: number } = {}): Draw {
  return (x, w, h) => {
    if (o.back) {
      x.fillStyle = o.back;
      x.fillRect(0, 0, w, h);
    }
    const family = getComputedStyle(document.body).fontFamily;
    const pad = (o.pad ?? 0.08) * Math.min(w, h);
    const rows = wrap(text, o.lines ?? 1);
    let size = (h - pad * 2) / rows.length / 1.05;
    x.font = `${o.weight ?? 800} ${size}px ${family}`;
    const widest = Math.max(...rows.map((r) => x.measureText(r).width), 1);
    size *= Math.min(1, (w - pad * 2) / widest);
    x.font = `${o.weight ?? 800} ${size}px ${family}`;
    x.fillStyle = o.color ?? "#131316";
    x.textAlign = "center";
    x.textBaseline = "middle";
    rows.forEach((r, i) => x.fillText(r, w / 2, h / 2 + (i - (rows.length - 1) / 2) * size * 1.05 + size * 0.04));
  };
}
function wrap(text: string, lines: number) {
  const all = text.trim().split(/\s+/);
  if (lines < 2 || all.length < 2) return [text];
  const rows: string[] = [];
  const goal = text.length / Math.min(lines, all.length);
  for (const word of all) {
    const last = rows[rows.length - 1];
    if (last !== undefined && (rows.length === lines || last.length + word.length / 2 < goal)) rows[rows.length - 1] = `${last} ${word}`;
    else rows.push(word);
  }
  return rows;
}

const pictures = new Map<string, HTMLImageElement>();
/** The picture at `src`, or null until it has loaded. Safe to call every frame. */
export function picture(src?: string): HTMLImageElement | null {
  if (!src) return null;
  let img = pictures.get(src);
  if (!img) {
    img = new Image();
    img.crossOrigin = "anonymous";
    img.src = src;
    pictures.set(src, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}
/** Draws a picture so it covers the panel, cropping what does not fit. */
export const cover = (img: HTMLImageElement): Draw => (x, w, h) => {
  const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  x.drawImage(img, (w - img.naturalWidth * k) / 2, (h - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
};
