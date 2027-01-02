// The player: a kinematic capsule moved by Rapier's character controller, and the camera in its head.
import { Euler, MathUtils, Quaternion, Vector3 } from "three";
import type { Collider, KinematicCharacterController, RigidBody } from "@dimforge/rapier3d-compat";
import { PLAYER_SPAWN, SPAWN_YAW } from "../../world/siteData";
import { playerState } from "../../player/playerState";
import { emit, on } from "../core/events";
import { MOVE_FILTER, PLAYER_GROUPS } from "../core/physics";
import { setPhase, setView, useView } from "../core/session";
import { useSettings } from "../core/settings";
import { clock, phys, type System } from "../core/system";
import { consume, input, updateLook } from "./input";
import { findLedge } from "./mantle";
import { blow, jolt, rumble, stepShake, stillView, viewShake } from "./shake";
import { MOVE } from "./tuning";

declare module "../core/events" {
  interface GameEvents {
    /** Started climbing a ledge. */
    "player:mantle": Record<string, never>;
    /** One beat of the heart at low health. */
    "player:heartbeat": Record<string, never>;
  }
}

export const PLAYER_RADIUS = 0.35;
/** Half the length of the capsule's straight part. */
export const PLAYER_HALF = 0.55;
/** Capsule centre to the soles. */
export const PLAYER_FEET = PLAYER_RADIUS + PLAYER_HALF;
const EYE = 0.72;
/** From here down the player is badly hurt: heartbeat, closing edges. */
export const LOW_HEALTH = 30;
const MAX_PITCH = 1.54;

/** Live player data. Read it from anywhere; only this file and the movement lane write it. */
export const player = {
  /** Capsule centre at the last fixed step. */
  pos: new Vector3(),
  prev: new Vector3(),
  vel: new Vector3(),
  /** 0 = looking north (-z), positive turns left. */
  yaw: SPAWN_YAW,
  /** Positive looks up. */
  pitch: 0,
  grounded: false,
  sprinting: false,
  airJumps: 0,
  /** Climbing a ledge. */
  mantling: false,
  /** Flying or sliding from a blast, faster than they can run. */
  thrown: false,
  /** Camera position this frame (interpolated), and where it looks. */
  eye: new Vector3(),
  forward: new Vector3(0, 0, -1),
};

let body: RigidBody | null = null;
let collider: Collider | null = null;
let controller: KinematicCharacterController | null = null;

const UP = new Vector3(0, 1, 0);
const wish = new Vector3();
const flat = new Vector3();
const look = new Vector3();
const euler = new Euler(0, 0, 0, "YXZ");
const aim = new Quaternion();
const shaken = new Quaternion();
let lastGrounded = 0;
let jumpAsked = -1;
let stride = 0;
/** The camera eases over single steps instead of snapping. Follows the fixed step, like the position, and is drawn interpolated like it. */
let eyeLag = 0;
let prevLag = 0;
/** Height gained per step on the current slope. */
let slopeRise = 0;
/** Knees bending on landing: a critically damped spring, so it neither snaps nor bounces. */
let dip = 0;
let dipSpeed = 0;
const DIP_STIFF = 18;
let safeUntil = 0;
let beatAt = 0;

let mantle: { from: Vector3; to: Vector3; age: number; time: number } | null = null;
/** A scripted dash that ends at `to` after `left` seconds, looking at `look`. Started by the finisher. */
export interface Lunge {
  to: Vector3;
  look: Vector3;
  left: number;
}
let lunge: Lunge | null = null;
/** The caller may keep moving `to` and `look` while it lasts. The player holds still at the end until `endLunge`. */
export function startLunge(l: Lunge) {
  lunge = l;
  mantle = null;
  player.mantling = player.thrown = false;
}
export function endLunge() {
  if (!lunge) return;
  lunge = null;
  player.vel.set(0, 0, 0);
  player.airJumps = MOVE.airJumps;
}

