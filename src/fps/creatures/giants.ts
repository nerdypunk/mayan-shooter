import { CatmullRomCurve3, Vector3, type Object3D } from "three";
import type { Sculpture } from "./rig";

export type Spot = readonly [number, number, number];
type Shape = {
  /** Pieces along the curve. */
  n?: number;
  /** Thickness at the start and at the end. */
  from: number;
  to: number;
  /** Extra thickness in the middle, as in a muscle. */
  belly?: number;
  /** Depth over width. */
  flat?: number;
  /** Turn about its own length. */
  turn?: number;
  glow?: boolean;
  /** Eight sides instead of four, for the big masses. */
  round?: boolean;
};

const x = new Vector3(), y = new Vector3(), z = new Vector3(), mid = new Vector3();

/** Cuts anatomy out of the rig's boxes: pieces laid from one point to another, and curves that taper. */
export function chisel(model: Sculpture) {
  function bar(part: Object3D, color: number, a: Spot, b: Spot, w: number, d: number, turn = 0, glow = false) {
    y.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const length = y.length();
    y.divideScalar(length);
    x.crossVectors(y, z.set(0, 0, 1));
    if (x.lengthSq() < .06) x.crossVectors(y, z.set(0, -1, 0));
    x.normalize().applyAxisAngle(y, turn);
    z.crossVectors(x, y);
    mid.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    model.box(part, color, 0, 0, 0, w, length, d, 0, 0, glow);
    model.blocks[model.blocks.length - 1].matrix
      .makeBasis(x.multiplyScalar(w), y.multiplyScalar(length), z.multiplyScalar(d)).setPosition(mid);
  }

  function strand(part: Object3D, color: number, spots: Spot[], shape: Shape) {
    const { n = 4, from, to, belly = 0, flat = 1, turn = 0, glow = false, round = false } = shape;
    const points = new CatmullRomCurve3(spots.map(s => new Vector3(...s))).getPoints(n);
    for (let i = 0; i < n; i++) {
      const a = points[i], b = points[i + 1], u = (i + .5) / n;
      const w = from + (to - from) * u + belly * Math.sin(Math.PI * u);
      const over = Math.min(.3, w * .22 / Math.max(.01, a.distanceTo(b)));
      const p = a.clone().lerp(b, i ? -over : 0), q = b.clone().lerp(a, i < n - 1 ? -over : 0);
      bar(part, color, p.toArray(), q.toArray(), w, w * flat, turn, glow);
      if (round) bar(part, color, p.toArray(), q.toArray(), w * .96, w * flat * .96, turn + Math.PI / 4, glow);
    }
  }

  /** A rounded mass of overlapping plates. `skip` leaves holes, `colors` go round the plates. */
  function shell(part: Object3D, colors: number[], at: Spot, size: Spot, rows: number, cols: number,
      thick: number, skip?: (v: number, a: number) => boolean) {
    let index = 0;
    for (let r = 0; r < rows; r++) {
      const v = -Math.PI / 2 + Math.PI * (r + .5) / rows;
      const around = Math.max(4, Math.round(cols * Math.cos(v)));
      for (let c = 0; c < around; c++) {
        const a = (c + r % 2 * .5) / around * Math.PI * 2;
        index++;
        if (skip?.(v, Math.atan2(Math.sin(a), Math.cos(a)))) continue;
        const sx = Math.sin(a), cz = Math.cos(a), cv = Math.cos(v), sv = Math.sin(v);
        mid.set(at[0] + size[0] * cv * sx, at[1] + size[1] * sv, at[2] + size[2] * cv * cz);
        z.set(cv * sx / size[0], sv / size[1], cv * cz / size[2]).normalize();
        x.set(cz * size[0], 0, -sx * size[2]);
        const w = x.length() * cv * Math.PI * 2 / around * 1.2;
        x.normalize();
        y.crossVectors(z, x);
        const h = Math.hypot(size[1] * cv, Math.hypot(size[0] * sx, size[2] * cz) * sv) * Math.PI / rows * 1.24;
        const lean = .1 * Math.sin(index * 2.4);
        x.applyAxisAngle(z, lean);
        y.applyAxisAngle(z, lean);
        model.box(part, colors[(index * 7 + r) % colors.length], 0, 0, 0, w, h, thick);
        model.blocks[model.blocks.length - 1].matrix
          .makeBasis(x.multiplyScalar(w), y.multiplyScalar(h), z.multiplyScalar(thick)).setPosition(mid);
      }
    }
  }

  return { bar, strand, shell };
}
