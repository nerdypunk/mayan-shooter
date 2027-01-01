// The player: a kinematic capsule moved by Rapier's character controller, and the camera in its head.
import { Euler, MathUtils, Vector3 } from "three";
import type { Collider, KinematicCharacterController, RigidBody } from "@dimforge/rapier3d-compat";
import { PLAYER_SPAWN, SPAWN_YAW } from "../../world/siteData";
import { playerState } from "../../player/playerState";
import { emit } from "../core/events";
import { MOVE_FILTER, PLAYER_GROUPS } from "../core/physics";
import { setPhase, setView, useView } from "../core/session";
import { useSettings } from "../core/settings";
import { clock, phys, type System } from "../core/system";
import { consume, input } from "./input";
import { MOVE } from "./tuning";

export const PLAYER_RADIUS = 0.35;
/** Half the length of the capsule's straight part. */
export const PLAYER_HALF = 0.55;
/** Capsule centre to the soles. */
export const PLAYER_FEET = PLAYER_RADIUS + PLAYER_HALF;
const EYE = 0.72;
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
const euler = new Euler(0, 0, 0, "YXZ");
let lastGrounded = 0;
let jumpAsked = -1;
let stride = 0;
/** The camera eases over steps and stair edges instead of snapping. */
let eyeLag = 0;
let landDip = 0;

export function teleportPlayer(x: number, y: number, z: number, yaw = player.yaw) {
  player.pos.set(x, y, z);
  player.prev.copy(player.pos);
  player.vel.set(0, 0, 0);
  player.yaw = yaw;
  player.pitch = 0;
  eyeLag = 0;
  body?.setTranslation(player.pos, true);
  body?.setNextKinematicTranslation(player.pos);
}

/** Armor takes the damage first. */
export function hurtPlayer(amount: number, from: Vector3 | null = null) {
  const v = useView.getState();
  if (v.health <= 0) return;
  const absorbed = Math.min(v.armor, amount);
  const health = Math.max(0, v.health - (amount - absorbed));
  setView({ armor: v.armor - absorbed, health });
  emit("player:hurt", { amount, from });
  if (health > 0) return;
  emit("player:died", {});
  setPhase("dead");
}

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

function accelerate(dt: number) {
  player.sprinting = input.sprint && input.moveZ < 0;
  wish.set(input.moveX, 0, input.moveZ);
  const moving = wish.lengthSq() > 0;
  const speed = player.sprinting ? MOVE.sprint : MOVE.run;
  if (moving) wish.normalize().applyAxisAngle(UP, player.yaw).multiplyScalar(speed);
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
  if (!fromGround) player.airJumps--;
  jumpAsked = -1;
  lastGrounded = -1;
  player.grounded = false;
  player.vel.y = fromGround ? MOVE.jump : MOVE.airJump;
  emit("player:jump", { double: !fromGround });
}

const move = new Vector3();
function slide(dt: number) {
  if (!controller || !collider || !body) return;
  const wasGrounded = player.grounded;
  const fall = -player.vel.y;
  move.copy(player.vel).multiplyScalar(dt);
  if (player.vel.y > 0) controller.disableSnapToGround();
  else controller.enableSnapToGround(0.5);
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
    const climb = done.y;
    if (wasGrounded && Math.abs(climb) > 0.12) eyeLag = MathUtils.clamp(eyeLag - climb, -0.6, 0.6);
    if (!wasGrounded && fall > 4) {
      landDip = Math.min(0.25, fall * 0.014);
      emit("player:land", { speed: fall });
    }
    player.vel.y = -2;
    stride += Math.hypot(done.x, done.z);
    if (stride > 2.9) {
      stride = 0;
      emit("player:step", { sprinting: player.sprinting });
    }
  }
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
    setView({ health: 100, armor: 0 });
  },
  step(dt) {
    accelerate(dt);
    player.vel.y = Math.max(-MOVE.maxFall, player.vel.y - MOVE.gravity * dt);
    jump();
    slide(dt);
    if (player.pos.y < -30) teleportPlayer(...PLAYER_SPAWN, SPAWN_YAW);
  },
  frame(dt, alpha, camera) {
    player.yaw -= input.lookX;
    player.pitch = MathUtils.clamp(player.pitch - input.lookY, -MAX_PITCH, MAX_PITCH);
    input.lookX = input.lookY = 0;

    eyeLag = MathUtils.damp(eyeLag, 0, 14, dt);
    landDip = MathUtils.damp(landDip, 0, 9, dt);
    player.eye.lerpVectors(player.prev, player.pos, alpha);
    player.eye.y += EYE + eyeLag - landDip;
    camera.position.copy(player.eye);
    camera.quaternion.setFromEuler(euler.set(player.pitch, player.yaw, 0));
    player.forward.set(0, 0, -1).applyQuaternion(camera.quaternion);

    const fov = useSettings.getState().fov + (player.sprinting && player.grounded ? 5 : 0);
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
