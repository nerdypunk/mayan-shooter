import { joint, type Sculpture } from "./rig";
import type { Object3D } from "three";

/** Weathered bone, for big plates and for teeth: kept apart from the rig's `bone` and `shade` and given the same finish. */
export const ash = 0xa3927e, tooth = 0xbfa988;
type Point = readonly [number, number, number];

/** Long, tapering pieces between points: what limbs, ribs, tusks and sinew are made of. */
export function strokes(model: Sculpture) {
  const box: Sculpture["box"] = (part, color, ...rest) => {
    model.box(part, color, ...rest);
    if (color === ash || color === tooth) model.blocks[model.blocks.length - 1].finish = .63;
  };

  function bar(part: Object3D, color: number, from: Point, to: Point, w: number, d = w, glow = false) {
    const [a, b] = to[1] < from[1] ? [to, from] : [from, to];
    const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2];
    const length = Math.hypot(x, y, z);
    box(part, color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, w, length, d,
      -Math.asin(x / length), Math.atan2(z, y), glow);
  }

  /** A bent, tapering chain: rib, tusk, claw, spine. Width goes from `thick` to `tip`. */
  function curve(part: Object3D, color: number, points: readonly Point[], thick: number, tip: number, flat = 1) {
    const last = points.length - 1;
    for (let i = 0; i < last; i++) {
      const a = points[i], b = points[i + 1];
      const w = thick + (tip - thick) * (last > 1 ? i / (last - 1) : .5);
      const over = Math.min(.3, w * .25 / Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
      const end: Point = i === last - 1 ? b : [b[0] + (b[0] - a[0]) * over, b[1] + (b[1] - a[1]) * over, b[2] + (b[2] - a[2]) * over];
      bar(part, color, a, end, w, w * flat);
    }
  }

  /** A muscle: strands that leave one tendon, swell past each other and meet in the next. */
  function brawn(part: Object3D, colors: readonly number[], from: Point, to: Point, w: number, strands = 4) {
    const seed = model.blocks.length;
    for (let i = 0; i < strands; i++) {
      const turn = i / strands * Math.PI * 2 + seed;
      const at = .42 + .16 * Math.sin(seed + i * 2.4);
      const swell = w * (.3 + .08 * Math.sin(i * 3.1 + seed));
      const x = Math.cos(turn) * swell, z = Math.sin(turn) * swell;
      const level = Math.abs(to[1] - from[1]) < Math.hypot(to[0] - from[0], to[2] - from[2]);
      const mid: Point = [from[0] + (to[0] - from[0]) * at + (level ? 0 : x),
        from[1] + (to[1] - from[1]) * at + (level ? x : 0), from[2] + (to[2] - from[2]) * at + z];
      const thick = w * (.56 + .1 * Math.sin(i * 1.7 + seed));
      bar(part, colors[i % colors.length], from, mid, thick, thick * .9);
      bar(part, colors[(i + 1) % colors.length], mid, to, thick * .82, thick * .74);
    }
  }

  /** A hinge at `at`, with its own frame. */
  const hinge = (part: Object3D, at: Point) => joint(part, ...at);
  return { box, bar, curve, brawn, hinge };
}
