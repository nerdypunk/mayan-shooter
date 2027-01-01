// What the four creatures share: looking at the player, turning, and getting around.
import { Vector3 } from "three";
import { lineOfSight } from "../core/physics";
import { clock } from "../core/system";
import { player, PLAYER_FEET, PLAYER_HALF, PLAYER_RADIUS } from "../player/player";
import { leap, relocate, setAction } from "./enemies";
import { clearWalk, nextStep, pathCost } from "./nav";
import type { Enemy } from "./types";

/** The player, as the thinking enemy sees them. Valid until the next `look`. */
export const seen = {
  /** Flat direction to the player, length 1. */
  dir: new Vector3(),
  /** Flat distance. */
  dist: 0,
  /** Player's feet above (+) or below (-) the enemy's. */
  rise: 0,
  clear: false,
};

const eye = new Vector3();
export const eyeOf = (e: Enemy, out: Vector3) => out.copy(e.pos).setY(e.pos.y + e.def.height * 0.8);

export function look(e: Enemy) {
  seen.dir.set(player.pos.x - e.pos.x, 0, player.pos.z - e.pos.z);
  seen.dist = seen.dir.length();
  if (seen.dist > 0.01) seen.dir.divideScalar(seen.dist);
  seen.rise = player.pos.y - PLAYER_FEET - e.pos.y;
  const m = e.memory;
  if (!(clock.time < m.lookAt)) {
    m.lookAt = clock.time + 0.12 + Math.random() * 0.06;
    m.clear = +lineOfSight(eyeOf(e, eye), player.pos);
  }
  seen.clear = !!m.clear;
  return seen;
}

/** Turn towards a flat direction, at `rate` rad/s. */
export function face(e: Enemy, x: number, z: number, rate: number, dt: number) {
  if (Math.abs(x) + Math.abs(z) < 0.01) return;
  const want = Math.atan2(-x, -z);
  const gap = Math.atan2(Math.sin(want - e.yaw), Math.cos(want - e.yaw));
  e.yaw += Math.max(-rate * dt, Math.min(rate * dt, gap));
}

/** Is its body touching the player's? */
export function touching(e: Enemy, reach = 0.25) {
  const flat = Math.hypot(player.pos.x - e.pos.x, player.pos.z - e.pos.z);
  const feet = player.pos.y - PLAYER_FEET;
  return (
    flat < e.def.radius + PLAYER_RADIUS + reach &&
    feet < e.pos.y + e.def.height + 0.25 &&
    feet + 2 * (PLAYER_HALF + PLAYER_RADIUS) > e.pos.y - 0.25
  );
}

/** From the enemy to where the player will be in `time` seconds (flat). */
export const ahead = (e: Enemy, time: number, out: Vector3) =>
  out.set(player.pos.x + player.vel.x * time - e.pos.x, 0, player.pos.z + player.vel.z * time - e.pos.z);

/**
 * In the open nobody runs down the middle in single file: each comes in by its own side, cuts the
 * player off, and jinks when it is being aimed at.
 */
function approach(e: Enemy, speed: number) {
  const m = e.memory;
  const { dist, dir } = seen;
  ahead(e, Math.min(0.7, dist / (speed + 8)), goal);
  const aimed = -dir.x * -Math.sin(player.yaw) - dir.z * -Math.cos(player.yaw) > 0.985;
  if (aimed && !(clock.time < m.jinkAt)) {
    m.jinkAt = clock.time + 0.7 + Math.random() * 0.7;
    m.jink = -(m.jink || (e.id % 2 ? 1 : -1));
  }
  const lane = ((e.id % 5) - 2) * 0.28;
  const dodge = clock.time < m.jinkAt ? (m.jink ?? 0) * 0.5 : 0;
  const out = dist > 4 ? Math.max(-0.85, Math.min(0.85, lane + dodge)) * Math.min(1, dist / 12) : 0;
  const x = goal.x - goal.z * out;
  const z = goal.z + goal.x * out;
  const len = Math.hypot(x, z) || 1;
  const step = Math.min(dist, 3 + e.def.radius);
  goal.set(e.pos.x + (x / len) * step, player.pos.y, e.pos.z + (z / len) * step);
  if (!clearWalk(e.pos, goal.x, goal.z)) goal.copy(player.pos);
}

const goal = new Vector3();
/** Out of sight and no closer for this long: come back elsewhere. */
const LOST_AFTER = 12;
/** Below this share of its health, a hurt creature breaks away once. */
const HURT_ENOUGH = 0.35;

/** Jump onto something `rise` metres higher. */
function hop(e: Enemy, to: Vector3) {
  const rise = Math.max(0.3, to.y - e.pos.y);
  const up = Math.sqrt(50 * (rise + 0.8));
  const time = (up + Math.sqrt(up * up - 50 * rise)) / 25;
  const dx = to.x - e.pos.x;
  const dz = to.z - e.pos.z;
  const len = Math.hypot(dx, dz) || 1;
  // The wall holds it back on the way up, so it needs speed left for the top.
  const speed = Math.max(len / time, 3.5 + e.def.radius);
  leap(e, (dx / len) * speed, up, (dz / len) * speed);
}

