// Guerrero, the dead warrior: comes in from the side, feints, cuts twice and leaps out of the sights.
// It won't stand in front of the shotgun at mid range, but it is only bones: catch it in the wind-up or as it lands.
import { emit } from "../core/events";
import { useView } from "../core/session";
import { clock } from "../core/system";
import { hurtPlayer, player } from "../player/player";
import { claimAttack } from "./director";
import { leap, setAction } from "./enemies";
import { clearWalk } from "./nav";
import { breakAway, chase, face, look, seen, touching, walk } from "./senses";
import type { Enemy, EnemyDef } from "./types";

const SPEED = 11;
/** `memory.move`: which cut it is on, or in the air. The model reads it, and `memory.windup`. */
const FIRST = 0;
const SECOND = 1;
const AIR = 3;
const WINDUP = [0.44, 0.3];
/** It no longer turns for this long before each cut: step aside then. */
const COMMIT = 0.13;
const FEINT = 0.24;
const CUT = 0.24;
const LUNGE = [10.5, 9];
const DAMAGE = [10, 13];
const RANGE = 4.4;
/** Where it waits for its turn. */
const RING = 6;
const DODGE_NEAR = 4.5;
const DODGE_FAR = 15;
/** How long the sights have to rest on it before it reacts. */
const NOTICE = 0.14;

function windUp(e: Enemy, cut: number) {
  e.memory.move = cut;
  e.memory.windup = WINDUP[cut];
  setAction(e, "windup");
}

/** Jump `along` metres away from the player (or towards) and `across` to a side; the other side if there is a wall. */
function spring(e: Enemy, along: number, across: number, up: number) {
  const { dir } = seen;
  const time = (2 * up) / 25;
  for (const side of [across, -across]) {
    const x = -dir.x * along - dir.z * side;
    const z = -dir.z * along + dir.x * side;
    if (!clearWalk(e.pos, e.pos.x + x, e.pos.z + z)) continue;
    e.memory.side = Math.sign(side);
    e.memory.move = AIR;
    leap(e, x / time, up, z / time);
    setAction(e, "leap");
    return true;
  }
  return false;
}

/** Off the line of the shotgun: the sights have been on it for a moment and it is neither close nor far. */
function dodges(e: Enemy, dt: number, watched: number) {
  const m = e.memory;
  const { dist, clear } = seen;
  const aimed = clear && dist > DODGE_NEAR && dist < DODGE_FAR && watched > Math.cos(Math.atan2(0.75, dist));
  m.aimed = aimed && useView.getState().weapon === "jaguar" ? (m.aimed ?? 0) + dt : 0;
  if (m.aimed < NOTICE || clock.time < m.dodgeAt || !e.grounded) return false;
  // Away from the middle of the screen, on the side it is already on.
  const off = Math.cos(player.yaw) * seen.dir.x - Math.sin(player.yaw) * seen.dir.z;
  m.dodgeAt = clock.time + 1.5 + Math.random() * 0.8;
  return spring(e, -1, 3.6 * (Math.abs(off) > 0.02 ? Math.sign(off) : m.side), 3.6);
}

export const guerrero: EnemyDef = {
  kind: "guerrero",
  maxHealth: 95,
  radius: 0.42,
  height: 2.05,
  weak: [{ at: [0, 1.76, -0.34], radius: 0.25, times: 2 }],
  staggerBelow: 32,
  staggerTime: 3,
  spawnTime: 0.7,
  dyingTime: 1.7,
  think(e, dt) {
    const m = e.memory;
    const { dist, rise, clear, dir } = look(e);
    m.side ??= e.id % 2 ? 1 : -1;
    if (e.action === "windup") {
      const left = m.windup - e.actionTime;
      if (left > COMMIT) face(e, dir.x, dir.z, 9, dt);
      if (m.feint && e.actionTime > FEINT) {
        m.feint = 0;
        m.chained = 1;
        if (spring(e, -0.4, 2.6 * m.side, 3)) return;
      }
      if (left > 0) return;
      m.hit = m.feint = 0;
      setAction(e, "attack");
      emit("enemy:attack", { enemy: e.id, kind: e.def.kind, pos: e.pos, attack: "slash" });
      return;
    }
    if (e.action === "attack") {
      const cut = m.move === SECOND ? SECOND : FIRST;
      const ahead = -Math.sin(e.yaw) * dir.x - Math.cos(e.yaw) * dir.z;
      if (e.actionTime < CUT * 0.7 && dist > 1.7) e.vel.set(-Math.sin(e.yaw) * LUNGE[cut], 0, -Math.cos(e.yaw) * LUNGE[cut]);
      if (!m.hit && e.actionTime > 0.03 && ahead > 0.55 && touching(e, 0.95)) {
        m.hit = 1;
        hurtPlayer(DAMAGE[cut], e.pos);
      }
      if (e.actionTime < CUT) return;
      if (cut === FIRST && dist < RANGE + 1.5 && Math.abs(rise) < 2) return windUp(e, SECOND);
      m.nextAt = clock.time + 1 + Math.random() * 0.8;
      if (!spring(e, 3.2, 3 * m.side, 4.6)) setAction(e, "idle");
      return;
    }
    if (e.action === "leap") {
      face(e, dir.x, dir.z, 12, dt);
      if (e.airborne) return;
      m.move = FIRST;
      setAction(e, "idle");
      // Out of the feint, straight into the real one.
      if (m.chained) {
        m.chained = 0;
        if (dist < RANGE + 1 && clear && Math.abs(rise) < 1.6) return windUp(e, FIRST);
      }
      return;
    }
    m.move = FIRST;

    // 1 = the player looks straight at it.
    const watched = Math.sin(player.yaw) * dir.x + Math.cos(player.yaw) * dir.z;
    if (dodges(e, dt, watched)) return;
    if (breakAway(e, SPEED, 12, dt)) return;
    if (!clear || dist > 16 || Math.abs(rise) > 1.8 || e.airborne) return chase(e, SPEED, 12, dt);

    const ready = !(clock.time < m.nextAt);
    if (ready && dist < RANGE && e.grounded && claimAttack(e, "close")) {
      m.feint = +(watched > 0.5 && Math.random() < 0.4);
      return windUp(e, FIRST);
    }
    // In along a curve that ends at the player's side; without a turn to attack, around and around.
    if (!(clock.time < m.turnAt)) {
      const across = Math.cos(player.yaw) * dir.x - Math.sin(player.yaw) * dir.z;
      if (watched < 0.97 && watched > -0.5) m.side = across > 0 ? 1 : -1;
      m.turnAt = clock.time + 1.1 + Math.random() * 0.8;
    }
    const pull = ready ? (dist > RANGE + 3 ? 1 : 1.5) : dist > RING + 1 ? 0.7 : dist < RING - 1.5 ? -0.9 : 0;
    const around = ready ? Math.max(0.15, 0.55 + watched * 0.6) * Math.min(1, dist / 5) : 1;
    const x = -dir.z * m.side * around + dir.x * pull;
    const z = dir.x * m.side * around + dir.z * pull;
    if (!walk(e, x, z, ready ? SPEED : SPEED * 0.72)) {
      m.side *= -1;
      m.turnAt = clock.time + 1.2;
      if (ready) return chase(e, SPEED, 12, dt);
      setAction(e, "idle");
    }
    face(e, dir.x + x * 0.4, dir.z + z * 0.4, 12, dt);
  },
};
