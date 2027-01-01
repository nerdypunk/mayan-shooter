// The order gameplay runs in, every fixed step.
import { playerSystem } from "../player/player";
import { weaponSystem } from "../weapons/arsenal";
import { enemySystem } from "../enemies/enemies";
import { projectileSystem } from "./projectiles";
import { pickupSystem } from "../pickups/pickups";
import { arenaSystem } from "../arenas/arenaSystem";
import { encounterSystem } from "../encounters/encounters";
import { lightSystem } from "../lighting/lights";
import { emit } from "./events";
import { setPhase } from "./session";
import { clock, type System } from "./system";

export const SYSTEMS: System[] = [
  playerSystem,
  weaponSystem,
  enemySystem,
  projectileSystem,
  pickupSystem,
  arenaSystem,
  encounterSystem,
  lightSystem,
];

/** Everything back to the start of a run. */
export function resetGame() {
  clock.time = 0;
  for (const s of SYSTEMS) s.reset?.();
  emit("session:reset", {});
}

export function restart() {
  resetGame();
  setPhase("playing");
}
