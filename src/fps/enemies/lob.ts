// Arcing shots that burst where they land.
import { Vector3 } from "three";
import { emit } from "../core/events";
import { groundY } from "../core/physics";
import { spawnProjectile } from "../core/projectiles";
import type { Enemy } from "./types";

const GRAVITY = 16;
const at = new Vector3();
const vel = new Vector3();

/** Throw from `from` to the ground near (x, y, z); it lands after `time` seconds. */
export function lob(e: Enemy, from: Vector3, x: number, y: number, z: number, time: number, damage: number, radius: number) {
  at.set(x, groundY(x, z, y + 3) ?? y, z);
  vel.copy(at).sub(from).divideScalar(time);
  vel.y += (GRAVITY * time) / 2;
  spawnProjectile({
    kind: e.def.kind,
    owner: "enemy",
    pos: from,
    vel,
    damage,
    cause: e.def.kind,
    radius: 0.35,
    gravity: GRAVITY,
    life: time + 2,
    splash: { radius, damage },
  });
  emit("enemy:lobbed", { enemy: e.id, kind: e.def.kind, point: at, radius, time });
}
