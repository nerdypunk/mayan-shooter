// The rocket jump (src/fps/player/blast.ts) without a browser, on the real map with the real movement and launcher.
//   node scripts/check-rocket-jump.mjs throws [file.json]   heights and distances; the file gets every trajectory
//   node scripts/check-rocket-jump.mjs random [shots]       from anywhere: nobody through a wall, off the map or stuck
//   node scripts/check-rocket-jump.mjs places               what it reaches that no creature can climb to
// Exit code 1 if something is wrong.
import fs from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "vite";

const [mode = "throws", arg] = process.argv.slice(2);
Object.assign(globalThis, { window: globalThis, location: { search: "" }, addEventListener() {}, matchMedia: () => ({ matches: false }) });
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: () => null, setItem() {}, removeItem() {} } });
const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error" });
const load = (p) => vite.ssrLoadModule(p);
const fromGame = createRequire(createRequire(import.meta.url).resolve("@react-three/rapier"));
const RAPIER = fromGame("@dimforge/rapier3d-compat");
await RAPIER.init();

const { buildGreybox } = await load("/src/world/buildGreybox.ts");
const groups = await load("/src/world/groups.ts");
const site = await load("/src/world/siteData.ts");
const { phys, clock, STEP } = await load("/src/fps/core/system.ts");
const { BARRIER_GROUPS, MOVE_FILTER, raycast, groundY } = await load("/src/fps/core/physics.ts");
const { SYSTEMS, resetGame } = await load("/src/fps/core/systems.ts");
const { useView, setPhase, getPhase } = await load("/src/fps/core/session.ts");
const { player, teleportPlayer, PLAYER_FEET } = await load("/src/fps/player/player.ts");
const { input } = await load("/src/fps/player/input.ts");
const { enemies } = await load("/src/fps/enemies/enemies.ts");
const { on } = await load("/src/fps/core/events.ts");
const nav = await load("/src/fps/enemies/nav.ts");
const { giveAmmo, switchWeapon } = await load("/src/fps/weapons/arsenal.ts");
const { PerspectiveCamera } = await import("three");

const V = player.pos.constructor;
const camera = new PerspectiveCamera();

// ---------------------------------------------------------------- randomness and time
let seed = +(process.env.SEED ?? 1);
Math.random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
// The pathfinding works for so many milliseconds per step: here a call takes a fixed time instead.
let fake = 0;
performance.now = () => (fake += 0.006);

// ---------------------------------------------------------------- the world (as CourtColliders and Boundary build it)
function buildWorld() {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = STEP;
  const C = RAPIER.ColliderDesc;
  const add = (desc, p = [0, 0, 0], group) => {
    desc.setTranslation(...p);
    if (group !== undefined) desc.setCollisionGroups(group);
    world.createCollider(desc);
  };
  add(C.cuboid(260, 0.5, 260), [36.8, -0.5, 166.4]);
  const g = buildGreybox();
  for (const c of g.cuboids) {
    const d = C.cuboid(...c.halfExtents);
    if (c.rotation) d.setRotation({ x: 0, y: 0, z: Math.sin(c.rotation[2] / 2), w: Math.cos(c.rotation[2] / 2) });
    add(d, c.position);
  }
  for (const r of g.ruins) add(C.trimesh(r.vertices, r.indices));
  for (const r of g.ramps) add(C.convexHull(r), undefined, groups.RAMP_GROUPS);
  const B = site.BOUNDS;
  const edge = (x0, z0, x1, z1) => add(C.cuboid((x1 - x0) / 2, 60, (z1 - z0) / 2), [(x0 + x1) / 2, 0, (z0 + z1) / 2], BARRIER_GROUPS);
  edge(B.minX - 1, B.minZ - 1, B.maxX + 1, B.minZ);
  edge(B.minX - 1, B.maxZ, B.maxX + 1, B.maxZ + 1);
  edge(B.minX - 1, B.minZ, B.minX, B.maxZ);
  edge(B.maxX, B.minZ, B.maxX + 1, B.maxZ);
  for (const [x, z, w, d] of site.EXTRA_WALLS) add(C.cuboid(w / 2, 60, d / 2), [x, 0, z], BARRIER_GROUPS);
  return world;
}
phys.rapier = RAPIER;
/** A new world for every run, already measured: nothing left over from the one before. */
function freshWorld() {
  if (phys.world) {
    for (const s of [...SYSTEMS].reverse()) s.detach?.();
    phys.world.free();
  }
  phys.world = buildWorld();
  for (const s of SYSTEMS) s.attach?.();
  phys.world.step();
  resetGame();
  for (let i = 0; i < 6000; i++) nav.stepNav();
}

