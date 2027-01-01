// How ground enemies find the player: a grid of ground heights over the arena, and a flow field
// from the player outwards that every enemy reads. Built a little per step, so it never hitches.
//
// The grid keeps the top surface of each cell, which suits Copán: open air, platforms and stairs.
// Ledges up to HOP_UP are taken with a jump, so terraces don't need a staircase.
import { Vector3 } from "three";
import type { Box } from "../arenas/types";
import { MOVE_FILTER, raycast } from "../core/physics";
import { player, PLAYER_FEET } from "../player/player";

const SKY = 70;
/** What a walking capsule gets over by itself. */
const STEP_UP = 0.6;
/** Rise per metre on stair ramps. */
const RAMP = 1.9;
const HOP_UP = 3.7;
const DROP = 16;
const HOP_COST = 7;
const WALL_COST = 1.5;
const SAMPLE_MS = 1.5;
const POPS_PER_STEP = 1500;
const FREE_RADIUS = 45;
const VOID = -1000;
const DOWN = new Vector3(0, -1, 0);

let x0 = 0;
let z0 = 0;
let w = 0;
let d = 0;
let fixed = false;
let blocks: Box[] = [];
let heights = new Float32Array(0);
let sloped = new Uint8Array(0);
let sampled = 0;

interface Field {
  cost: Float32Array;
  next: Int32Array;
}
const field = (n: number): Field => ({ cost: new Float32Array(n).fill(Infinity), next: new Int32Array(n).fill(-1) });
/** The finished field, and the one being worked out. */
let front = field(0);
let back = field(0);
let usable = false;
let building = false;

const heapCost: number[] = [];
const heapCell: number[] = [];
function push(cost: number, cell: number) {
  let i = heapCost.length;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (heapCost[p] <= cost) break;
    heapCost[i] = heapCost[p];
    heapCell[i] = heapCell[p];
    i = p;
  }
  heapCost[i] = cost;
  heapCell[i] = cell;
}
let popped = 0;
function pop() {
  const cell = heapCell[0];
  popped = heapCost[0];
  const cost = heapCost.pop()!;
  const last = heapCell.pop()!;
  const n = heapCost.length;
  if (!n) return cell;
  let i = 0;
  for (;;) {
    let c = i * 2 + 1;
    if (c >= n) break;
    if (c + 1 < n && heapCost[c + 1] < heapCost[c]) c++;
    if (heapCost[c] >= cost) break;
    heapCost[i] = heapCost[c];
    heapCell[i] = heapCell[c];
    i = c;
  }
  heapCost[i] = cost;
  heapCell[i] = last;
  return cell;
}

function setGrid(minX: number, minZ: number, maxX: number, maxZ: number) {
  x0 = Math.floor(minX);
  z0 = Math.floor(minZ);
  w = Math.ceil(maxX) - x0;
  d = Math.ceil(maxZ) - z0;
  heights = new Float32Array(w * d).fill(VOID);
  sloped = new Uint8Array(w * d);
  front = field(w * d);
  back = field(w * d);
  sampled = 0;
  usable = building = false;
}

/** Work on this box from now on (the next arena, before it is entered), or null to follow the player. `closed`: its barriers. */
export function setNavArea(box: Box | null, closed: Box[] = []) {
  fixed = !!box;
  blocks = closed;
  if (box) setGrid(box[0], box[2], box[3], box[5]);
  else {
    w = d = 0;
    usable = false;
  }
}

const from = new Vector3();
function sample(i: number) {
  const x = x0 + (i % w) + 0.5;
  const z = z0 + Math.floor(i / w) + 0.5;
  if (blocks.some((b) => x > b[0] - 0.5 && z > b[2] - 0.5 && x < b[3] + 0.5 && z < b[5] + 0.5)) return;
  let top = VOID;
  for (let k = 0; k < 5; k++) {
    const hit = raycast(from.set(x + (k && (k & 1 ? 0.35 : -0.35)), SKY, z + (k && (k & 2 ? 0.35 : -0.35))), DOWN, SKY + 60);
    if (!hit) continue;
    top = Math.max(top, hit.point.y);
    if (k === 0) sloped[i] = hit.normal.y < 0.9 ? 1 : 0;
  }
  // The invisible walls at the edge of the map reach the sky, and only bodies feel them.
  const wall = raycast(from.set(x, SKY, z), DOWN, SKY + 60, MOVE_FILTER);
  if (wall && wall.point.y > top + 8) return;
  heights[i] = top;
}

const cellAt = (x: number, z: number) => {
  const cx = Math.floor(x) - x0;
  const cz = Math.floor(z) - z0;
  return cx < 0 || cz < 0 || cx >= w || cz >= d ? -1 : cz * w + cx;
};
const walkable = (a: number, b: number, dist: number) => heights[b] - heights[a] <= (sloped[a] || sloped[b] ? RAMP * dist : STEP_UP);

function nearWall(c: number) {
  const x = c % w;
  return (
    (x > 0 && !walkable(c, c - 1, 1)) ||
    (x < w - 1 && !walkable(c, c + 1, 1)) ||
    (c >= w && !walkable(c, c - w, 1)) ||
    (c < w * (d - 1) && !walkable(c, c + w, 1))
  );
}

