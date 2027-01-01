// Checks the places of the open map (src/fps/arenas/places.ts) against the game's own colliders, in
// Node and without a browser: what can be reached, what can't be left, and whether spawns, objectives
// and pickups are usable. Then the game's own player controller runs every route, both ways.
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
const { BARRIER_GROUPS, MOVE_FILTER, WORLD_FILTER } = await load("/src/fps/core/physics.ts");
const { PRACTICE_TARGETS } = await load("/src/fps/arenas/data.ts");
const { PLACES, LINKS, hubOf } = await load("/src/fps/arenas/places.ts");
const { playerSystem, player, teleportPlayer } = await load("/src/fps/player/player.ts");
const { input } = await load("/src/fps/player/input.ts");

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
{
  // Boundary.tsx, with the entrance gate closed: nothing to check out there.
  const { minX, maxX, minZ, maxZ } = site.BOUNDS;
  for (const z of [minZ - 0.5, maxZ + 0.5]) add(C.cuboid((maxX - minX) / 2 + 1, 60, 0.5), [(minX + maxX) / 2, 0, z], BARRIER_GROUPS);
  for (const x of [minX - 0.5, maxX + 0.5]) add(C.cuboid(0.5, 60, (maxZ - minZ) / 2 + 1), [x, 0, (minZ + maxZ) / 2], BARRIER_GROUPS);
}
// Props with their own colliders: the jaguars and the carving over their stairway.
for (const z of [280.6, 289.4]) add(C.cuboid(0.5, 1, 0.5), [92.9, 13, z]);

phys.world = world;
phys.rapier = RAPIER;
playerSystem.attach();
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
const C16 = site.ROSALILA.chamber;
const T16 = site.ROSALILA.tunnel;
for (let iz = 0; iz < NZ; iz++)
  for (let ix = 0; ix < NX; ix++) {
    const x = X0 + (ix + 0.5) * CELL + TINY, z = Z0 + (iz + 0.5) * CELL + TINY;
    const ys = [ray(x, z, 70)];
    // Inside Temple 16 there is a second floor to stand on, under the roof.
    if ((x > C16.x0 && x < C16.x1 && z > C16.z0 && z < C16.z1) || (x >= C16.x1 && x < T16.fromX && Math.abs(z - T16.z) < T16.width / 2)) ys.push(ray(x, z, site.ROSALILA.baseY + 3));
    const list = [];
    for (const y of new Set(ys)) if (y !== null) list.push(nodes.push([x, y, z, ix, iz]) - 1);
    columns.set(iz * NX + ix, list);
  }