const wish = { x: 0, z: 0 };
Object.defineProperty(input, "moveX", { get: () => wish.x });
Object.defineProperty(input, "moveZ", { get: () => wish.z });
Object.defineProperty(input, "sprint", { get: () => wish.sprint });
function tick() {
  clock.time += STEP;
  for (const s of SYSTEMS) {
    s.step?.(STEP);
    if (getPhase() !== "playing") return;
  }
  phys.world.step();
  for (const s of SYSTEMS) s.frame?.(STEP, 1, camera);
}

const { encounterSystem } = await load("/src/fps/encounters/encounters.ts");
freshWorld();
// Only the map, the movement and the gun: nobody to fight.
SYSTEMS.splice(SYSTEMS.indexOf(encounterSystem), 1);
enemies.length = 0;
setPhase("playing");
const ruins = buildGreybox().ruins.map((r) => ({ at: r.heightAt, base: Math.min(...r.vertices.filter((_, i) => i % 3 === 1)) }));
const keys = (x, z, sprint = false) => Object.assign(wish, { x, z, sprint });
const speed = () => Math.hypot(player.vel.x, player.vel.z);

/** Put the player down, at rest, with a loaded launcher. */
function stand(x, y, z, yaw) {
  keys(0, 0);
  player.airJumps = 1;
  useView.setState({ health: 100, armor: 0 });
  teleportPlayer(x, y + PLAYER_FEET + 0.05, z, yaw);
  switchWeapon("eclipse");
  giveAmmo(1, "eclipse");
  for (let i = 0; i < 80; i++) tick();
}

