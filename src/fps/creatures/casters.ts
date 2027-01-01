// Anatomy shared by the two casters, Astilla and Invocador: limbs at any angle, obsidian blades, a human skull.
import { CatmullRomCurve3, Color, Object3D, Quaternion, Vector3 } from "three";
import { bone, glass, joint, pit, shade, sides, type Sculpture } from "./rig";

export type Point = [number, number, number];
const up = new Vector3(0, 1, 0);
const a = new Vector3(), b = new Vector3(), dir = new Vector3(), size = new Vector3();
const turn = new Quaternion(), spin = new Quaternion();

export const old = 0xcdb592;
export const ash = 0x8d7460;

/** A piece whose long side runs from one point to the other, turned `twist` around itself. */
export function bar(model: Sculpture, part: Object3D, color: number, from: Point, to: Point,
    w: number, d = w, twist = 0, glow = false) {
  a.set(...from);
  b.set(...to);
  dir.subVectors(b, a);
  const length = dir.length();
  turn.setFromUnitVectors(up, dir.divideScalar(length)).multiply(spin.setFromAxisAngle(up, twist));
  const ivory = color === old || color === ash;
  model.box(part, ivory ? bone : color, 0, 0, 0, w, length, d, 0, 0, glow);
  const block = model.blocks[model.blocks.length - 1];
  if (ivory) block.color = new Color(color);
  block.matrix.compose(a.add(b).multiplyScalar(.5), turn, size.set(w, length, d));
}

/** The pieces built since `first` carry the silhouette: never dropped with distance, shot off, or thrown loose in death. */
export function keep(model: Sculpture, first: number) {
  for (const block of model.blocks.slice(first)) block.size = Math.max(block.size, 9);
}

/** A tapering limb along a curve through the points. */
export function limb(model: Sculpture, part: Object3D, color: number, points: Point[], w0: number, w1: number,
    steps = 4, flat = 1, twist = 0) {
  const curve = new CatmullRomCurve3(points.map(p => new Vector3(...p)));
  for (let i = 0; i < steps; i++) {
    const u = i / steps, v = Math.min(1, (i + 1.16) / steps);
    const w = w0 + (w1 - w0) * ((i + .5) / steps);
    bar(model, part, color, curve.getPoint(u).toArray(), curve.getPoint(v).toArray(), w, w * flat, twist + i * .22);
  }
}

/** A knapped obsidian blade: broad at the root, a chipped shoulder, a needle at the end. */
export function blade(model: Sculpture, part: Object3D, from: Point, to: Point, w: number, twist = 0, broken = false) {
  const at = (u: number, off = 0): Point => [0, 1, 2].map(i => from[i] + (to[i] - from[i]) * u + (i === 0 ? off : 0)) as Point;
  bar(model, part, glass, at(0), at(.46), w, w * .42, twist);
  bar(model, part, 0x2b2530, at(.1, w * .2), at(broken ? .56 : .72), w * .62, w * .5, twist + .5);
  if (!broken) bar(model, part, glass, at(.6), at(1), w * .36, w * .24, twist + .2);
}

/**
 * A human skull looking along +z, about 5 wide and 7 high at scale 1. Returns the jaw and the joint of the head.
 * `long` stretches the cranium up and back, the way Maya nobles shaped theirs.
 */
export function skull(model: Sculpture, parent: Object3D, x: number, y: number, z: number, s: number, glow: number, long = 0) {
  const head = joint(parent, x, y, z);
  head.scale.setScalar(s);
  const put = (c: number, p: Point, w: number, h: number, d: number, roll = 0, pitch = 0, on: Object3D = head) => {
    model.box(on, c === old || c === ash ? bone : c, ...p, w, h, d, roll, pitch);
    const block = model.blocks[model.blocks.length - 1];
    block.size *= s;
    if (c === old || c === ash) block.color = new Color(c);
    return block;
  };
  put(old, [0, 2.1, -1.5], 4.9, 3.6, 5.2, 0, -long * .5);
  put(old, [0, 2.5, -1.4], 3.5, 4.4, 4.6, .1, -long * .5);
  put(ash, [.2, 2.4, .35], 4, 2.7, 2, .05, -.3);
  put(ash, [0, .1, -2.6], 4, 3, 3.2);
  for (let i = 0; i < long * 4; i++)
    put(i % 2 ? ash : old, [.14 * i, 3.5 + i * .8, -3 - i * 1.35], 4.3 - i * .5, 2.5, 3.9 - i * .45, .07 * i, -.85 - i * .12);
  put(pit, [0, -1.5, .1], 2.9, 3.2, 2.6);
  put(old, [0, .55, 1.72], .7, 1.5, .9, 0, -.2);
  put(pit, [.05, -.72, 1.72], .95, .95, .8, .785);
  put(ash, [0, -1.72, 1.35], 2.9, 1.05, 1.5);
  const jaw = joint(head, 0, -1, -.9);
  put(ash, [0, -3, 2.75], 2.3, 1.15, .9, .05, .1, jaw);
  for (const side of sides) {
    const socket = put(pit, [side * 1.2, .12, 1.4], 1.72, 1.56, 1.24, side * .16);
    socket.finish = .63;
    put(old, [side * 1.3, 1.16, 1.62], 2.45, .72, 1.3, side * .24, .1);
    put(old, [side * 1.95, -.92, 1.1], 1.5, .8, 1.7, side * .42, .1);
    put(ash, [side * 2.45, -.55, -.5], .46, .62, 2.8, 0, .1);
    put(shade, [side * 2.36, .8, .1], .6, 1.7, 1.9, side * .1);
    model.box(head, glow, side * 1.17, .06, 2.02, .36, .3, .3, side * .4, 0, true);
    put(ash, [side * 2, -1.2, .35], .62, 2.9, 1.3, side * .08, .25, jaw);
    put(ash, [side * 1.5, -2.72, 1.75], .7, 1, 2.3, -side * .1, .18, jaw);
    for (let i = 0; i < 3; i++) {
      const gone = side > 0 && i === 1;
      if (!gone) put(old, [side * (.26 + i * .48), -2.55 + i * .07, 2 - i * .2], .4, .95 - i * .1, .42, side * .03 * i);
      put(old, [side * (.25 + i * .45), -2.2 + i * .06, 3.02 - i * .24], .37, .8, .38, 0, 0, jaw);
    }
  }
  return { head, jaw };
}
