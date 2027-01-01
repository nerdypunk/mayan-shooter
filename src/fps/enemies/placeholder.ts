// Placeholder enemy: walks at the player and hits at arm's length after a visible wind-up.
import { Vector3 } from "three";
import { emit } from "../core/events";
import { hurtPlayer, player, PLAYER_FEET } from "../player/player";
import { setAction } from "./enemies";
import type { EnemyDef } from "./types";

const to = new Vector3();

export const placeholder: EnemyDef = {
  kind: "placeholder",
  maxHealth: 100,
  radius: 0.45,
  height: 1.9,
  staggerBelow: 30,
  staggerTime: 2.5,
  spawnTime: 0.6,
  dyingTime: 0.7,
  think(e) {
    to.copy(player.pos).sub(e.pos);
    to.y -= PLAYER_FEET;
    const rise = Math.abs(to.y);
    to.y = 0;
    const dist = to.length();
    if (dist > 0.01) e.yaw = Math.atan2(-to.x, -to.z);
    e.vel.x = e.vel.z = 0;
    if (e.action === "windup") {
      if (e.actionTime < 0.45) return;
      setAction(e, "attack");
      emit("enemy:attack", { enemy: e.id, kind: e.def.kind, pos: e.pos, attack: "strike" });
      if (dist < 2.3 && rise < 1.6) hurtPlayer(12, e.pos);
    } else if (e.action === "attack") {
      if (e.actionTime > 0.5) setAction(e, "move");
    } else if (dist < 1.7 && rise < 1.6) setAction(e, "windup");
    else {
      setAction(e, "move");
      to.normalize().multiplyScalar(4.6);
      e.vel.x = to.x;
      e.vel.z = to.z;
    }
  },
};
