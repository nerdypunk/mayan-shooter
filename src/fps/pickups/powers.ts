// Short, strong powers. Each one answers a different trouble:
//   jaguar   Jaguar's Fury: triple damage, no ammo spent, kills feed a little health
//   jade     Jade Skin: blows don't reach you, and they come back at whoever gave them
//   eclipse  Hour of the Eclipse: everything but you slows to a third
//   blacksun Black Sun: a hole in the sky drags them all in and bursts
import { Vector3 } from "three";
import type { L10n } from "../../i18n";
import { explode } from "../core/combat";
import { emit, on } from "../core/events";
import { projectiles } from "../core/projectiles";
import { setView, useView } from "../core/session";
import { clock, type System } from "../core/system";
import { enemies, enemyRules, shove } from "../enemies/enemies";
import { setSurvival, useSurvival } from "../encounters/survival";
import { giveHealth, player } from "../player/player";
import { weaponById } from "../weapons/registry";

export type PowerKind = "jaguar" | "jade" | "eclipse" | "blacksun";
export const POWERS: Record<PowerKind, { name: L10n; duration: number; color: string }> = {
  jaguar: { name: { es: "Furia del Jaguar", en: "Jaguar's Fury" }, duration: 12, color: "#ff8a1f" },
  jade: { name: { es: "Piel de Jade", en: "Jade Skin" }, duration: 10, color: "#2ff0a0" },
  eclipse: { name: { es: "Hora del Eclipse", en: "Hour of the Eclipse" }, duration: 9, color: "#8a6bff" },
  blacksun: { name: { es: "Sol Negro", en: "Black Sun" }, duration: 3.5, color: "#ff3b2e" },
};
export const POWER_KINDS = Object.keys(POWERS) as PowerKind[];
export const isPower = (kind: string): kind is PowerKind => kind in POWERS;

declare module "../core/events" {
  interface GameEvents {
    "power:started": { power: PowerKind; duration: number };
    "power:ended": { power: PowerKind };
    /** Jade Skin answers a blow. */
    "power:thorns": { pos: Vector3; radius: number };
  }
}

const FURY_DAMAGE = 3;
const FURY_HEAL = 3;
const SLOW = 0.35;
const THORNS = { radius: 5, damage: 130, gap: 0.5 };
const SUN = { height: 3.5, reach: 24, pull: 15, radius: 17, damage: 620 };

/** Where the black sun hangs while it lasts. */
export const blackSun = new Vector3();
const way = new Vector3();
let armorBefore = 0;
let thornsAt = 0;
let pendingThorns: Vector3 | null = null;

const active = (kind: PowerKind) => useSurvival.getState().powers.find((p) => p.kind === kind);

export function startPower(kind: PowerKind) {
  const { duration } = POWERS[kind];
  const running = active(kind);
  if (kind === "jade" && !running) armorBefore = useView.getState().armor;
  if (kind === "blacksun") blackSun.set(player.pos.x - Math.sin(player.yaw) * 7, player.pos.y + SUN.height, player.pos.z - Math.cos(player.yaw) * 7);
  // A second one of the same kind starts the count again.
  setSurvival({ powers: [...useSurvival.getState().powers.filter((p) => p.kind !== kind), { kind, duration, until: clock.time + duration }] });
  emit("power:started", { power: kind, duration });
}

function end(kind: PowerKind) {
  setSurvival({ powers: useSurvival.getState().powers.filter((p) => p.kind !== kind) });
  if (kind === "jade") setView({ armor: Math.max(armorBefore, 25) });
  if (kind === "blacksun") explode(blackSun, SUN.radius, SUN.damage, "blacksun", 12);
  emit("power:ended", { power: kind });
}

on("weapon:fired", ({ weapon }) => {
  if (!active("jaguar")) return;
  const { ammo } = useView.getState();
  setView({ ammo: { ...ammo, [weapon]: ammo[weapon] + (weaponById(weapon)?.ammo.perShot ?? 0) } });
});
on("enemy:died", () => void (active("jaguar") && giveHealth(FURY_HEAL)));
on("player:hurt", ({ from }) => {
  // Not from here: this runs inside the enemy's own step.
  if (active("jade") && from && clock.time > thornsAt) pendingThorns = from.clone();
});

export const powerSystem: System = {
  reset() {
    pendingThorns = null;
    thornsAt = 0;
  },
  step(dt) {
    for (const p of useSurvival.getState().powers) if (clock.time >= p.until) end(p.kind);
    enemyRules.damage = active("jaguar") ? FURY_DAMAGE : 1;

    // Armour takes every blow first and is full again before the next step: none gets through.
    if (active("jade")) setView({ armor: useView.getState().maxArmor });
    if (pendingThorns) {
      if (pendingThorns.distanceTo(player.pos) < THORNS.radius) {
        thornsAt = clock.time + THORNS.gap;
        explode(player.pos, THORNS.radius, THORNS.damage, "jade", 10);
        emit("power:thorns", { pos: player.pos, radius: THORNS.radius });
      }
      pendingThorns = null;
    }

    const slow = !!active("eclipse");
    enemyRules.time = slow ? SLOW : 1;
    if (slow)
      // Undo part of the step they just took.
      for (const p of projectiles) {
        if (p.owner !== "enemy") continue;
        const back = dt * (1 - SLOW);
        p.pos.addScaledVector(p.vel, -back);
        p.vel.y += (p.gravity ?? 0) * back;
        p.age -= back;
      }

    if (active("blacksun"))
      for (const e of enemies) {
        if (e.state === "dying" || e.passive) continue;
        way.copy(blackSun).sub(e.pos).setY(0);
        const d = way.length();
        if (d > SUN.reach || d < 1) continue;
        // The push fades by e^(-8t), so this holds it at about SUN.pull.
        shove(e, way.multiplyScalar((SUN.pull * 8 * dt) / d));
      }
  },
};
