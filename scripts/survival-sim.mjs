// Plays the endless run without a browser: the game's own systems on the map's own colliders, in Node, with
// scripted players of several skills. Everything random comes from the seed, so a run can be repeated.
//   node scripts/survival-sim.mjs routes                       every objective reached with the real movement
//   node scripts/survival-sim.mjs runs [skill] [seeds] [max minutes]   e.g. runs good 1,2,3 15
//   node scripts/survival-sim.mjs waves [skill] [seeds] [max minutes]  the waves of each run, and how they played
//   node scripts/survival-sim.mjs check [skill] [seed]         the same seed twice must give the same run
//   node scripts/survival-sim.mjs groups                       packs against a player who doesn't shoot: how well they surround
// Exit code 1 if something is wrong. The bots cannot tell whether it is fun.
import { createRequire } from "node:module";
import { createServer } from "vite";
import { crowdStats, meanStats } from "./lib/crowd-stats.mjs";

const [mode = "routes", ...args] = process.argv.slice(2);
Object.assign(globalThis, { window: globalThis, location: { search: "" }, addEventListener() {}, matchMedia: () => ({ matches: false }) });
const saved = new Map();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => void saved.set(k, v), removeItem: (k) => void saved.delete(k) } });
const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error" });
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
const { enemies, spawnEnemy } = await load("/src/fps/enemies/enemies.ts");
const { projectiles } = await load("/src/fps/core/projectiles.ts");
const { pickups } = await load("/src/fps/pickups/pickups.ts");
const nav = await load("/src/fps/enemies/nav.ts");
const { PLACES } = await load("/src/fps/arenas/places.ts");
const { useSurvival } = await load("/src/fps/encounters/survival.ts");
const { weaponById } = await load("/src/fps/weapons/registry.ts");
const { PerspectiveCamera, Vector3 } = await import("three");

const V = player.pos.constructor;
const watch = () => crowdStats({ enemies, player, clock, cost: nav.pathCost, sees: (e) => lineOfSight(new V(e.pos.x, e.pos.y + e.def.height * 0.8, e.pos.z), player.pos) });
const camera = new PerspectiveCamera();

// ---------------------------------------------------------------- randomness and time
let seed = 1;
Math.random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const wall = performance.now.bind(performance);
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
  // The game remembers how the last runs started. Only "waves" wants that: elsewhere a seed must be enough.
  if (mode !== "waves") saved.clear();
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

// ---------------------------------------------------------------- every objective, on foot
async function routes() {
  const { encounterSystem } = await load("/src/fps/encounters/encounters.ts");
  begin(1);
  // Only the map and the movement: nobody to fight.
  SYSTEMS.splice(SYSTEMS.indexOf(encounterSystem), 1);
  enemies.length = 0;
  let bad = 0;
  for (let i = 0; i < 2600; i++) {
    nav.stepNav();
  }
  const all = PLACES.filter((p) => p.id !== "start").flatMap((p) => p.objectives.map((at) => ({ id: p.id, at })));
  const drop = ([x, y, z]) => teleportPlayer(x, (groundY(x, z, y) ?? y) + PLAYER_FEET + 0.05, z);
  const starts = [["start", site.PLAYER_SPAWN], ...all.filter((a, i) => i && all[i - 1].id !== a.id).map((a) => [a.id, a.at])];
  const rows = [];
  for (const { id, at: [x, y, z] } of all) {
    const pos = new V(x, groundY(x, z, y) ?? y, z);
    nav.setGuide(pos);
    let n = 0;
    while (nav.guideCost(pos) === null && n++ < 4000) nav.stepNav();
    let worst = 0;
    const failed = [];
    for (const [from, at] of starts) {
      if (from === id) continue;
      drop(at);
      for (let i = 0; i < 20; i++) tick();
      const cost = nav.guideCost(feet());
      let t = 0;
      if (Number.isFinite(cost)) for (; t < 150; t += STEP) {
        const d = Math.hypot(pos.x - player.pos.x, pos.z - player.pos.z);
        if (d < 1.9 && Math.abs(pos.y + PLAYER_FEET - player.pos.y) < 2.2) break;
        const [dx, dz] = follow();
        player.yaw = Math.atan2(-dx, -dz);
        wish.sprint = false;
        go(dx, dz);
        tick();
      }
      else t = 999;
      if (t >= 150) failed.push(`${from} (${t > 900 ? "no way" : `stopped at ${player.pos.toArray().map((v) => v.toFixed(1))}`})`);
      else worst = Math.max(worst, t);
    }
    if (failed.length) bad++;
    rows.push({ place: id, at: [pos.x, pos.y, pos.z].map((v) => +v.toFixed(1)).join(", "), from: `${starts.filter(([f]) => f !== id).length - failed.length}/${starts.filter(([f]) => f !== id).length}`, slowest: `${worst.toFixed(0)} s`, failed: failed.join("; ") });
  }
  console.table(rows);
  console.log(bad ? `${bad} objectives with a problem` : "Every objective can be reached from every other place at a run, without sprinting.");
  return bad;
}

