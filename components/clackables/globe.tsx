"use client";

import * as THREE from "three";
import { TessellateModifier } from "three/examples/jsm/modifiers/TessellateModifier.js";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ball, pill, turned } from "./engine/geo";
import { clamp, Spring } from "./engine/motion";
import { hit, whoosh } from "./engine/sfx";
import { defineToy, Toy, type ToyProps } from "./engine/toy";

const R = 1.62;
const SPIN = 2.2; // seconds
const RAD = Math.PI / 180;
const TAU = Math.PI * 2;
const MOST = 8; // cities it can hold
const DASHES = 13; // on each flight path

// coastlines as longitude, latitude pairs
const LAND = [
  [-168, 66, -156, 71, -125, 70, -110, 68, -95, 72, -82, 68, -94, 60, -92, 57, -82, 54, -79, 52, -78, 58, -77, 62, -70, 61, -64, 58, -56, 52, -66, 49, -62, 46, -70, 43, -74, 40, -76, 35, -81, 31, -80, 26, -82, 28, -84, 30, -90, 29, -97, 27, -97, 21, -94, 18, -90, 21, -87, 21, -88, 16, -83, 14, -83, 9, -78, 9, -80, 7, -86, 11, -95, 16, -105, 20, -108, 25, -113, 31, -110, 24, -115, 30, -118, 34, -124, 40, -124, 48, -132, 56, -142, 60, -152, 59, -162, 55, -158, 59, -165, 61],
  [-78, 8, -72, 12, -62, 10, -52, 5, -50, 0, -44, -2, -35, -6, -39, -14, -41, -22, -48, -26, -54, -34, -58, -35, -62, -39, -65, -42, -68, -50, -69, -55, -74, -52, -74, -44, -72, -32, -70, -19, -76, -14, -81, -5, -80, 1, -77, 4],
  [-6, 35, 10, 37, 11, 33, 20, 31, 32, 31, 35, 27, 38, 18, 43, 12, 51, 12, 48, 5, 40, -3, 39, -9, 40, -16, 35, -21, 32, -28, 27, -34, 18, -34, 15, -27, 12, -17, 13, -8, 9, 0, 9, 4, 4, 6, -8, 4, -13, 9, -17, 15, -16, 22, -10, 29],
  [-9, 43, -9, 37, -5, 36, 0, 39, 4, 43, 9, 44, 12, 42, 16, 38, 18, 40, 13, 45, 19, 42, 22, 37, 24, 40, 27, 37, 36, 36, 34, 32, 36, 28, 40, 20, 44, 13, 52, 16, 60, 22, 56, 25, 51, 25, 48, 30, 56, 27, 62, 25, 67, 24, 73, 19, 77, 8, 80, 14, 87, 21, 92, 22, 95, 16, 98, 10, 102, 2, 104, 2, 101, 12, 105, 9, 109, 12, 106, 19, 110, 21, 117, 23, 122, 30, 120, 35, 122, 39, 126, 34, 129, 36, 128, 40, 135, 44, 141, 52, 136, 54, 143, 59, 155, 59, 157, 51, 163, 58, 172, 60, 179, 64, 179, 69, 160, 70, 140, 73, 113, 74, 100, 77, 80, 73, 68, 69, 55, 69, 44, 67, 40, 66, 32, 70, 25, 71, 14, 67, 5, 61, 7, 58, 12, 59, 13, 56, 17, 58, 18, 62, 24, 66, 22, 61, 30, 60, 24, 58, 20, 55, 10, 54, 9, 57, 8, 53, 2, 51, -4, 48, -1, 45],
  [-50, 61, -44, 60, -40, 65, -22, 70, -18, 77, -30, 83, -55, 82, -70, 77, -55, 70],
  [114, -22, 122, -18, 130, -12, 136, -12, 136, -15, 140, -17, 142, -11, 146, -19, 153, -26, 150, -37, 144, -38, 138, -35, 131, -31, 123, -34, 115, -34],
  [-6, 50, 1, 51, -2, 56, -3, 59, -6, 57, -4, 54],
  [44, -25, 47, -25, 50, -15, 44, -18],
  [130, 32, 136, 34, 141, 36, 142, 42, 145, 43, 141, 45, 139, 39, 132, 35],
  [109, 1, 117, 7, 118, 1, 115, -4, 110, -3],
  [95, 5, 104, -2, 106, -6, 101, -3],
  [131, -1, 141, -3, 150, -10, 142, -9, 137, -7],
  [173, -35, 178, -38, 174, -42, 167, -46, 171, -42],
  [120, 18, 122, 18, 124, 12, 126, 7, 122, 7, 121, 13],
  [-24, 64, -18, 63, -14, 65, -18, 67],
  [-180, -89, -180, -78, -150, -76, -120, -73, -75, -72, -60, -64, -58, -73, -30, -77, 0, -70, 50, -67, 110, -66, 150, -69, 170, -73, 180, -78, 180, -89],
];
const SEAS = [[28, 42, 28, 46, 38, 46, 41, 42], [48, 45, 53, 46, 53, 37, 49, 38]];

