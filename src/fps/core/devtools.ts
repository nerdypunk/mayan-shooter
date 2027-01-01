// window.fps in `npm run dev` or with ?debug: for the console and automated playtests.
import { DEV_TOOLS } from "../../config";
import { enemies, spawnEnemy } from "../enemies/enemies";
import { mood } from "../lighting/mood";
import { input } from "../player/input";
import { hurtPlayer, player, teleportPlayer } from "../player/player";
import { giveAmmo, giveWeapon, switchWeapon } from "../weapons/arsenal";
import { spawnProjectile } from "./projectiles";
import { useSession, useView } from "./session";

if (DEV_TOOLS)
  Object.assign(window, {
    fps: {
      player,
      enemies,
      input,
      mood,
      teleport: teleportPlayer,
      hurt: hurtPlayer,
      spawnEnemy,
      spawnProjectile,
      giveWeapon,
      switchWeapon,
      giveAmmo,
      view: () => useView.getState(),
      phase: () => useSession.getState().phase,
    },
  });
