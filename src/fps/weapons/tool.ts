// G: the Offering. A short wave that hurts every enemy in front and marks it: marked enemies give
// ammo when they die, whatever kills them (the drop itself belongs to enemies/ and pickups/).
import { create } from "zustand";
import { Vector3 } from "three";
import type { L10n } from "../../i18n";
import { damage, damageableById } from "../core/combat";
import { emit } from "../core/events";
import { clock } from "../core/system";
import { consume } from "../player/input";
import { player } from "../player/player";
import { bodyPoint, enemiesAhead } from "./targeting";

declare module "../core/events" {
  interface GameEvents {
    "tool:used": { origin: Vector3; dir: Vector3; reach: number; hits: number };
    /** Nothing was spent: no charge left, or no enemy in front. */
    "tool:denied": { reason: "empty" | "no-target" };
    /** A charge came back. */
    "tool:charged": { charges: number };
    /** This enemy will give ammo when it dies. Sent before the wave's damage. */
    "enemy:marked": { enemy: number; kind: string; pos: Vector3 };
  }
}

/** Damage.cause of a kill by the wave itself. Those enemies are marked too. */
export const TOOL = "ofrenda";
export const TOOL_NAME: L10n = { es: "Ofrenda", en: "Offering" };

const MAX_CHARGES = 2;
const RECHARGE = 16;
const REACH = 8;
const CONE = 0.55;
const DAMAGE = 40;
const KNOCKBACK = 5;

/** For the HUD. */
export const useTool = create<{ charges: number; max: number }>(() => ({ charges: MAX_CHARGES, max: MAX_CHARGES }));
/** 0..1 toward the next charge; changes every step, so it isn't in the store. 1 when full. */
export const toolRecharge = { progress: 1 };

const marked = new Set<number>();
/** Should this enemy give ammo? Valid inside an enemy:died handler. */
export const isMarked = (enemy: number) => marked.has(enemy);

let chargeStart = 0;

function use() {
  const { charges } = useTool.getState();
  if (!charges) return emit("tool:denied", { reason: "empty" });
  const hits = enemiesAhead(REACH, CONE);
  if (!hits.length) return emit("tool:denied", { reason: "no-target" });
  if (charges === MAX_CHARGES) chargeStart = clock.time;
  useTool.setState({ charges: charges - 1 });
  emit("tool:used", { origin: player.eye, dir: player.forward, reach: REACH, hits: hits.length });
  for (const { enemy } of hits) {
    const target = damageableById(enemy.id);
    if (!target) continue;
    marked.add(enemy.id);
    emit("enemy:marked", { enemy: enemy.id, kind: enemy.def.kind, pos: enemy.pos });
    const point = bodyPoint(enemy, new Vector3());
    const dir = point.clone().sub(player.eye).normalize();
    damage(target, { amount: DAMAGE, cause: TOOL, point, normal: dir.clone().negate(), dir, knockback: KNOCKBACK });
  }
}

export function stepTool() {
  const { charges, max } = useTool.getState();
  if (charges < max && clock.time - chargeStart >= RECHARGE) {
    chargeStart += RECHARGE;
    useTool.setState({ charges: charges + 1 });
    emit("tool:charged", { charges: charges + 1 });
  }
  toolRecharge.progress = useTool.getState().charges < max ? (clock.time - chargeStart) / RECHARGE : 1;
  if (consume("tool")) use();
}

export function resetTool() {
  marked.clear();
  toolRecharge.progress = 1;
  useTool.setState({ charges: MAX_CHARGES });
}
