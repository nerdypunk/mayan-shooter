// Being hit, without a browser: does every kind of damage say where it came from, and does the view shake without
// touching the aim? Real enemies hit a player who stands still; then scripted blows at 60 frames a second.
//   node scripts/check-hurt.mjs [--json file]     the camera's angles over time, to plot them
// Exit code 1 if something is wrong. It cannot tell how it feels.
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "vite";

const json = process.argv.includes("--json") ? process.argv[process.argv.indexOf("--json") + 1] : null;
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
const { BARRIER_GROUPS } = await load("/src/fps/core/physics.ts");
const { SYSTEMS, resetGame } = await load("/src/fps/core/systems.ts");
const { encounterSystem } = await load("/src/fps/encounters/encounters.ts");
const { setPhase, setView } = await load("/src/fps/core/session.ts");
const { useSettings } = await load("/src/fps/core/settings.ts");
const { player, playerSystem, teleportPlayer, hurtPlayer, bearing } = await load("/src/fps/player/player.ts");
const { aimAt, VIEW_CAP } = await load("/src/fps/player/shake.ts");
const { emit, on } = await load("/src/fps/core/events.ts");
const { enemies, spawnEnemy } = await load("/src/fps/enemies/enemies.ts");
const nav = await load("/src/fps/enemies/nav.ts");
const { Euler, PerspectiveCamera, Quaternion, Vector3 } = await import("three");

// Nobody comes uninvited.
SYSTEMS.splice(SYSTEMS.indexOf(encounterSystem), 1);
const camera = new PerspectiveCamera(72, 16 / 9);
const DEG = 180 / Math.PI;
let bad = 0;
const check = (ok, what) => {
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};
let seed = 1;
Math.random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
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
phys.world = buildWorld();
for (const s of SYSTEMS) s.attach?.();
phys.world.step();
resetGame();
for (let i = 0; i < 6000; i++) nav.stepNav();
setPhase("playing");

const HOME = [-6, 3, 42];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function clear() {
  for (const s of SYSTEMS) s.reset?.();
  teleportPlayer(...HOME, 0);
}
function tick() {
  setView({ health: 100 });
  clock.time += STEP;
  for (const s of SYSTEMS) s.step?.(STEP);
  phys.world.step();
  for (const s of SYSTEMS) s.frame?.(STEP, 1, camera);
}

// ---------------------------------------------------------------- where it came from
const SIDES = { front: 0, right: 90, behind: 180, left: -90 };
const heard = [];
on("player:hurt", ({ amount, from, burn }) => heard.push({ amount, angle: bearing(from), burn }));
for (const kind of ["cria", "ascua", "descarnado", "guerrero", "acechador", "escudo", "puas", "astilla", "bombardero", "caldera", "coloso", "sacerdote"]) {
  const off = [];
  const amounts = [];
  let burns = 0;
  for (const degrees of Object.values(SIDES)) {
    clear();
    for (let i = 0; i < 30; i++) tick();
    const a = degrees / DEG, far = kind === "sacerdote" || kind === "astilla" || kind === "bombardero" ? 14 : 7;
    const foe = spawnEnemy(kind, HOME[0] + Math.sin(a) * far, kind === "puas" ? 4.5 : 2, HOME[2] - Math.cos(a) * far, { yaw: -a + Math.PI });
    heard.length = 0;
    let hits = 0;
    for (let t = 0; t < 40 && hits < 2; t += STEP) {
      tick();
      for (const h of heard.splice(0)) {
        if (h.burn) { burns++; hits += 0.1; continue; }
        hits++;
        amounts.push(h.amount);
        off.push(h.angle === null ? 180 : Math.abs(wrap(h.angle - bearing(foe.pos))) * DEG);
      }
    }
  }
  const worst = Math.max(...off);
  check(off.length > 0 && worst < 50, `${kind}: ${off.length} hits of ${Math.round(Math.min(...amounts))}-${Math.round(Math.max(...amounts))}${burns ? `, ${burns} burning ticks` : ""}, direction off by ${worst.toFixed(0)} degrees at worst`);
}

