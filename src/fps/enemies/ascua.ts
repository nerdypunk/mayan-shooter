// Ascua, the rusher: runs in a pack, crouches, and leaps at where you are going. Change direction.
import { Vector3 } from "three";
import { emit } from "../core/events";
import { clock } from "../core/system";
import { hurtPlayer, player } from "../player/player";
import { claimAttack } from "./director";
import { leap, setAction } from "./enemies";
import { ahead, breakAway, chase, face, look, touching, walk } from "./senses";
import type { EnemyDef } from "./types";

const SPEED = 12;
const WINDUP = 0.45;
/** After this much of the wind-up it no longer corrects its aim. */
const LOCK = 0.3;
const LEAP_SPEED = 17;
const LEAP_RANGE = 8.5;
const DAMAGE = 12;
const aim = new Vector3();
const lead = new Vector3();

export const ascua: EnemyDef = {
  kind: "ascua",
  maxHealth: 80,
  radius: 0.62,
  height: 1.4,
  weak: [{ at: [0, 1.07, -1], radius: 0.38, times: 2 }],
  staggerBelow: 30,
  staggerTime: 3,
  spawnTime: 0.6,
  dyingTime: 1.7,
  think(e, dt) {
    const m = e.memory;
    const { dist, rise, clear, dir } = look(e);
    if (e.action === "windup") {
      if (e.actionTime < LOCK) {
        // Leaps at where the player will be, not where they were.
        ahead(e, 0.3, lead);
        face(e, lead.x, lead.z, 14, dt);
        m.dist = lead.length();
        m.rise = rise;
      }
      if (e.actionTime < WINDUP) return;
      const len = Math.min(LEAP_RANGE + 1, Math.max(2.5, m.dist + 0.8));
      const time = Math.max(0.28, len / LEAP_SPEED);
      aim.set(-Math.sin(e.yaw), 0, -Math.cos(e.yaw)).multiplyScalar(len / time);
      leap(e, aim.x, Math.max(-1, Math.min(2.5, m.rise)) / time + 12.5 * time, aim.z);
      setAction(e, "attack");
      m.hit = 0;
      emit("enemy:attack", { enemy: e.id, kind: e.def.kind, pos: e.pos, attack: "leap" });
      return;
    }
    if (e.action === "attack") {
      if (!m.hit && touching(e, 0.85)) {
        m.hit = 1;
        hurtPlayer(DAMAGE, e.pos);
        // Bounces off, back to where it can be seen and shot.
        leap(e, -dir.x * 7, 5, -dir.z * 7);
      }
      if (e.airborne) return;
      setAction(e, "idle");
      m.restUntil = clock.time + 0.3;
      m.nextAt = clock.time + 0.5 + Math.random() * 0.5;
      return;
    }
    if (clock.time < m.restUntil) return;
    if (breakAway(e, SPEED, 10, dt)) return;
    const near = dist < LEAP_RANGE && clear && Math.abs(rise) < 2.5;
    if (!near || e.airborne) return chase(e, SPEED, 14, dt);
    if (e.grounded && !(clock.time < m.nextAt) && claimAttack(e, "close")) {
      e.vel.set(0, 0, 0);
      return setAction(e, "windup");
    }
    // Waiting for its turn: prowls around the player.
    m.side ??= e.id % 2 ? 1 : -1;
    const pull = dist > 6.5 ? 0.5 : dist < 4.5 ? -0.8 : 0;
    const x = -dir.z * m.side + dir.x * pull;
    const z = dir.x * m.side + dir.z * pull;
    if (walk(e, x, z, SPEED * 0.6)) face(e, x + dir.x, z + dir.z, 10, dt);
    else {
      m.side *= -1;
      setAction(e, "idle");
      face(e, player.pos.x - e.pos.x, player.pos.z - e.pos.z, 10, dt);
    }
  },
};
