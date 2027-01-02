// Gameplay systems: plain objects stepped in a fixed order by GameLoop (see systems.ts).
import type { World } from "@dimforge/rapier3d-compat";
import type { useRapier } from "@react-three/rapier";
import type { PerspectiveCamera } from "three";

export type Rapier = ReturnType<typeof useRapier>["rapier"];

/** Physics steps at a fixed 60 Hz whatever the screen's refresh rate. */
export const STEP = 1 / 60;

/**
 * useFrame priorities. Physics runs at 0. Anything that reads an interpolated position
 * (player.eye, enemy.renderPos) in a useFrame must use FRAME.visuals, or it lags one frame.
 */
export const FRAME = { systems: 0.4, visuals: 0.5, render: 1 } as const;

/** Seconds of gameplay (stops while paused). Use this for timers, never performance.now(). */
export const clock = {
  time: 0,
  /**
   * The moment the picture shows: `time` moves in steps of STEP, this moves with every drawn frame, and it is
   * the moment renderPos and renderYaw belong to. Anything that measures speed from them needs this one.
   */
  drawn: 0,
};

export const phys = {
  world: null as unknown as World,
  rapier: null as unknown as Rapier,
};

export interface System {
  /** Create bodies and colliders; `phys` is ready. Must be undone by detach. */
  attach?(): void;
  detach?(): void;
  /** Back to the start of a run (restart, or first start). */
  reset?(): void;
  /** Fixed step, just before the physics step. Only runs while playing. */
  step?(dt: number): void;
  /** Once per drawn frame, always. alpha = how far between the last two steps (0..1). */
  frame?(dt: number, alpha: number, camera: PerspectiveCamera): void;
}
