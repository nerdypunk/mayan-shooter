// Invocador, the summoner: weak, shy, and it never stops calling crías. Kill it first.
import { Vector3 } from "three";
import { emit } from "../core/events";
import { clock } from "../core/system";
import { enemies, setAction, spawnEnemy } from "./enemies";
import { navHeight } from "./nav";
import { chase, face, keepRange, look } from "./senses";
import type { Enemy, EnemyDef } from "./types";

const SPEED = 5.5;
const WINDUP = 1.25;
const NEAR = 14;
const FAR = 24;
const EVERY = 6;
const LITTER = 2;
/** No more calling while this many crías live, or this many creatures in all. */
const MAX_CRIAS = 4;
const MAX_ALL = 18;
const at = new Vector3();

/** Calls `count` crías around it, as far as there is room. */
export function summon(e: Enemy, count: number, radius: number) {
  const alive = enemies.filter((o) => o.state !== "dying" && !o.passive);
  const room = Math.min(count, MAX_CRIAS - alive.filter((o) => o.def.kind === "cria").length, MAX_ALL - alive.length);
  for (let i = 0; i < room; i++) {
    const a = e.yaw + ((i + 0.5) / count) * Math.PI * 2;
    at.set(e.pos.x + Math.sin(a) * radius, 0, e.pos.z + Math.cos(a) * radius);
    // Against a wall, they come out of its own feet.
    const y = navHeight(at.x, at.z);
    if (y === null || Math.abs(y - e.pos.y) > 1.5) at.copy(e.pos);
    spawnEnemy("cria", at.x, e.pos.y + 1.5, at.z, { arena: e.arena ?? undefined, yaw: e.yaw }).memory.summoned = 1;
  }
  return Math.max(0, room);
}

export const invocador: EnemyDef = {
  kind: "invocador",
  maxHealth: 90,
  radius: 0.52,
  height: 2.38,
  weak: [{ at: [0, 1.51, -0.39], radius: 0.36, times: 2 }],
  staggerBelow: 0,
  staggerTime: 0,
  spawnTime: 0.8,
  dyingTime: 1.7,
  think(e, dt) {
    const m = e.memory;
    const { dist, clear, dir } = look(e);
    m.nextAt ??= clock.time + 1;
    if (e.action === "windup") {
      face(e, dir.x, dir.z, 4, dt);
      if (e.actionTime < WINDUP) return;
      setAction(e, "attack");
      if (summon(e, LITTER, 1.8)) emit("enemy:attack", { enemy: e.id, kind: e.def.kind, pos: e.pos, attack: "summon" });
      return;
    }
    if (e.action === "attack") {
      if (e.actionTime < 0.6) return;
      m.nextAt = clock.time + EVERY;
      return setAction(e, "idle");
    }
    if (dist > FAR + 8 || (!clear && dist > NEAR)) return chase(e, SPEED, 8, dt);
    // No turn needed: the call itself hurts nobody, and it is the moment to shoot it.
    if (e.grounded && clock.time > m.nextAt && dist > 5) return setAction(e, "windup");
    keepRange(e, NEAR, FAR, SPEED, dt);
  },
};
