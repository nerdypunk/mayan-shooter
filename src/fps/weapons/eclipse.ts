// Slow and heavy: a travelling charge that bursts over a group. At the player's own feet it throws them (player/blast.ts).
import { lineOfSight, raycast, SHOT_FILTER } from "../core/physics";
import { spawnProjectile } from "../core/projectiles";
import type { WeaponDef } from "./types";

const SPEED = 48;
const RANGE = 200;

export const eclipse: WeaponDef = {
  id: "eclipse",
  name: { es: "Eclipse", en: "Eclipse" },
  slot: 3,
  automatic: true,
  interval: 1.1,
  ammo: { start: 8, max: 20, perShot: 1 },
  kick: { back: 0.14, roll: 0.035 },
  fire({ origin, dir, muzzle }) {
    const aim = raycast(origin, dir, RANGE, SHOT_FILTER);
    // Leaves from the barrel toward the crosshair, unless the barrel pokes through a wall or the target is at arm's length.
    const fromBarrel = (!aim || aim.distance > 2.5) && lineOfSight(origin, muzzle);
    const pos = fromBarrel ? muzzle : origin;
    const target = aim?.point ?? origin.clone().addScaledVector(dir, RANGE);
    spawnProjectile({
      kind: "eclipse",
      owner: "player",
      pos,
      vel: target.clone().sub(pos).normalize().multiplyScalar(SPEED),
      damage: 80,
      cause: "eclipse",
      radius: 0.2,
      splash: { radius: 5.5, damage: 130, throws: true },
    });
  },
};
