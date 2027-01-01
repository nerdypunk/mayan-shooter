// The supplies lying around the map. They come back with each wave, but never where the player is,
// and fewer as the run goes on: what you need is always somewhere else.
import { Vector3 } from "three";
import { PLACES } from "../arenas/places";
import { groundY } from "../core/physics";
import { dropPickup, pickups } from "../pickups/pickups";
import { POWER_KINDS } from "../pickups/powers";
import { player } from "../player/player";

const AWAY = 45;
const POWER_LIFE = 75;

/** `share` = how many of the missing ones come back (0..1). */
export function restock(share: number) {
  for (const place of PLACES)
    for (const { kind, amount, at } of place.pickups) {
      const [x, y, z] = at;
      if (Math.hypot(x - player.pos.x, z - player.pos.z) < AWAY || Math.random() > share) continue;
      if (pickups.some((p) => p.life === undefined && Math.hypot(p.pos.x - x, p.pos.z - z) < 0.5 && Math.abs(p.pos.y - y) < 6)) continue;
      dropPickup(kind, amount, new Vector3(x, groundY(x, z, y) ?? y, z));
    }
}

/** A power lies somewhere for a while: worth a detour. */
export function hidePower(except: string) {
  const places = PLACES.filter((p) => p.id !== except && p.objectives.every(([x, , z]) => Math.hypot(x - player.pos.x, z - player.pos.z) > AWAY));
  const place = places[Math.floor(Math.random() * places.length)];
  if (!place) return;
  const [x, y, z] = place.objectives[Math.floor(Math.random() * place.objectives.length)];
  dropPickup(POWER_KINDS[Math.floor(Math.random() * POWER_KINDS.length)], 1, new Vector3(x, groundY(x, z, y) ?? y, z), POWER_LIFE);
}
