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
  /** Seconds between shots. */
  interval: number;
  /** One pool per weapon, no reloading. */
  ammo: { start: number; max: number; perShot: number };
  fire(shot: Shot): void;
  /** Right mouse button. Called every step while held. */
  altFire?(shot: Shot, dt: number): void;
}