/** No damage for this many seconds from now. */
export function protectPlayer(seconds: number) {
  safeUntil = Math.max(safeUntil, clock.time + seconds);
}

export function teleportPlayer(x: number, y: number, z: number, yaw = player.yaw) {
  player.pos.set(x, y, z);
  player.prev.copy(player.pos);
  player.vel.set(0, 0, 0);
  player.yaw = yaw;
  player.pitch = 0;
  eyeLag = prevLag = slopeRise = dip = dipSpeed = 0;
  stillView();
  mantle = lunge = null;
  player.mantling = player.thrown = false;
  body?.setTranslation(player.pos, true);
  body?.setNextKinematicTranslation(player.pos);
}

/** Which way something is, in rad from where the player looks: 0 ahead, positive to the right. Null right on top of them. */
export function bearing(to: Vector3 | null) {
  if (!to) return null;
  const dx = to.x - player.pos.x;
  const dz = to.z - player.pos.z;
  if (Math.hypot(dx, dz) < 0.05) return null;
  const a = player.yaw - Math.atan2(-dx, -dz);
  return Math.atan2(Math.sin(a), Math.cos(a));
}

/** Armor takes the damage first. `burn`: one tick of something that goes on hurting, not a blow. */
export function hurtPlayer(amount: number, from: Vector3 | null = null, burn = false) {
  const v = useView.getState();
  if (v.health <= 0 || clock.time < safeUntil) return;
  const absorbed = Math.min(v.armor, amount);
  const health = Math.max(0, v.health - (amount - absorbed));
  setView({ armor: v.armor - absorbed, health });
  emit("player:hurt", { amount, from, absorbed, burn });
  if (health > 0) return;
  emit("player:died", {});
  setPhase("dead");
}

/** The price of their own blast: never the killing blow, and nobody else's doing, so no `player:hurt`. Returns what it took. */
export function hurtSelf(amount: number, armorShare: number) {
  const v = useView.getState();
  if (clock.time < safeUntil) return 0;
  const absorbed = Math.min(v.armor, Math.round(amount * armorShare));
  const taken = Math.max(0, Math.min(v.health - 1, amount - absorbed));
  setView({ armor: v.armor - absorbed, health: v.health - taken });
  return absorbed + taken;
}

/** Adds to the speed they already have. False while climbing or finishing somebody: nothing moves them then. */
export function throwPlayer(push: Vector3) {
  if (mantle || lunge || useView.getState().health <= 0) return false;
  const { vel } = player;
  if (player.grounded) vel.y = Math.max(0, vel.y);
  vel.add(push);
  vel.y = Math.min(MOVE.throwUp, vel.y);
  const across = Math.hypot(vel.x, vel.z);
  if (across > MOVE.throwTop) {
    vel.x *= MOVE.throwTop / across;
    vel.z *= MOVE.throwTop / across;
  }
  player.thrown = true;
  if (vel.y > 0) {
    player.grounded = false;
    lastGrounded = -1;
  }
  return true;
}

on("player:hurt", ({ amount, from, absorbed, burn }) => {
  if (!burn) jolt(bearing(from), blow(amount) * (absorbed >= amount ? 0.8 : 1));
});
/** Shakes the view by how near it is: nothing at `reach` metres. */
const quake = (at: Vector3, strength: number, reach: number) => rumble(strength * Math.max(0, 1 - at.distanceTo(player.pos) / reach) ** 1.5);
on("explosion", ({ point, radius }) => quake(point, Math.min(1, 0.6 + radius * 0.06), 10 + radius * 2));
on("enemy:step", ({ pos, weight }) => quake(pos, weight, 28));

/** Returns what was actually added (0 when full). */
export function giveHealth(amount: number) {
  const v = useView.getState();
  const health = Math.min(v.maxHealth, v.health + amount);
  setView({ health });
  return health - v.health;
}
export function giveArmor(amount: number) {
  const v = useView.getState();
  const armor = Math.min(v.maxArmor, v.armor + amount);
  setView({ armor });
  return armor - v.armor;
}