/** Walk in a flat direction. Returns false if there is a wall or a fall ahead. */
export function walk(e: Enemy, x: number, z: number, speed: number) {
  const len = Math.hypot(x, z) || 1;
  const ahead = 1.2 + e.def.radius;
  if (!clearWalk(e.pos, e.pos.x + (x / len) * ahead, e.pos.z + (z / len) * ahead)) return false;
  setAction(e, "move");
  e.vel.x = (x / len) * speed;
  e.vel.z = (z / len) * speed;
  return true;
}

/** Stay between `near` and `far` from the player, strafing, always facing them. */
export function keepRange(e: Enemy, near: number, far: number, speed: number, dt: number) {
  const m = e.memory;
  const { dir, dist } = seen;
  if (!(clock.time < m.turnAt)) {
    m.turnAt = clock.time + 1.2 + Math.random() * 1.4;
    m.side = Math.random() < 0.5 ? 1 : -1;
  }
  const pull = dist < near ? -1.4 : dist > far ? 1 : 0;
  const pace = speed * (dist < near ? 1.15 : 0.75);
  // Something behind: slide along it, and the other way next time.
  if (!walk(e, -dir.z * m.side + dir.x * pull, dir.x * m.side + dir.z * pull, pace) && !walk(e, -dir.z * m.side, dir.x * m.side, speed)) {
    m.side *= -1;
    setAction(e, "idle");
  }
  face(e, dir.x, dir.z, 8, dt);
}

/**
 * Hurting badly, a creature breaks off: backs away and around for a moment, then comes back.
 * Returns true while it is doing that. Swarms and giants don't.
 */
export function breakAway(e: Enemy, speed: number, turn: number, dt: number) {
  const m = e.memory;
  if (e.def.swarm || e.def.rooted) return false;
  if (!(clock.time < m.fleeUntil) && !(clock.time < m.fleeTried) && e.health < e.def.maxHealth * HURT_ENOUGH && clock.time - e.hurtAt < 0.8) {
    m.fleeUntil = clock.time + 0.9 + Math.random() * 0.6;
    m.fleeTried = clock.time + 7;
    m.fleeSide = e.id % 2 ? 1 : -1;
  }
  if (!(clock.time < m.fleeUntil)) return false;
  const { dir } = seen;
  const x = -dir.x - dir.z * m.fleeSide * 0.5;
  const z = -dir.z + dir.x * m.fleeSide * 0.5;
  if (!walk(e, x, z, speed * 1.05)) {
    m.fleeUntil = 0;
    return false;
  }
  face(e, x, z, turn, dt);
  return true;
}

/** Go to the player: straight if nothing is in the way, else along the flow field. */
export function chase(e: Enemy, speed: number, turn: number, dt: number) {
  if (e.airborne) return;
  const m = e.memory;
  setAction(e, "move");
  if (breakAway(e, speed, turn, dt)) return;
  goal.copy(player.pos);
  let way: "walk" | "hop" | null = "walk";
  const straight = Math.abs(seen.rise) < 1.5 && seen.dist < 25 && seen.clear && clearWalk(e.pos, player.pos.x, player.pos.z);
  if (straight) approach(e, speed);
  else way = nextStep(e.pos, goal);
  if (!way) goal.copy(player.pos);
  const dx = goal.x - e.pos.x;
  const dz = goal.z - e.pos.z;
  const len = Math.hypot(dx, dz);
  face(e, dx, dz, turn, dt);
  if (way === "hop" && e.def.rooted) return;
  if (way === "hop" && e.grounded) return hop(e, goal);
  if (len > 0.05) {
    e.vel.x = (dx / len) * speed;
    e.vel.z = (dz / len) * speed;
  }

  if (e.def.rooted) return;

  // Back to chasing after a while of something else: count from now.
  if (!(clock.time - m.chasedAt < 0.5)) {
    m.best = Infinity;
    m.bestAt = clock.time;
  }
  m.chasedAt = clock.time;
  const cost = pathCost(e.pos);
  if (seen.clear || cost < (m.best ?? Infinity) - 3) {
    m.best = cost;
    m.bestAt = clock.time;
  } else if (clock.time - m.bestAt > LOST_AFTER) {
    m.best = Infinity;
    m.bestAt = clock.time;
    return relocate(e);
  }

  // Every half second of walking: did it get anywhere? If not, jump; if that doesn't help, come back elsewhere.
  m.walked = (m.walked ?? 0) + dt;
  if (m.walked < 0.5) return;
  const moved = Math.hypot(e.pos.x - (m.fromX ?? 1e9), e.pos.z - (m.fromZ ?? 1e9));
  m.walked = 0;
  m.fromX = e.pos.x;
  m.fromZ = e.pos.z;
  if (moved > speed * 0.12) {
    m.stuck = Math.max(0, (m.stuck ?? 0) - 0.5);
    return;
  }
  if (seen.dist < e.def.radius + 1.5 && Math.abs(seen.rise) < 2) return;
  m.stuck = (m.stuck ?? 0) + 1;
  if (m.stuck >= 7) {
    m.stuck = 0;
    relocate(e);
  } else if (m.stuck >= 2 && e.grounded) {
    goal.y = e.pos.y + 0.6 + m.stuck * 0.4;
    hop(e, goal);
  }
}
