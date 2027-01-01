// Checks the arenas without a browser: builds the same colliders as the game, in Node, and looks for
// ways out of the route, places the player can't leave, and spawns or pickups nobody can reach.
// Then the game's own player controller walks the whole route.
//   node scripts/check-arenas.mjs            (exit code 1 if something is wrong)
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "vite";

Object.assign(globalThis, { window: globalThis, location: { search: "" }, addEventListener() {}, matchMedia: () => ({ matches: false }) });
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const load = (p) => vite.ssrLoadModule(p);

// The copy @react-three/rapier uses, not the older one three's types bring in.
const fromGame = createRequire(createRequire(import.meta.url).resolve("@react-three/rapier"));
const RAPIER = fromGame("@dimforge/rapier3d-compat");
await RAPIER.init();
const { shape } = await load("/src/world/terrainData.ts");
const { buildGreybox } = await load("/src/world/buildGreybox.ts");
const { VoxelWorld } = await load("/src/voxel/voxelWorld.ts");
const deco = await load("/src/voxel/decorate.ts");
const { buildVillage } = await load("/src/voxel/village.ts");
const groups = await load("/src/world/groups.ts");
const site = await load("/src/world/siteData.ts");
const { phys, clock, STEP } = await load("/src/fps/core/system.ts");
const { BARRIER_GROUPS, MOVE_FILTER, WORLD_FILTER, lineOfSight } = await load("/src/fps/core/physics.ts");
const { ARENAS, PRACTICE_TARGETS } = await load("/src/fps/arenas/data.ts");
const { arenaSystem, lockArena, unlockArena } = await load("/src/fps/arenas/arenaSystem.ts");
const { playerSystem, player, teleportPlayer } = await load("/src/fps/player/player.ts");
const { input } = await load("/src/fps/player/input.ts");
const { emit } = await load("/src/fps/core/events.ts");

// ---------------------------------------------------------------- the world
const meta = JSON.parse(readFileSync("public/terrain/copan-heightmap.json", "utf8"));
const bin = readFileSync("public/terrain/copan-heightmap.bin");
const raw = new Uint16Array(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length));
const range = meta.maxElevation - meta.minElevation;
const grid = shape({
  size: meta.size,
  spacing: meta.spacingMeters,
  heights: Float32Array.from(raw, (v) => meta.minElevation + (v / 65535) * range - meta.datumElevation),
});
const voxels = new VoxelWorld(grid);
const g = buildGreybox();
for (const s of g.shapes) voxels.addShape(s);
deco.paintPaths(voxels);
buildVillage(voxels, () => {});
deco.plantTrees(voxels);
deco.plantBushes(voxels);
deco.scatterFragments(voxels);
deco.placeBenches(voxels);

const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
world.timestep = STEP;
const add = (desc, p = [0, 0, 0], group) => {
  desc.setTranslation(...p);
  if (group !== undefined) desc.setCollisionGroups(group);
  return world.createCollider(desc);
};
const C = RAPIER.ColliderDesc;
{
  const { size, spacing, heights } = grid;
  const half = ((size - 1) * spacing) / 2;
  const v = new Float32Array(size * size * 3);
  const idx = [];
  for (let r = 0; r < size; r++)
    for (let c = 0; c < size; c++) {
      const i = r * size + c;
      v.set([-half + c * spacing, heights[i], -half + r * spacing], i * 3);
      if (r < size - 1 && c < size - 1) idx.push(i, i + size, i + 1, i + 1, i + size, i + size + 1);
    }
  add(C.trimesh(v, new Uint32Array(idx)));
}
for (const c of g.cuboids) {
  const d = C.cuboid(...c.halfExtents);
  if (c.rotation) {
    const [x, y, z] = c.rotation.map((a) => a / 2);
    if (x || y) throw new Error("only rotations around z are supported here");
    d.setRotation({ x: 0, y: 0, z: Math.sin(z), w: Math.cos(z) });
  }
  add(d, c.position);
}
for (const r of g.ruins) add(C.trimesh(r.vertices, r.indices));
for (const r of g.ramps) add(C.convexHull(r), undefined, groups.RAMP_GROUPS);
for (let i = 0; i < voxels.colliders.length; i += 6)
  add(C.cuboid(...voxels.colliders.slice(i + 3, i + 6)), voxels.colliders.slice(i, i + 3), groups.DECO_GROUPS);
