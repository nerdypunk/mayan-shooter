// Proves that every survival objective (src/fps/arenas/places.ts: PLACES[].objectives, which
// encounters/objectives.ts picks from) can be reached by the player from the start, using the game's
// own colliders. No browser: a double jump climbs up to 3.2 m, a drop has no limit.
//   node scripts/check-objectives.mjs        (exit code 1 if an objective can't be reached)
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
const { PLACES } = await load("/src/fps/arenas/places.ts");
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
const ground = (x, z, from) => [x, ray(x, z, from) ?? from, z];

const start = nearest(ground(site.PLAYER_SPAWN[0], site.PLAYER_SPAWN[2], 30), 2);
const reached = flood([start]);
let failures = 0;
for (const p of PLACES)
  for (const [x, y, z] of p.objectives) {
    const g = ground(x, z, y);
    const n = nearest(g, 1);
    const ok = n >= 0 && reached[n];
    if (!ok) failures++;
    console.log(`${ok ? "ok  " : "FAIL"} ${p.id} at (${at(g)})${ok ? "" : `: ${n < 0 ? "nowhere to stand" : "not reachable from the start"}`}`);
  }
console.log(failures ? `\n${failures} objectives can't be reached` : "\nEvery objective can be reached from the start");
await vite.close();
process.exit(failures ? 1 : 0);
