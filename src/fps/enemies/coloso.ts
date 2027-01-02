// Coloso, the boss at the end of the Acropolis. Its hide shrugs shots off; the glowing points don't.
//   1. The brow opens whenever it attacks. Slams and walls of embers.
//   2. The brow stays open, the heart opens when it attacks. Double rings, and crías.
//   3. Everything is open, it hurries, and fire rains.
// Between phases it is stunned with everything open.
import { Vector3 } from "three";
import { emit } from "../core/events";
import { spawnProjectile } from "../core/projectiles";
import { clock } from "../core/system";
import { player, PLAYER_FEET } from "../player/player";
import { setAction } from "./enemies";
import { summon } from "./invocador";
import { lob } from "./lob";
import { chase, face, look } from "./senses";
import { embers, shock } from "./shock";
import type { Enemy, EnemyDef } from "./types";

const HIDE = 0.35;
const SLAM_RANGE = 10;
const SLAM_RADIUS = 9;
/** By number in `memory.move`; `memory.windup` is how long the current one takes. The model reads both. */
const MOVES = [
  { name: "slam", windup: 1.35 },
  { name: "wave", windup: 1.1 },
  { name: "rain", windup: 1.35 },
  { name: "summon", windup: 1.35 },
];
const STUN = 3.5;
/** Metres from one footfall to the next. */
const PACE = 1.5;
const PHASE_AT = [1, 0.67, 0.34];
const from = new Vector3();
const vel = new Vector3();

/** A low wall of embers towards the player: jump it, or outrun its edge. */
function wave(e: Enemy, width: number) {
  const fx = -Math.sin(e.yaw);
  const fz = -Math.cos(e.yaw);
  for (let i = -width; i <= width; i++) {
    from.set(e.pos.x + fx * 4 - fz * i * 1.1, e.pos.y + 0.45, e.pos.z + fz * 4 + fx * i * 1.1);
    vel.set(fx, 0, fz).multiplyScalar(17);
    spawnProjectile({ kind: "coloso", owner: "enemy", pos: from, vel, damage: 14, cause: "coloso", radius: 0.35, life: 2.2 });
  }
}

/** One under the player, the rest around: standing still is the worst place. */
function rain(e: Enemy, count: number) {
  from.copy(e.pos).setY(e.pos.y + e.def.height + 0.5);
  const turn = Math.random() * Math.PI * 2;
  for (let i = 0; i < count; i++) {
    const a = turn + (i / (count - 1)) * Math.PI * 2;
    const r = i ? 6 : 0;
    lob(e, from, player.pos.x + player.vel.x * 0.4 + Math.cos(a) * r, player.pos.y - PLAYER_FEET, player.pos.z + player.vel.z * 0.4 + Math.sin(a) * r, 1.5 + i * 0.12, 20, 3.2);
  }
}

function strike(e: Enemy) {
  const m = e.memory;
  emit("enemy:attack", { enemy: e.id, kind: e.def.kind, pos: e.pos, attack: MOVES[m.move].name });
  if (m.move === 0) {
    shock(e, SLAM_RADIUS, 38);
    embers(e, 22, SLAM_RADIUS * 0.8, 13, 12, 1.4);
    m.echoAt = e.phase > 1 ? clock.time + 0.55 : Infinity;
  } else if (m.move === 1) wave(e, e.phase > 2 ? 7 : 5);
  else if (m.move === 2) rain(e, e.phase > 2 ? 7 : 5);
  else summon(e, 4, 5);
}

/** Never the same twice in a row; the slam only when it reaches. */
function choose(e: Enemy, dist: number) {
  const last = e.memory.move;
  if (dist < SLAM_RANGE && last !== 0) return 0;
  const options = [1];
  if (e.phase > 1) options.push(3);
  if (e.phase > 2) options.push(2, 2);
  const fresh = options.filter((o) => o !== last);
  return fresh.length ? fresh[Math.floor(Math.random() * fresh.length)] : dist < SLAM_RANGE ? 0 : 1;
}

export const coloso: EnemyDef = {
  kind: "coloso",
  maxHealth: 3600,
  radius: 2.16,
  height: 6.9,
  weak: [
    { at: [0, 5.42, -1.44], radius: 0.82, times: 1.5 }, // brow
    { at: [0, 3.5, -1.61], radius: 0.88, times: 1.5 }, // heart
  ],
  guard: () => HIDE,
  knockback: 0,
  rooted: true,
  staggerBelow: 350,
  staggerTime: 6,
  spawnTime: 2,
  dyingTime: 2.5,
  think(e, dt) {
    const m = e.memory;
    const { dist, rise, dir } = look(e);
    const quick = e.phase > 2 ? 1.35 : 1;

    const next = PHASE_AT[e.phase];
    if (next && e.health < e.def.maxHealth * next) {
      e.phase++;
      m.echoAt = Infinity;
      setAction(e, "stunned");
      emit("enemy:phase", { enemy: e.id, kind: e.def.kind, pos: e.pos, phase: e.phase });
    }
    const stunned = e.action === "stunned";
    const busy = e.action === "windup" || e.action === "attack";
    e.exposed[0] = stunned || busy || e.phase > 1;
    e.exposed[1] = stunned || (busy && e.phase > 1) || e.phase > 2;

    if (stunned) {
      if (e.actionTime < STUN) return;
      summon(e, 4, 5);
      m.nextAt = clock.time + 1;
      return setAction(e, "move");
    }
    if (clock.time >= m.echoAt) {
      m.echoAt = Infinity;
      embers(e, 22, SLAM_RADIUS * 0.5, 13, 12, 1.5);
    }
    if (e.action === "windup") {
      if (e.actionTime < 0.6) face(e, dir.x, dir.z, 1.8 * quick, dt);
      if (e.actionTime < m.windup) return;
      strike(e);
      return setAction(e, "attack");
    }
    if (e.action === "attack") {
      if (e.actionTime < 0.7) return;
      m.restUntil = clock.time + 1 / quick;
      m.nextAt = clock.time + 1.9 / quick;
      return setAction(e, "idle");
    }
    if (clock.time < m.restUntil) return;
    if (!(clock.time < m.nextAt) && e.grounded && dist < 45) {
      m.move = choose(e, Math.abs(rise) < 4 ? dist : 99);
      m.windup = MOVES[m.move].windup / quick;
      return setAction(e, "windup");
    }
    if (dist < 5) {
      setAction(e, "idle");
      return face(e, dir.x, dir.z, 1.8 * quick, dt);
    }
    chase(e, 4 * quick, 2 * quick, dt);
    m.walked = (m.walked ?? 0) + Math.hypot(e.vel.x, e.vel.z) * dt;
    if (m.walked < PACE || !e.grounded) return;
    m.walked = 0;
    emit("enemy:step", { enemy: e.id, kind: e.def.kind, pos: e.pos, weight: 0.8 });
  },
};
