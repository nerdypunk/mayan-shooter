// Shotgun. In someone's face it kills or throws them across the plaza; past a few metres most pellets miss.
import { hitscan, spread } from "../core/combat";
import type { WeaponDef } from "./types";

const PELLETS = 14;

export const jaguar: WeaponDef = {
  id: "jaguar",
  name: { es: "Jaguar", en: "Jaguar" },
  slot: 1,
  automatic: true,
  interval: 0.85,
  ammo: { start: 24, max: 40, perShot: 1 },
  kick: { back: 0.12, roll: 0.028 },
  fire({ origin, dir, muzzle }) {
    for (let i = 0; i < PELLETS; i++)
      hitscan({ origin, dir: spread(dir, 0.13), range: 60, damage: 16, cause: "jaguar", knockback: 3.8, traceFrom: muzzle });
  },
};