const CITIES: Record<string, readonly [lat: number, lon: number]> = {
  manila: [14.6, 121], tokyo: [35.7, 139.7], osaka: [34.7, 135.5], seoul: [37.6, 127], shanghai: [31.2, 121.5], beijing: [39.9, 116.4], "hong kong": [22.3, 114.2], taipei: [25, 121.6], singapore: [1.4, 103.8], "kuala lumpur": [3.1, 101.7], jakarta: [-6.2, 106.8], bali: [-8.4, 115.2], bangkok: [13.8, 100.5], hanoi: [21, 105.8], delhi: [28.6, 77.2], mumbai: [19.1, 72.9], bangalore: [13, 77.6], dubai: [25.2, 55.3], istanbul: [41, 29], moscow: [55.8, 37.6],
  sydney: [-33.9, 151.2], melbourne: [-37.8, 145], auckland: [-36.8, 174.8], london: [51.5, -0.1], dublin: [53.3, -6.3], paris: [48.9, 2.4], amsterdam: [52.4, 4.9], berlin: [52.5, 13.4], madrid: [40.4, -3.7], barcelona: [41.4, 2.2], lisbon: [38.7, -9.1], rome: [41.9, 12.5], vienna: [48.2, 16.4], zurich: [47.4, 8.5], prague: [50.1, 14.4], warsaw: [52.2, 21], athens: [38, 23.7], copenhagen: [55.7, 12.6], stockholm: [59.3, 18.1], oslo: [59.9, 10.8], helsinki: [60.2, 24.9], reykjavik: [64.1, -21.9],
  cairo: [30, 31.2], marrakesh: [31.6, -8], lagos: [6.5, 3.4], nairobi: [-1.3, 36.8], "cape town": [-33.9, 18.4], johannesburg: [-26.2, 28], "new york": [40.7, -74], boston: [42.4, -71.1], miami: [25.8, -80.2], toronto: [43.7, -79.4], montreal: [45.5, -73.6], chicago: [41.9, -87.6], austin: [30.3, -97.7], denver: [39.7, -105], seattle: [47.6, -122.3], "san francisco": [37.8, -122.4], "los angeles": [34, -118.2], vancouver: [49.3, -123.1], honolulu: [21.3, -157.9], "mexico city": [19.4, -99.1], bogota: [4.7, -74.1], lima: [-12, -77], santiago: [-33.4, -70.7], "rio de janeiro": [-22.9, -43.2], "sao paulo": [-23.6, -46.6], "buenos aires": [-34.6, -58.4],
};
const HOME = "Lisbon | Rome | Cairo | Dubai | Singapore | Tokyo | New York";

type Stop = { name: string; lat: number; lon: number };
/** Names, or "latitude, longitude" for anywhere else. */
function stops(text: string): Stop[] {
  return text.split("|").flatMap((part) => {
    const name = part.trim();
    const [lat, lon] = name.split(",").map(parseFloat);
    if (Number.isFinite(lat) && Number.isFinite(lon)) return [{ name, lat: clamp(lat, -85, 85), lon }];
    const at = CITIES[name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")];
    return at ? [{ name, lat: at[0], lon: at[1] }] : [];
  }).slice(0, MOST);
}
const outline = (c: number[]) => Array.from({ length: c.length / 2 }, (_, i) => new THREE.Vector2(c[i * 2] * RAD, c[i * 2 + 1] * RAD));
/** Where a longitude and latitude lie on a sphere of radius `r`; longitude 0 faces +Z. */
const place = (lon: number, lat: number, r: number) => new THREE.Vector3(Math.sin(lon) * Math.cos(lat) * r, Math.sin(lat) * r, Math.cos(lon) * Math.cos(lat) * r);

/** One landmass as a raised patch: cut flat, divided finely, then bent round the globe. */
function continent(coast: number[], seas: number[][]) {
  const shape = new THREE.Shape(outline(coast));
  shape.holes = seas.map((c) => new THREE.Path(outline(c)));
  const flat = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false });
  flat.deleteAttribute("uv");
  flat.deleteAttribute("normal");
  const g = new TessellateModifier(0.13, 9).modify(flat);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = place(p.getX(i), p.getY(i), R - 0.015 + p.getZ(i));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return toCreasedNormals(g, 0.7);
}
const UP = new THREE.Vector3(0, 1, 0);
const m = new THREE.Matrix4();
const q = new THREE.Quaternion();
const ONE = new THREE.Vector3(1, 1, 1);

