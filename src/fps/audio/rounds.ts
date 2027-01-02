// What no event announces about a bullet: near misses, ricochets and empty shells reaching the floor.
import { Vector3 } from "three";
import { projectiles } from "../core/projectiles";
import { clock } from "../core/system";
import { player, PLAYER_HALF, PLAYER_RADIUS } from "../player/player";
import { playSound } from "./live";
import type { PlayOptions } from "./mixer";
import { surfaceAt } from "./surface";

/** Slower shots don't crack the air. */
const WHIZ_SPEED = 12;
const WHIZ_RANGE = 1.9;
/** Seconds from the start of the file to the moment it passes, and a little more for the tick it is caught in. */
const WHIZ_LEAD = 0.095;
/** When each weapon's shell leaves the breech, and what it is. */
const SHELLS: Record<string, { at: number; sound: string }> = {
  jaguar: { at: 0.42, sound: "shell.hull" },
  serpiente: { at: 0, sound: "shell.brass" },
};
const FALL = 0.45;
const RICOCHET = 0.12;

const toShot = new Vector3();
const passing = new Vector3();

export function makeRounds(from: (pos: Vector3, o?: PlayOptions) => PlayOptions) {
  const heard = new Set<number>();
  let falling: { at: number; sound: string }[] = [];
  let skips = false;

  function nearMisses() {
    const flying = new Set<number>();
    for (const p of projectiles) {
      flying.add(p.id);
      const speed = p.vel.length();
      if (p.owner !== "enemy" || p.gravity || speed < WHIZ_SPEED || heard.has(p.id)) continue;
      const time = -toShot.copy(p.pos).sub(player.eye).dot(p.vel) / speed ** 2;
      if (time <= 0 || time > WHIZ_LEAD) continue;
      passing.copy(p.pos).addScaledVector(p.vel, time);
      const rise = Math.max(0, Math.abs(passing.y - player.pos.y) - PLAYER_HALF);
      const miss = Math.hypot(passing.x - player.pos.x, rise, passing.z - player.pos.z);
      if (miss < PLAYER_RADIUS + (p.radius ?? 0.1) + 0.15 || miss > WHIZ_RANGE) continue;
      heard.add(p.id);
      playSound("bullet.whiz", from(passing));
    }
    for (const id of heard) if (!flying.has(id)) heard.delete(id);
  }

  return {
    fired(weapon: string) {
      const shell = SHELLS[weapon];
      skips = !!shell && Math.random() < RICOCHET;
      if (shell) falling.push({ at: clock.time + shell.at + FALL + Math.random() * 0.12, sound: shell.sound });
    },
    /** A shot that skims stone may skip off it. */
    struck(point: Vector3, normal: Vector3, surface: string) {
      if (!skips || surface !== "stone") return;
      if (Math.abs(toShot.copy(point).sub(player.eye).normalize().dot(normal)) > 0.5) return;
      skips = false;
      playSound("hit.ricochet", from(point));
    },
    tick() {
      nearMisses();
      const landed = falling.filter((s) => s.at <= clock.time);
      if (!landed.length) return;
      falling = falling.filter((s) => s.at > clock.time);
      const ground = surfaceAt(player.pos);
      const floor = ground === "stone" || ground === "wood" ? "stone" : "earth";
      for (const { sound } of landed) playSound(`${sound}.${floor}`, { pan: 0.2 + Math.random() * 0.3, volume: 0.6 + Math.random() * 0.4 });
    },
    reset() {
      heard.clear();
      falling = [];
      skips = false;
    },
  };
}
