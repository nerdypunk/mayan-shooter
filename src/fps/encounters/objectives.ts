// Where the run goes next: a shard of the sun in some far place, and what it is worth.
import { Vector3 } from "three";
import { PLACES, type Place } from "../arenas/places";
import { groundY } from "../core/physics";
import { useView } from "../core/session";
import { clock } from "../core/system";
import { player } from "../player/player";
import { weaponById } from "../weapons/registry";
import { POWER_KINDS } from "../pickups/powers";
import type { Objective, Reward } from "./survival";

/** Metres to the next one, as the crow flies. */
const NEAR = 55;
const FAR = 190;
/** These last places are left alone. */
const REMEMBER = 4;

let nextId = 1;
/** Places already used, latest last. */
let visited: string[] = [];
let powerless = 0;

export function resetObjectives() {
  visited = [];
  powerless = 0;
}

const pick = <T,>(list: T[], weight: (x: T) => number): T => {
  const weights = list.map(weight);
  let at = Math.random() * weights.reduce((a, b) => a + b, 0);
  return list[Math.max(0, weights.findIndex((w) => (at -= w) <= 0))];
};

/** 0 = full, 1 = empty. */
export function need() {
  const v = useView.getState();
  const ammo = v.weapons.map((w) => (v.ammo[w] ?? 0) / (weaponById(w)?.ammo.max ?? 1));
  return {
    ammo: ammo.length ? 1 - ammo.reduce((a, b) => a + b, 0) / ammo.length : 0,
    health: 1 - v.health / v.maxHealth,
    armor: 1 - v.armor / v.maxArmor,
  };
}

function choosePlace(): Place {
  const recent = visited.slice(-REMEMBER);
  const away = (p: Place) => Math.hypot(p.objectives[0][0] - player.pos.x, p.objectives[0][2] - player.pos.z);
  const fresh = PLACES.filter((p) => p.id !== "start" && !recent.includes(p.id));
  const fits = fresh.filter((p) => away(p) > NEAR && away(p) < FAR);
  return pick(fits.length ? fits : fresh, (p) => {
    const times = visited.filter((id) => id === p.id).length;
    // The summits and Rosalila are the sights: a little more often.
    return (p.top || p.id === "rosalila" ? 1.5 : 1) / (1 + times * 2);
  });
}

function chooseReward(place: Place): Reward {
  // Rosalila has one way in and out: it always pays with the power to get out again.
  if (place.id === "rosalila") return "power";
  const n = need();
  const worth: Record<Reward, number> = {
    ammo: 0.5 + n.ammo * 4,
    health: 0.2 + n.health * 4,
    armor: 0.4 + n.armor,
    power: 0.5 + powerless * 0.6 + (place.top ? 0.5 : 0),
    calm: 0.5,
  };
  return pick(Object.keys(worth) as Reward[], (r) => worth[r]);
}

export function nextObjective(): Objective {
  const place = choosePlace();
  const spots = place.objectives.filter(([x, , z]) => Math.hypot(x - player.pos.x, z - player.pos.z) > 20);
  const [x, y, z] = pick(spots.length ? spots : place.objectives, () => 1);
  const reward = chooseReward(place);
  powerless = reward === "power" ? 0 : powerless + 1;
  visited.push(place.id);
  return {
    id: nextId++,
    place: place.id,
    name: place.name,
    pos: new Vector3(x, groundY(x, z, y) ?? y, z),
    reward,
    power: reward === "power" ? (place.id === "rosalila" ? "blacksun" : pick(POWER_KINDS, () => 1)) : null,
    bornAt: clock.time,
  };
}
