// Lives of all enemies: spawning, moving, taking damage, stagger, death.
import { Quaternion, Vector3 } from "three";
import type { Collider, KinematicCharacterController, RigidBody } from "@dimforge/rapier3d-compat";
import { registerDamageable, unregisterDamageable, type Damage, type Damageable } from "../core/combat";
import { emit } from "../core/events";
import { ENEMY_GROUPS, groundY, MOVE_FILTER } from "../core/physics";
import { setView, useView } from "../core/session";
import { clock, phys, type System } from "../core/system";
import { player, PLAYER_RADIUS } from "../player/player";
import { reachablePoint, setNavArea, stepNav } from "./nav";
import { ENEMIES } from "./registry";
import type { Enemy, EnemyState } from "./types";

declare module "../core/events" {
  interface GameEvents {
    /** A shot hit the weak point; comes just before its hit:enemy. */
    "enemy:weakspot": { enemy: number; kind: string; point: Vector3 };
  }
}

interface Live extends Enemy {
  body: RigidBody;
  /** The capsule, then the weak point if it has one. */
  colliders: Collider[];
  fall: number;
  push: Vector3;
  /** Flat speed kept during a leap. */
  air: Vector3;
  staggered: boolean;
}

const live: Live[] = [];
/** All enemies, including dying ones. The array is changed in place. */
export const enemies: readonly Enemy[] = live;

// React draws one component per enemy: tell it when the list changes.
let version = 0;
const listeners = new Set<() => void>();
export const enemyList = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  },
  getVersion: () => version,
};
function changed() {
  version++;
  listeners.forEach((fn) => fn());
}

let nextId = 1;
let controller: KinematicCharacterController | null = null;

export function setAction(e: Enemy, action: string) {
  if (e.action === action) return;
  e.action = action;
  e.actionTime = 0;
}
function setState(e: Enemy, state: EnemyState) {
  e.state = state;
  e.stateTime = 0;
  setAction(e, "idle");
}

/** Jump with this velocity (m/s); it keeps its flat speed until it lands. Gravity is 25. */
export function leap(e: Enemy, x: number, y: number, z: number) {
  const l = e as Live;
  l.air.set(x, 0, z);
  l.fall = -y;
  l.airborne = true;
  l.grounded = false;
}

const spot = new Vector3();
/** Lost for good (fell out, or stuck): arrives again somewhere that leads to the player. */
export function relocate(e: Enemy) {
  const l = e as Live;
  if (!reachablePoint(spot)) return;
  if (l.def.flying) spot.y += 5;
  l.pos.copy(spot);
  l.prev.copy(spot);
  l.body.setTranslation({ x: spot.x, y: spot.y + l.def.height / 2, z: spot.z }, true);
  l.airborne = false;
  l.fall = 0;
  l.push.set(0, 0, 0);
  setState(l, "spawning");
}

export interface SpawnOptions {
  arena?: string;
  passive?: boolean;
  yaw?: number;
}

/** `y` is where to start looking down for the ground (flyers appear right there). */
export function spawnEnemy(kind: string, x: number, y: number, z: number, o: SpawnOptions = {}): Enemy {
  const def = ENEMIES.find((d) => d.kind === kind);
  if (!def) throw new Error(`Unknown enemy kind "${kind}"`);
  const { world, rapier } = phys;
  const pos = new Vector3(x, def.flying ? y : (groundY(x, z, y) ?? y), z);
  const half = def.height / 2;
  const body = world.createRigidBody(rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(pos.x, pos.y + half, pos.z));
  const collider = world.createCollider(
    rapier.ColliderDesc.capsule(Math.max(0.01, half - def.radius), def.radius).setCollisionGroups(ENEMY_GROUPS),
    body,
  );
  // The weak point sticks out of the capsule (a snout, a chest): it gets its own collider, for shots only.
  const weak =
    def.weak &&
    world.createCollider(
      rapier.ColliderDesc.ball(def.weak.radius)
        .setTranslation(def.weak.at[0], def.weak.at[1] - half, def.weak.at[2])
        .setCollisionGroups(ENEMY_GROUPS),
      body,
    );
  const e: Live = {
    id: nextId++,
    def,
    pos,
    prev: pos.clone(),
    renderPos: pos.clone(),
    yaw: o.yaw ?? 0,
    vel: new Vector3(),
    health: def.maxHealth,
    state: "spawning",
    stateTime: 0,
    action: "idle",
    actionTime: 0,
    hurtAt: -99,
    grounded: false,
    airborne: false,
    passive: !!o.passive,
    arena: o.arena ?? null,
    memory: {},
    body,
    colliders: weak ? [collider, weak] : [collider],
    fall: 0,
    push: new Vector3(),
    air: new Vector3(),
    staggered: false,
  };
  const target: Damageable = {
    id: e.id,
    kind: def.kind,
    center: (out) => out.copy(e.pos).setY(e.pos.y + half),
    hurt: (d) => hurt(e, d),
  };
  for (const c of e.colliders) registerDamageable(c.handle, target);
  live.push(e);
  changed();
  emit("enemy:spawned", { enemy: e.id, kind: def.kind, pos });
  return e;
}

const weakAt = new Vector3();
const UP = new Vector3(0, 1, 0);
/** Does the shot's line cross the weak point, coming from the front? Splash arrives at the centre and doesn't count. */
function hitsWeak(e: Live, d: Damage) {
  const { weak, height } = e.def;
  if (!weak || Math.hypot(d.point.x - e.pos.x, d.point.y - e.pos.y - height / 2, d.point.z - e.pos.z) < 0.01) return false;
  if (-d.dir.x * Math.sin(e.yaw) - d.dir.z * Math.cos(e.yaw) > 0.3) return false;
  weakAt.set(...weak.at).applyAxisAngle(UP, e.yaw).add(e.pos).sub(d.point);
  const along = weakAt.dot(d.dir);
  return weakAt.addScaledVector(d.dir, -along).length() <= weak.radius;
}

