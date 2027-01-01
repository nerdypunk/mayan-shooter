// Who may attack right now. The rest keep moving, so a crowd stays readable.
import { on } from "../core/events";
import { clock } from "../core/system";
import { player } from "../player/player";
import { enemies } from "./enemies";
import { bearing, broken, pushing, resetPatience, squad, together, wrap } from "./squad";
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
/** Two don't jump in from the same side at once, unless one has asked for this long. */
const SAME_SIDE = 0.4;
const ASKED_LONG = 0.3;
const TOUCHES: AttackPool[] = ["close", "ambush", "slam"];

let pressure = 0;
/** 0 in the first arena; each point lets one more enemy attack at once. */
export const setPressure = (n: number) => void (pressure = n);

const readyAt: Record<AttackPool, number> = { close: 0, shot: 0, dive: 0, slam: 0, lob: 0, ambush: 0, swarm: 0 };
/** So much damage in so short a time, and nobody new attacks for a moment: no crowd kills in one burst. */
const BURST = 34;
const BURST_FADE = 1.1;
const RESPITE = 0.9;
/** The first seconds of a run hold back, so nobody falls before they have their hands on the keys. */
const OPENING = 45;
const opening = () => Math.max(0, 1 - clock.time / OPENING);
let burst = 0;
let burstAt = 0;
let quietUntil = 0;
on("player:hurt", ({ amount }) => {
  burst = burst * Math.exp(-(clock.time - burstAt) / BURST_FADE) + amount;
  burstAt = clock.time;
  if (burst < BURST * (1 - 0.5 * opening())) return;
  burst = 0;
  quietUntil = clock.time + (pushing() ? RESPITE * 0.5 : RESPITE) * (1 + 3 * opening());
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
  const m = e.memory;
  const touches = TOUCHES.includes(pool);
  // A broken pack gathers first; whoever shoots covers it.
  if (broken() && touches && !e.def.rooted && (e.def.knockback ?? 1) > 0.3) return false;
  if (!(clock.time - m.askedLast < 0.5)) m.askedAt = clock.time;
  m.askedLast = clock.time;
  const eager = pushing() || together();
  const side = bearing(e);
  let same = 0;
  let all = 0;
  for (const o of enemies) {
    if (o === e || !attacking(o)) continue;
    if (!o.def.swarm) all++;
    if (o.memory.pool === index) same++;
    if (touches && TOUCHES.includes(NAMES[o.memory.pool]) && Math.abs(wrap(bearing(o) - side)) < SAME_SIDE && clock.time - m.askedAt < ASKED_LONG) return false;
  }
  // From behind only a few.
  const seen = (e.pos.x - player.pos.x) * -Math.sin(player.yaw) + (e.pos.z - player.pos.z) * -Math.cos(player.yaw) > 0;
  const room = pool === "close" || pool === "shot" || pool === "swarm" ? pressure + +eager : 0;
  // Small bites don't take anybody's turn.
  if (pool !== "swarm" && all >= (seen ? TOTAL + pressure : (opening() ? 1 : 2) + +eager + +(pressure > 1))) return false;
  if (same >= POOLS[pool].limit + room) return false;
  m.pool = index;
  m.askedLast = -1;
  resetPatience(e);
  // Shooters keep the player busy while the others go around.
  const covering = squad.flanking > 0 && (pool === "shot" || pool === "lob");
  readyAt[pool] = clock.time + POOLS[pool].gap * (eager || covering ? 0.65 : 1);
  return true;
}
