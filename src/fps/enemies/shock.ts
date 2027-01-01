// Blows to the ground: a shock that hugs the floor, and a ring of embers rolling outwards.
import { Vector3 } from "three";
import { emit } from "../core/events";
import { spawnProjectile } from "../core/projectiles";
import { hurtPlayer, PLAYER_RADIUS } from "../player/player";
import { seen } from "./senses";
import type { Enemy } from "./types";

/** Feet higher than this over the ground are out of the shock. */
const SHOCK_HEIGHT = 0.9;
const point = new Vector3();
const out = new Vector3();

/** Uses the last `look`. Full damage in the middle, half at the edge. */
export function shock(e: Enemy, radius: number, damage: number) {
  point.copy(e.pos).setY(e.pos.y + 0.3);
  emit("explosion", { point, radius });
  const { dist, rise } = seen;
  const body = dist < e.def.radius + PLAYER_RADIUS + 0.65 && rise < e.def.height;
  if (body || (dist < radius && rise > -1.5 && rise < SHOCK_HEIGHT)) hurtPlayer(damage * (1 - Math.min(1, dist / radius) * 0.5), e.pos);
}

export function embers(e: Enemy, count: number, from: number, speed: number, damage: number, life: number) {
  for (let i = 0; i < count; i++) {
    const a = e.yaw + ((i + 0.5) / count) * Math.PI * 2;
    out.set(Math.sin(a), 0, Math.cos(a));
    point.copy(e.pos).addScaledVector(out, from).setY(e.pos.y + 0.45);
    spawnProjectile({ kind: e.def.kind, owner: "enemy", pos: point, vel: out.multiplyScalar(speed), damage, cause: e.def.kind, radius: 0.3, life });
  }
}
