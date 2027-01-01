// The creatures as a group. A few times a second it gives each one a side to come from, so the pack closes
// around the player instead of arriving in a bunch, and it decides the mood of the whole pack:
//   push   the player is hurt or out of ammo: everybody in, faster and closer.
//   broken half of them fell at once: the rest run for cover, gather, and come back together.
// Nobody has to know about it: `chase`, `keepRange`, `breakAway` and `claimAttack` follow it by themselves.
import { Vector3 } from "three";
import { on } from "../core/events";
import { useView } from "../core/session";
import { clock } from "../core/system";
import { player } from "../player/player";
import { weaponById } from "../weapons/registry";
import { enemies } from "./enemies";
import { clearTaken, markTaken, pathCost, wantFlank } from "./nav";
import type { Enemy } from "./types";

const PLAN_EVERY = 0.4;
/** Further out than this it isn't in the fight yet. */
const REACH = 48;
/** Radians away from where the player looks: from here on it goes around, by a way of its own. */
const FLANK_FROM = 0.9;
/** Seconds of working around the player before it just goes in. */
const PATIENCE = 4;
const RUNNING = 5;
const WEAK_HEALTH = 38;
const DRY = 0.08;
/** Seconds into the run before the pack goes for a weak player. */
const NO_PUSH_BEFORE = 30;
const PUSH_FOR = 3;
/** So many falling within so long breaks the pack. */
const BREAK_DEATHS = 2;
const BREAK_WITHIN = 3.5;
const BREAK_FOR = 2.4;
const BREAK_AGAIN = 16;
const TOGETHER_FOR = 4;

export const squad = {
  /** Where the player has been looking or running to lately, as a bearing (see `bearing`). */
  front: 0,
  /** Creatures on their way around the player right now. */
  flanking: 0,
  /** Where the survivors of a broken pack gather. */
  rally: new Vector3(),
};
let planAt = 0;
let pushUntil = 0;
let brokenUntil = 0;
let breakAgainAt = 0;
let togetherUntil = 0;
let fallen: number[] = [];

export const pushing = () => clock.time < pushUntil;
export const broken = () => clock.time < brokenUntil;
/** Coming back after regrouping: all at the same time. */
export const together = () => clock.time < togetherUntil;

export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Which side of the player it is on, in world radians. */
export const bearing = (e: Enemy) => Math.atan2(e.pos.x - player.pos.x, e.pos.z - player.pos.z);
/** How far round the player it still has to go to its own side: + and - are the two ways (`memory.side`). */
export function offSide(e: Enemy) {
  const m = e.memory;
  // Shooters attack on their way round, so they never lose patience.
  if (m.slot === undefined || (!m.shooter && clock.time > m.goInAt)) return 0;
  // Behind somebody who runs away there is no going around: run after them. The ones ahead close the way.
  const { x, z } = player.vel;
  const pace = Math.hypot(x, z);
  if (pace > RUNNING && (e.pos.x - player.pos.x) * x + (e.pos.z - player.pos.z) * z < 0) return 0;
  return wrap(m.slot - bearing(e));
}
/** It had its chance to attack: it may take its time to find a new side. */
export const resetPatience = (e: Enemy) => void (e.memory.goInAt = clock.time + PATIENCE);

const grunt = (e: Enemy) => e.state !== "dying" && !e.passive && !e.def.flying && !e.def.rooted;

function playerWeak() {
  const v = useView.getState();
  if (v.health + v.armor * 0.5 < WEAK_HEALTH) return true;
  return v.weapons.length > 0 && v.weapons.every((w) => (v.ammo[w] ?? 0) < (weaponById(w)?.ammo.max ?? 0) * DRY);
}

/**
 * Even sides all around, handed out in the order the creatures already stand in, so no two of them ever
 * cross. The whole star can turn: of the ways that leave somebody where it is, the one with the least walking,
 * better still with a creature in the player's face.
 */
