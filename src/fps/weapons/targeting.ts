// Enemies in front of the player, for the moves that don't aim with a ray.
import { Vector3 } from "three";
import { lineOfSight } from "../core/physics";
import { enemies } from "../enemies/enemies";
import type { Enemy } from "../enemies/types";
import { player } from "../player/player";

export interface Ahead {
  enemy: Enemy;
  /** Metres from the eye to the enemy's hit capsule. */
  gap: number;
  /** Radians off the crosshair. */
  angle: number;
}

const near = new Vector3();
/** Point of the enemy's axis closest to the eye's height. */
export function bodyPoint(e: Enemy, out: Vector3) {
  const low = e.pos.y + e.def.radius;
  const high = e.pos.y + Math.max(e.def.radius, e.def.height - e.def.radius);
  return out.set(e.pos.x, Math.min(high, Math.max(low, player.eye.y)), e.pos.z);
}

/** Living enemies within `reach` and `cone` radians of the crosshair, in plain sight; closest to the crosshair first. */
export function enemiesAhead(reach: number, cone: number, accept: (e: Enemy) => boolean = () => true): Ahead[] {
  const out: Ahead[] = [];
  for (const enemy of enemies) {
    if (enemy.state === "dying" || !accept(enemy)) continue;
    bodyPoint(enemy, near);
    const distance = near.distanceTo(player.eye);
    const gap = distance - enemy.def.radius;
    if (gap > reach) continue;
    // A body right in front fills the view: aim counts from its side, not its middle.
    const wide = Math.asin(Math.min(1, enemy.def.radius / Math.max(distance, 0.01)));
    const angle = Math.max(0, near.sub(player.eye).angleTo(player.forward) - wide);
    if (angle <= cone && lineOfSight(player.eye, bodyPoint(enemy, near))) out.push({ enemy, gap, angle });
  }
  return out.sort((a, b) => a.angle - b.angle || a.gap - b.gap);
}