function startField() {
  back.cost.fill(Infinity);
  back.next.fill(-1);
  heapCost.length = heapCell.length = 0;
  const feet = player.pos.y - PLAYER_FEET;
  // Around the player too: on top of a stela, the crowd gathers at its base.
  for (let dz = -3; dz <= 3; dz++)
    for (let dx = -3; dx <= 3; dx++) {
      const c = cellAt(player.pos.x + dx, player.pos.z + dz);
      if (c < 0 || heights[c] === VOID) continue;
      const cost = Math.fround(dx || dz ? Math.hypot(dx, dz) * 6 + Math.abs(heights[c] - feet) * 6 : 0);
      back.cost[c] = cost;
      push(cost, c);
    }
  building = true;
}

function growField() {
  const { cost, next } = back;
  for (let n = 0; n < POPS_PER_STEP; n++) {
    if (!heapCost.length) {
      [front, back] = [back, front];
      building = false;
      usable = true;
      return;
    }
    const c = pop();
    if (popped > cost[c]) continue;
    const cx = c % w;
    const cz = (c / w) | 0;
    const extra = nearWall(c) ? WALL_COST : 0;
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dz) || cx + dx < 0 || cz + dz < 0 || cx + dx >= w || cz + dz >= d) continue;
        const a = c + dx + dz * w;
        if (heights[a] === VOID) continue;
        const rise = heights[c] - heights[a];
        if (rise < -DROP || rise > HOP_UP) continue;
        const dist = dx && dz ? 1.414 : 1;
        let step = dist + extra + Math.max(0, -rise - 1) * 0.3;
        if (!walkable(a, c, dist)) {
          if (dist > 1) continue;
          step += HOP_COST + rise;
        } else if (dist > 1 && !(walkable(a, c + dx, 1) && walkable(a, c + dz * w, 1))) continue;
        // Rounded like the array it goes into, or `popped > cost[c]` throws good cells away.
        const total = Math.fround(cost[c] + step);
        if (total >= cost[a]) continue;
        cost[a] = total;
        next[a] = c;
        push(total, a);
      }
  }
}

/** Once per fixed step while there are enemies, or an arena ahead. */
export function stepNav(busy: boolean) {
  if (!fixed) {
    if (!busy) return;
    const { x, z } = player.pos;
    if (!w || Math.max(Math.abs(x - x0 - w / 2), Math.abs(z - z0 - d / 2)) > FREE_RADIUS / 2)
      setGrid(x - FREE_RADIUS, z - FREE_RADIUS, x + FREE_RADIUS, z + FREE_RADIUS);
  }
  if (sampled < w * d) {
    const until = performance.now() + SAMPLE_MS;
    do for (let k = 0; k < 16 && sampled < w * d; k++) sample(sampled++);
    while (sampled < w * d && performance.now() < until);
    return;
  }
  if (!busy) return;
  if (!building) startField();
  growField();
}

/** Ground height from the grid, or null outside it. */
export function navHeight(x: number, z: number) {
  const c = cellAt(x, z);
  return c < 0 || heights[c] === VOID ? null : heights[c];
}

/** Can it walk in a straight line, without walls or falls? Off the grid nobody knows, so it may try. */
export function clearWalk(a: Vector3, bx: number, bz: number) {
  let c = cellAt(a.x, a.z);
  if (c < 0 || sampled < w * d) return true;
  const len = Math.hypot(bx - a.x, bz - a.z);
  const n = Math.ceil(len / 0.5);
  for (let i = 1; i <= n; i++) {
    const to = cellAt(a.x + ((bx - a.x) * i) / n, a.z + ((bz - a.z) * i) / n);
    if (to === c) continue;
    if (to < 0) return true;
    if (!walkable(c, to, 1.2) || heights[c] - heights[to] > 2) return false;
    c = to;
  }
  return true;
}

/** Where to go next: fills `out` with a point on the way to the player. */
export function nextStep(pos: Vector3, out: Vector3): "walk" | "hop" | null {
  let c = cellAt(pos.x, pos.z);
  if (!usable || c < 0 || front.next[c] < 0) return null;
  const put = (i: number) => out.set(x0 + (i % w) + 0.5, heights[i], z0 + Math.floor(i / w) + 0.5);
  const first = front.next[c];
  if (!walkable(c, first, 1.414)) {
    put(first);
    return "hop";
  }
  // Look a few cells ahead, for smooth curves.
  c = first;
  put(c);
  for (let i = 0; i < 3; i++) {
    const n = front.next[c];
    if (n < 0 || !walkable(c, n, 1.414) || nearWall(n)) break;
    put((c = n));
  }
  return "walk";
}

/** Steps of walking left to the player (Infinity = no way known). */
export function pathCost(pos: Vector3) {
  const c = cellAt(pos.x, pos.z);
  return usable && c >= 0 ? front.cost[c] : Infinity;
}

/** Flat and open for two cells around: room for any body that can reappear. */
function roomy(c: number) {
  for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (!(Math.abs(heights[c + dx + dz * w] - heights[c]) < 1.2)) return false;
  return true;
}

/** A random place some way from the player that leads to them, or null. */
export function reachablePoint(out: Vector3, min = 12, max = 28) {
  if (!usable) return null;
  for (let i = 0; i < 300; i++) {
    const c = Math.floor(Math.random() * w * d);
    if (front.cost[c] < min || front.cost[c] > max || !roomy(c)) continue;
    return out.set(x0 + (c % w) + 0.5, heights[c], z0 + Math.floor(c / w) + 0.5);
  }
  return null;
}
