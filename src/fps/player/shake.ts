// The one place that shakes the view. It gives offsets on top of where the player aims: the aim itself (player.yaw,
// player.pitch, player.forward) never changes. The crosshair is drawn where the aim lands on the shaken picture (`aimAt`).
import { Euler, MathUtils, Quaternion, Vector3 } from "three";
import { useSettings } from "../core/settings";

const DEG = Math.PI / 180;
/** Nothing, however much piles up, turns the view further than this (rad). */
export const VIEW_CAP = { pitch: 3.2 * DEG, yaw: 0.9 * DEG, roll: 4.5 * DEG };
/** How far a full blow throws the head, and how wide the tremble after it is. */
const THROW = { pitch: 2.9 * DEG, roll: 4.4 * DEG };
const TREMBLE = { pitch: 0.95 * DEG, yaw: 0.8 * DEG, roll: 1.5 * DEG };
/** The head is there in 1 / HEAD seconds; the gun lags behind it. */
const HEAD = 24;
const GUN = 15;
/** Seconds a full tremble takes to die out. */
const DIES = 0.36;

/** What the camera adds this frame: angles in rad, `back` in metres along the aim. */
export const viewShake = { pitch: 0, yaw: 0, roll: 0, back: 0 };
/** Where the aim lands on the shaken picture, from its middle, as tangents (multiply by half the height / tan(fov / 2)). */
export const aimAt = { x: 0, y: 0 };
/** The gun thrown by a blow, in camera space: metres and rad. */
export const gunJolt = { x: 0, y: 0, z: 0, pitch: 0, roll: 0 };

/** A critically damped spring: pushed, it goes out once and comes back without swinging. Exact at any frame rate. */
class Spring {
  at = 0;
  speed = 0;
  constructor(private stiff: number) {}
  /** Push it so that from rest it reaches `peak`. */
  push(peak: number) {
    this.speed += peak * this.stiff * Math.E;
  }
  step(dt: number) {
    const pull = this.speed + this.stiff * this.at;
    const decay = Math.exp(-this.stiff * dt);
    this.at = (this.at + pull * dt) * decay;
    this.speed = pull * decay - this.stiff * this.at;
    return this.at;
  }
  clear() {
    this.at = this.speed = 0;
  }
}
const nod = new Spring(HEAD);
const lean = new Spring(HEAD);
const gunSide = new Spring(GUN);
const gunBack = new Spring(GUN);
const gunDrop = new Spring(GUN);
const springs = [nod, lean, gunSide, gunBack, gunDrop];

const recoil = { back: 0, roll: 0 };
let trauma = 0;
/** Blows taken lately: the next light one moves the head less, so a swarm doesn't churn the stomach. */
let tired = 0;
let time = 0;

/** A weapon's own kick: backwards along the aim and a tilt around the crosshair. */
export function shakeView(back: number, roll: number) {
  recoil.back = Math.min(0.14, recoil.back + back);
  recoil.roll = MathUtils.clamp(recoil.roll + roll * (Math.random() < 0.5 ? -1 : 1), -0.035, 0.035);
}

/** How bad a hit is, 0..1: 3 is a scratch, 10 a flinch, 30 and more the worst there is. */
export const blow = (amount: number) => Math.min(1, amount / 30) ** 0.8;

/** A hit throws the head away from it. `angle`: 0 from the front, positive from the right; null if from nowhere. */
export function jolt(angle: number | null, power: number) {
  const felt = power / (1 + 1.2 * tired * (1 - power));
  tired += power;
  const side = angle === null ? 0 : Math.sin(angle);
  const front = angle === null ? -0.5 : Math.cos(angle);
  nod.push(front * felt * THROW.pitch);
  lean.push(side * felt * THROW.roll);
  gunSide.push(-side * felt);
  gunBack.push(front * felt);
  gunDrop.push(felt);
  trauma = Math.min(1, Math.max(trauma, felt) + 0.2 * Math.min(trauma, felt));
}

/** The ground or the air shakes, from no side in particular: 0..1. They don't add up. */
export function rumble(strength: number) {
  trauma = Math.max(trauma, Math.min(1, strength));
}

export function stillView() {
  recoil.back = recoil.roll = trauma = tired = 0;
  for (const s of springs) s.clear();
}

/** Close to straight while small, and never past the cap. */
const held = (v: number, cap: number) => cap * Math.tanh(v / cap);
const wave = (hz: number, phase: number) => Math.sin((time * hz + phase) * 2 * Math.PI);
const euler = new Euler(0, 0, 0, "YXZ");
const turn = new Quaternion();
const aim = new Vector3();

export function stepShake(dt: number) {
  const scale = useSettings.getState().cameraShake;
  time += dt;
  tired *= Math.exp(-0.9 * dt);
  trauma = Math.max(0, trauma - dt / DIES);
  recoil.back = MathUtils.damp(recoil.back, 0, 14, dt);
  recoil.roll = MathUtils.damp(recoil.roll, 0, 12, dt);
  for (const s of springs) s.step(dt);

  const t = trauma ** 1.5;
  viewShake.pitch = scale * held(nod.at + t * TREMBLE.pitch * (0.62 * wave(9.1, 0) + 0.38 * wave(15.7, 0.3)), VIEW_CAP.pitch);
  viewShake.yaw = scale * held(t * TREMBLE.yaw * (0.62 * wave(8.3, 0.41) + 0.38 * wave(14.3, 0.77)), VIEW_CAP.yaw);
  viewShake.roll = scale * held(lean.at + recoil.roll + t * TREMBLE.roll * (0.62 * wave(7.7, 0.18) + 0.38 * wave(13.1, 0.6)), VIEW_CAP.roll);
  viewShake.back = scale * recoil.back;

  aim.set(0, 0, -1).applyQuaternion(turn.setFromEuler(euler.set(viewShake.pitch, viewShake.yaw, viewShake.roll)).invert());
  aimAt.x = aim.x / -aim.z;
  aimAt.y = aim.y / -aim.z;

  const side = scale * held(gunSide.at, 1);
  const back = scale * held(gunBack.at, 1);
  gunJolt.x = side * 0.055;
  gunJolt.y = -scale * held(gunDrop.at, 1) * 0.022;
  gunJolt.z = back * 0.05;
  gunJolt.pitch = back * 0.13;
  gunJolt.roll = -side * 0.2;
}
