// Runs the fights: entering an arena locks it, waves spawn, clearing them opens it.
import { ARENAS, PRACTICE_TARGETS } from "../arenas/data";
import { lockArena, unlockArena } from "../arenas/arenaSystem";
import type { ArenaDef, Box } from "../arenas/types";
import { emit, on } from "../core/events";
import { setPhase, setView, useView } from "../core/session";
import { clock, type System } from "../core/system";
import { enemies, spawnEnemy } from "../enemies/enemies";
import { ENEMIES } from "../enemies/registry";
import { player } from "../player/player";
import { WAVES } from "./waves";

const FIRST_WAVE_DELAY = 1.2;
const NEXT_WAVE_DELAY = 1;
const SPAWN_GAP = 0.25;
const PRACTICE_RESPAWN = 3;

let arena: ArenaDef | null = null;
let wave = -1;
let nextWaveAt = 0;
let queue: { kind: string; at?: string[] }[] = [];
let nextSpawnAt = 0;
let lastPoint = "";
const cleared = new Set<string>();

const inside = (b: Box) => {
  const p = player.pos;
  return p.x > b[0] && p.y > b[1] && p.z > b[2] && p.x < b[3] && p.y < b[4] && p.z < b[5];
};
const alive = () => enemies.filter((e) => e.arena === arena?.id && e.state !== "dying").length;

function showProgress() {
  if (!arena) return setView({ arena: null });
  const next = { id: arena.id, wave: Math.max(0, wave) + 1, waves: WAVES[arena.id].length, remaining: alive() + queue.length };
  const now = useView.getState().arena;
  if (!now || now.id !== next.id || now.wave !== next.wave || now.remaining !== next.remaining) setView({ arena: next });
}

function startWave(a: ArenaDef) {
  wave++;
  queue = WAVES[a.id][wave].spawns.flatMap((s) => Array.from({ length: s.count }, () => ({ kind: s.kind, at: s.at })));
  nextSpawnAt = clock.time;
  nextWaveAt = Infinity;
  emit("arena:wave", { arena: a.id, wave: wave + 1, waves: WAVES[a.id].length });
}

function spawnNext(a: ArenaDef) {
  const s = queue.shift()!;
  const type = ENEMIES.find((d) => d.kind === s.kind)?.flying ? "air" : "ground";
  const fits = a.spawns.filter((p) => p.type === type && (!s.at || s.at.includes(p.id)));
  // Not in the player's face, and not twice in a row in the same place.
  const far = fits.filter((p) => p.id !== lastPoint && Math.hypot(p.at[0] - player.pos.x, p.at[2] - player.pos.z) > 10);
  const from = far.length ? far : fits;
  const point = from[Math.floor(Math.random() * from.length)];
  lastPoint = point.id;
  spawnEnemy(s.kind, ...point.at, { arena: a.id });
  nextSpawnAt = clock.time + SPAWN_GAP;
}

function finish(a: ArenaDef) {
  cleared.add(a.id);
  arena = null;
  unlockArena();
  emit("arena:cleared", { arena: a.id });
  if (ARENAS.every((x) => cleared.has(x.id))) setPhase("won");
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
  },
  step() {
    for (const p of practiceQueue.filter((q) => q.at <= clock.time)) {
      practiceQueue.splice(practiceQueue.indexOf(p), 1);
      practice.set(spawnEnemy("placeholder", ...PRACTICE_TARGETS[p.index], { passive: true, yaw: Math.PI }).id, p.index);
    }
    if (!arena) {
      const a = ARENAS.find((x) => !cleared.has(x.id) && WAVES[x.id]?.length && inside(x.trigger));
      if (!a) return;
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
