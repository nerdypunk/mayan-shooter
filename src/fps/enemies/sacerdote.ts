// Sacerdote, the skeleton priest: stays behind the others, sets the ground on fire and pulls the dead out of
// it. Whatever it raised falls apart with it, so it is the one to kill first.
import { Vector3 } from "three";
import { damageableById } from "../core/combat";
import { emit, on } from "../core/events";
import { groundY } from "../core/physics";
import { projectiles, spawnProjectile, type Projectile } from "../core/projectiles";
import { clock } from "../core/system";
import { hurtPlayer, player, PLAYER_FEET } from "../player/player";
import { claimAttack } from "./director";
import { enemies, setAction, spawnEnemy } from "./enemies";
import { clearWalk, navHeight } from "./nav";
import { ENEMIES } from "./registry";
import { ahead, chase, face, look, seen, walk } from "./senses";
import type { Enemy, EnemyDef } from "./types";

const SPEED = 4.3;
/** Far away it hurries, so it stays in the fight. */
const STRIDE = 6.8;
const NEAR = 15;
const FAR = 25;
const WINDUP = 1.2;
const RECOVERY = 0.8;
/** `memory.move`, which the model reads to pick the gesture. */
const CURSE = 0;
const RAISE = 1;

const CURSE_SPEED = 12;
const CURSE_GRAVITY = 9;
const CURSE_DAMAGE = 12;
const CURSE_EVERY = 3.2;
const BURN_RADIUS = 3;
const BURN_TIME = 6;
const BURN_DAMAGE = 4;
const BURN_EVERY = 0.35;
/** Feet higher than this over the fire are out of it. */
const BURN_HEIGHT = 0.7;

const LITTER = 3;
const RAISE_EVERY = 9;
const GRAVE_RADIUS = 1.2;
/** How long the hole stays open after something climbs out. */
const GRAVE_OPEN = 2.2;
/** Nobody else is raised with this many creatures about. */
const MAX_ALL = 24;

/** Ground a priest has burnt or broken open. Read by vfx/CursedGround.tsx. */
export interface Scar {
  kind: "burn" | "grave";
  owner: number;
  at: Vector3;
  radius: number;
  born: number;
  until: number;
}
export const scars: Scar[] = [];
const curses = new Map<number, Projectile>();
const graves = new Map<number, Scar[]>();
let burnAt = 0;

const from = new Vector3();
const to = new Vector3();
const vel = new Vector3();

const raisedBy = (e: Enemy) => enemies.filter((o) => o.state !== "dying" && o.memory.raisedBy === e.id);

function scar(kind: Scar["kind"], owner: number, at: Vector3, radius: number, time: number) {
  const s: Scar = { kind, owner, at: at.clone(), radius, born: clock.time, until: clock.time + time };
  scars.push(s);
  return s;
}

/** A slow lump of fire, thrown to where the player is about to be. */
function throwCurse(e: Enemy) {
  from.copy(e.pos).setY(e.pos.y + e.def.height * 0.86);
  const time = Math.max(0.9, seen.dist / CURSE_SPEED);
  ahead(e, time * 0.45, to).add(e.pos);
  const feet = player.pos.y - PLAYER_FEET;
  to.y = groundY(to.x, to.z, feet + 2) ?? feet;
  vel.copy(to).sub(from).divideScalar(time);
  vel.y += (CURSE_GRAVITY * time) / 2;
  spawnProjectile({
    kind: e.def.kind, owner: "enemy", pos: from, vel, damage: CURSE_DAMAGE, cause: e.def.kind,
    radius: 0.35, gravity: CURSE_GRAVITY, life: time + 1.5,
  });
  curses.set(e.id, projectiles[projectiles.length - 1]);
  emit("enemy:lobbed", { enemy: e.id, kind: e.def.kind, point: to, radius: BURN_RADIUS * 0.8, time });
}

