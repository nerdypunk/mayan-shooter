// Short missions inside some waves: something else to do than running to the next sun. One at a time, never
// needed, always well paid. Missing one costs nothing but the reward.
//   hunt    a marked beast that runs away: kill it before it gets away
//   brazier light a brazier and keep close to it for HOLD seconds while they come for the fire
//   totems  three bone totems that raise creatures until they are broken
//   ritual  two guards, then the priest they protect, before the rite ends
// Everything happens at a place of arenas/places.ts close to the player. encounters.ts only calls stepMissions.
import type { Collider, World } from "@dimforge/rapier3d-compat";
import { interactionGroups } from "@react-three/rapier";
import { Vector3 } from "three";
import { create } from "zustand";
import { DEV_TOOLS } from "../../config";
import { PLACES } from "../arenas/places";
import { registerDamageable, unregisterDamageable } from "../core/combat";
import { emit, on } from "../core/events";
import { groundY } from "../core/physics";
import { useView } from "../core/session";
import { clock, phys } from "../core/system";
import { dismiss, enemies, setAction, spawnEnemy } from "../enemies/enemies";
import { clearWalk, navHeight, pathCost, reachablePoint } from "../enemies/nav";
import { ENEMIES } from "../enemies/registry";
import { face, look } from "../enemies/senses";
import type { Enemy, EnemyDef } from "../enemies/types";
import { dropPickup } from "../pickups/pickups";
import type { PowerKind } from "../pickups/powers";
import { player, PLAYER_FEET } from "../player/player";
import { arrive, findSpot } from "./spawner";
import { setSurvival, useSurvival } from "./survival";

export type MissionKind = "hunt" | "brazier" | "totems" | "ritual";
export const MISSION_KINDS: MissionKind[] = ["hunt", "brazier", "totems", "ritual"];

declare module "../core/events" {
  interface GameEvents {
    "mission:started": { kind: MissionKind; pos: Vector3 };
    "mission:ended": { kind: MissionKind; pos: Vector3; won: boolean };
    /** The brazier caught fire. */
    "mission:lit": { pos: Vector3 };
    /** A totem raised something at `pos`. */
    "mission:raised": { pos: Vector3 };
    /** A totem broke. */
    "mission:broken": { pos: Vector3 };
  }
}

/** Seconds to do it in; for the brazier, to get there and light it. */
const TIME: Record<MissionKind, number> = { hunt: 45, brazier: 40, totems: 60, ritual: 38 };
const PAYS: Record<MissionKind, PowerKind> = { hunt: "jaguar", brazier: "jade", totems: "blacksun", ritual: "eclipse" };
export const HOLD = 20;
export const HOLD_RADIUS = 9;
const LIGHT_REACH = 3.2;
/** Away from it, the fire lasts this long. */
const BURNS_ALONE = 5;
const TOTEM_HEALTH = 300;
const TOTEM = { radius: 0.5, height: 2.8 };
const RAISE_EVERY = 7;
const RAISED_MOST = 4;
const CROWD_MOST = 26;
/** Further than this from the player a totem doesn't raise anything, so they are put well within it. */
const RAISE_REACH = 45;
const TOTEMS_WITHIN = 32;
/** How far its place may be, in steps of walking. */
const NEAR = 16;
const FAR = 70;
/** The wave gets going first. */
const AFTER_WAVE = 6;
const CHANCE = 0.65;
/** How long the last word stays on screen. */
const EPILOGUE = 3.5;

export interface Totem {
  id: number;
  pos: Vector3;
  health: number;
  hurtAt: number;
  raiseAt: number;
  collider: Collider;
}
export interface Mission {
  id: number;
  kind: MissionKind;
  phase: "active" | "won" | "lost";
  /** Where it happens, on the ground. Follows the beast in a hunt. */
  pos: Vector3;
  bornAt: number;
  endsAt: number;
  /** clock.time when it was won or lost. */
  overAt: number;
  /** Brazier: lit, how alive the fire is (0..1), and the seconds held. */
  lit: boolean;
  heat: number;
  held: number;
  totems: Totem[];
  /** The beast of a hunt, or the priest. */
  target: Enemy | null;
  guards: Enemy[];
}

/** Changed in place every step; `useMission` tells when to draw again. */
export let mission: Mission | null = null;
export const useMission = create<{ id: number; kind: MissionKind | null; phase: Mission["phase"]; lit: boolean; guarded: boolean; count: string }>(() => ({ id: 0, kind: null, phase: "active", lit: false, guarded: false, count: "" }));

