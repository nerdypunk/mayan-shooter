// Bombardero, the mortar: lobs fire over walls from far away at where you are heading. Don't camp.
import { Vector3 } from "three";
import { emit } from "../core/events";
import { clock } from "../core/system";
import { player, PLAYER_FEET } from "../player/player";
import { claimAttack } from "./director";
import { setAction } from "./enemies";
import { lob } from "./lob";
import { chase, face, keepRange, look } from "./senses";
import type { EnemyDef } from "./types";

const SPEED = 4.5;
const WINDUP = 1.1;
const NEAR = 15;
const FAR = 30;
const DAMAGE = 24;
const BLAST = 3.6;
const from = new Vector3();

export const bombardero: EnemyDef = {
  kind: "bombardero",
  maxHealth: 150,
  radius: 0.83,
  height: 2.52,
  weak: [{ at: [0, 2.13, -0.22], radius: 0.4, times: 2 }],
  staggerBelow: 48,
  staggerTime: 3,
  spawnTime: 0.8,
  dyingTime: 1,
  think(e, dt) {
    const m = e.memory;
    const { dist, clear, dir } = look(e);
    m.nextAt ??= clock.time + 1 + Math.random() * 1.5;
    if (e.action === "windup") {
      face(e, dir.x, dir.z, 5, dt);
      if (e.actionTime < WINDUP) return;
      setAction(e, "attack");
      emit("enemy:attack", { enemy: e.id, kind: e.def.kind, pos: e.pos, attack: "lob" });
      const time = 1.1 + Math.min(0.9, dist * 0.025);
      from.copy(e.pos).setY(e.pos.y + e.def.height + 0.3);
      const lead = time * 0.45;
      const x = player.pos.x + player.vel.x * lead;
      const z = player.pos.z + player.vel.z * lead;
      lob(e, from, x, player.pos.y - PLAYER_FEET, z, time, DAMAGE, BLAST);
      return;
    }
    if (e.action === "attack") {
      if (e.actionTime < 0.5) return;
      m.nextAt = clock.time + 2.2 + Math.random() * 1.4;
      return setAction(e, "idle");
    }
    if (dist > FAR + 8 || (!clear && dist > NEAR + 6)) return chase(e, SPEED, 6, dt);
    if (e.grounded && dist > 6 && clock.time > m.nextAt && claimAttack(e, "lob")) return setAction(e, "windup");
    keepRange(e, NEAR, FAR, SPEED, dt);
  },
};
