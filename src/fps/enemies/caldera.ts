// Caldera, the heavy: walks you down and slams the ground. The shock hugs the floor, and a ring of
// embers rolls on outwards: jump it, or be somewhere else.
import { Vector3 } from "three";
import { emit } from "../core/events";
import { spawnProjectile } from "../core/projectiles";
import { clock } from "../core/system";
import { hurtPlayer } from "../player/player";
import { claimAttack } from "./director";
import { setAction } from "./enemies";
import { chase, face, look } from "./senses";
import type { Enemy, EnemyDef } from "./types";

const SPEED = 3.4;
/** Far away it strides, so it doesn't drop out of the fight. */
const STRIDE = 6;
const WINDUP = 0.92;
const SLAM_RADIUS = 5.5;
const SLAM_DAMAGE = 34;
/** Feet higher than this over the ground are out of the shock. */
const SHOCK_HEIGHT = 0.9;
const EMBERS = 14;
const EMBER_SPEED = 12;
const point = new Vector3();
const out = new Vector3();

function slam(e: Enemy, dist: number, rise: number) {
  emit("enemy:attack", { enemy: e.id, kind: e.def.kind, pos: e.pos, attack: "slam" });
  point.copy(e.pos).setY(e.pos.y + 0.3);
  emit("explosion", { point, radius: SLAM_RADIUS });
  const body = dist < e.def.radius + 1 && rise < e.def.height;
  if (body || (dist < SLAM_RADIUS && rise > -1.5 && rise < SHOCK_HEIGHT)) hurtPlayer(SLAM_DAMAGE * (1 - (dist / SLAM_RADIUS) * 0.5), e.pos);
  for (let i = 0; i < EMBERS; i++) {
    const a = e.yaw + ((i + 0.5) / EMBERS) * Math.PI * 2;
    out.set(Math.sin(a), 0, Math.cos(a));
    point.copy(e.pos).addScaledVector(out, SLAM_RADIUS * 0.8).setY(e.pos.y + 0.45);
    spawnProjectile({ kind: "caldera", owner: "enemy", pos: point, vel: out.multiplyScalar(EMBER_SPEED), damage: 10, cause: "caldera", radius: 0.3, life: 0.9 });
  }
}

export const caldera: EnemyDef = {
  kind: "caldera",
  maxHealth: 700,
  radius: 1.12,
  height: 2.88,
  weak: { at: [0, 1.42, -0.77], radius: 0.45, times: 1.75 },
  knockback: 0.1,
  staggerBelow: 170,
  staggerTime: 4,
  spawnTime: 1,
  dyingTime: 1,
  think(e, dt) {
    const m = e.memory;
    const { dist, rise, clear, dir } = look(e);
    if (e.action === "windup") {
      if (e.actionTime < 0.5) face(e, dir.x, dir.z, 2.5, dt);
      if (e.actionTime < WINDUP) return;
      slam(e, dist, rise);
      return setAction(e, "attack");
    }
    if (e.action === "attack") {
      if (e.actionTime < 0.5) return;
      m.restUntil = clock.time + 0.8;
      m.nextAt = clock.time + 2.2;
      return setAction(e, "idle");
    }
    if (clock.time < m.restUntil) return;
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
