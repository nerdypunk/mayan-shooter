// Collision groups and world queries for combat.
//
// The Copán colliders use Rapier's default groups (member of every group), except decorations
// (group 1) and stair ramps (0 and 2), see src/world/groups.ts. So "the world minus enemies" is a
// filter with the enemy bit removed, while "enemies only" can't be written as a filter.
import { interactionGroups } from "@react-three/rapier";
import type { Collider } from "@dimforge/rapier3d-compat";
import { Vector3 } from "three";
import { phys } from "./system";

const PLAYER = 5;
const ENEMY = 6;
const BARRIER = 8;
const QUERY = 9;
const allBut = (...out: number[]) => Array.from({ length: 16 }, (_, i) => i).filter((i) => !out.includes(i));

export const PLAYER_GROUPS = interactionGroups(PLAYER);
export const ENEMY_GROUPS = interactionGroups(ENEMY);
/** Stops bodies but not bullets: arena locks and the edge of the map. */
export const BARRIER_GROUPS = interactionGroups(BARRIER);

/** What moving bodies bump into: world and barriers. */
export const MOVE_FILTER = interactionGroups(QUERY, allBut(PLAYER, ENEMY));
/** What the player's shots hit: world and enemies. */
export const SHOT_FILTER = interactionGroups(QUERY, allBut(PLAYER, BARRIER));
/** World only: line of sight, enemy shots, finding the ground. */
export const WORLD_FILTER = interactionGroups(QUERY, allBut(PLAYER, ENEMY, BARRIER));

export interface RayHit {
  point: Vector3;
  normal: Vector3;
  distance: number;
  collider: Collider;
}

/** First thing along a ray, or null. `dir` must be normalized. */
export function raycast(origin: Vector3, dir: Vector3, range: number, filter = WORLD_FILTER): RayHit | null {
  const { world, rapier } = phys;
  const hit = world.castRayAndGetNormal(new rapier.Ray(origin, dir), range, true, rapier.QueryFilterFlags.EXCLUDE_SENSORS, filter);
  if (!hit) return null;
  return {
    point: new Vector3().copy(origin).addScaledVector(dir, hit.timeOfImpact),
    normal: new Vector3(hit.normal.x, hit.normal.y, hit.normal.z),
    distance: hit.timeOfImpact,
    collider: hit.collider,
  };
}

const tmp = new Vector3();
export function lineOfSight(a: Vector3, b: Vector3) {
  const d = tmp.copy(b).sub(a);
  const len = d.length();
  return len < 0.01 || !raycast(a, d.divideScalar(len), len - 0.05);
}

const DOWN = new Vector3(0, -1, 0);
/** Height of the first surface under (x, fromY, z), or null. */
export function groundY(x: number, z: number, fromY = 40): number | null {
  return raycast(new Vector3(x, fromY, z), DOWN, fromY + 60)?.point.y ?? null;
}
