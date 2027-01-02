// Lives of all enemies: spawning, moving, taking damage, stagger, death.
import { Quaternion, Vector3 } from "three";
import type { Collider, KinematicCharacterController, RigidBody } from "@dimforge/rapier3d-compat";
import { registerDamageable, unregisterDamageable, type Damage, type Damageable } from "../core/combat";
import { emit } from "../core/events";
import { ENEMY_GROUPS, groundY, MOVE_FILTER } from "../core/physics";
import { setView, useView } from "../core/session";
import { clock, phys, type System } from "../core/system";
import { player, PLAYER_RADIUS } from "../player/player";
import { forgetNav, reachablePoint, stepNav } from "./nav";
import { ENEMIES } from "./registry";
import { offSide, stepSquad } from "./squad";
import type { Enemy, EnemyState } from "./types";

declare module "../core/events" {
  interface GameEvents {
    /** A shot hit the weak point; comes just before its hit:enemy. */
    "enemy:weakspot": { enemy: number; kind: string; point: Vector3 };
    /** A shot did nothing (a shield); its hit:enemy follows with damage 0. */
    "enemy:blocked": { enemy: number; kind: string; point: Vector3 };
    /** A hidden creature shows itself to attack. */
    "enemy:revealed": { enemy: number; kind: string; pos: Vector3 };
    /** A lobbed shot is on its way: it bursts at `point` in `time` seconds. */
    "enemy:lobbed": { enemy: number; kind: string; point: Vector3; radius: number; time: number };
    /** A giant puts a foot down. `weight` 0..1. */
    "enemy:step": { enemy: number; kind: string; pos: Vector3; weight: number };
    /** A boss enters phase `phase`. */
    "enemy:phase": { enemy: number; kind: string; pos: Vector3; phase: number };
  }
}

