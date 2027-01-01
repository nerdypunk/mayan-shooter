// Ways to draw flesh and bone for a Sculpture: every piece goes from one point to another, at any angle.
import { Matrix4, Vector3 } from "three";
import type { Object3D } from "three";
import { clot, muscle, type Sculpture } from "./rig";

export type Point = readonly [number, number, number];

const along = new Vector3(), side = new Vector3(), face = new Vector3(), middle = new Vector3();
const p = new Vector3(), q = new Vector3();

export function strokes(model: Sculpture) {
  function aim(a: Point, b: Point, twist: number) {
    p.fromArray(a);
    q.fromArray(b);
    middle.addVectors(p, q).multiplyScalar(.5);
    along.subVectors(q, p);
    const length = along.length();
    along.divideScalar(length);
    side.set(Math.abs(along.x) > .92 ? 0 : 1, 0, Math.abs(along.x) > .92 ? 1 : 0);
    side.addScaledVector(along, -side.dot(along)).normalize().applyAxisAngle(along, twist);
    face.crossVectors(side, along);
    return length;
  }
  function place(part: Object3D, color: number, glow: boolean, size: number, x: Vector3, y: Vector3, z: Vector3) {
    model.box(part, color, 0, 0, 0, size, size, size, 0, 0, glow);
    const matrix = new Matrix4().makeBasis(x, y, z).setPosition(middle);
    model.blocks[model.blocks.length - 1].matrix.copy(matrix);
  }
  /** A straight piece, `w` across and `d` deep. */
  function bar(part: Object3D, color: number, a: Point, b: Point, w: number, d = w, twist = 0, glow = false) {
    const length = aim(a, b, twist);
    const size = Math.sqrt(length * Math.max(w, d));
    place(part, color, glow, size, side.multiplyScalar(w), along.multiplyScalar(length), face.multiplyScalar(d));
  }
  /** Two crossed pieces: eight sides instead of four, for limbs, skulls and trunks. */
  function round(part: Object3D, color: number, a: Point, b: Point, w: number, d = w, twist = 0) {
    bar(part, color, a, b, w, d, twist);
    bar(part, color, a, b, Math.min(w, d) * .5 + Math.max(w, d) * .36, Math.min(w, d) * .86, twist + Math.PI / 4);
  }
  /** A flat flake with a point at each end, widest in the middle. */
  function blade(part: Object3D, color: number, a: Point, b: Point, w: number, d: number, twist = 0, glow = false) {
    const length = aim(a, b, twist);
    const size = Math.sqrt(length * w);
    along.multiplyScalar(length / 2);
    side.multiplyScalar(w / 2);
    const x = side.clone().add(along), y = along.clone().sub(side);
    place(part, color, glow, size, x, y, face.multiplyScalar(d));
  }
  /** A spike: two crossed flakes, for fangs, claws and horns. Half of it sits inside what it grows from. */
  function fang(part: Object3D, color: number, root: Point, tip: Point, w: number, twist = 0) {
    const from: Point = [root[0] * 1.7 - tip[0] * .7, root[1] * 1.7 - tip[1] * .7, root[2] * 1.7 - tip[2] * .7];
    blade(part, color, from, tip, w * 1.4, w * .5, twist);
    blade(part, color, from, tip, w * 1.3, w * .5, twist + Math.PI / 2);
  }
  /** A bent piece through several points, one width for each stretch. */
  function chain(part: Object3D, color: number, points: readonly Point[], widths: readonly number[], flat = 1) {
    for (let i = 0; i < points.length - 1; i++) {
      const w = widths[Math.min(i, widths.length - 1)];
      bar(part, color, points[i], points[i + 1], w, w * flat, i * .5);
    }
  }
  /** A muscle: strands that swell in the middle and meet at both ends. */
  function brawn(part: Object3D, a: Point, b: Point, w: number, d: number, strands = 3, colors = [muscle, clot]) {
    for (let i = 0; i < strands; i++) {
      aim(a, b, 0);
      const turn = i / strands * Math.PI * 2 + a[0] + a[2];
      const swell = .3 + .1 * Math.sin(i * 5 + b[1]);
      const c = middle.clone().addScaledVector(along, (swell - .42) * 2)
        .addScaledVector(side, Math.cos(turn) * w * swell).addScaledVector(face, Math.sin(turn) * d * swell);
      const belly: Point = [c.x, c.y, c.z];
      const color = colors[i % colors.length];
      bar(part, color, a, belly, w * .58, d * .58, turn);
      bar(part, color, belly, b, w * .5, d * .5, turn + .5);
    }
  }
  return { bar, round, blade, fang, chain, brawn };
}
