import type { ComponentType } from "react";
import type { Enemy } from "../enemies/types";

/**
 * The look of an enemy. The component is mounted while the enemy exists, inside a group placed at
 * its feet and turned to its yaw (the model faces -z), with shadows already set up.
 * Animate in useFrame from `enemy` (state, stateTime, action, actionTime, hurtAt).
 * Share geometries and textures between instances.
 */
export interface CreatureDef {
  /** Same as the EnemyDef. */
  kind: string;
  Component: ComponentType<{ enemy: Enemy }>;
}
