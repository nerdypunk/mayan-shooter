// Things on the ground the player walks over: placed by arenas, dropped by enemies.
import { Vector3 } from "three";
import { emit } from "../core/events";
import { clock, type System } from "../core/system";
import { giveArmor, giveHealth, player, PLAYER_FEET } from "../player/player";
import { giveAmmo } from "../weapons/arsenal";

/** What it does when touched; returns what was used (0 = leave it there). */
export const PICKUP_EFFECTS = {
  health: (amount: number) => giveHealth(amount),
  armor: (amount: number) => giveArmor(amount),
  /** Fraction of the maximum (0..1), for every owned weapon. */
  ammo: (amount: number) => giveAmmo(amount),
};
export type PickupKind = keyof typeof PICKUP_EFFECTS;

export interface Pickup {
  id: number;
  kind: PickupKind;
  amount: number;
  /** On the ground. */
  pos: Vector3;
  bornAt: number;
  /** Seconds until it disappears (dropped), or undefined (placed). */
  life?: number;
}
export const pickups: Pickup[] = [];
let nextId = 1;
const REACH = 1.3;

export function dropPickup(kind: PickupKind, amount: number, pos: Vector3, life?: number) {
  pickups.push({ id: nextId++, kind, amount, pos: pos.clone(), bornAt: clock.time, life });
}

export const pickupSystem: System = {
  reset() {
    pickups.length = 0;
  },
  step() {
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      if (p.life !== undefined && clock.time - p.bornAt > p.life) {
        pickups.splice(i, 1);
        continue;
      }
      const near = Math.hypot(p.pos.x - player.pos.x, p.pos.z - player.pos.z) < REACH;
      if (!near || Math.abs(p.pos.y + PLAYER_FEET - player.pos.y) > 1.8) continue;
      const used = PICKUP_EFFECTS[p.kind](p.amount);
      if (!used) continue;
      pickups.splice(i, 1);
      emit("pickup:taken", { kind: p.kind, amount: used, pos: p.pos });
    }
  },
};
