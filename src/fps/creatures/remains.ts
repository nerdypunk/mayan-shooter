// The last pose of whoever dies, for vfx/gore to take apart. Separate from how the living are drawn.
import { Matrix4, type InstancedMesh } from "three";
import type { Enemy } from "../enemies/types";
import { createCreature, profiles, type Kind } from "./index";
import type { Motion } from "./rig";

const poses = new WeakMap<Enemy, Motion>();
const rigs = new Map<string, ReturnType<typeof createCreature>>();
const placement = new Matrix4();

/** Called with every pose drawn. */
export function remember(enemy: Enemy, pose: Motion) {
  if (enemy.state !== "dying") poses.set(enemy, pose);
}

/** Made when the first of its kind arrives, so the first death doesn't stutter. */
export function prepare(kind: string) {
  let rig = rigs.get(kind);
  if (!rig && kind in profiles) rigs.set(kind, (rig = createCreature(kind as Kind)));
  return rig;
}

/** Its blocks as they were last seen and where they go in the world, or null if nothing like it is drawn from blocks. */
export function layOut(enemy: Enemy): { mesh: InstancedMesh; placement: Matrix4 } | null {
  const rig = prepare(enemy.def.kind);
  if (!rig) return null;
  const last = poses.get(enemy) ?? { state: "idle", time: 0, velocity: 0, facing: Math.PI };
  // Without the flash of the last hit.
  rig.update({ ...last, hitAge: Infinity, fade: 0, clock: undefined });
  return { mesh: rig.mesh, placement: placement.makeRotationY(enemy.yaw).setPosition(enemy.renderPos) };
}
