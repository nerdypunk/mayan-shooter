// The last pose of whoever dies, for vfx/gore to take apart. Separate from how the living are drawn.
import { Color, Matrix4 } from "three";
import type { Enemy } from "../enemies/types";
import { createCreature, profiles, type Kind } from "./index";
import { Pile } from "./pile";
import type { Motion } from "./rig";

/** One piece of a body: where it is in the world, its colour and its `finish` (see skin.ts). */
export interface Piece {
  place: Matrix4;
  color: Color;
  finish: [number, number, number, number];
}

/** Takes the pieces a rig poses instead of drawing them. */
class Table extends Pile {
  pieces: Piece[] = [];
  constructor() {
    super(undefined, 1);
  }
  override put(_shape: number, place: Matrix4, color: Color, a: number, b: number, c: number, d: number) {
    this.pieces.push({ place: place.clone(), color: color.clone(), finish: [a, b, c, d] });
  }
}

const poses = new WeakMap<Enemy, Motion>();
const table = new Table();
const rigs = new Map<string, ReturnType<typeof createCreature>>();
const placement = new Matrix4();

/** Called with every pose drawn. */
export const remember = (enemy: Enemy, pose: Motion) => void poses.set(enemy, pose);

/** Called when one arrives, so the first death of its kind doesn't stutter. */
export function prepare(kind: string) {
  let rig = rigs.get(kind);
  if (!rig && kind in profiles) rigs.set(kind, (rig = createCreature(kind as Kind, table)));
  return rig;
}

/** Its pieces in the world, as they were last seen. Empty if nothing like it is made of pieces. */
export function layOut(enemy: Enemy): Piece[] {
  const rig = prepare(enemy.def.kind);
  if (!rig) return [];
  const last = poses.get(enemy) ?? { state: "idle", time: 0, velocity: 0, facing: Math.PI };
  table.pieces = [];
  // Without the flash of the last hit.
  rig.append({ ...last, hitAge: Infinity, fade: 0, clock: undefined }, placement.makeRotationY(enemy.renderYaw).setPosition(enemy.renderPos));
  return table.pieces;
}
