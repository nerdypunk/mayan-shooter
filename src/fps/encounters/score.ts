// XP: what each kill was worth. The time survived is still the score; this is how well it was spent.
import { Vector3 } from "three";
import { emit, on } from "../core/events";
import { useView } from "../core/session";
import { clock } from "../core/system";
import { FINISHER_CAUSE } from "../enemies/drops";
import { enemies } from "../enemies/enemies";
import { setSurvival, useSurvival } from "./survival";

declare module "../core/events" {
  interface GameEvents {
    /** XP was won. `pos` = over the head of the fallen (or the objective): copy it. */
    "survival:xp": {
      amount: number;
      /** What the base was multiplied by. */
      times: number;
      /** Kills in a row so far, this one included. */
      chain: number;
      pos: Vector3;
      /** Null for an objective. */
      enemy: number | null;
      kind: string | null;
      weakspot: boolean;
      finisher: boolean;
    };
  }
}

const BASE: Record<string, number> = { cria: 10, ascua: 50, astilla: 75, puas: 90, bombardero: 120, acechador: 130, invocador: 150, guerrero: 110, escudo: 180, caldera: 400, coloso: 3000, sacerdote: 220, descarnado: 40 };
const SHARD = 250;
/** Seconds to the next kill before the chain breaks. */
const CHAIN_TIME = 3.5;
/** Each kill of a chain adds this much, up to CHAIN_MOST. */
const CHAIN_STEP = 0.1;
const CHAIN_MOST = 4;
const WEAKSPOT = 1.5;
const FINISHER = 2;
/** At the darkest, and when nearly dead. */
const DARK = 0.5;
const NEAR_DEATH = { health: 30, bonus: 0.5 };

const at = new Vector3();
let weakEnemy = -1;
let weakAt = -1;
// Comes just before the damage, so a kill by it happens in the same step.
on("enemy:weakspot", ({ enemy }) => {
  weakEnemy = enemy;
  weakAt = clock.time;
});

on("enemy:died", ({ enemy, kind, pos, cause }) => {
  const e = enemies.find((x) => x.id === enemy);
  const base = BASE[kind];
  if (!e || e.passive || !base) return;
  const s = useSurvival.getState();
  const chain = clock.time < s.chainUntil ? s.chain + 1 : 1;
  const weakspot = weakEnemy === enemy && weakAt === clock.time;
  const finisher = cause === FINISHER_CAUSE;
  const danger = 1 + s.eclipse * DARK + (useView.getState().health <= NEAR_DEATH.health ? NEAR_DEATH.bonus : 0);
  const times = (1 + Math.min(CHAIN_MOST, (chain - 1) * CHAIN_STEP)) * (weakspot ? WEAKSPOT : 1) * (finisher ? FINISHER : 1) * danger;
  const amount = Math.round(base * times);
  setSurvival({ xp: s.xp + amount, chain, chainUntil: clock.time + CHAIN_TIME });
  emit("survival:xp", { amount, times, chain, pos: at.copy(pos).setY(pos.y + e.def.height + 0.3), enemy, kind, weakspot, finisher });
});

on("survival:taken", ({ objective }) => {
  const s = useSurvival.getState();
  const amount = SHARD + 50 * s.wave;
  setSurvival({ xp: s.xp + amount });
  emit("survival:xp", { amount, times: 1, chain: s.chain, pos: at.copy(objective.pos).setY(objective.pos.y + 2), enemy: null, kind: null, weakspot: false, finisher: false });
});

/** The chain breaks by itself. */
export function stepChain() {
  const { chain, chainUntil } = useSurvival.getState();
  if (chain && clock.time >= chainUntil) setSurvival({ chain: 0 });
}
