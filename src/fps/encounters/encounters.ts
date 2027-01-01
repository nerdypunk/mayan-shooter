// Runs the fights: entering an arena locks it, waves spawn, clearing them opens it.
import { ARENAS, PRACTICE_TARGETS } from "../arenas/data";
import { lockArena, unlockArena } from "../arenas/arenaSystem";
import type { ArenaDef, Box } from "../arenas/types";
import { emit, on } from "../core/events";
import { groundY } from "../core/physics";
import { setPhase, setView, useView } from "../core/session";
import { clock, type System } from "../core/system";
import { enemies, spawnEnemy } from "../enemies/enemies";
import "../enemies/drops";
import { setPressure } from "../enemies/director";
import { setNavArea } from "../enemies/nav";
import { ENEMIES } from "../enemies/registry";
import { player } from "../player/player";
import { WAVES } from "./waves";

const FIRST_WAVE_DELAY = 1.2;
const NEXT_WAVE_DELAY = 1;
const SPAWN_GAP = 0.2;
/** The rest of a wave waits until there is room. Swarms have a limit of their own. */
const MAX_ALIVE = 14;
const MAX_SWARM = 20;
/** All of them together. */
const MAX_TOTAL = 38;
/** A swarm arrives this many at a time, at one point. */
const PACK = 5;
/** The player can climb out of the trigger box, onto the stands around it. */
const NAV_MARGIN = 12;
const PRACTICE_RESPAWN = 3;
/** Flyers at a ground spawn point, in arenas without air points. */
const AIR_HEIGHT = 7;

let arena: ArenaDef | null = null;
let wave = -1;
let nextWaveAt = 0;
let queue: { kind: string; at?: string[]; count: number }[] = [];
let nextSpawnAt = 0;
let lastPoint = "";
const cleared = new Set<string>();

const inside = (b: Box) => {
  const p = player.pos;
  return p.x > b[0] && p.y > b[1] && p.z > b[2] && p.x < b[3] && p.y < b[4] && p.z < b[5];
};
const swarms = (kind: string) => !!ENEMIES.find((d) => d.kind === kind)?.swarm;
const room = (kind: string) => {
  if (alive() >= MAX_TOTAL) return false;
  const same = enemies.filter((e) => e.arena === arena?.id && e.state !== "dying" && !!e.def.swarm === swarms(kind)).length;
  return same < (swarms(kind) ? MAX_SWARM : (WAVES[arena!.id][wave].crowd ?? MAX_ALIVE));
};
const alive = () => enemies.filter((e) => e.arena === arena?.id && e.state !== "dying").length;

function showProgress() {
  if (!arena) return setView({ arena: null });
  const next = { id: arena.id, wave: Math.max(0, wave) + 1, waves: WAVES[arena.id].length, remaining: alive() + queue.reduce((n, q) => n + q.count, 0) };
  const now = useView.getState().arena;
  if (!now || now.id !== next.id || now.wave !== next.wave || now.remaining !== next.remaining) setView({ arena: next });
}

function startWave(a: ArenaDef) {
  wave++;
  const { spawns } = WAVES[a.id][wave];
  queue = [];
  const groups = spawns.map((s) => {
    const size = swarms(s.kind) ? PACK : 1;
    return Array.from({ length: Math.ceil(s.count / size) }, (_, i) => ({ kind: s.kind, at: s.at, count: Math.min(size, s.count - i * size) }));
  });
  for (let i = 0; i < Math.max(...groups.map((g) => g.length)); i++) for (const g of groups) if (g[i]) queue.push(g[i]);
  nextSpawnAt = clock.time;
  nextWaveAt = Infinity;
  emit("arena:wave", { arena: a.id, wave: wave + 1, waves: WAVES[a.id].length });
}

