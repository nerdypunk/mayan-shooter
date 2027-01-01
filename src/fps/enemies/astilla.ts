// Astilla, the ranged one: keeps its distance, strafes, and throws three shards. Push it, or keep moving.
import { Vector3 } from "three";
import { emit } from "../core/events";
import { spawnProjectile } from "../core/projectiles";
import { clock } from "../core/system";
import { player } from "../player/player";
import { claimAttack } from "./director";
import { setAction } from "./enemies";
import { chase, eyeOf, face, keepRange, look } from "./senses";
import type { Enemy, EnemyDef } from "./types";

const SPEED = 6.5;
const WINDUP = 0.7;
const SHOTS = 3;
const SHOT_GAP = 0.16;
const SHOT_SPEED = 20;
const DAMAGE = 9;
const NEAR = 9;
const FAR = 18;
const from = new Vector3();
const vel = new Vector3();

function shoot(e: Enemy, n: number) {
  eyeOf(e, from);
  from.x -= Math.sin(e.yaw) * 0.6;
  from.z -= Math.cos(e.yaw) * 0.6;
  // The first shard goes to where the player is, the others lead a little: changing direction beats all three.
  const lead = (from.distanceTo(player.pos) / SHOT_SPEED) * n * 0.35;
  vel.copy(player.pos);
  vel.x += player.vel.x * lead;
  vel.z += player.vel.z * lead;
  vel.sub(from).normalize().multiplyScalar(SHOT_SPEED);
  spawnProjectile({ kind: "astilla", owner: "enemy", pos: from, vel, damage: DAMAGE, cause: "astilla", radius: 0.2, life: 4 });
  emit("enemy:attack", { enemy: e.id, kind: e.def.kind, pos: e.pos, attack: "shard" });
}

export const astilla: EnemyDef = {
  kind: "astilla",
  maxHealth: 120,
  radius: 0.48,
  height: 2.12,
  weak: [{ at: [0, 1.75, -0.32], radius: 0.31, times: 2 }],
  staggerBelow: 40,
  staggerTime: 3,
  spawnTime: 0.7,
  dyingTime: 1.7,
  think(e, dt) {
    const m = e.memory;
    const { dist, clear, dir } = look(e);
    m.nextAt ??= clock.time + 0.6 + Math.random();
    if (e.action === "windup") {
      face(e, dir.x, dir.z, 8, dt);
      if (e.actionTime < WINDUP) return;
      m.shots = 0;
      return setAction(e, "attack");
    }
    if (e.action === "attack") {
      face(e, dir.x, dir.z, 5, dt);
      if (m.shots < SHOTS && e.actionTime >= m.shots * SHOT_GAP) shoot(e, m.shots++);
      if (e.actionTime < SHOTS * SHOT_GAP + 0.25) return;
      m.nextAt = clock.time + 0.9 + Math.random() * 0.8;
      return setAction(e, "idle");
    }
    if (!clear || dist > FAR + 6) return chase(e, SPEED, 8, dt);
    if (e.grounded && clock.time > m.nextAt && claimAttack(e, "shot")) return setAction(e, "windup");
    keepRange(e, NEAR, FAR, SPEED, dt);
  },
};