// ---------------------------------------------------------------- heights and distances
/** `at` maps a step to what the hands do on it. Ends on landing. */
function fly(name, { at, pitch = -1.54, move = [0, 0, false], from, runUp = 0 }) {
  stand(...from);
  player.pitch = pitch;
  keys(0, 0);
  tick();
  keys(...move);
  for (let i = 0; i < runUp; i++) tick();
  const start = player.pos.clone();
  const path = [];
  let landed = null;
  let top = 0;
  let fastest = 0;
  for (let i = 0; i < 400; i++) {
    const act = typeof at === "function" ? at(i) : at[i];
    if (act?.includes("jump")) input.pressed.jump = true;
    if (act?.includes("fire")) input.pressed.fire = true;
    tick();
    const d = Math.hypot(player.pos.x - start.x, player.pos.z - start.z);
    path.push([+(i * STEP).toFixed(3), +d.toFixed(2), +(player.pos.y - start.y).toFixed(2)]);
    top = Math.max(top, player.pos.y - start.y);
    fastest = Math.max(fastest, speed());
    if (landed === null && i > 12 && player.grounded) landed = { d, t: i * STEP, v: speed() };
    if (landed && i * STEP > landed.t + 0.25) break;
  }
  const row = { throw: name, "height m": +top.toFixed(1), "distance m": +landed.d.toFixed(1), "air s": +landed.t.toFixed(2), "top m/s": +fastest.toFixed(1), "0.25 s after landing": +speed().toFixed(1), cost: 100 - useView.getState().health };
  return { row, path };
}
function throws() {
  const plaza = [-3, 0, 27, 0];
  // A flat stretch south of the face of a mound, looked for so the numbers don't depend on a coordinate.
  let wall = null;
  for (let x = -40; x < 40 && !wall; x += 2)
    for (let z = -30; z < 70 && !wall; z += 1) {
      const y = groundY(x, z);
      if (y > 0.3) continue;
      const hit = raycast(new V(x, 1, z), new V(0, 0, -1), 1.6);
      if (!hit || hit.normal.z < 0.9 || raycast(new V(x, 2.2, z), new V(0, 0, -1), 1.6) === null) continue;
      if (raycast(new V(x, 1, z), new V(0, 0, 1), 42, MOVE_FILTER) || raycast(new V(x, 0.3, z), new V(0, 0, 1), 42, MOVE_FILTER)) continue;
      wall = [x, 0, hit.point.z + 0.9, 0];
    }
  const back = { move: [0, 1, false] };
  const list = [
    ["jump", { at: { 0: "jump" }, from: plaza }],
    ["jump, air jump", { at: { 0: "jump", 22: "jump" }, from: plaza }],
    ["shot, standing", { at: { 0: "fire" }, from: plaza }],
    ...[0, 3, 6, 9, 12, 18].map((n) => [`jump, shot ${(n * STEP).toFixed(2)} s later`, { at: n ? { 0: "jump", [n]: "fire" } : { 0: "jump fire" }, from: plaza }]),
    ["jump, air jump, shot", { at: { 0: "jump", 22: "jump", 25: "fire" }, from: plaza }],
    ["jump, shot, air jump at the top", { at: { 0: "jump", 3: "fire", 50: "jump" }, from: plaza }],
    ["sprint and jump", { at: { 0: "jump" }, from: plaza, move: [0, -1, true], runUp: 20 }],
    ["backwards, jump, shot at the ground", { at: { 0: "jump", 4: "fire" }, from: plaza, pitch: -0.9, ...back, runUp: 20 }],
  ];
  if (wall)
    list.push(
      ["wall, standing", { at: { 0: "fire" }, from: wall, pitch: -0.1, ...back }],
      ["wall, jump, shot", { at: { 0: "jump", 4: "fire" }, from: wall, pitch: -0.1, ...back }],
      ["wall, jump, shot, air jump", { at: { 0: "jump", 4: "fire", 62: "jump" }, from: wall, pitch: -0.1, ...back }],
    );
  const out = list.map(([name, o]) => ({ name, ...fly(name, o) }));
  console.table(out.map((o) => o.row));
  console.log("wall at", wall?.join());
  // Shooting the ground without a pause, holding the trigger: does one magazine ever keep them up?
  stand(...plaza);
  player.pitch = -1.54;
  let air = 0, shots = 0, high = 0, ammo = useView.getState().ammo.eclipse, t = 0;
  input.fire = true;
  for (; t < 30 && useView.getState().ammo.eclipse > 0; t += STEP) {
    if (player.grounded) input.pressed.jump = true;
    tick();
    if (!player.grounded) air += STEP;
    high = Math.max(high, player.pos.y - PLAYER_FEET);
    if (useView.getState().ammo.eclipse < ammo) shots++, (ammo = useView.getState().ammo.eclipse);
  }
  input.fire = false;
  console.log(`trigger held, jumping: ${shots} shells in ${t.toFixed(0)} s, highest ${high.toFixed(1)} m, health left ${useView.getState().health}`);
  if (arg) fs.writeFileSync(arg, JSON.stringify(out));
  // What it costs: armour takes half, it never kills, and nobody hears of a blow.
  let blows = 0;
  const off = on("player:hurt", () => blows++);
  const costs = [[100, 0], [100, 50], [100, 3], [16, 0], [8, 0], [1, 0]].map(([health, armor]) => {
    stand(...plaza);
    player.pitch = -1.54;
    tick();
    useView.setState({ health, armor });
    input.pressed.fire = true;
    for (let i = 0; i < 20; i++) tick();
    const v = useView.getState();
    return { health, armor, "health after": v.health, "armour after": v.armor };
  });
  off();
  console.table(costs);
  if (blows || getPhase() !== "playing" || costs.some((c) => c["health after"] < 1)) return 1;
  const h = (n) => out.find((o) => o.name === n).row["height m"];
  return +!(h("jump, shot 0.05 s later") >= 7 && h("jump, shot 0.05 s later") <= 8.5 && h("shot, standing") < 4);
}

