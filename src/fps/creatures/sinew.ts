import type { Object3D } from "three";
import type { Sculpture } from "./rig";

export type Spot = readonly [number, number, number];

/** Helpers to build bodies out of bones: pieces laid from one point to another instead of loose boxes. */
export function sinew(model: Sculpture) {
  /** One piece from `a` to `b`, `w` wide and `d` deep. */
  function strut(part: Object3D, color: number, a: Spot, b: Spot, w: number, d = w, glow = false) {
    const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2];
    const length = Math.hypot(x, y, z);
    model.box(part, color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, w, length, d,
      Math.asin(-x / length), Math.atan2(z, y), glow);
  }
  /** `n` overlapping pieces along a bend (pulled towards `via`), from `w0` to `w1` thick. */
  function bend(part: Object3D, color: number | readonly number[], a: Spot, via: Spot, b: Spot,
    w0: number, w1: number, n = 3, flat = 1, glow = false) {
    const at = (u: number): Spot => {
      const p = (1 - u) ** 2, q = 2 * u * (1 - u), r = u * u;
      return [p * a[0] + q * via[0] + r * b[0], p * a[1] + q * via[1] + r * b[1], p * a[2] + q * via[2] + r * b[2]];
    };
    for (let i = 0; i < n; i++) {
      const w = w0 + (w1 - w0) * (n > 1 ? i / (n - 1) : 0);
      const lap = i < n - 1 ? .16 / n : 0;
      strut(part, typeof color === "number" ? color : color[i % color.length],
        at(Math.max(0, i / n - lap)), at((i + 1) / n + lap), w, w * flat, glow);
    }
  }
  return { strut, bend };
}

const angle = (y: number, z: number) => Math.atan2(z, y);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Bends a two-bone limb, seen from the side, so its end lands on (`y`, `z`) measured from its root.
 * `u` and `v` are the two bones at rest, as [y, z]. Returns the turn of both together.
 */
export function plant(upper: Object3D, lower: Object3D, u: readonly [number, number], v: readonly [number, number], y: number, z: number) {
  const a = Math.hypot(...u), b = Math.hypot(...v);
  const reach = Math.max(Math.abs(a - b) + .2, Math.min(a + b - .05, Math.hypot(y, z)));
  const side = Math.sign(wrap(angle(...u) - angle(u[0] + v[0], u[1] + v[1]))) || 1;
  const aim = angle(y, z);
  const first = aim + side * Math.acos(Math.max(-1, Math.min(1, (a * a + reach * reach - b * b) / (2 * a * reach))));
  const second = angle(Math.cos(aim) * reach - Math.cos(first) * a, Math.sin(aim) * reach - Math.sin(first) * a);
  upper.rotation.x = wrap(first - angle(...u));
  lower.rotation.x = wrap(second - angle(...v) - upper.rotation.x);
  return upper.rotation.x + lower.rotation.x;
}
