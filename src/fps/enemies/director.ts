// Who may attack right now. The rest keep moving, so a crowd stays readable.
import { on } from "../core/events";
import { clock } from "../core/system";
import { player } from "../player/player";
import { enemies } from "./enemies";
import type { Enemy } from "./types";

const POOLS = {
  /** `limit` at once, and `gap` seconds between two starts. */
  close: { limit: 3, gap: 0.25 },
  shot: { limit: 2, gap: 0.5 },
  dive: { limit: 1, gap: 0.6 },
  slam: { limit: 1, gap: 0.7 },
  lob: { limit: 1, gap: 0.8 },
  ambush: { limit: 2, gap: 0.8 },
  swarm: { limit: 3, gap: 0.25 },
};
export type AttackPool = keyof typeof POOLS;
const NAMES = Object.keys(POOLS) as AttackPool[];
const TOTAL = 5;

let pressure = 0;
/** 0 in the first arena; each point lets one more enemy attack at once. */
export const setPressure = (n: number) => void (pressure = n);

const readyAt: Record<AttackPool, number> = { close: 0, shot: 0, dive: 0, slam: 0, lob: 0, ambush: 0, swarm: 0 };
/** So much damage in so short a time, and nobody new attacks for a moment: no crowd kills in one burst. */
const BURST = 34;
const BURST_FADE = 1.1;
const RESPITE = 0.9;
let burst = 0;
let burstAt = 0;
let quietUntil = 0;
on("player:hurt", ({ amount }) => {
  burst = burst * Math.exp(-(clock.time - burstAt) / BURST_FADE) + amount;
  burstAt = clock.time;
  if (burst < BURST) return;
  burst = 0;
  quietUntil = clock.time + RESPITE;
});
on("session:reset", () => {
  burst = burstAt = quietUntil = 0;
  for (const n of NAMES) readyAt[n] = 0;
});

const attacking = (e: Enemy) => e.state === "active" && (e.action === "windup" || e.action === "attack");

/** Ask before every wind-up. A claim ends by itself when the attack does, or the enemy falls. */
export function claimAttack(e: Enemy, pool: AttackPool) {
  if (clock.time < readyAt[pool] || clock.time < quietUntil) return false;
  const index = NAMES.indexOf(pool);
  let same = 0;
  let all = 0;
  for (const o of enemies) {
    if (o === e || !attacking(o)) continue;
    if (!o.def.swarm) all++;
    if (o.memory.pool === index) same++;
  }
  // From behind, one at a time.
  const seen = (e.pos.x - player.pos.x) * -Math.sin(player.yaw) + (e.pos.z - player.pos.z) * -Math.cos(player.yaw) > 0;
  const room = pool === "close" || pool === "shot" || pool === "swarm" ? pressure : 0;
  // Small bites don't take anybody's turn.
  if (pool !== "swarm" && all >= (seen ? TOTAL + pressure : 1)) return false;
  if (same >= POOLS[pool].limit + room) return false;
  e.memory.pool = index;
  readyAt[pool] = clock.time + POOLS[pool].gap;
  return true;
}