// ---------------------------------------------------------------- from anywhere
/** The middle of the body inside something solid. */
function inside(p) {
  let hit = false;
  phys.world.intersectionsWithPoint(p, () => !(hit = true), phys.rapier.QueryFilterFlags.EXCLUDE_KINEMATIC, MOVE_FILTER);
  return hit || ruins.some((r) => p.y > r.base + 0.05 && (r.at(p.x, p.z) ?? -99) > p.y);
}
const B = site.BOUNDS;
function random(shots) {
  nav.setGuide(new V(...site.PLAYER_SPAWN).setY(groundY(site.PLAYER_SPAWN[0], site.PLAYER_SPAWN[2])));
  while (nav.guideCost(new V(...site.PLAYER_SPAWN).setY(0)) === null) nav.stepNav();
  const bad = [];
  const high = [];
  let fired = 0;
  let thrown = 0;
  let farthest = 0;
  for (let n = 0; fired < shots; n++) {
    const x = B.minX + 1 + Math.random() * (B.maxX - B.minX - 2);
    const z = B.minZ + 1 + Math.random() * (B.maxZ - B.minZ - 2);
    const y = groundY(x, z, 60);
    const ground = new V(x, y, z);
    // Only from where somebody can be: leads back to the start.
    if (y === null || inside(new V(x, y + PLAYER_FEET + 0.05, z)) || !Number.isFinite(nav.guideCost(ground))) continue;
    stand(x, y, z, Math.random() * Math.PI * 2);
    if (inside(player.pos)) continue;
    const from = player.pos.clone();
    const act = () => keys(Math.round(Math.random() * 2 - 1), Math.round(Math.random() * 2 - 1), Math.random() < 0.5);
    act();
    // Most at the ground or whatever is beside them, up to three in a row.
    const count = 1 + Math.floor(Math.random() * 3);
    let problem = "";
    let peak = player.pos.y;
    for (let s = 0; s < count && !problem; s++) {
      player.pitch = Math.random() < 0.7 ? -0.5 - Math.random() * 1.04 : Math.random() * 2 - 1;
      if (Math.random() < 0.7) input.pressed.jump = true;
      const wait = Math.floor(Math.random() * 15);
      for (let i = 0; i < 68 && !problem; i++) {
        if (i === wait) input.pressed.fire = true;
        if (Math.random() < 0.03) input.pressed.jump = true;
        if (Math.random() < 0.02) act();
        const was = player.pos.clone();
        tick();
        thrown += +(i === wait + 2 && player.thrown);
        peak = Math.max(peak, player.pos.y);
        if (inside(player.pos)) problem = "inside something";
        else if (was.distanceTo(player.pos) > 1.2) problem = `jumped ${was.distanceTo(player.pos).toFixed(1)} m in a step`;
      }
      fired++;
    }
    keys(0, 0);
    for (let i = 0; i < 300 && !problem && !(player.grounded && speed() < 0.1); i++) {
      tick();
      if (inside(player.pos)) problem = "inside something";
    }
    const p = player.pos;
    const arrival = p.x < B.minX && p.z > site.ARRIVAL.minZ && p.z < site.ARRIVAL.maxZ;
    const feet = new V(p.x, p.y - PLAYER_FEET, p.z);
    if (!problem && !arrival && (p.x < B.minX || p.x > B.maxX || p.z < B.minZ || p.z > B.maxZ || p.y < 0)) problem = "off the map";
    if (!problem && !player.grounded) problem = "never landed";
    if (!problem && !Number.isFinite(nav.guideCost(feet))) problem = "no way back";
    if (problem) bad.push({ problem, from: from.toArray().map((v) => +v.toFixed(1)).join(), at: p.toArray().map((v) => +v.toFixed(1)).join() });
    farthest = Math.max(farthest, Math.hypot(p.x - from.x, p.z - from.z));
    high.push(peak - from.y);
  }
  high.sort((a, b) => a - b);
  console.log(`${fired} shots in ${high.length} goes, ${thrown} threw the player. Rose: median ${high[high.length >> 1].toFixed(1)} m, most ${high.at(-1).toFixed(1)} m. Farthest ${farthest.toFixed(0)} m.`);
  if (bad.length) console.table(bad);
  else console.log("Nobody inside a wall, off the map, or without a way back.");
  return bad.length;
}

