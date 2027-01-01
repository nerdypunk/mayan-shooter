// Caldera, the heavy: walks you down and slams the ground. The shock hugs the floor, and a ring of
// embers rolls on outwards: jump it, or be somewhere else.
import { emit } from "../core/events";
import { clock } from "../core/system";
import { claimAttack } from "./director";
import { setAction } from "./enemies";
import { breakAway, chase, face, look } from "./senses";
import { embers, shock } from "./shock";
import type { EnemyDef } from "./types";

const SPEED = 5.2;
/** Far away it strides, so it doesn't drop out of the fight. */
const STRIDE = 6;
const WINDUP = 0.92;
const SLAM_RADIUS = 5.5;
const SLAM_DAMAGE = 34;

export const caldera: EnemyDef = {
  kind: "caldera",
  maxHealth: 380,
  radius: 1.12,
  height: 2.88,
  weak: [{ at: [0, 1.42, -0.77], radius: 0.45, times: 1.75 }],
  knockback: 0.1,
  staggerBelow: 170,
  staggerTime: 4,
  spawnTime: 1,
  dyingTime: 1.7,
  think(e, dt) {
    const m = e.memory;
    const { dist, rise, clear, dir } = look(e);
    if (e.action === "windup") {
      if (e.actionTime < 0.5) face(e, dir.x, dir.z, 2.5, dt);
      if (e.actionTime < WINDUP) return;
      emit("enemy:attack", { enemy: e.id, kind: e.def.kind, pos: e.pos, attack: "slam" });
      shock(e, SLAM_RADIUS, SLAM_DAMAGE);
      embers(e, 14, SLAM_RADIUS * 0.8, 12, 10, 0.9);
      return setAction(e, "attack");
    }
    if (e.action === "attack") {
      if (e.actionTime < 0.5) return;
      m.restUntil = clock.time + 0.5;
      m.nextAt = clock.time + 1.3;
      return setAction(e, "idle");
    }
    if (clock.time < m.restUntil) return;
    if (breakAway(e, SPEED, 3.5, dt)) return;
    // Point blank as soon as it can; from further off the embers do the reaching.
    const ready = e.grounded && Math.abs(rise) < 3 && (dist < 4 || (dist < 10 && clear && !(clock.time < m.nextAt)));
    if (ready && claimAttack(e, "slam")) return setAction(e, "windup");
    if (dist < 2.2 && Math.abs(rise) < 2) {
      setAction(e, "idle");
      return face(e, dir.x, dir.z, 2.5, dt);
    }
    chase(e, dist > 16 ? STRIDE : SPEED, 3.5, dt);
  },
};
