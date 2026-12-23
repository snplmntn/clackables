// Small motion helpers: easing, keyed values and springs.

export type Vec3 = readonly [number, number, number];

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Smoothstep of x between a and b, 0..1. */
export const ease = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Frame-rate independent approach of `x` to `to`; a higher rate arrives sooner. */
export const follow = (x: number, to: number, rate: number, dt: number) => to + (x - to) * Math.exp(-rate * dt);

/** A value keyed over time, eased between keys and held at both ends. Keys are [time, value]. */
export function track(t: number, keys: readonly (readonly [number, number])[]) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    if (t < t1) return lerp(keys[i - 1][1], v1, ease(keys[i - 1][0], t1, t));
  }
  return keys[keys.length - 1][1];
}

/** A damped spring: gives a pose overshoot and follow-through for free. */
export class Spring {
  v = 0;
  constructor(
    public x = 0,
    private stiffness = 160,
    private damping = 14,
  ) {}
  to(target: number, dt: number) {
    const n = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += ((target - this.x) * this.stiffness - this.v * this.damping) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  get resting() {
    return Math.abs(this.v) < 0.004;
  }
}

/** A seeded random source, so a toy is built the same way every time. */
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
