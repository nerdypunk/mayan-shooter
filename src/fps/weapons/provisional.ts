// Stand-in numbers so the three weapons can be played before the movement and weapons lane writes the real ones.
import { explode, hitscan, spread } from "../core/combat";
import type { WeaponDef } from "./types";

const gun = (id: string, name: string, slot: number, automatic: boolean, interval: number, ammo: WeaponDef["ammo"], pellets: number, cone: number, damage: number, knockback: number, blast = 0): WeaponDef => ({
  id,
  name: { es: name, en: name },
  slot,
  automatic,
  interval,
  ammo,
  fire({ origin, dir, muzzle }) {
    for (let i = 0; i < pellets; i++) {
      const hit = hitscan({ origin, dir: spread(dir, cone), range: 200, damage, cause: id, knockback, traceFrom: muzzle });
      if (blast && hit) explode(hit.point.clone().addScaledVector(hit.normal, 0.2), blast, damage, id, knockback);
    }
  },
});

export const PROVISIONAL: WeaponDef[] = [
  gun("jaguar", "Jaguar", 1, false, 0.75, { start: 40, max: 60, perShot: 1 }, 10, 0.055, 16, 2),
  gun("serpiente", "Serpiente", 2, true, 0.08, { start: 220, max: 320, perShot: 1 }, 1, 0.014, 18, 1),
  gun("eclipse", "Eclipse", 3, false, 1.1, { start: 14, max: 24, perShot: 1 }, 1, 0, 150, 9, 5),
];
