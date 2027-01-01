// Placeholder rapid-fire weapon.
import { hitscan, spread } from "../core/combat";
import type { WeaponDef } from "./types";

export const carbine: WeaponDef = {
  id: "carbine",
  name: { es: "Carabina", en: "Carbine" },
  slot: 2,
  automatic: true,
  interval: 0.1,
  ammo: { start: 120, max: 240, perShot: 1 },
  fire({ origin, dir, muzzle }) {
    hitscan({ origin, dir: spread(dir, 0.012), range: 200, damage: 20, cause: "carbine", knockback: 1.5, traceFrom: muzzle });
  },
};