function hurt(e: Live, d: Damage) {
  if (e.state === "dying") return false;
  if (hitsWeak(e, d)) {
    // Written back, so hit:enemy reports what it really took.
    d.amount *= e.def.weak!.times;
    emit("enemy:weakspot", { enemy: e.id, kind: e.def.kind, point: d.point });
  }
  e.health -= d.amount;
  e.hurtAt = clock.time;
  if (!e.passive) e.push.addScaledVector(d.dir, (d.knockback ?? 0) * (e.def.knockback ?? 1));
  if (e.health <= 0) {
    for (const c of e.colliders) {
      unregisterDamageable(c.handle);
      c.setEnabled(false);
    }
    setState(e, "dying");
    setView({ kills: useView.getState().kills + 1 });
    emit("enemy:died", { enemy: e.id, kind: e.def.kind, pos: e.pos, cause: d.cause });
    return true;
  }
  if (!e.staggered && !e.passive && e.health < e.def.staggerBelow) {
    e.staggered = true;
    e.air.set(0, 0, 0);
    setState(e, "staggered");
    emit("enemy:staggered", { enemy: e.id, kind: e.def.kind, pos: e.pos });
  }
  return false;
}

function remove(i: number) {
  const e = live[i];
  for (const c of e.colliders) unregisterDamageable(c.handle);
  phys.world.removeRigidBody(e.body);
  live.splice(i, 1);
  changed();
}

/** Kept clear around the player, so a creature never fills the screen from the inside. */
const PERSONAL_SPACE = 0.7;
const gap = new Vector3();
/** Bodies don't block each other; they ease apart. */
function separate(e: Live) {
  for (const o of live) {
    if (o === e || o.state === "dying") continue;
    gap.copy(e.pos).sub(o.pos).setY(0);
    const d = gap.length();
    const min = e.def.radius + o.def.radius;
    if (d < min && d > 0.001) e.vel.addScaledVector(gap, ((min - d) / d) * 6);
  }
  gap.copy(e.pos).sub(player.pos).setY(0);
  const d = gap.length();
  const min = e.def.radius + PLAYER_RADIUS + PERSONAL_SPACE;
  if (d < min && d > 0.001 && Math.abs(e.pos.y - player.pos.y) < 2) e.vel.addScaledVector(gap, ((min - d) / d) * 10);
}

const GRAVITY = 25;
const turn = new Quaternion();
const move = new Vector3();
function moveBody(e: Live, dt: number) {
  if (!controller) return;
  // A staggered flyer drops to where it can be finished.
  const flies = e.def.flying && e.state !== "staggered";
  e.fall = flies ? 0 : e.grounded ? 2 : Math.min(40, e.fall + GRAVITY * dt);
  move.copy(e.airborne ? e.air : e.vel).add(e.push);
  if (!flies) move.y = -e.fall;
  if (flies || e.fall < 0) controller.disableSnapToGround();
  else controller.enableSnapToGround(0.5);
  move.multiplyScalar(dt);
  e.push.multiplyScalar(Math.exp(-dt * 8));
  controller.computeColliderMovement(e.colliders[0], move, phys.rapier.QueryFilterFlags.EXCLUDE_SENSORS, MOVE_FILTER);
  const done = controller.computedMovement();
  e.grounded = controller.computedGrounded() && (flies || e.fall >= 0);
  if (e.grounded) e.airborne = false;
  e.pos.add(done as Vector3);
  e.body.setNextKinematicRotation(turn.setFromAxisAngle(UP, e.yaw));
  e.body.setNextKinematicTranslation({ x: e.pos.x, y: e.pos.y + e.def.height / 2, z: e.pos.z });
}

export const enemySystem: System = {
  attach() {
    controller = phys.world.createCharacterController(0.03);
    controller.setMaxSlopeClimbAngle(1.08);
    controller.setMinSlopeSlideAngle(1.08);
    controller.enableAutostep(0.6, 0.15, false);
    controller.enableSnapToGround(0.5);
  },
  detach() {
    while (live.length) remove(live.length - 1);
    if (controller) phys.world.removeCharacterController(controller);
    controller = null;
  },
  reset() {
    while (live.length) remove(live.length - 1);
    setNavArea(null);
    setView({ kills: 0 });
  },
  step(dt) {
    stepNav(live.some((e) => !e.passive && e.state !== "dying"));
    for (let i = live.length - 1; i >= 0; i--) {
      const e = live[i];
      e.stateTime += dt;
      e.actionTime += dt;
      e.prev.copy(e.pos);
      if (e.state === "dying") {
        if (e.stateTime > e.def.dyingTime) remove(i);
        continue;
      }
      if (e.state === "spawning" && e.stateTime > e.def.spawnTime) setState(e, "active");
      if (e.state === "staggered" && e.stateTime > e.def.staggerTime) setState(e, "active");
      e.vel.set(0, 0, 0);
      if (e.passive) continue;
      if (e.state === "active") e.def.think(e, dt);
      separate(e);
      moveBody(e, dt);
      if (e.pos.y < -25) relocate(e);
    }
  },
  frame(_dt, alpha) {
    for (const e of live) e.renderPos.lerpVectors(e.prev, e.pos, alpha);
  },
};