let nextId = 1;
let bag: MissionKind[] = [];
let skipped = 1;
let dueAt = Infinity;
let giveUpAt = 0;
let world: World | null = null;
let solids: Collider[] = [];

const at = new Vector3();
const way = new Vector3();
const feetY = () => player.pos.y - PLAYER_FEET;
const arena = () => useView.getState().arena?.id ?? "great-plaza";
/** The first of these kinds that is in the game. */
const pick = (...kinds: string[]) => kinds.find((k) => ENEMIES.some((d) => d.kind === k))!;
/** Gives one creature a mind of its own; the look and the sounds stay those of its kind. */
const remind = (e: Enemy, def: EnemyDef) => void Object.assign(e, { def });
const original = (e: Enemy) => ENEMIES.find((d) => d.kind === e.def.kind)!;
const living = (e: Enemy | null): e is Enemy => !!e && e.state !== "dying" && enemies.includes(e);

/** Holding the brazier is standing still on purpose: it doesn't count as camping. */
export const holding = () => !!mission && mission.phase === "active" && mission.kind === "brazier" && mission.lit && nearFire(mission);
const nearFire = (m: Mission) => Math.hypot(player.pos.x - m.pos.x, player.pos.z - m.pos.z) < HOLD_RADIUS && Math.abs(feetY() - m.pos.y) < 4;

// ---------------------------------------------------------------- where

function towardsSun(out: Vector3) {
  const sun = useSurvival.getState().objective;
  if (sun) out.copy(sun.pos).sub(player.pos).setY(0);
  else out.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  return out.normalize();
}

/** An open spot of a place nearby, rather on the way to the sun than behind. */
function chooseSite(out: Vector3, within = Infinity) {
  const sun = useSurvival.getState().objective;
  towardsSun(way);
  let top = -Infinity;
  for (const p of PLACES) {
    if (p.top || p.id === "rosalila" || p.id === sun?.place) continue;
    for (const [x, y, z] of p.objectives) {
      at.set(x, groundY(x, z, y) ?? y, z);
      const cost = pathCost(at);
      const flat = Math.hypot(x - player.pos.x, z - player.pos.z);
      if (cost < NEAR || cost > FAR || flat < 13 || flat > within) continue;
      const score = Math.random() + (((x - player.pos.x) * way.x + (z - player.pos.z) * way.z) / flat) * 0.7 - cost / 120;
      if (score > top) {
        top = score;
        out.copy(at);
      }
    }
  }
  if (top > -Infinity) return true;
  for (let i = 0; i < 20; i++) {
    if (!reachablePoint(out, NEAR, Math.min(48, within))) return false;
    if (Math.hypot(out.x - player.pos.x, out.z - player.pos.z) <= within) return true;
  }
  return false;
}

/** Level ground `radius` metres from the site that can be walked to from it. */
function around(site: Vector3, angle: number, radius: number, out: Vector3) {
  for (let r = radius; r > 1.5; r -= 1) {
    const x = site.x + Math.sin(angle) * r;
    const z = site.z + Math.cos(angle) * r;
    const y = navHeight(x, z);
    if (y === null || Math.abs(y - site.y) > 2 || !clearWalk(site, x, z)) continue;
    out.set(x, groundY(x, z, y + 1.5) ?? y, z);
    return true;
  }
  return false;
}

/** Bodies bump into it; what sees through the map doesn't mind it. `shot` = bullets hit it too. */
function solid(pos: Vector3, radius: number, height: number, shot: boolean) {
  const c = phys.world.createCollider(
    phys.rapier.ColliderDesc.cylinder(height / 2, radius)
      .setTranslation(pos.x, pos.y + height / 2, pos.z)
      .setCollisionGroups(interactionGroups(shot ? [6, 8] : [8])),
  );
  solids.push(c);
  return c;
}
function unsolid(c: Collider) {
  unregisterDamageable(c.handle);
  solids = solids.filter((o) => o !== c);
  if (phys.world === world) phys.world.removeCollider(c, true);
}

// ---------------------------------------------------------------- the creatures of a mission

const PREY_SPEED = 11.5;
const PREY_HEALTH = 220;
/** Closer than this it runs; further than FAR_ENOUGH it stops and looks back. */
const AFRAID = 19;
const FAR_ENOUGH = 30;
const CORNERED = 5.5;

