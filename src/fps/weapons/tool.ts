// G: the Offering. A short wave that hurts every enemy in front and marks it: marked enemies give
// ammo when they die, whatever kills them (the drop itself belongs to enemies/ and pickups/).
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
    /** On reset, when used, and as it refills. `progress` (0..1) is the next charge, 0 when full. */
    "tool:charge": { charges: number; max: number; progress: number };
    /** This enemy will give ammo when it dies. Sent before the wave's damage. */
    "enemy:marked": { enemy: number; kind: string; pos: Vector3 };
  }
}

/** Damage.cause of a kill by the wave itself. Those enemies are marked too. */
export const TOOL = "tool";
export const TOOL_NAME: L10n = { es: "Ofrenda", en: "Offering" };

const MAX_CHARGES = 2;
const RECHARGE = 16;
const REACH = 8;
const CONE = 0.55;
const DAMAGE = 40;
const KNOCKBACK = 5;

let charges = MAX_CHARGES;
let chargeStart = 0;

let shown = -1;
/** Tells the HUD in steps of 5%, not 60 times a second. */
function show() {
  const progress = charges < MAX_CHARGES ? Math.floor(((clock.time - chargeStart) / RECHARGE) * 20) / 20 : 0;
  if (charges + progress === shown) return;
  shown = charges + progress;
  emit("tool:charge", { charges, max: MAX_CHARGES, progress });
}

const marked = new Set<number>();
/** Should this enemy give ammo? Valid inside an enemy:died handler. */
export const isMarked = (enemy: number) => marked.has(enemy);

function use() {
  if (!charges) return emit("tool:denied", { reason: "empty" });
  const hits = enemiesAhead(REACH, CONE);
  if (!hits.length) return emit("tool:denied", { reason: "no-target" });
  if (charges === MAX_CHARGES) chargeStart = clock.time;
  charges--;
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
  if (charges < MAX_CHARGES && clock.time - chargeStart >= RECHARGE) {
    chargeStart += RECHARGE;
    charges++;
  }
  if (consume("tool")) use();
  show();
}

export function resetTool() {
  marked.clear();
  charges = MAX_CHARGES;
  shown = -1;
}