function spawnNext(a: ArenaDef) {
  // The first that fits: a full crowd doesn't hold back a swarm, nor the other way round.
  const next = queue.findIndex((q) => room(q.kind));
  if (next < 0) return;
  const [s] = queue.splice(next, 1);
  const type = ENEMIES.find((d) => d.kind === s.kind)?.flying ? "air" : "ground";
  const suits = a.spawns.filter((p) => p.type === type);
  const usable = suits.length ? suits : a.spawns;
  const asked = usable.filter((p) => s.at?.includes(p.id));
  const fits = asked.length ? asked : usable;
  // Not in the player's face, and not twice in a row in the same place.
  const far = fits.filter((p) => p.id !== lastPoint && Math.hypot(p.at[0] - player.pos.x, p.at[2] - player.pos.z) > 10);
  const from = far.length ? far : fits;
  const point = from[Math.floor(Math.random() * from.length)];
  lastPoint = point.id;
  const [x, y, z] = point.at;
  const up = type === "air" && !suits.length ? (groundY(x, z, y) ?? y) + AIR_HEIGHT : y;
  for (let i = 0; i < s.count; i++) {
    const turn = (i / s.count) * Math.PI * 2;
    const r = s.count > 1 ? 1.1 : 0;
    spawnEnemy(s.kind, x + Math.cos(turn) * r, up, z + Math.sin(turn) * r, { arena: a.id, yaw: Math.atan2(x - player.pos.x, z - player.pos.z) });
  }
  nextSpawnAt = clock.time + SPAWN_GAP;
}

function finish(a: ArenaDef) {
  cleared.add(a.id);
  arena = null;
  unlockArena();
  emit("arena:cleared", { arena: a.id });
  if (!upcoming()) setPhase("won");
  else scout();
}

/** The fights go in the order of ARENAS. */
const fights = () => ARENAS.filter((a) => WAVES[a.id]?.length);
const upcoming = () => fights().find((a) => !cleared.has(a.id));

/** Learn the ground of the next arena on the way there. */
function scout() {
  const a = upcoming();
  if (!a) return setNavArea(null);
  const box: Box = [...a.trigger];
  for (const b of a.barriers)
    for (let i = 0; i < 3; i++) {
      box[i] = Math.min(box[i], b[i]);
      box[i + 3] = Math.max(box[i + 3], b[i + 3]);
    }
  for (const { at } of a.spawns) {
    box[0] = Math.min(box[0], at[0]);
    box[2] = Math.min(box[2], at[2]);
    box[3] = Math.max(box[3], at[0]);
    box[5] = Math.max(box[5], at[2]);
  }
  setNavArea([box[0] - NAV_MARGIN, 0, box[2] - NAV_MARGIN, box[3] + NAV_MARGIN, 0, box[5] + NAV_MARGIN], a.barriers);
  setPressure(Math.min(2, cleared.size));
}

/** Practice targets: enemy id → index, and when the fallen ones stand up. */
const practice = new Map<number, number>();
let practiceQueue: { index: number; at: number }[] = [];
on("enemy:died", ({ enemy }) => {
  const index = practice.get(enemy);
  if (index === undefined) return;
  practice.delete(enemy);
  practiceQueue.push({ index, at: clock.time + PRACTICE_RESPAWN });
});

export const encounterSystem: System = {
  reset() {
    arena = null;
    wave = -1;
    queue = [];
    cleared.clear();
    practice.clear();
    practiceQueue = PRACTICE_TARGETS.map((_, index) => ({ index, at: 0 }));
    setView({ arena: null });
    scout();
  },
  step() {
    for (const p of practiceQueue.filter((q) => q.at <= clock.time)) {
      practiceQueue.splice(practiceQueue.indexOf(p), 1);
      practice.set(spawnEnemy("placeholder", ...PRACTICE_TARGETS[p.index], { passive: true, yaw: Math.PI }).id, p.index);
    }
    if (!arena) {
      const a = upcoming();
      if (!a || !inside(a.trigger)) return;
      arena = a;
      wave = -1;
      nextWaveAt = clock.time + FIRST_WAVE_DELAY;
      lockArena(a.id);
    }
    if (clock.time >= nextWaveAt) startWave(arena);
    if (queue.length && clock.time >= nextSpawnAt) spawnNext(arena);
    showProgress();
    if (wave < 0 || queue.length || nextWaveAt !== Infinity) return;
    const waves = WAVES[arena.id];
    if (wave < waves.length - 1) {
      if (alive() <= (waves[wave].nextAt ?? 0)) nextWaveAt = clock.time + NEXT_WAVE_DELAY;
    } else if (alive() === 0) {
      finish(arena);
      showProgress();
    }
  },
};
