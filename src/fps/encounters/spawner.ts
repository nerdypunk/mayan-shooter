// Where they come from: out of sight, around the player and ahead of them, never on top of them.
import { Vector3 } from "three";
import { groundY, lineOfSight } from "../core/physics";
import { relocate, spawnEnemy } from "../enemies/enemies";
import { reachablePoint } from "../enemies/nav";
import type { Enemy } from "../enemies/types";
import { player, PLAYER_FEET } from "../player/player";

const NEAREST = 15;
const FARTHEST = 48;
/** In plain view only from here on. */
const IN_VIEW = 36;
const AIR_HEIGHT = 7;
const TRIES = 10;
const FALLBACK_TRIES = 60;

const at = new Vector3();
const eye = new Vector3();

/** `heading` = where the player is going (flat). Fills `out`; false if there is no good place right now. */
export function findSpot(out: Vector3, heading: Vector3) {
  let top = -Infinity;
  let best = new Vector3();
  const consider = (x: number, y: number, z: number) => {
    const dx = x - player.pos.x;
    const dz = z - player.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 12) return;
    eye.set(x, y + 1.4, z);
    const looking = (dx * -Math.sin(player.yaw) + dz * -Math.cos(player.yaw)) / dist;
    const hidden = !lineOfSight(player.pos, eye);
    // Behind the back is out of sight too, but far enough to hear it coming.
    if (!hidden && dist < (looking < 0.2 ? 20 : IN_VIEW)) return;
    const ahead = (dx * heading.x + dz * heading.z) / dist;
    const score = Math.random() * 1.6 + ahead * 0.9 + (hidden ? 0.8 : 0) - dist * 0.012;
    if (score <= top) return;
    top = score;
    best.set(x, y, z);
  };
  for (let i = 0; i < TRIES; i++) {
    if (!reachablePoint(at, NEAREST, FARTHEST)) break;
    consider(at.x, at.y, at.z);
  }
  // A narrow summit has no cell with room around it, so the search above finds nothing and the player is left alone there:
  // take any ground within reach instead, at the player's own height or below.
  if (top === -Infinity) {
    const feet = player.pos.y - PLAYER_FEET;
    for (let i = 0; i < FALLBACK_TRIES; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = NEAREST + Math.random() * (FARTHEST - NEAREST);
      const x = player.pos.x + Math.cos(a) * r;
      const z = player.pos.z + Math.sin(a) * r;
      const y = groundY(x, z, feet + 40);
      if (y === null || Math.abs(y - feet) > 22) continue;
      consider(x, y, z);
    }
  }
  if (top === -Infinity) return false;
  out.copy(best);
  return true;
}

const lift = (kind: string) => (kind === "puas" ? AIR_HEIGHT : 1.5);
const spot = new Vector3();
/** Left behind: it comes up again near the player, as hurt as it was. */
export function bringBack(e: Enemy, heading: Vector3) {
  if (findSpot(spot, heading)) relocate(e, spot);
}

/** Returns how many arrived. */
export function arrive(kind: string, count: number, heading: Vector3, arena: string) {
  if (!findSpot(spot, heading)) return 0;
  const yaw = Math.atan2(spot.x - player.pos.x, spot.z - player.pos.z);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const r = count > 1 ? 1.1 : 0;
    spawnEnemy(kind, spot.x + Math.cos(a) * r, spot.y + lift(kind), spot.z + Math.sin(a) * r, { arena, yaw });
  }
  return count;
}