// ---------------------------------------------------------------- the view
const pure = new Quaternion();
const euler = new Euler(0, 0, 0, "YXZ");
const turned = new Quaternion();
const point = new Vector3();
const forward = new Vector3();
/** Plays blows at their times and writes down the camera's angles against the aim, in degrees. */
function film(name, seconds, blows, { rate = 60, shake = 1, pitch = 0.1 } = {}) {
  clear();
  useSettings.setState({ cameraShake: shake });
  for (let i = 0; i < 120; i++) playerSystem.frame(1 / 60, 1, camera);
  player.yaw = 0.7;
  player.pitch = pitch;
  const rows = [];
  const todo = [...blows].sort((a, b) => a.at - b.at);
  const worst = { aim: 0, sight: 0, pitch: 0, yaw: 0, roll: 0 };
  for (let t = 0; t < seconds; t += 1 / rate) {
    while (todo.length && todo[0].at <= t) {
      const b = todo.shift();
      setView({ health: 100, armor: b.armor ?? 0 });
      const a = player.yaw - (b.deg ?? 0) / DEG;
      point.set(-Math.sin(a), 0, -Math.cos(a)).multiplyScalar(b.far ?? 4).add(player.pos);
      if (b.boom) emit("explosion", { point, radius: b.boom });
      else if (b.step) emit("enemy:step", { enemy: 1, kind: "coloso", pos: point, weight: 0.8 });
      else hurtPlayer(b.amount, point, !!b.burn);
    }
    playerSystem.frame(1 / rate, 1, camera);
    pure.setFromEuler(euler.set(pitch, 0.7, 0));
    forward.set(0, 0, -1).applyQuaternion(pure);
    worst.aim = Math.max(worst.aim, player.forward.angleTo(forward), Math.abs(player.yaw - 0.7), Math.abs(player.pitch - pitch));
    // What the gun will hit, near and far, against where the crosshair is drawn: in pixels at 1080p.
    const k = 540 / Math.tan((camera.fov * Math.PI) / 360);
    for (const d of [2, 10, 80]) {
      point.copy(player.eye).addScaledVector(forward, d).project(camera);
      worst.sight = Math.max(worst.sight, Math.hypot(point.x * 960 - aimAt.x * k, point.y * 540 - aimAt.y * k));
    }
    euler.setFromQuaternion(turned.copy(pure).invert().multiply(camera.quaternion));
    const row = { t, pitch: euler.x * DEG, yaw: euler.y * DEG, roll: euler.z * DEG };
    for (const key of ["pitch", "yaw", "roll"]) worst[key] = Math.max(worst[key], Math.abs(row[key]));
    rows.push(row);
  }
  const loud = Math.max(...rows.map((r) => Math.hypot(r.pitch, r.yaw, r.roll)));
  const end = rows.findLast((r) => Math.hypot(r.pitch, r.yaw, r.roll) > Math.max(0.05, loud * 0.05))?.t ?? 0;
  films[name] = { rows, worst, end };
  return { ...films[name], loud };
}
const films = {};
const many = (amount, deg) => Array.from({ length: 10 }, (_, i) => ({ at: 0.1 + i * 0.2, amount, deg: deg ?? i * 97 }));
const show = (f) => `pitch ${f.worst.pitch.toFixed(2)}, yaw ${f.worst.yaw.toFixed(2)}, roll ${f.worst.roll.toFixed(2)} degrees, still after ${f.end.toFixed(2)} s`;
const cap = { pitch: VIEW_CAP.pitch * DEG, yaw: VIEW_CAP.yaw * DEG, roll: VIEW_CAP.roll * DEG };
const scenes = {
  "light, left": film("light, left", 1, [{ at: 0.1, amount: 10, deg: -90 }]),
  "heavy, right": film("heavy, right", 1, [{ at: 0.1, amount: 36, deg: 90 }]),
  "heavy, front": film("heavy, front", 1, [{ at: 0.1, amount: 36, deg: 0 }]),
  "heavy, behind": film("heavy, behind", 1, [{ at: 0.1, amount: 36, deg: 180 }]),
  "explosion 5 m away": film("explosion 5 m away", 1, [{ at: 0.1, boom: 5.5, far: 5 }]),
  "explosion 15 m away": film("explosion 15 m away", 1, [{ at: 0.1, boom: 5.5, far: 15 }]),
  "coloso walking, 8 m away": film("coloso walking, 8 m away", 1.6, [0.1, 0.48, 0.86, 1.24].map((at) => ({ at, step: 1, far: 8 }))),
  "burning ground": film("burning ground", 2, Array.from({ length: 6 }, (_, i) => ({ at: 0.1 + i * 0.35, amount: 4, burn: true }))),
  "ten light hits": film("ten light hits", 3, many(10)),
  "ten heavy hits, all sides": film("ten heavy hits, all sides", 3, many(36)),
  "ten heavy hits, one side": film("ten heavy hits, one side", 3, many(36, 90)),
  "ten heavy hits, looking up": film("ten heavy hits, looking up", 3, many(36), { pitch: 1.3 }),
  "ten heavy hits at 20 FPS": film("ten heavy hits at 20 FPS", 3, many(36), { rate: 20 }),
  "ten heavy hits, shake off": film("ten heavy hits, shake off", 3, many(36), { shake: 0 }),
};
for (const [name, f] of Object.entries(scenes)) {
  const fits = ["pitch", "yaw", "roll"].every((k) => f.worst[k] <= cap[k] * 1.02);
  check(fits && f.worst.aim < 1e-6 && f.worst.sight < 0.1, `${name}: ${show(f)}; aim moved ${(f.worst.aim * DEG).toFixed(6)} degrees, crosshair off by ${f.worst.sight.toFixed(3)} px`);
}
const at = (name, key) => films[name].rows.find((r) => r.t >= 0.14)[key];
check(at("heavy, right", "roll") > 2 && films["light, left"].rows.some((r) => r.roll < -0.5), "a hit from the right leans the head left, one from the left leans it right");
check(at("heavy, front", "pitch") > 1.5 && at("heavy, behind", "pitch") < -1.5, "a hit from the front throws the head up, one from behind throws it down");
check(scenes["heavy, right"].end < 0.1 + 0.4, "a heavy hit is over in 0.4 s");
check(scenes["burning ground"].loud === 0, "burning ground doesn't jolt");
check(scenes["ten heavy hits, shake off"].loud < 1e-6, "with the setting off nothing moves");
if (json) writeFileSync(json, JSON.stringify({ cap, films }));

await vite.close();
console.log(bad ? `\n${bad} wrong` : "\nAll right");
process.exit(bad ? 1 : 0);