/** Runs where the player isn't, doubling back along walls. With nowhere to go it turns and bites. */
function flee(e: Enemy, dt: number, bite: EnemyDef) {
  const m = e.memory;
  // The run leaves no one behind by bringing them back next to the player: not this one.
  m.behind = 0;
  const { dist, dir, clear } = look(e);
  if ((e.action === "windup" || e.action === "attack") && e.actionTime < 2) return bite.think(e, dt);
  e.fade = 0;
  if (e.airborne) return;
  const scared = dist < AFRAID || clock.time - e.hurtAt < 1.5 || (m.running && dist < FAR_ENOUGH);
  m.running = +scared;
  if (!scared) {
    setAction(e, "idle");
    return face(e, dir.x, dir.z, 6, dt);
  }
  const ahead = clearWalk(e.pos, e.pos.x + m.x * 2, e.pos.z + m.z * 2);
  if (!(clock.time < m.turnAt) || !ahead) {
    m.turnAt = clock.time + 0.45 + Math.random() * 0.4;
    const here = pathCost(e.pos);
    let top = -Infinity;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const x = Math.sin(a);
      const z = Math.cos(a);
      let room = 0;
      for (const r of [2.5, 5, 9]) {
        if (!clearWalk(e.pos, e.pos.x + x * r, e.pos.z + z * r)) break;
        room = r;
      }
      if (!room) continue;
      at.set(e.pos.x + x * room, 0, e.pos.z + z * room);
      at.y = navHeight(at.x, at.z) ?? e.pos.y;
      const gain = Math.max(-1, Math.min(1, (pathCost(at) - here) / 9)) || 0;
      const away = -(x * dir.x + z * dir.z);
      const score = gain * 0.9 + away * (dist < 9 ? 1.1 : 0.5) + (x * (m.x ?? 0) + z * (m.z ?? 0)) * 0.55 + room * 0.1 + Math.random() * 0.5;
      if (score <= top) continue;
      top = score;
      m.nx = x;
      m.nz = z;
    }
    if (top === -Infinity || (top < 0 && dist < CORNERED)) {
      if (dist < CORNERED && clear && e.grounded) return setAction(e, "windup");
      m.nx = -dir.x;
      m.nz = -dir.z;
    }
    m.x = m.nx;
    m.z = m.nz;
  }
  setAction(e, "move");
  e.vel.x = m.x * PREY_SPEED;
  e.vel.z = m.z * PREY_SPEED;
  face(e, m.x, m.z, 14, dt);
}

/** Arms up, arms down, over and over, facing the pyre: nothing distracts it. */
function chant(e: Enemy, pyre: Vector3, dt: number) {
  e.memory.behind = 0;
  e.fade = 0;
  face(e, pyre.x - e.pos.x, pyre.z - e.pos.z, 5, dt);
  if (e.action === "windup" ? e.actionTime > 1.5 : e.actionTime > 0.7) setAction(e, e.action === "windup" ? "idle" : "windup");
}

/** Stands at its post until the player comes close or somebody is hurt; then it fights like any other. */
function guard(e: Enemy, m: Mission, dt: number) {
  e.memory.behind = 0;
  const { dist, dir, clear } = look(e);
  face(e, dir.x, dir.z, 4, dt);
  const struck = [m.target, ...m.guards].some((o) => o && clock.time - o.hurtAt < 1);
  if (struck || (dist < 17 && clear) || dist < 9) remind(e, original(e));
}

function place(kind: string, pos: Vector3, towards: Vector3) {
  return spawnEnemy(kind, pos.x, pos.y + 1.5, pos.z, { arena: arena(), yaw: Math.atan2(pos.x - towards.x, pos.z - towards.z) });
}

// ---------------------------------------------------------------- start

