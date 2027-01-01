// Ledge grab: looks for an edge the player can climb onto. player.ts does the moving.
import { Quaternion, Vector3 } from "three";
import type { Capsule } from "@dimforge/rapier3d-compat";
import { MOVE_FILTER, raycast } from "../core/physics";
import { phys } from "../core/system";
import { PLAYER_FEET, PLAYER_HALF, PLAYER_RADIUS } from "./player";
import { MOVE } from "./tuning";

const DOWN = new Vector3(0, -1, 0);
const UPRIGHT = new Quaternion();
/** Heights above the soles where a wall is looked for. */
const PROBES = [0.15, 0.9, 1.7];
/** How far in from the edge the player ends up. Less than the narrowest terrace (1 m). */
const INSET = 0.42;

let shape: Capsule | null = null;
function fits(at: Vector3) {
  shape ??= new phys.rapier.Capsule(PLAYER_HALF, PLAYER_RADIUS - 0.02);
  return !phys.world.intersectionWithShape(at, UPRIGHT, shape, phys.rapier.QueryFilterFlags.EXCLUDE_SENSORS, MOVE_FILTER);
}

function findFace(pos: Vector3, dir: Vector3) {
  const from = new Vector3();
  for (const h of PROBES) {
    const hit = raycast(from.copy(pos).setY(pos.y - PLAYER_FEET + h), dir, PLAYER_RADIUS + MOVE.mantleGrab);
    // Ramps and slopes are for walking; only near-vertical faces count, met head-on enough.
    if (hit && Math.abs(hit.normal.y) < 0.35 && hit.normal.dot(dir) < -0.35) return hit;
  }
  return null;
}

/** Capsule centre on top of the ledge in front, or null. `dir` is flat and normalized. */
export function findLedge(pos: Vector3, dir: Vector3): Vector3 | null {
  const face = findFace(pos, dir);
  if (!face) return null;
  const feet = pos.y - PLAYER_FEET;
  const inward = face.normal.clone().setY(0).normalize().negate();
  const over = face.point.clone().addScaledVector(inward, INSET).setY(feet + MOVE.mantleReach);
  const top = raycast(over, DOWN, MOVE.mantleReach - 0.2);
  // Distance 0: the probe started inside the wall, so it is taller than the reach.
  if (!top || top.distance < 0.01 || top.normal.y < Math.cos(MOVE.maxSlope)) return null;

  const lift = PLAYER_RADIUS * (1 / top.normal.y - 1) + 0.05;
  for (const extra of [0, 0.3]) {
    const to = top.point.clone().setY(top.point.y + PLAYER_FEET + lift + extra);
    const above = pos.clone().setY(to.y);
    const across = to.clone().sub(above).setY(0);
    const gap = across.length();
    if (fits(to) && fits(above) && !raycast(above, across.divideScalar(gap || 1), gap + PLAYER_RADIUS, MOVE_FILTER)) return to;
  }
  return null;
}
