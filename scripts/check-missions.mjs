// Plays every mission (src/fps/encounters/missions.ts) without a browser, on the real map with the real movement and
// guns: each one has to start, be won by a scripted player who does what it asks, and be lost by one who doesn't.
//   node scripts/check-missions.mjs [seeds]     e.g. 1,2,3
// The scripted player can't die: this checks the missions, not how hard they are. Exit code 1 if something is wrong.
import { createRequire } from "node:module";
import { createServer } from "vite";

const seeds = (process.argv[2] ?? "1,2,3").split(",").map(Number);
Object.assign(globalThis, { window: globalThis, location: { search: "" }, addEventListener() {}, matchMedia: () => ({ matches: false }) });
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: () => null, setItem() {}, removeItem() {} } });
const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const load = (p) => vite.ssrLoadModule(p);
const fromGame = createRequire(createRequire(import.meta.url).resolve("@react-three/rapier"));
const RAPIER = fromGame("@dimforge/rapier3d-compat");
await RAPIER.init();

const { buildGreybox } = await load("/src/world/buildGreybox.ts");
const groups = await load("/src/world/groups.ts");
const site = await load("/src/world/siteData.ts");
const { phys, clock, STEP } = await load("/src/fps/core/system.ts");
const { BARRIER_GROUPS, lineOfSight, groundY } = await load("/src/fps/core/physics.ts");
const { SYSTEMS, resetGame } = await load("/src/fps/core/systems.ts");
const { useView, setPhase, getPhase } = await load("/src/fps/core/session.ts");
const { player, teleportPlayer, PLAYER_FEET } = await load("/src/fps/player/player.ts");
const { input } = await load("/src/fps/player/input.ts");
const { on } = await load("/src/fps/core/events.ts");
const { enemies } = await load("/src/fps/enemies/enemies.ts");
const { pickups } = await load("/src/fps/pickups/pickups.ts");
const nav = await load("/src/fps/enemies/nav.ts");
const { useSurvival } = await load("/src/fps/encounters/survival.ts");
const missions = await load("/src/fps/encounters/missions.ts");
const { giveHealth } = await load("/src/fps/player/player.ts");
const { giveAmmo } = await load("/src/fps/weapons/arsenal.ts");
const { spawnEnemy } = await load("/src/fps/enemies/enemies.ts");
const { PerspectiveCamera, Vector3 } = await import("three");

const V = player.pos.constructor;
const camera = new PerspectiveCamera();

// ---------------------------------------------------------------- randomness and time
let seed = 1;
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
function begin(s) {
  seed = s;
  fake = 0;
  freshWorld();
  resetGame();
  setPhase("playing");
}
/** Move in a world direction, whatever way the player looks. */
function go(x, z) {
  const len = Math.hypot(x, z);
  if (len < 0.01) return void (wish.x = wish.z = 0);
  const [sin, cos] = [Math.sin(player.yaw), Math.cos(player.yaw)];
  wish.x = (x * cos - z * sin) / len;
  wish.z = (x * sin + z * cos) / len;
}
const feet = () => new V(player.pos.x, player.pos.y - PLAYER_FEET, player.pos.z);

/** Follows the guide like a player follows the trail. Returns the flat direction to go in. */
const walker = { still: 0, last: new V() };
function follow() {
  const [next] = nav.guidePath(feet(), 1, 2);
  const o = useSurvival.getState().objective;
  const to = next ?? o?.pos;
  if (!to) return [0, 0];
  walker.still = player.pos.distanceTo(walker.last) < 0.03 ? walker.still + STEP : 0;
  walker.last.copy(player.pos);
  const rise = to.y - (player.pos.y - PLAYER_FEET);
  const near = Math.hypot(to.x - player.pos.x, to.z - player.pos.z);
  if ((walker.still > 0.12 && player.grounded) || (!player.grounded && rise > 0.2 && player.vel.y < 1 && player.airJumps > 0 && near < 3)) {
    input.pressed.jump = true;
    walker.still = 0;
  }
  return [to.x - player.pos.x, to.z - player.pos.z];
}

// ---------------------------------------------------------------- the scripted player
const aim = new V();
const sight = new V();
/** Where the guns have to hit: the beast, the priest, or the nearest totem; else whoever is closest. */
function prey(m) {
  if (m.kind === "totems") return [...m.totems].sort((a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos)).map((t) => sight.copy(t.pos).setY(t.pos.y + 1.4))[0];
  const guard = m.guards?.find((g) => g.state !== "dying" && enemies.includes(g));
  if (guard) return sight.copy(guard.pos).setY(guard.pos.y + guard.def.height * 0.3);
  if (m.target) return sight.copy(m.target.pos).setY(m.target.pos.y + m.target.def.height * 0.6);
  const near = enemies.filter((e) => e.state !== "dying").sort((a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos))[0];
  return near && sight.copy(near.pos).setY(near.pos.y + near.def.height * 0.6);
}
const guided = new V(1e9, 0, 0);
// The run points the guide at its suns: point it back.
for (const event of ["session:reset", "survival:objective", "survival:taken"]) on(event, () => void guided.set(1e9, 0, 0));
/** One step of play. `goal` = where to walk to, or null to stand still. */
function act(m, goal, shoot) {
  giveHealth(100);
  giveAmmo(1);
  let [x, z] = [0, 0];
  if (goal) {
    if (guided.distanceTo(goal) > 4) nav.setGuide(guided.copy(goal));
    const flat = Math.hypot(goal.x - player.pos.x, goal.z - player.pos.z);
    const straight = flat < 12 && nav.clearWalk(feet(), goal.x, goal.z);
    if (flat > 1.5) [x, z] = straight ? [goal.x - player.pos.x, goal.z - player.pos.z] : follow();
  }
  input.fire = false;
  const at = shoot ? prey(m) : null;
  if (at) {
    aim.copy(at).sub(player.eye).normalize();
    player.yaw = Math.atan2(-aim.x, -aim.z);
    player.pitch = Math.asin(aim.y);
    input.slot = 2;
    input.fire = at.distanceTo(player.eye) < 40 && lineOfSight(player.eye, at);
  }
  wish.sprint = true;
  go(x, z);
  tick();
}