/** Where its curse went out, the ground catches fire; and its fires burn whoever stands in them. */
function tend(e: Enemy) {
  const curse = curses.get(e.id);
  if (curse && !projectiles.includes(curse)) {
    curses.delete(e.id);
    const { x, y, z } = curse.pos;
    const ground = groundY(x, z, y + 0.6);
    if (ground !== null && y - ground < 4) scar("burn", e.id, to.set(x, ground, z), BURN_RADIUS, BURN_TIME);
  }
  const feet = player.pos.y - PLAYER_FEET;
  for (let i = scars.length - 1; i >= 0; i--) {
    const s = scars[i];
    if (clock.time >= s.until) {
      scars.splice(i, 1);
      continue;
    }
    if (s.kind !== "burn" || s.owner !== e.id || clock.time < burnAt) continue;
    const over = feet - s.at.y;
    if (Math.hypot(player.pos.x - s.at.x, player.pos.z - s.at.z) > s.radius || over > BURN_HEIGHT || over < -1) continue;
    burnAt = clock.time + BURN_EVERY;
    hurtPlayer(BURN_DAMAGE, s.at, true);
  }
}

/** Open ground for up to `count` graves, between it and the player first. */
function dig(e: Enemy, count: number) {
  const found: Scar[] = [];
  const toward = Math.atan2(seen.dir.x, seen.dir.z);
  for (let i = 0; i < 18 && found.length < count; i++) {
    const turn = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.42;
    const r = 3.6 + (i % 3) * 0.9;
    to.set(e.pos.x + Math.sin(toward + turn) * r, 0, e.pos.z + Math.cos(toward + turn) * r);
    const y = navHeight(to.x, to.z);
    if (y === null || Math.abs(y - e.pos.y) > 1.2 || !clearWalk(e.pos, to.x, to.z)) continue;
    to.y = y;
    if (to.distanceTo(player.pos) < 5 || found.some((g) => g.at.distanceTo(to) < 2.2)) continue;
    if (enemies.some((o) => o.state !== "dying" && o.pos.distanceTo(to) < o.def.radius + 1.1)) continue;
    found.push(scar("grave", e.id, to, GRAVE_RADIUS, WINDUP + GRAVE_OPEN));
  }
  return found;
}

function raise(e: Enemy) {
  const kind = ENEMIES.some((d) => d.kind === "descarnado") ? "descarnado" : "cria";
  for (const { at } of graves.get(e.id) ?? []) {
    const risen = spawnEnemy(kind, at.x, at.y + 1, at.z, { arena: e.arena ?? undefined, yaw: Math.atan2(at.x - player.pos.x, at.z - player.pos.z) });
    risen.memory.summoned = 1;
    risen.memory.raisedBy = e.id;
  }
  graves.delete(e.id);
}

/** Its spells stop: the curse in the air goes out, the fires and the open graves die down. */
function silence(id: number) {
  const curse = curses.get(id);
  if (curse) curse.life = 0;
  curses.delete(id);
  graves.delete(id);
  for (const s of scars) if (s.owner === id) s.until = Math.min(s.until, clock.time + 0.8);
}

on("enemy:staggered", ({ enemy, kind }) => void (kind === "sacerdote" && silence(enemy)));
on("enemy:died", ({ enemy, kind, pos }) => {
  if (kind !== "sacerdote") return;
  silence(enemy);
  for (const o of enemies) {
    if (o.state === "dying" || o.memory.raisedBy !== enemy) continue;
    const point = o.pos.clone().setY(o.pos.y + o.def.height / 2);
    const dir = point.clone().sub(pos).setY(0).normalize();
    o.health = 0;
    damageableById(o.id)?.hurt({ amount: 1, cause: "collapse", point, normal: dir.clone().negate(), dir });
  }
});
on("session:reset", () => {
  scars.length = burnAt = 0;
  curses.clear();
  graves.clear();
});

