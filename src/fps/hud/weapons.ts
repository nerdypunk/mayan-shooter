// How each weapon shows in the HUD. Numbers come from the weapon registry; this only adds what the registry
// doesn't carry, and stands in for weapons that aren't registered yet so the HUD lab can show all three.
import type { L10n } from "../../i18n";
import { weaponById } from "../weapons/registry";

export type Sight = "jaguar" | "serpiente" | "eclipse" | "plain";

interface Look {
  sight: Sight;
  /** How far one shot throws the crosshair open, and how fast it closes again (per second). */
  kick: number;
  settle: number;
}
const LOOKS: Record<string, Look> = {
  jaguar: { sight: "jaguar", kick: 1, settle: 5 },
  serpiente: { sight: "serpiente", kick: 0.16, settle: 3.2 },
  eclipse: { sight: "eclipse", kick: 1, settle: 2.2 },
};
const PLAIN: Look = { sight: "plain", kick: 0.35, settle: 7 };

const STAND_INS: Record<string, { name: L10n; slot: number; max: number; perShot: number; interval: number }> = {
  jaguar: { name: { es: "Jaguar", en: "Jaguar" }, slot: 1, max: 40, perShot: 1, interval: 0.7 },
  serpiente: { name: { es: "Serpiente", en: "Serpiente" }, slot: 2, max: 300, perShot: 1, interval: 0.07 },
  eclipse: { name: { es: "Eclipse", en: "Eclipse" }, slot: 3, max: 12, perShot: 1, interval: 1.1 },
};

export interface HudWeapon extends Look {
  id: string;
  name: L10n;
  slot: number;
  max: number;
  perShot: number;
  interval: number;
}

export function hudWeapon(id: string): HudWeapon | null {
  const def = weaponById(id);
  const look = LOOKS[id] ?? PLAIN;
  if (def) return { id, name: def.name, slot: def.slot, max: def.ammo.max, perShot: def.ammo.perShot, interval: def.interval, ...look };
  const s = STAND_INS[id];
  return s ? { id, ...s, ...look } : null;
}
