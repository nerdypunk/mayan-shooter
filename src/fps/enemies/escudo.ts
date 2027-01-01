// Escudo, the shield-bearer: the front takes less than half. Get behind it, use splash, or shoot while it swings.
import { emit } from "../core/events";
import { clock } from "../core/system";
import { hurtPlayer } from "../player/player";
import { claimAttack } from "./director";
import { setAction } from "./enemies";
import { breakAway, chase, face, look, touching, walk } from "./senses";
import type { Enemy, EnemyDef } from "./types";

const SPEED = 5.5;
const TURN = 2.3;
const WINDUP = 0.85;
const RUSH_TIME = 0.35;
const RUSH_SPEED = 14;
const DAMAGE = 18;
/** The shield covers this much of the front (about 65° to each side). */
const COVER = -0.42;

const open = (e: Enemy) => e.action === "attack" || clock.time < e.memory.restUntil;

export const escudo: EnemyDef = {
  kind: "escudo",
  maxHealth: 150,
  radius: 0.86,
  height: 2.32,
  weak: [{ at: [0, 1.36, 0.76], radius: 0.46, times: 2.5 }],
  knockback: 0.2,
  staggerBelow: 60,
  staggerTime: 3.5,
  spawnTime: 0.8,
  dyingTime: 1.7,
  guard(e, facing, splash) {
    if (splash) return 1.75;
    if (facing > 0.3) return 1.6;
    return facing < COVER && !open(e) ? 0.45 : 1;
  },
  think(e, dt) {
    const m = e.memory;
    const { dist, rise, clear, dir } = look(e);
    if (e.action === "windup") {
      if (e.actionTime < 0.6) face(e, dir.x, dir.z, TURN * 1.5, dt);
      if (e.actionTime < WINDUP) return;
      m.hit = 0;
      setAction(e, "attack");
      emit("enemy:attack", { enemy: e.id, kind: e.def.kind, pos: e.pos, attack: "bash" });
      return;
    }
    if (e.action === "attack") {
      if (e.actionTime < RUSH_TIME) {
        e.vel.set(-Math.sin(e.yaw) * RUSH_SPEED, 0, -Math.cos(e.yaw) * RUSH_SPEED);
        if (!m.hit && touching(e, 0.5)) {
          m.hit = 1;
          hurtPlayer(DAMAGE, e.pos);
        }
        return;
      }
      if (e.actionTime < RUSH_TIME + 0.15) return;
      m.restUntil = clock.time + 0.9;
      m.nextAt = clock.time + 1.5;
      return setAction(e, "idle");
    }
    if (clock.time < m.restUntil) return;
    if (breakAway(e, SPEED, TURN, dt)) return;
    if (!clear || dist > 5 || Math.abs(rise) > 2) return chase(e, dist > 18 ? SPEED * 1.6 : SPEED, TURN, dt);
    face(e, dir.x, dir.z, TURN, dt);
    const ahead = -Math.sin(e.yaw) * dir.x - Math.cos(e.yaw) * dir.z;
    if (e.grounded && ahead > 0.85 && !(clock.time < m.nextAt) && claimAttack(e, "close")) return setAction(e, "windup");
    if (dist < 2.6 || !walk(e, dir.x, dir.z, SPEED * 0.6)) setAction(e, "idle");
  },
};