/** Sets `wish` to the velocity the keys ask for; false when no direction is held. */
function readWish() {
  player.sprinting = input.sprint && input.moveZ < 0;
  wish.set(input.moveX, 0, input.moveZ);
  if (wish.lengthSq() === 0) return false;
  wish.normalize().applyAxisAngle(UP, player.yaw).multiplyScalar(player.sprinting ? MOVE.sprint : MOVE.run);
  return true;
}

/** Faster than running after a blast: the keys bend the flight instead of stopping it, and the ground wears it down. */
function coast(dt: number, moving: boolean) {
  const speed = Math.hypot(player.vel.x, player.vel.z);
  const top = player.sprinting ? MOVE.sprint : MOVE.run;
  if (speed <= top) {
    if (player.grounded) player.thrown = false;
    return false;
  }
  flat.set(player.vel.x, 0, player.vel.z);
  let drag = player.grounded ? MOVE.throwGrip : MOVE.throwDrag;
  if (moving) {
    const turn = Math.atan2(flat.z * wish.x - flat.x * wish.z, flat.dot(wish));
    if (Math.abs(turn) > 1.9) drag = Math.max(drag, MOVE.throwBrake);
    else flat.applyAxisAngle(UP, MathUtils.clamp(turn, -MOVE.throwTurn * dt, MOVE.throwTurn * dt));
  }
  flat.setLength(Math.max(top * 0.99, speed - drag * dt));
  player.vel.x = flat.x;
  player.vel.z = flat.z;
  return true;
}

function accelerate(dt: number) {
  const moving = readWish();
  if (player.thrown && coast(dt, moving)) return;
  const rate = player.grounded ? (moving ? MOVE.groundAccel : MOVE.groundStop) : moving ? MOVE.airAccel : MOVE.airStop;
  flat.set(player.vel.x, 0, player.vel.z);
  const gap = wish.sub(flat);
  const dist = gap.length();
  flat.addScaledVector(gap, dist > 0 ? Math.min(1, (rate * dt) / dist) : 0);
  player.vel.x = flat.x;
  player.vel.z = flat.z;
}

function jump() {
  if (consume("jump")) jumpAsked = clock.time;
  if (jumpAsked < 0 || clock.time - jumpAsked > MOVE.jumpBuffer) return;
  const fromGround = clock.time - lastGrounded <= MOVE.coyote && player.vel.y <= 0.01;
  if (!fromGround && player.airJumps <= 0) return;
  // Already rising faster than it would give them: kept for later.
  if (!fromGround && player.vel.y > MOVE.airJump) return;
  if (!fromGround) player.airJumps--;
  jumpAsked = -1;
  lastGrounded = -1;
  player.grounded = false;
  player.vel.y = fromGround ? MOVE.jump : MOVE.airJump;
  // The air jump turns on the spot toward the keys.
  if (!fromGround && readWish()) {
    const speed = Math.hypot(player.vel.x, player.vel.z);
    if (player.thrown && speed > wish.length() && wish.x * player.vel.x + wish.z * player.vel.z > 0) wish.setLength(speed);
    player.vel.x = wish.x;
    player.vel.z = wish.z;
  }
  emit("player:jump", { double: !fromGround });
}

/** In the air and pushing into a wall with a reachable top: climb it. */
function tryMantle() {
  if (player.grounded || clock.time - lastGrounded < 0.05 || !readWish()) return;
  const to = findLedge(player.pos, wish.normalize());
  if (!to) return;
  const height = to.y - player.pos.y;
  // Still rising fast enough to clear it: leave the jump alone.
  if (player.vel.y > 0 && player.vel.y ** 2 / (2 * MOVE.gravity) > height + 0.1) return;
  mantle = { from: player.pos.clone(), to, age: 0, time: MOVE.mantleTime + MOVE.mantleTimePerMetre * height };
  player.mantling = true;
  player.thrown = false;
  player.vel.set(0, 0, 0);
  emit("player:mantle", {});
}

