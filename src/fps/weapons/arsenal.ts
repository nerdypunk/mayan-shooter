// What the player carries: owned weapons, ammo pools, switching and firing.
import { Vector3 } from "three";
import { emit } from "../core/events";
import { setView, useView } from "../core/session";
import { clock, STEP, type System } from "../core/system";
import { consume, input } from "../player/input";
import { player } from "../player/player";
import { shakeView } from "../player/shake";
import { resetFinisher, stepFinisher } from "./finisher";
import { weaponLive } from "./live";
import { STARTING_WEAPONS, weaponById, WEAPONS } from "./registry";
import { resetTool, stepTool } from "./tool";

/** World position of the barrel's end, written every frame by viewmodels/ViewmodelRig.tsx. */
export const muzzle = new Vector3();

/** When each weapon can fire again. Kept per weapon, so switching is instant but doesn't skip a slow gun's wait. */
const readyAt = new Map<string, number>();
/** A click this long before the weapon is ready still fires, unless the weapon says otherwise. */
const CLICK_BUFFER = 0.15;
let clickedAt = -1;
let dryAt = -1;
const shot = { origin: new Vector3(), dir: new Vector3(), muzzle };

export function giveWeapon(id: string) {
  const def = weaponById(id);
  const v = useView.getState();
  if (!def || v.weapons.includes(id)) return;
  const weapons = [...v.weapons, id].sort((a, b) => weaponById(a)!.slot - weaponById(b)!.slot);
  setView({ weapons, ammo: { ...v.ammo, [id]: def.ammo.start } });
}

/** Instant: the new weapon can fire on the next step, unless it is still waiting after its own last shot. */
export function switchWeapon(id: string) {
  const v = useView.getState();
  if (v.weapon === id || !v.weapons.includes(id)) return;
  setView({ weapon: id });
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
    readyAt.clear();
    weaponLive.spin = weaponLive.heat = 0;
    weaponLive.firing = false;
    resetFinisher();
    resetTool();
    clickedAt = -1;
    dryAt = -1;
    switchWeapon(STARTING_WEAPONS[0]);
  },
  step(dt) {
    pickWeapon();
    stepTool();
    if (consume("fire")) clickedAt = clock.time;
    const busy = stepFinisher(dt);
    const v = useView.getState();
    const def = weaponById(v.weapon);
    const clicked = clickedAt >= 0 && clock.time - clickedAt <= (def?.clickBuffer ?? CLICK_BUFFER);
    const trigger = !!def && !busy && (clicked || (def.automatic && input.fire));
    weaponLive.firing = trigger && v.ammo[v.weapon] >= def.ammo.perShot;
    for (const w of WEAPONS) w.step?.({ trigger: w === def && weaponLive.firing, dt });
    if (!def || busy) return;
    shot.origin.copy(player.eye);
    shot.dir.copy(player.forward);
    if (input.altFire) def.altFire?.(shot, dt);
    const ready = readyAt.get(def.id) ?? 0;
    if (!trigger || clock.time < ready) return;
    const left = v.ammo[def.id];
    if (left < def.ammo.perShot) {
      if (clicked || clock.time - dryAt > 0.4) {
        dryAt = clock.time;
        emit("weapon:dry", { weapon: def.id });
      }
      clickedAt = -1;
      if (def.swapWhenEmpty) {
        const next = v.weapons.find((w) => (v.ammo[w] ?? 0) >= weaponById(w)!.ammo.perShot);
        if (next) switchWeapon(next);
      }
      return;
    }
    const interval = def.currentInterval?.() ?? def.interval;
    if (interval === Infinity) return;
    clickedAt = -1;
    // In steady fire count from when this shot was due, not from the step it fell on, to keep the exact rate.
    readyAt.set(def.id, (clock.time - ready < STEP ? ready : clock.time) + interval);
    shakeView(def.kick.back, def.kick.roll);
    setView({ ammo: { ...v.ammo, [def.id]: left - def.ammo.perShot } });
    emit("weapon:fired", { weapon: def.id, origin: muzzle, dir: shot.dir });
    def.fire(shot);
  },
  frame(_dt, _alpha, camera) {
    // A sensible barrel end for a weapon without a viewmodel; the viewmodel rig runs later and overwrites it.
    muzzle.set(0.2, -0.15, -0.8).applyMatrix4(camera.matrixWorld);
  },
};