/** False if there is no good place for it right now. */
export function startMission(kind: MissionKind): boolean {
  clear();
  const site = new Vector3();
  if (kind === "hunt" ? !findSpot(site, { heading: towardsSun(new Vector3()) }) : !chooseSite(site, kind === "totems" ? TOTEMS_WITHIN : undefined)) return false;
  world = phys.world;
  const now = clock.time;
  const m: Mission = {
    id: nextId++, kind, phase: "active", pos: site, bornAt: now, endsAt: now + TIME[kind], overAt: 0,
    lit: false, heat: 0, held: 0, totems: [], target: null, guards: [],
  };
  if (kind === "hunt") {
    const e = place("acechador", site, player.pos);
    const bite = original(e);
    remind(e, { ...bite, maxHealth: PREY_HEALTH, think: (o, dt) => flee(o, dt, bite) });
    e.health = PREY_HEALTH;
    m.target = e;
  } else if (kind === "brazier") {
    solid(site, 0.55, 1.1, false);
  } else if (kind === "totems") {
    const first = Math.random() * Math.PI * 2;
    for (let i = 0; i < 3; i++) {
      const pos = new Vector3();
      // A blocked side: try a little further round.
      let found = false;
      for (let k = 0; k < 8 && !found; k++) {
        const a = first + (i / 3) * Math.PI * 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.24;
        found = around(site, a, 7.5, pos) && m.totems.every((t) => t.pos.distanceTo(pos) > 3);
      }
      if (found) m.totems.push(makeTotem(m, pos, now + 2 + i * 2.2));
    }
    if (m.totems.length < 3) {
      for (const t of m.totems) unsolid(t.collider);
      return false;
    }
  } else {
    const toPlayer = Math.atan2(player.pos.x - site.x, player.pos.z - site.z);
    if (!around(site, toPlayer + Math.PI, 2.3, at)) return false;
    const priest = place(pick("sacerdote", "invocador"), at, site);
    // The rite protects the priest while a guard stands.
    remind(priest, { ...original(priest), weak: [], guard: () => +!m.guards.some(living), think: (o, dt) => chant(o, site, dt) });
    m.target = priest;
    solid(site, 0.9, 0.7, false);
    for (const side of [-1, 1]) {
      if (!around(site, toPlayer + side * 0.7, 5, at)) continue;
      const g = place(pick("guerrero", "escudo"), at, player.pos);
      remind(g, { ...original(g), think: (o, dt) => guard(o, m, dt) });
      m.guards.push(g);
    }
  }
  mission = m;
  tell();
  emit("mission:started", { kind, pos: m.pos });
  return true;
}

function makeTotem(m: Mission, pos: Vector3, raiseAt: number): Totem {
  const collider = solid(pos, TOTEM.radius, TOTEM.height, true);
  // Under zero, so it never is an enemy's id.
  const t: Totem = { id: -1000 - nextId * 10 - m.totems.length, pos, health: TOTEM_HEALTH, hurtAt: -99, raiseAt, collider };
  registerDamageable(collider.handle, {
    id: t.id,
    kind: "totem",
    center: (out) => out.copy(pos).setY(pos.y + TOTEM.height / 2),
    hurt: (d) => {
      if (t.health <= 0 || m.phase !== "active") return false;
      t.health -= d.amount;
      t.hurtAt = clock.time;
      return t.health <= 0;
    },
  });
  return t;
}

// ---------------------------------------------------------------- every step

function stepHunt(m: Mission) {
  if (!living(m.target)) return end(m, true);
  m.pos.copy(m.target.pos);
}

function stepBrazier(m: Mission, dt: number) {
  const d = Math.hypot(player.pos.x - m.pos.x, player.pos.z - m.pos.z);
  if (!m.lit) {
    if (d > LIGHT_REACH || Math.abs(feetY() - m.pos.y) > 2.5) return;
    m.lit = true;
    m.heat = 1;
    m.endsAt = Infinity;
    emit("mission:lit", { pos: m.pos });
    // The fire calls them: some now, some halfway.
    comeForTheFire(2);
    return;
  }
  const before = m.held;
  if (nearFire(m)) {
    m.held += dt;
    m.heat = Math.min(1, m.heat + dt / 2);
  } else m.heat -= dt / BURNS_ALONE;
  if (before < HOLD / 2 && m.held >= HOLD / 2) comeForTheFire(2);
  if (m.held >= HOLD) end(m, true);
  else if (m.heat <= 0) end(m, false);
}
function comeForTheFire(count: number) {
  const from = new Vector3();
  for (let i = 0; i < count && enemies.length < CROWD_MOST; i++) {
    const a = Math.random() * Math.PI * 2;
    arrive([i % 2 ? pick("descarnado", "ascua") : pick("guerrero", "astilla")], "pack", { heading: from.set(Math.sin(a), 0, Math.cos(a)) }, arena());
  }
}

function stepTotems(m: Mission) {
  for (const t of [...m.totems]) {
    if (t.health <= 0) {
      m.totems.splice(m.totems.indexOf(t), 1);
      unsolid(t.collider);
      emit("mission:broken", { pos: t.pos });
      continue;
    }
    if (clock.time < t.raiseAt) continue;
    t.raiseAt = clock.time + RAISE_EVERY;
    const raised = enemies.filter((e) => e.memory.totem && e.state !== "dying").length;
    if (raised >= RAISED_MOST || enemies.length >= CROWD_MOST || t.pos.distanceTo(player.pos) > RAISE_REACH) continue;
    if (!around(t.pos, Math.atan2(player.pos.x - t.pos.x, player.pos.z - t.pos.z) + Math.random() - 0.5, 1.8, at)) continue;
    const e = place(pick("descarnado", "cria"), at, player.pos);
    e.memory.summoned = e.memory.totem = 1;
    emit("mission:raised", { pos: e.pos });
  }
  if (!m.totems.length) end(m, true);
}