/** Up first, then over the edge. */
function climb(dt: number) {
  if (!mantle || !body) return;
  if (consume("jump")) jumpAsked = clock.time;
  mantle.age += dt;
  const k = Math.min(1, mantle.age / mantle.time);
  const up = 1 - (1 - Math.min(1, k / 0.7)) ** 2;
  player.prev.copy(player.pos);
  player.pos.lerpVectors(mantle.from, mantle.to, MathUtils.smoothstep(k, 0.35, 1));
  player.pos.y = MathUtils.lerp(mantle.from.y, mantle.to.y, up);
  body.setNextKinematicTranslation(player.pos);
  if (k < 1) return;
  // Come out running, free to jump again.
  mantle = null;
  player.mantling = false;
  if (readWish()) player.vel.copy(wish);
  player.grounded = true;
  player.airJumps = MOVE.airJumps;
  lastGrounded = clock.time;
  if (jumpAsked >= 0) jumpAsked = clock.time;
}

function dash(dt: number) {
  if (!lunge) return;
  player.vel.copy(lunge.to).sub(player.pos);
  player.vel.divideScalar(Math.max(dt, lunge.left));
  lunge.left -= dt;
  slide(dt, false);
}

const move = new Vector3();
function slide(dt: number, snap = player.vel.y <= 0) {
  if (!controller || !collider || !body) return;
  const wasGrounded = player.grounded;
  const fall = -player.vel.y;
  move.copy(player.vel).multiplyScalar(dt);
  if (snap) controller.enableSnapToGround(0.5);
  else controller.disableSnapToGround();
  controller.computeColliderMovement(collider, move, phys.rapier.QueryFilterFlags.EXCLUDE_SENSORS, MOVE_FILTER);
  const done = controller.computedMovement();
  player.grounded = controller.computedGrounded() && player.vel.y <= 0;
  for (let i = 0; i < controller.numComputedCollisions(); i++) {
    const n = controller.computedCollision(i)?.normal1;
    if (!n) continue;
    // Walls take the speed that runs into them; ceilings stop a jump.
    const into = player.vel.x * n.x + player.vel.z * n.z;
    if (Math.abs(n.y) < 0.3 && into < 0) {
      player.vel.x -= n.x * into;
      player.vel.z -= n.z * into;
    }
    if (n.y < -0.5 && player.vel.y > 0) player.vel.y = 0;
  }
  player.prev.copy(player.pos);
  player.pos.add(done as Vector3);
  body.setNextKinematicTranslation(player.pos);

  if (player.grounded) {
    lastGrounded = clock.time;
    player.airJumps = MOVE.airJumps;
    // Steps up to the auto-step height move the capsule at once; the eye catches up.
    // Only what differs from the slope being walked counts, so a long stair doesn't drag the view down.
    const bump = done.y - slopeRise;
    if (wasGrounded && Math.abs(bump) > 0.06) eyeLag = MathUtils.clamp(eyeLag - bump, -0.6, 0.6);
    slopeRise += MathUtils.clamp(bump, -0.04, 0.04);
    if (!wasGrounded && fall > 4) {
      dipSpeed += Math.min(player.thrown ? 6 : 4, fall * 0.25);
      if (player.thrown && fall > 12) rumble(0.35);
      emit("player:land", { speed: fall });
    }
    player.vel.y = -2;
    stride += Math.hypot(done.x, done.z);
    if (stride > 2.9) {
      stride = 0;
      emit("player:step", { sprinting: player.sprinting });
    }
  } else slopeRise = 0;
}

