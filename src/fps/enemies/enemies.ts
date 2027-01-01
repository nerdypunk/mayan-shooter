// Lives of all enemies: spawning, moving, taking damage, stagger, death.
import { Vector3 } from "three";
import type { Collider, KinematicCharacterController, RigidBody } from "@dimforge/rapier3d-compat";
import { registerDamageable, unregisterDamageable, type Damage } from "../core/combat";
import { emit } from "../core/events";
import { ENEMY_GROUPS, groundY, MOVE_FILTER } from "../core/physics";
import { setView, useView } from "../core/session";
import { clock, phys, type System } from "../core/system";
import { player, PLAYER_RADIUS } from "../player/player";
import { ENEMIES } from "./registry";
import type { Enemy, EnemyState } from "./types";

interface Live extends Enemy {
  body: RigidBody;
  collider: Collider;
  fall: number;
  push: Vector3;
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
    passive: !!o.passive,
    arena: o.arena ?? null,
    memory: {},
    body,
    collider,
    fall: 0,
    push: new Vector3(),
    staggered: false,
  };
  registerDamageable(collider.handle, {
    id: e.id,
    kind: def.kind,
    center: (out) => out.copy(e.pos).setY(e.pos.y + half),
    hurt: (d) => hurt(e, d),
  });
  live.push(e);
  changed();
  emit("enemy:spawned", { enemy: e.id, kind: def.kind, pos });
  return e;
}

function hurt(e: Live, d: Damage) {
  if (e.state === "dying") return false;
  e.health -= d.amount;
  e.hurtAt = clock.time;
  if (!e.passive) e.push.addScaledVector(d.dir, d.knockback ?? 0);
  if (e.health <= 0) {
    unregisterDamageable(e.collider.handle);
    e.collider.setEnabled(false);
    setState(e, "dying");
    setView({ kills: useView.getState().kills + 1 });
    emit("enemy:died", { enemy: e.id, kind: e.def.kind, pos: e.pos, cause: d.cause });
    return true;
  }
  if (!e.staggered && !e.passive && e.health < e.def.staggerBelow) {
    e.staggered = true;
    setState(e, "staggered");
    emit("enemy:staggered", { enemy: e.id, kind: e.def.kind, pos: e.pos });
  }
  return false;
}

function remove(i: number) {
  const e = live[i];
  unregisterDamageable(e.collider.handle);
  phys.world.removeRigidBody(e.body);
  live.splice(i, 1);
  changed();
}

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
  const min = e.def.radius + PLAYER_RADIUS + 0.2;
  if (d < min && d > 0.001 && Math.abs(e.pos.y - player.pos.y) < 2) e.vel.addScaledVector(gap, ((min - d) / d) * 10);
}

const move = new Vector3();
function moveBody(e: Live, dt: number) {
  if (!controller) return;
  e.fall = e.def.flying ? 0 : e.grounded ? 2 : Math.min(40, e.fall + 25 * dt);
  move.copy(e.vel).add(e.push);
  if (!e.def.flying) move.y = -e.fall;
  move.multiplyScalar(dt);
  e.push.multiplyScalar(Math.exp(-dt * 8));
  controller.computeColliderMovement(e.collider, move, phys.rapier.QueryFilterFlags.EXCLUDE_SENSORS, MOVE_FILTER);
  const done = controller.computedMovement();
  e.grounded = controller.computedGrounded();
  e.pos.add(done as Vector3);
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
    setView({ kills: 0 });
  },
  step(dt) {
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
    }
  },
  frame(_dt, alpha) {
    for (const e of live) e.renderPos.lerpVectors(e.prev, e.pos, alpha);
  },
};
