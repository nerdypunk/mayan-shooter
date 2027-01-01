// What the dead leave behind. How they died decides it: finishers feed health, the tool feeds ammo.
import { isMarked } from "../weapons/tool";
import { Vector3 } from "three";
import { on } from "../core/events";
import { groundY } from "../core/physics";
import { useView } from "../core/session";
import { dropPickup, type PickupKind } from "../pickups/pickups";
import { enemies } from "./enemies";

/** `Damage.cause` of the melee finisher and of the ammo tool (weapons lane). */
export const FINISHER_CAUSE = "finisher";
export const TOOL_CAUSE = "tool";

const LIFE = 16;
const HEALTH_ORB = 5;
const AMMO_ORB = 0.05;
const LOW_HEALTH = 35;
let scarcity = 0;
/** 0 = every kill leaves something, 1 = almost none do. Finishers and the tool always pay, up to half less. */
export const setScarcity = (n: number) => void (scarcity = n);
const at = new Vector3();

function scatter(kind: PickupKind, amount: number, count: number, pos: Vector3, radius: number) {
  const turn = Math.random() * Math.PI * 2;
  for (let i = 0; i < count; i++) {
    const a = turn + (i / count) * Math.PI * 2;
    const r = count > 1 ? radius * (0.7 + Math.random() * 0.5) : 0;
    at.set(pos.x + Math.cos(a) * r, pos.y, pos.z + Math.sin(a) * r);
    // Never inside a wall or off a ledge: back to the middle if the ground there is far off.
    let y = groundY(at.x, at.z, pos.y + 1);
    if (y === null || Math.abs(y - pos.y) > 1.5) {
      at.copy(pos);
      y = groundY(pos.x, pos.z, pos.y + 1) ?? pos.y;
    }
    at.y = y;
    dropPickup(kind, amount, at, LIFE);
  }
}

let kills = 0;
let small = 0;
let owed = 0;
on("session:reset", () => void (kills = small = owed = scarcity = 0));
on("enemy:died", ({ enemy, pos, cause }) => {
  const e = enemies.find((x) => x.id === enemy);
  if (!e || e.passive) return;
  const { def } = e;
  // The ammo tool pays for its own kills and for anything it marked.
  const tooled = cause === TOOL_CAUSE || isMarked(enemy);
  // Crías come by the dozen: one in six leaves something, and the called ones never do.
  if (def.swarm) {
    if (e.memory.summoned || ++small % 6) return;
    return scatter(tooled ? "ammo" : "health", tooled ? AMMO_ORB : HEALTH_ORB, 1, pos, 0);
  }
  const pay = (n: number) => Math.ceil(n * (1 - scarcity / 2));
  if (cause === FINISHER_CAUSE) return scatter("health", HEALTH_ORB, pay(Math.min(10, Math.max(4, Math.round(def.maxHealth / 30)))), pos, 1.1);
  if (tooled) return scatter("ammo", AMMO_ORB, pay(def.maxHealth > 300 ? 10 : 6), pos, 1.1);
  owed += 1 - scarcity * 0.85;
  if (owed < 1) return;
  owed--;
  const health = useView.getState().health < LOW_HEALTH || ++kills % 2 === 0;
  scatter(health ? "health" : "ammo", health ? HEALTH_ORB : AMMO_ORB, 1, pos, 0);
});
