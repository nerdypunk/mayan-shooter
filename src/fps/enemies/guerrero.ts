// Guerrero, the dead warrior: comes straight in behind its sword and never gives ground. Two cuts, each one
// raised where it can be seen; now and then it holds the first a moment longer. Step aside as it comes down.
import { emit } from "../core/events";
import { clock } from "../core/system";
import { hurtPlayer, player } from "../player/player";
import { claimAttack } from "./director";
import { setAction } from "./enemies";
import { chase, face, look, touching, walk } from "./senses";
import type { Enemy, EnemyDef } from "./types";

/** Close to the player, and charging from further out. */
const MARCH = 8;
const CHARGE = 10.5;
const CHARGE_FROM = 11;
/** `memory.move`: which cut it is on. The model reads it, and `memory.windup`. */
const FIRST = 0;
const SECOND = 1;
const WINDUP = [0.55, 0.42];
/** Added to the first wind-up when it holds the blow. */
const HOLD = 0.25;
const HOLDS = 0.3;
/** It no longer turns for this long before each cut: step aside then. */
const COMMIT = 0.15;
const CUT = 0.42;
/** The part of the cut in which the blade is coming down. */
const EDGE = [0.05, 0.28];
const LUNGE = [10, 8.5];
const DAMAGE = [11, 14];
const RANGE = 4.4;
/** Where it waits for its turn, walking around. */
const RING = 4.8;
/** With its turn come, it only stops here. */
const CLOSE = 2.4;
const PROWL = 4;
const TURN = 6;

function windUp(e: Enemy, cut: number) {
  e.memory.move = cut;
  e.memory.windup = WINDUP[cut] + (cut === FIRST && Math.random() < HOLDS ? HOLD : 0);
  setAction(e, "windup");
}

export const guerrero: EnemyDef = {
  kind: "guerrero",
  maxHealth: 95,
  radius: 0.42,
  height: 2.05,
  weak: [{ at: [0, 1.76, -0.34], radius: 0.25, times: 2 }],
  knockback: 0.5,
  heft: { accel: 28, top: 12, turn: TURN, swing: 36, aside: 0.6 },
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
      if (left > COMMIT) face(e, dir.x, dir.z, TURN, dt);
      // Still coming while the sword goes up.
      if (dist > 2.2) e.vel.set(dir.x * PROWL, 0, dir.z * PROWL);
      if (left > 0) return;
      m.hit = 0;
      setAction(e, "attack");
      emit("enemy:attack", { enemy: e.id, kind: e.def.kind, pos: e.pos, attack: "slash" });
      return;
    }
    if (e.action === "attack") {
      const cut = m.move === SECOND ? SECOND : FIRST;
      const ahead = -Math.sin(e.yaw) * dir.x - Math.cos(e.yaw) * dir.z;
      if (e.actionTime < EDGE[1] * 0.8 && dist > 1.7) e.vel.set(-Math.sin(e.yaw) * LUNGE[cut], 0, -Math.cos(e.yaw) * LUNGE[cut]);
      if (!m.hit && e.actionTime > EDGE[0] && e.actionTime < EDGE[1] && ahead > 0.55 && touching(e, 0.95)) {
        m.hit = 1;
        hurtPlayer(DAMAGE[cut], e.pos);
      }
      if (e.actionTime < CUT) return;
      if (cut === FIRST && dist < RANGE + 1.5 && Math.abs(rise) < 2) return windUp(e, SECOND);
      m.nextAt = clock.time + 1 + Math.random() * 0.8;
      m.move = FIRST;
      return setAction(e, "idle");
    }

    if (!clear || dist > CHARGE_FROM || Math.abs(rise) > 1.8 || e.airborne) return chase(e, dist > CHARGE_FROM - 3 ? CHARGE : MARCH, TURN, dt);
    const ready = !(clock.time < m.nextAt);
    if (ready && dist < RANGE && e.grounded && claimAttack(e, "close")) return windUp(e, FIRST);

    // In towards the player's side, the same one for a good while; without a turn to attack, around.
    if (!(clock.time < m.turnAt)) {
      m.turnAt = clock.time + 3.5 + Math.random() * 2;
      const across = Math.cos(player.yaw) * dir.x - Math.sin(player.yaw) * dir.z;
      if (Math.abs(across) > 0.25) m.side = across > 0 ? 1 : -1;
    }
    const waits = dist < (ready ? CLOSE : RING);
    const around = waits ? 1 : 0.3;
    const inward = waits ? 0 : 1;
    const x = -dir.z * m.side * around + dir.x * inward;
    const z = dir.x * m.side * around + dir.z * inward;
    if (!walk(e, x, z, waits ? PROWL : MARCH)) {
      if (!waits) return chase(e, MARCH, TURN, dt);
      if (clock.time > (m.blockedAt ?? 0)) {
        m.side *= -1;
        m.blockedAt = clock.time + 1.5;
        m.turnAt = clock.time + 3.5;
      }
      setAction(e, "idle");
    }
    face(e, dir.x, dir.z, TURN, dt);
  },
};
