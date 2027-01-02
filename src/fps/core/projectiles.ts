// Travelling shots, for both sides. What each kind looks like is in vfx/projectileLooks.ts.
import { Vector3 } from "three";
import { raycast, SHOT_FILTER, WORLD_FILTER } from "./physics";
import { explode, hitscan } from "./combat";
import { hurtPlayer, player, PLAYER_HALF, PLAYER_RADIUS } from "../player/player";
import { blastSelf, shovePlayer } from "../player/blast";
import { emit } from "./events";
import type { System } from "./system";

export interface ProjectileSpec {
  /** Key into PROJECTILE_LOOKS. */
  kind: string;
  owner: "player" | "enemy";
  pos: Vector3;
  vel: Vector3;
  damage: number;
  cause: string;
  radius?: number;
  gravity?: number;
  life?: number;
  /** `throws`: bursting close to the player who shot it, it throws them (player/blast.ts). */
  splash?: { radius: number; damage: number; throws?: boolean };
}
export interface Projectile extends ProjectileSpec {
  id: number;
  age: number;
  prev: Vector3;
  renderPos: Vector3;
}

export const projectiles: Projectile[] = [];
let nextId = 1;

export function spawnProjectile(s: ProjectileSpec) {
  projectiles.push({ ...s, id: nextId++, age: 0, pos: s.pos.clone(), vel: s.vel.clone(), prev: s.pos.clone(), renderPos: s.pos.clone() });
}

const dir = new Vector3();
const closest = new Vector3();

/** Distance from a point to the player's capsule axis. */
function toPlayer(p: Vector3) {
  closest.copy(player.pos);
  closest.y += Math.max(-PLAYER_HALF, Math.min(PLAYER_HALF, p.y - player.pos.y));
  return closest.distanceTo(p);
}

const origin = new Vector3();
/** Which side a shot came from: back along its flight. Where it touched can be past the player, or right over their head. */
const cameFrom = (p: Projectile) => origin.set(-p.vel.x, 0, -p.vel.z).normalize().multiplyScalar(2).add(player.pos);

/** Moves one projectile; true when it is spent. */
function advance(p: Projectile, dt: number) {
  p.age += dt;
  if (p.age > (p.life ?? 6)) return true;
  p.vel.y -= (p.gravity ?? 0) * dt;
  p.prev.copy(p.pos);
  const len = p.vel.length() * dt;
  dir.copy(p.vel).normalize();

  const hit = raycast(p.pos, dir, len + (p.radius ?? 0.1), p.owner === "player" ? SHOT_FILTER : WORLD_FILTER);
  if (p.owner === "enemy" && toPlayer(p.pos) < PLAYER_RADIUS + (p.radius ?? 0.1) + len * 0.5) {
    hurtPlayer(p.damage, cameFrom(p));
    if (p.splash) emit("explosion", { point: p.pos, radius: p.splash.radius });
    return true;
  }
  if (!hit) {
    p.pos.addScaledVector(dir, len);
    return false;
  }
  if (p.owner === "player") hitscan({ origin: p.pos, dir, range: len + (p.radius ?? 0.1) + 0.05, damage: p.damage, cause: p.cause });
  else emit("hit:world", { point: hit.point, normal: hit.normal });
  if (p.splash) {
    const at = hit.point.clone().addScaledVector(hit.normal, 0.1);
    if (p.owner === "player") {
      explode(at, p.splash.radius, p.splash.damage, p.cause, 6);
      if (p.splash.throws) blastSelf(at);
    } else {
      emit("explosion", { point: at, radius: p.splash.radius });
      const d = toPlayer(at);
      if (d < p.splash.radius) {
        // Bursting at the feet it has no side of its own.
        const under = Math.hypot(at.x - player.pos.x, at.z - player.pos.z) < 0.8;
        hurtPlayer(p.splash.damage * (1 - d / p.splash.radius), under ? cameFrom(p) : at);
        shovePlayer(at, 1 - d / p.splash.radius);
      }
    }
  }
  return true;
}

export const projectileSystem: System = {
  reset() {
    projectiles.length = 0;
  },
  step(dt) {
    for (let i = projectiles.length - 1; i >= 0; i--) if (advance(projectiles[i], dt)) projectiles.splice(i, 1);
  },
  frame(_dt, alpha) {
    for (const p of projectiles) p.renderPos.lerpVectors(p.prev, p.pos, alpha);
  },
};