function giveSides(pack: Enemy[]) {
  const n = pack.length;
  const apart = (Math.PI * 2) / n;
  const order = pack.map((e) => ({ e, at: bearing(e), far: Math.max(0.6, Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z) / 12) })).sort((a, b) => a.at - b.at);
  let best = Infinity;
  let start = 0;
  for (const [j, stays] of order.entries()) {
    const from = stays.at - j * apart;
    let cost = 0;
    let face = Math.PI;
    for (const [i, { e, at, far }] of order.entries()) {
      const slot = from + i * apart;
      cost += Math.abs(wrap(slot - at)) * far;
      // Changing one's mind costs too, and slow heavies would rather hold the front.
      if (e.memory.slot !== undefined) cost += Math.abs(wrap(slot - e.memory.slot)) * 0.3;
      const ahead = Math.abs(wrap(slot - squad.front));
      if ((e.def.knockback ?? 1) < 0.3) cost += ahead * 0.3;
      face = Math.min(face, ahead);
    }
    cost += face * 0.6;
    if (cost >= best) continue;
    best = cost;
    start = from;
  }
  for (const [i, { e }] of order.entries()) {
    e.memory.slot = start + i * apart;
    e.memory.goInAt ??= clock.time + PATIENCE;
  }
}

/** Creatures that prowl in front of the player read `memory.side`: send them the way their side is. */
function steer(e: Enemy) {
  const m = e.memory;
  // It turned round by itself, so there is something in the way.
  if (m.side !== undefined && m.sentSide !== undefined && m.side !== m.sentSide) m.ownWayUntil = clock.time + 1.5;
  if (!(clock.time < m.ownWayUntil)) {
    const off = offSide(e);
    if (Math.abs(off) > 0.3) m.side = Math.sign(off);
  }
  m.sentSide = m.side;
}

/** Once per fixed step, before anybody thinks. */
export function stepSquad(dt: number) {
  // On the run, the way they run is the front: somebody has to stand in it.
  const { x, z } = player.vel;
  const running = Math.hypot(x, z) > RUNNING;
  const look = running ? Math.atan2(x, z) : Math.atan2(-Math.sin(player.yaw), -Math.cos(player.yaw));
  squad.front += wrap(look - squad.front) * (1 - Math.exp(-dt / (running ? 0.7 : 2)));
  if (clock.time < planAt) return;
  planAt = clock.time + PLAN_EVERY;

  if (clock.time > NO_PUSH_BEFORE && playerWeak()) pushUntil = clock.time + PUSH_FOR;
  const near = enemies.filter((e) => grunt(e) && Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z) < REACH);
  const pack = near.filter((e) => !e.def.swarm);
  for (const ring of [pack, near.filter((e) => e.def.swarm)]) {
    if (ring.length > 1) giveSides(ring);
    else for (const e of ring) delete e.memory.slot;
  }
  pack.forEach(steer);

  // The ones that go straight in use the short way; the rest look for another one.
  clearTaken();
  squad.flanking = 0;
  const trailing = near.filter((e) => running && (e.pos.x - player.pos.x) * x + (e.pos.z - player.pos.z) * z < 0).sort((a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos));
  for (const e of near) {
    const m = e.memory;
    // Every other one of those left behind stops trailing and cuts the player off further on.
    const cuts = trailing.indexOf(e) % 2 === 1;
    const round = m.slot !== undefined && (m.shooter || clock.time < m.goInAt) && Math.abs(wrap(m.slot - squad.front)) > FLANK_FROM;
    m.flank = +((round || cuts) && pathCost(e.pos) > 7);
    if (m.flank) squad.flanking++;
    else if (!e.def.swarm) markTaken(e.pos);
  }
  wantFlank(squad.flanking > 0);
}

on("enemy:died", ({ enemy }) => {
  const e = enemies.find((o) => o.id === enemy);
  if (!e || e.def.swarm || e.def.flying) return;
  const t = clock.time;
  fallen = fallen.filter((at) => t - at < BREAK_WITHIN);
  fallen.push(t);
  if (fallen.length < BREAK_DEATHS || t < breakAgainAt || pushing()) return;
  const left = enemies.filter((o) => grunt(o) && !o.def.swarm && o.pos.distanceTo(player.pos) < REACH);
  if (left.length < 2 || left.length > fallen.length * 2) return;
  brokenUntil = t + BREAK_FOR;
  togetherUntil = brokenUntil + TOGETHER_FOR;
  breakAgainAt = t + BREAK_AGAIN;
  fallen = [];
  // Around the one that is furthest from the player.
  const last = left.reduce((a, b) => (b.pos.distanceTo(player.pos) > a.pos.distanceTo(player.pos) ? b : a));
  squad.rally.copy(last.pos);
});
on("session:reset", () => {
  planAt = pushUntil = brokenUntil = breakAgainAt = togetherUntil = 0;
  fallen = [];
  squad.flanking = 0;
  squad.front = 0;
});
