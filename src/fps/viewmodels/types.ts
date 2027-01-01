import type { ComponentType } from "react";

/**
 * Live state for a viewmodel's animation. Read it in useFrame; never put it in React state.
 * The rig supplies movement and transition timing; models animate the weapon and hands.
 */
export interface ViewmodelState {
  weapon: string;
  lowered: number;
  finisher: number;
  spin?: number;
  heat?: number;
  /** Seconds since the last shot (large when it hasn't fired). */
  sinceFired: number;
  /** Shots fired since drawn: changes on every shot, for alternating or spinning parts. */
  shots: number;
  sinceDrawn: number;
  ammo: number;
  /** 0 standing … 1 full run. */
  run: number;
  grounded: boolean;
}

/**
 * The look of a weapon in the player's hands. Camera space, in metres: +x right, +y up, and the
 * barrel points to -z. Drawn in its own scene over the world, so it never clips into walls.
 * Any three.js material works; the rig lights the scene to match the world.
 */
export interface ViewmodelDef {
  /** Same id as the WeaponDef. */
  weapon: string;
  Component: ComponentType<{ state: ViewmodelState }>;
  /** Barrel's end at rest. Name a moving anchor "muzzle" for animated alignment. */
  muzzle: [number, number, number];
  /** Recoil per shot: back (m) and up (rad). */
  recoil: { back: number; up: number };
}