// ---------------------------------------------------------------- what it opens
function places() {
  const wide = B.maxX - B.minX;
  const deep = B.maxZ - B.minZ;
  const top = new Float32Array(wide * deep);
  for (let i = 0; i < top.length; i++) top[i] = nav.navHeight(B.minX + (i % wide) + 0.5, B.minZ + Math.floor(i / wide) + 0.5) ?? -99;
  const index = (x, z) => Math.floor(z - B.minZ) * wide + Math.floor(x - B.minX);
  /** Everywhere they can get to with this much rise, over gaps of up to `far` cells. */
  const reach = (rise, far) => {
    const seen = new Uint8Array(top.length);
    const queue = [index(site.PLAYER_SPAWN[0], site.PLAYER_SPAWN[2])];
    seen[queue[0]] = 1;
    for (let q = 0; q < queue.length; q++) {
      const x = queue[q] % wide;
      const z = Math.floor(queue[q] / wide);
      for (let dz = -far; dz <= far; dz++)
        for (let dx = -far; dx <= far; dx++) {
          if (x + dx < 0 || z + dz < 0 || x + dx >= wide || z + dz >= deep) continue;
          const to = (z + dz) * wide + x + dx;
          if (seen[to] || top[to] === -99 || top[to] - top[queue[q]] > rise) continue;
          seen[to] = 1;
          queue.push(to);
        }
    }
    return seen;
  };
  // What creatures walk and hop to (HOP_UP in enemies/nav.ts), and what jump, shot, air jump and ledge add up to.
  const before = reach(3.7, 1);
  const after = reach(11, 4);
  const done = new Uint8Array(top.length);
  const rows = [];
  for (let i = 0; i < top.length; i++) {
    if (before[i] || !after[i] || done[i]) continue;
    const cells = [i];
    done[i] = 1;
    for (let q = 0; q < cells.length; q++)
      for (const o of [cells[q] - 1, cells[q] + 1, cells[q] - wide, cells[q] + wide])
        if (o >= 0 && o < top.length && !before[o] && after[o] && !done[o]) {
          done[o] = 1;
          cells.push(o);
        }
    const best = cells.reduce((a, b) => (top[b] > top[a] ? b : a));
    rows.push({ cells: cells.length, top: +top[best].toFixed(1), at: [B.minX + (best % wide) + 0.5, +(top[best] + 0.5).toFixed(1), B.minZ + Math.floor(best / wide) + 0.5].join() });
  }
  rows.sort((a, b) => b.cells - a.cells);
  const count = (l) => l.reduce((a, v) => a + v, 0);
  console.log(`cells within reach: ${count(before)} for creatures, ${count(after)} for the player, of ${top.filter((v) => v > -99).length}`);
  console.table(rows);
  return 0;
}

const failures = mode === "random" ? random(+(arg ?? 500)) : mode === "places" ? places() : throws();
await vite.close();
process.exit(failures ? 1 : 0);
