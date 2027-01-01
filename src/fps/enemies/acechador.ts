// Acechador, the stalker: fades, circles to the player's back, shows itself and pounces. Turn around.
import { emit } from "../core/events";
import { clock } from "../core/system";
import { hurtPlayer, player } from "../player/player";
import { claimAttack } from "./director";
import { leap, setAction } from "./enemies";
import { chase, face, look, touching, walk } from "./senses";
import type { EnemyDef } from "./types";

const SPEED = 9.5;
const WINDUP = 0.54;
const LOCK = 0.38;
const POUNCE_SPEED = 16;
const DAMAGE = 20;
const RING = 9;
/** Tired of waiting for a turned back. */
const PATIENCE = 5;

export const acechador: EnemyDef = {
  kind: "acechador",
  maxHealth: 130,
  radius: 0.56,
  height: 1.68,
  weak: [{ at: [0, 1.23, -0.58], radius: 0.32, times: 2 }],
  staggerBelow: 42,
  staggerTime: 3,
  spawnTime: 0.6,
  dyingTime: 1,
  think(e, dt) {
    const m = e.memory;
    const { dist, rise, clear, dir } = look(e);
    const hidden = (e.action === "move" || e.action === "idle") && clock.time - e.hurtAt > 0.7;
    e.fade = Math.max(0, Math.min(1, e.fade + (hidden ? dt * 1.6 : -dt * 7)));
    m.nextAt ??= clock.time + 1.5;
    m.side ??= Math.random() < 0.5 ? 1 : -1;
    if (e.action === "windup") {
      if (e.actionTime < LOCK) {
        face(e, dir.x, dir.z, 12, dt);
        m.dist = dist;
        m.rise = rise;
      }
      if (e.actionTime < WINDUP) return;
      const len = Math.min(10, Math.max(3, m.dist + 0.6));
      const time = Math.max(0.3, len / POUNCE_SPEED);
      leap(e, (-Math.sin(e.yaw) * len) / time, Math.max(-1, Math.min(2.5, m.rise)) / time + 12.5 * time, (-Math.cos(e.yaw) * len) / time);
      m.hit = 0;
      setAction(e, "attack");
      emit("enemy:attack", { enemy: e.id, kind: e.def.kind, pos: e.pos, attack: "pounce" });
      return;
    }
    if (e.action === "attack") {
      if (!m.hit && touching(e, 0.6)) {
        m.hit = 1;
        hurtPlayer(DAMAGE, e.pos);
        leap(e, -dir.x * 8, 5, -dir.z * 8);
      }
      if (e.airborne) return;
      m.fleeUntil = clock.time + 1.4;
      m.nextAt = clock.time + 2.6 + Math.random() * 1.5;
      m.side *= -1;
      return setAction(e, "idle");
    }
    if (clock.time < m.fleeUntil && walk(e, -dir.x - dir.z * m.side * 0.6, -dir.z + dir.x * m.side * 0.6, SPEED)) return face(e, e.vel.x, e.vel.z, 12, dt);
    if (!clear || dist > RING + 5 || Math.abs(rise) > 2.5) return chase(e, SPEED, 12, dt);

    // 1 = the player is looking straight at it, -1 = right behind them.
    const watched = Math.sin(player.yaw) * dir.x + Math.cos(player.yaw) * dir.z;
    const ripe = clock.time > m.nextAt && (watched < -0.2 || clock.time > m.nextAt + PATIENCE);
    if (ripe && e.grounded && dist < RING + 1 && claimAttack(e, "ambush")) {
      emit("enemy:revealed", { enemy: e.id, kind: e.def.kind, pos: e.pos });
      return setAction(e, "windup");
    }
    // Around to the back, the short way.
    if (watched > -0.8 && !(clock.time < m.turnAt)) {
      const across = Math.cos(player.yaw) * dir.x - Math.sin(player.yaw) * dir.z;
      m.side = across > 0 ? 1 : -1;
      m.turnAt = clock.time + 1;
    }
    const pull = dist > RING ? 0.5 : dist < RING - 3 ? -0.7 : 0;
    const pace = watched > -0.8 ? SPEED : SPEED * 0.35;
    if (!walk(e, -dir.z * m.side + dir.x * pull, dir.x * m.side + dir.z * pull, pace)) {
      m.side *= -1;
      m.turnAt = clock.time + 1.5;
      setAction(e, "idle");
    }
    face(e, dir.x, dir.z, 10, dt);
  },
};