const { MISSION_KINDS, HOLD, HOLD_RADIUS } = missions;
const log = [];
on("mission:started", ({ kind }) => log.push(`start ${kind}`));
on("mission:ended", ({ kind, won }) => log.push(`${won ? "won" : "lost"} ${kind}`));
let raised = 0;
on("mission:raised", () => void raised++);

/** Starts one by hand after the first wave is out, and plays it to the end. */
function playOne(kind, seedOf, how) {
  begin(seedOf);
  // Into the plaza first, where the run would be by then.
  for (let i = 0; i < 60 * 9; i++) act({ totems: [] }, new V(-20, 0, 42), false);
  log.length = raised = 0;
  let started = false;
  for (let i = 0; i < 60 * 20 && !(started = missions.startMission(kind)); i++) act({ totems: [] }, null, false);
  if (!started) return { started, phase: "never" };
  const m = missions.mission;
  const before = { xp: useSurvival.getState().xp, pickups: pickups.length };
  const from = clock.time;
  const away = Math.round(m.pos.distanceTo(player.pos));
  const mine = { health: m.target?.health, guards: m.guards.length };
  const hide = player.pos.clone();
  let farthest = 0;
  while (m.phase === "active" && clock.time < from + 90) {
    if (m.target) farthest = Math.max(farthest, m.target.pos.distanceTo(player.pos));
    if (how === "win") act(m, m.kind === "brazier" && m.lit ? m.pos.clone().add(new V(2.5, 0, 0)) : m.kind === "totems" ? m.totems[0]?.pos ?? m.pos : m.pos, true);
    // Lights it, then walks off and leaves it alone.
    else if (how === "leave") act(m, m.lit ? hide : m.pos, false);
    else act(m, null, false);
  }
  const paid = pickups.slice(before.pickups).filter((p) => p.life === 40).map((p) => p.kind);
  const took = clock.time - from;
  for (let i = 0; i < 60 * 5; i++) act({ totems: [] }, null, false);
  return {
    started, phase: m.phase, seconds: +took.toFixed(1), away, farthest: Math.round(farthest), raised, guards: mine.guards,
    held: +m.held.toFixed(1), power: paid.find((k) => !["health", "ammo"].includes(k)) ?? "", pickups: paid.length,
    events: log.join(", "), clean: missions.mission !== m, hunting: how !== "win" && m.target ? enemies.includes(m.target) : undefined,
  };
}

// ---------------------------------------------------------------- the checks
const rows = [];
let bad = 0;
for (const kind of MISSION_KINDS)
  for (const how of kind === "brazier" ? ["win", "ignore", "leave"] : ["win", "ignore"])
    for (const s of seeds) {
      const r = playOne(kind, s, how);
      const ok = r.phase === (how === "win" ? "won" : "lost") && r.clean && (how === "win" ? !!r.power && r.pickups >= 9 : !r.pickups) && (kind !== "brazier" || how !== "win" || r.held >= HOLD) && (kind !== "totems" || how === "win" || r.raised > 0);
      if (!ok) bad++;
      rows.push({ ok: ok ? "yes" : "NO", mission: kind, player: how, seed: s, ...r });
    }
console.table(rows, ["ok", "mission", "player", "seed", "phase", "seconds", "away", "farthest", "raised", "guards", "held", "power", "clean"]);

// By themselves, over a run where the player goes from sun to sun shooting what comes.
for (const s of seeds) {
  begin(s);
  log.length = 0;
  while (clock.time < 480) act({ totems: [] }, useSurvival.getState().objective?.pos ?? null, true);
  const kinds = log.filter((l) => l.startsWith("start")).map((l) => l.slice(6));
  const { wave, shards } = useSurvival.getState();
  const ok = kinds.length >= 2 && new Set(kinds).size >= Math.min(4, kinds.length);
  if (!ok) bad++;
  console.log(`seed ${s}: ${ok ? "ok" : "NOT OK"}, ${wave} waves and ${shards} suns in 8 minutes, missions: ${log.join(", ")}`);
}
console.log(bad ? `${bad} checks failed` : `Every mission starts, can be won and can be lost (hold ${HOLD} s within ${HOLD_RADIUS} m).`);
await vite.close();
process.exit(bad ? 1 : 0);
