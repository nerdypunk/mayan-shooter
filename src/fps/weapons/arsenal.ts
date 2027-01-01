// What the player carries: owned weapons, ammo pools, switching and firing.
import { Vector3 } from "three";
import { emit } from "../core/events";
import { setView, useView } from "../core/session";
import { clock, type System } from "../core/system";
import { consume, input } from "../player/input";
import { player } from "../player/player";
import { STARTING_WEAPONS, weaponById } from "./registry";

/** World position of the barrel's end, written every frame by viewmodels/ViewmodelRig.tsx. */
export const muzzle = new Vector3();

let readyAt = 0;
let dryAt = -1;
const shot = { origin: new Vector3(), dir: new Vector3(), muzzle };

export function giveWeapon(id: string) {
  const def = weaponById(id);
  const v = useView.getState();
  if (!def || v.weapons.includes(id)) return;
  const weapons = [...v.weapons, id].sort((a, b) => weaponById(a)!.slot - weaponById(b)!.slot);
  setView({ weapons, ammo: { ...v.ammo, [id]: def.ammo.start } });
}

/** Instant: the new weapon can fire on the next step. */
export function switchWeapon(id: string) {
  const v = useView.getState();
  if (v.weapon === id || !v.weapons.includes(id)) return;
  setView({ weapon: id });
  readyAt = clock.time;
  emit("weapon:switched", { weapon: id });
}

/** Adds to one weapon's pool, or to every owned weapon as a fraction of its maximum. Returns what was added. */
export function giveAmmo(amount: number, id?: string) {
  const v = useView.getState();
  const ammo = { ...v.ammo };
  let added = 0;
  for (const w of id ? [id] : v.weapons) {
    const max = weaponById(w)!.ammo.max;
    const next = Math.min(max, (ammo[w] ?? 0) + Math.ceil(id ? amount : amount * max));
    added += next - (ammo[w] ?? 0);
    ammo[w] = next;
  }
  if (added) setView({ ammo });
  return added;
}

function pickWeapon() {
  const v = useView.getState();
  if (input.slot) {
    const id = v.weapons.find((w) => weaponById(w)!.slot === input.slot);
    if (id) switchWeapon(id);
  } else if (input.cycle) {
    const i = v.weapons.indexOf(v.weapon);
    switchWeapon(v.weapons[(i + input.cycle + v.weapons.length) % v.weapons.length]);
  }
  input.slot = input.cycle = 0;
}

export const weaponSystem: System = {
  reset() {
    setView({ weapon: "", weapons: [], ammo: {} });
    STARTING_WEAPONS.forEach(giveWeapon);
    readyAt = 0;
    dryAt = -1;
    switchWeapon(STARTING_WEAPONS[0]);
  },
  step(dt) {
    pickWeapon();
    const v = useView.getState();
    const def = weaponById(v.weapon);
    const clicked = consume("fire");
    if (!def) return;
    shot.origin.copy(player.eye);
    shot.dir.copy(player.forward);
    if (input.altFire) def.altFire?.(shot, dt);
    if (clock.time < readyAt || !(clicked || (def.automatic && input.fire))) return;
    const left = v.ammo[def.id];
    if (left < def.ammo.perShot) {
      if (clicked || clock.time - dryAt > 0.4) {
        dryAt = clock.time;
        emit("weapon:dry", { weapon: def.id });
      }
      return;
    }
    readyAt = clock.time + def.interval;
    setView({ ammo: { ...v.ammo, [def.id]: left - def.ammo.perShot } });
    emit("weapon:fired", { weapon: def.id, origin: muzzle, dir: shot.dir });
    def.fire(shot);
  },
};
