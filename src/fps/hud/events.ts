// Events the interface and sound listen to, emitted by other lanes.
import type { Vector3 } from "three";

declare module "../core/events" {
  interface GameEvents {
    /** The ammo tool (G). Emit on reset, when used, and as it refills. `progress` (0..1) is the next charge. */
    "tool:charge": { charges: number; max: number; progress: number };
    /** The staggered enemy F would finish right now, or null. Emit when it changes. */
    "finisher:target": { enemy: number | null };
    /** F was pressed on a staggered enemy. The kill itself is enemy:died with cause "finisher". */
    "finisher:started": { enemy: number; kind: string; pos: Vector3; strikeIn: number; time: number };
    /** F with nobody to finish. */
    "melee:swing": Record<string, never>;
    /** A shot found a weak point. Same declaration as in enemies/enemies.ts. */
    "enemy:weakspot": { enemy: number; kind: string; point: Vector3 };
    "player:mantle": Record<string, never>;
    /**
     * The browser refused to capture the mouse (true), or gave it after all (false). For player/input.ts to emit
     * instead of drawing its own notice; until it does, hud/mouse.ts works it out by itself.
     */
    "mouse:refused": { refused: boolean };
    /**
     * Survival mode, for the director to emit whenever one of these changes (never every frame), and once after a reset.
     * The HUD reads the time survived from clock.time and the kills from useView by itself.
     */
    "survival:state": {
      wave: number;
      /** Where the player has to go now: the HUD leads there with distance and height. null = nowhere. */
      objective: { pos: { x: number; y: number; z: number }; label: { es: string; en: string }; kind?: string } | null;
      /** Power-ups in effect. `until` is the clock.time at which each one ends. */
      powerups: { id: string; name: { es: string; en: string }; until: number; duration: number }[];
    };
  }
}
