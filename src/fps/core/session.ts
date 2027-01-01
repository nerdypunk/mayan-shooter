// What phase the game is in, and the numbers the HUD shows.
import { create } from "zustand";

export type Phase =
  | "title" // world loaded (or loading), waiting for the first click
  | "playing"
  | "paused"
  | "dead"
  | "won";

export const useSession = create<{ phase: Phase }>(() => ({ phase: "title" }));
export const getPhase = () => useSession.getState().phase;
export const setPhase = (phase: Phase) => {
  if (getPhase() !== phase) useSession.setState({ phase });
};

/**
 * Snapshot for the HUD. Systems write it with `setView` only when a value changes;
 * the HUD only reads it. Anything that changes every frame stays out of here.
 */
export interface View {
  health: number;
  maxHealth: number;
  armor: number;
  maxArmor: number;
  weapon: string;
  /** Owned weapons, in slot order. */
  weapons: string[];
  /** Ammo pool per weapon id. */
  ammo: Record<string, number>;
  arena: { id: string; wave: number; waves: number; remaining: number } | null;
  kills: number;
}

export const useView = create<View>(() => ({
  health: 100,
  maxHealth: 100,
  armor: 0,
  maxArmor: 100,
  weapon: "",
  weapons: [],
  ammo: {},
  arena: null,
  kills: 0,
}));
export const setView = (v: Partial<View>) => useView.setState(v);
