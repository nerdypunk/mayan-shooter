import type { Vector3 } from "three";

export type EnemyState = "spawning" | "active" | "staggered" | "dying";

/**
 * One live enemy. Logic (enemies/) writes it; visuals (creatures/) only read it.
 * Positions are at the feet.
 */
export interface Enemy {
  readonly id: number;
  readonly def: EnemyDef;
  pos: Vector3;
  prev: Vector3;
  /** Interpolated for drawing. */
  renderPos: Vector3;
  /** 0 faces north (-z), like the player's. */
  yaw: number;
  /** Set x/z in `think` (and y for flyers); the manager moves the body and handles gravity. */
  vel: Vector3;
  health: number;
  state: EnemyState;
  /** Seconds in the current state. */
  stateTime: number;
  /** What it's doing while active, for animation: "idle", "move", "windup", "attack" or the def's own. */
  action: string;
  actionTime: number;
  /** clock.time of the last hit taken, for the flash. */
  hurtAt: number;
  grounded: boolean;
  /** In the middle of a jump or leap (see `leap` in enemies.ts). */
  airborne: boolean;
  /** Stands still and never attacks (practice targets). */
  passive: boolean;
  /** Arena it counts toward, or null. */
  arena: string | null;
  /** Free space for the def's own timers. */
  memory: Record<string, number>;
}

/** Numbers and behaviour of an enemy. Its look is a CreatureDef with the same kind. */
export interface EnemyDef {
  kind: string;
  maxHealth: number;
  /** Hit and movement capsule. */
  radius: number;
  height: number;
  flying?: boolean;
  /** Sphere that takes `times` the damage when shot from the front. Offset from the feet, facing -z. */
  weak?: { at: [number, number, number]; radius: number; times: number };
  /** Share of the push it takes from hits (default 1). */
  knockback?: number;
  /** Below this health it is staggered once, open to a finisher. 0 = never. */
  staggerBelow: number;
  staggerTime: number;
  /** Arriving: can be hit, can't act. */
  spawnTime: number;
  /** How long the body stays for the death effect. */
  dyingTime: number;
  /** Runs every step while active and not passive. */
  think(e: Enemy, dt: number): void;
}
