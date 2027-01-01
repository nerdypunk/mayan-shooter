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
  }
}
