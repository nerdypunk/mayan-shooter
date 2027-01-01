// Púas, the flyer: circles out of reach, lifts its wings, and dives through where you were.
import { Vector3 } from "three";
import { emit } from "../core/events";
import { clock } from "../core/system";
import { hurtPlayer, player, PLAYER_FEET } from "../player/player";
import { claimAttack } from "./director";
import { relocate, setAction } from "./enemies";
import { navHeight } from "./nav";
import { face, look, touching } from "./senses";
import type { Enemy, EnemyDef } from "./types";

const SPEED = 8.5;
const RING = 9;
const ALTITUDE = 5;
const WINDUP = 0.63;
const LOCK = 0.48;
const DIVE_SPEED = 21;
const DAMAGE = 14;
const want = new Vector3();

/** Flyers coast: ease towards the wanted velocity. */
function glide(e: Enemy, rate: number, dt: number) {
  const m = e.memory;
  const k = 1 - Math.exp(-rate * dt);
  m.vx = (m.vx ?? 0) + (want.x - (m.vx ?? 0)) * k;
  m.vy = (m.vy ?? 0) + (want.y - (m.vy ?? 0)) * k;
  m.vz = (m.vz ?? 0) + (want.z - (m.vz ?? 0)) * k;
  e.vel.set(m.vx, m.vy, m.vz);
}

export const puas: EnemyDef = {
  kind: "puas",
  flying: true,
  maxHealth: 70,
  radius: 0.51,
  height: 1.26,
  weak: [{ at: [0, 0.69, -0.35], radius: 0.27, times: 2 }],
  staggerBelow: 26,
  staggerTime: 3.2,
  spawnTime: 0.6,
  dyingTime: 1,
  think(e, dt) {
    const m = e.memory;
    const { dist, rise, clear, dir } = look(e);
    m.nextAt ??= clock.time + 1 + Math.random() * 1.5;
    m.side ??= e.id % 2 ? 1 : -1;
    if (e.action === "windup") {
      if (e.actionTime < LOCK) {
        face(e, dir.x, dir.z, 10, dt);
        m.tx = player.pos.x;
        m.ty = player.pos.y - e.def.height / 2;
        m.tz = player.pos.z;
      }
      want.set(0, 0.8, 0);
      glide(e, 8, dt);
      if (e.actionTime < WINDUP) return;
      want.set(m.tx, m.ty, m.tz).sub(e.pos);
      m.diveTime = want.length() / DIVE_SPEED + 0.12;
      want.normalize().multiplyScalar(DIVE_SPEED);
      m.vx = want.x;
      m.vy = want.y;
      m.vz = want.z;
      m.hit = 0;
      setAction(e, "attack");
      emit("enemy:attack", { enemy: e.id, kind: e.def.kind, pos: e.pos, attack: "dive" });
      return;
    }
    if (e.action === "attack") {
      // Levels out at the ground instead of ploughing into it.
      if (e.grounded) m.vy = Math.max(0, m.vy);
      e.vel.set(m.vx, m.vy, m.vz);
      if (!m.hit && touching(e, 0.3)) {
        m.hit = 1;
        hurtPlayer(DAMAGE, e.pos);
      }
      if (e.actionTime < m.diveTime) return;
      m.nextAt = clock.time + 2.4 + Math.random() * 1.6;
      m.side *= -1;
      return setAction(e, "move");
    }

    setAction(e, "move");
    m.blind = clear ? 0 : (m.blind ?? 0) + dt;
    if (m.blind > 8) {
      m.blind = 0;
      return relocate(e);
    }
    if (clear && clock.time > m.nextAt && dist > 4 && dist < 17 && rise < -2 && claimAttack(e, "dive")) return setAction(e, "windup");

    const pull = Math.max(-1, Math.min(1, (dist - RING) / 4));
    want.set(-dir.z * m.side * (1 - Math.abs(pull) * 0.7) + dir.x * pull, 0, dir.x * m.side * (1 - Math.abs(pull) * 0.7) + dir.z * pull);
    want.normalize().multiplyScalar(SPEED);
    // Above the player, and above whatever is under it or just ahead.
    const floor = Math.max(
      navHeight(e.pos.x, e.pos.z) ?? -99,
      navHeight(e.pos.x + want.x * 0.5, e.pos.z + want.z * 0.5) ?? -99,
    );
    const bob = Math.sin(clock.time * 2 + e.id) * 0.6;
    const y = Math.max(player.pos.y - PLAYER_FEET + ALTITUDE + bob + Math.min(6, m.blind * 2), floor + 2.5);
    want.y = Math.max(-7, Math.min(9, (y - e.pos.y) * 3));
    glide(e, 3.5, dt);
    face(e, dir.x, dir.z, 6, dt);
  },
};
