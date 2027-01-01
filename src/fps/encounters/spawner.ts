// Where they come from: out of sight, around the player, on the side the wave asks for, never on top of them.
import { Vector3 } from "three";
import { groundY, lineOfSight } from "../core/physics";
import { clock } from "../core/system";
import { relocate, spawnEnemy } from "../enemies/enemies";
import { clearWalk, isCovered, navHeight, reachablePoint } from "../enemies/nav";
import { ENEMIES } from "../enemies/registry";
import type { Enemy } from "../enemies/types";
import { player, PLAYER_FEET } from "../player/player";
import type { Form } from "./roster";

const NEAREST = 15;
const FARTHEST = 48;
/** In plain view only from here on. */
const IN_VIEW = 36;
const AIR_HEIGHT = 7;
const TRIES = 10;
/** Places looked at to find TRIES of them on the right side. */
const LOOKS = 70;
/** Cosine of how far off that side still counts. */
const ON_SIDE = 0.64;
const FALLBACK_TRIES = 60;

export interface Where {
  /** Flat direction from the player to where they should come from. */
  heading: Vector3;
  /** Only from there, if there is ground on that side; otherwise it is just better. */
  strict?: boolean;
  /** Steps of walking to the player. */
  range?: [number, number];
  /** May appear close and in plain view. */
  rise?: boolean;
}

const at = new Vector3();
const eye = new Vector3();

/** Fills `out`; false if there is no good place right now. */
export function findSpot(out: Vector3, { heading, strict = false, range = [NEAREST, FARTHEST], rise = false }: Where) {
  let top = -Infinity;
  const best = new Vector3();
  const consider = (x: number, y: number, z: number) => {
    const dx = x - player.pos.x;
    const dz = z - player.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 12) return;
    eye.set(x, y + 1.4, z);
    const looking = (dx * -Math.sin(player.yaw) + dz * -Math.cos(player.yaw)) / dist;
    const hidden = !lineOfSight(player.pos, eye);
    // Behind the back is out of sight too, but far enough to hear it coming.
    if (!rise && !hidden && dist < (looking < 0.2 ? 20 : IN_VIEW)) return;
    const ahead = (dx * heading.x + dz * heading.z) / dist;
    const score = Math.random() * 1.6 + ahead * (strict ? 2 : 0.9) + (hidden !== rise ? 0.8 : 0) - dist * 0.012;
    if (score <= top) return;
    top = score;
    best.set(x, y, z);
  };
  const search = (looks: number, side: number, [near, far]: [number, number]) => {
    let fits = 0;
    for (let i = 0; i < looks && fits < TRIES; i++) {
      if (!reachablePoint(at, near, far)) return;
      const dx = at.x - player.pos.x;
      const dz = at.z - player.pos.z;
      if (dx * heading.x + dz * heading.z < side * Math.hypot(dx, dz)) continue;
      fits++;
      consider(at.x, at.y, at.z);
    }
  };
  if (strict) search(LOOKS, ON_SIDE, range);
  if (top === -Infinity) search(TRIES, -1, [NEAREST, FARTHEST]);
  // A narrow summit has no cell with room around it, so the search above finds nothing and the player is left alone there:
  // take any ground within reach instead, at the player's own height or below.
  if (top === -Infinity) {
    const feet = player.pos.y - PLAYER_FEET;
    for (let i = 0; i < FALLBACK_TRIES; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = NEAREST + Math.random() * (FARTHEST - NEAREST);
      const x = player.pos.x + Math.cos(a) * r;
      const z = player.pos.z + Math.sin(a) * r;
      const y = groundY(x, z, feet + 40);
      if (y === null || Math.abs(y - feet) > 22) continue;
      consider(x, y, z);
    }
  }
  if (top === -Infinity) return false;
  out.copy(best);
  return true;
}

const defOf = (kind: string) => ENEMIES.find((d) => d.kind === kind);
export const exists = (kind: string) => !!defOf(kind);

const spot = new Vector3();
/** Left behind: it comes up again near the player, as hurt as it was. */
export function bringBack(e: Enemy, heading: Vector3) {
  if (findSpot(spot, { heading })) relocate(e, spot);
}

/** On their way: a group doesn't appear in a single frame. */
const coming: { kind: string; pos: Vector3; yaw: number; arena: string; at: number }[] = [];
export const onTheirWay: readonly { kind: string }[] = coming;
export const forgetArrivals = () => void (coming.length = 0);

/** Place `i` of `n`: metres sideways, and away from the player. */
function place(form: Form, i: number, n: number, room: number): [number, number] {
  const step = Math.ceil(i / 2);
  const side = i % 2 ? 1 : -1;
  if (form === "line") return [(i - (n - 1) / 2) * room, 0];
  if (form === "column") return [side * room * 0.3, i * room * 0.8];
  if (form === "wedge") return [side * step * room * 0.8, step * room * 0.8];
  const a = form === "ring" ? (i / Math.max(1, n - 1)) * Math.PI * 2 : i * 2.4;
  const r = form === "ring" ? (i ? room * 1.1 : 0) : room * 0.65 * Math.sqrt(i);
  return [Math.cos(a) * r, Math.sin(a) * r];
}

/** A group, in formation, facing the player. Returns how many are coming. */
export function arrive(kinds: string[], form: Form, where: Where, arena: string) {
  if (!kinds.length || !findSpot(spot, where)) return 0;
  const dx = spot.x - player.pos.x;
  const dz = spot.z - player.pos.z;
  const dist = Math.hypot(dx, dz);
  const [ux, uz] = [dx / dist, dz / dist];
  const indoors = isCovered(player.pos);
  const widest = Math.max(...kinds.map((k) => defOf(k)?.radius ?? 0.5));
  const room = widest * 3 + 0.9;
  for (const [i, kind] of kinds.entries()) {
    const flying = !!defOf(kind)?.flying;
    const [side, back] = place(form, i, kinds.length, room);
    let x = spot.x - uz * side + ux * back;
    let z = spot.z + ux * side + uz * back;
    let y = spot.y;
    if (i && !flying) {
      const ground = indoors ? null : navHeight(x, z);
      if (ground !== null && Math.abs(ground - spot.y) < 2 && clearWalk(spot, x, z)) y = Math.max(ground, spot.y);
      else {
        // A wall or a drop there: it squeezes in next to the first one.
        x = spot.x + Math.cos(i * 2.4) * 1.1;
        z = spot.z + Math.sin(i * 2.4) * 1.1;
      }
    }
    coming.push({
      kind, arena,
      pos: new Vector3(x, y + (flying ? AIR_HEIGHT : 1.5), z),
      yaw: Math.atan2(x - player.pos.x, z - player.pos.z),
      at: clock.time + i * (form === "column" ? 0.28 : 0.05),
    });
  }
  return kinds.length;
}

/** One body per step at most. */
export function stepArrivals() {
  const i = coming.findIndex((c) => c.at <= clock.time);
  if (i < 0) return;
  const [{ kind, pos, yaw, arena }] = coming.splice(i, 1);
  // The player ran into the place meanwhile.
  if (Math.hypot(pos.x - player.pos.x, pos.z - player.pos.z) < 9) return;
  spawnEnemy(kind, pos.x, pos.y, pos.z, { arena, yaw });
}
