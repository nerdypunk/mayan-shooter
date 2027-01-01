// How ground enemies find the player: a grid of ground heights over the arena, and a flow field
// from the player outwards that every enemy reads. Built a little per step, so it never hitches.
//
// The grid keeps the top surface of each cell, which suits Copán: open air, platforms and stairs. Cells
// under a roof (portals, tunnels: `setNavArea`'s `covered`) get a second layer with the floor below it.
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
/** What the player is asked to jump: they can do 3.4. */
const GUIDE_HOP = 2.6;
/** In metres of walking: the trail takes the stairs unless they are far out of the way. */
const GUIDE_HOP_COST = 45;
const DROP = 16;
const HOP_COST = 7;
const WALL_COST = 1.5;
const SAMPLE_MS = 2;
const POPS_PER_STEP = 1800;
/** Nobody hunts from further away than this. */
const MAX_COST = 150;
const GUIDE_POPS = 2500;
/** The grid is measured in squares of this many metres, the nearest to the player first. */
const TILE = 16;
const FREE_RADIUS = 45;
/** The way around keeps within this of the player, and pays this much for walking in their sight or on a taken route. */
const FLANK_RADIUS = 58;
const FLANK_COST = 210;
/** Steps along the trail where a running player is cut off. */
const CUT_OFF = 16;
const SIGHT_COST = 1.6;
const TAKEN_COST = 4;
/** That close to the end of the way around it looks for the player. */
const ARRIVED = 5;
/** What the player can see is worked out this far, with rays over the height grid. */
const SIGHT_RADIUS = 46;
const SIGHT_RAYS = 288;
/** How high a creature sticks out of the ground, more or less. */
const BODY = 1.1;
/** Ground this far over somebody's feet is a roof. */
const OVERHEAD = 4;
const VOID = -1000;
const DOWN = new Vector3(0, -1, 0);

let x0 = 0;
let z0 = 0;
let w = 0;
let d = 0;
let fixed = false;
/** Roofed passages: y = the floor. */
let covered: Box[] = [];
let heights = new Float32Array(0);
let sloped = new Uint8Array(0);
/** By column: in the player's sight, and on the way of somebody who goes straight in. */
let inSight = new Uint8Array(0);
let taken = new Uint8Array(0);
let tiles: number[] = [];
let measured = 0;

interface Field {
  cost: Float32Array;
  next: Int32Array;
}
const field = (n: number): Field => ({ cost: new Float32Array(n).fill(Infinity), next: new Int32Array(n).fill(-1) });

/** The way to one spot from everywhere, worked out a little per step. */
class Flow {
  /** The finished field, and the one being worked out. */
  front = field(0);
  back = field(0);
  usable = false;
  building = false;
  private heapCost: number[] = [];
  private heapCell: number[] = [];
  constructor(
    private maxCost: number,
    private hopUp: number,
    private hopCost: number,
    /** What a column costs on top, or Infinity to keep out of it. */
    private toll?: (column: number) => number,
  ) {}

  resize(n: number) {
    this.front = field(n);
    this.back = field(n);
    this.usable = this.building = false;
  }
  forget() {
    this.usable = this.building = false;
  }

