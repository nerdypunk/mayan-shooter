// XP: what each kill is worth, the chain it belongs to, and the run's total.
// The values belong to the survival director (encounters/survival.ts): its "survival:xp" event and the `xp`,
// `chain` and `chainUntil` of useSurvival are what show. On a build where the director doesn't score yet, this
// file scores kills itself by the same table, so the HUD is never empty.
// Plain data, read every frame by Xp.tsx: nothing here re-renders React.
import type { Vector3 } from "three";
import "./events";
import { on } from "../core/events";
import { clock } from "../core/system";
import { useSurvival } from "../encounters/survival";

/** Seconds a chain stays open after a kill. */
export const CHAIN_WINDOW = 3.5;

/** "goal" = an objective taken. */
export type How = "kill" | "weak" | "finisher" | "goal";
export interface Burst {
  amount: number;
  chain: number;
  how: How;
  /** Over the head of what died. */
  x: number;
  y: number;
  z: number;
}

export const xp = {
  total: 0,
  chain: 0,
  /** clock.time at which the chain breaks. */
  chainUntil: 0,
  bestChain: 0,
  /** Kills waiting to be drawn. Xp.tsx empties it. */
  bursts: [] as Burst[],
};

let external = false;
const weakAt = new Map<number, number>();
/** The director's own numbers, where it keeps them. */
const director = () => useSurvival.getState() as unknown as { xp?: number; chainUntil?: number };

function gain(amount: number, x: number, y: number, z: number, chain: number, how: How) {
  const d = director();
  xp.total = external && Number.isFinite(d.xp) ? d.xp! : xp.total + amount;
  if (how !== "goal") {
    xp.chain = chain;
    xp.chainUntil = external && Number.isFinite(d.chainUntil) ? d.chainUntil! : clock.time + CHAIN_WINDOW;
    xp.bestChain = Math.max(xp.bestChain, chain);
  }
  // A crowd dying at once still gets its numbers; past that the oldest waiting ones give way.
  if (xp.bursts.length >= 24) xp.bursts.shift();
  xp.bursts.push({ amount, chain, how, x, y, z });
}

interface SurvivalXp {
  amount: number;
  times: number;
  chain: number;
  pos: Vector3;
  enemy: number | null;
  kind: string | null;
  weakspot: boolean;
  finisher: boolean;
}
// Named loosely so this file builds with or without the director's declaration of the event.
(on as unknown as (name: string, fn: (p: SurvivalXp) => void) => void)("survival:xp", (p) => {
  external = true;
  gain(p.amount, p.pos.x, p.pos.y, p.pos.z, p.chain, p.enemy == null ? "goal" : p.finisher ? "finisher" : p.weakspot ? "weak" : "kill");
});

/** The director's table (handoffs/HOME-17/survival.md), used only until it speaks. */
const WORTH: Record<string, number> = { cria: 10, ascua: 50, astilla: 75, puas: 90, bombardero: 120, acechador: 130, invocador: 150, guerrero: 110, escudo: 180, caldera: 400, coloso: 3000, sacerdote: 220, descarnado: 40 };
on("enemy:weakspot", ({ enemy }) => void weakAt.set(enemy, clock.time));
on("enemy:died", ({ enemy, kind, pos, cause }) => {
  const weak = clock.time - (weakAt.get(enemy) ?? -9) < 0.5;
  weakAt.delete(enemy);
  if (external) return;
  const chain = clock.time <= xp.chainUntil ? xp.chain + 1 : 1;
  const how: How = cause === "finisher" ? "finisher" : weak ? "weak" : "kill";
  const times = Math.min(5, 1 + (chain - 1) * 0.1) * (how === "finisher" ? 2 : how === "weak" ? 1.5 : 1);
  gain(Math.round((WORTH[kind] ?? 50) * times), pos.x, pos.y + 1.6, pos.z, chain, how);
});
on("session:reset", () => {
  xp.total = xp.chain = xp.chainUntil = xp.bestChain = 0;
  xp.bursts.length = 0;
  weakAt.clear();
});

export const xpText = (n: number) => Math.round(n).toLocaleString("en-US").replace(/,/g, " ");
