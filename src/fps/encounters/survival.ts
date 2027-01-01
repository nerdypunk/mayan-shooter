// The state of the endless run: what the HUD, the music and the sky need to know. Only encounters/ and
// pickups/ write it. The time survived is `clock.time`, which starts at 0 and stops while paused.
import type { Vector3 } from "three";
import { create } from "zustand";
import type { L10n } from "../../i18n";
import type { PowerKind } from "../pickups/powers";

export type Reward = "ammo" | "health" | "armor" | "power" | "calm";
/** surge: they keep arriving · peak: as many as there will be · breather: nobody new. */
export type Pace = "surge" | "peak" | "breather";

export interface Objective {
  id: number;
  /** Place id in arenas/places.ts. */
  place: string;
  name: L10n;
  /** On the ground. */
  pos: Vector3;
  reward: Reward;
  /** Which power, when that is the reward. */
  power: PowerKind | null;
  /** clock.time when it appeared. */
  bornAt: number;
}
export interface ActivePower {
  kind: PowerKind;
  /** clock.time when it ends. */
  until: number;
  duration: number;
}
export interface RunResult {
  /** Seconds survived: the score. */
  time: number;
  wave: number;
  kills: number;
  /** Objectives taken. */
  shards: number;
  xp: number;
}

export interface Survival {
  wave: number;
  /** What this wave is about, e.g. "The Pack". */
  waveName: L10n | null;
  pace: Pace;
  /** Null for a moment after taking one. */
  objective: Objective | null;
  /** 0..1, in steps of 0.02: how far the night has closed since the last objective. */
  eclipse: number;
  /** Staying in one spot for too long. */
  camping: boolean;
  powers: ActivePower[];
  shards: number;
  /** Total of the run (score.ts). */
  xp: number;
  /** Kills in a row, 0 when there is no chain, and the clock.time it breaks at. */
  chain: number;
  chainUntil: number;
  /** Enemy id of the coloso while it is out. */
  boss: number | null;
  /** Best run so far on this computer. */
  best: RunResult | null;
  /** The run that just ended, and whether it beat `best` (already updated by then). */
  result: (RunResult & { record: boolean }) | null;
}

const KEY = "mayan-shooter.best-run";
function loadBest(): RunResult | null {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? "null") as RunResult | null;
    return r && [r.time, r.wave, r.kills, r.shards, r.xp].every(Number.isFinite) ? r : null;
  } catch {
    return null;
  }
}

const FRESH = { wave: 0, waveName: null, pace: "breather", objective: null, eclipse: 0, camping: false, powers: [], shards: 0, xp: 0, chain: 0, chainUntil: 0, boss: null, result: null } satisfies Partial<Survival>;
export const useSurvival = create<Survival>(() => ({ ...FRESH, best: loadBest() }));
export const setSurvival = (s: Partial<Survival>) => useSurvival.setState(s);
export const resetSurvival = () => setSurvival({ ...FRESH, powers: [] });

/** Longest time wins. */
export function finishRun(run: RunResult) {
  const { best } = useSurvival.getState();
  const record = !best || run.time > best.time;
  if (record)
    try {
      localStorage.setItem(KEY, JSON.stringify(run));
    } catch {
      // Private window: the record lasts until the page closes.
    }
  const result = { ...run, record };
  setSurvival({ result, best: record ? run : best });
  return result;
}

declare module "../core/events" {
  interface GameEvents {
    /** `id` = the theme (roster.ts): it stays the same whatever the name says. */
    "survival:wave": { wave: number; id: string; name: L10n };
    "survival:pace": { pace: Pace };
    /** A new objective is out there. */
    "survival:objective": { objective: Objective };
    "survival:taken": { objective: Objective };
    /** The night passes a quarter (1, 2, 3) or is complete (4). Only on the way up. */
    "survival:eclipse": { level: number };
    "survival:camping": { camping: boolean };
    /** The coloso rises (`pos` = its feet), or sinks back with the health it had left. */
    "survival:boss": { enemy: number; pos: Vector3; risen: boolean };
    /** Right after player:died, when `result` is ready. */
    "survival:over": { result: RunResult & { record: boolean } };
  }
}