  private push(cost: number, cell: number) {
    const { heapCost, heapCell } = this;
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
  private pop() {
    const { heapCost, heapCell } = this;
    const cell = heapCell[0];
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

  /** Begin again from around this spot. */
  start(x: number, feet: number, z: number, around: number) {
    this.back.cost.fill(Infinity);
    this.back.next.fill(-1);
    this.heapCost.length = this.heapCell.length = 0;
    for (let dz = -around; dz <= around; dz++)
      for (let dx = -around; dx <= around; dx++) {
        const c = layerAt(cellAt(x + dx, z + dz), feet);
        // Never from the roof over their head: the crowd would gather up there.
        if (c < 0 || heights[c] === VOID || heights[c] - feet > OVERHEAD) continue;
        const cost = Math.fround(dx || dz ? Math.hypot(dx, dz) * 6 + Math.abs(heights[c] - feet) * 6 : 0);
        this.back.cost[c] = cost;
        this.push(cost, c);
      }
    this.building = true;
  }

  grow(pops: number) {
    const { cost, next } = this.back;
    const layer = w * d;
    for (let n = 0; n < pops; n++) {
      const now = this.heapCost[0];
      if (now === undefined || now > this.maxCost) {
        [this.front, this.back] = [this.back, this.front];
        this.building = false;
        this.usable = true;
        return;
      }
      const c = this.pop();
      if (now > cost[c]) continue;
      const column = c % layer;
      const cx = column % w;
      const cz = (column / w) | 0;
      const extra = (nearWall(c) ? WALL_COST : 0) + (this.toll?.(column) ?? 0);
      if (extra === Infinity) continue;
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          if ((!dx && !dz) || cx + dx < 0 || cz + dz < 0 || cx + dx >= w || cz + dz >= d) continue;
          for (let a = column + dx + dz * w; a < heights.length; a += layer) {
            if (heights[a] === VOID || !joined(a, c)) continue;
            const rise = heights[c] - heights[a];
            if (rise < -DROP || rise > this.hopUp) continue;
            const dist = dx && dz ? 1.414 : 1;
            let step = dist + extra + Math.max(0, -rise - 1) * 0.3;
            if (!walkable(a, c, dist)) {
              if (dist > 1) continue;
              step += this.hopCost + rise;
            } else if (dist > 1 && !(open(a, column + dx, 1) && open(a, column + dz * w, 1))) continue;
            // Rounded like the array it goes into, or `now > cost[c]` throws good cells away.
            const total = Math.fround(cost[c] + step);
            if (total >= cost[a]) continue;
            cost[a] = total;
            next[a] = c;
            this.push(total, a);
          }
        }
    }
  }
}
/** To the player, for the creatures; and to the objective, for the player. */
const hunt = new Flow(MAX_COST, HOP_UP, HOP_COST);
const guide = new Flow(Infinity, GUIDE_HOP, GUIDE_HOP_COST);
/** To where the player is heading, out of their sight and by streets nobody else is using. */
const flank = new Flow(FLANK_COST, HOP_UP, HOP_COST, (column) => {
  const dist = Math.hypot(x0 + (column % w) + 0.5 - player.pos.x, z0 + Math.floor(column / w) + 0.5 - player.pos.z);
  if (dist > FLANK_RADIUS) return Infinity;
  return dist < 6 ? 0 : inSight[column] * SIGHT_COST + taken[column] * TAKEN_COST;
});
let flankWanted = false;
/** The hunt and the flank take turns: whose it is. */
let flankTurn = false;
let goal: Vector3 | null = null;

function setGrid(minX: number, minZ: number, maxX: number, maxZ: number) {
  x0 = Math.floor(minX);
  z0 = Math.floor(minZ);
  w = Math.ceil(maxX) - x0;
  d = Math.ceil(maxZ) - z0;
  const n = w * d;
  heights = new Float32Array(n * 2).fill(VOID);
  sloped = new Uint8Array(n * 2);
  inSight = new Uint8Array(n);
  taken = new Uint8Array(n);
  stamp = new Int32Array(n * 2);
  cameFrom = new Int32Array(n * 2);
  stamps = 0;
  flank.resize(n * 2);
  hunt.resize(n * 2);
  guide.resize(n * 2);
  tiles = [];
  measured = 0;
  for (let tz = 0; tz * TILE < d; tz++) for (let tx = 0; tx * TILE < w; tx++) tiles.push(tz * 1000 + tx);
  const near = (t: number) => Math.hypot(x0 + ((t % 1000) + 0.5) * TILE - player.pos.x, z0 + (Math.floor(t / 1000) + 0.5) * TILE - player.pos.z);
  tiles.sort((a, b) => near(b) - near(a));
}

/**
 * Work on this box from now on, or null to follow the player. `roofs` are the passages under something.
 * The world doesn't change, so asking for the same box again (a restart) keeps what was measured.
 */
export function setNavArea(box: Box | null, roofs: Box[] = []) {
  if (box && fixed && w && Math.floor(box[0]) === x0 && Math.floor(box[2]) === z0) {
    hunt.forget();
    flank.forget();
    guide.forget();
    goal = null;
    return;
  }
  fixed = !!box;
  goal = null;
  covered = roofs;
  if (box) setGrid(box[0], box[2], box[3], box[5]);
  else {
    w = d = 0;
    tiles = [];
    hunt.forget();
    flank.forget();
    guide.forget();
  }
}
/** The physics world is gone: what was measured in it too. */
export function forgetNav() {
  fixed = false;
  setNavArea(null);
}

const from = new Vector3();
const CORNERS = [[0, 0], [0.35, 0.35], [-0.35, 0.35], [0.35, -0.35], [-0.35, -0.35]];
/** The invisible walls at the edge of the map end up here, over everything else. Only bodies feel them. */
const WALL_TOP = 50;
/** An edge runs through it: take the highest of its corners too. */
function sampleCorners(i: number) {
  if (heights[i] === VOID) return;
  const x = x0 + (i % w) + 0.5;
  const z = z0 + Math.floor(i / w) + 0.5;
  for (const [dx, dz] of CORNERS) {
    const hit = raycast(from.set(x + dx, SKY, z + dz), DOWN, SKY + 60);
    if (hit) heights[i] = Math.max(heights[i], hit.point.y);
  }
}
function sample(i: number) {
  const x = x0 + (i % w) + 0.5;
  const z = z0 + Math.floor(i / w) + 0.5;
  const hit = raycast(from.set(x, SKY, z), DOWN, SKY + 60, MOVE_FILTER);
  if (!hit || hit.point.y > WALL_TOP) return;
  const top = hit.point.y;
  heights[i] = top;
  sloped[i] = hit.normal.y < 0.9 ? 1 : 0;
  for (const o of [i - 1, i + 1, i - w, i + w])
    if (heights[o] !== undefined && heights[o] !== VOID && Math.abs(heights[o] - top) > 0.05) {
      sampleCorners(o);
      sampleCorners(i);
    }
  const roof = covered.find((b) => x > b[0] && z > b[2] && x < b[3] && z < b[5]);
  if (!roof) return;
  const head = roof[1] + 2;
  let floor = VOID;
  for (const [dx, dz] of CORNERS) {
    const hit = raycast(from.set(x + dx, head, z + dz), DOWN, 12);
    // Started inside something: a pillar or the side of the tunnel.
    if (!hit || hit.distance < 0.01) return;
    floor = Math.max(floor, hit.point.y);
  }
  if (floor < top - 2) heights[w * d + i] = floor;
}

function measure() {
  const until = performance.now() + SAMPLE_MS;
  while (tiles.length) {
    const t = tiles[tiles.length - 1];
    const cx = (t % 1000) * TILE + (measured % TILE);
    const cz = Math.floor(t / 1000) * TILE + Math.floor(measured / TILE);
    if (cx < w && cz < d) sample(cz * w + cx);
    if (++measured === TILE * TILE) {
      measured = 0;
      tiles.pop();
    }
    if (performance.now() > until) return;
  }
}

const cellAt = (x: number, z: number) => {
  const cx = Math.floor(x) - x0;
  const cz = Math.floor(z) - z0;
  return cx < 0 || cz < 0 || cx >= w || cz >= d ? -1 : cz * w + cx;
};
const walkable = (a: number, b: number, dist: number) => heights[b] - heights[a] <= (sloped[a] || sloped[b] ? RAMP * dist : STEP_UP);
/** The layer of this column closest to a height. */
const layerAt = (column: number, y: number) => {
  if (column < 0) return -1;
  const under = column + w * d;
  return heights[under] !== VOID && Math.abs(heights[under] - y) < Math.abs(heights[column] - y) ? under : column;
};
/** Against the walls of a roofed room the floor isn't known, only the roof: then it is the floor beside it. */
function cellOf(p: Vector3) {
  const column = cellAt(p.x, p.z);
  const c = layerAt(column, p.y);
  if (c < 0 || heights[c] === VOID || heights[c] - p.y < OVERHEAD) return c;
  let best = c;
  let top = Infinity;
  for (let dz = -2; dz <= 2; dz++)
    for (let dx = -2; dx <= 2; dx++) {
      const o = cellAt(p.x + dx, p.z + dz);
      if (o < 0) continue;
      const under = o + w * d;
      const far = Math.hypot(dx, dz);
      if (heights[under] === VOID || Math.abs(heights[under] - p.y) > 2 || far >= top) continue;
      best = under;
      top = far;
    }
  return best;
}
/** From one layer to the other only on the level: nobody drops through a roof. */
const joined = (a: number, b: number) => a >= w * d === b >= w * d || Math.abs(heights[a] - heights[b]) < 1;
/** Can it walk from cell a to some layer of this column? */
const open = (a: number, column: number, dist: number) => {
  const b = layerAt(column, heights[a]);
  return heights[b] !== VOID && joined(a, b) && walkable(a, b, dist);
};

function nearWall(c: number) {
  const column = c % (w * d);
  const x = column % w;
  return (
    (x > 0 && !open(c, column - 1, 1)) ||
    (x < w - 1 && !open(c, column + 1, 1)) ||
    (column >= w && !open(c, column - w, 1)) ||
    (column < w * (d - 1) && !open(c, column + w, 1))
  );
}

/** Lead the player to this spot (on the ground), or null. Ready when `guideCost` is a number. */
export function setGuide(to: Vector3 | null) {
  goal = to?.clone() ?? null;
  guide.forget();
}

/** Once per fixed step. */
export function stepNav() {
  if (!fixed) {
    const { x, z } = player.pos;
    if (!w || Math.max(Math.abs(x - x0 - w / 2), Math.abs(z - z0 - d / 2)) > FREE_RADIUS / 2)
      setGrid(x - FREE_RADIUS, z - FREE_RADIUS, x + FREE_RADIUS, z + FREE_RADIUS);
  }
  if (tiles.length) measure();
  // The guide needs the whole map: measure first.
  if (goal && !guide.usable && !tiles.length) {
    if (!guide.building) guide.start(goal.x, goal.y, goal.z, 0);
    guide.grow(GUIDE_POPS);
  }
  // Around the player too: on top of a stela, the crowd gathers at its base.
  const flow = flankTurn ? flank : hunt;
  if (!flow.building) {
    if (!flankTurn) scanSight();
    if (flankTurn) foresee(ahead);
    else ahead.copy(player.pos).setY(player.pos.y - PLAYER_FEET);
    flow.start(ahead.x, ahead.y, ahead.z, 3);
  }
  flow.grow(POPS_PER_STEP);
  if (!flow.building) flankTurn = flankWanted && !flankTurn;
}

const ahead = new Vector3();
/** Where the player will be shortly: along the trail if that is where they are going, else straight on. */
function foresee(out: Vector3) {
  out.copy(player.pos).setY(player.pos.y - PLAYER_FEET);
  const { x, z } = player.vel;
  if (Math.hypot(x, z) < 5) return;
  const [next] = guidePath(out, 1, CUT_OFF);
  if (next && (next.x - out.x) * x + (next.z - out.z) * z > 0) return void out.copy(next);
  for (const t of [1.6, 1, 0.5]) {
    if (!clearWalk(out, out.x + x * t, out.z + z * t)) continue;
    out.set(out.x + x * t, navHeight(out.x + x * t, out.z + z * t) ?? out.y, out.z + z * t);
    return;
  }
}

/** Is anybody going around? Without it the second field isn't worked out. */
export function wantFlank(yes: boolean) {
  flankWanted = yes;
  if (!yes) flank.usable = false;
}

/** Which columns the player can see a body in: rays over the heights, each remembering the steepest thing so far. */
function scanSight() {
  inSight.fill(0);
  if (isCovered(player.pos)) return;
  const eye = player.eye.y;
  for (let i = 0; i < SIGHT_RAYS; i++) {
    const a = (i / SIGHT_RAYS) * Math.PI * 2;
    const sin = Math.sin(a);
    const cos = Math.cos(a);
    let steepest = -Infinity;
    for (let r = 1.5; r < SIGHT_RADIUS; r += 0.9) {
      const c = cellAt(player.pos.x + sin * r, player.pos.z + cos * r);
      if (c < 0) break;
      if (heights[c] === VOID) continue;
      if ((heights[c] + BODY - eye) / r >= steepest) inSight[c] = 1;
      steepest = Math.max(steepest, (heights[c] - eye) / r);
    }
  }
}

/** Out of the player's sight here? */
export function hidden(p: Vector3) {
  const c = cellAt(p.x, p.z);
  return c >= 0 && !inSight[c];
}

export const clearTaken = () => void taken.fill(0);
/** Somebody goes straight in from here: the others should find another way. */
export function markTaken(pos: Vector3) {
  let c = cellOf(pos);
  if (!hunt.usable || c < 0) return;
  for (let i = 0; i < 70 && c >= 0; i++, c = hunt.front.next[c]) {
    if (i % 2) continue;
    const column = c % (w * d);
    const cx = column % w;
    const cz = (column / w) | 0;
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (cx + dx >= 0 && cz + dz >= 0 && cx + dx < w && cz + dz < d) taken[column + dx + dz * w] = 1;
  }
}

let stamp = new Int32Array(0);
let cameFrom = new Int32Array(0);
let stamps = 0;
const queue: number[] = [];
const spotAt = new Vector3();
/**
 * The best place out of the player's sight that it can walk to in about `reach` steps, at least `min` metres
 * from the player and closest to `near` if given. Fills `out` with the place and `via` with the first stretch
 * of the way. False if everything around is in the open.
 */
export function shelter(pos: Vector3, out: Vector3, via: Vector3, reach: number, min: number, near?: Vector3) {
  const start = cellOf(pos);
  if (start < 0 || heights[start] === VOID) return false;
  const layer = w * d;
  const sx = (start % layer) % w;
  const sz = ((start % layer) / w) | 0;
  stamps++;
  stamp[start] = stamps;
  cameFrom[start] = -1;
  queue.length = 0;
  queue.push(start);
  let best = -1;
  let top = Infinity;
  for (let q = 0; q < queue.length; q++) {
    const c = queue[q];
    const column = c % layer;
    const cx = column % w;
    const cz = (column / w) | 0;
    pointOf(c, spotAt);
    const walked = Math.hypot(cx - sx, cz - sz);
    const toPlayer = Math.hypot(spotAt.x - player.pos.x, spotAt.z - player.pos.z);
    if (!inSight[column] && toPlayer >= min) {
      const score = walked + (near ? 0.6 * Math.hypot(spotAt.x - near.x, spotAt.z - near.z) : 0);
      if (score < top) {
        top = score;
        best = c;
        if (!near) break;
      }
    }
    for (const [dx, dz] of SIDES) {
      if (cx + dx < 0 || cz + dz < 0 || cx + dx >= w || cz + dz >= d || Math.hypot(cx + dx - sx, cz + dz - sz) > reach) continue;
      const to = layerAt(column + dx + dz * w, heights[c]);
      if (stamp[to] === stamps || heights[to] === VOID || !joined(c, to) || !walkable(c, to, 1) || heights[c] - heights[to] > 2) continue;
      stamp[to] = stamps;
      cameFrom[to] = c;
      queue.push(to);
    }
  }
  if (best < 0) return false;
  pointOf(best, out);
  // Back along the way to the first point it can walk to in a straight line.
  for (let c = best; c >= 0; c = cameFrom[c]) {
    pointOf(c, via);
    if (clearWalk(pos, via.x, via.z)) break;
  }
  return true;
}
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Steps of walking from here to the objective; null while it is being worked out, Infinity = no way. */
export function guideCost(pos: Vector3) {
  const c = cellOf(pos);
  return !guide.usable ? null : c < 0 ? Infinity : guide.front.cost[c];
}
/** The next `count` points on the way to the objective, every `gap` metres or so. */
export function guidePath(pos: Vector3, count: number, gap: number) {
  const out: Vector3[] = [];
  let c = cellOf(pos);
  if (!guide.usable || c < 0) return out;
  for (let i = 1; out.length < count; i++) {
    c = guide.front.next[c];
    if (c < 0) break;
    if (i % gap === 0) out.push(pointOf(c, new Vector3()));
  }
  return out;
}

/** Ground height from the grid, or null outside it. */
export function navHeight(x: number, z: number) {
  const c = cellAt(x, z);
  return c < 0 || heights[c] === VOID ? null : heights[c];
}

/** Can it walk in a straight line, without walls or falls? Off the grid nobody knows, so it may try. */
export function clearWalk(a: Vector3, bx: number, bz: number) {
  let c = cellOf(a);
  if (c < 0 || heights[c] === VOID) return true;
  const len = Math.hypot(bx - a.x, bz - a.z);
  const n = Math.ceil(len / 0.5);
  for (let i = 1; i <= n; i++) {
    const to = layerAt(cellAt(a.x + ((bx - a.x) * i) / n, a.z + ((bz - a.z) * i) / n), heights[c]);
    if (to === c) continue;
    if (to < 0) return true;
    if (!joined(c, to) || !walkable(c, to, 1.2) || heights[c] - heights[to] > 2) return false;
    c = to;
  }
  return true;
}

const pointOf = (i: number, out: Vector3) => out.set(x0 + (i % w) + 0.5, heights[i], z0 + Math.floor((i % (w * d)) / w) + 0.5);

/** Where to go next: fills `out` with a point on the way to the player, or on the way around. */
export function nextStep(pos: Vector3, out: Vector3, around = false): "walk" | "hop" | null {
  let c = cellOf(pos);
  const { next } = around && flank.usable && c >= 0 && flank.front.next[c] >= 0 && flank.front.cost[c] > ARRIVED ? flank.front : hunt.front;
  if (!hunt.usable || c < 0 || next[c] < 0) return null;
  const first = next[c];
  if (!walkable(c, first, 1.414)) {
    pointOf(first, out);
    return "hop";
  }
  // Look a few cells ahead, for smooth curves.
  c = first;
  pointOf(c, out);
  for (let i = 0; i < 3; i++) {
    const n = next[c];
    if (n < 0 || !walkable(c, n, 1.414) || nearWall(n)) break;
    pointOf((c = n), out);
  }
  return "walk";
}

/** Steps of walking left to the player (Infinity = no way known). */
export function pathCost(pos: Vector3) {
  const c = cellOf(pos);
  return hunt.usable && c >= 0 ? hunt.front.cost[c] : Infinity;
}

/** Under a roof? */
export const isCovered = (p: Vector3) => cellOf(p) >= w * d && w > 0;

/** Flat and open for two cells around: room for any body that can reappear. */
function roomy(c: number) {
  for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (!(Math.abs(heights[c + dx + dz * w] - heights[c]) < 1.2)) return false;
  return true;
}

/** A random place, in the open or under the player's own roof, this many steps of walking from the player, that leads to them, or null. */
export function reachablePoint(out: Vector3, min = 12, max = 28) {
  if (!hunt.usable) return null;
  const indoors = isCovered(player.pos);
  for (let i = 0; i < 300; i++) {
    const column = cellAt(player.pos.x + (Math.random() * 2 - 1) * max, player.pos.z + (Math.random() * 2 - 1) * max);
    const c = column >= 0 && indoors && heights[column + w * d] !== VOID ? column + w * d : column;
    if (c < 0 || hunt.front.cost[c] < min || hunt.front.cost[c] > max || !roomy(c)) continue;
    return pointOf(c, out);
  }
  return null;
}