/** The side on which somebody can stand between it and the player. */
function shielded(e: Enemy) {
  const { dir, dist } = seen;
  let best = 0;
  let side = 0;
  for (const o of enemies) {
    if (o === e || o.state === "dying" || o.def.flying || o.def.kind === e.def.kind) continue;
    const x = o.pos.x - player.pos.x;
    const z = o.pos.z - player.pos.z;
    const d = Math.hypot(x, z);
    if (d < 2 || d > dist - 2) continue;
    const facing = -(x * dir.x + z * dir.z) / d;
    if (facing < 0.3) continue;
    const worth = facing * o.def.radius;
    if (worth <= best) continue;
    best = worth;
    side = x * -dir.z + z * dir.x > 0 ? 1 : -1;
  }
  return side;
}

/** Some steps to a better place, and then it stands there and stares. Only crowding it makes it walk again. */
function procession(e: Enemy, dt: number) {
  const m = e.memory;
  const { dir, dist } = seen;
  face(e, dir.x, dir.z, 3.5, dt);
  if (!(clock.time < m.turnAt)) {
    const walks = 2 + Math.random();
    m.walkUntil = clock.time + walks;
    m.turnAt = m.walkUntil + 2 + Math.random() * 1.5;
    m.side = shielded(e) || (Math.random() < 0.5 ? 1 : -1);
  }
  const back = dist < NEAR ? 1 : 0;
  if (!back && clock.time > m.walkUntil) return setAction(e, "idle");
  const pull = back ? -1 : dist > FAR ? 1 : 0;
  const across = pull ? 0.4 * m.side : m.side;
  if (walk(e, -dir.z * across + dir.x * pull, dir.x * across + dir.z * pull, SPEED)) return;
  // Something behind it: it stays, and tries the other way next time.
  setAction(e, "idle");
  m.side *= -1;
  m.walkUntil = 0;
}

export const sacerdote: EnemyDef = {
  kind: "sacerdote",
  maxHealth: 130,
  radius: 0.48,
  height: 2.6,
  weak: [{ at: [0, 1.95, -0.2], radius: 0.3, times: 2 }],
  knockback: 0.5,
  heft: { accel: 12, top: 8, turn: 3.5, swing: 16, aside: 0.9 },
  staggerBelow: 42,
  staggerTime: 3,
  spawnTime: 0.9,
  dyingTime: 1.7,
  think(e, dt) {
    const m = e.memory;
    const { dist, clear, dir } = look(e);
    m.raiseAt ??= clock.time + 0.6;
    m.curseAt ??= clock.time + 1.8;
    // It is given sides to come from like the ones that shoot.
    m.shooter = 1;
    tend(e);
    if (e.action === "windup") {
      face(e, dir.x, dir.z, 3.5, dt);
      if (e.actionTime < WINDUP) return;
      setAction(e, "attack");
      emit("enemy:attack", { enemy: e.id, kind: e.def.kind, pos: e.pos, attack: m.move === RAISE ? "raise" : "curse" });
      return m.move === RAISE ? raise(e) : throwCurse(e);
    }
    if (e.action === "attack") {
      if (e.actionTime < RECOVERY) return;
      if (m.move === RAISE) m.raiseAt = clock.time + RAISE_EVERY;
      m.curseAt = Math.max(m.curseAt, clock.time + (m.move === RAISE ? 1 : CURSE_EVERY + Math.random()));
      return setAction(e, "idle");
    }
    if (dist > FAR + 10 || (!clear && dist > NEAR)) return chase(e, dist > FAR ? STRIDE : SPEED, 7, dt);
    if (e.grounded && clock.time > m.raiseAt && dist > 5) {
      const living = raisedBy(e).length;
      const room = Math.min(LITTER - living, MAX_ALL - enemies.length);
      const holes = living < 2 && room > 0 ? dig(e, room) : [];
      if (holes.length) {
        graves.set(e.id, holes);
        m.move = RAISE;
        return setAction(e, "windup");
      }
      m.raiseAt = clock.time + 1.5;
    }
    if (e.grounded && clear && dist > 6 && clock.time > m.curseAt && !curses.has(e.id) && claimAttack(e, "lob")) {
      m.move = CURSE;
      return setAction(e, "windup");
    }
    procession(e, dt);
  },
};
