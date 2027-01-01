import type { Vector3 } from "three";
import type { L10n } from "../../i18n";

/** Given to a weapon when it fires. */
export interface Shot {
  /** The eye: aim from here so shots land on the crosshair. */
  origin: Vector3;
  dir: Vector3;
  /** Where tracers and projectiles should appear to leave from. */
  muzzle: Vector3;
}

/** Numbers and behaviour of a weapon. Its look is a ViewmodelDef with the same id. */
export interface WeaponDef {
  id: string;
  name: L10n;
  /** Number key. */
  slot: number;
  /** false = one shot per click. */
  automatic: boolean;
  /** Seconds between shots (the fastest, if it changes). */
  interval: number;
  /** A click this long before the weapon is ready still fires (s). Long for a slow gun, so no pull is lost. */
  clickBuffer?: number;
  /** Pulling the trigger with nothing left changes to the next gun that has ammo. */
  swapWhenEmpty?: boolean;
  /** One pool per weapon, no reloading. */
  ammo: { start: number; max: number; perShot: number };
  fire(shot: Shot): void;
  /** View shake per shot: backwards (m) and tilt (rad). Neither moves the crosshair off the target. */
  kick: { back: number; roll: number };
  /** Every step, in hand or not. `trigger` = it is being fired and has ammo. Spin and heat live here. */
  step?(s: { trigger: boolean; dt: number }): void;
  /** For a changing rate of fire: seconds between shots right now, Infinity = not ready to shoot. Replaces `interval`. */
  currentInterval?(): number;
  /** Right mouse button. Called every step while held. */
  altFire?(shot: Shot, dt: number): void;
}
