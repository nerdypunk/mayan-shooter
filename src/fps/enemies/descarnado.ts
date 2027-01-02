// Descarnado, the flayed dead: shambles in from every side on a dead leg, rears up, and falls on you. Shoot the head: a body shot
// only drops it, and now and then it gets up again, an arm short and in a hurry.
import { emit, on } from "../core/events";
import { clock } from "../core/system";
import { hurtPlayer, player } from "../player/player";
import { claimAttack } from "./director";
import { enemies, leap, setAction } from "./enemies";
import { chase, face, look, touching, walk } from "./senses";
import type { Enemy, EnemyDef } from "./types";

const SHAMBLE = 4;
/** Far away it drags itself faster, so it isn't left behind. */
const HURRY = 7.5;
const WINDUP = 0.52;
/** After this much of the wind-up it no longer corrects its aim. */
const LOCK = 0.4;
const LUNGE_RANGE = 5.4;
const LUNGE_SPEED = 12;
const DAMAGE = 12;
const BLOW = 0.5;
/** Where it waits for its turn, on its feet and facing the player. */
const RING = 3;
/** Seconds it keeps to the way round it chose. */
const RESOLVE = 2.5;

/** `phase`: 1 = whole, 2 = lying there, 3 = getting up, 4 = up again without an arm. */
const WHOLE = 1, DOWN = 2, RISING = 3, MAIMED = 4;
const RISE_CHANCE = 0.3;
const DOWN_TIME = 1.5;
/** The look plays its `RISE_TIME` over the same time. */
const RISE_TIME = 0.9;
const RISE_HEALTH = 40;
/** Health the ones that will get up carry on top, so that a body shot fells them without killing. */
const RESERVE = 600;

function dropReserve(e: Enemy) {
  e.health -= e.memory.reserve ?? 0;
  e.memory.reserve = 0;
}
// Comes before the damage of a hit in the head: that one is for good.
on("enemy:weakspot", ({ enemy, kind }) => {
  if (kind !== "descarnado") return;
  const e = enemies.find((x) => x.id === enemy);
  if (!e?.memory.reserve) return;
  dropReserve(e);
  // Already as good as dead from the same blast.
  e.health = Math.max(1, e.health);
});

/** Which way round to go (-1 to 1) to leave room between this one and the others: they end up on all sides. */
function spreadOut(e: Enemy) {
  const own = Math.atan2(e.pos.x - player.pos.x, e.pos.z - player.pos.z);
  let others = 0;
  for (const o of enemies) if (o !== e && o.def === e.def && o.state !== "dying") others++;
  const room = Math.min(1.7, (Math.PI * 1.8) / (others + 1));
  let push = 0;
  for (const o of enemies) {
    if (o === e || o.def !== e.def || o.state === "dying") continue;
    const dx = o.pos.x - player.pos.x;
    const dz = o.pos.z - player.pos.z;
    if (Math.hypot(dx, dz) > 26) continue;
    const gap = own - Math.atan2(dx, dz);
    const turn = Math.atan2(Math.sin(gap), Math.cos(gap));
    if (Math.abs(turn) < room) push += (turn < 0 || (turn === 0 && e.id < o.id) ? -1 : 1) * (1 - Math.abs(turn) / room);
  }
  return Math.max(-1, Math.min(1, push * 1.6));
}

export const descarnado: EnemyDef = {
  kind: "descarnado",
  maxHealth: 90,
  radius: 0.4,
  height: 1.8,
  weak: [{ at: [0, 1.52, -0.4], radius: 0.24, times: 6 }],
  knockback: 0.6,
  heft: { accel: 18, top: 9.5, turn: 4.5, swing: 25, aside: 0.55 },
  staggerBelow: 28,
  staggerTime: 2.6,
  spawnTime: 0.9,
  dyingTime: 1.7,
  think(e, dt) {
    const m = e.memory;
    if (m.reserve === undefined) {
      m.reserve = Math.random() < RISE_CHANCE ? RESERVE : 0;
      e.health += m.reserve;
    }
    if (m.reserve && e.health <= m.reserve) {
      m.reserve = 0;
      e.health = RISE_HEALTH;
      e.phase = DOWN;
      e.exposed[0] = false;
      setAction(e, "down");
    }
    if (e.phase === DOWN) {
      if (e.actionTime < DOWN_TIME) return;
      e.phase = RISING;
      return setAction(e, "rise");
    }
    const { dist, rise, clear, dir } = look(e);
    if (e.phase === RISING) {
      face(e, dir.x, dir.z, 3, dt);
      if (e.actionTime < RISE_TIME) return;
      e.phase = MAIMED;
      e.exposed[0] = true;
      return setAction(e, "idle");
    }
    const haste = e.phase === WHOLE ? 1 : 1.3;
    if (e.action === "windup") {
      if (e.actionTime < LOCK) {
        face(e, dir.x, dir.z, 9, dt);
        m.dist = dist;
        m.rise = rise;
      }
      if (e.actionTime < WINDUP) return;
      const len = Math.min(LUNGE_RANGE + 0.6, Math.max(1.5, m.dist));
      const time = Math.max(0.24, len / LUNGE_SPEED);
      leap(e, (-Math.sin(e.yaw) * len) / time, Math.max(-1, Math.min(1.5, m.rise)) / time + 12.5 * time, (-Math.cos(e.yaw) * len) / time);
      m.hit = 0;
      setAction(e, "attack");
      emit("enemy:attack", { enemy: e.id, kind: e.def.kind, pos: e.pos, attack: "lunge" });
      return;
    }
    if (e.action === "attack") {
      if (!m.hit && touching(e, 0.6)) {
        m.hit = 1;
        hurtPlayer(DAMAGE, e.pos);
      }
      // It lands on its hands and takes a moment to straighten up.
      if (e.airborne || e.actionTime < BLOW) return;
      m.restUntil = clock.time + 0.5 / haste;
      m.nextAt = clock.time + (1 + Math.random() * 0.7) / haste;
      return setAction(e, "idle");
    }
    if (clock.time < m.restUntil) return;

    if (!(clock.time < m.wayAt)) {
      m.wayAt = clock.time + RESOLVE;
      m.way = clear ? spreadOut(e) : 0;
    }
    const way = m.way;
    const near = clear && Math.abs(rise) < 2;
    if (near && dist < LUNGE_RANGE && e.grounded && !(clock.time < m.nextAt) && claimAttack(e, "close")) return setAction(e, "windup");
    const pace = (dist > 8 ? HURRY : SHAMBLE) * haste;
    if (near && dist < 22 && !e.airborne) {
      // The more crowded its side, the less it comes in and the more it goes round.
      const inward = dist > RING ? 1 - 0.6 * Math.abs(way) : 0;
      const around = dist > RING && Math.abs(way) > 0.12 ? way : 0;
      const x = dir.x * inward - dir.z * around;
      const z = dir.z * inward + dir.x * around;
      const len = Math.hypot(x, z);
      if (len > 0.05 && walk(e, x, z, pace * Math.min(1, len))) return face(e, dir.x + x * 0.6, dir.z + z * 0.6, 6, dt);
      if (dist < RING) {
        setAction(e, "idle");
        return face(e, dir.x, dir.z, 6, dt);
      }
    }
    chase(e, pace, 7, dt);
  },
};