for (const [x, z, w, d] of site.EXTRA_WALLS) add(C.cuboid(w / 2, 60, d / 2), [x, 0, z], BARRIER_GROUPS);
// Props with their own colliders: the jaguars and the carving over their stairway.
for (const z of [280.6, 289.4]) add(C.cuboid(0.5, 1, 0.5), [92.9, 13, z]);

phys.world = world;
phys.rapier = RAPIER;
playerSystem.attach();
arenaSystem.attach();
world.step();

let failures = 0;
const check = (ok, what, detail = "") => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}${detail ? `: ${detail}` : ""}`);
};
const at = (p) => p.map((v) => Math.round(v * 10) / 10).join(", ");

// ---------------------------------------------------------------- where a body can stand
const CELL = 0.5;
const X0 = -150, X1 = 199, Z0 = -69, Z1 = 389;
const NX = Math.round((X1 - X0) / CELL), NZ = Math.round((Z1 - Z0) / CELL);
const TINY = 1e-3;
const ray = (x, z, from, filter = WORLD_FILTER) => {
  const hit = world.castRay(new RAPIER.Ray({ x, y: from, z }, { x: 0, y: -1, z: 0 }), 100, true, undefined, filter);
  return hit ? from - hit.timeOfImpact : null;
};
const IDENTITY = { x: 0, y: 0, z: 0, w: 1 };
const fits = (x, y, z, radius = 0.35, height = 1.8) => {
  const r = radius - 0.06;
  // Lifted over what the controllers step onto, and so a stair ramp does not count as a wall.
  const lift = Math.max(0.5, radius * 0.8);
  const capsule = new RAPIER.Capsule(Math.max(0.01, (height - lift) / 2 - r), r);
  return !world.intersectionWithShape({ x, y: y + lift + (height - lift) / 2, z }, IDENTITY, capsule, undefined, MOVE_FILTER);
};
const nodes = []; // [x, y, z, ix, iz]
const columns = new Map();
const gates = Object.values(site.GATES);
for (let iz = 0; iz < NZ; iz++)
  for (let ix = 0; ix < NX; ix++) {
    const x = X0 + (ix + 0.5) * CELL + TINY, z = Z0 + (iz + 0.5) * CELL + TINY;
    const ys = [ray(x, z, 70)];
    for (const { at: [a, b, c, d], y } of gates) if (x > a - 1 && x < c + 1 && z > b - 1 && z < d + 1) ys.push(ray(x, z, y + 5));
    const list = [];
    for (const y of new Set(ys)) if (y !== null) list.push(nodes.push([x, y, z, ix, iz]) - 1);
    columns.set(iz * NX + ix, list);
  }

const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2]];
const walled = (x, z) => site.EXTRA_WALLS.some(([cx, cz, w, d]) => Math.abs(x - cx) <= w / 2 && Math.abs(z - cz) <= d / 2);
const JUMP = 3.2; // a double jump; drops have no limit
/** Cells open to a body with these gates closed. */
function openCells(radius, height) {
  const ok = new Uint8Array(nodes.length);
  nodes.forEach(([x, y, z], i) => (ok[i] = fits(x, y, z, radius, height) ? 1 : 0));
  return ok;
}
const playerCells = (() => {
  unlockArena();
  for (const a of ARENAS) emit("arena:cleared", { arena: a.id });
  world.step();
  return openCells();
})();
arenaSystem.reset();
/** Flood from some cells; `up` = how far a step may climb. backward = where can one come FROM. */
function flood(starts, { up = JUMP, down = Infinity, boxes = [], backward = false, cells = playerCells } = {}) {
  const blocked = (n) => boxes.some((b) => n[0] > b[0] - 0.35 && n[0] < b[3] + 0.35 && n[1] + 1 > b[1] && n[1] < b[4] && n[2] > b[2] - 0.35 && n[2] < b[5] + 0.35);
  const seen = new Uint8Array(nodes.length);
  const queue = starts.filter((i) => cells[i]);
  for (const i of queue) seen[i] = 1;
  while (queue.length) {
    const i = queue.pop();
    const n = nodes[i];
    for (const [dx, dz] of STEPS)
      for (const j of columns.get((n[4] + dz) * NX + n[3] + dx) ?? []) {
          // Two cells at once over a ledge: the cell at its foot is too close to the wall to stand in.
          if (Math.abs(dx) + Math.abs(dz) === 2 && !(dx && dz) && (walled(n[0] + (dx * CELL) / 2, n[2] + (dz * CELL) / 2) || !(columns.get((n[4] + dz / 2) * NX + n[3] + dx / 2) ?? []).some((m) => nodes[m][1] < Math.max(n[1], nodes[j][1]) + 0.1))) continue;
          if (seen[j] || !cells[j] || n[3] + dx < 0 || n[3] + dx >= NX) continue;
          const climb = (nodes[j][1] - n[1]) * (backward ? -1 : 1);
          if (climb > up || climb < -down || blocked(nodes[j])) continue;
          seen[j] = 1;
          queue.push(j);
        }
  }
  return seen;
}
const nearest = ([x, y, z], reach = 1.5) => {
  let best = -1, dist = reach;
  nodes.forEach((n, i) => {
    const d = Math.hypot(n[0] - x, (n[1] - y) * 0.5, n[2] - z);
    if (playerCells[i] && d < dist) [best, dist] = [i, d];
  });
  return best;
};
/** Groups of cells that touch, biggest first, as text. */
function clusters(list) {
  const left = new Set(list);
  const out = [];
  while (left.size) {
    const [first] = left;
    left.delete(first);
    const group = [first];
    for (let k = 0; k < group.length; k++) {
      const n = nodes[group[k]];
      for (let dz = -2; dz <= 2; dz++)
        for (let dx = -2; dx <= 2; dx++) for (const j of columns.get((n[4] + dz) * NX + n[3] + dx) ?? []) if (left.delete(j)) group.push(j);
    }
    out.push(group);
  }
  return out.sort((a, b) => b.length - a.length).slice(0, 8).map((c) => `${c.length} cells around (${at(nodes[c[c.length >> 1]].slice(0, 3))})`).join("; ");
}
const ground = ([x, y, z]) => [x, ray(x, z, y) ?? y, z];
const inBox = (n, b, pad = 0) => n[0] > b[0] - pad && n[2] > b[2] - pad && n[0] < b[3] + pad && n[2] < b[5] + pad && n[1] + 0.9 > b[1] && n[1] + 0.9 < b[4];

{
  const loose = [];
  for (let i = 0; i < voxels.colliders.length; i += 6) {
    const [x, y, z] = voxels.colliders.slice(i, i + 3);
    const known = site.FIXED_TREES.some((t) => Math.hypot(t.position[0] - x, t.position[1] - z) < 3);
    if (!known && site.CLEAR_AREAS.some(([x0, z0, x1, z1]) => x > x0 && z > z0 && x < x1 && z < z1)) loose.push(at([x, y, z]));
  }
  check(!loose.length, "nothing solid on the route that the layout doesn't list", loose.join(" | "));
}

// ---------------------------------------------------------------- stages of the route
const ROUTE = [[-101, -38, 53, 88], [-10, 87, 79, 232], [18, 190, 90, 245], [48, 231, 140, 314]];
/** What each arena's barriers close off [minX, minZ, maxX, maxZ]. */
const BOUNDS = { "great-plaza": [-74, -37, 52, 86.5], ballcourt: [-8, 116.5, 79, 191], acropolis: [49, 231, 138.5, 313] };
const start = nearest([site.PLAYER_SPAWN[0], 0, site.PLAYER_SPAWN[2]]);
let entry = start;
for (const [k, a] of ARENAS.entries()) {
  const exits = ARENAS.slice(k).flatMap((x) => x.exits);
  const walk = flood([entry], { boxes: exits });
  const reach = nodes.map((_, i) => i).filter((i) => walk[i]);
  const outside = reach.filter((i) => !ROUTE.some(([x0, z0, x1, z1]) => nodes[i][0] > x0 && nodes[i][0] < x1 && nodes[i][2] > z0 && nodes[i][2] < z1));
  check(!outside.length, `${a.id}: no way off the route before it`, clusters(outside));
  const goal = reach.filter((i) => inBox(nodes[i], a.trigger));
  check(goal.length, `${a.id}: reachable`, `${goal.length} cells`);
  const back = flood(goal, { boxes: exits, backward: true });
  const stuck = reach.filter((i) => !back[i]);
  check(!stuck.length, `${a.id}: every place before it leads to it`, clusters(stuck));

  // Locked
  const boxes = [...exits, ...a.barriers];
  const center = nearest(ground(a.spawns.find((s) => s.type === "ground").at));
  const [bx0, bz0, bx1, bz1] = BOUNDS[a.id];
  const fight = flood([center], { boxes });
  const inside = nodes.map((_, i) => i).filter((i) => fight[i]);
  const leaks = inside.filter((i) => !(nodes[i][0] > bx0 && nodes[i][2] > bz0 && nodes[i][0] < bx1 && nodes[i][2] < bz1));
  check(!leaks.length, `${a.id}: sealed while it is locked`, clusters(leaks));
  const home = flood([center], { boxes, backward: true });
  const traps = inside.filter((i) => !home[i]);
  check(!traps.length, `${a.id}: no place in it is a trap`, clusters(traps));
  const missed = goal.filter((i) => !fight[i]);
  check(!missed.length, `${a.id}: the trigger never leaves the player outside`, clusters(missed));

  // Ground enemies: no jumps, short steps, and they may drop down.
  const ways = flood([center], { boxes, up: 0.75 });
  const wide = openCells(1.12, 2.9);
  const heavy = flood([center], { boxes, up: 0.75, cells: wide });
  for (const s of a.spawns) {
    const p = s.type === "air" ? s.at : ground(s.at);
    const clear = fits(p[0], p[1], p[2], 1.15, 2.9);
    if (s.type === "air") check(clear && inBox(p, a.trigger), `${a.id}/${s.id}: clear air`, at(p));
    else {
      const from = flood([nearest(p)], { boxes, up: 0.75 });
      check(clear && from[center] && fight[nearest(p)], `${a.id}/${s.id}: an enemy has room and can walk to the floor`, at(p));
      if (!wide[nearest(p)] || !heavy[nearest(p)]) console.log(`     note: the heavy can only drop from ${a.id}/${s.id}, not climb back`);
    }
  }
  const floor = inside.length;
  console.log(`     ${Math.round(floor * CELL * CELL)} m2 to stand on; walkers reach ${Math.round((inside.filter((i) => ways[i]).length / floor) * 100)}%, the heavy ${Math.round((inside.filter((i) => heavy[i]).length / floor) * 100)}%`);
  for (const p of a.pickups) {
    const q = ground(p.at);
    const n = nearest(q, 1);
    check(n >= 0 && (walk[n] || fight[n]), `${a.id}: ${p.kind} at ${at(q)} can be picked up`);
  }
  // From wherever you stand, some spawn is hidden or far.
  const open = inside.filter((_, i) => i % 97 === 0);
  const V = player.pos.constructor;
  let bad = 0;
  for (const i of open) {
    const n = nodes[i];
    const eye = new V(n[0], n[1] + 1.6, n[2]);
    const good = a.spawns.filter((s) => s.type === "ground").filter((s) => {
      const p = ground(s.at);
      const d = Math.hypot(p[0] - n[0], p[2] - n[2]);
      return d > 10 && (d > 30 || !lineOfSight(eye, new V(p[0], p[1] + 1.2, p[2])));
    });
    if (good.length < 3) bad++;
  }
  check(!bad, `${a.id}: everywhere has 3+ ground spawns that are far or out of sight`, `${bad} of ${open.length} samples`);
  entry = center;
}
for (const p of PRACTICE_TARGETS) check(fits(...ground(p), 0.45, 1.9), `practice target at ${at(p)} has room`);

// ---------------------------------------------------------------- the real controller walks it
const V3 = player.pos.constructor;
let wish = { x: 0, z: 0 };
Object.defineProperty(input, "moveX", { get: () => wish.x });
Object.defineProperty(input, "moveZ", { get: () => wish.z });
function tick() {
  clock.time += STEP;
  playerSystem.step(STEP);
  world.step();
}
/** Runs at each point in turn, jumping when it stops moving. Returns how far it got and its jumps. */
function run(points, limit = 20) {
  let jumps = 0;
  for (const [k, p] of points.entries()) {
    const to = new V3(...p);
    let still = 0;
    let t = 0;
    for (; t < limit; t += STEP) {
      const d = Math.hypot(to.x - player.pos.x, to.z - player.pos.z);
      if (d < 1) break;
      player.yaw = Math.atan2(player.pos.x - to.x, player.pos.z - to.z);
      wish = { x: 0, z: -1 };
      const before = player.pos.clone();
      tick();
      still = before.distanceTo(player.pos) < 0.02 ? still + STEP : 0;
      if (still > 0.25) {
        input.pressed.jump = true;
        jumps++;
        still = 0;
      }
    }
    if (t >= limit) return { ok: false, k, jumps };
  }
  return { ok: true, jumps };
}
arenaSystem.reset();
const [sx, , sz] = site.PLAYER_SPAWN;
teleportPlayer(sx, 1.5, sz);
for (let i = 0; i < 60; i++) tick();
for (const a of ARENAS) {
  const [x, y, z] = ground(a.approach[0].map((v, i) => (i === 1 ? v + 2 : v)));
  teleportPlayer(x, y + 1, z);
  const r = run(a.approach);
  check(r.ok && r.jumps === 0, `running the trail to ${a.id} without a jump`, `${r.ok ? "arrived" : `stopped before point ${r.k}`} at ${at(player.pos.toArray())}, ${r.jumps} jumps`);
  const p = player.pos.toArray();
  check(inBox([p[0], p[1] - 0.9, p[2]], a.trigger), `the trail to ${a.id} ends inside its trigger`, at(p));
  lockArena(a.id);
  unlockArena();
  emit("arena:cleared", { arena: a.id });
  world.step();
}

// Random running and jumping: ending up anywhere, the player must still be able to get moving.
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
arenaSystem.reset();
for (const [k, a] of ARENAS.entries()) {
  if (k) emit("arena:cleared", { arena: ARENAS[k - 1].id });
  lockArena(a.id);
  let out = 0, stuck = [];
  for (let b = 0; b < 40; b++) {
    const s = a.spawns.filter((q) => q.type === "ground")[b % a.spawns.filter((q) => q.type === "ground").length];
    const q = ground(s.at);
    teleportPlayer(q[0], q[1] + 1, q[2]);
    let mark = player.pos.clone(), since = 0;
    for (let t = 0; t < 60 * 40; t++) {
      if (t % 45 === 0) {
        player.yaw = rnd() * Math.PI * 2;
        wish = { x: 0, z: -1 };
      }
      if (rnd() < 0.03) input.pressed.jump = true;
      tick();
      if (player.pos.distanceTo(mark) > 2.5) [mark, since] = [player.pos.clone(), 0];
      else if (++since === 60 * 12) stuck.push(at(player.pos.toArray()));
    }
    const p = player.pos.toArray();
    const [x0, z0, x1, z1] = BOUNDS[a.id];
    if (p[0] < x0 || p[2] < z0 || p[0] > x1 || p[2] > z1) {
      out++;
      console.log("     left at", at(p));
    }
  }
  check(!out && !stuck.length, `${a.id}: 40 random runs of 40 s stay inside and never get stuck`, stuck.slice(0, 6).join(" | "));
  unlockArena();
}
console.log(failures ? `\n${failures} problems` : "\nAll good");
await vite.close();
process.exit(failures ? 1 : 0);
