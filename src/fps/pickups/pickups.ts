// Things on the ground the player walks over: placed by arenas, dropped by enemies.
import { Vector3 } from "three";
import { emit } from "../core/events";
import { useView } from "../core/session";
import { clock, type System } from "../core/system";
import { giveArmor, giveHealth, player, PLAYER_FEET } from "../player/player";
import { isPower, startPower, type PowerKind } from "./powers";
import { giveAmmo } from "../weapons/arsenal";
import { weaponById } from "../weapons/registry";

/** What it does when touched; returns what was used (0 = leave it there). */
const power = (kind: PowerKind) => () => {
  startPower(kind);
  return 1;
};
export const PICKUP_EFFECTS = {
  health: (amount: number) => giveHealth(amount),
  armor: (amount: number) => giveArmor(amount),
  /** Fraction of the maximum (0..1), for every owned weapon. */
  ammo: (amount: number) => giveAmmo(amount),
  jaguar: power("jaguar"),
  jade: power("jade"),
  eclipse: power("eclipse"),
  blacksun: power("blacksun"),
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
/** Drops fly to a player who can use them; placed ones wait to be fetched. */
const PULL_RADIUS = 5;
const PULL_SPEED = 16;
/** They show themselves for a moment first. */
const PULL_DELAY = 0.35;

function useful(kind: PickupKind) {
  // Powers are never pulled in: taking one is a decision.
  if (isPower(kind)) return false;
  const v = useView.getState();
  if (kind === "health") return v.health < v.maxHealth;
  if (kind === "armor") return v.armor < v.maxArmor;
  return v.weapons.some((w) => (v.ammo[w] ?? 0) < (weaponById(w)?.ammo.max ?? 0));
}
const way = new Vector3();

export function dropPickup(kind: PickupKind, amount: number, pos: Vector3, life?: number) {
  pickups.push({ id: nextId++, kind, amount, pos: pos.clone(), bornAt: clock.time, life });
}

export const pickupSystem: System = {
  reset() {
    pickups.length = 0;
  },
  step(dt) {
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      if (p.life !== undefined && clock.time - p.bornAt > p.life) {
        pickups.splice(i, 1);
        continue;
      }
      if (p.life !== undefined && clock.time - p.bornAt > PULL_DELAY && useful(p.kind)) {
        way.copy(player.pos).sub(p.pos);
        way.y -= PLAYER_FEET;
        const d = way.length();
        if (d < PULL_RADIUS && d > 0.1) p.pos.addScaledVector(way, Math.min(1, (PULL_SPEED * (1.2 - d / PULL_RADIUS) * dt) / d));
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