export const globe = defineToy({
  view: { at: [0, 1.95, 0], from: [0.5, 1, 5], w: 4.45, h: 4.6 },
  drag: "turn",
  main: "blue",
  build(kit) {
    const tilt = kit.joint(kit.root, [0, 1.98, 0]);
    const world = kit.joint(tilt);
    kit.add(world, ball(R, 80), kit.ink("main"));
    LAND.forEach((c, i) => kit.add(world, continent(c, i === 3 ? SEAS : []), kit.ink("cream")));
    const pins = Array.from({ length: MOST }, () => {
      const g = kit.joint(world);
      kit.add(g, turned([[0, 0], [0.03, 0.02], [0.105, 0.28], [0.12, 0.37], [0.09, 0.46], [0, 0.5]], 0.05, 28), kit.ink("red"));
      kit.add(g, ball(0.065, 18), kit.ink("cream"), { at: [0, 0.49, 0] });
      g.visible = false;
      return { g, pop: new Spring(0, 240, 11) };
    });
    const path = kit.many(world, pill(0.022, 0.1), kit.ink("black"), (MOST - 1) * DASHES, false);
    kit.ground(0);
    return { tilt, world, pins, path, key: "", list: [] as Stop[], now: 0, angle: 0, from: 0, to: 0, at: -100, notch: 0, landed: true, lean: new Spring(0, 40, 9), rock: new Spring(0, 120, 8) };
  },
  step(s, { time, dt, idle, reduced, tap, pointer, props, act }) {
    const key = props.text?.trim() || HOME;
    const face = (i: number) => (s.list[i] ? -s.list[i].lon * RAD + 0.1 : 0);
    if (key !== s.key) {
      s.key = key;
      s.list = stops(key);
      s.pins.forEach(({ g, pop }, i) => {
        const c = s.list[i];
        g.visible = !!c;
        pop.x = 1;
        if (!c) return;
        const up = place(c.lon * RAD, c.lat * RAD, 1);
        g.position.copy(up).multiplyScalar(R + 0.03);
        g.quaternion.setFromUnitVectors(UP, up);
      });
      // a dashed flight path from each city to the next, higher the farther it goes
      for (let i = 0; i < MOST - 1; i++) {
        const [a, b] = [s.list[i], s.list[i + 1]];
        for (let k = 0; k < DASHES; k++) {
          m.makeTranslation(0, -999, 0);
          if (a && b) {
            const [p, e] = [place(a.lon * RAD, a.lat * RAD, 1), place(b.lon * RAD, b.lat * RAD, 1)];
            const wide = Math.max(0.05, p.angleTo(e));
            const spot = (t: number) => p.clone().multiplyScalar(Math.sin((1 - t) * wide)).addScaledVector(e, Math.sin(t * wide)).normalize().multiplyScalar(R + 0.07 + Math.sin(t * Math.PI) * Math.min(0.24, wide * 0.18));
            const t = (k + 0.5) / DASHES;
            q.setFromUnitVectors(UP, spot(t + 0.01).sub(spot(t - 0.01)).normalize());
            m.compose(spot(t), q, ONE);
          }
          s.path.setMatrixAt(i * DASHES + k, m);
        }
      }
      s.path.instanceMatrix.needsUpdate = true;
      s.now = Math.min(1, Math.max(0, s.list.length - 1));
      s.angle = s.from = s.to = face(s.now);
      s.lean.x = (s.list[s.now]?.lat ?? 0) * RAD * 0.5;
    }
    if (tap && s.landed) {
      s.now = s.list.length ? (s.now + 1) % s.list.length : 0;
      s.from = s.angle % TAU;
      // the short way to face front, plus whole turns
      s.to = s.from + ((((face(s.now) - s.from) % TAU) + TAU) % TAU) + (reduced ? 0 : TAU * 2);
      Object.assign(s, { at: time, landed: false });
      s.rock.v += reduced ? 0 : 1.4;
      whoosh(300, 900, 0.7, 0.16);
    }
    const t = clamp((time - s.at) / (reduced ? 0.4 : SPIN));
    s.angle = s.from + (s.to - s.from) * (1 - (1 - t) ** 3);
    const notch = Math.floor(s.angle / 0.45);
    if (notch !== s.notch && !s.landed) hit("tick", { gain: 0.3, size: 1.2 });
    s.notch = notch;
    if (!s.landed && t > 0.86) {
      s.landed = true;
      s.at = Math.min(s.at, time - (reduced ? 0.4 : SPIN));
      s.from = s.to = s.angle; // the last few degrees are left to the drift below
      if (s.pins[s.now]) s.pins[s.now].pop.v += reduced ? 2 : 11;
      hit("pop", { size: 0.8 });
      s.rock.v -= reduced ? 0 : 0.8;
      act(s.list[s.now]?.name);
    }
    s.pins.forEach(({ g, pop }, i) => g.scale.setScalar(Math.max(0.2, pop.to(i === s.now ? 1.3 : 0.85, dt))));
    s.world.rotation.y = s.angle + Math.sin(time * 0.35) * 0.12 * idle;
    s.tilt.position.y = 1.98 + Math.sin(time * 1.1) * 0.035 * idle;
    s.tilt.rotation.set(s.lean.to((s.list[s.now]?.lat ?? 0) * RAD * 0.5, dt) - pointer.y * 0.08, pointer.x * 0.2, s.rock.to(0, dt) * 0.08 - 0.12);
    return !s.landed || !s.rock.resting || !s.lean.resting;
  },
});

export function Globe(props: ToyProps) {
  return <Toy def={globe} label="Globe with pins on your cities. Tap to spin it to the next one." {...props} />;
}