// ---------------------------------------------------------------- scripted players
// aim: radians off; turn: rad/s; react: seconds before shooting at a new target; dodge: how often it sees an attack coming
const SKILLS = {
  novice: { aim: 0.1, turn: 3.5, react: 0.55, dodge: 0.25, seek: true },
  average: { aim: 0.055, turn: 6, react: 0.32, dodge: 0.55, seek: true },
  good: { aim: 0.028, turn: 10, react: 0.2, dodge: 0.8, seek: true, sprint: true },
  expert: { aim: 0.014, turn: 16, react: 0.12, dodge: 0.95, seek: true, sprint: true },
  // A good shot who holds the plaza, running in wide circles.
  fighter: { aim: 0.028, turn: 10, react: 0.2, dodge: 0.8, seek: false, circle: 11 },
  // A good shot who never leaves where the run starts, and one who stands on top of Structure 4.
  camper: { aim: 0.028, turn: 10, react: 0.2, dodge: 0.8, seek: false },
  roof: { aim: 0.028, turn: 10, react: 0.2, dodge: 0.8, seek: false, at: [-5, 9, 62.5] },
  tunnel: { aim: 0.028, turn: 10, react: 0.2, dodge: 0.8, seek: false, at: [66, 14, 344] },
};
const target = new V();
const aimDir = new V();
function play(name, s, minutes, debug = false, noFire = false) {
  const k = SKILLS[name];
  const log = { taken: 0, places: {}, hurt: {}, drySeconds: 0, lowSeconds: 0, peak: 0, crowd: [], kinds: {}, longest: 0, free: 0, powers: {}, boss: 0, health: [], ammo: [], closest: Infinity, seen: 0, spawned: 0 };
  begin(s);
  if (k.at) teleportPlayer(k.at[0], k.at[1], k.at[2]);
  if (process.env.NAVDBG) {
    const o = new V();
    let n = 0;
    for (let i = 0; i < 300; i++) if (nav.reachablePoint(o, 15, 48)) n++;
    const row = [];
    for (let z = -4; z <= 4; z++) row.push([-4, 0, 4].map((dx) => nav.navHeight(player.pos.x + dx, player.pos.z + z) ?? "-").join(","));
    console.log("navdbg", k.at?.join(), "cos", nav.pathCost(feet()), "reachable", n, "covered", nav.isCovered(player.pos), "\n   ", row.join(" | "));
  }
  log.waves = [];
  const off = [
    on("survival:wave", ({ id, name }) => void log.waves.push({ id, name: name.es, at: clock.time, alive: [], sides: [], kinds: {} })),
    on("survival:taken", ({ objective: o }) => {
      log.taken++;
      log.places[o.place] = (log.places[o.place] ?? 0) + 1;
      log.longest = Math.max(log.longest, clock.time - o.bornAt);
    }),
    on("player:hurt", ({ amount, from }) => {
      // Who: the nearest creature to where it came from.
      const by = from && [...enemies].sort((a, b) => a.pos.distanceTo(from) - b.pos.distanceTo(from))[0];
      const kind = by?.def.kind ?? "other";
      log.hurt[kind] = Math.round((log.hurt[kind] ?? 0) + amount);
      if (process.env.LAST) (log.last = (log.last ?? []).concat(`${clock.time.toFixed(1)} ${kind} ${amount.toFixed(0)} h${Math.round(useView.getState().health)} @${player.pos.toArray().map(Math.round)}`)).splice(0, log.last.length - 24);
    }),
    on("enemy:spawned", ({ kind, pos }) => {
      log.kinds[kind] = (log.kinds[kind] ?? 0) + 1;
      const w = log.waves.at(-1);
      if (w) {
        w.kinds[kind] = (w.kinds[kind] ?? 0) + 1;
        w.sides.push([+(clock.time - w.at).toFixed(1), Math.round((Math.atan2(pos.x - player.pos.x, -(pos.z - player.pos.z)) * 180) / Math.PI)]);
      }
      if (kind === "cria") return;
      log.spawned++;
      const d = Math.hypot(pos.x - player.pos.x, pos.z - player.pos.z);
      log.closest = Math.min(log.closest, d);
      const front = (pos.x - player.pos.x) * -Math.sin(player.yaw) + (pos.z - player.pos.z) * -Math.cos(player.yaw) > d * 0.6;
      if (front && d < 30 && lineOfSight(player.pos, new V(pos.x, pos.y + 1.2, pos.z))) log.seen++;
    }),
    on("power:started", ({ power }) => void (log.powers[power] = (log.powers[power] ?? 0) + 1)),
    on("survival:boss", ({ risen }) => void (log.boss += +risen)),
  ];
  const mark = { at: player.pos.clone(), since: 0 };
  log.stay = { seconds: 0 };
  let foe = null;
  let foeAt = 0;
  let side = 1;
  let sideAt = 0;
  let wobble = [0, 0];
  const judged = new Map();
  const group = watch();
  while (getPhase() === "playing" && clock.time < minutes * 60) {
    const live = enemies.filter((e) => e.state !== "dying");
    const v = useView.getState();
    // Target: near and in sight, the ones that matter first.
    if (Math.round(clock.time * 60) % 9 === 0 || !foe || foe.state === "dying") {
      const ranked = live
        .map((e) => ({ e, d: e.pos.distanceTo(player.pos) - ({ invocador: 12, sacerdote: 12, bombardero: 8, coloso: 6, cria: -4 }[e.def.kind] ?? 0) - (e.state === "staggered" ? 3 : 0) }))
        .filter((x) => x.d < 45)
        .sort((a, b) => a.d - b.d);
      const now = ranked.slice(0, 8).find(({ e }) => lineOfSight(player.eye, target.copy(e.pos).setY(e.pos.y + e.def.height * 0.6)))?.e ?? null;
      if (now !== foe) {
        foe = now;
        foeAt = clock.time;
      }
      wobble = [(Math.random() - 0.5) * 2 * k.aim, (Math.random() - 0.5) * 2 * k.aim];
    }
    const round = clock.time * 0.65 * (Math.floor(clock.time / 7) % 2 ? -1 : 1);
    const [gx, gz] = k.seek ? follow() : k.circle ? [-3 + Math.sin(round) * k.circle - player.pos.x, 27 + Math.cos(round) * k.circle - player.pos.z] : [0, 0];
    let [mx, mz] = [gx, gz];
    const glen = Math.hypot(mx, mz) || 1;
    mx /= glen;
    mz /= glen;

    // Look at the target, else where it is going.
    let [wantYaw, wantPitch, dist] = [glen > 1 ? Math.atan2(-mx, -mz) : player.yaw, 0, Infinity];
    if (foe) {
      target.copy(foe.pos).setY(foe.pos.y + foe.def.height * (foe.def.kind === "escudo" ? 0.3 : 0.62));
      aimDir.copy(target).sub(player.eye);
      dist = aimDir.length();
      wantYaw = Math.atan2(-aimDir.x, -aimDir.z) + wobble[0];
      wantPitch = Math.asin(aimDir.y / dist) + wobble[1];
    }
    const turn = (from, to) => {
      const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
      return from + Math.max(-k.turn * STEP, Math.min(k.turn * STEP, d));
    };
    player.yaw = turn(player.yaw, wantYaw);
    player.pitch = turn(player.pitch, wantPitch);
    const off = foe ? Math.abs(Math.atan2(Math.sin(wantYaw - player.yaw), Math.cos(wantYaw - player.yaw))) + Math.abs(wantPitch - player.pitch) : 9;
    input.fire = false;
    if (foe && !noFire && k.fire !== false && off < 0.06 + k.aim && clock.time - foeAt > k.react) {
      const has = (w) => (v.ammo[w] ?? 0) > 0;
      const crowd = live.filter((e) => e.pos.distanceTo(foe.pos) < 5).length;
      const order = dist < 9 ? ["jaguar", "serpiente", "eclipse"] : crowd > 2 || foe.def.maxHealth > 250 ? ["eclipse", "serpiente", "jaguar"] : ["serpiente", "eclipse", "jaguar"];
      const w = order.find(has);
      if (w) {
        input.slot = weaponById(w).slot;
        input.fire = input.pressed.fire = true;
      }
    }

    // Keep out of reach: circle the close ones, step aside from what it notices.
    if (clock.time > sideAt) {
      sideAt = clock.time + 0.7 + Math.random();
      side = Math.random() < 0.5 ? -1 : 1;
    }
    const [ox, oz] = [mx, mz];
    mx = mz = 0;
    for (const e of live) {
      const d = e.pos.distanceTo(player.pos);
      if (d > 11 || (e.action !== "windup" && e.action !== "attack")) continue;
      const key = e.id * 1000 + Math.floor(clock.time - e.actionTime);
      if (!judged.has(key)) judged.set(key, Math.random() < k.dodge);
      if (!judged.get(key)) continue;
      const [dx, dz] = [player.pos.x - e.pos.x, player.pos.z - e.pos.z];
      const l = Math.hypot(dx, dz) || 1;
      if (e.def.kind === "caldera" || e.def.kind === "coloso") {
        mx += (dx / l) * 2;
        mz += (dz / l) * 2;
        if (e.action === "attack" && player.grounded) input.pressed.jump = true;
      } else {
        mx += (-dz / l) * side * 2;
        mz += (dx / l) * side * 2;
      }
    }
    for (const p of projectiles) {
      if (p.owner !== "enemy") continue;
      const d = p.pos.distanceTo(player.pos);
      if (d > 9) continue;
      const key = -p.id;
      if (!judged.has(key)) judged.set(key, Math.random() < k.dodge);
      if (!judged.get(key)) continue;
      const l = Math.hypot(p.vel.x, p.vel.z) || 1;
      mx += (-p.vel.z / l) * side * 1.5;
      mz += (p.vel.x / l) * side * 1.5;
      if (p.pos.y < player.pos.y - 0.2 && player.grounded && d < 3.5) input.pressed.jump = true;
    }
    // Never at the cost of getting anywhere.
    const much = Math.max(1, Math.hypot(mx, mz) / 0.9);
    mx = ox + mx / much;
    mz = oz + mz / much;
    // Something useful close by is worth a few steps.
    if (k.seek) {
      const useful = pickups.find((p) => p.pos.distanceTo(player.pos) < 12 && Math.abs(p.pos.y + 0.9 - player.pos.y) < 1.5 && ((p.kind === "health" && v.health < 70) || (p.kind === "armor" && v.armor < 60) || (p.kind === "ammo" && (v.ammo.serpiente ?? 0) < 160) || !["health", "armor", "ammo"].includes(p.kind)));
      if (useful) {
        mx += (useful.pos.x - player.pos.x) * 0.35;
        mz += (useful.pos.z - player.pos.z) * 0.35;
      }
    } else if (foe && dist < 7 && !k.at && !k.circle) {
      mx -= aimDir.x / dist;
      mz -= aimDir.z / dist;
      // Stays within a few metres of its spot.
      mx += (site.PLAYER_SPAWN[0] - player.pos.x) * 0.15;
      mz += (site.PLAYER_SPAWN[2] - player.pos.z) * 0.15;
    }
    wish.sprint = !!k.sprint && !foe;
    go(mx, mz);
    tick();
    group.step();

    const n = enemies.filter((e) => e.state !== "dying").length;
    log.peak = Math.max(log.peak, n);
    if (log.waves.length && Math.round(clock.time * 60) % 60 === 0) log.waves.at(-1).alive.push(n);
    if (debug && Math.round(clock.time * 60) % 180 === 0)
      console.log(clock.time.toFixed(1), player.pos.toArray().map((v) => +v.toFixed(1)).join(), "cost", nav.pathCost(feet()), "reach", nav.reachablePoint(new V(), 15, 48), enemies.filter((e) => e.state !== "dying").map((e) => `${e.def.kind}@${e.pos.toArray().map(Math.round).join(",")}:${e.action}:${e.pos.distanceTo(player.pos).toFixed(1)}:${e.state}`).join(" "));
    // The longest it stayed within 12 m, and how much that hurt.
    if (player.pos.distanceTo(mark.at) > 12) Object.assign(mark, { at: player.pos.clone(), since: clock.time, hurt: 0 });
    if (clock.time - mark.since > log.stay.seconds) log.stay = { seconds: Math.round(clock.time - mark.since), at: player.pos.toArray().map(Math.round).join(), near: enemies.filter((e) => e.pos.distanceTo(player.pos) < 15).length };
    const minute = Math.floor(clock.time / 60);
    (log.crowd[minute] ??= [0, 0])[0] += n;
    log.crowd[minute][1]++;
    if (v.health < 35) log.lowSeconds += STEP;
    const share = v.weapons.reduce((a, w) => a + (v.ammo[w] ?? 0) / weaponById(w).ammo.max, 0) / (v.weapons.length || 1);
    if (share < 0.05) log.drySeconds += STEP;
    log.health.push(v.health);
    log.ammo.push(share);
  }
  off.forEach((f) => f());
  const mean = (l) => l.reduce((a, b) => a + b, 0) / (l.length || 1);
  const { wave } = useSurvival.getState();
  return { skill: name, seed: s, time: clock.time, wave, kills: useView.getState().kills, ...log, crowd: log.crowd.map(([a, b]) => Math.round(a / b)), health: Math.round(mean(log.health)), ammo: +mean(log.ammo).toFixed(2), alive: getPhase() === "playing", group: group.result() };
}

