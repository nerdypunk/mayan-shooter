// Damage: who can be hurt, and the ways to hurt them (hitscan, splash).
import { Vector3 } from "three";
import { emit } from "./events";
import { raycast, SHOT_FILTER } from "./physics";

export interface Damage {
  amount: number;
  /** Weapon id, or any other cause ("finisher", "fall"). Drop rules can depend on it. */
  cause: string;
  point: Vector3;
  normal: Vector3;
  /** Direction the damage travels. */
  dir: Vector3;
  /** Push, in m/s. */
  knockback?: number;
}

/** Something the player's weapons can hurt, looked up by the collider that was hit. */
export interface Damageable {
  id: number;
  kind: string;
  center(out: Vector3): Vector3;
  /** Returns true if this killed it. */
  hurt(d: Damage): boolean;
}

const byCollider = new Map<number, Damageable>();
export const registerDamageable = (colliderHandle: number, d: Damageable) => void byCollider.set(colliderHandle, d);
export const unregisterDamageable = (colliderHandle: number) => void byCollider.delete(colliderHandle);
/** The live target with this id (an enemy's id), or undefined once it is dead. */
export const damageableById = (id: number) => [...byCollider.values()].find((d) => d.id === id);

export function damage(target: Damageable, d: Damage) {
  const killed = target.hurt(d);
  emit("hit:enemy", { enemy: target.id, kind: target.kind, point: d.point, normal: d.normal, damage: d.amount, killed });
  return killed;
}

export interface Hitscan {
  origin: Vector3;
  dir: Vector3;
  range: number;
  /** A function gets the metres to what was hit, for shots that fade with distance. */
  damage: number | ((distance: number) => number);
  cause: string;
  knockback?: number | ((distance: number) => number);
  /** Where the visible line starts (the muzzle). Omit for no tracer. */
  traceFrom?: Vector3;
}

/** One instant bullet. Emits hit:enemy or hit:world, and shot:trace. */
export function hitscan(s: Hitscan) {
  const hit = raycast(s.origin, s.dir, s.range, SHOT_FILTER);
  const end = hit?.point ?? new Vector3().copy(s.origin).addScaledVector(s.dir, s.range);
  if (s.traceFrom) emit("shot:trace", { from: s.traceFrom, to: end });
  if (!hit) return null;
  const target = byCollider.get(hit.collider.handle);
  const at = (v: Hitscan["damage"] | undefined) => (typeof v === "function" ? v(hit.distance) : v);
  if (target) damage(target, { amount: at(s.damage) ?? 0, cause: s.cause, point: hit.point, normal: hit.normal, dir: s.dir, knockback: at(s.knockback) });
  else emit("hit:world", { point: hit.point, normal: hit.normal });
  return hit;
}

/** Splash damage to every damageable in range, falling off to 0 at the edge. */
export function explode(point: Vector3, radius: number, amount: number, cause: string, knockback = 0) {
  emit("explosion", { point, radius });
  for (const t of new Set(byCollider.values())) {
    const c = t.center(new Vector3());
    const dir = c.clone().sub(point);
    const dist = dir.length();
    if (dist >= radius) continue;
    const k = 1 - dist / radius;
    dir.normalize();
    damage(t, { amount: amount * k, cause, point: c, normal: dir.clone().negate(), dir, knockback: knockback * k });
  }
}

/** Spread a direction by up to `angle` radians. */
export function spread(dir: Vector3, angle: number) {
  const r = Math.tan(angle) * Math.sqrt(Math.random());
  const a = Math.random() * Math.PI * 2;
  const right = new Vector3(-dir.z, 0, dir.x).normalize();
  const up = new Vector3().crossVectors(right, dir);
  return dir.clone().addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize();
}
