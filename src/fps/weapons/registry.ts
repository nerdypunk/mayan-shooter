// Every weapon in the game. Add one here and a viewmodel with the same id in viewmodels/registry.ts.
import { carbine } from "./carbine";
import type { WeaponDef } from "./types";

export const WEAPONS: WeaponDef[] = [carbine];
export const weaponById = (id: string) => WEAPONS.find((w) => w.id === id);
/** Owned at the start of a run; the first is in hand. */
export const STARTING_WEAPONS = ["carbine"];
