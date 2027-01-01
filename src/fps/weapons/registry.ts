// Every weapon in the game. Add one here and a viewmodel with the same id in viewmodels/registry.ts.
import { eclipse } from "./eclipse";
import { jaguar } from "./jaguar";
import { serpiente } from "./serpiente";
import type { WeaponDef } from "./types";

export const WEAPONS: WeaponDef[] = [jaguar, serpiente, eclipse];
export const weaponById = (id: string) => WEAPONS.find((w) => w.id === id);
/** Owned at the start of a run; the first is in hand. */
export const STARTING_WEAPONS = ["jaguar", "serpiente", "eclipse"];
