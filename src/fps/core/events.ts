// Typed event bus between gameplay (emits) and presentation: HUD, audio, VFX, viewmodels.
// Gameplay never imports presentation code; it emits an event and carries on.
// Handlers run synchronously. Vectors in a payload are only valid during the call: copy them to keep them.
//
// A lane can add its own events from its own files, without editing this one:
//   declare module "../core/events" { interface GameEvents { "weapon:charged": { level: number } } }
import type { Vector3 } from "three";

export interface GameEvents {
  /** Every system has gone back to its starting state. */
  "session:reset": Record<string, never>;

  "weapon:fired": { weapon: string; origin: Vector3; dir: Vector3 };
  "weapon:dry": { weapon: string };
  "weapon:switched": { weapon: string };
  /** A hitscan shot's visible line, from the muzzle to where it ended. */
  "shot:trace": { from: Vector3; to: Vector3 };

  "hit:world": { point: Vector3; normal: Vector3 };
  "hit:enemy": { enemy: number; kind: string; point: Vector3; normal: Vector3; damage: number; killed: boolean };
  explosion: { point: Vector3; radius: number };

  "enemy:spawned": { enemy: number; kind: string; pos: Vector3 };
  "enemy:attack": { enemy: number; kind: string; pos: Vector3; attack: string };
  "enemy:staggered": { enemy: number; kind: string; pos: Vector3 };
  "enemy:died": { enemy: number; kind: string; pos: Vector3; cause: string };

  "player:jump": { double: boolean };
  "player:land": { speed: number };
  "player:step": { sprinting: boolean };
  /** `from` = where the damage came from; `absorbed` = how much of it the armor took; `burn` = one tick of many, not a blow. */
  "player:hurt": { amount: number; from: Vector3 | null; absorbed: number; burn: boolean };
  "player:died": Record<string, never>;

  "pickup:taken": { kind: string; amount: number; pos: Vector3 };

  "arena:locked": { arena: string };
  "arena:wave": { arena: string; wave: number; waves: number };
  "arena:cleared": { arena: string };
}

type Handler<K extends keyof GameEvents> = (payload: GameEvents[K]) => void;
const handlers = new Map<keyof GameEvents, Set<Handler<never>>>();

/** Subscribe; returns the unsubscribe function (fits a React effect's return value). */
export function on<K extends keyof GameEvents>(name: K, fn: Handler<K>): () => void {
  let set = handlers.get(name);
  if (!set) handlers.set(name, (set = new Set()));
  set.add(fn as Handler<never>);
  return () => void set.delete(fn as Handler<never>);
}

export function emit<K extends keyof GameEvents>(name: K, payload: GameEvents[K]) {
  handlers.get(name)?.forEach((fn) => (fn as Handler<K>)(payload));
}
