// Events the interface and sound listen to, emitted by the movement and weapons lane.
declare module "../core/events" {
  interface GameEvents {
    /** The ammo tool (G). Emit on reset, when used, and as it refills. `progress` (0..1) is the next charge. */
    "tool:charge": { charges: number; max: number; progress: number };
    /** The staggered enemy F would finish right now, or null. Emit when it changes. */
    "finisher:target": { enemy: number | null };
    /** F was pressed on a staggered enemy. The kill itself is enemy:died with cause "finisher". */
    "finisher:started": { enemy: number };
    /** F with nobody to finish. */
    "melee:swing": Record<string, never>;
    "player:mantle": Record<string, never>;
  }
}
export {};
