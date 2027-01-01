// Shotgun. Under seven metres one pull kills or breaks anything but a boss; past that it fades fast.
import type { Vector3 } from "three";
import { hitscan, spread } from "../core/combat";
import { emit, on } from "../core/events";
import { ENEMY_GROUPS, groundY, raycast } from "../core/physics";
import { clock } from "../core/system";
import { enemies, enemyRules } from "../enemies/enemies";
import type { Enemy } from "../enemies/types";
import { player } from "../player/player";
import type { WeaponDef } from "./types";

declare module "../core/events" {
  interface GameEvents {
    /** One pellet hit something that isn't alive, `distance` metres away. */
    "jaguar:scar": { point: Vector3; normal: Vector3; distance: number };
  }
}

/** A tight core that lands on the sight, and a ring of stray shot around it (radians). */
const CORE = { pellets: 7, angle: 0.042 };
const RING = { pellets: 9, angle: 0.085 };
/** Damage and push (m/s) per pellet: full up to `near` metres, down to the lowest at `far`. */
const NEAR = 7;
const FAR = 14;
const DAMAGE = [16, 5];
const PUSH = [3.4, 1];
const fade = ([full, low]: number[]) => (distance: number) =>
  full + (low - full) * Math.min(1, Math.max(0, (distance - NEAR) / (FAR - NEAR)));
const damage = fade(DAMAGE);
const push = fade(PUSH);

/** A close kill holds every creature still this long (s): the blow is felt before the body goes. */
const HIT_STOP = 0.075;
/** Speed a body leaves with when it dies right in front (m/s). It slows down like a dragged weight. */
const THROW = 15;
const DRAG = 5;
let stopUntil = -1;
const thrown: { body: Enemy; x: number; z: number; speed: number; fall: number }[] = [];

on("session:reset", () => {
  stopUntil = -1;
  thrown.length = 0;
});
on("enemy:died", ({ enemy, cause }) => {
  if (cause !== "jaguar") return;
  const body = enemies.find((e) => e.id === enemy);
  if (!body) return;
  const x = body.pos.x - player.pos.x;
  const z = body.pos.z - player.pos.z;
  const reach = Math.hypot(x, z) || 1;
  if (reach < NEAR && !body.def.swarm) stopUntil = clock.time + HIT_STOP;
  const speed = THROW * (body.def.knockback ?? 1) * Math.min(1, NEAR / reach) ** 2;
  if (speed > 1) thrown.push({ body, x: x / reach, z: z / reach, speed, fall: 0 });
});

/** The manager leaves the dead where they fell, so the blast carries them: into walls, off ledges. */
function carry(dt: number) {
  for (let i = thrown.length - 1; i >= 0; i--) {
    const t = thrown[i];
    const { pos, def } = t.body;
    if (t.speed < 0.4 || !enemies.includes(t.body)) {
      thrown.splice(i, 1);
      continue;
    }
    const step = t.speed * dt;
    const way = pos.clone().set(t.x, 0, t.z);
    const wall = raycast(pos.clone().setY(pos.y + def.height / 2), way, step + def.radius);
    if (wall) t.speed = 0;
    else pos.addScaledVector(way, step);
    t.speed *= Math.exp(-DRAG * dt);
    if (def.flying) continue;
    const floor = groundY(pos.x, pos.z, pos.y + 0.6) ?? pos.y;
    t.fall = pos.y > floor + 0.02 ? t.fall + 25 * dt : 0;
    pos.y = Math.max(floor, pos.y - t.fall * dt);
  }
}

export const jaguar: WeaponDef = {
  id: "jaguar",
  name: { es: "Jaguar", en: "Jaguar" },
  slot: 1,
  automatic: true,
  interval: 0.85,
  clickBuffer: 0.7,
  swapWhenEmpty: true,
  ammo: { start: 24, max: 40, perShot: 1 },
  kick: { back: 0.14, roll: 0.035 },
  step({ dt }) {
    // Powers set the pace of time again at the end of every step, so this only lasts as long as the stop.
    if (clock.time < stopUntil) enemyRules.time *= 0.04;
    else carry(dt);
  },
  fire({ origin, dir, muzzle }) {
    for (const { pellets, angle } of [CORE, RING])
      for (let i = 0; i < pellets; i++) {
        const hit = hitscan({ origin, dir: spread(dir, angle), range: 60, damage, cause: "jaguar", knockback: push, traceFrom: muzzle });
        if (hit && hit.collider.collisionGroups() !== ENEMY_GROUPS) emit("jaguar:scar", hit);
      }
  },
};
