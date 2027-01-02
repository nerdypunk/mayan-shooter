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
  /** Interpolated for drawing. */
  renderYaw: number;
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
  /** 0 = solid, 1 = as hidden as it gets. For looks; shots always connect. */
  fade: number;
  /** Bosses: 1, 2, 3… Everything else stays at 1. */
  phase: number;
  /** Which of the def's weak points are open right now, by index. Closed ones are armour. */
  exposed: boolean[];
  /** Free space for the def's own timers. */
  memory: Record<string, number>;
}

export interface WeakPoint {
  at: [number, number, number];
  radius: number;
  times: number;
}

/** What keeps a creature from changing its mind in a step: it gathers speed, leans into turns and never flees or jinks. */
export interface Heft {
  /** m/s gained in a second; it brakes twice as fast. */
  accel: number;
  /** The fastest it walks, whatever the run adds. */
  top: number;
  /** The fastest it turns (rad/s), and how fast it gets there (rad/s²). */
  turn: number;
  swing: number;
  /** Share of its speed it keeps going sideways or backwards. */
  aside: number;
}

/** Numbers and behaviour of an enemy. Its look is a CreatureDef with the same kind. */
export interface EnemyDef {
  kind: string;
  maxHealth: number;
  /** Hit and movement capsule. */
  radius: number;
  height: number;
  flying?: boolean;
  /** Spheres that take `times` the damage. Offset from the feet, facing -z. */
  weak?: WeakPoint[];
  /**
   * Multiplies each hit that doesn't land on a weak point (default 1); 0 = blocked. `facing` goes
   * from -1 (hit square in the front) to 1 (in the back); `splash` = from an explosion.
   */
  guard?(e: Enemy, facing: number, splash: boolean): number;
  /** Too small to count for attack turns, the arena's crowd limit, and most drops. */
  swarm?: boolean;
  /** Too big to jump or to reappear elsewhere: where it can't walk, it stays and attacks from there. */
  rooted?: boolean;
  /** Share of the push it takes from hits (default 1). */
  knockback?: number;
  /** Heavy on its feet, and it doesn't flinch from anything: see `Heft`. */
  heft?: Heft;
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
