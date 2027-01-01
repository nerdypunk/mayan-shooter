// Cría, the swarmer: one hit kills it, but it never comes alone.
import { emit } from "../core/events";
import { clock } from "../core/system";
import { hurtPlayer } from "../player/player";
import { claimAttack } from "./director";
import { leap, setAction } from "./enemies";
import { chase, face, look, touching, walk } from "./senses";
import type { EnemyDef } from "./types";

const SPEED = 10.5;
const WINDUP = 0.28;
const BITE_RANGE = 3.2;
const DAMAGE = 3;

export const cria: EnemyDef = {
  kind: "cria",
  swarm: true,
  maxHealth: 8,
  radius: 0.3,
  height: 0.62,
  staggerBelow: 0,
  staggerTime: 0,
  spawnTime: 0.4,
  dyingTime: 0.5,
  think(e, dt) {
    const m = e.memory;
    const { dist, rise, clear, dir } = look(e);
    m.side ??= Math.random() < 0.5 ? 1 : -1;
    if (e.action === "windup") {
      face(e, dir.x, dir.z, 14, dt);
      if (e.actionTime < WINDUP) return;
      leap(e, dir.x * 10, Math.max(3.5, Math.min(7, 4 + rise * 2)), dir.z * 10);
      setAction(e, "attack");
      m.hit = 0;
      emit("enemy:attack", { enemy: e.id, kind: e.def.kind, pos: e.pos, attack: "bite" });
      return;
    }
    if (e.action === "attack") {
      if (!m.hit && touching(e, 0.3)) {
        m.hit = 1;
        hurtPlayer(DAMAGE, e.pos);
        leap(e, -dir.x * 6, 4, -dir.z * 6);
      }
      if (e.airborne) return;
      m.nextAt = clock.time + 0.8 + Math.random();
      return setAction(e, "idle");
    }
    if (dist > BITE_RANGE || !clear || Math.abs(rise) > 2) {
      chase(e, SPEED, 16, dt);
      // Scurries: the pack spreads out instead of marching in line.
      if (dist > 5 && !e.airborne) {
        const sway = Math.sin(clock.time * 5 + e.id * 1.7) * 3.5;
        e.vel.x -= dir.z * sway;
        e.vel.z += dir.x * sway;
      }
      return;
    }
    if (e.grounded && !(clock.time < m.nextAt) && claimAttack(e, "swarm")) return setAction(e, "windup");
    if (!walk(e, -dir.z * m.side - dir.x * 0.4, dir.x * m.side - dir.z * 0.4, SPEED * 0.7)) m.side *= -1;
    face(e, dir.x, dir.z, 14, dt);
  },
};