interface Live extends Enemy {
  body: RigidBody;
  /** The capsule, then the weak points. */
  colliders: Collider[];
  fall: number;
  push: Vector3;
  /** Flat speed kept during a leap. */
  air: Vector3;
  airTime: number;
  staggered: boolean;
  prevYaw: number;
  /** The speed its weight carries, for the ones with `heft`. */
  going: Vector3;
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

/** What a run changes for all of them: damage they take, how fast time goes for them, how fast they run. */
export const enemyRules = { damage: 1, time: 1, pace: 1 };

let nextId = 1;
const UP = new Vector3(0, 1, 0);
const turn = new Quaternion();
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

/** Push it with this change of speed (m/s). */
export const shove = (e: Enemy, by: Vector3) => void (e as Live).push.addScaledVector(by, e.def.knockback ?? 1);

/** Takes it out of the run without a death: too far away to matter. */
export function dismiss(e: Enemy) {
  const i = live.indexOf(e as Live);
  if (i >= 0) remove(i);
}

const spot = new Vector3();
/** Lost (fell out, stuck or left behind): arrives again at `to`, or somewhere that leads to the player. */
export function relocate(e: Enemy, to?: Vector3) {
  const l = e as Live;
  if (to) spot.copy(to);
  else if (!reachablePoint(spot)) return;
  if (l.def.flying) spot.y += 5;
  l.pos.copy(spot);
  l.prev.copy(spot);
  l.body.setTranslation({ x: spot.x, y: spot.y + l.def.height / 2, z: spot.z }, true);
  l.airborne = false;
  l.airTime = 0;
  l.fall = 0;
  l.push.set(0, 0, 0);
  l.going.set(0, 0, 0);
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
  const body = world.createRigidBody(
    rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(pos.x, pos.y + half, pos.z).setRotation(turn.setFromAxisAngle(UP, o.yaw ?? 0)),
  );
  const collider = world.createCollider(
    rapier.ColliderDesc.capsule(Math.max(0.01, half - def.radius), def.radius).setCollisionGroups(ENEMY_GROUPS),
    body,
  );
  // Weak points can stick out of the capsule (a snout, a chest): each gets its own collider, for shots only.
  const weak = (def.weak ?? []).map((p) =>
    world.createCollider(
      rapier.ColliderDesc.ball(p.radius)
        .setTranslation(p.at[0], p.at[1] - half, p.at[2])
        .setCollisionGroups(ENEMY_GROUPS),
      body,
    ),
  );
  const e: Live = {
    id: nextId++,
    def,
    pos,
    prev: pos.clone(),
    renderPos: pos.clone(),
    yaw: o.yaw ?? 0,
    prevYaw: o.yaw ?? 0,
    renderYaw: o.yaw ?? 0,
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
    fade: 0,
    phase: 1,
    exposed: weak.map(() => true),
    colliders: [collider, ...weak],
    fall: 0,
    push: new Vector3(),
    air: new Vector3(),
    airTime: 0,
    staggered: false,
    going: new Vector3(),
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
/** What a hit is multiplied by. Splash arrives exactly at the centre, which is how it is told apart. */
function multiplier(e: Live, d: Damage) {
  const { def, pos } = e;
  const splash = Math.hypot(d.point.x - pos.x, d.point.y - pos.y - def.height / 2, d.point.z - pos.z) < 0.01;
  const facing = -d.dir.x * Math.sin(e.yaw) - d.dir.z * Math.cos(e.yaw);
  if (!splash)
    for (const [i, p] of (def.weak ?? []).entries()) {
      // Only from the side it is on: a shot through the body doesn't count.
      if (!e.exposed[i] || facing * Math.sign(p.at[2]) < -0.3) continue;
      weakAt.set(...p.at).applyAxisAngle(UP, e.yaw).add(pos).sub(d.point);
      const along = weakAt.dot(d.dir);
      if (weakAt.addScaledVector(d.dir, -along).length() > p.radius) continue;
      emit("enemy:weakspot", { enemy: e.id, kind: def.kind, point: d.point });
      return p.times;
    }
  const k = e.state === "staggered" ? 1 : (def.guard?.(e, facing, splash) ?? 1);
  if (k === 0) emit("enemy:blocked", { enemy: e.id, kind: def.kind, point: d.point });
  return k;
}

function hurt(e: Live, d: Damage) {
  if (e.state === "dying") return false;
  // Written back, so hit:enemy reports what it really took.
  d.amount *= multiplier(e, d) * enemyRules.damage;
  if (d.amount <= 0) return false;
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
const apart = new Vector3();
/** Limbs, horns and tails reach past the capsule: this is the room a creature really takes up. */
const roomOf = (e: Live) => e.def.radius * (e.def.swarm ? 1.35 : 1.6) + 0.15;
/** How many big ones may stand right next to the player. The others wait their turn in rings further out. */
const FRONT_ROW = 3;

/**
 * Nobody walks through anybody. A creature stops pushing into the one in front, steps around it,
 * and whoever finds the front row taken circles further out until there is room.
 */
function separate(e: Live) {
  const room = roomOf(e);
  const charging = e.action === "windup" || e.action === "attack";
  const toX = player.pos.x - e.pos.x;
  const toZ = player.pos.z - e.pos.z;
  const reach = Math.hypot(toX, toZ) || 1;
  const turnWay = Math.sign(offSide(e)) || (e.id % 2 ? 1 : -1);
  let ahead = 0;
  apart.set(0, 0, 0);
  for (const o of live) {
    if (o === e || o.state === "dying" || !!o.def.flying !== !!e.def.flying) continue;
    gap.copy(e.pos).sub(o.pos);
    if (Math.abs(gap.y) > Math.max(e.def.height, o.def.height)) continue;
    gap.y = 0;
    if (!o.def.swarm && Math.hypot(o.pos.x - player.pos.x, o.pos.z - player.pos.z) < reach) ahead++;
    let d = gap.length();
    const min = room + roomOf(o);
    if (d >= min + 0.9) continue;
    // Exactly on the same spot: each leaves by its own side.
    if (d < 0.01) gap.set(Math.cos(e.id * 2.4), 0, Math.sin(e.id * 2.4)), (d = 1);
    gap.divideScalar(d);
    const into = -(e.vel.x * gap.x + e.vel.z * gap.z);
    if (into > 0 && !charging) {
      // Turns the walk into the other one into a walk around it.
      const near = Math.min(1, (min + 0.9 - d) / 0.9);
      e.vel.addScaledVector(gap, into * near);
      const side = Math.sign(-gap.z * toX + gap.x * toZ) || turnWay;
      e.vel.x += -gap.z * side * into * near * 0.75;
      e.vel.z += gap.x * side * into * near * 0.75;
    }
    // The heavy one barely moves; the light one gets out of the way.
    if (d < min) apart.addScaledVector(gap, (min - d) * 9 * ((2 * o.def.radius) / (e.def.radius + o.def.radius)));
  }
  if (!e.def.swarm && !e.def.flying && !charging && ahead >= FRONT_ROW) {
    const ring = 5 + 2.4 * Math.floor((ahead - FRONT_ROW) / 5);
    if (reach < ring + 1.5) {
      const inward = (e.vel.x * toX + e.vel.z * toZ) / reach;
      if (inward > 0) {
        e.vel.x -= (toX / reach) * inward;
        e.vel.z -= (toZ / reach) * inward;
        e.vel.x += (-toZ / reach) * turnWay * inward * 0.6;
        e.vel.z += (toX / reach) * turnWay * inward * 0.6;
      }
      if (reach < ring) apart.add(gap.set(-toX / reach, 0, -toZ / reach).multiplyScalar(Math.min(2.5, (ring - reach) * 1.5)));
    }
  }
  e.vel.add(apart.clampLength(0, 7));
  gap.copy(e.pos).sub(player.pos).setY(0);
  const d = gap.length();
  const min = e.def.radius + PLAYER_RADIUS + PERSONAL_SPACE;
  if (d < min && d > 0.001 && Math.abs(e.pos.y - player.pos.y) < 2) e.vel.addScaledVector(gap, ((min - d) / d) * 10);
}

/** The speed it wants becomes the speed its weight allows. A blow is thrown with everything, so it starts faster. */
function carry(e: Live, dt: number) {
  const { accel, top, aside } = e.def.heft!;
  const { going, vel } = e;
  if (e.airborne) return void going.copy(e.air);
  const wants = Math.hypot(vel.x, vel.z);
  const striking = e.action === "attack";
  if (wants > 0.01 && !striking) {
    const ahead = Math.max(0, (-Math.sin(e.yaw) * vel.x - Math.cos(e.yaw) * vel.z) / wants);
    vel.multiplyScalar((Math.min(top, wants) / wants) * (aside + (1 - aside) * ahead));
  }
  const slows = Math.hypot(vel.x, vel.z) < Math.hypot(going.x, going.z);
  gap.copy(vel).sub(going).setY(0).clampLength(0, accel * (striking ? 6 : slows ? 2 : 1) * dt);
  vel.copy(going.add(gap));
}

const GRAVITY = 25;
/** No leap lasts this long: it is wedged between two walls. */
const MAX_AIR = 2.5;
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
  e.airTime = e.airborne ? e.airTime + dt : 0;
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
    forgetNav();
    if (controller) phys.world.removeCharacterController(controller);
    controller = null;
  },
  reset() {
    while (live.length) remove(live.length - 1);
    nextId = 1;
    Object.assign(enemyRules, { damage: 1, time: 1, pace: 1 });
    setView({ kills: 0 });
  },
  step(real) {
    const dt = real * enemyRules.time;
    stepNav();
    stepSquad(dt);
    for (let i = live.length - 1; i >= 0; i--) {
      const e = live[i];
      e.stateTime += dt;
      e.actionTime += dt;
      e.prev.copy(e.pos);
      e.prevYaw = e.yaw;
      if (e.state === "dying") {
        if (e.stateTime > e.def.dyingTime) remove(i);
        continue;
      }
      if (e.state === "spawning" && e.stateTime > e.def.spawnTime) setState(e, "active");
      if (e.state === "staggered" && e.stateTime > e.def.staggerTime) setState(e, "active");
      e.vel.set(0, 0, 0);
      if (e.state !== "active") e.fade = 0;
      if (e.passive) continue;
      if (e.state === "active") e.def.think(e, dt);
      if (e.action === "move") e.vel.multiplyScalar(enemyRules.pace);
      separate(e);
      if (e.def.heft) carry(e, dt);
      moveBody(e, dt);
      if (e.pos.y < -25 || e.airTime > MAX_AIR) relocate(e);
    }
  },
  frame(_dt, alpha) {
    for (const e of live) {
      e.renderPos.lerpVectors(e.prev, e.pos, alpha);
      e.renderYaw = e.prevYaw + Math.atan2(Math.sin(e.yaw - e.prevYaw), Math.cos(e.yaw - e.prevYaw)) * alpha;
    }
  },
};