/** Packs that arrive from one side, in the open and among ruins, against somebody who can't die and doesn't shoot. */
async function packFights() {
  const { encounterSystem } = await load("/src/fps/encounters/encounters.ts");
  begin(1);
  const { step } = encounterSystem;
  encounterSystem.step = undefined;
  const packs = { "6 ascua": Array(6).fill("ascua"), "4 escudo": Array(4).fill("escudo"), "5 descarnado 2 guerrero": [...Array(5).fill("descarnado"), "guerrero", "guerrero"], "3 ascua 2 astilla 1 escudo": ["ascua", "ascua", "ascua", "astilla", "astilla", "escudo"] };
  const rows = [];
  for (const [place, at] of [["plaza", [-3, 2, 27]], ["ball court", PLACES.find((p) => p.id === "ballcourt").objectives[0]], ["acropolis", PLACES.find((p) => p.id === "acropolis").objectives[0]]])
    for (const [pack, kinds] of Object.entries(packs))
      for (const walks of [false, true]) {
        begin(7);
        teleportPlayer(at[0], (groundY(at[0], at[2], at[1] + 3) ?? at[1]) + PLAYER_FEET + 0.05, at[2]);
        wish.x = wish.z = 0;
        for (let i = 0; i < 200; i++) tick();
        const spot = new V();
        for (let i = 0; i < 400 && !(nav.reachablePoint(spot, 22, 30) && Math.hypot(spot.x - player.pos.x, spot.z - player.pos.z) > 18); i++);
        for (const [i, kind] of kinds.entries()) spawnEnemy(kind, spot.x + Math.cos(i) * 1.5, spot.y + 1.5, spot.z + Math.sin(i) * 1.5);
        // Past the gentle first seconds of a run.
        clock.time += 60;
        const group = watch();
        const home = player.pos.clone();
        let first = null;
        for (let t = 0; t < 30; t += STEP) {
          useView.setState({ health: 100, armor: 100 });
          const foe = [...enemies].sort((a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos))[0];
          const want = Math.atan2(player.pos.x - foe.pos.x, player.pos.z - foe.pos.z) - player.yaw;
          player.yaw += Math.max(-4 * STEP, Math.min(4 * STEP, Math.atan2(Math.sin(want), Math.cos(want))));
          if (walks) go(home.x + Math.sin(t) * 5 - player.pos.x, home.z + Math.cos(t * 0.7) * 5 - player.pos.z);
          tick();
          group.step();
          const angles = enemies.filter((e) => e.pos.distanceTo(player.pos) < 14).map((e) => Math.atan2(e.pos.x - player.pos.x, e.pos.z - player.pos.z)).sort((a, b) => a - b);
          const gap = Math.max(...angles.map((a, i) => (i ? a - angles[i - 1] : a + 2 * Math.PI - angles.at(-1))));
          if (first === null && angles.length >= 3 && gap < Math.PI) first = t;
        }
        rows.push({ place, pack, player: walks ? "moves" : "stands", "surrounded after s": first === null ? 30 : +first.toFixed(1), ...group.result() });
      }
  encounterSystem.step = step;
  console.table(rows.map(({ place, pack, player: p, ...r }) => ({ place, pack, player: p, after: r["surrounded after s"], overlap: r["overlapping %"], useful: r["useful %"], file: r["in single file %"], sides: r["sides attacked from /8"], "way out": r["widest way out °"], around: r["surrounded %"], unseen: r["approach out of sight %"], attacks: r.attacks })));
  console.log("mean", JSON.stringify(meanStats(rows.map(({ place, pack, player: p, ...r }) => r))));
}
const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Stands still at every spot asked (`x,y,z;…`): where it lasts or is hurt little with creatures all around is a safe spot. */
function probes(list, seconds, seedOf) {
  const rows = [];
  for (const [i, at] of list.entries()) {
    const name = `probe${i}`;
    SKILLS[name] = { ...SKILLS.roof, at };
    const r = play(name, seedOf, seconds / 60);
    const hurt = Object.values(r.hurt).reduce((a, b) => a + b, 0);
    rows.push({ at: at.join(), lasted: time(r.time), hurt, struck: Object.entries(r.hurt).map(([k, v]) => `${k} ${v}`).join(" "), peak: r.peak, crowd: r.crowd.join("/") });
  }
  return rows;
}