const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2]];
const walled = (x, z) => site.EXTRA_WALLS.some(([cx, cz, w, d]) => Math.abs(x - cx) <= w / 2 && Math.abs(z - cz) <= d / 2);
const JUMP = 3.2; // a double jump; drops have no limit
/** Cells where a body of this size has room. */
function openCells(radius, height) {
  const ok = new Uint8Array(nodes.length);
  nodes.forEach(([x, y, z], i) => (ok[i] = fits(x, y, z, radius, height) ? 1 : 0));
  return ok;
}
const playerCells = openCells();
/** Flood from some cells; `up` = how far a step may climb. backward = where can one come FROM. */
function flood(starts, { up = JUMP, down = Infinity, backward = false, cells = playerCells } = {}) {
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
          if (climb > up || climb < -down) continue;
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
const inBox = (n, b) => n[0] > b[0] && n[2] > b[2] && n[0] < b[3] && n[2] < b[5] && n[1] + 0.9 > b[1] && n[1] + 0.9 < b[4];

const V3 = player.pos.constructor;
let wish = { x: 0, z: 0 };
Object.defineProperty(input, "moveX", { get: () => wish.x });
Object.defineProperty(input, "moveZ", { get: () => wish.z });
function tick() {
  clock.time += STEP;
  playerSystem.step(STEP);
  world.step();
}
/** Can a player who just runs and jumps, in one of twelve directions, get 15 m away? */
function escapes([x, y, z]) {
  for (let k = 0; k < 12; k++) {
    teleportPlayer(x, y + 1, z);
    wish = { x: 0, z: -1 };
    for (let t = 0; t < 60 * 12; t++) {
      player.yaw = (k / 6) * Math.PI + (Math.floor(t / 90) % 2) * 0.3;
      if (t % 20 === 0) input.pressed.jump = true;
      tick();
    }
    if (Math.hypot(player.pos.x - x, player.pos.z - z) > 15) return true;
  }
  return false;
}

// ---------------------------------------------------------------- the whole map
const start = nearest([site.PLAYER_SPAWN[0], 0, site.PLAYER_SPAWN[2]]);
const reach = flood([start]);
const back = flood([start], { backward: true });
const all = nodes.map((_, i) => i).filter((i) => reach[i]);
const stuck = all.filter((i) => !back[i]);
// The grid misses the narrowest ways out, so the real controller tries each doubtful spot.
// `fits` is 6 cm generous; a gap narrower than the player can't be fallen into.
const trapped = stuck.filter((i) => fits(...nodes[i].slice(0, 3), 0.41) && !escapes(nodes[i]));
check(!trapped.length, "no place on the map is a trap", clusters(trapped));
const wide = openCells(1.12, 2.9);
for (const p of PLACES) {
  const hub = nearest(hubOf(p.id));
  check(hub >= 0 && reach[hub] && back[hub], `${p.id}: reachable and leavable`);
  check(inBox(nodes[hub] ?? [0, -99, 0], p.box), `${p.id}: its routes meet inside it`, at(hubOf(p.id)));
  const cells = all.filter((i) => inBox(nodes[i], p.box)).length;
  console.log(`     ${Math.round(cells * CELL * CELL)} m2 to stand on`);
  for (const s of p.spawns) {
    if (s.type === "air") {
      check(fits(...s.at, 1, 2), `${p.id}/${s.id}: clear air`, at(s.at));
      continue;
    }
    const g = ground(s.at);
    const n = nearest(g, 1);
    // A pack lands 1.1 m around the point.
    const pack = [0, 1, 2, 3, 4].every((i) => fits(g[0] + Math.cos(i * 1.2566) * 1.1, g[1], g[2] + Math.sin(i * 1.2566) * 1.1, 0.35, 0.9));
    check(n >= 0 && reach[n] && inBox(g, p.box) && fits(...g, 0.86, 2.4) && pack, `${p.id}/${s.id}: an enemy has room`, at(g));
    if (!wide[n]) console.log("     note: too tight for the caldera");
  }
  for (const [k, q] of [...p.objectives.map((o) => ["objective", o]), ...p.pickups.map((o) => [o.kind, o.at])]) {
    const g = ground(q);
    const n = nearest(g, 0.9);
    check(n >= 0 && reach[n] && back[n] && inBox(g, p.box), `${p.id}: ${k} at ${at(g)} can be picked up`);
  }
}
for (const p of PRACTICE_TARGETS) check(fits(...ground(p), 0.45, 1.9), `practice target at ${at(p)} has room`);

// ---------------------------------------------------------------- the real controller walks it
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
for (const { from, to, points } of LINKS)
  for (const [a, b, way] of [[from, to, points], [to, from, [...points].reverse()]]) {
    teleportPlayer(way[0][0], way[0][1] + 1.3, way[0][2]);
    wish = { x: 0, z: 0 };
    for (let i = 0; i < 20; i++) tick();
    const r = run(way);
    check(r.ok && r.jumps === 0, `${a} to ${b} on foot`, `${r.ok ? "arrived" : `stopped before point ${r.k}`} at ${at(player.pos.toArray())}, ${r.jumps} jumps`);
  }
// Every place still reachable with any one route cut?
for (const p of PLACES) {
  const ways = LINKS.filter((l) => l.from === p.id || l.to === p.id).length;
  if (ways < 2) console.log(`     note: ${p.id} has a single way on foot`);
}

// Random running and jumping: ending up anywhere, the player must still be able to get moving.
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (const p of PLACES) {
  const from = p.spawns.filter((q) => q.type === "ground");
  const jams = [];
  for (let b = 0; b < 16; b++) {
    const g = ground(from[b % from.length].at);
    teleportPlayer(g[0], g[1] + 1, g[2]);
    let mark = player.pos.clone(), since = 0;
    for (let t = 0; t < 60 * 40; t++) {
      if (t % 45 === 0) {
        player.yaw = rnd() * Math.PI * 2;
        wish = { x: 0, z: -1 };
      }
      if (rnd() < 0.03) input.pressed.jump = true;
      tick();
      if (player.pos.distanceTo(mark) > 2.5) [mark, since] = [player.pos.clone(), 0];
      else if (++since === 60 * 12) jams.push(at(player.pos.toArray()));
    }
  }
  check(!jams.length, `${p.id}: 16 random runs of 40 s never get stuck`, jams.slice(0, 6).join(" | "));
}
console.log(failures ? `\n${failures} problems` : "\nAll good");
await vite.close();
process.exit(failures ? 1 : 0);