function end(m: Mission, won: boolean) {
  m.phase = won ? "won" : "lost";
  m.overAt = clock.time;
  // The rite is over: whoever is left is free to hunt. The beast is gone into the night.
  if (m.kind === "hunt" && !won && living(m.target)) dismiss(m.target);
  else for (const e of [m.target, ...m.guards]) if (living(e)) remind(e, original(e));
  while (solids.length) unsolid(solids[0]);
  if (won) pay(m);
  emit("mission:ended", { kind: m.kind, pos: m.pos, won });
}

function pay(m: Mission) {
  const ground = groundY(m.pos.x, m.pos.z, m.pos.y + 2) ?? m.pos.y;
  // Beside the brazier or the pyre, not inside it.
  const open = m.kind === "brazier" || m.kind === "ritual";
  const toPlayer = Math.atan2(player.pos.x - m.pos.x, player.pos.z - m.pos.z);
  const middle = new Vector3(m.pos.x, ground, m.pos.z);
  if (open) around(middle, toPlayer, 2.2, middle);
  for (let i = 0; i < 8; i++) {
    if (!around(middle, (i / 8) * Math.PI * 2, 2, at)) at.copy(middle);
    dropPickup(i % 2 ? "health" : "ammo", i % 2 ? 15 : 0.15, at, 40);
  }
  dropPickup(PAYS[m.kind], 1, middle, 40);
  const s = useSurvival.getState();
  const amount = 500 + 75 * s.wave;
  setSurvival({ xp: s.xp + amount });
  emit("survival:xp", { amount, times: 1, chain: s.chain, pos: at.copy(m.pos).setY(m.pos.y + 2), enemy: null, kind: null, weakspot: false, finisher: false });
}

/** What the line on screen counts. */
function countOf(m: Mission) {
  if (m.phase !== "active") return "";
  if (m.kind === "totems") return `${3 - m.totems.length}/3`;
  return String(Math.max(0, Math.ceil(m.lit ? HOLD - m.held : m.endsAt - clock.time)));
}
function tell() {
  const old = useMission.getState();
  const now = mission ? { id: mission.id, kind: mission.kind, phase: mission.phase, lit: mission.lit, guarded: mission.guards.some(living), count: countOf(mission) } : { id: 0, kind: null, phase: "active" as const, lit: false, guarded: false, count: "" };
  if ((Object.keys(now) as (keyof typeof now)[]).some((k) => now[k] !== old[k])) useMission.setState(now);
}

function clear() {
  while (solids.length) unsolid(solids[0]);
  mission = null;
  tell();
}

// ---------------------------------------------------------------- when

on("survival:wave", ({ wave }) => {
  if (wave < 2 || mission?.phase === "active") return;
  // Most waves have one, never two in a row without.
  if (Math.random() > CHANCE && !skipped) return void (skipped = 1);
  skipped = 0;
  dueAt = clock.time + AFTER_WAVE;
  giveUpAt = dueAt + 20;
});
on("session:reset", () => {
  bag = [];
  skipped = 1;
  dueAt = Infinity;
  clear();
});

function launch() {
  if (clock.time > giveUpAt) return void (dueAt = Infinity);
  // The coloso is enough by itself.
  if (useSurvival.getState().boss !== null) return void (dueAt = clock.time + 1);
  if (!bag.length) {
    bag = [...MISSION_KINDS];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
  }
  const kind = bag.shift()!;
  if (startMission(kind)) dueAt = Infinity;
  else {
    bag.push(kind);
    dueAt = clock.time + 1;
  }
}

/** Once per fixed step, after the run's own. */
export function stepMissions(dt: number) {
  const m = mission;
  if (m && world !== phys.world) return clear();
  if (!m || m.phase !== "active") {
    if (m && clock.time > m.overAt + EPILOGUE) clear();
    if (clock.time >= dueAt) launch();
    return;
  }
  if (m.kind === "hunt") stepHunt(m);
  else if (m.kind === "brazier") stepBrazier(m, dt);
  else if (m.kind === "totems") stepTotems(m);
  else if (!living(m.target)) end(m, true);
  if (m.phase === "active" && clock.time >= m.endsAt) end(m, false);
  tell();
}

if (DEV_TOOLS) Object.assign(window, { missions: { start: startMission, now: () => mission } });
