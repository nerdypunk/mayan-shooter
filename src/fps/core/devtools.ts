// window.fps in `npm run dev` or with ?debug: for the console and automated playtests.
import { DEV_TOOLS } from "../../config";
import { enemies, spawnEnemy } from "../enemies/enemies";
import { mood } from "../lighting/mood";
import { input } from "../player/input";
import { giveHealth, hurtPlayer, player, teleportPlayer } from "../player/player";
import { giveAmmo, giveWeapon, switchWeapon } from "../weapons/arsenal";
import { spawnProjectile } from "./projectiles";
import { useSession, useView } from "./session";
import { clock } from "./system";

if (DEV_TOOLS)
  Object.assign(window, {
    fps: {
      player,
      enemies,
      input,
      mood,
      teleport: teleportPlayer,
      hurt: hurtPlayer,
      heal: giveHealth,
      spawnEnemy,
      spawnProjectile,
      giveWeapon,
      switchWeapon,
      giveAmmo,
      view: () => useView.getState(),
      /** Seconds of game time: they pass slower than the clock on the wall when frames are slow. */
      time: () => clock.time,
      phase: () => useSession.getState().phase,
    },
  });