export const playerSystem: System = {
  attach() {
    const { world, rapier } = phys;
    body = world.createRigidBody(rapier.RigidBodyDesc.kinematicPositionBased());
    collider = world.createCollider(rapier.ColliderDesc.capsule(PLAYER_HALF, PLAYER_RADIUS).setCollisionGroups(PLAYER_GROUPS), body);
    controller = world.createCharacterController(0.03);
    controller.setMaxSlopeClimbAngle(MOVE.maxSlope);
    controller.setMinSlopeSlideAngle(MOVE.maxSlope);
    controller.enableAutostep(0.6, 0.15, false);
    controller.enableSnapToGround(0.5);
  },
  detach() {
    if (controller) phys.world.removeCharacterController(controller);
    if (body) phys.world.removeRigidBody(body);
    body = collider = controller = null;
  },
  reset() {
    teleportPlayer(...PLAYER_SPAWN, SPAWN_YAW);
    lastGrounded = jumpAsked = -1;
    safeUntil = beatAt = 0;
    setView({ health: 100, armor: 0 });
  },
  step(dt) {
    const { health } = useView.getState();
    if (health <= LOW_HEALTH && clock.time >= beatAt) {
      beatAt = clock.time + 0.75 + (health / LOW_HEALTH) * 0.4;
      emit("player:heartbeat", {});
    }
    prevLag = eyeLag;
    eyeLag = MathUtils.damp(eyeLag, 0, 14, dt);
    if (lunge) return dash(dt);
    if (mantle) return climb(dt);
    accelerate(dt);
    player.vel.y = Math.max(-MOVE.maxFall, player.vel.y - MOVE.gravity * dt);
    jump();
    slide(dt);
    tryMantle();
    if (player.pos.y < -30) teleportPlayer(...PLAYER_SPAWN, SPAWN_YAW);
  },
  frame(dt, alpha, camera) {
    updateLook(dt);
    player.yaw -= input.lookX;
    player.pitch = MathUtils.clamp(player.pitch - input.lookY, -MAX_PITCH, MAX_PITCH);
    input.lookX = input.lookY = 0;
    if (lunge) {
      const to = look.copy(lunge.look).sub(player.eye);
      const turn = Math.atan2(-to.x, -to.z) - player.yaw;
      const ease = 1 - Math.exp(-dt * 18);
      player.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * ease;
      player.pitch += (Math.atan2(to.y, Math.hypot(to.x, to.z)) - player.pitch) * ease;
    }

    const spring = dipSpeed + DIP_STIFF * dip;
    const decay = Math.exp(-DIP_STIFF * dt);
    dip = (dip + spring * dt) * decay;
    dipSpeed = spring * decay - DIP_STIFF * dip;
    player.eye.lerpVectors(player.prev, player.pos, alpha);
    player.eye.y += EYE + MathUtils.lerp(prevLag, eyeLag, alpha) - dip;
    aim.setFromEuler(euler.set(player.pitch, player.yaw, 0));
    player.forward.set(0, 0, -1).applyQuaternion(aim);
    // Only the picture shakes. Moving along the aim keeps what is under the crosshair under it at any distance.
    stepShake(dt);
    camera.quaternion.copy(aim).multiply(shaken.setFromEuler(euler.set(viewShake.pitch, viewShake.yaw, viewShake.roll)));
    camera.position.copy(player.eye).addScaledVector(player.forward, -viewShake.back);

    const { fov: normal, reducedMotion } = useSettings.getState();
    // Thrown, the view opens with the speed and closes as it is lost.
    const rush = player.thrown && !reducedMotion ? MathUtils.clamp((player.vel.length() - MOVE.run) / 12, 0, 1) * 13 : 0;
    const fov = normal + Math.max(player.sprinting ? 5 : 0, rush);
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = MathUtils.damp(camera.fov, fov, 10, dt);
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();

    // The CopánQuest world code (shadows, pollen) follows this object.
    playerState.position.copy(player.eye);
    playerState.viewYaw = player.yaw;
    playerState.grounded = player.grounded;
  },
};