let failures = 0;
if (mode === "probe") {
  // The points to stand on: the objectives of every place, the Rosalila tunnel and chamber, the rooms of the ball court.
  const spots = [
    ...PLACES.flatMap((p) => p.objectives.map((o) => [p.id, o])),
    ["tunnel", [87, 12, 316]], ["chamber", [66.5, 14, 330]], ["chamber-n", [66, 14, 344]],
    ["room-9", [17.5, 3.5, 166.8]], ["room-10", [55, 3.5, 163.8]],
  ].map(([id, o]) => ({ id, at: o }));
  const only = args[0];
  const step = +(args[1] ?? 90);
  const rows = [];
  freshWorld();
  // Or any others: "x,y,z;x,y,z".
  const asked = only?.includes(",") ? only.split(";").map((p) => ({ id: "asked", at: p.split(",").map(Number) })) : null;
  for (const { id, at } of asked ?? spots.filter((s) => !only || s.id.includes(only))) {
    const [x, y, z] = at;
    const pos = new V(x, (groundY(x, z, y) ?? y) + PLAYER_FEET, z);
    SKILLS.stand = { ...SKILLS.roof, at: [pos.x, pos.y, pos.z], fire: !process.env.NOFIRE };
    const r = play("stand", 1, step / 60, !!process.env.DEBUG, !!process.env.NOFIRE);
    const hurt = Object.values(r.hurt).reduce((a, b) => a + b, 0);
    rows.push({ spot: id, at: at.join(), stood: time(r.time), hurt, by: Object.entries(r.hurt).map(([k, v]) => `${k} ${v}`).join(" "), peak: r.peak, alive: r.alive });
  }
  console.table(rows);
} else if (mode === "groups") await packFights();
else if (mode === "routes") failures = await routes();
else if (mode === "runs") {
  const [who = "all", seeds = "1,2,3", minutes = "20"] = args;
  const names = who === "all" ? Object.keys(SKILLS) : who.split(",");
  const all = [];
  for (const name of names)
    for (const s of seeds.split(",").map(Number)) {
      const from = wall();
      const r = play(name, s, +minutes);
      delete r.waves;
      all.push(r);
      console.log(JSON.stringify({ ...r, time: time(r.time), longest: Math.round(r.longest), lowSeconds: Math.round(r.lowSeconds), drySeconds: Math.round(r.drySeconds), closest: +r.closest.toFixed(1), ms: +((wall() - from) / (r.time * 60)).toFixed(2) }));
    }
  console.table(names.map((name) => {
    const l = all.filter((r) => r.skill === name);
    const sorted = l.map((r) => r.time).sort((a, b) => a - b);
    const avg = (f) => l.reduce((a, r) => a + f(r), 0) / l.length;
    return { skill: name, runs: l.length, shortest: time(sorted[0]), median: time(sorted[sorted.length >> 1]), longest: time(sorted.at(-1)), waves: +avg((r) => r.wave).toFixed(1), suns: +avg((r) => r.taken).toFixed(1), kills: Math.round(avg((r) => r.kills)), "most at once": Math.max(...l.map((r) => r.peak)), "mean health": Math.round(avg((r) => r.health)), "mean ammo": +avg((r) => r.ammo).toFixed(2), "out of ammo": `${Math.round(avg((r) => (r.drySeconds / r.time) * 100))}%` };
  }));
  console.table(names.map((name) => ({ skill: name, ...meanStats(all.filter((r) => r.skill === name).map((r) => r.group)) })));
} else if (mode === "waves") {
  const [name = "good", seeds = "1,2,3,4,5", minutes = "20"] = args;
  const starts = [];
  for (const s of seeds.split(",").map(Number)) {
    const r = play(name, s, +minutes);
    console.log(`\nRun ${s} (${name}): ${time(r.time)}, ${r.kills} kills`);
    for (const [i, w] of r.waves.entries()) {
      console.log(`${String(i + 1).padStart(3)}. ${time(w.at)} ${w.name.padEnd(24)} alive each 2 s: ${w.alive.filter((_, n) => n % 2 === 0).join(" ")}  [${Object.entries(w.kinds).map(([k, n]) => `${k} ${n}`).join(", ")}]`);
      if (r.waves.slice(Math.max(0, i - 3), i).some((o) => o.id === w.id)) failures++, console.log("     ^ seen in the last three waves");
    }
    if (starts.includes(r.waves[0]?.id)) failures++, console.log("Starts like another run");
    starts.push(r.waves[0]?.id);
    if (process.env.JSON_OUT) (await import("node:fs")).appendFileSync(process.env.JSON_OUT, JSON.stringify({ seed: s, time: r.time, waves: r.waves }) + "\n");
  }
} else {
  const [name = "good", s = "1"] = args;
  const runs = [0, 1].map(() => JSON.stringify(play(name, +s, 20)));
  failures = +(runs[0] !== runs[1]);
  console.log(failures ? "The same seed gave two different runs" : "Same seed, same run", runs[0].slice(0, 200), failures ? runs[1].slice(0, 200) : "");
}
await vite.close();
process.exit(failures ? 1 : 0);
